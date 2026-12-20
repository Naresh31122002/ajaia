import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, FileText, FolderOpen, Info, Plus, Trash2, Upload, Users } from 'lucide-react';
import { api } from '../api.js';
import Header from '../components/Header.jsx';
import { fullDate, timeAgo } from '../components/ui.jsx';

const ACCEPT = '.txt,.md,.markdown,.docx';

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
        <div className="page-head">
          <div>
            <h1>Documents</h1>
            <p className="muted">Create, import and share documents with your team.</p>
          </div>
          <div className="actions">
            <button className="btn" onClick={() => fileInput.current.click()} disabled={busy}>
              <Upload size={16} aria-hidden /> Upload file
            </button>
            <button className="btn primary" onClick={createDoc} disabled={busy}>
              <Plus size={16} aria-hidden /> New document
            </button>
            <input ref={fileInput} type="file" accept={ACCEPT} hidden onChange={onFile} />
          </div>
        </div>
        <p className="hint muted small">
          <Info size={14} aria-hidden />
          <span>
            Upload turns a <strong>.txt</strong>, <strong>.md</strong> or <strong>.docx</strong> file (max 5 MB) into
            a new editable document.
          </span>
        </p>

        {error && (
          <p className="alert" role="alert">
            <AlertCircle size={16} aria-hidden /> {error}
          </p>
        )}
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
        <div className="empty">
          {shared ? <Users size={22} aria-hidden /> : <FolderOpen size={22} aria-hidden />}
          <p>{empty}</p>
        </div>
      ) : (
        <ul className="doc-list">
          {docs.map((d) => (
            <li key={d.id} className="doc-item">
              <Link to={`/doc/${d.id}`} className="doc-link">
                <span className="doc-icon" aria-hidden>
                  <FileText size={18} />
                </span>
                <span className="doc-meta">
                  <span className="doc-title">{d.title}</span>
                  <span className="doc-sub" title={fullDate(d.updated_at)}>
                    {shared ? `Owned by ${d.owner_name} · ` : ''}Edited {timeAgo(d.updated_at)}
                  </span>
                </span>
              </Link>
              <span className={`badge ${shared ? d.role : 'owner'}`}>{shared ? d.role : 'owner'}</span>
              {onDelete && (
                <button
                  className="btn ghost small danger icon-only"
                  onClick={() => onDelete(d)}
                  aria-label={`Delete ${d.title}`}
                  title="Delete"
                >
                  <Trash2 size={16} aria-hidden />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
