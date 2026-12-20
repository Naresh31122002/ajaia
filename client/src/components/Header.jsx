import { Link } from 'react-router-dom';
import { FileText, LogOut } from 'lucide-react';
import { useAuth } from '../App.jsx';
import { Avatar } from './ui.jsx';

export default function Header({ children }) {
  const { user, logout } = useAuth();
  return (
    <header className="topbar">
      <Link to="/" className="brand" aria-label="Ajaia Docs">
        <span className="logo" aria-hidden>
          <FileText size={17} />
        </span>
        <span className="hide-narrow">Ajaia Docs</span>
      </Link>
      <div className="topbar-middle">{children}</div>
      <div className="topbar-user">
        <Avatar name={user.name} title={user.email} />
        <span className="small hide-narrow">{user.name}</span>
        <button className="btn ghost small" onClick={logout} aria-label="Sign out">
          <LogOut size={15} aria-hidden /> <span className="hide-narrow">Sign out</span>
        </button>
      </div>
    </header>
  );
}
