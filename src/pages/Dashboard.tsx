import { MetricCard } from "../components/MetricCard";
import { preflightChecklist } from "../data/mockData";
import type { PilotProfile } from "../hooks/useProfiles";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { FlightLogEntry, JobCostEntry } from "../types";
import { apiRequest } from "../utils/api";
import { exportFlightLogsToCsv, printFlightLogs, exportJobCostsToPdf } from "../utils/exporters";

interface DashboardProps {
  activeProfile: PilotProfile;
  onAddFlightLog: (log: FlightLogEntry) => void;
  roleLabel: "pilot" | "admin" | "owner";
  token: string | null;
  selectedLogId?: string | null;
  onClearSelectedLog?: () => void;
  hotspotsUpdatedAt?: string | null;
  locationLoggingEnabled?: boolean;
}

export default function Dashboard({
  activeProfile,
  onAddFlightLog,
  roleLabel,
  token,
  selectedLogId,
  onClearSelectedLog,
  hotspotsUpdatedAt,
  locationLoggingEnabled = false,
}: DashboardProps) {
  const pendingChecklist = preflightChecklist.filter((item) => item.status !== "done").length;
  const completedMissions = activeProfile.missions.filter((mission) => mission.status === "completed").length;
  const [logDate, setLogDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [logLocation, setLogLocation] = useState("");
  const [logLatitude, setLogLatitude] = useState("");
  const [logLongitude, setLogLongitude] = useState("");
  const [logDuration, setLogDuration] = useState(15);
  const [logNotes, setLogNotes] = useState("");
  const [authCount, setAuthCount] = useState<number | null>(null);
  const [locationCount, setLocationCount] = useState<number | null>(null);
  const [jobs, setJobs] = useState<JobCostEntry[]>([]);
  const [jobClient, setJobClient] = useState("");
  const [jobName, setJobName] = useState("");
  const [jobDate, setJobDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [jobHours, setJobHours] = useState(1);
  const [jobRate, setJobRate] = useState(125);
  const [jobTravel, setJobTravel] = useState(0);
  const [jobMisc, setJobMisc] = useState(0);
  const [jobDiscount, setJobDiscount] = useState(0);
  const [jobTax, setJobTax] = useState(0);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [jobsReloadKey, setJobsReloadKey] = useState(0);
  const [dismissedNotice, setDismissedNotice] = useState(() => {
    try {
      return window.localStorage.getItem("uas-pilot-disclaimer-dismissed") === "true";
    } catch {
      return false;
    }
  });
  const [dismissedOnboarding, setDismissedOnboarding] = useState(() => {
    try {
      return window.localStorage.getItem("uas-pilot-onboarding-dismissed") === "true";
    } catch {
      return false;
    }
  });

  const isAdmin = roleLabel === "admin" || roleLabel === "owner";
  const recentActivity = useMemo(() => activeProfile.activity.slice(0, 6), [activeProfile.activity]);
  const selectedLog = useMemo(
    () => (selectedLogId ? activeProfile.flightLogs.find((log) => log.id === selectedLogId) ?? null : null),
    [activeProfile.flightLogs, selectedLogId]
  );
  const currency = useMemo(() => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }), []);
  const getErrorMessage = (error: unknown, fallback: string) => {
    if (error instanceof Error && error.message) {
      if (error.message.includes("Failed to fetch") || error.message.includes("NetworkError")) {
        return "Backend offline. Start the server to sync jobs.";
      }
      return error.message;
    }
    return fallback;
  };
  const calcJobTotals = (job: JobCostEntry) => {
    const subtotal = Math.max(0, job.hours * job.rate + job.travelCost + job.miscCost - job.discount);
    const tax = subtotal * (job.taxRate / 100);
    const total = subtotal + tax;
    return { subtotal, tax, total };
  };
  const logRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const jobsRetryRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!selectedLogId) return;
    const target = logRefs.current[selectedLogId];
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [selectedLogId]);

  const handleAddLog = (event: FormEvent) => {
    event.preventDefault();
    if (!logLocation.trim() || !logNotes.trim()) return;
    const latitude = logLatitude.trim() ? Number(logLatitude) : undefined;
    const longitude = logLongitude.trim() ? Number(logLongitude) : undefined;
    onAddFlightLog({
      id: crypto.randomUUID(),
      date: logDate,
      location: logLocation.trim(),
      latitude: Number.isFinite(latitude) ? latitude : undefined,
      longitude: Number.isFinite(longitude) ? longitude : undefined,
      durationMin: Number(logDuration) || 0,
      notes: logNotes.trim(),
    });
    setLogLocation("");
    setLogLatitude("");
    setLogLongitude("");
    setLogNotes("");
  };

  const handleAddJob = async (event: FormEvent) => {
    event.preventDefault();
    if (!jobClient.trim() || !jobName.trim()) return;
    if (!token) {
      setSyncError("Sign in to save job costing entries.");
      return;
    }
    try {
      const response = await apiRequest<{ job: JobCostEntry }>(
        "/api/jobs",
        {
          method: "POST",
          body: JSON.stringify({
            client: jobClient.trim(),
            jobName: jobName.trim(),
            date: jobDate,
            hours: Number(jobHours) || 0,
            rate: Number(jobRate) || 0,
            travelCost: Number(jobTravel) || 0,
            miscCost: Number(jobMisc) || 0,
            discount: Number(jobDiscount) || 0,
            taxRate: Number(jobTax) || 0,
          }),
        },
        token
      );
      setJobs((current) => [response.job, ...current]);
      setSyncError(null);
      setJobClient("");
      setJobName("");
      setJobTravel(0);
      setJobMisc(0);
      setJobDiscount(0);
    } catch (error) {
      setSyncError(getErrorMessage(error, "Unable to save the job entry."));
    }
  };

  const handleRemoveJob = async (id: string) => {
    if (!token) {
      setSyncError("Sign in to remove job entries.");
      return;
    }
    try {
      await apiRequest<{ ok: true }>(`/api/jobs/${id}`, { method: "DELETE" }, token);
      setJobs((current) => current.filter((entry) => entry.id !== id));
      setSyncError(null);
    } catch (error) {
      setSyncError(getErrorMessage(error, "Unable to remove the job entry."));
    }
  };

  useEffect(() => {
    if (!isAdmin || !token) return;
    const headers = { Authorization: `Bearer ${token}` };
    fetch("/api/logs/auth", { headers })
      .then((res) => res.json())
      .then((data) => setAuthCount(data?.logs?.length ?? 0))
      .catch(() => setAuthCount(null));
    fetch("/api/logs/locations", { headers })
      .then((res) => res.json())
      .then((data) => setLocationCount(data?.logs?.length ?? 0))
      .catch(() => setLocationCount(null));
  }, [isAdmin, token]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    const load = async () => {
      try {
        const jobsResponse = await apiRequest<{ jobs: JobCostEntry[] }>("/api/jobs", {}, token);
        if (cancelled) return;
        setJobs(jobsResponse.jobs ?? []);
        setSyncError(null);
      } catch (error) {
        if (cancelled) return;
        setSyncError(getErrorMessage(error, "Unable to sync job data."));
        if (!jobsRetryRef.current) {
          jobsRetryRef.current = setTimeout(() => {
            jobsRetryRef.current = null;
            if (!cancelled) load();
          }, 10000);
        }
      }
    };
    load();
    return () => {
      cancelled = true;
      if (jobsRetryRef.current) {
        clearTimeout(jobsRetryRef.current);
        jobsRetryRef.current = null;
      }
    };
  }, [token, jobsReloadKey]);

  useEffect(() => {
    try {
      window.localStorage.setItem("uas-pilot-disclaimer-dismissed", String(dismissedNotice));
    } catch {
      // ignore storage errors
    }
  }, [dismissedNotice]);

  useEffect(() => {
    try {
      window.localStorage.setItem("uas-pilot-onboarding-dismissed", String(dismissedOnboarding));
    } catch {
      // ignore storage errors
    }
  }, [dismissedOnboarding]);

  return (
    <div className="page-grid">
      {!dismissedOnboarding ? (
        <section className="card callout-card">
          <div>
            <h2>Welcome to the Mission Readiness Hub</h2>
            <p className="muted">
              Start by logging a flight, reviewing compliance checklists, and exploring mission planning.
            </p>
          </div>
          <button className="ghost-btn" type="button" onClick={() => setDismissedOnboarding(true)}>
            Dismiss
          </button>
        </section>
      ) : null}

      {!dismissedNotice ? (
        <section className="card callout-card">
          <div>
            <h3>Advisory Use Only</h3>
            <p className="muted">
              Map layers and recommendations are advisory and may not reflect current FAA authorizations or
              NOTAM/TFR updates. Always verify in official FAA tools.
            </p>
            <p className="muted small">
              Data sources: FAA UAS Facility Maps, NSUFR, FRIA, Recreational Fixed Sites, Prohibited Areas.
            </p>
            {hotspotsUpdatedAt ? (
              <p className="muted small">Community hotspots updated {new Date(hotspotsUpdatedAt).toLocaleString()}.</p>
            ) : null}
          </div>
          <button className="ghost-btn" type="button" onClick={() => setDismissedNotice(true)}>
            Dismiss
          </button>
        </section>
      ) : null}

      {!locationLoggingEnabled ? (
        <section className="card callout-card">
          <div>
            <h3>Location logging is off</h3>
            <p className="muted">Enable location logging in the menu to improve suggested fly zones.</p>
          </div>
        </section>
      ) : null}
      {syncError ? (
        <section className="card callout-card">
          <div>
            <h3>Job sync issue</h3>
            <p className="muted">{syncError}</p>
          </div>
          <button className="ghost-btn" type="button" onClick={() => setJobsReloadKey((key) => key + 1)}>
            Retry sync
          </button>
        </section>
      ) : null}
      <section className="card">
        <h2>Today’s Readiness</h2>
        <p className="muted">
          A unified snapshot of missions, compliance, and readiness for FAA operations.
        </p>
        <div className="metric-grid">
          <MetricCard
            label="Planned Missions"
            value={`${activeProfile.missions.length}`}
            helper="Active queue"
          />
          <MetricCard label="Checklist Items" value={`${pendingChecklist}`} helper="Pending preflight" />
          <MetricCard label="Completed Missions" value={`${completedMissions}`} helper={activeProfile.name} />
          {isAdmin ? (
            <MetricCard
              label="Auth Events"
              value={authCount === null ? "—" : `${authCount}`}
              helper="Last 500"
            />
          ) : null}
          {isAdmin ? (
            <MetricCard
              label="Location Pings"
              value={locationCount === null ? "—" : `${locationCount}`}
              helper="Last 1000"
            />
          ) : null}
        </div>
      </section>

      <section className="card">
        <h2>Mission Queue</h2>
        {activeProfile.missions.length ? (
          <div className="list">
            {activeProfile.missions.map((plan) => (
              <div key={plan.id} className="list-item">
                <div>
                  <h4>{plan.name}</h4>
                  <p className="muted">{plan.location}</p>
                </div>
                <div className="pill">{plan.riskLevel} risk</div>
              </div>
            ))}
          </div>
        ) : (
          <p className="muted">No missions queued yet. Add a mission to get started.</p>
        )}
      </section>

      <section className="card">
        <h2>Selected Flight Log</h2>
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
              {onClearSelectedLog ? (
                <button className="ghost-btn" type="button" onClick={onClearSelectedLog}>
                  Clear
                </button>
              ) : null}
            </div>
            <p className="muted">{selectedLog.notes}</p>
          </div>
        ) : (
          <p className="muted">Click a log pin on the map to view details.</p>
        )}
      </section>

      <section className="card">
        <h2>Recent Flight Logs</h2>
        <div className="export-row">
          <button
            className="ghost-btn"
            type="button"
            onClick={() => exportFlightLogsToCsv(activeProfile.flightLogs)}
            disabled={!activeProfile.flightLogs.length}
          >
            Export CSV
          </button>
          <button
            className="ghost-btn"
            type="button"
            onClick={() => printFlightLogs(activeProfile.flightLogs)}
            disabled={!activeProfile.flightLogs.length}
          >
            Export PDF
          </button>
        </div>
        <form className="inline-form" onSubmit={handleAddLog}>
          <div className="form-row">
            <label>
              Date
              <input
                type="date"
                value={logDate}
                onChange={(event) => setLogDate(event.target.value)}
                required
              />
            </label>
            <label>
              Location
              <input
                type="text"
                value={logLocation}
                onChange={(event) => setLogLocation(event.target.value)}
                placeholder="e.g. East Yard"
                required
              />
            </label>
          </div>
          <div className="form-row">
            <label>
              Duration (min)
              <input
                type="number"
                min={1}
                value={logDuration}
                onChange={(event) => setLogDuration(Number(event.target.value))}
                required
              />
            </label>
            <label>
              Latitude (optional)
              <input
                type="number"
                step="0.0001"
                value={logLatitude}
                onChange={(event) => setLogLatitude(event.target.value)}
                placeholder="33.44"
              />
            </label>
            <label>
              Longitude (optional)
              <input
                type="number"
                step="0.0001"
                value={logLongitude}
                onChange={(event) => setLogLongitude(event.target.value)}
                placeholder="-111.94"
              />
            </label>
            <label>
              Notes
              <input
                type="text"
                value={logNotes}
                onChange={(event) => setLogNotes(event.target.value)}
                placeholder="Outcome, anomalies, follow-up"
                required
              />
            </label>
          </div>
          <button className="primary-btn" type="submit">
            Add Flight Log
          </button>
        </form>
        {activeProfile.flightLogs.length ? (
          <div className="list">
            {activeProfile.flightLogs.map((log) => (
              <div
                key={log.id}
                ref={(node) => {
                  logRefs.current[log.id] = node;
                }}
                className={log.id === selectedLogId ? "list-item list-item--selected" : "list-item"}
              >
                <div>
                  <h4>{log.location}</h4>
                  <p className="muted">{log.date} · {log.durationMin} min</p>
                </div>
                <p className="muted">{log.notes}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="muted">No flight logs yet. Add your first log above.</p>
        )}
      </section>

      <section className="card">
        <h2>Job Costing</h2>
        <div className="export-row">
          <button className="ghost-btn" type="button" onClick={() => exportJobCostsToPdf(jobs)}>
            Export PDF
          </button>
        </div>
        <form className="inline-form" onSubmit={handleAddJob}>
          <div className="form-row">
            <label>
              Client
              <input
                type="text"
                value={jobClient}
                onChange={(event) => setJobClient(event.target.value)}
                placeholder="Client name"
                required
              />
            </label>
            <label>
              Job
              <input
                type="text"
                value={jobName}
                onChange={(event) => setJobName(event.target.value)}
                placeholder="Site survey"
                required
              />
            </label>
            <label>
              Date
              <input
                type="date"
                value={jobDate}
                onChange={(event) => setJobDate(event.target.value)}
              />
            </label>
          </div>
          <div className="form-row">
            <label>
              Hours
              <input
                type="number"
                min={0}
                step="0.25"
                value={jobHours}
                onChange={(event) => setJobHours(Number(event.target.value))}
              />
            </label>
            <label>
              Rate ($/hr)
              <input
                type="number"
                min={0}
                value={jobRate}
                onChange={(event) => setJobRate(Number(event.target.value))}
              />
            </label>
            <label>
              Travel
              <input
                type="number"
                min={0}
                value={jobTravel}
                onChange={(event) => setJobTravel(Number(event.target.value))}
              />
            </label>
            <label>
              Misc
              <input
                type="number"
                min={0}
                value={jobMisc}
                onChange={(event) => setJobMisc(Number(event.target.value))}
              />
            </label>
            <label>
              Discount
              <input
                type="number"
                min={0}
                value={jobDiscount}
                onChange={(event) => setJobDiscount(Number(event.target.value))}
              />
            </label>
            <label>
              Tax (%)
              <input
                type="number"
                min={0}
                step="0.01"
                value={jobTax}
                onChange={(event) => setJobTax(Number(event.target.value))}
              />
            </label>
          </div>
          <button className="primary-btn" type="submit">
            Add job
          </button>
        </form>
        <div className="list">
          {jobs.map((job) => {
            const totals = calcJobTotals(job);
            return (
              <div key={job.id} className="list-item">
                <div>
                  <h4>{job.client} · {job.jobName}</h4>
                  <p className="muted">
                    {job.date} · {job.hours.toFixed(2)} hrs @ {currency.format(job.rate)}
                  </p>
                </div>
                <div className="row-actions">
                  <span className="pill">{currency.format(totals.total)}</span>
                  <button
                    className="ghost-btn"
                    type="button"
                    onClick={() => handleRemoveJob(job.id)}
                  >
                    Remove
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="card">
        <h2>Activity Feed</h2>
        {recentActivity.length ? (
          <div className="list">
            {recentActivity.map((entry) => (
              <div key={entry.id} className="list-item">
                <div>
                  <h4>{entry.label}</h4>
                  <p className="muted">{new Date(entry.timestamp).toLocaleString()}</p>
                </div>
                <span className={`badge badge-${entry.type}`}>{entry.badge ?? entry.type}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="muted">No activity yet. Create a mission or log a flight to get started.</p>
        )}
      </section>
    </div>
  );
}
