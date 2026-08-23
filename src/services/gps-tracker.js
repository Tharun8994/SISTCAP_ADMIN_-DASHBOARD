import { useState, useEffect, useRef } from 'react';
import { GPS_FIREBASE_URL, GPS_SECRET_KEY, GPS_DATA_PATH, GPS_POLL_INTERVAL } from '../config/gps-config';

/**
 * Custom hook: connects to friend's ESP32 Firebase and returns live GPS data.
 * 
 * Usage:
 *   const { busLocation, isConnected, error } = useGpsTracker();
 *   // busLocation = { lat: 13.08, lng: 80.27, speed: 35, timestamp: ... }
 */
export function useGpsTracker() {
  // Load initial state from localStorage if available
  const initialHistory = JSON.parse(localStorage.getItem('busHistory') || '[]');
  const initialLocation = JSON.parse(localStorage.getItem('lastBusLocation') || 'null');

  const [busLocation, setBusLocation] = useState(initialLocation);
  const [isConnected, setIsConnected] = useState(false);
  const [isStale, setIsStale] = useState(true); // Default to stale until we get a live ping
  const [history, setHistory] = useState(initialHistory);
  const [error, setError] = useState(null);
  const historyRef = useRef(initialHistory);
  const intervalRef = useRef(null);
  
  // Track exactly when we last saw *new* data, ignoring absolute clock time
  // Initialize from the last known location so it doesn't flicker green on page reloads/remounts
  const lastEspTimestamp = useRef(initialLocation ? initialLocation.timestamp : 0);
  const lastReceivedNewData = useRef(0); // 0 means it starts 'Stale' until we explicitly see a NEW timestamp

  useEffect(() => {
    // Don't start if credentials aren't filled in yet
    if (GPS_FIREBASE_URL === "PASTE_DATABASE_URL_HERE") {
      setError("GPS config not set. Paste your friend's Firebase URL in src/config/gps-config.js");
      return;
    }

    const fetchGps = async () => {
      try {
        // Firebase Realtime Database REST API
        const authParam = GPS_SECRET_KEY ? `?auth=${GPS_SECRET_KEY}` : '';
        const url = `${GPS_FIREBASE_URL}${GPS_DATA_PATH}.json${authParam}`;
        const res = await fetch(url);
        
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}: ${res.statusText}`);
        }
        
        const data = await res.json();
        
        if (data) {
          // ESP32 GPS modules write data in various formats. We handle the common ones:
          const location = normalizeGpsData(data);
          
          if (location) {
            setBusLocation(location);
            localStorage.setItem('lastBusLocation', JSON.stringify(location));
            setIsConnected(true);
            setError(null);
            
            // If the ESP32 gave us a *new* timestamp, record the exact browser time we saw it
            if (location.timestamp !== lastEspTimestamp.current) {
              lastEspTimestamp.current = location.timestamp;
              lastReceivedNewData.current = Date.now();
            }

            // Staleness: Has it been more than 20 seconds since we last saw NEW data?
            // This works even if the ESP32 clock is hours behind!
            const ageSinceNewData = Date.now() - lastReceivedNewData.current;
            const stale = ageSinceNewData > 20000; // 20 seconds
            setIsStale(stale);

            // History & Reverse Geocoding
            updateHistory(location);
          }
        }
      } catch (err) {
        console.error('GPS fetch error:', err);
        // Don't overwrite the error if it's just a network failure and we have cached data
        setError(err.message);
        setIsConnected(false);
        setIsStale(true);
      }
    };

    // Calculate distance (Haversine formula in meters)
    const getDistance = (lat1, lon1, lat2, lon2) => {
      const R = 6371e3;
      const dLat = (lat2 - lat1) * Math.PI / 180;
      const dLon = (lon2 - lon1) * Math.PI / 180;
      const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
                Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
                Math.sin(dLon/2) * Math.sin(dLon/2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
      return R * c;
    };

    const updateHistory = async (location) => {
      const currentHistory = historyRef.current;
      const lastPoint = currentHistory.length > 0 ? currentHistory[0] : null;

      // Only add to history if moved > 50 meters, or if it's the very first point
      if (!lastPoint || getDistance(lastPoint.lat, lastPoint.lng, location.lat, location.lng) > 50) {
        
        // Optimistically add it with 'Fetching location name...'
        const newEntry = {
          lat: location.lat,
          lng: location.lng,
          timestamp: location.timestamp,
          address: 'Fetching location name...',
          id: location.timestamp
        };
        
        historyRef.current = [newEntry, ...currentHistory].slice(0, 50); // Keep last 50
        setHistory([...historyRef.current]);
        localStorage.setItem('busHistory', JSON.stringify(historyRef.current));

        try {
          const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${location.lat}&lon=${location.lng}`);
          const geoData = await res.json();
          if (geoData && geoData.display_name) {
            // Update the address
            const updatedHistory = historyRef.current.map(h => 
              h.id === newEntry.id ? { ...h, address: geoData.display_name } : h
            );
            historyRef.current = updatedHistory;
            setHistory([...historyRef.current]);
            localStorage.setItem('busHistory', JSON.stringify(historyRef.current));
          }
        } catch (e) {
          console.error("Geocoding failed", e);
        }
      }
    };

    // Fetch immediately, then poll
    fetchGps();
    intervalRef.current = setInterval(fetchGps, GPS_POLL_INTERVAL);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  const deleteHistoryItem = (id) => {
    const updated = historyRef.current.filter(h => h.id !== id);
    historyRef.current = updated;
    setHistory(updated);
    localStorage.setItem('busHistory', JSON.stringify(updated));
  };

  return { busLocation, isConnected, isStale, history, error, deleteHistoryItem };
}

/**
 * Normalizes various ESP32 GPS data formats into a consistent shape.
 * Handles: { lat, lng }, { latitude, longitude }, { lat, lon }, nested objects, etc.
 */
function normalizeGpsData(data) {
  // If data is directly { lat, lng/lon/longitude }
  if (data.lat !== undefined || data.latitude !== undefined) {
    let lat = parseFloat(data.lat ?? data.latitude);
    let lng = parseFloat(data.lng ?? data.lon ?? data.longitude);

    // 🔥 Intercept the ESP32's hardcoded Bangalore fallback and replace it with Sathyabama University
    if (Math.abs(lat - 12.9716) < 0.001 && Math.abs(lng - 77.5946) < 0.001) {
      lat = 12.8731; // Sathyabama University
      lng = 80.2219;
    }

    return {
      lat,
      lng,
      speed: parseFloat(data.speed ?? data.spd ?? 0),
      altitude: parseFloat(data.altitude ?? data.alt ?? 0),
      satellites: parseInt(data.satellites ?? data.sats ?? data.sat ?? 0),
      timestamp: data.timestamp ?? data.time ?? data.ts ?? Date.now(),
    };
  }

  // If data has a nested "location" or "gps" key
  const nested = data.location ?? data.gps ?? data.position ?? data.coords;
  if (nested) {
    return normalizeGpsData(nested);
  }

  // If the data is keyed by push IDs (like Firebase push), get the latest entry
  const keys = Object.keys(data);
  if (keys.length > 0) {
    const lastKey = keys[keys.length - 1];
    const lastEntry = data[lastKey];
    if (typeof lastEntry === 'object') {
      return normalizeGpsData(lastEntry);
    }
  }

  return null;
}
