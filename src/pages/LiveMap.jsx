import { useState, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from 'react-leaflet';
import L from 'leaflet';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { useGpsTracker } from '../services/gps-tracker';
import { useLiveBuses } from '../services/live-buses';
import Header from '../components/Header';
import 'leaflet/dist/leaflet.css';

// Fix Leaflet default marker icon
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

// Custom 3D Bus icon for the GPS tracker
const getBusIcon = (isStale, zoom = 15) => {
  const colorBase = isStale ? '#ff3b30' : '#FFD700';
  const colorGlow = isStale ? 'rgba(255,59,48,0.4)' : 'rgba(52,199,89,0.4)';
  const colorGlowStrong = isStale ? 'rgba(255,59,48,0.6)' : 'rgba(52,199,89,0.6)';
  const colorHighlight = isStale ? '#ff6961' : '#FFF7A1';
  const colorShadow = isStale ? '#c91b12' : '#E6B800';

  // Dynamic scaling based on zoom level. Base zoom 16 = scale 1.0
  const scale = Math.max(0.15, Math.pow(1.3, zoom - 16));

  return L.divIcon({
    className: '',
    html: `
      <div style="transform: scale(${scale}) rotate(0.5rad); position: absolute; left: -22px; top: -55px; width: 44px; height: 110px; display: flex; align-items: center; justify-content: center; transform-origin: center center;">
        <!-- Glowing Shadow Base -->
        <div style="
          position: absolute; width: 36px; height: 100px;
          background: ${colorGlow}; border-radius: 8px;
          box-shadow: 0 0 25px 8px ${colorGlowStrong};
        "></div>
        
        <!-- Top-Down SVG Bus -->
        <svg style="position: absolute; width: 44px; height: 110px;" viewBox="0 0 44 110" xmlns="http://www.w3.org/2000/svg">
          <!-- Main Body -->
          <rect x="2" y="2" width="40" height="106" rx="6" fill="${colorBase}" stroke="#333" stroke-width="1.5"/>
          
          <!-- Front Bumper -->
          <rect x="4" y="1" width="36" height="4" rx="2" fill="#555" />
          
          <!-- Rear Bumper -->
          <rect x="4" y="105" width="36" height="4" rx="2" fill="#555" />
          
          <!-- Windshield (Front) -->
          <rect x="5" y="8" width="34" height="14" rx="3" fill="#1E293B" stroke="#0f172a" stroke-width="1"/>
          
          <!-- Rear Window -->
          <rect x="6" y="94" width="32" height="7" rx="2" fill="#1E293B" stroke="#0f172a" stroke-width="1"/>
          
          <!-- AC Unit (Middle Roof) -->
          <rect x="12" y="40" width="20" height="30" rx="2" fill="#cbd5e1" stroke="#94a3b8" stroke-width="1.5"/>
          <line x1="15" y1="45" x2="29" y2="45" stroke="#94a3b8" stroke-width="1.5"/>
          <line x1="15" y1="50" x2="29" y2="50" stroke="#94a3b8" stroke-width="1.5"/>
          <line x1="15" y1="55" x2="29" y2="55" stroke="#94a3b8" stroke-width="1.5"/>
          <line x1="15" y1="60" x2="29" y2="60" stroke="#94a3b8" stroke-width="1.5"/>
          <line x1="15" y1="65" x2="29" y2="65" stroke="#94a3b8" stroke-width="1.5"/>
          
          <!-- Roof Hatch (Front) -->
          <rect x="16" y="26" width="12" height="10" rx="1" fill="#e2e8f0" stroke="#94a3b8" stroke-width="1"/>
          
          <!-- Roof Hatch (Rear) -->
          <rect x="16" y="76" width="12" height="10" rx="1" fill="#e2e8f0" stroke="#94a3b8" stroke-width="1"/>
          
          <!-- Side Mirrors -->
          <rect x="0" y="8" width="3" height="8" rx="1.5" fill="#333" />
          <rect x="41" y="8" width="3" height="8" rx="1.5" fill="#333" />
        </svg>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    popupAnchor: [0, -60 * scale],
  });
};

const MAP_LAYERS = {
  standard: { url: 'https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', label: 'Standard' },
  satellite: { url: 'https://mt{s}.google.com/vt/lyrs=s&x={x}&y={y}&z={z}', label: 'Satellite' },
  hybrid: { url: 'https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', label: 'Hybrid' },
  terrain: { url: 'https://mt{s}.google.com/vt/lyrs=p&x={x}&y={y}&z={z}', label: 'Terrain' },
};

// Auto-center on bus when first GPS data arrives
function AutoCenter({ busLocation, activeByodBuses }) {
  const map = useMap();
  const hasCentered = useRef(false);
  useEffect(() => {
    if (hasCentered.current) return;
    const firstByod = activeByodBuses?.[0];
    if (firstByod && Number.isFinite(Number(firstByod.lat)) && Number.isFinite(Number(firstByod.lng))) {
      map.flyTo([Number(firstByod.lat), Number(firstByod.lng)], 16, { duration: 1.3 });
      hasCentered.current = true;
    } else if (busLocation) {
      map.flyTo([busLocation.lat, busLocation.lng], 16, { duration: 1.5 });
      hasCentered.current = true;
    }
  }, [busLocation, activeByodBuses, map]);
  return null;
}

// Track zoom level for dynamic marker scaling
function ZoomListener({ setZoom }) {
  const map = useMap();
  useEffect(() => {
    setZoom(map.getZoom());
    const onZoom = () => setZoom(map.getZoom());
    map.on('zoom', onZoom);
    return () => map.off('zoom', onZoom);
  }, [map, setZoom]);
  return null;
}

// Locate button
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
      width: 40, height: 40, borderRadius: 10, background: 'rgba(255,255,255,0.9)',
      backdropFilter: 'blur(10px)', border: '1px solid var(--border-light)',
      boxShadow: 'var(--shadow-floating)', cursor: 'pointer',
      display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18,
    }}>
      {locating ? '⏳' : '📍'}
    </button>
  );
}

export default function LiveMap() {
  const [mapLayer, setMapLayer] = useState('standard');
  const [geofences, setGeofences] = useState([]);
  const [zoomLevel, setZoomLevel] = useState(16);
  
  // 🔥 Live GPS from ESP32 + BYOD Driver Phones
  const { busLocation, isConnected, isStale, history, error } = useGpsTracker();
  const { activeBuses: activeByodBuses } = useLiveBuses();
  const totalLive = activeByodBuses.length + (isConnected && !isStale ? 1 : 0);

  useEffect(() => {
    const unsubGeofences = onSnapshot(collection(db, 'geofences'), (snap) => {
      setGeofences(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });
    return () => { unsubGeofences(); };
  }, []);

  return (
    <>
      <Header title="Live Map" subtitle="Real-time tracking">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {/* GPS Connection Status */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: 6,
            padding: '5px 12px', borderRadius: 100,
            background: isStale ? 'rgba(255,59,48,0.12)' : (isConnected ? 'rgba(52,199,89,0.12)' : 'rgba(255,149,0,0.12)'),
            fontSize: 12, fontWeight: 600,
            color: isStale ? '#c91b12' : (isConnected ? '#248a3d' : '#b26800'),
          }}>
            <span style={{
              width: 8, height: 8, borderRadius: '50%',
              background: totalLive > 0 ? '#34c759' : (isStale ? '#ff3b30' : '#ff9500'),
              boxShadow: totalLive > 0 ? '0 0 8px rgba(52,199,89,0.5)' : (isStale ? '0 0 8px rgba(255,59,48,0.5)' : 'none'),
            }}></span>
            {totalLive > 0 ? `${totalLive} Live Bus${totalLive > 1 ? 'es' : ''}` : (isStale ? 'Signal Lost' : 'Connecting...')}
          </div>

          {/* Layer buttons */}
          <div style={{ display: 'flex', gap: 4 }}>
            {Object.entries(MAP_LAYERS).map(([key, layer]) => (
              <button
                key={key}
                className={`btn btn-sm ${mapLayer === key ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setMapLayer(key)}
              >
                {layer.label}
              </button>
            ))}
          </div>
        </div>
      </Header>

      <div className="map-fullscreen" style={{ position: 'relative' }}>
        <MapContainer
          center={[13.0, 80.22]}
          zoom={12}
          style={{ height: '100%', width: '100%' }}
          zoomControl={true}
        >
          <TileLayer
            url={MAP_LAYERS[mapLayer].url}
            subdomains={['0', '1', '2', '3']}
            maxZoom={20}
            attribution=""
          />

          <AutoCenter busLocation={busLocation} activeByodBuses={activeByodBuses} />
          <ZoomListener setZoom={setZoomLevel} />

          {/* 📱 LIVE BYOD BUSES from Driver Phones */}
          {activeByodBuses.map((bus) => (
            <Marker
              key={bus.id}
              position={[Number(bus.lat), Number(bus.lng)]}
              icon={getBusIcon(false, zoomLevel)}
            >
              <Popup>
                <div style={{ fontFamily: 'Inter, sans-serif', minWidth: 210 }}>
                  <strong style={{ fontSize: 14, color: '#1c1c1e' }}>
                    🚌 {bus.busNumber} · Live BYOD
                  </strong>
                  {bus.routeTitle && (
                    <div style={{ fontSize: 12.5, fontWeight: 600, marginTop: 4 }}>{bus.routeTitle}</div>
                  )}
                  <div style={{ fontSize: 12, color: '#48484a', marginTop: 8, lineHeight: 1.6 }}>
                    <div><strong>Driver:</strong> {bus.driverName}</div>
                    <div><strong>Phone:</strong> {bus.driverPhone} · <strong>Age:</strong> {bus.driverAge}</div>
                    <div>🏎️ Speed: {Number(bus.speed || 0).toFixed(1)} km/h</div>
                    <div>📍 {Number(bus.lat).toFixed(5)}, {Number(bus.lng).toFixed(5)}</div>
                  </div>
                </div>
              </Popup>
            </Marker>
          ))}

          {/* 🚌 LIVE BUS from ESP32 GPS */}
          {busLocation && (
            <Marker position={[busLocation.lat, busLocation.lng]} icon={getBusIcon(isStale, zoomLevel)}>
              <Popup>
                <div style={{ fontFamily: 'Inter, sans-serif', minWidth: 220, maxHeight: 300, overflowY: 'auto' }}>
                  <div style={{ paddingBottom: 10, borderBottom: '1px solid #eee', marginBottom: 10 }}>
                    <strong style={{ fontSize: 14, color: isStale ? '#ff3b30' : '#1c1c1e' }}>
                      {isStale ? '⚠️ Signal Lost (Last Known)' : '🚌 Live Tracker'}
                    </strong>
                    <div style={{ fontSize: 12, color: '#8e8e93', marginTop: 6, lineHeight: 1.6 }}>
                      <div>📍 {busLocation.lat.toFixed(5)}, {busLocation.lng.toFixed(5)}</div>
                      <div>🏎️ Speed: {busLocation.speed.toFixed(1)} km/h</div>
                      {busLocation.satellites > 0 && <div>🛰️ Satellites: {busLocation.satellites}</div>}
                    </div>
                  </div>

                  {history.length > 0 && (
                    <div>
                      <strong style={{ fontSize: 12, color: '#1c1c1e' }}>Location History</strong>
                      <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {history.map((h, i) => (
                          <div key={h.id} style={{ display: 'flex', gap: 8, opacity: i === 0 ? 1 : 0.6 }}>
                            <div style={{ width: 6, height: 6, borderRadius: '50%', background: i === 0 ? '#007aff' : '#ccc', marginTop: 4, flexShrink: 0 }}></div>
                            <div>
                              <div style={{ fontSize: 11, fontWeight: 500 }}>{h.address}</div>
                              <div style={{ fontSize: 10, color: '#8e8e93', marginTop: 2 }}>
                                {new Date(h.timestamp).toLocaleTimeString()} • {h.lat.toFixed(4)}, {h.lng.toFixed(4)}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </Popup>
            </Marker>
          )}

          {/* Geofence circles from Firestore */}
          {geofences.map(z => (
            <Circle key={z.id} center={[z.lat, z.lng]} radius={z.radius}
                pathOptions={{ color: z.color || '#007aff', fillColor: z.color || '#007aff', fillOpacity: 0.12, weight: 2 }}>
            </Circle>
          ))}
          
          <LocateButton />
        </MapContainer>

        {/* Error banner */}
        {error && (
          <div style={{
            position: 'absolute', bottom: 20, left: 20, zIndex: 1000,
            background: 'rgba(255,59,48,0.9)', color: 'white', padding: '8px 16px',
            borderRadius: 10, fontSize: 12, fontWeight: 600, maxWidth: 400,
            boxShadow: 'var(--shadow-floating)',
          }}>
            ⚠️ {error}
          </div>
        )}
      </div>
    </>
  );
}
