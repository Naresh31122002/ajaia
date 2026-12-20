import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Keyboard, LogOut } from 'lucide-react';
import ShortcutsDialog from './ShortcutsDialog.jsx';
import { useAuth } from '../App.jsx';
import { Avatar } from './ui.jsx';

export default function Header({ children }) {
  const { user, logout } = useAuth();
  const [showKeys, setShowKeys] = useState(false);

  // Ctrl/Cmd+/ toggles the shortcuts popup from anywhere.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === '/') {
        e.preventDefault();
        setShowKeys((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand" aria-label="Ajaia Docs">
          <span className="logo" aria-hidden>
            <FileText size={17} />
          </span>
          <span className="hide-narrow">Ajaia Docs</span>
        </Link>
        <div className="topbar-middle">{children}</div>
        <div className="topbar-user">
          <button
            className="btn ghost small icon-only"
            onClick={() => setShowKeys(true)}
            aria-label="Keyboard shortcuts"
            title="Keyboard shortcuts (Ctrl+/)"
          >
            <Keyboard size={18} aria-hidden />
          </button>
          <Avatar name={user.name} title={user.email} />
          <span className="small hide-narrow">{user.name}</span>
          <button className="btn ghost small" onClick={logout} aria-label="Sign out">
            <LogOut size={15} aria-hidden /> <span className="hide-narrow">Sign out</span>
          </button>
        </div>
      </header>
      {showKeys && <ShortcutsDialog onClose={() => setShowKeys(false)} />}
    </>
  );
}
