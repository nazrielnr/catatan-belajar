// Progressive blur ala iOS: beberapa lapisan backdrop-filter dengan radius makin besar,
// masing-masing dibatasi mask-image gradien, sehingga blur menguat bertahap ke tepi layar.
// 3 lapisan (bukan 6): hasil visual hampir sama, beban GPU/CPU jauh lebih kecil (lihat docs/hasil-perf.md).
const BLURS = [1.5, 5, 14];
// Header: 2 lapisan cukup (area kecil), tetap halus berkat gradasi warna di atasnya.
export function ProgressiveBlur({ edge, size, layers = BLURS }: { edge: 'top' | 'bottom'; size: string; layers?: number[] }) {
  const BL = layers; const n = BL.length;
  const dir = edge === 'bottom' ? 'to bottom' : 'to top';
  const pct = (i: number) => `${Math.round((i / (n + 1)) * 100)}%`;
  return (
    <div className={`pblur ${edge}`} style={{ height: size }} aria-hidden="true">
      {BL.map((b, i) => {
        const stops = [`transparent ${pct(i)}`, `#000 ${pct(i + 1)}`, ...(i < n - 1 ? [`#000 ${pct(i + 2)}`, `transparent ${pct(i + 3)}`] : [])].join(', ');
        const mask = `linear-gradient(${dir}, ${stops})`;
        return <i key={b} style={{ backdropFilter: `blur(${b}px) saturate(1.2)`, WebkitBackdropFilter: `blur(${b}px) saturate(1.2)`, maskImage: mask, WebkitMaskImage: mask }} />;
      })}
      <b />
    </div>
  );
}
