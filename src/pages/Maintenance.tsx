import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { PilotProfile } from "../hooks/useProfiles";
import { apiRequest } from "../utils/api";

interface MaintenanceItem {
  id: string;
  name: string;
  intervalHours: number;
  lastCompletedHours: number;
  notes?: string | null;
}

interface MaintenanceProps {
  activeProfile: PilotProfile;
  token: string | null;
}

export default function Maintenance({ activeProfile, token }: MaintenanceProps) {
  const totalHours = useMemo(
    () => activeProfile.flightLogs.reduce((sum, log) => sum + (log.durationMin ?? 0) / 60, 0),
    [activeProfile.flightLogs]
  );
  const [maintenanceItems, setMaintenanceItems] = useState<MaintenanceItem[]>([]);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [newMaintenanceName, setNewMaintenanceName] = useState("");
  const [newMaintenanceInterval, setNewMaintenanceInterval] = useState(10);
  const [newMaintenanceNotes, setNewMaintenanceNotes] = useState("");
  const retryRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const getErrorMessage = (error: unknown, fallback: string) => {
    if (error instanceof Error && error.message) {
      if (error.message.includes("Failed to fetch") || error.message.includes("NetworkError")) {
        return "Backend offline. Start the server to sync maintenance.";
      }
      return error.message;
    }
    return fallback;
  };

  const maintenanceDueCount = maintenanceItems.filter(
    (item) => totalHours - item.lastCompletedHours >= item.intervalHours
  ).length;

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    const load = async () => {
      try {
        const response = await apiRequest<{ items: MaintenanceItem[] }>("/api/maintenance", {}, token);
        if (cancelled) return;
        setMaintenanceItems(response.items ?? []);
        setSyncError(null);
      } catch (error) {
        if (cancelled) return;
        setSyncError(getErrorMessage(error, "Unable to sync maintenance data."));
        if (!retryRef.current) {
          retryRef.current = setTimeout(() => {
            retryRef.current = null;
            if (!cancelled) load();
          }, 10000);
        }
      }
    };
    load();
    return () => {
      cancelled = true;
      if (retryRef.current) {
        clearTimeout(retryRef.current);
        retryRef.current = null;
      }
    };
  }, [token, reloadKey]);

  const handleMarkMaintenanceComplete = async (id: string) => {
    if (!token) {
      setSyncError("Sign in to update maintenance items.");
      return;
    }
    try {
      const response = await apiRequest<{ item: MaintenanceItem }>(
        `/api/maintenance/${id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ lastCompletedHours: totalHours }),
        },
        token
      );
      setMaintenanceItems((current) =>
        current.map((entry) => (entry.id === id ? response.item : entry))
      );
      setSyncError(null);
    } catch (error) {
      setSyncError(getErrorMessage(error, "Unable to update maintenance status."));
    }
  };

  const handleAddMaintenance = async (event: FormEvent) => {
    event.preventDefault();
    if (!newMaintenanceName.trim()) return;
    if (!token) {
      setSyncError("Sign in to add maintenance items.");
      return;
    }
    try {
      const response = await apiRequest<{ item: MaintenanceItem }>(
        "/api/maintenance",
        {
          method: "POST",
          body: JSON.stringify({
            name: newMaintenanceName.trim(),
            intervalHours: Number(newMaintenanceInterval) || 0,
            lastCompletedHours: totalHours,
            notes: newMaintenanceNotes.trim() || null,
          }),
        },
        token
      );
      setMaintenanceItems((current) => [response.item, ...current]);
      setSyncError(null);
      setNewMaintenanceName("");
      setNewMaintenanceInterval(10);
      setNewMaintenanceNotes("");
    } catch (error) {
      setSyncError(getErrorMessage(error, "Unable to add maintenance item."));
    }
  };

  return (
    <div className="page-grid">
      {syncError ? (
        <section className="card callout-card">
          <div>
            <h3>Maintenance sync issue</h3>
            <p className="muted">{syncError}</p>
          </div>
          <button className="ghost-btn" type="button" onClick={() => setReloadKey((key) => key + 1)}>
            Retry sync
          </button>
        </section>
      ) : null}

      <section className="card">
        <h2>Maintenance</h2>
        <p className="muted">Total flight time: {totalHours.toFixed(1)} hrs</p>
        <p className="muted small">
          Default intervals are preloaded so you can track propellers, batteries, and inspections right away.
        </p>
        {maintenanceDueCount ? (
          <div className="list-item maintenance-alert">
            <div>
              <h4>Maintenance due</h4>
              <p className="muted">{maintenanceDueCount} item(s) need attention.</p>
            </div>
            <span className="pill pill-due">Due</span>
          </div>
        ) : (
          <p className="muted">No maintenance items due.</p>
        )}
        <div className="list">
          {maintenanceItems.map((item) => {
            const nextDue = item.lastCompletedHours + item.intervalHours;
            const remaining = nextDue - totalHours;
            const isDue = remaining <= 0;
            return (
              <div key={item.id} className="list-item">
                <div>
                  <h4>{item.name}</h4>
                  <p className="muted">
                    Interval {item.intervalHours} hrs · Next due at {nextDue.toFixed(1)} hrs
                  </p>
                  {item.notes ? <p className="muted small">{item.notes}</p> : null}
                </div>
                <div className="row-actions">
                  <span className={isDue ? "pill pill-due" : "pill pill-ok"}>
                    {isDue ? "Due" : `${remaining.toFixed(1)} hrs`}
                  </span>
                  <button
                    className="ghost-btn"
                    type="button"
                    onClick={() => handleMarkMaintenanceComplete(item.id)}
                  >
                    Mark complete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        <form className="inline-form" onSubmit={handleAddMaintenance}>
          <div className="form-row">
            <label>
              Item name
              <input
                type="text"
                value={newMaintenanceName}
                onChange={(event) => setNewMaintenanceName(event.target.value)}
                placeholder="e.g., Gimbal calibration"
              />
            </label>
            <label>
              Interval (hrs)
              <input
                type="number"
                min={1}
                value={newMaintenanceInterval}
                onChange={(event) => setNewMaintenanceInterval(Number(event.target.value))}
              />
            </label>
            <label>
              Notes
              <input
                type="text"
                value={newMaintenanceNotes}
                onChange={(event) => setNewMaintenanceNotes(event.target.value)}
                placeholder="Optional"
              />
            </label>
          </div>
          <button className="primary-btn" type="submit">
            Add maintenance item
          </button>
        </form>
      </section>
    </div>
  );
}
