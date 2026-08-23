export default function Header({ title, subtitle, children }) {
  return (
    <header className="header">
      <div className="header-left">
        <div>
          <h1 className="page-title">{title}</h1>
          {subtitle && <p className="page-subtitle">{subtitle}</p>}
        </div>
      </div>
      <div className="header-right">
        {children}
      </div>
    </header>
  );
}
