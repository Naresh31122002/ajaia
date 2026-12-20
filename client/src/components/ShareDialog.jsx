import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { api } from '../api.js';
import { Avatar } from './ui.jsx';

export default function ShareDialog({ doc, onClose, onSharesChange }) {
  const [users, setUsers] = useState([]);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('editor');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.users().then(setUsers).catch(() => {});
  }, []);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const sharedIds = new Set(doc.shares.map((s) => s.id));
  const candidates = users.filter((u) => u.id !== doc.owner.id && !sharedIds.has(u.id));

  async function run(fn) {
    setError('');
    setBusy(true);
    try {
      onSharesChange(await fn());
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function add(e) {
    e.preventDefault();
    if (await run(() => api.share(doc.id, email.trim(), role))) setEmail('');
  }

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal card" role="dialog" aria-modal="true" aria-labelledby="share-title">
        <div className="modal-head">
          <h2 id="share-title">Share “{doc.title}”</h2>
          <button className="btn ghost small icon-only" onClick={onClose} aria-label="Close" title="Close">
            <X size={18} aria-hidden />
          </button>
        </div>

        <form className="row" onSubmit={add}>
          <input
            list="share-candidates"
            type="email"
            placeholder="Add people by email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-label="Email to share with"
            autoFocus
          />
          <datalist id="share-candidates">
            {candidates.map((u) => (
              <option key={u.id} value={u.email}>
                {u.name}
              </option>
            ))}
          </datalist>
          <select value={role} onChange={(e) => setRole(e.target.value)} aria-label="Access level">
            <option value="editor">Can edit</option>
            <option value="viewer">Can view</option>
          </select>
          <button className="btn primary" disabled={busy || !email.trim()}>
            Share
          </button>
        </form>
        {candidates.length > 0 && (
          <p className="muted small">
            Demo users: {candidates.map((u) => u.email).join(', ')}
          </p>
        )}
        {error && <p className="error" role="alert">{error}</p>}

        <h3>People with access</h3>
        <ul className="access-list">
          <li>
            <Avatar name={doc.owner.name} />
            <span className="grow person">
              <span>{doc.owner.name}</span>
              <span className="muted small">{doc.owner.email}</span>
            </span>
            <span className="badge owner">owner</span>
          </li>
          {doc.shares.map((s) => (
            <li key={s.id}>
              <Avatar name={s.name} />
              <span className="grow person">
                <span>{s.name}</span>
                <span className="muted small">{s.email}</span>
              </span>
              <select
                value={s.role}
                disabled={busy}
                onChange={(e) => run(() => api.share(doc.id, s.email, e.target.value))}
                aria-label={`Access for ${s.name}`}
              >
                <option value="editor">Can edit</option>
                <option value="viewer">Can view</option>
              </select>
              <button
                className="btn ghost small danger"
                disabled={busy}
                onClick={() => run(() => api.unshare(doc.id, s.id))}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>

        <div className="modal-actions">
          <button className="btn" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
