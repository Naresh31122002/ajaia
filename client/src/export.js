// Document export: Markdown, standalone HTML, and PDF (via the browser's print dialog).
// Pure helpers are kept separate from the DOM-touching ones so they can be unit tested.
import TurndownService from 'turndown';

const turndown = new TurndownService({ headingStyle: 'atx', bulletListMarker: '-', codeBlockStyle: 'fenced' });
// Markdown has no underline; keep the text. Strikethrough → GFM ~~text~~.
turndown.addRule('strike', { filter: ['s', 'del', 'strike'], replacement: (c) => `~~${c}~~` });
turndown.addRule('underline', { filter: ['u'], replacement: (c) => c });

export function toMarkdown(title, html) {
  const body = turndown.turndown(html || '').trim();
  return `# ${title}\n\n${body}\n`;
}

const escapeHtml = (s) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** A self-contained HTML file. `html` is the server-sanitized document body. */
export function toHtmlFile(title, html) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<style>
  body { max-width: 760px; margin: 40px auto; padding: 0 20px; font: 16px/1.65 system-ui, 'Segoe UI', sans-serif; color: #1e293b; }
  blockquote { border-left: 3px solid #2563eb; margin: 0.6em 0; padding-left: 16px; color: #475569; }
  pre { background: #f1f5f9; padding: 12px; border-radius: 6px; overflow-x: auto; }
</style>
</head>
<body>
${html || ''}
</body>
</html>
`;
}

/** Safe file name from a document title: "Q1 plan: draft/2" → "Q1 plan - draft-2". */
export function fileName(title, ext) {
  const base = (title || 'Untitled document')
    .replace(/[:]/g, ' -')
    .replace(/[\\/*?"<>|]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100);
  return `${base || 'document'}.${ext}`;
}

export function download(name, mime, text) {
  const url = URL.createObjectURL(new Blob([text], { type: `${mime};charset=utf-8` }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/** Print only the page (print CSS hides the app chrome); the title becomes the default PDF name. */
export function printToPdf(title) {
  const previous = document.title;
  document.title = title;
  window.addEventListener('afterprint', () => (document.title = previous), { once: true });
  window.print();
}
