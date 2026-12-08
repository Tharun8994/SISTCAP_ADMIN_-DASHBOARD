import { NavLink } from 'react-router-dom';

export default function Sidebar() {
  return (
    <aside className="sidebar">
      {/* Logo */}
      <div className="sidebar-header">
        <div className="sidebar-logo">S</div>
        <div>
          <div className="sidebar-title">SISTCAP</div>
          <div className="sidebar-subtitle">Admin Console</div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="sidebar-nav">
        <div className="nav-section-title">Overview</div>

        <NavLink to="/" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} end>
          <span className="nav-icon">📊</span>
          Dashboard
        </NavLink>

        <NavLink to="/live-map" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
          <span className="nav-icon">🗺️</span>
          Live Map
        </NavLink>

        <div className="nav-section-title">Management</div>

        <NavLink to="/geofences" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
          <span className="nav-icon">📍</span>
          Geofences
        </NavLink>

        <NavLink to="/campus-blocks" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
          <span className="nav-icon">🏛️</span>
          Campus Blocks
        </NavLink>

        <NavLink to="/buses" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
          <span className="nav-icon">🚌</span>
          Bus Fleet
        </NavLink>

        <NavLink to="/driver-qr" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
          <span className="nav-icon">📲</span>
          Driver QR (BYOD)
        </NavLink>

        <NavLink to="/routes" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
          <span className="nav-icon">🛣️</span>
          Routes
        </NavLink>

        <NavLink to="/safety" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
          <span className="nav-icon">🛡️</span>
          Safety Measures
        </NavLink>

        <NavLink to="/lost-and-found" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
          <span className="nav-icon">📦</span>
          Lost &amp; Found
        </NavLink>

        <NavLink to="/incidents" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
          <span className="nav-icon">🚨</span>
          Incidents &amp; Replies
        </NavLink>

        <NavLink to="/bus-requests" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
          <span className="nav-icon">🙋</span>
          Bus Requests
        </NavLink>

        <div className="nav-section-title">System</div>

        <NavLink to="/alerts" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
          <span className="nav-icon">🔔</span>
          Alerts
        </NavLink>

        <NavLink to="/settings" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
          <span className="nav-icon">⚙️</span>
          Settings
        </NavLink>
      </nav>

      {/* Admin Info */}
      <div className="sidebar-footer">
        <div className="admin-badge">
          <div className="admin-avatar">A</div>
          <div className="admin-info">
            <div className="admin-name">Admin</div>
            <div className="admin-role">Super Administrator</div>
          </div>
        </div>
      </div>
    </aside>
  );
}
