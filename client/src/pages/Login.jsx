import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../App.jsx';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [users, setUsers] = useState([]);
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.users().then(setUsers).catch(() => {});
  }, []);

  async function signIn(address) {
    setError('');
    setBusy(true);
    try {
      await login(address);
      navigate(location.state?.from || '/', { replace: true });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-wrap">
      <div className="card login-card">
        <div className="brand brand-lg">
          <span className="logo" aria-hidden>▤</span> Ajaia Docs
        </div>
        <p className="muted">Demo sign-in. Pick an account (no password needed).</p>

        <div className="user-pick">
          {users.map((u) => (
            <button key={u.id} className="user-btn" disabled={busy} onClick={() => signIn(u.email)}>
              <span className="avatar">{u.name[0]}</span>
              <span>
                <strong>{u.name}</strong>
                <br />
                <span className="muted small">{u.email}</span>
              </span>
            </button>
          ))}
        </div>

        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            signIn(email);
          }}
        >
          <input
            type="email"
            placeholder="or type an email, e.g. bob@ajaia.test"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-label="Email"
          />
          <button className="btn primary" disabled={busy || !email.trim()}>
            Sign in
          </button>
        </form>
        {error && <p className="error">{error}</p>}
      </div>
    </div>
  );
}
