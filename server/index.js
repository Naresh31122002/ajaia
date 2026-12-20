import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.js';
import { createApp } from './app.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.PORT) || 3001;

if (process.env.NODE_ENV === 'production' && !process.env.SESSION_SECRET) {
  console.warn('SESSION_SECRET is not set; using an insecure default.');
}

const db = openDb();
const app = createApp({ db, staticDir: path.join(root, 'dist') });

app.listen(port, () => console.log(`Ajaia Docs listening on http://localhost:${port}`));
