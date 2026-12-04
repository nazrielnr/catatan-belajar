import { useEffect, useState } from 'react';
import { api, type Metrics } from './api';

const RANGES = [15, 60, 360, 1440];
const label = (m: number) => (m < 60 ? `${m} menit` : `${m / 60} jam`);

function Chart({ data, field, unit, color }: { data: { t: string; [k: string]: any }[]; field: 'requests' | 'p95_ms' | 'cpu_p99_ms'; unit: string; color: string }) {
  const W = 640, H = 160, P = 36;
  const vals = data.map((d) => d[field]);
  const max = Math.max(1, ...vals) * 1.2;
  const x = (i: number) => P + (data.length <= 1 ? 0 : (i * (W - P - 8)) / (data.length - 1));
  const y = (v: number) => H - 22 - (v / max) * (H - 36);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Grafik ${field} dalam ${unit}`} className="chart">
      <line x1={P} x2={W - 8} y1={H - 22} y2={H - 22} stroke="#C9D6E6" />
      <text x={4} y={14} className="axis">{Math.round(max / 1.2)} {unit}</text>
      <text x={4} y={H - 24} className="axis">0</text>
      {data.length > 0 && <text x={P} y={H - 6} className="axis">{new Date(data[0].t).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</text>}
      {data.length > 1 && <text x={W - 8} y={H - 6} textAnchor="end" className="axis">{new Date(data[data.length - 1].t).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</text>}
      <polyline fill="none" stroke={color} strokeWidth="2" points={data.map((d, i) => `${x(i)},${y(d[field])}`).join(' ')} />
      {data.map((d, i) => <circle key={d.t} cx={x(i)} cy={y(d[field])} r="3" fill={color}><title>{`${new Date(d.t).toLocaleTimeString('id-ID')}: ${d[field]} ${unit}`}</title></circle>)}
    </svg>
  );
}

export default function Monitor() {
  const [minutes, setMinutes] = useState(60);
  const [m, setM] = useState<Metrics | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    const run = () => api.metrics(minutes).then((r) => live && (setM(r), setError(''))).catch((e) => live && setError(e.message));
    run(); const t = setInterval(run, 15000);
    return () => { live = false; clearInterval(t); };
  }, [minutes]);

  const total = m?.series.reduce((a, d) => a + d.requests, 0) ?? 0;
  const avg = total ? (m!.series.reduce((a, d) => a + d.avg_ms * d.requests, 0) / total) : 0;
  const errs = m?.series.reduce((a, d) => a + d.errors, 0) ?? 0;

  return (
    <main className="monitor">
      <header>
        <h1>Monitoring API</h1>
        <p className="muted">Layanan: <strong>{m?.service ?? 'catatan-belajar-api'}</strong> (Cloudflare Workers). Diperbarui tiap 15 detik.</p>
        <div className="tabs" role="group" aria-label="Rentang waktu">
          {RANGES.map((r) => <button key={r} className={r === minutes ? 'tab on' : 'tab'} onClick={() => setMinutes(r)}>{label(r)} terakhir</button>)}
        </div>
      </header>
      {error && <p className="error" role="alert">{error}</p>}
      {m && (
        <>
          <dl className="kpis">
            <div><dt>Total permintaan ({label(minutes)})</dt><dd>{total}<small> permintaan</small></dd></div>
            <div><dt>Rata-rata waktu respons</dt><dd>{avg.toFixed(0)}<small> ms</small></dd></div>
            <div><dt>Galat server (status 5xx)</dt><dd>{errs}<small> permintaan</small></dd></div>
          </dl>
          <section><h2>Laju permintaan <span className="muted">(permintaan per menit)</span></h2><Chart data={m.series} field="requests" unit="permintaan/menit" color="#1E3A9E" /></section>
          <section><h2>Waktu respons p95 <span className="muted">(milidetik, per menit)</span></h2><Chart data={m.series} field="p95_ms" unit="ms" color="#B3263A" /></section>
          <section>
            <h2>Waktu CPU p99 <span className="muted">(milidetik per permintaan, resolusi 5 menit)</span></h2>
            {m.cpu.available && m.cpu.points.length > 0
              ? <Chart data={m.cpu.points} field="cpu_p99_ms" unit="ms CPU" color="#2F6F4E" />
              : <p className="muted">Data CPU belum tersedia{m.cpu.reason ? ` (${m.cpu.reason})` : ''}.</p>}
            <p className="muted">RAM: {m.memory.note}</p>
          </section>
          <section>
            <h2>Rute teratas</h2>
            <table><thead><tr><th>Metode</th><th>Rute</th><th>Permintaan</th><th>Rata-rata (ms)</th></tr></thead>
              <tbody>{m.routes.map((r) => <tr key={r.method + r.route}><td>{r.method}</td><td>{r.route}</td><td>{r.requests}</td><td>{r.avg_ms}</td></tr>)}</tbody></table>
          </section>
        </>
      )}
      <p><a href="#/">‹ Kembali ke aplikasi</a></p>
    </main>
  );
}
