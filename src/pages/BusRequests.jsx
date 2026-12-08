import { useState, useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, Circle, CircleMarker, Popup, useMap } from 'react-leaflet';
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  doc,
  deleteDoc,
  addDoc,
  writeBatch,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../firebase';
import Header from '../components/Header';
import { formatTimestamp } from '../utils/mediaHelpers';
import 'leaflet/dist/leaflet.css';

const CLUSTER_RADIUS_METERS = 1000;
const ALLOCATION_THRESHOLD = 20;
const DEFAULT_CENTER = [12.8615, 80.0732];

function haversineMeters(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function buildLocationClusters(pendingRequests) {
  const clusters = [];

  for (const req of pendingRequests) {
    const lat = Number(req.lat);
    const lng = Number(req.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

    let bestCluster = null;
    let bestDist = Infinity;

    for (const cluster of clusters) {
      const dist = haversineMeters(cluster.centerLat, cluster.centerLng, lat, lng);
      if (dist <= CLUSTER_RADIUS_METERS && dist < bestDist) {
        bestDist = dist;
        bestCluster = cluster;
      }
    }

    if (bestCluster) {
      bestCluster.requests.push(req);
      const count = bestCluster.requests.length;
      bestCluster.centerLat =
        bestCluster.requests.reduce((sum, item) => sum + Number(item.lat), 0) / count;
      bestCluster.centerLng =
        bestCluster.requests.reduce((sum, item) => sum + Number(item.lng), 0) / count;
    } else {
      clusters.push({
        id: req.id,
        centerLat: lat,
        centerLng: lng,
        requests: [req],
      });
    }
  }

  return clusters
    .map((cluster) => {
      const labelCounts = {};
      for (const r of cluster.requests) {
        const lbl = (r.locationLabel || '').trim();
        if (lbl) labelCounts[lbl] = (labelCounts[lbl] || 0) + 1;
      }
      const topLabel = Object.entries(labelCounts).sort((a, b) => b[1] - a[1])[0]?.[0];
      const coordsFallback = `${cluster.centerLat.toFixed(4)}, ${cluster.centerLng.toFixed(4)}`;
      const enrichedRequests = cluster.requests.map((r) => ({
        ...r,
        distanceFromCenter: Math.round(
          haversineMeters(cluster.centerLat, cluster.centerLng, Number(r.lat), Number(r.lng))
        ),
      }));

      return {
        ...cluster,
        requests: enrichedRequests,
        primaryLabel: topLabel || coordsFallback,
        thresholdMet: enrichedRequests.length >= ALLOCATION_THRESHOLD,
      };
    })
    .sort((a, b) => b.requests.length - a.requests.length);
}

function MapFocusController({ target, clusters }) {
  const map = useMap();
  const [hasAutoCentered, setHasAutoCentered] = useState(false);

  useEffect(() => {
    if (target && Number.isFinite(target.lat) && Number.isFinite(target.lng)) {
      map.flyTo([target.lat, target.lng], 14, { duration: 0.7 });
      setHasAutoCentered(true);
    }
  }, [map, target]);

  useEffect(() => {
    if (hasAutoCentered || !clusters || clusters.length === 0) return;
    if (clusters.length === 1) {
      map.setView([clusters[0].centerLat, clusters[0].centerLng], 14);
    } else {
      const bounds = clusters.map((c) => [c.centerLat, c.centerLng]);
      map.fitBounds(bounds, { padding: [48, 48], maxZoom: 14 });
    }
    setHasAutoCentered(true);
  }, [map, clusters, hasAutoCentered]);

  return null;
}

function RequesterAvatar({ src, name }) {
  const [failed, setFailed] = useState(false);
  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name || 'User'}
        onError={() => setFailed(true)}
        style={{ width: 32, height: 32, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
      />
    );
  }
  return (
    <div
      style={{
        width: 32,
        height: 32,
        borderRadius: '50%',
        background: '#e5e5ea',
        color: '#1c1c1e',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontWeight: 700,
        fontSize: 12.5,
        flexShrink: 0,
      }}
    >
      {(name || 'U').slice(0, 1).toUpperCase()}
    </div>
  );
}

export default function BusRequests() {
  const [requests, setRequests] = useState([]);
  const [viewMode, setViewMode] = useState('groups'); // 'groups' | 'history'
  const [searchQuery, setSearchQuery] = useState('');
  const [busInputs, setBusInputs] = useState({});
  const [noteInputs, setNoteInputs] = useState({});
  const [busyClusterId, setBusyClusterId] = useState(null);
  const [mapTarget, setMapTarget] = useState(null);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    const q = query(collection(db, 'bus_requests'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snap) => setRequests(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (err) => setFeedback({ type: 'error', text: err.message })
    );
    return () => unsub();
  }, []);

  const pendingRequests = useMemo(
    () => requests.filter((r) => r.status === 'Pending'),
    [requests]
  );

  const historyRequests = useMemo(
    () => requests.filter((r) => r.status !== 'Pending'),
    [requests]
  );

  const clusters = useMemo(
    () => buildLocationClusters(pendingRequests),
    [pendingRequests]
  );

  const readyGroupsCount = clusters.filter((c) => c.thresholdMet).length;

  const filteredClusters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return clusters;
    return clusters.filter((c) => {
      if (c.primaryLabel.toLowerCase().includes(q)) return true;
      return c.requests.some((r) =>
        [r.requesterName, r.requesterRegNo, r.requesterDepartment, r.locationLabel, r.note]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q))
      );
    });
  }, [clusters, searchQuery]);

  const filteredHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return historyRequests;
    return historyRequests.filter((r) =>
      [r.requesterName, r.requesterRegNo, r.locationLabel, r.allocatedBusNumber, r.adminMessage, r.status]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [historyRequests, searchQuery]);

  const initialMapCenter = clusters[0]
    ? [clusters[0].centerLat, clusters[0].centerLng]
    : DEFAULT_CENTER;

  const handleGroupDecision = async (cluster, decisionStatus) => {
    if (!cluster || cluster.requests.length === 0) return;
    setFeedback(null);
    setBusyClusterId(cluster.id);

    const busNo = (busInputs[cluster.id] || '').trim();
    const customNote = (noteInputs[cluster.id] || '').trim();

    const isAllocated = decisionStatus === 'Allocated';
    const message = customNote
      ? customNote
      : isAllocated
        ? busNo
          ? `Bus ${busNo} allocated! Wait, it will reach you soon.`
          : 'Bus allocated! Wait, it will reach you soon.'
        : 'Bus allocation is not possible. Please manage with your own ways.';

    try {
      const batch = writeBatch(db);
      for (const req of cluster.requests) {
        batch.update(doc(db, 'bus_requests', req.id), {
          status: decisionStatus,
          allocatedBusNumber: isAllocated ? busNo : '',
          adminMessage: message,
          respondedBy: 'Admin',
          respondedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();

      await addDoc(collection(db, 'user_notifications'), {
        title: isAllocated
          ? `Bus Allocated (${cluster.primaryLabel})`
          : `Bus Request Update (${cluster.primaryLabel})`,
        body: message,
        type: 'bus_request',
        priority: isAllocated ? 'Important' : 'Urgent',
        refCollection: '',
        refId: '',
        hasImage: false,
        hasPdf: false,
        createdAt: serverTimestamp(),
        createdBy: 'admin',
      });

      setFeedback({
        type: 'success',
        text: `${isAllocated ? 'Bus allocated' : 'Marked not possible'} for ${cluster.requests.length} user(s) in ${cluster.primaryLabel}.`,
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setBusyClusterId(null);
    }
  };

  const handleDeleteRequest = async (id) => {
    if (!window.confirm('Remove this bus request?')) return;
    try {
      await deleteDoc(doc(db, 'bus_requests', id));
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  return (
    <>
      <Header
        title="Bus Requests"
        subtitle="Auto-grouped within 1 km radius · Allocate buses when 20+ students request from the same area"
      >
        <span className="badge badge-orange">{pendingRequests.length} Pending</span>
        <span className="badge badge-green">{readyGroupsCount} Ready (20+)</span>
        <span className="badge badge-blue">{clusters.length} 1 km Zones</span>
      </Header>

      <div className="page-container fade-in">
        {feedback && (
          <div className={`feedback-banner ${feedback.type}`} style={{ marginBottom: 16 }}>
            {feedback.text}
          </div>
        )}

        {/* Summary Stats */}
        <div className="stats-grid" style={{ marginBottom: 22 }}>
          <div className="card stat-card">
            <div className="stat-icon blue">🙋</div>
            <div className="stat-value">{pendingRequests.length}</div>
            <div className="stat-label">Active Pending Requests</div>
          </div>
          <div className="card stat-card">
            <div className="stat-icon orange">📍</div>
            <div className="stat-value">{clusters.length}</div>
            <div className="stat-label">1 km Location Groups</div>
          </div>
          <div className="card stat-card">
            <div className="stat-icon green">🚌</div>
            <div className="stat-value">{readyGroupsCount}</div>
            <div className="stat-label">Groups with 20+ Requests</div>
          </div>
        </div>

        {/* Live 1 km Demand Cluster Map */}
        <div className="card" style={{ padding: 0, overflow: 'hidden', marginBottom: 24 }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <div className="card-title" style={{ marginBottom: 2 }}>1 km Demand Zones Map</div>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                Green circles = 20+ students within 1 km (ready for bus allocation) · Orange = under 20 requests
              </div>
            </div>
            <span className="badge badge-blue">Radius: 1,000 m (1 km)</span>
          </div>
          <div style={{ height: 300, width: '100%' }}>
            <MapContainer center={initialMapCenter} zoom={13} style={{ height: '100%', width: '100%' }}>
              <TileLayer
                url="https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}"
                subdomains={['0', '1', '2', '3']}
                attribution="Google Maps"
              />
              <MapFocusController target={mapTarget} clusters={clusters} />
              {clusters.map((cluster) => (
                <Circle
                  key={`circle-${cluster.id}`}
                  center={[cluster.centerLat, cluster.centerLng]}
                  radius={CLUSTER_RADIUS_METERS}
                  pathOptions={{
                    color: cluster.thresholdMet ? '#34c759' : '#ff9500',
                    fillColor: cluster.thresholdMet ? '#34c759' : '#ff9500',
                    fillOpacity: 0.16,
                    weight: 2,
                  }}
                >
                  <Popup>
                    <strong>{cluster.primaryLabel}</strong>
                    <br />
                    {cluster.requests.length} student(s) within 1 km
                    <br />
                    {cluster.thresholdMet ? '20+ Threshold Met' : `Needs ${ALLOCATION_THRESHOLD - cluster.requests.length} more`}
                  </Popup>
                </Circle>
              ))}
              {pendingRequests.map((req) => (
                <CircleMarker
                  key={`pt-${req.id}`}
                  center={[Number(req.lat), Number(req.lng)]}
                  radius={6}
                  pathOptions={{
                    color: '#ffffff',
                    fillColor: '#007aff',
                    fillOpacity: 1,
                    weight: 2,
                  }}
                >
                  <Popup>
                    <strong>{req.requesterName}</strong> ({req.requesterRegNo || req.requesterRole})
                    <br />
                    {req.locationLabel || `${Number(req.lat).toFixed(4)}, ${Number(req.lng).toFixed(4)}`}
                  </Popup>
                </CircleMarker>
              ))}
            </MapContainer>
          </div>
        </div>

        {/* Toolbar */}
        <div className="card" style={{ marginBottom: 20 }}>
          <div className="feed-toolbar" style={{ marginBottom: 0 }}>
            <div className="filter-pills">
              <button
                type="button"
                className={`filter-pill ${viewMode === 'groups' ? 'active' : ''}`}
                onClick={() => setViewMode('groups')}
              >
                1 km Location Groups ({clusters.length})
              </button>
              <button
                type="button"
                className={`filter-pill ${viewMode === 'history' ? 'active' : ''}`}
                onClick={() => setViewMode('history')}
              >
                Processed History ({historyRequests.length})
              </button>
            </div>
            <input
              type="search"
              className="form-input"
              style={{ width: 280, padding: '8px 12px' }}
              placeholder="Search location, student name, reg no..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {/* Active 1 km Location Columns / Groups */}
        {viewMode === 'groups' ? (
          filteredClusters.length === 0 ? (
            <div className="card">
              <div className="empty-state" style={{ padding: '48px 20px' }}>
                <div className="empty-icon">🚌</div>
                <div className="empty-title">No Active Bus Requests</div>
                <div className="empty-desc">
                  When students tap &ldquo;Request Bus&rdquo; in Settings, their GPS location appears here and automatically groups everyone within 1 km.
                </div>
              </div>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(430px, 1fr))', gap: 20 }}>
              {filteredClusters.map((cluster) => {
                const count = cluster.requests.length;
                const progressPct = Math.min(100, Math.round((count / ALLOCATION_THRESHOLD) * 100));
                const isBusy = busyClusterId === cluster.id;

                return (
                  <div
                    key={cluster.id}
                    className="card"
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 14,
                      border: cluster.thresholdMet
                        ? '1.5px solid rgba(52, 199, 89, 0.55)'
                        : '1px solid var(--border-light)',
                    }}
                  >
                    {/* Group Header */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                          <span className={`badge ${cluster.thresholdMet ? 'badge-green' : 'badge-orange'}`}>
                            {cluster.thresholdMet
                              ? `${count} Students · 20+ Threshold Met`
                              : `${count} / ${ALLOCATION_THRESHOLD} Requests`}
                          </span>
                          <span className="badge badge-blue">📍 1 km Group</span>
                        </div>
                        <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--text-primary)' }}>
                          {cluster.primaryLabel}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                          Center: {cluster.centerLat.toFixed(5)}, {cluster.centerLng.toFixed(5)}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{ background: '#f2f2f7', flexShrink: 0 }}
                        onClick={() => setMapTarget({ lat: cluster.centerLat, lng: cluster.centerLng, ts: Date.now() })}
                      >
                        Focus Map
                      </button>
                    </div>

                    {/* Progress bar toward 20+ */}
                    <div>
                      <div style={{ height: 8, borderRadius: 999, background: '#ebebf0', overflow: 'hidden' }}>
                        <div
                          style={{
                            width: `${progressPct}%`,
                            height: '100%',
                            background: cluster.thresholdMet ? '#34c759' : '#007aff',
                            transition: 'width 0.3s ease',
                          }}
                        />
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 6 }}>
                        {cluster.thresholdMet
                          ? '20+ students requested from this 1 km location. Recommended for bus allocation!'
                          : `${count} / ${ALLOCATION_THRESHOLD} requests in 1 km zone (20+ recommended, or allocate early if a bus is available).`}
                      </div>
                    </div>

                    {/* Grouped Users Column */}
                    <div
                      style={{
                        border: '1px solid var(--border-light)',
                        borderRadius: 12,
                        maxHeight: 260,
                        overflowY: 'auto',
                        background: '#fafafa',
                      }}
                    >
                      <div
                        style={{
                          padding: '8px 12px',
                          fontSize: 11.5,
                          fontWeight: 700,
                          color: 'var(--text-secondary)',
                          borderBottom: '1px solid var(--border-light)',
                          background: '#f5f5f7',
                          position: 'sticky',
                          top: 0,
                        }}
                      >
                        STUDENTS / STAFF IN THIS 1 KM GROUP ({count})
                      </div>
                      {cluster.requests.map((req) => (
                        <div
                          key={req.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 10,
                            padding: '10px 12px',
                            borderBottom: '1px solid var(--border-light)',
                            background: '#ffffff',
                          }}
                        >
                          <RequesterAvatar src={req.requesterPhoto} name={req.requesterName} />
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ fontSize: 13, fontWeight: 700 }}>
                              {req.requesterName}{' '}
                              <span style={{ fontWeight: 500, color: 'var(--text-secondary)' }}>
                                · {req.distanceFromCenter} m away
                              </span>
                            </div>
                            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                              {[req.requesterRegNo, req.requesterDepartment, req.locationLabel]
                                .filter(Boolean)
                                .join(' · ')}
                            </div>
                            {req.note && (
                              <div style={{ fontSize: 11.5, color: '#3a3a3c', marginTop: 2 }}>
                                Note: {req.note}
                              </div>
                            )}
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                            <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                              {formatTimestamp(req.createdAt)}
                            </span>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              style={{ padding: '2px 8px', fontSize: 11 }}
                              onClick={() => handleDeleteRequest(req.id)}
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Optional Bus No & Custom Note + Action Buttons */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr', gap: 8 }}>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Bus No. (optional)"
                        value={busInputs[cluster.id] || ''}
                        onChange={(e) =>
                          setBusInputs((prev) => ({ ...prev, [cluster.id]: e.target.value }))
                        }
                      />
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Custom message (optional)"
                        value={noteInputs[cluster.id] || ''}
                        onChange={(e) =>
                          setNoteInputs((prev) => ({ ...prev, [cluster.id]: e.target.value }))
                        }
                      />
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 'auto' }}>
                      <button
                        type="button"
                        disabled={isBusy}
                        className="btn"
                        style={{
                          width: '100%',
                          justifyContent: 'center',
                          background: '#34c759',
                          color: '#ffffff',
                          fontWeight: 700,
                          padding: '11px 16px',
                        }}
                        onClick={() => handleGroupDecision(cluster, 'Allocated')}
                      >
                        {isBusy ? 'Updating Group...' : '🚌 Bus Allocated — Wait, It Will Reach You'}
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        className="btn btn-danger"
                        style={{
                          width: '100%',
                          justifyContent: 'center',
                          padding: '10px 16px',
                        }}
                        onClick={() => handleGroupDecision(cluster, 'Not Possible')}
                      >
                        {isBusy
                          ? 'Updating Group...'
                          : '✕ Bus Allocation Not Possible — Manage With Your Own Ways'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : (
          <div className="card">
            <div className="card-title">Processed Bus Requests History</div>
            {filteredHistory.length === 0 ? (
              <div className="empty-state" style={{ padding: '44px 20px' }}>
                <div className="empty-icon">📜</div>
                <div className="empty-title">No Processed Requests Yet</div>
                <div className="empty-desc">
                  Requests marked &ldquo;Bus Allocated&rdquo; or &ldquo;Not Possible&rdquo; will be logged here.
                </div>
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table>
                  <thead>
                    <tr>
                      <th>Student / Staff</th>
                      <th>Location</th>
                      <th>Status</th>
                      <th>Bus No.</th>
                      <th>Admin Message</th>
                      <th>Updated</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredHistory.map((r) => (
                      <tr key={r.id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{r.requesterName}</div>
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                            {[r.requesterRegNo, r.requesterDepartment].filter(Boolean).join(' · ')}
                          </div>
                        </td>
                        <td>{r.locationLabel || `${Number(r.lat).toFixed(4)}, ${Number(r.lng).toFixed(4)}`}</td>
                        <td>
                          <span className={`badge ${r.status === 'Allocated' ? 'badge-green' : 'badge-red'}`}>
                            {r.status}
                          </span>
                        </td>
                        <td>{r.allocatedBusNumber || '—'}</td>
                        <td style={{ maxWidth: 280 }}>{r.adminMessage || '—'}</td>
                        <td style={{ color: 'var(--text-secondary)', fontSize: 12.5 }}>
                          {formatTimestamp(r.respondedAt || r.updatedAt || r.createdAt)}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => handleDeleteRequest(r.id)}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
