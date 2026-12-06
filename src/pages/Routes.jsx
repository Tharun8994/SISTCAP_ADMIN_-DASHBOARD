import { useState, useEffect } from 'react';
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  doc,
  writeBatch,
  deleteDoc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../firebase';
import Header from '../components/Header';
import { formatTimestamp } from '../utils/mediaHelpers';

export default function RoutesPage() {
  const [routes, setRoutes] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState(null);

  const [busNumber, setBusNumber] = useState('');
  const [routeTitle, setRouteTitle] = useState('');
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [timing, setTiming] = useState('');
  const [routeStops, setRouteStops] = useState('');
  const [sendNotification, setSendNotification] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    const q = query(collection(db, 'bus_routes'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snap) => setRoutes(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (err) => setFeedback({ type: 'error', text: err.message })
    );
    return () => unsub();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setBusNumber('');
    setRouteTitle('');
    setDriverName('');
    setDriverPhone('');
    setTiming('');
    setRouteStops('');
  };

  const startEdit = (route) => {
    setFeedback(null);
    setEditingId(route.id);
    setBusNumber(route.busNumber || '');
    setRouteTitle(route.routeTitle || '');
    setDriverName(route.driverName || '');
    setDriverPhone(route.driverPhone || '');
    setTiming(route.timing || '');
    setRouteStops(route.routeStops || '');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);
    setIsSaving(true);

    const payload = {
      busNumber: busNumber.trim(),
      routeTitle: routeTitle.trim(),
      driverName: driverName.trim(),
      driverPhone: driverPhone.trim(),
      timing: timing.trim(),
      routeStops: routeStops.trim(),
      updatedAt: serverTimestamp(),
    };

    try {
      if (editingId) {
        await updateDoc(doc(db, 'bus_routes', editingId), payload);
        resetForm();
        setFeedback({ type: 'success', text: 'Bus route updated and synced to cloud!' });
      } else {
        const batch = writeBatch(db);
        const routeRef = doc(collection(db, 'bus_routes'));

        batch.set(routeRef, {
          ...payload,
          createdAt: serverTimestamp(),
          createdBy: 'admin',
        });

        if (sendNotification) {
          const notifRef = doc(collection(db, 'user_notifications'));
          const stopsPreview = payload.routeStops.slice(0, 110);
          batch.set(notifRef, {
            title: `Bus Route Added: ${payload.busNumber}`,
            body: `${payload.routeTitle} · Driver: ${payload.driverName}${stopsPreview ? ` · ${stopsPreview}` : ''}`,
            type: 'bus_route',
            priority: 'Important',
            refCollection: 'bus_routes',
            refId: routeRef.id,
            hasImage: false,
            hasPdf: false,
            createdAt: serverTimestamp(),
            createdBy: 'admin',
          });
        }

        await batch.commit();
        resetForm();
        setFeedback({
          type: 'success',
          text: sendNotification
            ? 'Bus route saved to cloud and users notified!'
            : 'Bus route saved to cloud!',
        });
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this bus route?')) return;
    try {
      await deleteDoc(doc(db, 'bus_routes', id));
      if (editingId === id) resetForm();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  const filteredRoutes = routes.filter((r) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      (r.busNumber || '').toLowerCase().includes(q) ||
      (r.routeTitle || '').toLowerCase().includes(q) ||
      (r.driverName || '').toLowerCase().includes(q) ||
      (r.routeStops || '').toLowerCase().includes(q)
    );
  });

  return (
    <>
      <Header title="Bus Routes" subtitle="Manage bus numbers, drivers & route stops synced live to all devices">
        <span className="badge badge-blue">{routes.length} Route{routes.length !== 1 ? 's' : ''}</span>
      </Header>

      <div className="page-container fade-in">
        <div className="publish-grid">
          {/* Cloud-Synced Bus Routes Table */}
          <div className="card">
            <div className="feed-toolbar">
              <div className="card-title" style={{ marginBottom: 0 }}>Active Bus Routes</div>
              <input
                type="search"
                className="form-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search bus, driver, or stop..."
                style={{ width: 240, padding: '7px 12px' }}
              />
            </div>

            {filteredRoutes.length === 0 ? (
              <div className="empty-state" style={{ padding: '44px 20px' }}>
                <div className="empty-icon">🛣️</div>
                <div className="empty-title">
                  {routes.length === 0 ? 'No Bus Routes Added Yet' : 'No matching routes'}
                </div>
                <div className="empty-desc">
                  {routes.length === 0
                    ? 'Add a bus number, driver, and route stops on the right. Every device syncs live from cloud.'
                    : 'Try searching a different bus number, driver, or stop.'}
                </div>
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table>
                  <thead>
                    <tr>
                      <th>Bus No.</th>
                      <th>Driver</th>
                      <th>Route & Stops</th>
                      <th>Timing</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRoutes.map((r) => (
                      <tr key={r.id}>
                        <td style={{ whiteSpace: 'nowrap', verticalAlign: 'top' }}>
                          <span className="badge badge-blue">{r.busNumber}</span>
                        </td>
                        <td style={{ verticalAlign: 'top' }}>
                          <div style={{ fontWeight: 600 }}>{r.driverName}</div>
                          {r.driverPhone && (
                            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                              {r.driverPhone}
                            </div>
                          )}
                        </td>
                        <td style={{ verticalAlign: 'top', minWidth: 220 }}>
                          <div style={{ fontWeight: 600 }}>{r.routeTitle}</div>
                          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 3, lineHeight: 1.4 }}>
                            {r.routeStops}
                          </div>
                        </td>
                        <td style={{ whiteSpace: 'nowrap', verticalAlign: 'top', fontSize: 13 }}>
                          <div>{r.timing || '—'}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 3 }}>
                            {formatTimestamp(r.createdAt)}
                          </div>
                        </td>
                        <td style={{ textAlign: 'right', whiteSpace: 'nowrap', verticalAlign: 'top' }}>
                          <div className="zone-actions" style={{ justifyContent: 'flex-end' }}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => startEdit(r)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => handleDelete(r.id)}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Add / Edit Route Form */}
          <div className="card composer-card">
            <div className="card-title" style={{ marginBottom: 16 }}>
              {editingId ? 'Edit Bus Route' : 'Add New Bus Route'}
            </div>
            <form onSubmit={handleSubmit} className="form-stack">
              <div className="form-row-2">
                <div className="form-field">
                  <label className="form-label">Bus Number</label>
                  <input
                    type="text"
                    required
                    className="form-input"
                    value={busNumber}
                    onChange={(e) => setBusNumber(e.target.value)}
                    placeholder="e.g. BUS 42"
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">
                    <span>Timing</span>
                    <span className="form-label-hint">Optional</span>
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    value={timing}
                    onChange={(e) => setTiming(e.target.value)}
                    placeholder="e.g. 07:05 AM"
                  />
                </div>
              </div>

              <div className="form-field">
                <label className="form-label">Route Name / Title</label>
                <input
                  type="text"
                  required
                  className="form-input"
                  value={routeTitle}
                  onChange={(e) => setRouteTitle(e.target.value)}
                  placeholder="e.g. Tambaram → Sathyabama Campus"
                />
              </div>

              <div className="form-row-2">
                <div className="form-field">
                  <label className="form-label">Driver Name</label>
                  <input
                    type="text"
                    required
                    className="form-input"
                    value={driverName}
                    onChange={(e) => setDriverName(e.target.value)}
                    placeholder="e.g. Ramesh Kumar"
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">
                    <span>Driver Phone</span>
                    <span className="form-label-hint">Optional</span>
                  </label>
                  <input
                    type="tel"
                    className="form-input"
                    value={driverPhone}
                    onChange={(e) => setDriverPhone(e.target.value)}
                    placeholder="e.g. +91 98765 43210"
                  />
                </div>
              </div>

              <div className="form-field">
                <label className="form-label">Route Stops & Details</label>
                <textarea
                  required
                  className="form-textarea"
                  value={routeStops}
                  onChange={(e) => setRouteStops(e.target.value)}
                  placeholder="Type all stops in order (e.g. Tambaram → Chromepet → Pallavaram → Sholinganallur → Campus)"
                />
              </div>

              {!editingId && (
                <div
                  className="toggle-row"
                  onClick={() => setSendNotification((v) => !v)}
                  role="switch"
                  aria-checked={sendNotification}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSendNotification((v) => !v);
                    }
                  }}
                >
                  <span className="toggle-text">Notify all users in Alerts tab</span>
                  <div className={`ios-switch ${sendNotification ? 'on' : ''}`}>
                    <div className="ios-switch-knob" />
                  </div>
                </div>
              )}

              {feedback && (
                <div className={`feedback-banner ${feedback.type}`}>{feedback.text}</div>
              )}

              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="btn btn-primary"
                  style={{ flex: 1, padding: '12px 16px', fontWeight: 600 }}
                >
                  {isSaving ? 'Saving...' : editingId ? 'Save Changes' : 'Add Bus Route'}
                </button>
                {editingId && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={resetForm}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      </div>
    </>
  );
}
