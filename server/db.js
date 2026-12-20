import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const SEED_USERS = [
  { id: 'u_alice', name: 'Alice Johnson', email: 'alice@ajaia.test' },
  { id: 'u_bob', name: 'Bob Smith', email: 'bob@ajaia.test' },
  { id: 'u_carol', name: 'Carol Diaz', email: 'carol@ajaia.test' },
];

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id    TEXT PRIMARY KEY,
  name  TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS documents (
  id         TEXT PRIMARY KEY,
  title      TEXT NOT NULL,
  content    TEXT NOT NULL DEFAULT '',
  owner_id   TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_documents_owner ON documents(owner_id);

CREATE TABLE IF NOT EXISTS document_shares (
  document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  user_id     TEXT NOT NULL REFERENCES users(id),
  role        TEXT NOT NULL CHECK (role IN ('viewer', 'editor')),
  created_at  TEXT NOT NULL,
  PRIMARY KEY (document_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_shares_user ON document_shares(user_id);
`;

const WELCOME_HTML = `<h1>Welcome to Ajaia Docs</h1>
<p>This document is owned by <strong>Alice</strong> and shared with <strong>Bob</strong> as an <em>editor</em>.</p>
<h2>Try these</h2>
<ul>
<li><p>Format text with <strong>bold</strong>, <em>italic</em> and <u>underline</u></p></li>
<li><p>Use headings and lists from the toolbar</p></li>
<li><p>Share a document from the <strong>Share</strong> button</p></li>
</ul>
<ol>
<li><p>Edits save automatically.</p></li>
<li><p>Refresh the page: everything is still here.</p></li>
</ol>`;

/**
 * Opens (or creates) the SQLite database, applies the schema and seeds demo data.
 * Pass ':memory:' for tests.
 */
export function openDb(file = process.env.DB_PATH || path.resolve('data', 'app.db')) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  // Node's built-in SQLite: no native module to compile on install.
  const db = new DatabaseSync(file);
  if (file !== ':memory:') db.exec('PRAGMA journal_mode = WAL');
  db.exec('PRAGMA foreign_keys = ON');
  db.exec(SCHEMA);
  seed(db);
  return db;
}

function seed(db) {
  const insertUser = db.prepare('INSERT OR IGNORE INTO users (id, name, email) VALUES (@id, @name, @email)');
  for (const u of SEED_USERS) insertUser.run(u);

  // Seed one shared document the first time, so reviewers can see sharing immediately.
  const hasDocs = db.prepare('SELECT 1 FROM documents LIMIT 1').get();
  if (!hasDocs) {
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    db.prepare(
      'INSERT INTO documents (id, title, content, owner_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(id, 'Welcome to Ajaia Docs', WELCOME_HTML, 'u_alice', now, now);
    db.prepare('INSERT INTO document_shares (document_id, user_id, role, created_at) VALUES (?, ?, ?, ?)').run(
      id,
      'u_bob',
      'editor',
      now
    );
  }
}
