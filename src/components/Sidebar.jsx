import { NavLink } from 'react-router-dom';
import { signOut } from 'firebase/auth';
import { auth } from '../firebase';

export default function Sidebar({ userEmail }) {
  const initial = userEmail ? userEmail[0].toUpperCase() : 'A';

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

        <NavLink to="/buses" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
          <span className="nav-icon">🚌</span>
          Bus Fleet
        </NavLink>

        <NavLink to="/routes" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
          <span className="nav-icon">📄</span>
          Route PDFs
        </NavLink>

        <NavLink to="/safety" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
          <span className="nav-icon">🛡️</span>
          Safety Measures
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
      <div className="sidebar-footer" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="admin-badge">
          <div className="admin-avatar">{initial}</div>
          <div className="admin-info" style={{ minWidth: 0 }}>
            <div className="admin-name" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {userEmail || 'Admin'}
            </div>
            <div className="admin-role">Authorized Admin</div>
          </div>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => signOut(auth)}
          style={{ width: '100%' }}
        >
          Sign Out
        </button>
      </div>
    </aside>
  );
}
