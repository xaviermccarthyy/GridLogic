import { airspaceSnapshot, weatherSnapshot } from "../data/mockData";

export default function LiveCompanion() {
  return (
    <div className="page-grid">
      <section className="card">
        <h2>Live Mission Companion</h2>
        <p className="muted">
          Keep critical flight data, emergency steps, and quick notes in one glance.
        </p>
      </section>

      <section className="card">
        <h3>Live Snapshot</h3>
        <div className="info-grid">
          <div>
            <p className="muted">Wind</p>
            <h4>{weatherSnapshot.windKts} kts</h4>
          </div>
          <div>
            <p className="muted">Visibility</p>
            <h4>{weatherSnapshot.visibilityMi} mi</h4>
          </div>
          <div>
            <p className="muted">Ceiling</p>
            <h4>{weatherSnapshot.ceilingFt} ft</h4>
          </div>
          <div>
            <p className="muted">Airspace</p>
            <h4>{airspaceSnapshot.classification}</h4>
          </div>
        </div>
      </section>

      <section className="card">
        <h3>Emergency Procedures</h3>
        <ul className="bullet-list">
          <li>Lost link: Execute RTH, verify landing zone clear.</li>
          <li>Battery critical: Descend to safe altitude and land immediately.</li>
          <li>Unexpected manned traffic: Descend and yield right-of-way.</li>
        </ul>
      </section>

      <section className="card">
        <h3>Quick Notes</h3>
        <textarea className="notes" placeholder="Log anomalies, asset IDs, or coordination notes." rows={5} />
      </section>
    </div>
  );
}
