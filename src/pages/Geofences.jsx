import { useState, useEffect, useCallback } from 'react';
import { MapContainer, TileLayer, Circle, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { collection, getDocs, onSnapshot, doc, writeBatch } from 'firebase/firestore';
import { db } from '../firebase';
import Header from '../components/Header';
import 'leaflet/dist/leaflet.css';

function LocateButton() {
  const map = useMap();
  const [locating, setLocating] = useState(false);
  const handleLocate = () => {
    setLocating(true);
    map.locate({ setView: true, maxZoom: 16 });
    map.once('locationfound', () => setLocating(false));
    map.once('locationerror', () => setLocating(false));
  };
  return (
    <button onClick={handleLocate} title="Go to my location" style={{
      position: 'absolute', bottom: 24, right: 16, zIndex: 1000,
      width: 40, height: 40, borderRadius: 8, background: 'white',
      border: '1px solid var(--border)', boxShadow: 'var(--shadow-md)',
      cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: 18,
    }}>{locating ? '⏳' : '📍'}</button>
  );
}

// Fix Leaflet icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

const COLORS = ['#0071e3', '#34c759', '#ff9f0a', '#af52de', '#ff3b30', '#5ac8fa', '#ff2d55'];

function MapClickHandler({ active, onPlace }) {
  const map = useMap();
  useEffect(() => {
    if (!active) return;
    map.getContainer().style.cursor = 'crosshair';
    const handler = (e) => onPlace(e.latlng);
    map.on('click', handler);
    return () => { map.off('click', handler); map.getContainer().style.cursor = ''; };
  }, [map, active, onPlace]);
  return null;
}

export default function Geofences() {
  const [zones, setZones] = useState([]);
  const [drawing, setDrawing] = useState(false);
  const [radius, setRadius] = useState(300);
  const [editId, setEditId] = useState(null);
  const [editName, setEditName] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'geofences'),
      (snap) => {
        setZones(snap.docs.map((d) => d.data()));
      },
      console.error
    );
    return () => unsub();
  }, []);

  const place = useCallback((latlng) => {
    setZones(prev => [...prev, {
      id: Date.now(),
      name: `Zone ${prev.length + 1}`,
      lat: latlng.lat,
      lng: latlng.lng,
      radius,
      color: COLORS[prev.length % COLORS.length],
    }]);
    setDrawing(false);
  }, [radius]);

  const remove = (id) => setZones(prev => prev.filter(z => z.id !== id));

  const startEdit = (z) => { setEditId(z.id); setEditName(z.name); };

  const saveEdit = () => {
    setZones(prev => prev.map(z => z.id === editId ? { ...z, name: editName } : z));
    setEditId(null);
  };

  const saveToFirebase = async () => {
    setIsSaving(true);
    try {
      const snap = await getDocs(collection(db, 'geofences'));
      const batch = writeBatch(db);
      
      // Delete old zones
      snap.docs.forEach(d => batch.delete(d.ref));
      
      // Save new zones
      zones.forEach(z => {
        const ref = doc(db, 'geofences', z.id.toString());
        batch.set(ref, z);
      });
      
      await batch.commit();
      alert('Geofences saved to Firebase!');
    } catch (error) {
      console.error(error);
      alert('Error saving geofences');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <Header title="Geofences" subtitle="Virtual boundaries">
        {zones.length > 0 && (
          <span className="badge badge-blue">{zones.length} zone{zones.length !== 1 ? 's' : ''}</span>
        )}
      </Header>

      <div style={{ display: 'flex', flex: 1, overflow: 'hidden', background: 'var(--bg-system)', padding: '16px 20px', gap: '20px' }}>
        {/* Map */}
        <div style={{ flex: 1, position: 'relative', borderRadius: 'var(--radius-lg)', overflow: 'hidden', boxShadow: 'var(--shadow-card)', border: '1px solid var(--border-light)' }}>
          <MapContainer center={[13.0, 80.22]} zoom={12} style={{ height: '100%', width: '100%' }}>
            <TileLayer
              url="https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}"
              subdomains={['0', '1', '2', '3']}
              maxZoom={20}
              attribution=""
            />
            <MapClickHandler active={drawing} onPlace={place} />
            {zones.map(z => (
              <Circle key={z.id} center={[z.lat, z.lng]} radius={z.radius}
                pathOptions={{ color: z.color, fillColor: z.color, fillOpacity: 0.12, weight: 2 }}>
                <Popup>
                  <div style={{ fontFamily: 'Inter, sans-serif' }}>
                    <strong style={{ fontSize: 13 }}>{z.name}</strong>
                    <div style={{ fontSize: 11, color: '#86868b', marginTop: 2 }}>Radius: {z.radius}m</div>
                  </div>
                </Popup>
              </Circle>
            ))}
            
            {/* Locate me button */}
            <LocateButton />
          </MapContainer>

          {/* Drawing banner */}
          {drawing && (
            <div style={{
              position: 'absolute', top: 14, left: '50%', transform: 'translateX(-50%)', zIndex: 1000,
              background: 'var(--system-blue)', borderRadius: 12, padding: '10px 20px',
              fontSize: 14, fontWeight: 600, color: 'white', display: 'flex', alignItems: 'center', gap: 12,
              boxShadow: 'var(--shadow-floating)',
            }}>
              Click on the map to place a zone ({radius}m)
              <button onClick={() => setDrawing(false)} style={{
                background: 'rgba(255,255,255,0.2)', border: 'none', borderRadius: 6,
                padding: '4px 10px', color: 'white', cursor: 'pointer', fontSize: 12, fontWeight: 600, fontFamily: 'inherit',
              }}>Cancel</button>
            </div>
          )}
        </div>

        {/* Side panel */}
        <div style={{
          width: 320, background: 'var(--bg-header)',
          backdropFilter: 'blur(30px)', WebkitBackdropFilter: 'blur(30px)',
          borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-light)',
          boxShadow: 'var(--shadow-card)',
          display: 'flex', flexDirection: 'column', overflow: 'hidden'
        }}>
          <div style={{ padding: '20px', borderBottom: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.5)' }}>
            <div>
              <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>Zones</div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                {zones.length === 0 ? 'No zones yet' : `${zones.length} configured`}
              </div>
            </div>
            <button className={`btn btn-sm ${drawing ? 'btn-danger' : 'btn-primary'}`} onClick={() => setDrawing(!drawing)}>
              {drawing ? 'Cancel' : '+ New'}
            </button>
          </div>

          {/* Radius slider */}
          {drawing && (
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-light)', background: 'rgba(0,0,0,0.02)' }}>
              <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)', marginBottom: 8, display: 'flex', justifyContent: 'space-between' }}>
                <span>Radius</span>
                <strong style={{ color: 'var(--system-blue)' }}>{radius}m</strong>
              </div>
              <input type="range" min="50" max="2000" step="50" value={radius}
                onChange={(e) => setRadius(Number(e.target.value))}
                style={{ width: '100%', accentColor: 'var(--system-blue)' }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-tertiary)', marginTop: 6, fontWeight: 500 }}>
                <span>50m</span><span>2km</span>
              </div>
            </div>
          )}

          {/* List */}
          <div style={{ flex: 1, overflow: 'auto', padding: 12 }}>
            <div className="zone-list">
              {zones.map(z => (
                <div key={z.id} className="zone-item">
                  <div className="zone-info">
                    <div className="zone-dot" style={{ background: z.color }}></div>
                    <div>
                      {editId === z.id ? (
                        <input value={editName} onChange={e => setEditName(e.target.value)}
                          onKeyDown={e => e.key === 'Enter' && saveEdit()}
                          style={{ border: '1px solid var(--system-blue)', borderRadius: 6, padding: '4px 8px', fontSize: 13, fontFamily: 'inherit', width: 140, outline: 'none' }}
                          autoFocus />
                      ) : (
                        <div className="zone-name">{z.name}</div>
                      )}
                      <div className="zone-meta">{z.radius}m</div>
                    </div>
                  </div>
                  <div className="zone-actions">
                    {editId === z.id ? (
                      <button className="btn btn-sm btn-primary" onClick={saveEdit}>✓</button>
                    ) : (
                      <>
                        <button className="btn btn-sm btn-secondary" onClick={() => startEdit(z)}>✏️</button>
                        <button className="btn btn-sm btn-danger" onClick={() => remove(z.id)}>✕</button>
                      </>
                    )}
                  </div>
                </div>
              ))}

              {zones.length === 0 && !drawing && (
                <div className="empty-state" style={{ padding: '50px 20px' }}>
                  <div className="empty-icon">📍</div>
                  <div className="empty-title">No zones</div>
                  <div className="empty-desc">Click "+ New" to draw your first geofence on the map.</div>
                </div>
              )}
            </div>
          </div>

          {zones.length > 0 && (
            <div style={{ padding: 16, borderTop: '1px solid var(--border-light)', background: 'rgba(255,255,255,0.5)' }}>
              <button 
                className="btn btn-primary" 
                style={{ width: '100%', padding: '10px', fontSize: 14, fontWeight: 600, opacity: isSaving ? 0.7 : 1 }} 
                onClick={saveToFirebase}
                disabled={isSaving}
              >
                {isSaving ? 'Saving...' : 'Save to Firebase'}
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
