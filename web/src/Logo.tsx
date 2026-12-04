import { useEffect, useState } from 'react';
// Logotype Catatan Belajar: murni teks, tanpa ikon di sampingnya. "C" bisa berdiri sendiri sebagai monogram
// (seperti huruf G pada logo Google) atau melebar menjadi "Catatan Belajar".
const C_PATH = 'M44.600 17.800A19.500 19.500 0 1 0 44.600 46.200';
const SPARK = 'M47.500 6.500c.8 4.700 3.100 7 7.800 7.800-4.700.8-7 3.100-7.800 7.800-.8-4.700-3.100-7-7.800-7.800 4.700-.8 7-3.100 7.800-7.800Z';

// expanded=false: hanya "C" (seperti huruf G pada logo Google). expanded=true: "Catatan Belajar".
export function Logo({ size = 22, expanded = true, intro = false }: { size?: number; expanded?: boolean; intro?: boolean }) {
  // intro: mulai dari "C" saja lalu melebar menjadi nama lengkap
  const [open, setOpen] = useState(!intro && expanded);
  useEffect(() => { if (!intro) { setOpen(expanded); return; } const t = setTimeout(() => setOpen(expanded), 350); return () => clearTimeout(t); }, [intro, expanded]);
  return (
    <span className={`logo ${open ? 'expanded' : ''}`} style={{ fontSize: size }} role="img" aria-label="Catatan Belajar">
      <b className="logo-c">C</b>
      <span className="logo-rest" aria-hidden="true"><b>atatan</b><i>Belajar</i></span>
    </span>
  );
}

// Ikon aplikasi (favicon, PWA): monogram "C" putih di kotak gelap.
export function Mark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="Catatan Belajar" className="mark">
      <defs><linearGradient id="mk-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".16" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient></defs>
      <rect width="64" height="64" rx="15" fill="#111113" /><rect width="64" height="64" rx="15" fill="url(#mk-g)" />
      <g transform="translate(5 6) scale(.84)"><path d={C_PATH} stroke="#fff" strokeWidth="10" strokeLinecap="round" fill="none" /><path d={SPARK} fill="#fff" /></g>
    </svg>
  );
}
export const Wordmark = Logo;
