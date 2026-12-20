// Small shared UI pieces and formatting helpers.

/** Stable avatar colour per person, so the same user always looks the same. */
export function Avatar({ name, title }) {
  const initial = (name || '?')[0].toUpperCase();
  const hue = [...(name || '')].reduce((n, ch) => n + ch.charCodeAt(0), 0) % 4;
  return (
    <span className={`avatar c${hue}`} title={title} aria-hidden>
      {initial}
    </span>
  );
}

const UNITS = [
  ['year', 31536000],
  ['month', 2592000],
  ['week', 604800],
  ['day', 86400],
  ['hour', 3600],
  ['minute', 60],
];
const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });

/** "just now", "5 minutes ago", "yesterday"… */
export function timeAgo(iso, now = Date.now()) {
  const seconds = Math.round((new Date(iso).getTime() - now) / 1000);
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit);
  }
  return 'just now';
}

export function fullDate(iso) {
  return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}
