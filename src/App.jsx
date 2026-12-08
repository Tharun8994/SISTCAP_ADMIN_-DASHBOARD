import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Dashboard from './pages/Dashboard';
import LiveMap from './pages/LiveMap';
import Geofences from './pages/Geofences';
import CampusBlocks from './pages/CampusBlocks';
import BusFleet from './pages/BusFleet';
import DriverQr from './pages/DriverQr';
import RoutesPage from './pages/Routes';
import SafetyMeasures from './pages/SafetyMeasures';
import LostAndFound from './pages/LostAndFound';
import Incidents from './pages/Incidents';
import BusRequests from './pages/BusRequests';
import Alerts from './pages/Alerts';
import Settings from './pages/Settings';
import './index.css';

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
            <Route path="/campus-blocks" element={<CampusBlocks />} />
            <Route path="/buses" element={<BusFleet />} />
            <Route path="/driver-qr" element={<DriverQr />} />
            <Route path="/routes" element={<RoutesPage />} />
            <Route path="/safety" element={<SafetyMeasures />} />
            <Route path="/lost-and-found" element={<LostAndFound />} />
            <Route path="/incidents" element={<Incidents />} />
            <Route path="/bus-requests" element={<BusRequests />} />
            <Route path="/alerts" element={<Alerts />} />
            <Route path="/settings" element={<Settings />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
