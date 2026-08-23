import { useState, useEffect } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { useGpsTracker } from '../services/gps-tracker';
import Header from '../components/Header';

export default function Dashboard() {
  const [geofences, setGeofences] = useState([]);
  
  // 🔥 Live GPS from ESP32
  const { busLocation, isConnected, isStale, history, error, deleteHistoryItem } = useGpsTracker();

  useEffect(() => {
    const unsubGeofences = onSnapshot(collection(db, 'geofences'), (snap) => {
      setGeofences(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });
    return () => { unsubGeofences(); };
  }, []);

  const activeBuses = isConnected ? 1 : 0;

  return (
    <>
      <Header title="Dashboard" subtitle="Fleet overview" />
      
      <div className="page-container fade-in">
        <div className="stats-grid">
          <div className="card stat-card">
            <div className="stat-icon blue">🚌</div>
            <div className="stat-value">{activeBuses}</div>
            <div className="stat-label">Active Buses</div>
          </div>

          <div className="card stat-card">
            <div className="stat-icon green">📡</div>
            <div className="stat-value" style={{ color: isStale ? '#ff3b30' : (isConnected ? '#34c759' : '#ff9500'), fontSize: 20 }}>
              {isStale ? 'Signal Lost' : (isConnected ? 'Online' : 'Offline')}
            </div>
            <div className="stat-label">GPS Signal</div>
          </div>

          <div className="card stat-card">
            <div className="stat-icon purple">📍</div>
            <div className="stat-value">{geofences.length}</div>
            <div className="stat-label">Active Geofences</div>
          </div>

          <div className="card stat-card">
            <div className="stat-icon orange">🏎️</div>
            <div className="stat-value">{busLocation ? busLocation.speed.toFixed(0) : '—'}</div>
            <div className="stat-label">Current Speed (km/h)</div>
          </div>
        </div>

        {/* Content Grid */}
        <div className="content-grid">
          {/* Bus Tracker Status */}
          <div className="card">
            <div className="card-title">Bus Tracker</div>
            <table>
              <thead>
                <tr>
                  <th>Bus</th>
                  <th>Latitude</th>
                  <th>Longitude</th>
                  <th>Status</th>
                  <th>Speed</th>
                </tr>
              </thead>
              <tbody>
                {isConnected && busLocation ? (
                  <tr>
                    <td><strong>🚌 ESP32 Tracker</strong></td>
                    <td>{busLocation.lat.toFixed(6)}</td>
                    <td>{busLocation.lng.toFixed(6)}</td>
                    <td>
                      {isStale ? (
                        <span className="badge" style={{ background: 'rgba(255,59,48,0.12)', color: '#c91b12' }}>
                          <span className="status-dot red" style={{ background: '#ff3b30' }}></span> Offline (Lost)
                        </span>
                      ) : (
                        <span className="badge badge-green">
                          <span className="status-dot green"></span> Active
                        </span>
                      )}
                    </td>
                    <td>{busLocation.speed.toFixed(1)} km/h</td>
                  </tr>
                ) : (
                  <tr>
                    <td colSpan="5" style={{ textAlign: 'center', padding: 32, color: 'var(--text-secondary)' }}>
                      {error 
                        ? '⚠️ ' + error
                        : 'Waiting for GPS signal from ESP32...'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Live GPS Details */}
          <div className="card">
            <div className="card-title">GPS Details</div>
            {isConnected && busLocation ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '4px 0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--border-light)' }}>
                  <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Latitude</span>
                  <span style={{ fontSize: 14, fontWeight: 600, fontFamily: 'monospace' }}>{busLocation.lat.toFixed(6)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--border-light)' }}>
                  <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Longitude</span>
                  <span style={{ fontSize: 14, fontWeight: 600, fontFamily: 'monospace' }}>{busLocation.lng.toFixed(6)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--border-light)' }}>
                  <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Speed</span>
                  <span style={{ fontSize: 14, fontWeight: 600 }}>{busLocation.speed.toFixed(1)} km/h</span>
                </div>
                {busLocation.satellites > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--border-light)' }}>
                    <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Satellites</span>
                    <span style={{ fontSize: 14, fontWeight: 600 }}>{busLocation.satellites}</span>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0' }}>
                  <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Last Update</span>
                  <span style={{ fontSize: 13, fontWeight: 500, color: isStale ? 'var(--system-red)' : 'var(--system-green)' }}>
                    {isStale ? 'Stale 🔴' : 'Live 🟢'}
                  </span>
                </div>
              </div>
            ) : (
              <div className="empty-state" style={{ padding: '32px 16px' }}>
                <div className="empty-icon">📡</div>
                <div className="empty-desc">
                  {error 
                    ? 'Check GPS config in src/config/gps-config.js'
                    : 'Waiting for GPS data from ESP32...'}
                </div>
              </div>
            )}
          </div>
          
          {/* Offline Trip History */}
          <div className="card" style={{ gridColumn: '1 / -1' }}>
            <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 20 }}>{isStale ? '🔴 🕰️' : '🕰️'}</span> 
              Testing History (Local Cache)
            </div>
            
            {history && history.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '8px 0' }}>
                {history.map((h, i) => (
                  <div key={h.id} style={{ 
                    display: 'flex', gap: 16, alignItems: 'flex-start',
                    padding: '12px', background: i === 0 ? 'rgba(0,122,255,0.05)' : 'transparent',
                    borderRadius: 12, border: '1px solid var(--border-light)'
                  }}>
                    <div style={{ 
                      width: 12, height: 12, borderRadius: '50%', 
                      background: i === 0 ? (isStale ? '#ff3b30' : '#34c759') : '#ccc', 
                      marginTop: 4, flexShrink: 0 
                    }}></div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>{h.address}</div>
                      <div style={{ display: 'flex', gap: 16, marginTop: 4, fontSize: 13, color: 'var(--text-secondary)' }}>
                        <span>📅 {new Date(h.timestamp).toLocaleDateString()}</span>
                        <span>⏱️ {new Date(h.timestamp).toLocaleTimeString()}</span>
                        <span style={{ fontFamily: 'monospace' }}>📍 {h.lat.toFixed(5)}, {h.lng.toFixed(5)}</span>
                      </div>
                    </div>
                    <button 
                      onClick={() => deleteHistoryItem(h.id)} 
                      style={{ 
                        background: 'transparent', border: 'none', cursor: 'pointer',
                        color: 'var(--system-red)', fontSize: 16, padding: '4px 8px',
                        opacity: 0.7 
                      }}
                      onMouseOver={(e) => e.currentTarget.style.opacity = '1'}
                      onMouseOut={(e) => e.currentTarget.style.opacity = '0.7'}
                      title="Delete this history record"
                    >
                      🗑️
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-state" style={{ padding: '32px 16px' }}>
                <div className="empty-icon">📝</div>
                <div className="empty-desc">No previous testing history found in local cache.</div>
              </div>
            )}
          </div>

        </div>
      </div>
    </>
  );
}
