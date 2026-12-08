import { useState, useEffect } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { GPS_FIREBASE_URL } from '../config/gps-config';
import { useGpsTracker } from '../services/gps-tracker';
import Header from '../components/Header';

const COLLECTIONS = [
  { key: 'bus_routes', label: 'Bus Routes', icon: '🛣️' },
  { key: 'geofences', label: 'Geofences', icon: '📍' },
  { key: 'safety_measures', label: 'Safety Measures', icon: '🛡️' },
  { key: 'user_notifications', label: 'Notifications', icon: '🔔' },
  { key: 'lost_and_found', label: 'Lost & Found', icon: '📦' },
  { key: 'incident_reports', label: 'Incidents & Feedback', icon: '🚨' },
  { key: 'bus_requests', label: 'Bus Requests', icon: '🙋' },
  { key: 'driver_qr_passes', label: 'Driver QR Passes', icon: '📲' },
  { key: 'live_buses', label: 'Live BYOD Buses', icon: '🚌' },
  { key: 'driver_notifications', label: 'Driver Broadcasts', icon: '📢' },
  { key: 'campus_blocks', label: 'Campus Blocks', icon: '🏛️' },
];

export default function Settings() {
  const [counts, setCounts] = useState({});
  const [syncError, setSyncError] = useState(null);
  const [cacheMessage, setCacheMessage] = useState(null);
  const { isConnected, isStale } = useGpsTracker();

  useEffect(() => {
    const unsubs = COLLECTIONS.map(({ key }) =>
      onSnapshot(
        collection(db, key),
        (snap) => {
          setCounts((prev) => ({ ...prev, [key]: snap.size }));
        },
        (err) => setSyncError(err.message)
      )
    );
    return () => unsubs.forEach((u) => u());
  }, []);

  const clearLocalGpsCache = () => {
    localStorage.removeItem('busHistory');
    localStorage.removeItem('lastBusLocation');
    setCacheMessage('Browser GPS test cache cleared. Cloud Firestore collections remain synced.');
  };

  return (
    <>
      <Header
        title="Settings"
        subtitle="Cloud sync status across all devices & Firebase telemetry configuration"
      />

      <div className="page-container fade-in">
        {syncError && (
          <div className="feedback-banner error" style={{ marginBottom: 16 }}>
            Firestore sync warning: {syncError}
          </div>
        )}

        <div className="stats-grid" style={{ marginBottom: 24 }}>
          {COLLECTIONS.map((col) => (
            <div key={col.key} className="card stat-card">
              <div className="stat-icon blue">{col.icon}</div>
              <div className="stat-value">{counts[col.key] ?? '—'}</div>
              <div className="stat-label">{col.label} (Cloud Synced)</div>
            </div>
          ))}
        </div>

        <div className="content-grid">
          <div className="card">
            <div className="card-title">Multi-Device Cloud Sync</div>
            <p style={{ fontSize: 13.5, lineHeight: 1.6, color: '#48484a', marginBottom: 16 }}>
              All admin data — <strong>Bus Routes</strong>, <strong>Geofences</strong>,{' '}
              <strong>Safety Measures</strong>, <strong>Alerts</strong>,{' '}
              <strong>Digital Lost &amp; Found</strong>, and <strong>Incident Reports &amp; Replies</strong> — uses
              live Cloud Firestore listeners (<code>onSnapshot</code>). Opening this console on any browser or device
              immediately stays in sync.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border-light)' }}>
                <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Firebase Project</span>
                <span style={{ fontSize: 13, fontWeight: 600 }}>{import.meta.env.VITE_FIREBASE_PROJECT_ID || 'bus-project-78eef'}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0' }}>
                <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>ESP32 Telemetry Feed</span>
                <span className={`badge ${isStale ? 'badge-orange' : (isConnected ? 'badge-green' : 'badge-red')}`}>
                  {isStale ? 'Stale' : (isConnected ? 'Live' : 'Offline')}
                </span>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-title">Browser Cache & Telemetry Endpoint</div>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>
              Realtime Database URL: <code>{GPS_FIREBASE_URL}</code>
            </p>
            {cacheMessage && (
              <div className="feedback-banner success" style={{ marginBottom: 12 }}>
                {cacheMessage}
              </div>
            )}
            <button type="button" className="btn btn-primary" onClick={clearLocalGpsCache}>
              Clear Local GPS History Cache
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
