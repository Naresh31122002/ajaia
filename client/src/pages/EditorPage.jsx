import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Placeholder } from '@tiptap/extensions';
import { AlertCircle, ArrowLeft, Check, CloudOff, Eye, Loader2, Share2 } from 'lucide-react';
import { api } from '../api.js';
import Header from '../components/Header.jsx';
import Toolbar from '../components/Toolbar.jsx';
import ShareDialog from '../components/ShareDialog.jsx';
import ExportMenu from '../components/ExportMenu.jsx';

const AUTOSAVE_MS = 800;
const RETRY_MS = 4000;

const STATUS_ICON = {
  saved: <Check size={14} aria-hidden />,
  saving: <Loader2 size={14} className="spin" aria-hidden />,
  error: <CloudOff size={14} aria-hidden />,
  readonly: <Eye size={14} aria-hidden />,
};

const STATUS_TEXT = {
  saved: 'All changes saved',
  unsaved: 'Unsaved changes…',
  saving: 'Saving…',
  error: 'Save failed. Retrying…',
  readonly: 'View only',
};

export default function EditorPage() {
  const { id } = useParams();
  const [doc, setDoc] = useState(null);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    setDoc(null);
    setLoadError('');
    api.getDocument(id).then(setDoc).catch((e) => setLoadError(e.message));
  }, [id]);

  if (loadError) {
    return (
      <>
        <Header />
        <main className="page">
          <p className="alert" role="alert">
            <AlertCircle size={16} aria-hidden /> {loadError}
          </p>
          <p>
            <Link to="/" className="btn">
              <ArrowLeft size={16} aria-hidden /> Back to documents
            </Link>
          </p>
        </main>
      </>
    );
  }
  if (!doc) {
    return (
      <>
        <Header />
        <main className="page muted">Loading document…</main>
      </>
    );
  }
  return <DocEditor key={doc.id} initial={doc} />;
}

function DocEditor({ initial }) {
  const [doc, setDoc] = useState(initial);
  const [title, setTitle] = useState(initial.title);
  const [status, setStatus] = useState(initial.role === 'viewer' ? 'readonly' : 'saved');
  const [error, setError] = useState('');
  const [sharing, setSharing] = useState(false);
  const canEdit = doc.role !== 'viewer';

  // Autosave: the latest unsaved HTML waits in `pending`; saves run one at a time, in order.
  const pending = useRef(null);
  const timer = useRef(null);
  const queue = useRef(Promise.resolve());

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    queue.current = queue.current.then(async () => {
      if (pending.current === null) return;
      const content = pending.current;
      pending.current = null;
      setStatus('saving');
      try {
        const saved = await api.updateDocument(initial.id, { content });
        setDoc((d) => ({ ...d, updatedAt: saved.updatedAt }));
        setError('');
        setStatus(pending.current === null ? 'saved' : 'unsaved');
      } catch (e) {
        if (pending.current === null) pending.current = content; // keep it for the retry
        setError(e.message);
        setStatus('error');
        // 4xx errors (e.g. access revoked) won't fix themselves; only retry network/server errors.
        if (e.status === 0 || e.status >= 500) timer.current = setTimeout(flush, RETRY_MS);
      }
    });
    return queue.current;
  }, [initial.id]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ link: { openOnClick: false } }),
      Placeholder.configure({ placeholder: 'Start typing…' }),
    ],
    content: initial.content,
    editable: canEdit,
    editorProps: { attributes: { class: 'doc-body', 'aria-label': 'Document content' } },
    onUpdate: ({ editor: e }) => {
      pending.current = e.getHTML();
      setStatus('unsaved');
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, AUTOSAVE_MS);
    },
  });

  // Save on leave; warn before closing the tab with unsaved work.
  useEffect(() => {
    const beforeUnload = (e) => {
      if (pending.current !== null) {
        flush();
        e.preventDefault();
      }
    };
    window.addEventListener('beforeunload', beforeUnload);
    return () => {
      window.removeEventListener('beforeunload', beforeUnload);
      flush();
    };
  }, [flush]);

  // Ctrl/Cmd+S saves right away (and finishes a title edit) instead of opening the browser's "Save page".
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (document.activeElement?.classList.contains('title-input')) document.activeElement.blur();
        if (canEdit) flush();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [flush, canEdit]);

  async function commitTitle() {
    const t = title.trim();
    if (t === doc.title) return setTitle(t);
    if (!t) {
      setTitle(doc.title);
      setError('Title cannot be empty');
      return;
    }
    try {
      const saved = await api.updateDocument(doc.id, { title: t });
      setDoc((d) => ({ ...d, title: saved.title, updatedAt: saved.updatedAt }));
      setTitle(saved.title);
      setError('');
    } catch (e) {
      setTitle(doc.title);
      setError(e.message);
    }
  }

  return (
    <>
      <Header>
        <Link to="/" className="btn ghost small icon-only" aria-label="Back to documents" title="Back to documents">
          <ArrowLeft size={18} aria-hidden />
        </Link>
        <input
          className="title-input"
          value={title}
          maxLength={200}
          disabled={!canEdit}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={commitTitle}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          aria-label="Document title"
        />
        <span className={`save-status ${status}`} aria-live="polite">
          {STATUS_ICON[status]}
          <span className="hide-narrow">{STATUS_TEXT[status]}</span>
        </span>
        <ExportMenu title={doc.title} getHtml={() => editor?.getHTML() ?? initial.content} />
        {doc.role === 'owner' ? (
          <button className="btn primary small" onClick={() => setSharing(true)}>
            <Share2 size={15} aria-hidden />
            Share{doc.shares?.length ? ` · ${doc.shares.length}` : ''}
          </button>
        ) : (
          <span className={`badge ${doc.role}`}>
            Shared by {doc.owner.name} · {doc.role}
          </span>
        )}
      </Header>

      {canEdit && editor && <Toolbar editor={editor} />}
      {!canEdit && (
        <div className="banner">
          <Eye size={16} aria-hidden /> You have view-only access. Ask {doc.owner.name} for edit access.
        </div>
      )}
      {error && status !== 'error' && <div className="banner error-banner">{error}</div>}
      {status === 'error' && <div className="banner error-banner">Couldn't save: {error}</div>}

      <main className="paper-wrap">
        <div className="paper">
          <EditorContent editor={editor} />
        </div>
      </main>

      {sharing && (
        <ShareDialog
          doc={doc}
          onClose={() => setSharing(false)}
          onSharesChange={(shares) => setDoc((d) => ({ ...d, shares }))}
        />
      )}
    </>
  );
}
