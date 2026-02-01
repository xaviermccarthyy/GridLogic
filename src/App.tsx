import { NavLink, Route, Routes, useLocation } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import Dashboard from "./pages/Dashboard";
import Maintenance from "./pages/Maintenance";
import MissionPlanning from "./pages/MissionPlanning";
import Checklists from "./pages/Checklists";
import LiveCompanion from "./pages/LiveCompanion";
import { TopStatusBar } from "./components/TopStatusBar";
import { useProfiles } from "./hooks/useProfiles";
import { ProfileSwitcher } from "./components/ProfileSwitcher";
import { useAuth } from "./hooks/useAuth";
import Login from "./pages/Login";
import { useTheme } from "./hooks/useTheme";
import { HeaderMap } from "./components/HeaderMap";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { useGeolocation } from "./hooks/useGeolocation";
import { suggestedSites as baseSuggestedSites } from "./data/flightSites";
import AdminLogs from "./pages/AdminLogs";
import { useOfflineQueue } from "./hooks/useOfflineQueue";
import { apiRequest } from "./utils/api";
import { deriveSuggestedSites } from "./utils/suggestions";
import { useHotspots } from "./hooks/useHotspots";

const baseNavItems = [
  { to: "/", label: "Overview" },
  { to: "/maintenance", label: "Maintenance" },
  { to: "/planning", label: "Mission Planning" },
  { to: "/checklists", label: "Checklists & Logs" },
  { to: "/live", label: "Live Companion" },
];

export default function App() {
  const {
    profiles,
    activeProfile,
    setActiveProfile,
    addProfile,
    updateMissionStatus,
    addMission,
    addFlightLog,
    addActivity,
    updateDroneChecklist,
    addDrone,
    updateDrone,
    removeDrone,
  } = useProfiles();
  const { user, token, login, register, logout, roleLabel } = useAuth();
  const {
    mode,
    label,
    toggleTheme,
    accentColor,
    outlineColor,
    setAccentColor,
    setOutlineColor,
    resetTheme,
  } = useTheme();
  const [locationLoggingEnabled, setLocationLoggingEnabled] = useState(false);
  const [locationPrefLoaded, setLocationPrefLoaded] = useState(false);
  const { position, error } = useGeolocation({ token, enableLogging: locationLoggingEnabled });
  const { isOnline } = useOfflineQueue(token);
  const { hotspots, hotspotsUpdatedAt } = useHotspots(token, position);
  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedLogId, setSelectedLogId] = useState<string | null>(null);
  const [showAbout, setShowAbout] = useState(false);
  const [resetCurrentPassword, setResetCurrentPassword] = useState("");
  const [resetNewPassword, setResetNewPassword] = useState("");
  const [resetTarget, setResetTarget] = useState("");
  const [resetMessage, setResetMessage] = useState("");
  const [resetError, setResetError] = useState("");
  const location = useLocation();
  const isOverview = location.pathname === "/";
  const isAdmin = roleLabel === "admin" || roleLabel === "owner";
  const navItems = isAdmin
    ? [...baseNavItems, { to: "/admin", label: "Admin Logs" }]
    : baseNavItems;

  if (!user) {
    return <Login onLogin={login} onRegister={register} />;
  }

  if (!activeProfile) {
    return null;
  }

  const handlePasswordReset = async (event: React.FormEvent) => {
    event.preventDefault();
    setResetMessage("");
    setResetError("");
    if (!resetNewPassword || resetNewPassword.length < 8) {
      setResetError("New password must be at least 8 characters.");
      return;
    }
    try {
      await apiRequest(
        "/api/auth/reset",
        {
          method: "POST",
          body: JSON.stringify({
            currentPassword: isAdmin && resetTarget.trim() ? undefined : resetCurrentPassword,
            newPassword: resetNewPassword,
            targetUsername: isAdmin ? resetTarget.trim() : undefined,
          }),
        },
        token ?? undefined
      );
      setResetMessage("Password updated.");
      setResetCurrentPassword("");
      setResetNewPassword("");
      setResetTarget("");
    } catch (error) {
      setResetError("Password reset failed.");
    }
  };

  const missionsWithStatus = activeProfile.missions;
  const plannedMissions = useMemo(
    () => missionsWithStatus.filter((mission) => mission.status === "planned"),
    [missionsWithStatus]
  );
  const appVersion = import.meta.env.VITE_APP_VERSION ?? "0.0.0";
  const nextMission = useMemo(() => {
    if (!plannedMissions.length) return null;
    const sorted = [...plannedMissions].sort((a, b) => {
      const aTime = a.scheduledAt ? new Date(a.scheduledAt).getTime() : Number.MAX_SAFE_INTEGER;
      const bTime = b.scheduledAt ? new Date(b.scheduledAt).getTime() : Number.MAX_SAFE_INTEGER;
      return aTime - bTime;
    });
    return sorted[0];
  }, [plannedMissions]);
  const recentLog = activeProfile.flightLogs[0] ?? null;
  const recentActivity = activeProfile.activity?.[0] ?? null;
  const suggestedSites = useMemo(
    () => [
      ...baseSuggestedSites,
      ...hotspots,
      ...deriveSuggestedSites(activeProfile.flightLogs, position, 5),
    ],
    [activeProfile.flightLogs, position, hotspots]
  );

  useEffect(() => {
    if (!user?.id) return;
    try {
      const key = `uas-pilot-location-logging-${user.id}`;
      const stored = window.localStorage.getItem(key);
      if (stored !== null) {
        setLocationLoggingEnabled(stored === "true");
        setLocationPrefLoaded(true);
        return;
      }
      const legacy = window.localStorage.getItem("uas-pilot-location-logging");
      if (legacy !== null) {
        setLocationLoggingEnabled(legacy === "true");
      }
      setLocationPrefLoaded(true);
    } catch {
      // ignore storage errors
      setLocationPrefLoaded(true);
    }
  }, [user?.id]);

  useEffect(() => {
    if (!locationPrefLoaded) return;
    try {
      const key = `uas-pilot-location-logging-${user?.id ?? "anon"}`;
      window.localStorage.setItem(key, String(locationLoggingEnabled));
    } catch {
      // ignore storage errors
    }
  }, [locationLoggingEnabled, user?.id, locationPrefLoaded]);

  useEffect(() => {
    const report = async (message: string, stack?: string) => {
      try {
        await apiRequest(
          "/api/client-errors",
          {
            method: "POST",
            body: JSON.stringify({
              message,
              stack,
              url: window.location.href,
              userAgent: navigator.userAgent,
            }),
          },
          token ?? undefined
        );
      } catch {
        // no-op
      }
    };

    const handleError = (event: ErrorEvent) => {
      report(event.message || "Unhandled error", event.error?.stack);
    };
    const handleRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason instanceof Error ? event.reason : new Error(String(event.reason));
      report(reason.message || "Unhandled rejection", reason.stack);
    };

    window.addEventListener("error", handleError);
    window.addEventListener("unhandledrejection", handleRejection);
    return () => {
      window.removeEventListener("error", handleError);
      window.removeEventListener("unhandledrejection", handleRejection);
    };
  }, [token]);

  return (
    <ErrorBoundary
      onError={(error) => {
        void apiRequest(
          "/api/client-errors",
          {
            method: "POST",
            body: JSON.stringify({
              message: error.message,
              stack: error.stack,
              url: window.location.href,
              userAgent: navigator.userAgent,
            }),
          },
          token ?? undefined
        );
      }}
    >
      <div className="app-shell app-shell--drawer">
        <header className="topbar">
          <button
            className="menu-btn"
            onClick={() => setMenuOpen(true)}
            type="button"
            aria-label="Open menu"
          >
            <span />
            <span />
            <span />
          </button>
          <div>
            <p className="eyebrow">
              <span className="brand">GridLogic</span>
            </p>
            <h1>Mission Readiness Hub</h1>
            <div className="role-row">
              <span className={`role-badge role-${roleLabel}`}>{roleLabel}</span>
              <span className="muted">{user.name}</span>
            </div>
          </div>
          <div className="topbar-actions">
            <span className={isOnline ? "status-chip status-chip--online" : "status-chip status-chip--offline"}>
              {isOnline ? "Online" : "Offline"}
            </span>
            <button className="theme-btn" onClick={toggleTheme} type="button">
              Theme: {label}
            </button>
            <button className="logout-btn" onClick={logout} type="button">
              Sign out
            </button>
          </div>
        </header>

        {isOverview ? (
          <div className="overview-grid">
            <div className="overview-main">
              <div className="overview-hero">
                <HeaderMap
                  missions={missionsWithStatus}
                  flightLogs={activeProfile.flightLogs}
                  currentPosition={position}
                  suggestedSites={suggestedSites}
                  theme={mode}
                  onLogSelect={setSelectedLogId}
                  hotspotsUpdatedAt={hotspotsUpdatedAt}
                  userId={user.id}
                />
              </div>
              <TopStatusBar />
              <div className="overview-secondary">
                <section className="card quick-panel">
                  <div className="card-header">
                    <div>
                      <p className="eyebrow">Shortcuts</p>
                      <h3>Quick Actions</h3>
                    </div>
                  </div>
                  <div className="quick-actions">
                    <NavLink className="primary-btn" to="/planning">
                      Plan a Mission
                    </NavLink>
                    <NavLink className="ghost-btn" to="/checklists">
                      Start Checklist
                    </NavLink>
                    <NavLink className="ghost-btn" to="/maintenance">
                      Review Maintenance
                    </NavLink>
                  </div>
                  <p className="muted small">
                    Tip: Add your first mission and log to unlock map analytics.
                  </p>
                </section>
                <section className="card quick-panel">
                  <div className="card-header">
                    <div>
                      <p className="eyebrow">Overview</p>
                      <h3>At a Glance</h3>
                    </div>
                  </div>
                  <div className="quick-metrics">
                    <div>
                      <p className="muted">Total Missions</p>
                      <h4>{activeProfile.missions.length}</h4>
                    </div>
                    <div>
                      <p className="muted">Flight Logs</p>
                      <h4>{activeProfile.flightLogs.length}</h4>
                    </div>
                    <div>
                      <p className="muted">Activity Items</p>
                      <h4>{activeProfile.activity?.length ?? 0}</h4>
                    </div>
                    <div>
                      <p className="muted">Drones Tracked</p>
                      <h4>{activeProfile.drones.length}</h4>
                    </div>
                  </div>
                </section>
                <section className="card quick-panel">
                  <div className="card-header">
                    <div>
                      <p className="eyebrow">Upcoming</p>
                      <h3>Next Missions</h3>
                    </div>
                  </div>
                  {plannedMissions.length ? (
                    <div className="list">
                      {plannedMissions.slice(0, 3).map((mission) => (
                        <div key={mission.id} className="list-item">
                          <div>
                            <h4>{mission.name}</h4>
                            <p className="muted">
                              {mission.location}
                              {mission.scheduledAt
                                ? ` · ${new Date(mission.scheduledAt).toLocaleString()}`
                                : ""}
                            </p>
                          </div>
                          <span className={`pill pill-${mission.riskLevel.toLowerCase()}`}>
                            {mission.riskLevel}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="muted">No planned missions yet.</p>
                  )}
                </section>
              </div>
            </div>
            <aside className="overview-aside">
              <section className="card quick-panel">
                <div className="card-header">
                  <div>
                    <p className="eyebrow">Quick Panel</p>
                    <h3>Active Summary</h3>
                  </div>
                  <span className={isOnline ? "status-chip status-chip--online" : "status-chip status-chip--offline"}>
                    {isOnline ? "Live" : "Offline"}
                  </span>
                </div>
                <div className="quick-metrics">
                  <div>
                    <p className="muted">Planned Missions</p>
                    <h4>{plannedMissions.length}</h4>
                  </div>
                  <div>
                    <p className="muted">Active Drones</p>
                    <h4>{activeProfile.drones.length}</h4>
                  </div>
                </div>
                <div className="quick-block">
                  <p className="eyebrow">Next Mission</p>
                  {nextMission ? (
                    <div className="quick-row">
                      <div>
                        <h4>{nextMission.name}</h4>
                        <p className="muted">
                          {nextMission.location} · {nextMission.altitudeFt} ft · {nextMission.durationMin} min
                        </p>
                      </div>
                      <span className={`pill pill-${nextMission.riskLevel.toLowerCase()}`}>{nextMission.riskLevel}</span>
                    </div>
                  ) : (
                    <p className="muted">No planned missions yet.</p>
                  )}
                </div>
                <div className="quick-block">
                  <p className="eyebrow">Recent Activity</p>
                  {recentActivity ? (
                    <div className="quick-row">
                      <div>
                        <h4>{recentActivity.label}</h4>
                        <p className="muted">{new Date(recentActivity.timestamp).toLocaleString()}</p>
                      </div>
                      <span className="pill">{recentActivity.badge ?? "Update"}</span>
                    </div>
                  ) : (
                    <p className="muted">No activity yet.</p>
                  )}
                </div>
                <div className="quick-block">
                  <p className="eyebrow">Last Flight Log</p>
                  {recentLog ? (
                    <div className="quick-row">
                      <div>
                        <h4>{recentLog.location}</h4>
                        <p className="muted">
                          {recentLog.date} · {recentLog.durationMin} min
                        </p>
                      </div>
                      <span className="pill">{recentLog.durationMin} min</span>
                    </div>
                  ) : (
                    <p className="muted">No logs captured.</p>
                  )}
                </div>
              </section>
            </aside>
          </div>
        ) : null}

        <main className="app-main">
          <div className="route-container" key={location.pathname}>
            <Routes>
              <Route
                path="/"
                element={
                  <Dashboard
                    activeProfile={activeProfile}
                    onAddFlightLog={addFlightLog}
                    roleLabel={roleLabel}
                    token={token}
                    selectedLogId={selectedLogId}
                    onClearSelectedLog={() => setSelectedLogId(null)}
                    hotspotsUpdatedAt={hotspotsUpdatedAt}
                    locationLoggingEnabled={locationLoggingEnabled}
                  />
                }
              />
              <Route
                path="/maintenance"
                element={<Maintenance activeProfile={activeProfile} token={token} />}
              />
              <Route
                path="/planning"
                element={
                  <MissionPlanning
                    activeProfile={activeProfile}
                    onUpdateMissionStatus={updateMissionStatus}
                    onAddMission={addMission}
                    onAddActivity={addActivity}
                    position={position}
                    error={error}
                    suggestedSites={suggestedSites}
                    hotspotsUpdatedAt={hotspotsUpdatedAt}
                    userId={user.id}
                  />
                }
              />
              <Route
                path="/checklists"
                element={
                  <Checklists
                    activeProfile={activeProfile}
                    onUpdateDroneChecklist={updateDroneChecklist}
                    onAddDrone={addDrone}
                    onUpdateDrone={updateDrone}
                    onRemoveDrone={removeDrone}
                  />
                }
              />
              <Route path="/live" element={<LiveCompanion />} />
              {isAdmin ? <Route path="/admin" element={<AdminLogs token={token} />} /> : null}
            </Routes>
          </div>
        </main>

        <footer className="app-footer">
          <span className="brand">GridLogic</span>
          <span className="muted">Privacy: Data is stored locally in your browser.</span>
          <a className="ghost-btn" href="mailto:support@gridlogic.app">
            support@gridlogic.app
          </a>
          <a className="ghost-btn" href="/privacy.pdf" target="_blank" rel="noreferrer">
            Privacy Policy
          </a>
          <a className="ghost-btn" href="/terms.pdf" target="_blank" rel="noreferrer">
            Terms
          </a>
          <button className="ghost-btn" type="button" onClick={() => setShowAbout(true)}>
            About
          </button>
        </footer>

        {showAbout ? (
          <div className="modal-backdrop" onClick={() => setShowAbout(false)}>
            <div className="modal" onClick={(event) => event.stopPropagation()}>
              <div className="modal-header">
                <div>
                  <p className="eyebrow">GridLogic</p>
                  <h3>Release Information</h3>
                </div>
                <button className="ghost-btn" type="button" onClick={() => setShowAbout(false)}>
                  Close
                </button>
              </div>
              <div className="modal-body">
                <p className="muted">Version: {appVersion}</p>
                <p className="muted">Backend: http://localhost:4000/api/health</p>
                <p className="muted">
                  Support: <a href="mailto:support@gridlogic.app">support@gridlogic.app</a>
                </p>
                <p className="muted">Storage: local browser storage + server data.json.</p>
                <p className="muted">
                  Legal: <a href="/privacy.pdf" target="_blank" rel="noreferrer">Privacy Policy</a> ·{" "}
                  <a href="/terms.pdf" target="_blank" rel="noreferrer">Terms</a>
                </p>
              </div>
            </div>
          </div>
        ) : null}

        {menuOpen ? (
          <div className="drawer-backdrop" onClick={() => setMenuOpen(false)}>
            <aside className="drawer" onClick={(event) => event.stopPropagation()}>
              <div className="drawer-header">
                <p className="eyebrow">UAS Pilot Console</p>
                <h2>Menu</h2>
              </div>
              <nav className="drawer-nav">
                {navItems.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === "/"}
                    className={({ isActive }) =>
                      isActive ? "nav-link nav-link--active" : "nav-link"
                    }
                    onClick={() => setMenuOpen(false)}
                  >
                    {item.label}
                  </NavLink>
                ))}
              </nav>
              <div className="drawer-actions">
                <ProfileSwitcher
                  profiles={profiles}
                  activeProfileId={activeProfile.id}
                  onSelect={setActiveProfile}
                  onAdd={addProfile}
                />
                <div className="theme-panel">
                  <p className="eyebrow">Privacy & Data</p>
                  <label className="toggle-row">
                    <input
                      type="checkbox"
                      checked={locationLoggingEnabled}
                      onChange={(event) => setLocationLoggingEnabled(event.target.checked)}
                    />
                    Enable location logging
                  </label>
                  <p className="muted small">
                    Location logs are used for safety analytics and suggested fly zones. Disable anytime.
                  </p>
                </div>
                <div className="theme-panel">
                  <p className="eyebrow">Theme Controls</p>
                  <div className="theme-row">
                    <label>
                      Accent
                      <input
                        type="color"
                        value={accentColor}
                        onChange={(event) => setAccentColor(event.target.value)}
                      />
                    </label>
                    <label>
                      Outline
                      <input
                        type="color"
                        value={outlineColor}
                        onChange={(event) => setOutlineColor(event.target.value)}
                      />
                    </label>
                  </div>
                  <button className="ghost-btn" onClick={resetTheme} type="button">
                    Reset theme
                  </button>
                </div>
                <div className="theme-panel">
                  <p className="eyebrow">Security</p>
                  <form className="inline-form" onSubmit={handlePasswordReset}>
                    {isAdmin ? (
                      <label>
                        Target username (optional)
                        <input
                          type="text"
                          value={resetTarget}
                          onChange={(event) => setResetTarget(event.target.value)}
                          placeholder="pilot"
                        />
                      </label>
                    ) : null}
                    {!(isAdmin && resetTarget.trim()) ? (
                      <label>
                        Current password
                        <input
                          type="password"
                          value={resetCurrentPassword}
                          onChange={(event) => setResetCurrentPassword(event.target.value)}
                          autoComplete="current-password"
                        />
                      </label>
                    ) : null}
                    <label>
                      New password
                      <input
                        type="password"
                        value={resetNewPassword}
                        onChange={(event) => setResetNewPassword(event.target.value)}
                        autoComplete="new-password"
                      />
                    </label>
                    {resetError ? <p className="error-text">{resetError}</p> : null}
                    {resetMessage ? <p className="muted">{resetMessage}</p> : null}
                    <button className="primary-btn" type="submit">
                      Reset password
                    </button>
                  </form>
                </div>
              </div>
            </aside>
          </div>
        ) : null}
      </div>
    </ErrorBoundary>
  );
}
