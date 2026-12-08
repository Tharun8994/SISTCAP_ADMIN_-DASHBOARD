const PAGE_ICONS = {
  Dashboard: '📊',
  'Live Map': '🗺️',
  Geofences: '📍',
  'Campus Blocks': '🏛️',
  'Bus Fleet': '🚌',
  'Driver QR (BYOD)': '📲',
  'Bus Routes': '🛣️',
  'Safety Measures & Instructions': '🛡️',
  'Digital Lost & Found': '📦',
  'Incidents & Feedback': '🚨',
  'Bus Requests': '🙋',
  'User Notifications': '🔔',
  Settings: '⚙️',
};

export default function Header({ title, subtitle, icon, children }) {
  const displayIcon = icon || PAGE_ICONS[title] || '🚌';

  return (
    <header className="header">
      <div className="header-left">
        <div className="header-icon" aria-hidden="true">
          {displayIcon}
        </div>
        <div style={{ minWidth: 0 }}>
          <h1 className="page-title">{title}</h1>
          {subtitle && <p className="page-subtitle">{subtitle}</p>}
        </div>
      </div>
      <div className="header-right">
        <span className="header-sync-pill">
          <span className="status-dot green" />
          Live Sync
        </span>
        {children}
      </div>
    </header>
  );
}
