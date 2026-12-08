import { useState, useEffect } from 'react';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import { Link } from 'react-router-dom';
import { db } from '../firebase';
import { useGpsTracker } from '../services/gps-tracker';
import { useLiveBuses } from '../services/live-buses';
import Header from '../components/Header';

export default function BusFleet() {
  const [routes, setRoutes] = useState([]);
  const [errorMsg, setErrorMsg] = useState(null);
  const { busLocation, isConnected, isStale } = useGpsTracker();
  const { activeBuses: activeByodBuses } = useLiveBuses();
  const totalLive = activeByodBuses.length + (isConnected && !isStale ? 1 : 0);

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
        subtitle="Cloud-synced active fleet, attached BYOD drivers & live GPS unit status"
      >
        <span className="badge badge-green">{totalLive} Live</span>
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
              style={{ fontSize: 22, color: totalLive > 0 ? '#34c759' : (isStale ? '#ff3b30' : '#ff9500') }}
            >
              {totalLive > 0 ? `${totalLive} Live` : (isStale ? 'Signal Stale' : 'Waiting GPS')}
            </div>
            <div className="stat-label">Live GPS Transmitters</div>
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
                  {routes.map((r) => {
                    const liveByod = activeByodBuses.find(
                      (b) => (b.busNumber || '').toLowerCase() === (r.busNumber || '').toLowerCase()
                    );
                    return (
                      <tr key={r.id}>
                        <td>
                          <span className="badge badge-blue">🚌 {r.busNumber}</span>
                        </td>
                        <td style={{ fontWeight: 600 }}>{r.routeTitle}</td>
                        <td>
                          {liveByod ? (
                            <>
                              <strong>{liveByod.driverName}</strong> (Age {liveByod.driverAge})
                            </>
                          ) : (
                            r.driverName
                          )}
                        </td>
                        <td style={{ color: 'var(--text-secondary)' }}>
                          {liveByod ? liveByod.driverPhone : (r.driverPhone || '—')}
                        </td>
                        <td style={{ color: 'var(--text-secondary)' }}>{r.timing || '—'}</td>
                        <td>
                          {liveByod ? (
                            <span className="badge badge-green">
                              BYOD Live ({Number(liveByod.speed || 0).toFixed(0)} km/h)
                            </span>
                          ) : (
                            <span className={`badge ${isStale ? 'badge-orange' : (isConnected ? 'badge-green' : 'badge-blue')}`}>
                              {isStale ? 'Standby' : (isConnected ? 'ESP32 Linked' : 'Scheduled')}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
