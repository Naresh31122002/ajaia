import { Link } from 'react-router-dom';
import { useAuth } from '../App.jsx';

export default function Header({ children }) {
  const { user, logout } = useAuth();
  return (
    <header className="topbar">
      <Link to="/" className="brand">
        <span className="logo" aria-hidden>▤</span> Ajaia Docs
      </Link>
      <div className="topbar-middle">{children}</div>
      <div className="topbar-user">
        <span className="avatar" title={user.email}>{user.name[0]}</span>
        <span className="small hide-narrow">{user.name}</span>
        <button className="btn ghost small" onClick={logout}>
          Sign out
        </button>
      </div>
    </header>
  );
}
