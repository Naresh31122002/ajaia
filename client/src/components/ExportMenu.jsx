import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Download, FileCode, FileDown, FileText } from 'lucide-react';
import { download, fileName, printToPdf, toHtmlFile, toMarkdown } from '../export.js';

/** "Export" dropdown. `getHtml` returns the current editor HTML, so unsaved edits are included. */
export default function ExportMenu({ title, getHtml }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => !root.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  function pick(fn) {
    setOpen(false);
    fn();
  }

  return (
    <div className="menu-wrap" ref={root}>
      <button
        className="btn small"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <Download size={15} aria-hidden />
        <span className="hide-narrow">Export</span>
        <ChevronDown size={14} aria-hidden />
      </button>
      {open && (
        <div className="menu" role="menu" aria-label="Export">
          <button role="menuitem" onClick={() => pick(() => printToPdf(title))}>
            <FileDown size={16} aria-hidden /> PDF <span className="muted small">(print dialog)</span>
          </button>
          <button
            role="menuitem"
            onClick={() => pick(() => download(fileName(title, 'md'), 'text/markdown', toMarkdown(title, getHtml())))}
          >
            <FileText size={16} aria-hidden /> Markdown (.md)
          </button>
          <button
            role="menuitem"
            onClick={() => pick(() => download(fileName(title, 'html'), 'text/html', toHtmlFile(title, getHtml())))}
          >
            <FileCode size={16} aria-hidden /> Web page (.html)
          </button>
        </div>
      )}
    </div>
  );
}
