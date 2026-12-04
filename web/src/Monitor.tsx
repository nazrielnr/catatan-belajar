import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Cancel01Icon, RefreshIcon, PauseIcon, PlayIcon } from '@hugeicons/core-free-icons';
import { api, type Metrics } from './api';

const RANGES = [15, 60, 360, 1440];
const rlabel = (m: number) => (m < 60 ? `${m} mnt` : `${m / 60} jam`);
const hhmm = (t: number) => new Date(t).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
const nf = (n: number, d = 0) => n.toLocaleString('id-ID', { maximumFractionDigits: d, minimumFractionDigits: d });
const COLOR = { blue: '#0A84FF', orange: '#FF9F0A', green: '#30D158', red: '#FF453A', purple: '#BF5AF2' };

type Pt = { t: number; requests: number; avg: number | null; p95: number | null; errors: number };

/** Isi menit kosong, lalu rangkum ke paling banyak ~90 titik supaya grafik 24 jam tetap ringan dan terbaca. */
function buildPoints(m: Metrics, minutes: number): Pt[] {
  const end = Math.floor(Date.now() / 60000) * 60000, start = end - (minutes - 1) * 60000;
  const byMin = new Map(m.series.map((d) => [Math.floor(new Date(d.t).getTime() / 60000) * 60000, d]));
  const step = Math.max(1, Math.ceil(minutes / 90));
  const out: Pt[] = [];
  for (let t0 = start; t0 <= end; t0 += step * 60000) {
    let req = 0, w = 0, p95: number | null = null, err = 0;
    for (let k = 0; k < step; k++) {
      const d = byMin.get(t0 + k * 60000); if (!d) continue;
      req += d.requests; w += d.avg_ms * d.requests; err += d.errors; p95 = Math.max(p95 ?? 0, d.p95_ms);
    }
    out.push({ t: t0, requests: req / step, avg: req ? w / req : null, p95, errors: err });
  }
  return out;
}

type Ser = { key: string; label: string; color: string; values: (number | null)[]; dash?: boolean };
const niceMax = (v: number) => {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v)), f = v / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
};

/** Grafik dengan garis/area, sumbu, dan petunjuk saat disentuh atau diarahkan. */
function Chart({ times, series, unit, kind = 'line', label }: { times: number[]; series: Ser[]; unit: string; kind?: 'line' | 'bars'; label: string }) {
  const W = 640, H = 210, L = 44, R = 10, T = 12, B = 26;
  const [hi, setHi] = useState<number | null>(null);
  const ref = useRef<SVGSVGElement>(null);
  const n = times.length;
  const max = niceMax(Math.max(0, ...series.flatMap((s) => s.values.map((v) => v ?? 0))) * 1.08);
  const x = (i: number) => L + (n <= 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (n - 1));
  const y = (v: number) => T + (H - T - B) * (1 - v / max);
  const ticks = [0, max / 2, max];
  const xt = n > 1 ? [0, Math.floor((n - 1) / 3), Math.floor(((n - 1) * 2) / 3), n - 1] : [0];
  const move = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    setHi(Math.max(0, Math.min(n - 1, Math.round(((px - L) / (W - L - R)) * (n - 1)))));
  };
  const segs = (vals: (number | null)[]) => {
    const out: string[][] = []; let cur: string[] = [];
    vals.forEach((v, i) => { if (v == null) { if (cur.length) out.push(cur); cur = []; } else cur.push(`${x(i).toFixed(1)},${y(v).toFixed(1)}`); });
    if (cur.length) out.push(cur);
    return out;
  };
  const bw = Math.max(2, Math.min(14, ((W - L - R) / Math.max(n, 1)) * 0.68));
  const id = useMemo(() => 'g' + Math.random().toString(36).slice(2, 7), []);
  const empty = series.every((s) => s.values.every((v) => !v));
  return (
    <div className="mon-chart">
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setHi(null)} style={{ touchAction: 'pan-y' }}>
        <defs>{series.map((s) => <linearGradient key={s.key} id={`${id}${s.key}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={s.color} stopOpacity=".28" /><stop offset="1" stopColor={s.color} stopOpacity="0" /></linearGradient>)}</defs>
        {ticks.map((v) => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className={v === 0 ? 'base' : 'grid'} /><text x={L - 8} y={y(v) + 4} textAnchor="end" className="axis">{nf(v, max < 5 ? 1 : 0)}</text></g>)}
        {xt.map((i) => <text key={i} x={x(i)} y={H - 6} textAnchor={i === 0 && n > 1 ? 'start' : i === n - 1 && n > 1 ? 'end' : 'middle'} className="axis">{hhmm(times[i])}</text>)}
        {kind === 'bars'
          ? series[0].values.map((v, i) => <rect key={i} x={x(i) - bw / 2} y={y(v ?? 0)} width={bw} height={Math.max(0, y(0) - y(v ?? 0))} rx={Math.min(3, bw / 2)} fill={series[0].color} opacity={hi == null || hi === i ? 1 : 0.4} />)
          : series.map((s, si) => (
            <g key={s.key}>
              {si === 0 && segs(s.values).map((sg, k) => sg.length > 1 && <polygon key={k} points={`${sg[0].split(',')[0]},${y(0)} ${sg.join(' ')} ${sg[sg.length - 1].split(',')[0]},${y(0)}`} fill={`url(#${id}${s.key})`} />)}
              {segs(s.values).map((sg, k) => sg.length > 1
                ? <polyline key={k} points={sg.join(' ')} fill="none" stroke={s.color} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.dash ? '5 5' : undefined} />
                : <circle key={k} cx={sg[0].split(',')[0]} cy={sg[0].split(',')[1]} r="3" fill={s.color} />)}
            </g>
          ))}
        {hi != null && <>
          <line x1={x(hi)} x2={x(hi)} y1={T} y2={H - B} className="cursor" />
          {kind === 'line' && series.map((s) => s.values[hi] != null && <circle key={s.key} cx={x(hi)} cy={y(s.values[hi]!)} r="4.5" fill={s.color} stroke="var(--card)" strokeWidth="2" />)}
        </>}
      </svg>
      {empty && <div className="mon-empty">Belum ada data pada rentang ini</div>}
      {hi != null && !empty && (
        <div className="mon-tip" style={{ left: `${(x(hi) / W) * 100}%`, transform: `translateX(${hi > n * 0.6 ? '-104%' : '4%'})` }} role="status">
          <b>{hhmm(times[hi])}</b>
          {series.map((s) => <span key={s.key}><i style={{ background: s.color }} />{s.label} <strong>{s.values[hi] == null ? '–' : nf(s.values[hi]!, s.values[hi]! < 10 ? 1 : 0)}</strong> {unit}</span>)}
        </div>
      )}
      {series.length > 1 && <div className="mon-legend">{series.map((s) => <span key={s.key}><i style={{ background: s.color }} />{s.label}</span>)}</div>}
    </div>
  );
}

function Kpi({ label, value, unit, sub, tone }: { label: string; value: string; unit?: string; sub?: string; tone?: 'ok' | 'bad' }) {
  return (
    <div className={`mon-kpi ${tone ?? ''}`}>
      <span className="k">{label}</span>
      <span className="v">{value}{unit && <small>{unit}</small>}</span>
      <span className="s">{sub}</span>
    </div>
  );
}

const Skeleton = () => <div className="mon-skel" aria-hidden="true"><div className="kp">{[0, 1, 2, 3].map((i) => <i key={i} />)}</div><i className="card" /><i className="card" /></div>;

export default function Monitor({ open, onClose, onExited }: { open: boolean; onClose: () => void; onExited: () => void }) {
  const [minutes, setMinutes] = useState(60);
  const [m, setM] = useState<Metrics | null>(null);
  const [error, setError] = useState('');
  const [live, setLive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [at, setAt] = useState(0);
  const [, tick] = useState(0);
  const [shown, setShown] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);

  // Masuk: pasang dulu, lalu aktifkan kelas "in" di frame berikutnya agar transisi berjalan.
  useEffect(() => {
    if (open) { const r = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true))); return () => cancelAnimationFrame(r); }
    setShown(false); const t = setTimeout(onExited, 320); return () => clearTimeout(t);
  }, [open, onExited]);

  useEffect(() => { // kunci gulir halaman di belakang, tutup dengan Esc, fokus ke panel
    if (!open) return;
    const prev = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden';
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', key); sheet.current?.focus({ preventScroll: true });
    return () => { document.documentElement.style.overflow = prev; removeEventListener('keydown', key); };
  }, [open, onClose]);

  const load = useCallback(() => {
    setBusy(true);
    return api.metrics(minutes).then((r) => { setM(r); setError(''); setAt(Date.now()); }).catch((e) => setError(e.message || 'Gagal memuat metrik.')).finally(() => setBusy(false));
  }, [minutes]);
  useEffect(() => { setM((x) => (x && x.window_minutes === minutes ? x : null)); load(); }, [load, minutes]);
  useEffect(() => { if (!live || !open) return; const t = setInterval(load, 15000); return () => clearInterval(t); }, [live, open, load]);
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(t); }, []);

  const pts = useMemo(() => (m ? buildPoints(m, minutes) : []), [m, minutes]);
  const total = m?.series.reduce((a, d) => a + d.requests, 0) ?? 0;
  const avg = total && m ? m.series.reduce((a, d) => a + d.avg_ms * d.requests, 0) / total : 0;
  const errs = m?.series.reduce((a, d) => a + d.errors, 0) ?? 0;
  const worstP95 = m?.series.reduce((a, d) => Math.max(a, d.p95_ms), 0) ?? 0;
  const last = m?.series.length ? m.series[m.series.length - 1] : null;
  const fresh = last && Date.now() - new Date(last.t).getTime() < 3 * 60000;
  const recentP95 = m?.series.filter((d) => Date.now() - new Date(d.t).getTime() < 10 * 60000).reduce((a, d) => Math.max(a, d.p95_ms), 0) ?? 0;
  const status = !m ? null : errs > 0 ? { t: 'Ada galat', c: 'bad' } : recentP95 > 3000 ? { t: 'Lambat', c: 'warn' } : { t: 'Sehat', c: 'ok' };
  const ago = at ? Math.max(0, Math.round((Date.now() - at) / 1000)) : 0;
  const cpu = m?.cpu.available && m.cpu.points.length ? m.cpu.points : null;
  const maxRoute = Math.max(1, ...(m?.routes.map((r) => r.avg_ms) ?? [1]));
  const sumReq = Math.max(1, m?.routes.reduce((a, r) => a + r.requests, 0) ?? 1);

  return (
    <div className={`mon-wrap ${shown ? 'in' : ''}`} role="presentation">
      <div className="mon-scrim" onClick={onClose} />
      <div className="mon-sheet" role="dialog" aria-modal="true" aria-labelledby="mon-title" tabIndex={-1} ref={sheet}>
        <header className="mon-head glass">
          <div className="mon-grab" aria-hidden="true" />
          <div className="mon-top">
            <h1 id="mon-title">Monitoring</h1>
            {status && <span className={`mon-pill ${status.c}`}><i />{status.t}</span>}
            <span className="mon-sync">{busy ? 'Memuat…' : at ? `Diperbarui ${ago < 5 ? 'baru saja' : `${ago} dtk lalu`}` : ''}</span>
            <button className="mon-x" onClick={onClose} aria-label="Tutup monitoring"><HugeiconsIcon icon={Cancel01Icon} size={20} strokeWidth={1.9} /></button>
          </div>
          <div className="mon-bar">
            <div className="mon-seg" role="radiogroup" aria-label="Rentang waktu">
              {RANGES.map((r) => <button key={r} role="radio" aria-checked={r === minutes} className={r === minutes ? 'on' : ''} onClick={() => setMinutes(r)}>{rlabel(r)}</button>)}
            </div>
            <div className="mon-act">
              <button className={`mon-ic ${busy ? 'spin' : ''}`} onClick={load} aria-label="Muat ulang"><HugeiconsIcon icon={RefreshIcon} size={18} strokeWidth={1.8} /></button>
              <button className={`mon-ic ${live ? 'on' : ''}`} onClick={() => setLive((v) => !v)} aria-pressed={live} aria-label={live ? 'Jeda pembaruan otomatis' : 'Lanjutkan pembaruan otomatis'} title={live ? 'Otomatis tiap 15 detik' : 'Dijeda'}><HugeiconsIcon icon={live ? PauseIcon : PlayIcon} size={18} strokeWidth={1.8} /></button>
            </div>
          </div>
        </header>

        <div className="mon-body">
          {error && <div className="mon-err" role="alert"><span>{error}</span><button onClick={load}>Coba lagi</button></div>}
          {!m && !error && <Skeleton />}
          {m && <>
            <div className="mon-kpis">
              <Kpi label="Permintaan" value={nf(total)} sub={`≈ ${nf(total / minutes, total / minutes < 10 ? 1 : 0)} per menit`} />
              <Kpi label="Respons rata-rata" value={nf(avg)} unit=" ms" sub={`p95 tertinggi ${nf(worstP95)} ms`} />
              <Kpi label="Galat server (5xx)" value={nf(errs)} sub={total ? `${nf((errs / total) * 100, 1)}% dari permintaan` : 'belum ada permintaan'} tone={errs ? 'bad' : total ? 'ok' : undefined} />
              <Kpi label="CPU p99" value={cpu ? nf(cpu[cpu.length - 1].cpu_p99_ms, 1) : '–'} unit={cpu ? ' ms' : ''} sub={cpu ? `p50 ${nf(cpu[cpu.length - 1].cpu_p50_ms, 1)} ms` : 'belum tersedia'} />
            </div>
            {!fresh && total === 0 && <p className="mon-note">Belum ada permintaan pada rentang ini. Buka aplikasi atau coba rentang yang lebih panjang.</p>}

            <section className="mon-card">
              <div className="mon-ch"><h2>Laju permintaan</h2><span>permintaan per menit</span></div>
              <Chart kind="bars" times={pts.map((p) => p.t)} unit="/mnt" label="Grafik laju permintaan per menit" series={[{ key: 'r', label: 'Permintaan', color: COLOR.blue, values: pts.map((p) => +p.requests.toFixed(2)) }]} />
            </section>

            <section className="mon-card">
              <div className="mon-ch"><h2>Waktu respons</h2><span>milidetik</span></div>
              <Chart times={pts.map((p) => p.t)} unit="ms" label="Grafik waktu respons rata-rata dan p95 dalam milidetik" series={[
                { key: 'p', label: 'p95', color: COLOR.orange, values: pts.map((p) => (p.p95 == null ? null : +p.p95.toFixed(0))) },
                { key: 'a', label: 'Rata-rata', color: COLOR.purple, values: pts.map((p) => (p.avg == null ? null : +p.avg.toFixed(0))), dash: true },
              ]} />
            </section>

            <section className="mon-card">
              <div className="mon-ch"><h2>Waktu CPU</h2><span>ms per permintaan · resolusi 5 menit</span></div>
              {cpu
                ? <Chart times={cpu.map((c) => new Date(c.t).getTime())} unit="ms" label="Grafik waktu CPU p50 dan p99 dalam milidetik" series={[
                  { key: 'c99', label: 'p99', color: COLOR.green, values: cpu.map((c) => c.cpu_p99_ms) },
                  { key: 'c50', label: 'p50', color: COLOR.blue, values: cpu.map((c) => c.cpu_p50_ms), dash: true },
                ]} />
                : <p className="mon-note">Data CPU belum tersedia{m.cpu.reason ? ` (${m.cpu.reason})` : ''}.</p>}
              <p className="mon-foot">RAM tidak ditampilkan: {m.memory.note}</p>
            </section>

            <section className="mon-card">
              <div className="mon-ch"><h2>Rute teratas</h2><span>jumlah dan rata-rata waktu respons</span></div>
              {m.routes.length === 0 ? <p className="mon-note">Belum ada rute yang tercatat.</p> : (
                <ul className="mon-routes">
                  {m.routes.map((r) => (
                    <li key={r.method + r.route}>
                      <span className={`mth ${r.method}`}>{r.method}</span>
                      <span className="rt">{r.route}</span>
                      <span className="cnt">{nf(r.requests)}× <small>({nf((r.requests / sumReq) * 100)}%)</small></span>
                      <span className="ms">{nf(r.avg_ms)} ms</span>
                      <span className="bar" aria-hidden="true"><i style={{ width: `${Math.max(2, (r.avg_ms / maxRoute) * 100)}%` }} /></span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <p className="mon-foot center">Data dari log permintaan di basis data dan Cloudflare Analytics. Titik grafik bisa disentuh untuk melihat nilainya.</p>
          </>}
        </div>
      </div>
    </div>
  );
}
