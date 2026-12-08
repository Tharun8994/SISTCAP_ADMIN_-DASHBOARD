import { useState, useEffect } from 'react';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import { Link } from 'react-router-dom';
import { db } from '../firebase';
import { useGpsTracker } from '../services/gps-tracker';
import Header from '../components/Header';

export default function BusFleet() {
  const [routes, setRoutes] = useState([]);
  const [errorMsg, setErrorMsg] = useState(null);
  const { busLocation, isConnected, isStale } = useGpsTracker();

  useEffect(() => {
    const q = query(collection(db, 'bus_routes'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snap) => setRoutes(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (err) => setErrorMsg(err.message)
    );
    return () => unsub();
  }, []);

  return (
    <>
      <Header
        title="Bus Fleet"
        subtitle="Cloud-synced active fleet, assigned drivers & live GPS unit status"
      >
        <span className="badge badge-blue">{routes.length} Buses</span>
        <Link to="/routes" className="btn btn-primary" style={{ textDecoration: 'none' }}>
          Manage Routes & Drivers
        </Link>
      </Header>

      <div className="page-container fade-in">
        {errorMsg && (
          <div className="feedback-banner error" style={{ marginBottom: 16 }}>
            {errorMsg}
          </div>
        )}

        <div className="stats-grid" style={{ marginBottom: 24 }}>
          <div className="card stat-card">
            <div className="stat-icon blue">🚌</div>
            <div className="stat-value">{routes.length}</div>
            <div className="stat-label">Registered Buses (Cloud)</div>
          </div>
          <div className="card stat-card">
            <div className="stat-icon green">📡</div>
            <div
              className="stat-value"
              style={{ fontSize: 22, color: isStale ? '#ff3b30' : (isConnected ? '#34c759' : '#ff9500') }}
            >
              {isStale ? 'Signal Stale' : (isConnected ? 'GPS Live' : 'Waiting GPS')}
            </div>
            <div className="stat-label">Hardware Tracker Unit</div>
          </div>
          <div className="card stat-card">
            <div className="stat-icon orange">🏎️</div>
            <div className="stat-value">{busLocation ? busLocation.speed.toFixed(0) : '—'}</div>
            <div className="stat-label">Live Speed (km/h)</div>
          </div>
        </div>

        <div className="card">
          <div className="card-title">Fleet Roster (Synced Across All Devices)</div>
          {routes.length === 0 ? (
            <div className="empty-state" style={{ padding: '44px 20px' }}>
              <div className="empty-icon">🚌</div>
              <div className="empty-title">No Buses Registered Yet</div>
              <div className="empty-desc">
                Add a bus number, driver name, and route stops in the Routes tab to populate your cloud fleet.
              </div>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table>
                <thead>
                  <tr>
                    <th>Bus No.</th>
                    <th>Route</th>
                    <th>Driver</th>
                    <th>Contact</th>
                    <th>Timing</th>
                    <th>Telemetry</th>
                  </tr>
                </thead>
                <tbody>
                  {routes.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <span className="badge badge-blue">🚌 {r.busNumber}</span>
                      </td>
                      <td style={{ fontWeight: 600 }}>{r.routeTitle}</td>
                      <td>{r.driverName}</td>
                      <td style={{ color: 'var(--text-secondary)' }}>{r.driverPhone || '—'}</td>
                      <td style={{ color: 'var(--text-secondary)' }}>{r.timing || '—'}</td>
                      <td>
                        <span className={`badge ${isStale ? 'badge-orange' : (isConnected ? 'badge-green' : 'badge-blue')}`}>
                          {isStale ? 'Standby' : (isConnected ? 'ESP32 Linked' : 'Scheduled')}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
