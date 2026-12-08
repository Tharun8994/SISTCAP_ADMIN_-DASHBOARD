import { useState, useEffect, useCallback, useMemo } from 'react';
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from 'react-leaflet';
import {
  collection,
  onSnapshot,
  doc,
  setDoc,
  deleteDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../firebase';
import Header from '../components/Header';
import 'leaflet/dist/leaflet.css';

const SATHYABAMA_CENTER = [12.8735, 80.2199];

const CATEGORY_COLORS = {
  Academic: '#2563EB',
  Admin: '#7C3AED',
  Research: '#0D9488',
  Hostel: '#D97706',
  Amenities: '#EC4899',
  Sports: '#16A34A',
  Transport: '#EA580C',
  Event: '#E11D48',
};

const CATEGORIES = Object.keys(CATEGORY_COLORS);

// Key Sathyabama campus baseline blocks matching mobile offline GeoJSON IDs
const BASELINE_BLOCKS = [
  { id: 'bldg_1067160057', name: 'Block 1', shortCode: 'BLK-1', category: 'Admin', lat: 12.873889, lng: 80.22141, height: 13, departments: 'Administration, Reception, Examination Wing' },
  { id: 'bldg_1067160040', name: 'Central Library', shortCode: 'LIB', category: 'Academic', lat: 12.873471, lng: 80.21901, height: 13, departments: 'Central Library, Digital Knowledge Center' },
  { id: 'bldg_1067160056', name: 'Department of Computer science', shortCode: 'CSE', category: 'Academic', lat: 12.873892, lng: 80.221175, height: 13, departments: 'School of Computing, CSE, AI & ML, IT' },
  { id: 'bldg_1067160063', name: 'Block 14', shortCode: 'CRB-14', category: 'Academic', lat: 12.874291, lng: 80.221828, height: 13, departments: 'Class Room Block 14 (CRB 14)' },
  { id: 'bldg_1067160166', name: 'Col. Dr. Jeppiaar Research Park', shortCode: 'RP', category: 'Research', lat: 12.871266, lng: 80.222399, height: 26, departments: 'Incubators, R&D Labs, Innovation Centers' },
  { id: 'bldg_1067160041', name: 'Administration Block', shortCode: 'ADMIN', category: 'Admin', lat: 12.872967, lng: 80.22191, height: 13, departments: 'Chancellor, VC, Registrar, Accounts' },
  { id: 'bldg_1067160167', name: 'Dental College & Hospital', shortCode: 'DENTAL', category: 'Academic', lat: 12.870442, lng: 80.223359, height: 20, departments: 'Dental Sciences, Clinics, Hospital' },
  { id: 'sist_school_law', name: 'School of Law & Management', shortCode: 'LAW', category: 'Academic', lat: 12.87195, lng: 80.2232, height: 14, departments: 'School of Law, Moot Court, MBA' },
  { id: 'sist_auditorium', name: 'Main Auditorium', shortCode: 'AUDI', category: 'Amenities', lat: 12.87325, lng: 80.22395, height: 14, departments: 'Convocation, Placement Drives & Seminars' },
  { id: 'sist_bus_bay', name: 'University Bus Bay & Parking', shortCode: 'BUS', category: 'Transport', lat: 12.8726, lng: 80.22485, height: 14, departments: 'SISTCAP Bus Boarding Bays' },
  { id: 'sist_main_gate', name: 'Main Gate (OMR Entrance)', shortCode: 'GATE-1', category: 'Transport', lat: 12.87378, lng: 80.22618, height: 14, departments: 'Main Security Checkpost & OMR Entry' },
];

function MapClickHandler({ active, onPick }) {
  const map = useMap();
  useEffect(() => {
    if (!active) return;
    map.getContainer().style.cursor = 'crosshair';
    const handler = (e) => onPick(e.latlng);
    map.on('click', handler);
    return () => {
      map.off('click', handler);
      map.getContainer().style.cursor = '';
    };
  }, [map, active, onPick]);
  return null;
}

const EMPTY_FORM = {
  id: '',
  name: '',
  shortCode: '',
  category: 'Academic',
  lat: '12.873500',
  lng: '80.219900',
  height: '15',
  departments: '',
  description: '',
  isEvent: false,
};

export default function CampusBlocks() {
  const [cloudBlocks, setCloudBlocks] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [pickOnMap, setPickOnMap] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'campus_blocks'),
      (snap) => {
        const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        rows.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        setCloudBlocks(rows);
      },
      (err) => {
        setFeedback({ type: 'error', text: `Sync error: ${err.message}` });
      }
    );
    return () => unsub();
  }, []);

  const handleMapPick = useCallback((latlng) => {
    setForm((prev) => ({
      ...prev,
      lat: latlng.lat.toFixed(6),
      lng: latlng.lng.toFixed(6),
    }));
  }, []);

  const loadBaselineIntoForm = (block) => {
    const cloudMatch = cloudBlocks.find((c) => c.id === block.id);
    const src = cloudMatch || block;
    setForm({
      id: block.id,
      name: src.name || '',
      shortCode: src.shortCode || '',
      category: src.category || 'Academic',
      lat: Number(src.lat).toFixed(6),
      lng: Number(src.lng).toFixed(6),
      height: String(src.height || 14),
      departments: src.departments || '',
      description: src.description || '',
      isEvent: Boolean(src.isEvent),
    });
    setFeedback(null);
  };

  const editCloudBlock = (block) => {
    setForm({
      id: block.id,
      name: block.name || '',
      shortCode: block.shortCode || '',
      category: block.category || 'Academic',
      lat: Number(block.lat).toFixed(6),
      lng: Number(block.lng).toFixed(6),
      height: String(block.height || 14),
      departments: block.departments || '',
      description: block.description || '',
      isEvent: Boolean(block.isEvent),
    });
    setFeedback(null);
  };

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setFeedback(null);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const name = form.name.trim();
    const shortCode = form.shortCode.trim().toUpperCase();
    const lat = Number.parseFloat(form.lat);
    const lng = Number.parseFloat(form.lng);
    const height = Math.min(60, Math.max(4, Number.parseFloat(form.height) || 14));

    if (!name || !shortCode || Number.isNaN(lat) || Number.isNaN(lng)) {
      setFeedback({ type: 'error', text: 'Please enter Block Name, Short Code, and valid coordinates.' });
      return;
    }

    const docId =
      form.id.trim() ||
      `sist_${shortCode.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${Date.now().toString().slice(-4)}`;

    const isExisting = cloudBlocks.some((b) => b.id === docId);
    const payload = {
      name,
      shortCode: shortCode.slice(0, 16),
      category: CATEGORIES.includes(form.category) ? form.category : 'Academic',
      lat,
      lng,
      height,
      color: CATEGORY_COLORS[form.category] || '#2563EB',
      departments: form.departments.trim(),
      description: form.description.trim(),
      isEvent: Boolean(form.isEvent),
      source: BASELINE_BLOCKS.some((b) => b.id === docId) ? 'override' : 'admin',
      updatedAt: serverTimestamp(),
    };
    if (!isExisting) {
      payload.createdAt = serverTimestamp();
    }

    setSaving(true);
    setFeedback(null);
    try {
      await setDoc(doc(db, 'campus_blocks', docId), payload, { merge: true });
      setFeedback({
        type: 'success',
        text: `Saved "${name}" (${shortCode}). Student phones will sync and cache it offline.`,
      });
      setForm(EMPTY_FORM);
    } catch (err) {
      setFeedback({ type: 'error', text: `Save failed: ${err.message}` });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Remove cloud override / custom pin "${name}"?`)) return;
    try {
      await deleteDoc(doc(db, 'campus_blocks', id));
      if (form.id === id) setForm(EMPTY_FORM);
      setFeedback({ type: 'success', text: `Removed "${name}".` });
    } catch (err) {
      setFeedback({ type: 'error', text: `Delete failed: ${err.message}` });
    }
  };

  const mergedPreviewBlocks = useMemo(() => {
    const byId = new Map();
    BASELINE_BLOCKS.forEach((b) => byId.set(b.id, { ...b, isCloud: false }));
    cloudBlocks.forEach((b) => byId.set(b.id, { ...b, isCloud: true }));
    const list = Array.from(byId.values());
    if (!searchTerm.trim()) return list;
    const q = searchTerm.trim().toLowerCase();
    return list.filter((b) =>
      `${b.name} ${b.shortCode} ${b.category} ${b.departments || ''}`.toLowerCase().includes(q)
    );
  }, [cloudBlocks, searchTerm]);

  return (
    <>
      <Header
        title="Campus Blocks"
        subtitle="Manage Sathyabama University 3D campus blocks, departments & event pins synced offline to mobile apps"
      />

      <div className="page-container fade-in">
        {feedback && (
          <div className={`feedback-banner ${feedback.type}`} style={{ marginBottom: 16 }}>
            {feedback.text}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1.25fr 1fr', gap: 20, alignItems: 'start' }}>
          {/* Interactive Campus Map */}
          <div className="card">
            <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h2 className="card-title">Sathyabama Campus Map Picker</h2>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                  Click anywhere on campus to fill Lat/Lng coordinates, or tap an existing pin to edit.
                </p>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={pickOnMap}
                  onChange={(e) => setPickOnMap(e.target.checked)}
                />
                Click map to place
              </label>
            </div>
            <div style={{ height: 470, width: '100%' }}>
              <MapContainer center={SATHYABAMA_CENTER} zoom={17} style={{ height: '100%', width: '100%' }}>
                <TileLayer
                  attribution="&copy; OpenStreetMap contributors"
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <MapClickHandler active={pickOnMap} onPick={handleMapPick} />

                {mergedPreviewBlocks.map((b) => {
                  const color = b.color || CATEGORY_COLORS[b.category] || '#2563EB';
                  return (
                    <CircleMarker
                      key={b.id}
                      center={[Number(b.lat), Number(b.lng)]}
                      radius={b.isCloud ? 9 : 7}
                      pathOptions={{
                        color: b.isCloud ? '#0F172A' : '#FFFFFF',
                        weight: 2,
                        fillColor: color,
                        fillOpacity: 0.9,
                      }}
                      eventHandlers={{
                        click: () => (b.isCloud ? editCloudBlock(b) : loadBaselineIntoForm(b)),
                      }}
                    >
                      <Popup>
                        <strong>{b.name}</strong> ({b.shortCode})<br />
                        <span>{b.category}</span> · {b.isCloud ? 'Cloud Synced' : 'Offline Baseline'}
                        {b.departments ? (
                          <>
                            <br />
                            <small>{b.departments}</small>
                          </>
                        ) : null}
                      </Popup>
                    </CircleMarker>
                  );
                })}

                {!Number.isNaN(Number.parseFloat(form.lat)) && !Number.isNaN(Number.parseFloat(form.lng)) && (
                  <CircleMarker
                    center={[Number.parseFloat(form.lat), Number.parseFloat(form.lng)]}
                    radius={10}
                    pathOptions={{ color: '#F59E0B', weight: 3, fillColor: '#FEF3C7', fillOpacity: 0.85 }}
                  />
                )}
              </MapContainer>
            </div>
          </div>

          {/* Block / Pin Editor Form */}
          <div className="card">
            <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 className="card-title">{form.id ? `Editing: ${form.id}` : 'Add New Block / Event Pin'}</h2>
              {form.id && (
                <button type="button" className="btn btn-secondary" onClick={resetForm} style={{ padding: '4px 10px', fontSize: 12 }}>
                  + New Pin
                </button>
              )}
            </div>
            <form className="card-body" onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label className="form-label">Block / Facility Name *</label>
                <input
                  className="form-input"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. CRB Block 14 (AI & Robotics Wing)"
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label className="form-label">Short Code *</label>
                  <input
                    className="form-input"
                    value={form.shortCode}
                    onChange={(e) => setForm({ ...form, shortCode: e.target.value.toUpperCase() })}
                    placeholder="e.g. CRB-14"
                    maxLength={16}
                    required
                  />
                </div>
                <div>
                  <label className="form-label">Category *</label>
                  <select
                    className="form-input"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 0.8fr', gap: 10 }}>
                <div>
                  <label className="form-label">Latitude</label>
                  <input
                    className="form-input"
                    value={form.lat}
                    onChange={(e) => setForm({ ...form, lat: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="form-label">Longitude</label>
                  <input
                    className="form-input"
                    value={form.lng}
                    onChange={(e) => setForm({ ...form, lng: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="form-label">3D Height (m)</label>
                  <input
                    className="form-input"
                    type="number"
                    min="4"
                    max="60"
                    value={form.height}
                    onChange={(e) => setForm({ ...form, height: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="form-label">Departments / Exam Rooms / Keywords</label>
                <input
                  className="form-input"
                  value={form.departments}
                  onChange={(e) => setForm({ ...form, departments: e.target.value })}
                  placeholder="e.g. CSE, AI & ML, Semester Exam Wing, Seminar Hall 2"
                />
              </div>

              <div>
                <label className="form-label">Student Description</label>
                <textarea
                  className="form-input"
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Helpful notes for students navigating offline..."
                />
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={form.isEvent}
                  onChange={(e) => setForm({ ...form, isEvent: e.target.checked })}
                />
                Pin as highlighted Temporary Event (Exam Venue / Fest / Placement Desk)
              </label>

              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Syncing to Campus App...' : form.id ? 'Update Block / Override' : 'Publish Pin to Campus App'}
              </button>
            </form>
          </div>
        </div>

        {/* Cloud Overrides & Baseline Quick-Select Table */}
        <div className="card" style={{ marginTop: 20 }}>
          <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <div>
              <h2 className="card-title">Cloud Overrides ({cloudBlocks.length}) &amp; Key Campus Blocks</h2>
              <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                Click any baseline block to customize its departments or rename it across all student phones offline.
              </p>
            </div>
            <input
              className="form-input"
              style={{ maxWidth: 280 }}
              placeholder="Filter blocks or departments..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="card-body" style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13.5 }}>
              <thead>
                <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--border)', color: 'var(--text-muted)' }}>
                  <th style={{ padding: '10px 8px' }}>Code</th>
                  <th style={{ padding: '10px 8px' }}>Block Name</th>
                  <th style={{ padding: '10px 8px' }}>Category</th>
                  <th style={{ padding: '10px 8px' }}>Departments / Details</th>
                  <th style={{ padding: '10px 8px' }}>Status</th>
                  <th style={{ padding: '10px 8px', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {mergedPreviewBlocks.map((b) => (
                  <tr key={b.id} style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '10px 8px', fontWeight: 700, color: CATEGORY_COLORS[b.category] || '#2563EB' }}>
                      {b.shortCode}
                    </td>
                    <td style={{ padding: '10px 8px', fontWeight: 600 }}>
                      {b.name} {b.isEvent ? '⭐' : ''}
                    </td>
                    <td style={{ padding: '10px 8px' }}>{b.category}</td>
                    <td style={{ padding: '10px 8px', color: 'var(--text-muted)', maxWidth: 320 }}>
                      {b.departments || '—'}
                    </td>
                    <td style={{ padding: '10px 8px' }}>
                      <span
                        style={{
                          padding: '3px 8px',
                          borderRadius: 12,
                          fontSize: 11,
                          fontWeight: 700,
                          background: b.isCloud ? '#DBEAFE' : '#F1F5F9',
                          color: b.isCloud ? '#1D4ED8' : '#475569',
                        }}
                      >
                        {b.isCloud ? 'Cloud Synced' : 'Offline Baseline'}
                      </span>
                    </td>
                    <td style={{ padding: '10px 8px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ padding: '5px 10px', fontSize: 12, marginRight: b.isCloud ? 6 : 0 }}
                        onClick={() => (b.isCloud ? editCloudBlock(b) : loadBaselineIntoForm(b))}
                      >
                        {b.isCloud ? 'Edit' : 'Customize'}
                      </button>
                      {b.isCloud && (
                        <button
                          type="button"
                          className="btn btn-secondary"
                          style={{ padding: '5px 10px', fontSize: 12, color: '#DC2626' }}
                          onClick={() => handleDelete(b.id, b.name)}
                        >
                          Remove
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
