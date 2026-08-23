import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Dashboard from './pages/Dashboard';
import LiveMap from './pages/LiveMap';
import Geofences from './pages/Geofences';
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
  return (
    <BrowserRouter>
      <div className="app-layout">
        <Sidebar />
        <main className="main-content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/live-map" element={<LiveMap />} />
            <Route path="/geofences" element={<Geofences />} />
            <Route path="/buses" element={
              <PlaceholderPage title="Bus Fleet" icon="🚌" description="Connect Firebase to manage your fleet." />
            } />
            <Route path="/routes" element={
              <PlaceholderPage title="Routes" icon="🛣️" description="Define and manage bus routes." />
            } />
            <Route path="/alerts" element={
              <PlaceholderPage title="Alerts" icon="🔔" description="Configure notifications and alert rules." />
            } />
            <Route path="/settings" element={
              <PlaceholderPage title="Settings" icon="⚙️" description="System configuration and Firebase setup." />
            } />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
