import { MissionMap } from "../components/MissionMap";
import { useTheme } from "../hooks/useTheme";
import { airspaceSnapshot, weatherSnapshot } from "../data/mockData";
import type { FlightSite } from "../data/flightSites";
import type { PilotProfile } from "../hooks/useProfiles";
import type { GeoPosition } from "../hooks/useGeolocation";
import { assessRisk } from "../utils/risk";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { ActivityEntry, MissionPlan, RiskLevel } from "../types";
import {
  exportMissionsToCsv,
  exportMissionsToGeoJson,
  exportMissionsToJson,
  exportMissionsToKml,
  exportMissionsToLitchiCsv,
  exportMissionsToQgcPlan,
  exportMissionsToWaypoints,
  exportMissionsToWpmlKmz,
} from "../utils/exporters";

interface MissionPlanningProps {
  activeProfile: PilotProfile;
  onUpdateMissionStatus: (missionId: string, status: "planned" | "completed") => void;
  onAddMission: (mission: MissionPlan) => void;
  onAddActivity: (entry: ActivityEntry) => void;
  position: GeoPosition | null;
  error: string | null;
  suggestedSites: FlightSite[];
  hotspotsUpdatedAt?: string | null;
  userId?: string;
}

export default function MissionPlanning({
  activeProfile,
  onUpdateMissionStatus,
  onAddMission,
  onAddActivity,
  position,
  error,
  suggestedSites,
  hotspotsUpdatedAt,
  userId,
}: MissionPlanningProps) {
  const risk = assessRisk(weatherSnapshot, airspaceSnapshot);
  const { mode } = useTheme();
  const missionsWithStatus = activeProfile.missions;
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [objective, setObjective] = useState("");
  const [altitudeFt, setAltitudeFt] = useState(200);
  const [durationMin, setDurationMin] = useState(15);
  const [riskLevel, setRiskLevel] = useState<RiskLevel>("Moderate");
  const [latitude, setLatitude] = useState(33.45);
  const [longitude, setLongitude] = useState(-111.94);
  const [scheduledAt, setScheduledAt] = useState("");
  const [tags, setTags] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "planned" | "completed">("all");
  const [tagFilter, setTagFilter] = useState("");
  const [alerts, setAlerts] = useState<string[]>([]);
  const [autoMonitor, setAutoMonitor] = useState(true);
  const [selectedLogId, setSelectedLogId] = useState<string | null>(null);

  const handleAddMission = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !location.trim() || !objective.trim()) return;
    onAddMission({
      id: crypto.randomUUID(),
      name: name.trim(),
      location: location.trim(),
      objective: objective.trim(),
      altitudeFt: Number(altitudeFt) || 0,
      durationMin: Number(durationMin) || 0,
      riskLevel,
      status: "planned",
      latitude: Number(latitude) || 0,
      longitude: Number(longitude) || 0,
      scheduledAt: scheduledAt || undefined,
      tags: tags
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
    });
    setName("");
    setLocation("");
    setObjective("");
    setTags("");
  };

  const filteredMissions = useMemo(() => {
    return missionsWithStatus.filter((mission) => {
      if (statusFilter !== "all" && mission.status !== statusFilter) return false;
      if (tagFilter.trim()) {
        const filter = tagFilter.trim().toLowerCase();
        return (mission.tags ?? []).some((tag) => tag.toLowerCase().includes(filter));
      }
      return true;
    });
  }, [missionsWithStatus, statusFilter, tagFilter]);

  const timeline = useMemo(() => {
    return [...missionsWithStatus].sort((a, b) => {
      const aTime = a.scheduledAt ? new Date(a.scheduledAt).getTime() : 0;
      const bTime = b.scheduledAt ? new Date(b.scheduledAt).getTime() : 0;
      return bTime - aTime;
    });
  }, [missionsWithStatus]);

  const selectedLog = useMemo(
    () => activeProfile.flightLogs.find((log) => log.id === selectedLogId) ?? null,
    [activeProfile.flightLogs, selectedLogId]
  );

  const pushAlert = (message: string, badge: string) => {
    setAlerts((current) => [message, ...current].slice(0, 4));
    onAddActivity({
      id: crypto.randomUUID(),
      type: "alert",
      label: message,
      badge,
      timestamp: new Date().toISOString(),
    });
  };

  useEffect(() => {
    if (!autoMonitor) return;
    const timer = window.setInterval(() => {
      const pick = Math.random() > 0.5
        ? { message: "LAANC requirement switched to Required", badge: "LAANC" }
        : { message: "New TFR detected in operational area", badge: "TFR" };
      pushAlert(pick.message, pick.badge);
    }, 180000);
    return () => window.clearInterval(timer);
  }, [autoMonitor]);

  return (
    <div className="page-grid">
      <section className="card">
        <h2>Mission Planning</h2>
        <p className="muted">
          Validate FAA constraints, evaluate risk, and brief the flight plan in one place.
        </p>
        <div className="info-grid">
          <div>
            <h4>Weather Snapshot</h4>
            <p>{weatherSnapshot.condition}</p>
            <p className="muted">
              Wind {weatherSnapshot.windKts} kts · Visibility {weatherSnapshot.visibilityMi} mi ·
              Ceiling {weatherSnapshot.ceilingFt} ft
            </p>
          </div>
          <div>
            <h4>Airspace Snapshot</h4>
            <p>{airspaceSnapshot.classification}</p>
            <p className="muted">
              LAANC {airspaceSnapshot.laancRequired ? "Required" : "Not required"} ·
              TFR {airspaceSnapshot.tfrActive ? "Active" : "Clear"}
            </p>
          </div>
          <div>
            <h4>Operational Risk</h4>
            <p className={`risk-pill risk-${risk.toLowerCase()}`}>{risk}</p>
            <p className="muted">Auto-scored from weather + airspace conditions.</p>
          </div>
        </div>
      </section>

      <section className="card">
        <h2>Planned Missions</h2>
        <div className="export-row">
          <button
            className="ghost-btn"
            type="button"
            onClick={() => exportMissionsToCsv(missionsWithStatus)}
            disabled={!missionsWithStatus.length}
          >
            Export CSV
          </button>
          <button
            className="ghost-btn"
            type="button"
            onClick={() => exportMissionsToGeoJson(missionsWithStatus)}
            disabled={!missionsWithStatus.length}
          >
            Export GeoJSON
          </button>
          <button
            className="ghost-btn"
            type="button"
            onClick={() => exportMissionsToKml(missionsWithStatus)}
            disabled={!missionsWithStatus.length}
          >
            Export KML
          </button>
          <button
            className="ghost-btn"
            type="button"
            onClick={() => exportMissionsToJson(missionsWithStatus)}
            disabled={!missionsWithStatus.length}
          >
            Export JSON
          </button>
          <button
            className="ghost-btn"
            type="button"
            onClick={() => exportMissionsToQgcPlan(missionsWithStatus)}
            disabled={!missionsWithStatus.length}
          >
            Export QGC Plan
          </button>
          <button
            className="ghost-btn"
            type="button"
            onClick={() => exportMissionsToWaypoints(missionsWithStatus)}
            disabled={!missionsWithStatus.length}
          >
            Export Waypoints
          </button>
          <button
            className="ghost-btn"
            type="button"
            onClick={() => exportMissionsToLitchiCsv(missionsWithStatus)}
            disabled={!missionsWithStatus.length}
          >
            Export Litchi CSV
          </button>
          <button
            className="ghost-btn"
            type="button"
            onClick={() => void exportMissionsToWpmlKmz(missionsWithStatus)}
            disabled={!missionsWithStatus.length}
          >
            Export DJI WPML KMZ
          </button>
        </div>
        <form className="inline-form" onSubmit={handleAddMission}>
          <div className="form-row">
            <label>
              Mission Name
              <input
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. Substation Perimeter Scan"
                required
              />
            </label>
            <label>
              Location
              <input
                type="text"
                value={location}
                onChange={(event) => setLocation(event.target.value)}
                placeholder="e.g. Mesa Ridge Facility"
                required
              />
            </label>
          </div>
          <div className="form-row">
            <label>
              Objective
              <input
                type="text"
                value={objective}
                onChange={(event) => setObjective(event.target.value)}
                placeholder="Thermal sweep and asset inspection"
                required
              />
            </label>
            <label>
              Risk Level
              <select value={riskLevel} onChange={(event) => setRiskLevel(event.target.value as RiskLevel)}>
                <option value="Low">Low</option>
                <option value="Moderate">Moderate</option>
                <option value="High">High</option>
              </select>
            </label>
          </div>
          <div className="form-row">
            <label>
              Altitude (ft AGL)
              <input
                type="number"
                min={0}
                value={altitudeFt}
                onChange={(event) => setAltitudeFt(Number(event.target.value))}
                required
              />
            </label>
            <label>
              Duration (min)
              <input
                type="number"
                min={1}
                value={durationMin}
                onChange={(event) => setDurationMin(Number(event.target.value))}
                required
              />
            </label>
          </div>
          <div className="form-row">
            <label>
              Latitude
              <input
                type="number"
                step="0.0001"
                value={latitude}
                onChange={(event) => setLatitude(Number(event.target.value))}
                required
              />
            </label>
            <label>
              Longitude
              <input
                type="number"
                step="0.0001"
                value={longitude}
                onChange={(event) => setLongitude(Number(event.target.value))}
                required
              />
            </label>
          </div>
          <div className="form-row">
            <label>
              Scheduled At
              <input
                type="datetime-local"
                value={scheduledAt}
                onChange={(event) => setScheduledAt(event.target.value)}
              />
            </label>
            <label>
              Tags (comma-separated)
              <input
                type="text"
                value={tags}
                onChange={(event) => setTags(event.target.value)}
                placeholder="inspection, thermal, mapping"
              />
            </label>
          </div>
          <button className="primary-btn" type="submit">
            Add Planned Mission
          </button>
        </form>
        <div className="filter-row">
          <label>
            Status
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as "all" | "planned" | "completed")}>
              <option value="all">All</option>
              <option value="planned">Planned</option>
              <option value="completed">Completed</option>
            </select>
          </label>
          <label>
            Tag filter
            <input
              type="text"
              value={tagFilter}
              onChange={(event) => setTagFilter(event.target.value)}
              placeholder="thermal"
            />
          </label>
          <button
            className="ghost-btn"
            type="button"
            onClick={() => {
              setStatusFilter("all");
              setTagFilter("");
            }}
          >
            Clear Filters
          </button>
        </div>
        <div className="list">
          {filteredMissions.map((plan) => (
            <div key={plan.id} className="plan-row">
              <div>
                <h4>{plan.name}</h4>
                <p className="muted">{plan.location}</p>
                <p>{plan.objective}</p>
                {plan.tags?.length ? (
                  <div className="tag-row">
                    {plan.tags.map((tag) => (
                      <span key={tag} className="tag-pill">{tag}</span>
                    ))}
                  </div>
                ) : null}
              </div>
              <div className="plan-meta">
                <span>{plan.altitudeFt} ft AGL</span>
                <span>{plan.durationMin} min</span>
                <span>{plan.scheduledAt ? new Date(plan.scheduledAt).toLocaleString() : "Not scheduled"}</span>
                <span className={`pill pill-${plan.riskLevel.toLowerCase()}`}>{plan.riskLevel}</span>
                <div className="status-toggle">
                  <button
                    className={plan.status === "planned" ? "status-btn active" : "status-btn"}
                    onClick={() => onUpdateMissionStatus(plan.id, "planned")}
                    type="button"
                  >
                    Planned
                  </button>
                  <button
                    className={plan.status === "completed" ? "status-btn active" : "status-btn"}
                    onClick={() => onUpdateMissionStatus(plan.id, "completed")}
                    type="button"
                  >
                    Completed
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <MissionMap
        missions={missionsWithStatus}
        flightLogs={activeProfile.flightLogs}
        currentPosition={position}
        suggestedSites={suggestedSites}
        theme={mode}
        onLogSelect={setSelectedLogId}
        hotspotsUpdatedAt={hotspotsUpdatedAt}
        userId={userId}
      />

      <section className="card">
        <h3>Selected Flight Log</h3>
        {selectedLog ? (
          <div className="list">
            <div className="list-item">
              <div>
                <h4>{selectedLog.location}</h4>
                <p className="muted">
                  {selectedLog.date} · {selectedLog.durationMin} min
                  {selectedLog.latitude && selectedLog.longitude
                    ? ` · ${selectedLog.latitude.toFixed(4)}, ${selectedLog.longitude.toFixed(4)}`
                    : ""}
                </p>
              </div>
              <button className="ghost-btn" type="button" onClick={() => setSelectedLogId(null)}>
                Clear
              </button>
            </div>
            <p className="muted">{selectedLog.notes}</p>
          </div>
        ) : (
          <p className="muted">Click a log pin on the map to view details.</p>
        )}
      </section>

      <section className="card">
        <h3>Operational Alerts</h3>
        <p className="muted">Monitor LAANC and TFR changes for your planning area.</p>
        <div className="alert-row">
          <button className="ghost-btn" type="button" onClick={() => pushAlert("LAANC requirement switched to Required", "LAANC")}>Simulate LAANC Change</button>
          <button className="ghost-btn" type="button" onClick={() => pushAlert("New TFR detected in operational area", "TFR")}>Simulate TFR Alert</button>
          <button className="ghost-btn" type="button" onClick={() => setAutoMonitor((prev) => !prev)}>
            {autoMonitor ? "Pause Auto Monitor" : "Resume Auto Monitor"}
          </button>
        </div>
        {alerts.length ? (
          <ul className="alert-list">
            {alerts.map((alert) => (
              <li key={alert}>{alert}</li>
            ))}
          </ul>
        ) : (
          <p className="muted">No new alerts detected.</p>
        )}
      </section>

      <section className="card">
        <h3>Mission Timeline</h3>
        <div className="timeline">
          {timeline.map((mission) => (
            <div key={mission.id} className="timeline-item">
              <div className={`timeline-dot status-${mission.status}`} />
              <div>
                <h4>{mission.name}</h4>
                <p className="muted">
                  {mission.scheduledAt ? new Date(mission.scheduledAt).toLocaleString() : "Unscheduled"} · {mission.location}
                </p>
                <p className="muted">{mission.objective}</p>
              </div>
              <span className={`pill pill-${mission.riskLevel.toLowerCase()}`}>{mission.riskLevel}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <h3>Current Location</h3>
        {position ? (
          <p>
            Lat {position.latitude.toFixed(5)} · Lng {position.longitude.toFixed(5)}
            {position.accuracy ? ` · ±${Math.round(position.accuracy)}m` : ""}
          </p>
        ) : (
          <p className="muted">{error ?? "Waiting for GPS signal..."}</p>
        )}
      </section>

      <section className="card">
        <h3>Suggested Places to Fly</h3>
        <div className="list">
          {suggestedSites.map((site) => (
            <div key={site.id} className="list-item">
              <div>
                <h4>{site.name}</h4>
                <p className="muted">{site.type}</p>
              </div>
              <span className="pill">{site.latitude.toFixed(3)}, {site.longitude.toFixed(3)}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <h2>FAA Readiness Checklist</h2>
        <ul className="bullet-list">
          <li>Confirm Remote ID broadcasting is active.</li>
          <li>Confirm visual observer briefed and communication plan set.</li>
          <li>Verify aircraft firmware and geofence updates.</li>
          <li>Check NOTAMs and TFRs before takeoff.</li>
        </ul>
      </section>
    </div>
  );
}
