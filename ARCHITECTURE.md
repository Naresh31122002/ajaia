# Architecture note

## Shape

```
Browser (React + TipTap)  ──fetch /api──►  Express (Node)  ──►  SQLite (node:sqlite)
        ▲                                     │
        └──────── static build (dist/) ───────┘   one process, one deploy
```

- **Frontend:** React 19 + Vite, React Router, and **TipTap** (on ProseMirror) for the editor.
- **Backend:** Express 5 with a small REST API. `createApp({ db })` is a factory, so tests run the real app against an in-memory database.
- **Storage:** SQLite through Node's built-in `node:sqlite` (no native build step), with three tables: `users`, `documents (owner_id, title, content, timestamps)` and `document_shares (document_id, user_id, role)`.
- **Deploy:** one Node service serves both the API and the built frontend. No CORS, a single URL, and it fits a free Render instance.

## What was prioritized and why

The prompt asks for depth in a few areas rather than shallow coverage everywhere. The time went into the parts reviewers will actually touch:

1. **An editor that feels right.** TipTap gives real rich-text behavior (selections, lists, undo, shortcuts) instead of a fragile `contentEditable` hack. The toolbar shows the active state, a style dropdown handles headings, and the page has a "paper" layout. **Autosave** (debounced, with saves queued so they can't land out of order, and a "Saving… / All changes saved / Save failed" status) means there's no Save button to forget. A warning appears if you close the tab with unsaved changes.
2. **Sharing logic that's correct on the server.** Every request resolves the caller's role (`owner | editor | viewer | none`) in one place (`loadDoc`). The UI hides what you can't do, but the API is the actual guard: viewers get 403 on edit, people without access get 404 (so document ids don't leak), and only owners can share or delete. The viewer/editor split (one of the stretch options) is included because "share" without it isn't very useful, and it cost little once the role check was centralized.
3. **Upload that produces something useful.** Uploading turns `.txt`, `.md` or `.docx` into a new editable document, keeping headings, bold/italic and lists (`marked` for Markdown, `mammoth` for Word). This felt more product-relevant than attachments, which would just sit next to a doc.
4. **Safety basics.** All HTML, whether saved from the editor or imported, goes through an allowlist sanitizer that matches what the editor can render, so stored XSS isn't possible through the API. There are size limits (5 MB uploads, 1 MB documents), title validation, and consistent JSON error responses that the UI displays.

## Key decisions and tradeoffs

| Decision | Why | Cost |
|---|---|---|
| Store content as **sanitized HTML** | Simple, readable in the DB, round-trips cleanly through TipTap, and the importers output HTML anyway | Less structured than ProseMirror JSON for future features like diffing or real-time merging |
| **SQLite** | No setup for reviewers, transactional, fast | Single instance. On Render's free tier the disk is ephemeral, so data resets on sleep or redeploy (documented in the README) |
| **Mocked auth** (choose a seeded user, signed HTTP-only cookie) | The prompt allows it. It keeps the focus on documents and sharing. The cookie is signed, so it can't be forged by editing it (tested) | Anyone can sign in as any demo user. Not real identity. |
| Share only with **existing users** by email | Clear, testable behavior with seeded accounts | No invite-by-email for people without an account |
| **Last write wins** for concurrent edits | Real-time co-editing (CRDT/OT) is a project of its own and out of scope for 4–6 hours | Two editors typing at the same moment can overwrite each other |
| Upload **creates a new doc** (instead of attachments or import-into-existing) | Most useful for the least UI | No attachments |

## Intentionally deprioritized

- Real-time collaboration and presence (largest scope, and the riskiest to build in a timebox)
- Comments, suggestion mode, version history (export to PDF/Markdown/HTML was added at the end as a small stretch item, done client-side so it needed no API changes)
- Real authentication (passwords, OAuth), invites to people without accounts
- Images, tables, links UI, fonts and colors in the editor
- Pagination and search on the document list

## What to build next with 2–4 more hours

1. **Durable hosted storage:** a `DATABASE_URL` option for free Postgres (Neon or Supabase), so the live demo keeps data across restarts.
2. **Edit-conflict protection:** send `updatedAt` with each save and return 409 if someone else saved in between, then show a "this doc changed, reload?" prompt. This is a small step toward real collaboration.
3. **Version history:** save snapshots on each save (throttled) and add a restore option.
4. **Server-side PDF generation** (today PDF goes through the browser's print dialog), and frontend component tests for the toolbar and autosave states.
