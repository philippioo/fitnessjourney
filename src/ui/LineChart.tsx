/** Schlanker SVG-Linienchart: Messpunkte, geglättete Linie, Ziellinie, optionale Prognose (gestrichelt). */
export interface Pt { date: string; v: number }
export function LineChart({ points, smooth, goal, projection, unit = 'kg', height = 190 }: {
  points: Pt[]; smooth?: Pt[]; goal?: number; projection?: Pt[]; unit?: string; height?: number;
}) {
  const W = 340, H = height, L = 34, R = 8, T = 10, B = 22;
  const all = [...points, ...(smooth ?? []), ...(projection ?? [])];
  if (!all.length) return <div className="hint">Noch keine Daten.</div>;
  const dates = [...new Set(all.map(p => p.date))].sort();
  const t0 = Date.parse(dates[0]), t1 = Math.max(Date.parse(dates[dates.length - 1]), t0 + 86400000 * 6);
  let lo = Math.min(...all.map(p => p.v), goal ?? Infinity), hi = Math.max(...all.map(p => p.v), goal ?? -Infinity);
  const pad = Math.max(0.5, (hi - lo) * 0.1); lo -= pad; hi += pad;
  const x = (d: string) => L + ((Date.parse(d) - t0) / (t1 - t0)) * (W - L - R);
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const path = (ps: Pt[]) => ps.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)},${y(p.v).toFixed(1)}`).join('');
  const ticks = 4, step = (hi - lo) / ticks;
  const fmtD = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}.`;
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`Verlauf in ${unit}`}>
      {Array.from({ length: ticks + 1 }, (_, i) => lo + step * i).map(v => (
        <g key={v}><line className="grid" x1={L} x2={W - R} y1={y(v)} y2={y(v)} /><text x={L - 5} y={y(v) + 3} textAnchor="end">{v.toFixed(hi - lo < 8 ? 1 : 0).replace('.', ',')}</text></g>
      ))}
      {goal !== undefined && goal > lo && goal < hi && <><line x1={L} x2={W - R} y1={y(goal)} y2={y(goal)} stroke="var(--good)" strokeDasharray="4 4" /><text x={W - R} y={y(goal) - 4} textAnchor="end" style={{ fill: 'var(--good)' }}>Ziel {goal}</text></>}
      {projection && projection.length > 1 && <path d={path(projection)} fill="none" stroke="var(--warn)" strokeWidth={2} strokeDasharray="5 5" />}
      {smooth && smooth.length > 1 && <path d={path(smooth)} fill="none" stroke="var(--accent)" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />}
      {points.map(p => <circle key={p.date} cx={x(p.date)} cy={y(p.v)} r={smooth ? 2.5 : 3.5} fill={smooth ? 'var(--muted)' : 'var(--accent)'} />)}
      <text x={L} y={H - 5}>{fmtD(dates[0])}</text><text x={W - R} y={H - 5} textAnchor="end">{fmtD(new Date(t1).toISOString().slice(0, 10))}</text>
    </svg>
  );
}

/** Balken für 7/30 Tage mit Ziellinie. */
/** mode „reach“: Ziel erreichen ist gut (Schritte). mode „limit“: unter dem Ziel bleiben ist gut (Kalorien). */
export function Bars({ data, goal, color = 'var(--accent)', height = 150, mode = 'reach' }: { data: Array<{ label: string; v: number; title?: string }>; goal?: number; color?: string; height?: number; mode?: 'reach' | 'limit' }) {
  const W = 340, H = height, B = 20, T = 8;
  const max = Math.max(goal ?? 0, ...data.map(d => d.v), 1) * 1.08;
  const bw = W / data.length;
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const barFill = (v: number) => !goal || v <= 0 ? 'var(--surface2)' : mode === 'reach' ? (v >= goal ? color : 'var(--surface2)') : (v > goal * 1.05 ? 'var(--bad)' : color);
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Verlauf">
      {data.map((d, i) => (
        <g key={i}>
          <rect x={i * bw + bw * 0.18} y={y(d.v)} width={bw * 0.64} height={Math.max(0, H - B - y(d.v))} rx={4} fill={barFill(d.v)} stroke={barFill(d.v) === 'var(--surface2)' ? color : 'none'} strokeOpacity={0.5}><title>{d.title ?? d.v}</title></rect>
          {data.length <= 10 && <text x={i * bw + bw / 2} y={H - 5} textAnchor="middle">{d.label}</text>}
        </g>
      ))}
      {goal !== undefined && <line x1={0} x2={W} y1={y(goal)} y2={y(goal)} stroke="var(--good)" strokeDasharray="4 4" />}
    </svg>
  );
}
