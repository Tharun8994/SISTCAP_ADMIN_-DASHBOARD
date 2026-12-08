import { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../firebase';
import { useLiveBuses } from '../services/live-buses';
import Header from '../components/Header';
import { formatTimestamp } from '../utils/mediaHelpers';

function buildQrPayload(pass) {
  return JSON.stringify({
    app: 'SISTCAP_BYOD',
    v: 1,
    passId: pass.id,
    passCode: pass.passCode,
    busNumber: pass.busNumber,
    routeTitle: pass.routeTitle || '',
    vehicleNumber: pass.vehicleNumber || '',
    timing: pass.timing || '',
  });
}

function QrPassImage({ pass }) {
  const [dataUrl, setDataUrl] = useState('');

  useEffect(() => {
    let active = true;
    const payload = buildQrPayload(pass);
    QRCode.toDataURL(payload, {
      width: 320,
      margin: 2,
      color: { dark: '#111827', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(console.error);
    return () => {
      active = false;
    };
  }, [pass]);

  if (!dataUrl) {
    return (
      <div
        style={{
          width: 170,
          height: 170,
          borderRadius: 12,
          background: '#f2f2f7',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 12,
          color: 'var(--text-secondary)',
        }}
      >
        Generating QR...
      </div>
    );
  }

  return (
    <img
      src={dataUrl}
      alt={`QR for ${pass.busNumber}`}
      style={{
        width: 170,
        height: 170,
        borderRadius: 12,
        border: '1px solid var(--border-light)',
        background: '#fff',
      }}
    />
  );
}

export default function DriverQr() {
  const [passes, setPasses] = useState([]);
  const [routes, setRoutes] = useState([]);
  const { activeBuses } = useLiveBuses();

  const [selectedRouteId, setSelectedRouteId] = useState('');
  const [busNumber, setBusNumber] = useState('');
  const [routeTitle, setRouteTitle] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [timing, setTiming] = useState('');
  const [routeStops, setRouteStops] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    const qPasses = query(collection(db, 'driver_qr_passes'), orderBy('createdAt', 'desc'));
    const unsubPasses = onSnapshot(
      qPasses,
      (snap) => setPasses(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (err) => setFeedback({ type: 'error', text: err.message })
    );

    const qRoutes = query(collection(db, 'bus_routes'), orderBy('createdAt', 'desc'));
    const unsubRoutes = onSnapshot(
      qRoutes,
      (snap) => setRoutes(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      console.error
    );

    return () => {
      unsubPasses();
      unsubRoutes();
    };
  }, []);

  const handleRoutePrefill = (routeId) => {
    setSelectedRouteId(routeId);
    const found = routes.find((r) => r.id === routeId);
    if (!found) return;
    setBusNumber(found.busNumber || '');
    setRouteTitle(found.routeTitle || '');
    setTiming(found.timing || '');
    setRouteStops(found.routeStops || '');
  };

  const handleGenerateQr = async (e) => {
    e.preventDefault();
    setFeedback(null);
    const cleanBus = busNumber.trim();
    if (!cleanBus) {
      setFeedback({ type: 'error', text: 'Please enter a Bus Number.' });
      return;
    }

    setIsSaving(true);
    try {
      const passCode = `BYOD-${cleanBus.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()}-${Date.now().toString(36).toUpperCase()}`;
      await addDoc(collection(db, 'driver_qr_passes'), {
        passCode,
        busNumber: cleanBus,
        routeTitle: routeTitle.trim(),
        vehicleNumber: vehicleNumber.trim(),
        timing: timing.trim(),
        routeStops: routeStops.trim(),
        isActive: true,
        assignedDriverName: '',
        assignedDriverPhone: '',
        assignedDriverAge: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setSelectedRouteId('');
      setBusNumber('');
      setRouteTitle('');
      setVehicleNumber('');
      setTiming('');
      setRouteStops('');
      setFeedback({
        type: 'success',
        text: `Cloud Bus QR generated for ${cleanBus}! Drivers can scan it from Driver Login to transmit live GPS.`,
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setIsSaving(false);
    }
  };

  const togglePassActive = async (pass) => {
    try {
      await updateDoc(doc(db, 'driver_qr_passes', pass.id), {
        isActive: !pass.isActive,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  const handleDeletePass = async (id) => {
    if (!window.confirm('Delete this Bus QR Pass from cloud?')) return;
    try {
      await deleteDoc(doc(db, 'driver_qr_passes', id));
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  const downloadQrPng = async (pass) => {
    try {
      const url = await QRCode.toDataURL(buildQrPayload(pass), {
        width: 512,
        margin: 2,
        color: { dark: '#111827', light: '#ffffff' },
      });
      const link = document.createElement('a');
      link.href = url;
      link.download = `${pass.busNumber.replace(/\s+/g, '_')}_BYOD_QR.png`;
      link.click();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  const printQrCard = async (pass) => {
    try {
      const url = await QRCode.toDataURL(buildQrPayload(pass), {
        width: 420,
        margin: 2,
      });
      const win = window.open('', '_blank', 'width=480,height=620');
      if (!win) return;
      win.document.write(`
        <!doctype html>
        <html>
          <head><title>${pass.busNumber} Driver QR</title></head>
          <body style="font-family: -apple-system, BlinkMacSystemFont, sans-serif; text-align: center; padding: 32px;">
            <h2 style="margin: 0 0 6px;">SISTCAP Driver BYOD Pass</h2>
            <div style="font-size: 26px; font-weight: 800; color: #007aff; margin-bottom: 6px;">${pass.busNumber}</div>
            <div style="color: #555; margin-bottom: 18px;">${pass.routeTitle || ''} ${pass.vehicleNumber ? '· ' + pass.vehicleNumber : ''}</div>
            <img src="${url}" style="width: 300px; height: 300px; border: 1px solid #ddd; border-radius: 12px;" />
            <p style="margin-top: 18px; font-size: 13px; color: #444;">
              Open SISTCAP App → Driver Toggle → Save Profile → Scan this QR to start live GPS transmission.
            </p>
            <script>window.onload = () => window.print();</script>
          </body>
        </html>
      `);
      win.document.close();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  return (
    <>
      <Header
        title="Driver QR (BYOD)"
        subtitle="Generate cloud-synced Bus QR codes so drivers turn their phones into live GPS transmitters"
      >
        <span className="badge badge-green">{activeBuses.length} Live BYOD</span>
        <span className="badge badge-blue">{passes.length} Cloud QRs</span>
      </Header>

      <div className="page-container fade-in">
        {feedback && (
          <div className={`feedback-banner ${feedback.type}`} style={{ marginBottom: 16 }}>
            {feedback.text}
          </div>
        )}

        <div className="publish-grid">
          {/* Left: Cloud QR Passes & Live Transmitters */}
          <div className="card">
            <div className="feed-toolbar">
              <div className="card-title" style={{ marginBottom: 0 }}>
                Cloud-Synced Bus QR Passes
              </div>
              <span className="badge badge-blue">{passes.filter((p) => p.isActive).length} Active</span>
            </div>

            {passes.length === 0 ? (
              <div className="empty-state" style={{ padding: '48px 20px' }}>
                <div className="empty-icon">📲</div>
                <div className="empty-title">No Driver QR Passes Created Yet</div>
                <div className="empty-desc">
                  Create a Bus QR on the right. Every generated QR is saved to Cloud Firestore so it stays synced across all Admin devices.
                </div>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 16 }}>
                {passes.map((pass) => {
                  const liveMatch = activeBuses.find(
                    (b) => b.passId === pass.id || b.busNumber === pass.busNumber
                  );
                  return (
                    <div
                      key={pass.id}
                      className="feed-card"
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 12,
                        borderColor: liveMatch ? 'rgba(52, 199, 89, 0.55)' : undefined,
                      }}
                    >
                      <div className="feed-card-top">
                        <div className="feed-badges" style={{ marginBottom: 0 }}>
                          <span className="badge badge-blue">🚌 {pass.busNumber}</span>
                          {liveMatch ? (
                            <span className="badge badge-green">
                              <span className="status-dot green" /> LIVE ON ROAD
                            </span>
                          ) : (
                            <span className={`badge ${pass.isActive ? 'badge-orange' : 'badge-red'}`}>
                              {pass.isActive ? 'Ready to Scan' : 'Revoked'}
                            </span>
                          )}
                        </div>
                        <span className="feed-time">{formatTimestamp(pass.createdAt)}</span>
                      </div>

                      <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
                        <QrPassImage pass={pass} />
                        <div style={{ flex: 1, minWidth: 140 }}>
                          <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 4 }}>
                            {pass.routeTitle || 'Campus Bus Route'}
                          </div>
                          {pass.vehicleNumber && (
                            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginBottom: 3 }}>
                              Plate: <strong>{pass.vehicleNumber}</strong>
                            </div>
                          )}
                          {pass.timing && (
                            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginBottom: 3 }}>
                              Timing: {pass.timing}
                            </div>
                          )}
                          <div style={{ fontSize: 11, color: 'var(--text-secondary)', fontFamily: 'monospace', marginTop: 6 }}>
                            {pass.passCode}
                          </div>
                        </div>
                      </div>

                      {/* Attached Driver Profile */}
                      <div
                        style={{
                          padding: '10px 12px',
                          borderRadius: 10,
                          background: liveMatch ? 'rgba(52, 199, 89, 0.08)' : '#f5f5f7',
                          fontSize: 12.5,
                        }}
                      >
                        <div style={{ fontWeight: 700, marginBottom: 2, color: 'var(--text-secondary)', fontSize: 11 }}>
                          {liveMatch ? 'LIVE DRIVER TRANSMITTING' : 'LAST ATTACHED DRIVER'}
                        </div>
                        {(liveMatch?.driverName || pass.assignedDriverName) ? (
                          <div>
                            <strong>{liveMatch?.driverName || pass.assignedDriverName}</strong> · 📞{' '}
                            {liveMatch?.driverPhone || pass.assignedDriverPhone} · Age{' '}
                            {liveMatch?.driverAge || pass.assignedDriverAge}
                            {liveMatch && (
                              <div style={{ marginTop: 4, color: '#248a3d', fontWeight: 600 }}>
                                Speed: {Number(liveMatch.speed || 0).toFixed(1)} km/h ·{' '}
                                {Number(liveMatch.lat).toFixed(5)}, {Number(liveMatch.lng).toFixed(5)}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span style={{ color: 'var(--text-secondary)' }}>
                            Waiting for driver to save profile &amp; scan this QR
                          </span>
                        )}
                      </div>

                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 'auto' }}>
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          onClick={() => downloadQrPng(pass)}
                        >
                          Download PNG
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{ background: '#f2f2f7' }}
                          onClick={() => printQrCard(pass)}
                        >
                          Print
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{ background: '#f2f2f7' }}
                          onClick={() => togglePassActive(pass)}
                        >
                          {pass.isActive ? 'Revoke' : 'Activate'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() => handleDeletePass(pass.id)}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: QR Generator Form */}
          <div className="card composer-card">
            <div className="card-title" style={{ marginBottom: 14 }}>Generate Cloud Bus QR</div>
            <form onSubmit={handleGenerateQr} className="form-stack">
              {routes.length > 0 && (
                <div className="form-field">
                  <label className="form-label">Prefill from Existing Route (Optional)</label>
                  <select
                    className="form-select"
                    value={selectedRouteId}
                    onChange={(e) => handleRoutePrefill(e.target.value)}
                  >
                    <option value="">-- Enter manually or choose route --</option>
                    {routes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.busNumber} · {r.routeTitle}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="form-field">
                <label className="form-label">Bus Number *</label>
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
                <label className="form-label">Route Title</label>
                <input
                  type="text"
                  className="form-input"
                  value={routeTitle}
                  onChange={(e) => setRouteTitle(e.target.value)}
                  placeholder="e.g. Sholinganallur - Campus"
                />
              </div>

              <div className="form-field">
                <label className="form-label">Vehicle Plate Number</label>
                <input
                  type="text"
                  className="form-input"
                  value={vehicleNumber}
                  onChange={(e) => setVehicleNumber(e.target.value)}
                  placeholder="e.g. TN 09 AB 1234"
                />
              </div>

              <div className="form-field">
                <label className="form-label">Timing</label>
                <input
                  type="text"
                  className="form-input"
                  value={timing}
                  onChange={(e) => setTiming(e.target.value)}
                  placeholder="e.g. 7:15 AM - 4:30 PM"
                />
              </div>

              <div className="form-field">
                <label className="form-label">Stops Summary (Optional)</label>
                <textarea
                  className="form-textarea"
                  rows={2}
                  value={routeStops}
                  onChange={(e) => setRouteStops(e.target.value)}
                  placeholder="Encoded/linked stops for driver reference..."
                />
              </div>

              <button type="submit" disabled={isSaving} className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
                {isSaving ? 'Saving to Cloud...' : '📲 Generate & Save QR Pass'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </>
  );
}
