import { useEffect } from 'react';
import { X } from 'lucide-react';

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
const MOD = isMac ? '⌘' : 'Ctrl';
const ALT = isMac ? '⌥' : 'Alt';

const GROUPS = [
  {
    title: 'Text',
    items: [
      ['Bold', [MOD, 'B']],
      ['Italic', [MOD, 'I']],
      ['Underline', [MOD, 'U']],
      ['Strikethrough', [MOD, 'Shift', 'S']],
    ],
  },
  {
    title: 'Paragraphs',
    items: [
      ['Heading 1 / 2 / 3', [MOD, ALT, '1–3']],
      ['Normal text', [MOD, ALT, '0']],
      ['Bulleted list', [MOD, 'Shift', '8']],
      ['Numbered list', [MOD, 'Shift', '7']],
      ['Quote', [MOD, 'Shift', 'B']],
    ],
  },
  {
    title: 'Document',
    items: [
      ['Save now', [MOD, 'S']],
      ['Undo', [MOD, 'Z']],
      ['Redo', [MOD, 'Shift', 'Z']],
      ['Show shortcuts', [MOD, '/']],
    ],
  },
];

export default function ShortcutsDialog({ onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal card shortcuts" role="dialog" aria-modal="true" aria-labelledby="shortcuts-title">
        <div className="modal-head">
          <h2 id="shortcuts-title">Keyboard shortcuts</h2>
          <button className="btn ghost small icon-only" onClick={onClose} aria-label="Close" title="Close" autoFocus>
            <X size={18} aria-hidden />
          </button>
        </div>
        <div className="shortcut-groups">
          {GROUPS.map((g) => (
            <section key={g.title}>
              <h3>{g.title}</h3>
              <dl>
                {g.items.map(([what, keys]) => (
                  <div key={what} className="shortcut-row">
                    <dt>{what}</dt>
                    <dd>
                      {keys.map((k) => (
                        <kbd key={k}>{k}</kbd>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
