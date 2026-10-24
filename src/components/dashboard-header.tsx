import { LogOut } from "lucide-react";

export default function DashboardHeader({ displayName, onLogout }: { displayName: string; onLogout: () => void }) {
  return <header className="topbar">
    <div className="topbar-left">
      <div className="brand-lockup"><div className="brand-icon">PV</div><span>PixelVault</span></div>
      <span className="topbar-divider" />
      <span className="active-nav"><span className="nav-indicator" /> Library</span>
    </div>
    <div className="top-actions">
      <div className="user-chip"><span className="avatar">{displayName.slice(0, 1).toUpperCase()}</span><span className="user-name">{displayName}</span></div>
      <button className="button quiet" onClick={onLogout}><LogOut size={15} /><span>Sign out</span></button>
    </div>
  </header>;
}
