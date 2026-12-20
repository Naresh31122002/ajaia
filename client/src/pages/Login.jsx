import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { ChevronRight, FileText } from 'lucide-react';
import { useAuth } from '../App.jsx';
import { Avatar } from '../components/ui.jsx';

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
      <main className="card login-card">
        <div className="brand brand-lg">
          <span className="logo" aria-hidden>
            <FileText size={17} />
          </span>
          Ajaia Docs
        </div>
        <div>
          <h1>Sign in</h1>
          <p className="muted small">Demo sign-in. Pick an account (no password needed).</p>
        </div>

        <div className="user-pick">
          {users.map((u) => (
            <button key={u.id} className="user-btn" disabled={busy} onClick={() => signIn(u.email)}>
              <Avatar name={u.name} />
              <span>
                <strong>{u.name}</strong>
                <br />
                <span className="muted small">{u.email}</span>
              </span>
              <ChevronRight size={16} className="chev" aria-hidden />
            </button>
          ))}
        </div>
        <div className="divider">or</div>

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
        {error && <p className="error" role="alert">{error}</p>}
      </main>
    </div>
  );
}
