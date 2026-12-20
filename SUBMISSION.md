# Submission: Ajaia Docs

**Candidate:** Naresh R
**Live product:** https://ajaia-docs-6a8o.onrender.com (Render free tier. The first load after idle can take about 30–50 s.)
**Walkthrough video:** https://drive.google.com/file/d/1So2ujjHSq5kaq6_JK4wCUwhTYG_OFsWx/view?usp=sharing (also in `VIDEO_URL.txt`)
**Source:** in this folder (`ajaia-docs/`) and on GitHub: https://github.com/Naresh31122002/ajaia (CI runs on every push)

## Test accounts (no password, click to sign in)

- `alice@ajaia.test`: owns the seeded "Welcome to Ajaia Docs"
- `bob@ajaia.test`: has edit access to Alice's welcome doc
- `carol@ajaia.test`: empty, use her to test sharing

## What's included

| Item | Location |
|---|---|
| Source code | `server/`, `client/`, `test/`, `e2e/`, `package.json`, `vite.config.js` |
| Setup and run instructions | `README.md` |
| Architecture note | `ARCHITECTURE.md` |
| AI workflow note | `AI_WORKFLOW.md` |
| This file | `SUBMISSION.md` |
| Walkthrough video URL | `VIDEO_URL.txt` |
| Walkthrough video file | `walk-through.mp4`, next to this project folder in the Google Drive folder |
| Screenshots | `docs/screenshots/` (login, document lists, editor, share dialog, Markdown import, shared-with-me, view-only) |
| Deployment config | `render.yaml` |
| CI | `.github/workflows/ci.yml` (tests, build and browser test on every push) |
| Automated tests | `test/api.test.js` (14 API tests) and `test/export.test.js` (3 export tests), run with `npm test`; `e2e/smoke.py` (browser flow) |

## Status

**Working end to end**

- Create, rename, edit, autosave and reopen documents. Bold, italic, underline, strikethrough, headings 1–3, bulleted and numbered lists, quotes, undo/redo. Ctrl/Cmd+S saves immediately; back button to the document list.
- Upload `.txt` / `.md` / `.docx` (max 5 MB) to create a new editable document with formatting kept. Unsupported types show a clear error.
- Sharing by email with **Can edit / Can view**, changing or removing access, and separate **My documents** and **Shared with me** lists with owner and role badges.
- Permissions enforced by the API: viewers can't edit (403), people without access get 404, only owners can share or delete.
- Persistence in SQLite. Formatting survives a refresh.
- Validation and error handling: titles, document size, upload type and size, share targets, network or save failures (with retry).
- Stretch: role-based sharing (viewer vs editor) and **export to PDF, Markdown and HTML**.

**Incomplete or limited**

- On Render's free tier the database resets to the seed data after the service sleeps or redeploys (ephemeral disk). Locally, data persists.
- Concurrent edits are last-write-wins. There's no real-time collaboration.
- Auth is mocked (pick a demo user). You can only share with existing users.

**Next 2–4 hours:** a Postgres `DATABASE_URL` option for durable hosted data, a 409 conflict check on save, and version history. Details are in `ARCHITECTURE.md`.
