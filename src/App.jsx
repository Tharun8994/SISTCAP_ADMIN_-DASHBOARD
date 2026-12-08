import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import Dashboard from './pages/Dashboard';
import LiveMap from './pages/LiveMap';
import Geofences from './pages/Geofences';
import RoutesPage from './pages/Routes';
import SafetyMeasures from './pages/SafetyMeasures';
import LostAndFound from './pages/LostAndFound';
import Incidents from './pages/Incidents';
import Alerts from './pages/Alerts';
import Settings from './pages/Settings';
import './index.css';

function PlaceholderPage({ title, icon, description }) {
  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
      <Header title={title} subtitle={description} icon={icon} />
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
              <PlaceholderPage title="Bus Fleet" icon="🚌" description="Connect buses and drivers to manage your fleet." />
            } />
            <Route path="/routes" element={<RoutesPage />} />
            <Route path="/safety" element={<SafetyMeasures />} />
            <Route path="/lost-and-found" element={<LostAndFound />} />
            <Route path="/incidents" element={<Incidents />} />
            <Route path="/alerts" element={<Alerts />} />
            <Route path="/settings" element={<Settings />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
