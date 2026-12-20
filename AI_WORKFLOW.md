# AI workflow note

## Tools used

- **Claude (Anthropic), in the Claude app, working as a coding agent** with a sandboxed shell. I gave it the assignment brief and it scaffolded the project, wrote most of the backend, frontend, tests and these docs, then ran the tests and a headless-browser check of the app.
- **Playwright** (driven by Claude) to click through the real UI and take the screenshots in `docs/screenshots/`.

To be direct about it: most of the code, and the scope decisions in ARCHITECTURE.md, were generated with AI from the assignment brief. My part was reviewing and verifying the result (see "My own review" below).

## Where AI materially sped things up

- **Scaffolding and wiring:** the Express API, SQLite schema, React routes and the Vite proxy/build setup took minutes instead of an hour or more.
- **Editor integration:** TipTap v3's API (`useEditorState`, StarterKit now bundling Underline and Link) changed from earlier versions, and the AI handled those details fast.
- **Importers:** converting Markdown and .docx to HTML (`marked`, `mammoth`) plus sanitization, including generating a real .docx in a test instead of committing a binary fixture.
- **Test coverage:** writing the permission and validation test matrix (viewer vs editor vs stranger, bad share inputs, unsupported uploads) is tedious by hand and quick with AI.

## AI output that was changed or rejected

These came up during the build and were fixed before submitting:

- **Hosting choice rejected:** the obvious "Next.js on Vercel" route doesn't work with SQLite, because serverless functions have no persistent disk. The app runs as a single Node service on Render instead, and the README states the free-tier disk limitation rather than hiding it.
- **Native dependency swapped out:** the first version used `better-sqlite3`. A clean `npm ci` on a machine that couldn't download its prebuilt binary fell back to compiling and failed. It was replaced with Node's built-in `node:sqlite`, so installing needs no compiler on any OS, and the full test suite and browser run were repeated on a fresh install.
- **Unnecessary API calls:** the first Share dialog fetched the user list inside an effect that depended on the `onClose` callback. The parent re-renders on every autosave status change, so the dialog re-fetched users while open. Split into two effects.
- **Broken placeholder:** the CSS referenced the editor's empty-placeholder class, but the Placeholder extension wasn't installed, so it never showed. Added the extension.
- **Windows compatibility:** generated npm scripts used `NODE_ENV=production node …` and `cmd1 & cmd2`, which fail on Windows. Replaced them with plain `node` and `concurrently`.
- **Autosave retry scope:** retries are limited to network and 5xx errors. Retrying a 403 (access revoked) or 413 (doc too large) would loop forever.
- **Fake confidence in docs:** the first README draft claimed 15 tests when there were 14. Corrected after checking the real test output.

## How correctness, UX and reliability were verified

- **Automated tests** (`npm test`: 14 API tests plus 3 export unit tests) against the real Express app and an in-memory SQLite DB, focused on the riskiest logic: access control, sanitization, validation and imports.
- **End-to-end browser run** (`e2e/smoke.py`): signs in as Alice, creates and renames a doc, applies every formatting option, **reloads and checks each format survived**, shares with Carol as viewer, triggers a bad-email error, uploads a `.md` file and an unsupported `.pdf`, then signs in as Carol (sees the doc under *Shared with me*, editor is read-only, no toolbar) and as Bob (edits the shared doc, which persists, and gets "not found" on Alice's private doc). It also fails on any unexpected browser console error.
- **Visual review** of the screenshots for layout, states and error messages.
- **Server-side enforcement first:** UI checks are only a convenience. Every permission is checked in the API and tested there.

## My own review

I didn't write most of the code by hand. I treated the AI as the implementer and myself as the reviewer and decision-maker:

- **Verified on my own machine before shipping.** I had Claude Code (running on my Windows PC) do a clean `npm install`, run all 14 API tests, build for production and run the Playwright browser flow against the local server. All passed before anything was deployed.
- **Questioned the hosting choice before deploying.** I asked why Render and not GitHub Pages, Vercel or Netlify. GitHub Pages is static only, so the API couldn't run. Vercel and Netlify are serverless, with no lasting disk for SQLite, so I'd have had to move to a hosted database first. Render runs the app as it is, for free, with no card. I accepted the tradeoff: free-tier data resets after the service sleeps, and that's stated in the README.
- **Owned the release steps.** I created the GitHub repo under my account, signed in to GitHub and Render myself, and deployed from the public repo URL rather than giving Render access to my GitHub account. Then the same browser flow ran against the live URL, and it passed.
- **Reviewed the live product and sent it back.** Using the deployed app as Alice, I felt the UI looked unfinished (unicode glyphs as icons, a flat list), so I asked for a proper polish: a real icon set, a clearer documents page with empty states and relative edit times, visible focus rings, and lazy-loading the editor (initial JS went from 678 kB to 273 kB). After checking which common editor features were missing, I also had it add a back button, Ctrl+S to save immediately, and an Export menu (PDF, Markdown, HTML), each covered by a test. When the documents page still felt empty on a wide screen, I asked for a sidebar (all / owned / shared views, search, shortcut tips), and for a GitHub Actions workflow so every push runs the full test suite automatically. I decided against an AI-writing feature: it would need a paid API key, and the brief says reviewers must not have to pay for anything. The API tests and the browser flow were re-run on the result before it was redeployed.
- **Kept private notes out of the submission.** My personal to-do and interview-prep notes are excluded from the repo and the Drive folder.
