const strip = (s: string) => s.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
  .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.|- \[[ x]\])\s+/gm, '').replace(/^\s*([-*_]){3,}\s*$/gm, '').replace(/(\*\*|__|~~|`{1,3}|\*|_)/g, '');
export const preview = (s: string) => strip(s).replace(/\s+/g, ' ').trim().slice(0, 90) || 'Tidak ada teks tambahan';
const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
export function sectionOf(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const diff = Math.round((day(now) - day(d)) / 86400000);
  if (diff <= 0) return 'Hari Ini';
  if (diff === 1) return 'Kemarin';
  if (diff <= 7) return '7 Hari Terakhir';
  if (diff <= 30) return '30 Hari Terakhir';
  return d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
}
export function group<T extends { updated_at: string; created_at?: string }>(notes: T[], key: 'updated_at' | 'created_at' = 'updated_at'): { title: string; items: T[] }[] {
  const out: { title: string; items: T[] }[] = [];
  for (const n of notes) {
    const t = sectionOf((n[key] as string | undefined) ?? n.updated_at);
    const last = out[out.length - 1];
    if (last && last.title === t) last.items.push(n); else out.push({ title: t, items: [n] });
  }
  return out;
}
export const shortDate = (iso: string) => {
  const d = new Date(iso), now = new Date();
  return day(d) === day(now) ? d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
};
export const CACHE_KEY = 'cb.notes';
