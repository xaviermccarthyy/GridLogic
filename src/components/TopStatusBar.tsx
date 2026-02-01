import { airspaceSnapshot, weatherSnapshot } from "../data/mockData";
import { assessRisk } from "../utils/risk";

export function TopStatusBar() {
  const risk = assessRisk(weatherSnapshot, airspaceSnapshot);

  return (
    <div className="status-grid">
      <div className="status-card">
        <p className="status-label">Weather</p>
        <p className="status-value">{weatherSnapshot.condition}</p>
        <p className="status-meta">
          Wind {weatherSnapshot.windKts} kts · Vis {weatherSnapshot.visibilityMi} mi ·
          Ceiling {weatherSnapshot.ceilingFt} ft
        </p>
      </div>
      <div className="status-card">
        <p className="status-label">Airspace</p>
        <p className="status-value">{airspaceSnapshot.classification}</p>
        <p className="status-meta">
          LAANC {airspaceSnapshot.laancRequired ? "Required" : "Not required"} ·
          TFR {airspaceSnapshot.tfrActive ? "Active" : "Clear"}
        </p>
      </div>
      <div className="status-card status-card--risk">
        <p className="status-label">Operational Risk</p>
        <p className={`status-value risk-${risk.toLowerCase()}`}>{risk}</p>
        <p className="status-meta">Live assessment for current planning area</p>
      </div>
    </div>
  );
}
