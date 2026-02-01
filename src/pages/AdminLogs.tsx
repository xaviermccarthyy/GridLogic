import { useEffect, useState } from "react";
import { apiRequest } from "../utils/api";

interface AuthLog {
  id: string;
  userId: string | null;
  username: string;
  action: string;
  ip: string;
  userAgent: string;
  timestamp: string;
}

interface LocationLog {
  id: string;
  userId: string;
  username: string;
  latitude: number;
  longitude: number;
  accuracy: number | null;
  timestamp: string;
}

interface AdminLogsProps {
  token: string | null;
}

export default function AdminLogs({ token }: AdminLogsProps) {
  const [activeTab, setActiveTab] = useState<"auth" | "location">("auth");
  const [authLogs, setAuthLogs] = useState<AuthLog[]>([]);
  const [locationLogs, setLocationLogs] = useState<LocationLog[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    setError(null);

    if (activeTab === "auth") {
      apiRequest<{ logs: AuthLog[] }>("/api/logs/auth", {}, token)
        .then((data) => setAuthLogs(data.logs))
        .catch(() => setError("Unable to load auth logs."));
    } else {
      apiRequest<{ logs: LocationLog[] }>("/api/logs/locations", {}, token)
        .then((data) => setLocationLogs(data.logs))
        .catch(() => setError("Unable to load location logs."));
    }
  }, [token, activeTab]);

  return (
    <div className="page-grid">
      <section className="card">
        <h2>Security & Audit Logs</h2>
        <p className="muted">Role-restricted access to authentication and location activity.</p>
        {!token ? <p className="error-text">Session expired. Please sign out and log in again.</p> : null}
        {error ? <p className="error-text">{error}</p> : null}
        <div className="tab-row">
          <button
            className={activeTab === "auth" ? "tab-btn active" : "tab-btn"}
            onClick={() => setActiveTab("auth")}
            type="button"
          >
            Auth Logs
          </button>
          <button
            className={activeTab === "location" ? "tab-btn active" : "tab-btn"}
            onClick={() => setActiveTab("location")}
            type="button"
          >
            Location Logs
          </button>
        </div>
      </section>

      {activeTab === "auth" ? (
        <section className="card">
          <h3>Authentication Events</h3>
          <div className="table">
            <div className="table-head">
              <span>Time</span>
              <span>User</span>
              <span>Action</span>
              <span>IP</span>
              <span>Agent</span>
            </div>
            {authLogs.map((log) => (
              <div className="table-row" key={log.id}>
                <span>{new Date(log.timestamp).toLocaleString()}</span>
                <span>{log.username ?? "unknown"}</span>
                <span className="pill">{log.action}</span>
                <span>{log.ip}</span>
                <span className="muted">{log.userAgent}</span>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <section className="card">
          <h3>Location Updates</h3>
          <div className="table">
            <div className="table-head">
              <span>Time</span>
              <span>User</span>
              <span>Latitude</span>
              <span>Longitude</span>
              <span>Accuracy</span>
            </div>
            {locationLogs.map((log) => (
              <div className="table-row" key={log.id}>
                <span>{new Date(log.timestamp).toLocaleString()}</span>
                <span>{log.username}</span>
                <span>{log.latitude.toFixed(5)}</span>
                <span>{log.longitude.toFixed(5)}</span>
                <span>{log.accuracy ? `±${Math.round(log.accuracy)}m` : "—"}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
