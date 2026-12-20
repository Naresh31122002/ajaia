import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import Header from '../components/Header.jsx';

const ACCEPT = '.txt,.md,.markdown,.docx';

function formatDate(iso) {
  return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export default function Home() {
  const navigate = useNavigate();
  const fileInput = useRef(null);
  const [docs, setDocs] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      setDocs(await api.listDocuments());
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    load();
  }, []);

  async function createDoc() {
    setBusy(true);
    setError('');
    try {
      const doc = await api.createDocument();
      navigate(`/doc/${doc.id}`);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  async function onFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const doc = await api.importFile(file);
      navigate(`/doc/${doc.id}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  async function remove(doc) {
    if (!window.confirm(`Delete "${doc.title}"? This cannot be undone.`)) return;
    try {
      await api.deleteDocument(doc.id);
      load();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <>
      <Header />
      <main className="page">
        <section className="actions">
          <button className="btn primary" onClick={createDoc} disabled={busy}>
            + New document
          </button>
          <button className="btn" onClick={() => fileInput.current.click()} disabled={busy}>
            ⬆ Upload file
          </button>
          <input ref={fileInput} type="file" accept={ACCEPT} hidden onChange={onFile} />
          <span className="muted small">
            Upload creates a new editable document. Supported: <strong>.txt, .md, .docx</strong> (max 5 MB).
          </span>
        </section>

        {error && <p className="error" role="alert">{error}</p>}
        {!docs && !error && <p className="muted">Loading documents…</p>}

        {docs && (
          <>
            <DocSection
              title="My documents"
              empty="You don't own any documents yet. Create one or upload a file."
              docs={docs.owned}
              onDelete={remove}
            />
            <DocSection
              title="Shared with me"
              empty="Nothing has been shared with you yet."
              docs={docs.shared}
              shared
            />
          </>
        )}
      </main>
    </>
  );
}

function DocSection({ title, docs, empty, shared, onDelete }) {
  return (
    <section className="doc-section">
      <h2>
        {title} <span className="count">{docs.length}</span>
      </h2>
      {docs.length === 0 ? (
        <p className="muted">{empty}</p>
      ) : (
        <ul className="doc-list">
          {docs.map((d) => (
            <li key={d.id} className="doc-item">
              <Link to={`/doc/${d.id}`} className="doc-link">
                <span className="doc-icon" aria-hidden>
                  ▤
                </span>
                <span className="doc-title">{d.title}</span>
              </Link>
              {shared ? (
                <span className="small muted">
                  Owner: {d.owner_name} · <span className={`badge ${d.role}`}>{d.role}</span>
                </span>
              ) : (
                <span className="badge owner">owner</span>
              )}
              <span className="small muted hide-narrow">Edited {formatDate(d.updated_at)}</span>
              {onDelete && (
                <button className="btn ghost small danger" onClick={() => onDelete(d)} aria-label={`Delete ${d.title}`}>
                  Delete
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
