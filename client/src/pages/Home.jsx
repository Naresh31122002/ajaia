import { Fragment, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Files, FileText, FolderOpen, Info, Keyboard, Plus, Search, Trash2, Upload, Users } from 'lucide-react';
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
  const [view, setView] = useState('all');
  const [query, setQuery] = useState('');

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

  const q = query.trim().toLowerCase();
  const match = (list) => (q ? list.filter((d) => d.title.toLowerCase().includes(q)) : list);
  const owned = docs ? match(docs.owned) : [];
  const shared = docs ? match(docs.shared) : [];
  const VIEWS = [
    { id: 'all', label: 'All documents', icon: Files, count: docs ? docs.owned.length + docs.shared.length : 0 },
    { id: 'owned', label: 'Owned by me', icon: FileText, count: docs?.owned.length ?? 0 },
    { id: 'shared', label: 'Shared with me', icon: Users, count: docs?.shared.length ?? 0 },
  ];

  return (
    <>
      <Header />
      <div className="home-layout">
        <aside className="sidebar" aria-label="Document views">
          <button className="btn primary sidebar-new" onClick={createDoc} disabled={busy}>
            <Plus size={16} aria-hidden /> New document
          </button>
          <nav className="side-nav">
            {VIEWS.map(({ id, label, icon: Icon, count }) => (
              <button
                key={id}
                className={`side-link${view === id ? ' active' : ''}`}
                aria-current={view === id ? 'page' : undefined}
                onClick={() => setView(id)}
              >
                <Icon size={17} aria-hidden />
                <span className="grow">{label}</span>
                <span className="side-count">{count}</span>
              </button>
            ))}
          </nav>
          <div className="side-card">
            <h3>
              <Keyboard size={15} aria-hidden /> Shortcuts
            </h3>
            <dl>
              {[
                ['Bold', 'Ctrl+B'],
                ['Italic', 'Ctrl+I'],
                ['Underline', 'Ctrl+U'],
                ['Save now', 'Ctrl+S'],
                ['Undo', 'Ctrl+Z'],
              ].map(([what, keys]) => (
                <Fragment key={what}>
                  <dt>{what}</dt>
                  <dd>
                    <kbd>{keys}</kbd>
                  </dd>
                </Fragment>
              ))}
            </dl>
          </div>
          <div className="side-card">
            <h3>
              <Info size={15} aria-hidden /> Import
            </h3>
            <p>
              Upload a <strong>.txt</strong>, <strong>.md</strong> or <strong>.docx</strong> file (max 5 MB) to turn it into
              an editable document.
            </p>
          </div>
        </aside>

        <main className="home-main">
          <div className="page-head">
            <div>
              <h1>{VIEWS.find((v) => v.id === view).label}</h1>
              <p className="muted">Create, import and share documents with your team.</p>
            </div>
            <div className="actions">
              <label className="search">
                <Search size={16} aria-hidden />
                <input
                  type="search"
                  placeholder="Search by title"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  aria-label="Search documents"
                />
              </label>
              <button className="btn" onClick={() => fileInput.current.click()} disabled={busy}>
                <Upload size={16} aria-hidden /> Upload file
              </button>
              <input ref={fileInput} type="file" accept={ACCEPT} hidden onChange={onFile} />
            </div>
          </div>

          {error && (
            <p className="alert" role="alert">
              <AlertCircle size={16} aria-hidden /> {error}
            </p>
          )}
          {!docs && !error && <p className="muted">Loading documents…</p>}

          {docs && view !== 'shared' && (
            <DocSection
              title="My documents"
              empty={q ? `No documents match "${query.trim()}".` : "You don't own any documents yet. Create one or upload a file."}
              docs={owned}
              onDelete={remove}
            />
          )}
          {docs && view !== 'owned' && (
            <DocSection
              title="Shared with me"
              empty={q ? `No shared documents match "${query.trim()}".` : 'Nothing has been shared with you yet.'}
              docs={shared}
              shared
            />
          )}
        </main>
      </div>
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
