import { useState, useEffect, useMemo } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';

const STALE_THRESHOLD_MS = 45000;

export function useLiveBuses() {
  const [rawBuses, setRawBuses] = useState([]);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [error, setError] = useState(null);

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'live_buses'),
      (snap) => {
        setRawBuses(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setNowMs(Date.now());
        setError(null);
      },
      (err) => setError(err.message)
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 5000);
    return () => clearInterval(timer);
  }, []);

  const buses = useMemo(() => {
    return rawBuses
      .map((b) => {
        const lastPingMs = Number(b.lastPingMs || 0);
        const ageMs = nowMs - lastPingMs;
        const isFresh = lastPingMs > 0 && ageMs <= STALE_THRESHOLD_MS;
        const isLiveNow = Boolean(b.isLive) && isFresh;
        return {
          ...b,
          lastPingMs,
          ageMs,
          isFresh,
          isLiveNow,
        };
      })
      .sort((a, b) => {
        if (a.isLiveNow !== b.isLiveNow) return a.isLiveNow ? -1 : 1;
        return b.lastPingMs - a.lastPingMs;
      });
  }, [rawBuses, nowMs]);

  const activeBuses = useMemo(() => buses.filter((b) => b.isLiveNow), [buses]);
  const staleBuses = useMemo(() => buses.filter((b) => !b.isLiveNow), [buses]);

  return { buses, activeBuses, staleBuses, error };
}
