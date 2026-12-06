import { useState, useEffect, useCallback } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import Sidebar from './components/Sidebar';
import AdminLogin from './components/AdminLogin';
import Dashboard from './pages/Dashboard';
import LiveMap from './pages/LiveMap';
import Geofences from './pages/Geofences';
import RoutesPage from './pages/Routes';
import SafetyMeasures from './pages/SafetyMeasures';
import Alerts from './pages/Alerts';
import './index.css';

function PlaceholderPage({ title, icon, description }) {
  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
      <header className="header">
        <div><h1 className="page-title">{title}</h1></div>
      </header>
      <div className="page-container">
        <div className="empty-state" style={{ height: '50vh' }}>
          <div className="empty-icon">{icon}</div>
          <div className="empty-title">{title}</div>
          <div className="empty-desc">{description}</div>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const checkAdminRole = useCallback(async (firebaseUser) => {
    if (!firebaseUser) {
      setIsAdmin(false);
      setCheckingAuth(false);
      return;
    }
    setCheckingAuth(true);
    try {
      const adminSnap = await getDoc(doc(db, 'admins', firebaseUser.uid));
      setIsAdmin(adminSnap.exists());
    } catch {
      setIsAdmin(false);
    } finally {
      setCheckingAuth(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      checkAdminRole(firebaseUser);
    });
    return () => unsub();
  }, [checkAdminRole]);

  if (checkingAuth) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-system)' }}>
        <div style={{ fontSize: 15, color: 'var(--text-secondary)', fontWeight: 500 }}>Verifying admin access...</div>
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <AdminLogin
        unauthorizedUser={user && !isAdmin ? user : null}
        onRetryCheck={() => checkAdminRole(user)}
      />
    );
  }

  return (
    <BrowserRouter>
      <div className="app-layout">
        <Sidebar userEmail={user.email} />
        <main className="main-content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/live-map" element={<LiveMap />} />
            <Route path="/geofences" element={<Geofences />} />
            <Route path="/buses" element={
              <PlaceholderPage title="Bus Fleet" icon="🚌" description="Connect buses and drivers to manage your fleet." />
            } />
            <Route path="/routes" element={<RoutesPage />} />
            <Route path="/safety" element={<SafetyMeasures />} />
            <Route path="/alerts" element={<Alerts />} />
            <Route path="/settings" element={
              <PlaceholderPage title="Settings" icon="⚙️" description="System configuration and Firebase setup." />
            } />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
