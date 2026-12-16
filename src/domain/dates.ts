export const pad = (n: number) => (n < 10 ? '0' : '') + n;
export const iso = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const nowTime = (d = new Date()) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export function addDays(s: string, n: number): string { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); }
export function diffDays(a: string, b: string): number { return Math.round((Date.parse(a + 'T12:00:00') - Date.parse(b + 'T12:00:00')) / 86400000); }
export function fmt(s: string, withYear = true): string { const [y, m, d] = s.split('-'); return withYear ? `${d}.${m}.${y}` : `${d}.${m}.`; }
const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
export function weekday(s: string): string { return WD[new Date(s + 'T12:00:00').getDay()]; }
export function lastNDays(n: number, end = iso()): string[] { return Array.from({ length: n }, (_, i) => addDays(end, i - n + 1)); }
/** „31.12.2026“, „2026-12-31“, „31.12.26“ → „2026-12-31“ */
export function parseDate(s: string): string | null {
  s = s.trim().replace(/^"|"$/g, '');
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  if (m) return `${m[1]}-${pad(+m[2])}-${pad(+m[3])}`;
  m = /^(\d{1,2})\.(\d{1,2})\.(\d{2,4})/.exec(s);
  if (m) return `${m[3].length === 2 ? '20' + m[3] : m[3]}-${pad(+m[2])}-${pad(+m[1])}`;
  return null;
}
