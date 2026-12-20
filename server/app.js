import express from 'express';
import cookieParser from 'cookie-parser';
import multer from 'multer';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { sanitizeContent, fileToDocument, ImportError, MAX_UPLOAD_BYTES } from './content.js';

const MAX_TITLE = 200;
const MAX_CONTENT_BYTES = 1024 * 1024; // 1 MB of HTML per document
const ROLES = ['viewer', 'editor'];

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** Wraps async handlers so thrown errors reach the error middleware. */
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function validateTitle(title) {
  if (typeof title !== 'string') throw new HttpError(400, 'Title must be a string');
  const t = title.trim();
  if (!t) throw new HttpError(400, 'Title cannot be empty');
  if (t.length > MAX_TITLE) throw new HttpError(400, `Title must be at most ${MAX_TITLE} characters`);
  return t;
}

export function createApp({ db, sessionSecret = process.env.SESSION_SECRET || 'dev-only-secret', staticDir } = {}) {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser(sessionSecret));

  const q = {
    userById: db.prepare('SELECT id, name, email FROM users WHERE id = ?'),
    userByEmail: db.prepare('SELECT id, name, email FROM users WHERE lower(email) = lower(?)'),
    allUsers: db.prepare('SELECT id, name, email FROM users ORDER BY name'),
    doc: db.prepare('SELECT * FROM documents WHERE id = ?'),
    share: db.prepare('SELECT role FROM document_shares WHERE document_id = ? AND user_id = ?'),
    owned: db.prepare(
      'SELECT id, title, updated_at, owner_id FROM documents WHERE owner_id = ? ORDER BY updated_at DESC'
    ),
    sharedWithMe: db.prepare(`
      SELECT d.id, d.title, d.updated_at, d.owner_id, s.role, u.name AS owner_name
      FROM document_shares s
      JOIN documents d ON d.id = s.document_id
      JOIN users u ON u.id = d.owner_id
      WHERE s.user_id = ?
      ORDER BY d.updated_at DESC`),
    sharesForDoc: db.prepare(`
      SELECT u.id, u.name, u.email, s.role
      FROM document_shares s JOIN users u ON u.id = s.user_id
      WHERE s.document_id = ? ORDER BY u.name`),
    insertDoc: db.prepare(
      'INSERT INTO documents (id, title, content, owner_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    ),
    upsertShare: db.prepare(`
      INSERT INTO document_shares (document_id, user_id, role, created_at) VALUES (?, ?, ?, ?)
      ON CONFLICT(document_id, user_id) DO UPDATE SET role = excluded.role`),
    deleteShare: db.prepare('DELETE FROM document_shares WHERE document_id = ? AND user_id = ?'),
    deleteDoc: db.prepare('DELETE FROM documents WHERE id = ?'),
  };

  function createDocument(ownerId, title, content) {
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    q.insertDoc.run(id, title, content, ownerId, now, now);
    return id;
  }

  /** The caller's role on a document: 'owner' | 'editor' | 'viewer' | null. */
  function roleFor(doc, userId) {
    if (doc.owner_id === userId) return 'owner';
    return q.share.get(doc.id, userId)?.role ?? null;
  }

  /** Loads a document the user can access, or throws. No access looks like "not found" so ids don't leak. */
  function loadDoc(id, userId, need = 'viewer') {
    const doc = q.doc.get(id);
    const role = doc && roleFor(doc, userId);
    if (!doc || !role) throw new HttpError(404, 'Document not found');
    if (need === 'editor' && role === 'viewer') throw new HttpError(403, 'You have view-only access to this document');
    if (need === 'owner' && role !== 'owner') throw new HttpError(403, 'Only the owner can do this');
    return { doc, role };
  }

  function serializeDoc(doc, role) {
    const owner = q.userById.get(doc.owner_id);
    return {
      id: doc.id,
      title: doc.title,
      content: doc.content,
      owner,
      role,
      createdAt: doc.created_at,
      updatedAt: doc.updated_at,
      shares: role === 'owner' ? q.sharesForDoc.all(doc.id) : undefined,
    };
  }

  // ---------- Auth (mocked: pick a seeded user, stored in a signed cookie) ----------
  const api = express.Router();

  api.get('/health', (_req, res) => res.json({ ok: true }));

  api.get('/users', (_req, res) => res.json(q.allUsers.all()));

  api.post('/auth/login', (req, res) => {
    const { email } = req.body ?? {};
    if (typeof email !== 'string' || !email.trim()) throw new HttpError(400, 'Email is required');
    const user = q.userByEmail.get(email.trim());
    if (!user) throw new HttpError(401, 'No account with that email. Use one of the demo accounts.');
    res.cookie('uid', user.id, {
      signed: true,
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 3600 * 1000,
    });
    res.json(user);
  });

  api.post('/auth/logout', (_req, res) => {
    res.clearCookie('uid');
    res.json({ ok: true });
  });

  // Everything below requires a logged-in user.
  api.use((req, _res, next) => {
    const uid = req.signedCookies?.uid;
    const user = uid && q.userById.get(uid);
    if (!user) return next(new HttpError(401, 'Please sign in'));
    req.user = user;
    next();
  });

  api.get('/auth/me', (req, res) => res.json(req.user));

  // ---------- Documents ----------
  api.get('/documents', (req, res) => {
    res.json({
      owned: q.owned.all(req.user.id).map((d) => ({ ...d, role: 'owner' })),
      shared: q.sharedWithMe.all(req.user.id),
    });
  });

  api.post('/documents', (req, res) => {
    const title = req.body?.title === undefined ? 'Untitled document' : validateTitle(req.body.title);
    const id = createDocument(req.user.id, title, '<p></p>');
    res.status(201).json(serializeDoc(q.doc.get(id), 'owner'));
  });

  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 } });

  api.post(
    '/documents/import',
    (req, res, next) =>
      upload.single('file')(req, res, (err) => {
        if (err?.code === 'LIMIT_FILE_SIZE') return next(new HttpError(413, 'File is too large (max 5 MB)'));
        if (err) return next(new HttpError(400, err.message));
        next();
      }),
    wrap(async (req, res) => {
      if (!req.file) throw new HttpError(400, 'Choose a file to upload');
      // multer gives latin1 names; decode so non-ASCII titles survive.
      const name = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
      try {
        const { title, html } = await fileToDocument(name, req.file.buffer);
        const id = createDocument(req.user.id, title, html);
        res.status(201).json(serializeDoc(q.doc.get(id), 'owner'));
      } catch (e) {
        if (e instanceof ImportError) throw new HttpError(415, e.message);
        throw e;
      }
    })
  );

  api.get('/documents/:id', (req, res) => {
    const { doc, role } = loadDoc(req.params.id, req.user.id);
    res.json(serializeDoc(doc, role));
  });

  api.patch('/documents/:id', (req, res) => {
    const { doc, role } = loadDoc(req.params.id, req.user.id, 'editor');
    const { title, content } = req.body ?? {};
    if (title === undefined && content === undefined) throw new HttpError(400, 'Nothing to update');

    const next = { title: doc.title, content: doc.content };
    if (title !== undefined) next.title = validateTitle(title);
    if (content !== undefined) {
      if (typeof content !== 'string') throw new HttpError(400, 'Content must be a string');
      if (Buffer.byteLength(content) > MAX_CONTENT_BYTES) throw new HttpError(413, 'Document is too large (max 1 MB)');
      next.content = sanitizeContent(content);
    }
    const now = new Date().toISOString();
    db.prepare('UPDATE documents SET title = ?, content = ?, updated_at = ? WHERE id = ?').run(
      next.title,
      next.content,
      now,
      doc.id
    );
    res.json(serializeDoc(q.doc.get(doc.id), role));
  });

  api.delete('/documents/:id', (req, res) => {
    const { doc } = loadDoc(req.params.id, req.user.id, 'owner');
    q.deleteDoc.run(doc.id);
    res.status(204).end();
  });

  // ---------- Sharing (owner only) ----------
  api.post('/documents/:id/shares', (req, res) => {
    const { doc } = loadDoc(req.params.id, req.user.id, 'owner');
    const { email, role = 'editor' } = req.body ?? {};
    if (typeof email !== 'string' || !email.trim()) throw new HttpError(400, 'Email is required');
    if (!ROLES.includes(role)) throw new HttpError(400, `Role must be one of: ${ROLES.join(', ')}`);
    const target = q.userByEmail.get(email.trim());
    if (!target) throw new HttpError(404, `No user with email ${email.trim()}`);
    if (target.id === doc.owner_id) throw new HttpError(400, 'You already own this document');
    q.upsertShare.run(doc.id, target.id, role, new Date().toISOString());
    res.status(201).json(q.sharesForDoc.all(doc.id));
  });

  api.delete('/documents/:id/shares/:userId', (req, res) => {
    const { doc } = loadDoc(req.params.id, req.user.id, 'owner');
    q.deleteShare.run(doc.id, req.params.userId);
    res.json(q.sharesForDoc.all(doc.id));
  });

  api.use((_req, _res, next) => next(new HttpError(404, 'Not found')));

  app.use('/api', api);

  // ---------- Static frontend (production build) ----------
  if (staticDir && fs.existsSync(staticDir)) {
    app.use(express.static(staticDir));
    app.get('/{*splat}', (_req, res) => res.sendFile(path.join(staticDir, 'index.html')));
  }

  // ---------- Errors ----------
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request is too large' });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body' });
    const status = err.status && err.status < 600 ? err.status : 500;
    if (status === 500) console.error(err);
    res.status(status).json({ error: status === 500 ? 'Something went wrong' : err.message });
  });

  return app;
}
