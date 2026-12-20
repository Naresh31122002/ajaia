import sanitizeHtml from 'sanitize-html';
import mammoth from 'mammoth';
import { marked } from 'marked';
import path from 'node:path';

/** Tags the editor can render. Anything else is stripped before it is stored. */
const ALLOWED = {
  allowedTags: [
    'p', 'br', 'h1', 'h2', 'h3', 'strong', 'b', 'em', 'i', 'u', 's',
    'ul', 'ol', 'li', 'blockquote', 'code', 'pre', 'hr', 'a',
  ],
  allowedAttributes: { a: ['href', 'target', 'rel'], ol: ['start'] },
  allowedSchemes: ['http', 'https', 'mailto'],
  // Map deeper headings onto the three levels the editor offers.
  transformTags: { h4: 'h3', h5: 'h3', h6: 'h3' },
};

export function sanitizeContent(html) {
  return sanitizeHtml(html, ALLOWED);
}

export const SUPPORTED_EXTENSIONS = ['.txt', '.md', '.markdown', '.docx'];
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Plain text: blank lines separate paragraphs, single newlines become line breaks. */
export function textToHtml(text) {
  return text
    .replace(/\r\n?/g, '\n')
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => `<p>${escapeHtml(block).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

export class ImportError extends Error {}

/**
 * Converts an uploaded file into sanitized editor HTML.
 * Returns { title, html }.
 */
export async function fileToDocument(originalName, buffer) {
  const ext = path.extname(originalName || '').toLowerCase();
  if (!SUPPORTED_EXTENSIONS.includes(ext)) {
    throw new ImportError(`Unsupported file type "${ext || 'unknown'}". Supported: ${SUPPORTED_EXTENSIONS.join(', ')}`);
  }

  let html;
  if (ext === '.docx') {
    try {
      const result = await mammoth.convertToHtml({ buffer });
      html = result.value;
    } catch {
      throw new ImportError('Could not read this .docx file. Is it a valid Word document?');
    }
  } else {
    const text = buffer.toString('utf8');
    if (text.includes('\u0000')) throw new ImportError('This file does not look like text.');
    html = ext === '.txt' ? textToHtml(text) : await marked.parse(text);
  }

  const clean = sanitizeContent(html);
  const title = path.basename(originalName, ext).trim().slice(0, 200) || 'Imported document';
  return { title, html: clean || '<p></p>' };
}
