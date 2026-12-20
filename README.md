# Ajaia Docs

A lightweight collaborative document editor inspired by Google Docs. Built for the Ajaia AI-Native Full Stack Developer assignment.

**Live demo:** https://ajaia-docs-6a8o.onrender.com
**Walkthrough video:** https://drive.google.com/file/d/1So2ujjHSq5kaq6_JK4wCUwhTYG_OFsWx/view?usp=sharing
**Source:** https://github.com/Naresh31122002/ajaia

## What it does

- **Documents:** create, rename, edit in the browser and reopen. Edits autosave about 1 second after you stop typing, with a visible save status; **Ctrl/Cmd+S** saves immediately. A back button returns to the document list.
- **Home:** a sidebar to switch between all, owned and shared documents (with counts), search by title, and import tips. A keyboard icon in the header (or Ctrl+/) opens a shortcuts popup.
- **Export:** any document can be exported to **PDF** (browser print dialog, app chrome hidden), **Markdown** or a standalone **HTML** file from the editor's Export menu.
- **Rich text:** bold, italic, underline, strikethrough, headings 1–3, bulleted and numbered lists, quotes, undo/redo. Keyboard shortcuts work (Ctrl/Cmd + B, I, U, Z).
- **File upload:** upload a **.txt, .md or .docx** file (max 5 MB) and it becomes a new editable document. Formatting from Markdown and Word (headings, bold, italic, lists) is kept. Other file types are rejected with a clear message.
- **Sharing:** every document has one owner. The owner can share it by email as **Can edit** or **Can view**, change access, or remove it. The home page separates **My documents** from **Shared with me**, and shows the owner and your role.
- **Permissions are enforced on the server:** viewers get a read-only editor and the API refuses their edits (403). People without access get a 404. Only owners can share or delete.
- **Persistence:** SQLite. Documents are stored as sanitized HTML, so formatting survives a refresh.

## Demo accounts

Sign-in is mocked (no passwords). Click a user on the sign-in page, or type the email.

| User | Email | Seeded data |
|---|---|---|
| Alice Johnson | `alice@ajaia.test` | Owns "Welcome to Ajaia Docs" |
| Bob Smith | `bob@ajaia.test` | Has **edit** access to Alice's welcome doc |
| Carol Diaz | `carol@ajaia.test` | Nothing yet. Use her to test sharing. |

**Suggested review flow (about 3 minutes):**

1. Sign in as Alice. Create a document, rename it, add formatting, refresh the page: everything is still there.
2. Click **Share**, add `carol@ajaia.test` as **Can view**.
3. Click **Upload file** and pick a `.md`, `.txt` or `.docx` file. It opens as a new document.
4. Sign out, then sign in as Carol. The document is under **Shared with me** with a *Viewer* badge, and the editor is read-only.
5. Sign in as Bob and edit the shared welcome doc (he is an editor).

## Run locally

Requires **Node.js 22.13+** (it uses Node's built-in `node:sqlite`, so there's no native module to compile).

```bash
npm install
npm run dev        # API on :3001 and Vite on :5173, open http://localhost:5173
```

Production mode (one server for the API and the built frontend):

```bash
npm run build
npm start          # open http://localhost:3001
```

The SQLite database is created at `data/app.db` and seeded on first start. Delete that file to reset.

| Env var | Default | Purpose |
|---|---|---|
| `PORT` | `3001` | HTTP port |
| `DB_PATH` | `data/app.db` | SQLite file location |
| `SESSION_SECRET` | dev default | Signs the session cookie. **Set it in production.** |

## Tests

```bash
npm test
```

17 tests (`npm test`): 3 unit tests for export (Markdown conversion, HTML escaping, safe file names) and 14 API tests (Vitest + Supertest, in-memory SQLite) that cover: auth and forged cookies; create, rename, edit and reopen with formatting preserved; HTML sanitization; title validation; sharing, owned vs shared lists, viewer vs editor permissions, revoking access, bad share requests; and importing `.md`, `.txt` and `.docx` plus rejecting unsupported files.

There is also a browser smoke test of the whole user flow (`e2e/smoke.py`, Playwright for Python). It also produced the screenshots in `docs/screenshots/`. How to run it is at the top of that file.

**CI:** `.github/workflows/ci.yml` runs on every push and pull request: `npm ci`, all 17 tests, the production build, then the browser smoke test against the built app on a fresh database (screenshots are uploaded as a build artifact).

## Deploy (Render, free)

1. Push this folder to a GitHub repo.
2. On [render.com](https://render.com), choose **New → Blueprint** and select the repo. `render.yaml` sets up everything: build `npm ci && npm run build`, start `npm start`, health check `/api/health`, and a generated `SESSION_SECRET`.
3. Open the `.onrender.com` URL.

**Free-tier caveat:** Render's free instances have an ephemeral disk and sleep after about 15 minutes of inactivity. Data persists across page refreshes and while the service is awake. After a sleep or redeploy, the database resets to the seeded demo data, and the first request can take about 30–50 seconds to wake the service. A paid persistent disk or a hosted Postgres would remove this limit (see ARCHITECTURE.md).

## Project structure

```
server/
  index.js      entry point: opens DB, serves API + built frontend
  app.js        Express app: auth, documents, sharing, import, errors
  db.js         SQLite schema + seed data
  content.js    HTML sanitizing and file → document conversion
client/src/
  pages/        Login, Home (doc lists, upload), EditorPage (autosave)
  components/   Header, Toolbar, ShareDialog
  api.js        fetch wrapper with error handling
test/api.test.js
e2e/smoke.py
```

## Docs

- `ARCHITECTURE.md`: what was prioritized and why, tradeoffs, and what's next
- `AI_WORKFLOW.md`: how AI tools were used and verified
- `SUBMISSION.md`: what is included and the status of each feature
