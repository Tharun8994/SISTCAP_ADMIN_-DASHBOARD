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
import FileUploadField from '../components/FileUploadField';
import { compressImageFile, formatTimestamp } from '../utils/mediaHelpers';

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

function QrCodePreview({ pass, size = 240 }) {
  const [dataUrl, setDataUrl] = useState('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(buildQrPayload(pass), {
      width: size * 2,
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
  }, [pass, size]);

  if (!dataUrl) {
    return (
      <div
        style={{
          width: size,
          height: size,
          borderRadius: 14,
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
        width: size,
        height: size,
        borderRadius: 14,
        border: '1px solid var(--border-light)',
        background: '#fff',
      }}
    />
  );
}

export default function DriverQr() {
  const [activeTab, setActiveTab] = useState('passes'); // 'passes' | 'broadcast'
  const [passes, setPasses] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [driverBroadcasts, setDriverBroadcasts] = useState([]);
  const { activeBuses } = useLiveBuses();

  const [openPassId, setOpenPassId] = useState(null);

  const [selectedRouteId, setSelectedRouteId] = useState('');
  const [busNumber, setBusNumber] = useState('');
  const [routeTitle, setRouteTitle] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [timing, setTiming] = useState('');
  const [routeStops, setRouteStops] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // Driver Broadcast Composer (Base64 Image + Text)
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [broadcastPriority, setBroadcastPriority] = useState('Important');
  const [broadcastTargetBus, setBroadcastTargetBus] = useState('');
  const [imageMode, setImageMode] = useState('upload');
  const [imageUrl, setImageUrl] = useState('');
  const [imageData, setImageData] = useState(null);
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [broadcastFeedback, setBroadcastFeedback] = useState(null);
  const [previewSrc, setPreviewSrc] = useState(null);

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

    const qBroadcasts = query(collection(db, 'driver_notifications'), orderBy('createdAt', 'desc'));
    const unsubBroadcasts = onSnapshot(
      qBroadcasts,
      (snap) => setDriverBroadcasts(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      console.error
    );

    return () => {
      unsubPasses();
      unsubRoutes();
      unsubBroadcasts();
    };
  }, []);

  const openPass = passes.find((p) => p.id === openPassId) || null;
  const openPassLive = openPass
    ? activeBuses.find((b) => b.passId === openPass.id || b.busNumber === openPass.busNumber)
    : null;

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
        text: `Cloud Bus QR saved for ${cleanBus}. Click its row to open & print/download the QR code.`,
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
      if (openPassId === id) setOpenPassId(null);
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

  const handleImageSelect = async (file) => {
    setBroadcastFeedback(null);
    try {
      const compressed = await compressImageFile(file);
      setImageData({ ...compressed, name: file.name });
    } catch (err) {
      setImageData(null);
      setBroadcastFeedback({ type: 'error', text: err.message });
    }
  };

  const handleSendDriverBroadcast = async (e) => {
    e.preventDefault();
    setBroadcastFeedback(null);
    const cleanTitle = broadcastTitle.trim();
    const cleanMessage = broadcastMessage.trim();
    if (!cleanTitle || !cleanMessage) {
      setBroadcastFeedback({ type: 'error', text: 'Please enter both a broadcast title and message.' });
      return;
    }

    const finalImageUrl = imageMode === 'url' ? imageUrl.trim() : '';
    const finalImageBase64 = imageMode === 'upload' && imageData?.base64 ? imageData.base64 : '';

    setIsBroadcasting(true);
    try {
      await addDoc(collection(db, 'driver_notifications'), {
        title: cleanTitle,
        message: cleanMessage,
        priority: broadcastPriority,
        targetBusNumber: broadcastTargetBus.trim(),
        imageBase64: finalImageBase64,
        imageUrl: finalImageUrl,
        createdAt: serverTimestamp(),
        createdBy: 'admin',
      });

      setBroadcastTitle('');
      setBroadcastMessage('');
      setBroadcastTargetBus('');
      setImageUrl('');
      setImageData(null);
      setBroadcastFeedback({
        type: 'success',
        text: 'Broadcast sent live to BYOD drivers (with Base64 image & text)!',
      });
    } catch (err) {
      setBroadcastFeedback({ type: 'error', text: err.message });
    } finally {
      setIsBroadcasting(false);
    }
  };

  const handleDeleteBroadcast = async (id) => {
    if (!window.confirm('Delete this driver broadcast?')) return;
    try {
      await deleteDoc(doc(db, 'driver_notifications', id));
    } catch (err) {
      setBroadcastFeedback({ type: 'error', text: err.message });
    }
  };

  return (
    <>
      <Header
        title="Driver QR (BYOD)"
        subtitle="Compact cloud Bus QR passes & live Base64 broadcasts for BYOD drivers"
      >
        <span className="badge badge-green">{activeBuses.length} Live BYOD</span>
        <span className="badge badge-blue">{passes.length} QRs</span>
        <button
          type="button"
          className={`btn btn-sm ${activeTab === 'broadcast' ? 'btn-primary' : ''}`}
          style={activeTab === 'broadcast' ? undefined : { background: '#eef5ff', color: '#007aff', fontWeight: 700 }}
          onClick={() => setActiveTab(activeTab === 'broadcast' ? 'passes' : 'broadcast')}
        >
          {activeTab === 'broadcast' ? '📲 View QR Passes' : `📢 Broadcast Drivers (${driverBroadcasts.length})`}
        </button>
      </Header>

      <div className="page-container fade-in">
        {/* Clean Top Switcher */}
        <div className="card" style={{ padding: '12px 18px', marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <div className="filter-pills">
              <button
                type="button"
                className={`filter-pill ${activeTab === 'passes' ? 'active' : ''}`}
                onClick={() => setActiveTab('passes')}
              >
                📲 Bus QR Passes ({passes.length})
              </button>
              <button
                type="button"
                className={`filter-pill ${activeTab === 'broadcast' ? 'active' : ''}`}
                onClick={() => setActiveTab('broadcast')}
              >
                📢 Broadcast to Drivers ({driverBroadcasts.length})
              </button>
            </div>
            <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
              {activeTab === 'passes'
                ? 'Click any bus row to open its full QR code, PNG download & print options.'
                : 'Send text + compressed Base64 images directly to drivers who scanned a QR.'}
            </span>
          </div>
        </div>

        {activeTab === 'passes' ? (
          <div className="publish-grid">
            {/* Left: Compact Click-to-Open Cloud Bus QR Passes */}
            <div className="card">
              <div className="feed-toolbar">
                <div className="card-title" style={{ marginBottom: 0 }}>
                  Cloud-Synced Bus QR Passes
                </div>
                <span className="badge badge-blue">{passes.filter((p) => p.isActive).length} Active</span>
              </div>

              {feedback && (
                <div className={`feedback-banner ${feedback.type}`} style={{ marginBottom: 14 }}>
                  {feedback.text}
                </div>
              )}

              {passes.length === 0 ? (
                <div className="empty-state" style={{ padding: '44px 20px' }}>
                  <div className="empty-icon">📲</div>
                  <div className="empty-title">No Driver QR Passes Created Yet</div>
                  <div className="empty-desc">
                    Generate a Bus QR on the right. Every pass is saved to Cloud Firestore and stays collapsed here until clicked.
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {passes.map((pass) => {
                    const liveMatch = activeBuses.find(
                      (b) => b.passId === pass.id || b.busNumber === pass.busNumber
                    );
                    const driverSummary = liveMatch?.driverName
                      ? `${liveMatch.driverName} · ${liveMatch.driverPhone}`
                      : pass.assignedDriverName
                        ? `${pass.assignedDriverName} · ${pass.assignedDriverPhone}`
                        : 'Not scanned yet';

                    return (
                      <div
                        key={pass.id}
                        onClick={() => setOpenPassId(pass.id)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setOpenPassId(pass.id);
                          }
                        }}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 14,
                          padding: '12px 14px',
                          borderRadius: 14,
                          border: liveMatch
                            ? '1.5px solid rgba(52, 199, 89, 0.55)'
                            : '1px solid var(--border-light)',
                          background: liveMatch ? 'rgba(52, 199, 89, 0.04)' : '#ffffff',
                          cursor: 'pointer',
                          transition: 'box-shadow 0.15s ease, transform 0.15s ease',
                        }}
                      >
                        <div
                          style={{
                            width: 44,
                            height: 44,
                            borderRadius: 12,
                            background: '#f2f2f7',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: 20,
                            flexShrink: 0,
                          }}
                        >
                          📲
                        </div>

                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <span className="badge badge-blue">🚌 {pass.busNumber}</span>
                            {liveMatch ? (
                              <span className="badge badge-green">
                                <span className="status-dot green" /> LIVE · {Number(liveMatch.speed || 0).toFixed(0)} km/h
                              </span>
                            ) : (
                              <span className={`badge ${pass.isActive ? 'badge-orange' : 'badge-red'}`}>
                                {pass.isActive ? 'Ready' : 'Revoked'}
                              </span>
                            )}
                            {pass.routeTitle && (
                              <span style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                                {pass.routeTitle}
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                            <span>Driver: <strong>{driverSummary}</strong></span>
                            {pass.vehicleNumber && <span>Plate: {pass.vehicleNumber}</span>}
                            {pass.timing && <span>{pass.timing}</span>}
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenPassId(pass.id);
                            }}
                          >
                            Open QR
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeletePass(pass.id);
                            }}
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

            {/* Right: Generate Cloud Bus QR */}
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

                <button
                  type="submit"
                  disabled={isSaving}
                  className="btn btn-primary"
                  style={{ width: '100%', justifyContent: 'center' }}
                >
                  {isSaving ? 'Saving to Cloud...' : '📲 Generate & Save QR Pass'}
                </button>
              </form>
            </div>
          </div>
        ) : (
          /* Broadcast Tab: Side-by-Side Sent Log (Left) + Composer (Right) */
          <div className="publish-grid">
            <div className="card">
              <div className="feed-toolbar">
                <div className="card-title" style={{ marginBottom: 0 }}>Sent Driver Broadcasts</div>
                <span className="badge badge-blue">{driverBroadcasts.length} Sent</span>
              </div>

              {driverBroadcasts.length === 0 ? (
                <div className="empty-state" style={{ padding: '44px 20px' }}>
                  <div className="empty-icon">📢</div>
                  <div className="empty-title">No Driver Broadcasts Yet</div>
                  <div className="empty-desc">
                    Use the composer on the right to send text instructions and compressed Base64 images directly to BYOD drivers.
                  </div>
                </div>
              ) : (
                <div className="feed-list">
                  {driverBroadcasts.map((item) => {
                    const imgSrc = item.imageBase64
                      ? `data:image/jpeg;base64,${item.imageBase64}`
                      : item.imageUrl || '';
                    return (
                      <div key={item.id} className="feed-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        <div className="feed-card-top">
                          <div className="feed-badges" style={{ marginBottom: 0 }}>
                            <span
                              className={`badge ${
                                item.priority === 'Urgent'
                                  ? 'badge-red'
                                  : item.priority === 'Important'
                                    ? 'badge-orange'
                                    : 'badge-blue'
                              }`}
                            >
                              {item.priority}
                            </span>
                            <span className="badge badge-blue">
                              {item.targetBusNumber ? `🚌 ${item.targetBusNumber}` : 'All Drivers'}
                            </span>
                          </div>
                          <span className="feed-time">{formatTimestamp(item.createdAt)}</span>
                        </div>

                        <div className="feed-title">{item.title}</div>
                        <div className="feed-body">{item.message}</div>

                        {imgSrc && (
                          <img
                            src={imgSrc}
                            alt={item.title}
                            onClick={() => setPreviewSrc(imgSrc)}
                            style={{
                              width: '100%',
                              maxHeight: 190,
                              objectFit: 'cover',
                              borderRadius: 10,
                              cursor: 'pointer',
                              border: '1px solid var(--border-light)',
                            }}
                          />
                        )}

                        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => handleDeleteBroadcast(item.id)}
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

            <div className="card composer-card">
              <div className="card-title" style={{ marginBottom: 6 }}>Broadcast to BYOD Drivers</div>
              <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginBottom: 14 }}>
                Send instructions, route maps, or alerts (text + Base64 image) to all drivers who scanned a QR.
              </p>

              <form onSubmit={handleSendDriverBroadcast} className="form-stack">
                <div className="form-field">
                  <label className="form-label">Target Drivers</label>
                  <select
                    className="form-select"
                    value={broadcastTargetBus}
                    onChange={(e) => setBroadcastTargetBus(e.target.value)}
                  >
                    <option value="">All Drivers (Scanned QR)</option>
                    {passes
                      .filter((p, idx, arr) => arr.findIndex((x) => x.busNumber === p.busNumber) === idx)
                      .map((p) => (
                        <option key={p.id} value={p.busNumber}>
                          {p.busNumber}
                          {p.assignedDriverName ? ` · ${p.assignedDriverName}` : ''}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="form-field">
                  <label className="form-label">Broadcast Title *</label>
                  <input
                    type="text"
                    required
                    className="form-input"
                    value={broadcastTitle}
                    onChange={(e) => setBroadcastTitle(e.target.value)}
                    placeholder="e.g. Gate 2 Diversion Today"
                  />
                </div>

                <div className="form-field">
                  <label className="form-label">Priority</label>
                  <select
                    className="form-select"
                    value={broadcastPriority}
                    onChange={(e) => setBroadcastPriority(e.target.value)}
                  >
                    <option value="Normal">Normal</option>
                    <option value="Important">Important</option>
                    <option value="Urgent">Urgent</option>
                  </select>
                </div>

                <div className="form-field">
                  <label className="form-label">Message *</label>
                  <textarea
                    required
                    className="form-textarea"
                    rows={3}
                    value={broadcastMessage}
                    onChange={(e) => setBroadcastMessage(e.target.value)}
                    placeholder="Write instructions for drivers..."
                  />
                </div>

                <FileUploadField
                  label="Attach Image (Base64)"
                  hint="Compressed automatically to JPEG Base64 in Firestore"
                  accept="image/*"
                  mode={imageMode}
                  onModeChange={setImageMode}
                  urlValue={imageUrl}
                  onUrlChange={setImageUrl}
                  urlPlaceholder="https://example.com/map.jpg"
                  fileInfo={imageData ? { name: imageData.name, size: 0 } : null}
                  previewUrl={imageData?.previewUrl}
                  onFileSelect={handleImageSelect}
                  onClearFile={() => setImageData(null)}
                  icon="🖼️"
                  dropTitle="Click or drop image for drivers"
                />

                {broadcastFeedback && (
                  <div className={`feedback-banner ${broadcastFeedback.type}`}>{broadcastFeedback.text}</div>
                )}

                <button
                  type="submit"
                  disabled={isBroadcasting}
                  className="btn btn-primary"
                  style={{ width: '100%', justifyContent: 'center' }}
                >
                  {isBroadcasting ? 'Broadcasting...' : '📢 Broadcast to All Drivers'}
                </button>
              </form>
            </div>
          </div>
        )}
      </div>

      {/* Click-to-Open QR Code Modal */}
      {openPass && (
        <div
          onClick={() => setOpenPassId(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.55)',
            backdropFilter: 'blur(4px)',
            zIndex: 9998,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
          }}
        >
          <div
            className="card"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 440,
              padding: 24,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 14,
              position: 'relative',
            }}
          >
            <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="badge badge-blue">🚌 {openPass.busNumber}</span>
                {openPassLive ? (
                  <span className="badge badge-green">LIVE ON ROAD</span>
                ) : (
                  <span className={`badge ${openPass.isActive ? 'badge-orange' : 'badge-red'}`}>
                    {openPass.isActive ? 'Ready to Scan' : 'Revoked'}
                  </span>
                )}
              </div>
              <button
                type="button"
                className="btn btn-sm"
                style={{ background: '#f2f2f7' }}
                onClick={() => setOpenPassId(null)}
              >
                ✕ Close
              </button>
            </div>

            <QrCodePreview pass={openPass} size={230} />

            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 16, fontWeight: 800 }}>{openPass.routeTitle || 'Campus Bus Route'}</div>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 3 }}>
                {[openPass.vehicleNumber, openPass.timing].filter(Boolean).join(' · ')}
              </div>
              <div style={{ fontSize: 11, fontFamily: 'monospace', color: 'var(--text-secondary)', marginTop: 4 }}>
                {openPass.passCode}
              </div>
            </div>

            <div
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: 10,
                background: openPassLive ? 'rgba(52, 199, 89, 0.08)' : '#f5f5f7',
                fontSize: 12.5,
                textAlign: 'center',
              }}
            >
              <div style={{ fontWeight: 700, fontSize: 11, color: 'var(--text-secondary)', marginBottom: 2 }}>
                {openPassLive ? 'LIVE DRIVER TRANSMITTING' : 'LAST ATTACHED DRIVER'}
              </div>
              {(openPassLive?.driverName || openPass.assignedDriverName) ? (
                <div>
                  <strong>{openPassLive?.driverName || openPass.assignedDriverName}</strong> · 📞{' '}
                  {openPassLive?.driverPhone || openPass.assignedDriverPhone} · Age{' '}
                  {openPassLive?.driverAge || openPass.assignedDriverAge}
                </div>
              ) : (
                <span style={{ color: 'var(--text-secondary)' }}>Waiting for driver to scan</span>
              )}
            </div>

            <div style={{ display: 'flex', gap: 8, width: '100%', flexWrap: 'wrap', justifyContent: 'center' }}>
              <button type="button" className="btn btn-sm btn-primary" onClick={() => downloadQrPng(openPass)}>
                Download PNG
              </button>
              <button type="button" className="btn btn-sm" style={{ background: '#f2f2f7' }} onClick={() => printQrCard(openPass)}>
                Print
              </button>
              <button type="button" className="btn btn-sm" style={{ background: '#f2f2f7' }} onClick={() => togglePassActive(openPass)}>
                {openPass.isActive ? 'Revoke' : 'Activate'}
              </button>
              <button type="button" className="btn btn-sm btn-danger" onClick={() => handleDeletePass(openPass.id)}>
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {previewSrc && (
        <div
          onClick={() => setPreviewSrc(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.8)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
          }}
        >
          <img
            src={previewSrc}
            alt="Full preview"
            style={{ maxWidth: '92vw', maxHeight: '88vh', borderRadius: 14 }}
          />
        </div>
      )}
    </>
  );
}
