export type Theme = 'system' | 'light' | 'dark';
export type TextSize = 'S' | 'M' | 'L';
export type Accent = 'mono' | 'yellow' | 'blue' | 'green' | 'pink' | 'purple' | 'orange';
export const ACCENTS: { id: Accent; name: string; hex: string | null; dark?: boolean }[] = [
  { id: 'mono', name: 'Monokrom', hex: null },
  { id: 'blue', name: 'Biru', hex: '#0A84FF', dark: true },
  { id: 'green', name: 'Hijau', hex: '#30B755' },
  { id: 'yellow', name: 'Kuning', hex: '#FFD60A' },
  { id: 'orange', name: 'Oranye', hex: '#FF9F0A' },
  { id: 'pink', name: 'Merah muda', hex: '#FF375F', dark: true },
  { id: 'purple', name: 'Ungu', hex: '#8E5CF7', dark: true },
];
const SIZES: Record<TextSize, string> = { S: '15px', M: '17px', L: '20px' };
const get = (k: string, d: string) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const set = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* abaikan */ } };
export const getTheme = () => get('cb.theme', 'system') as Theme;
export const getSize = () => get('cb.size', 'M') as TextSize;
export const getAccent = () => get('cb.accent', 'mono') as Accent;
export function applyTheme(t: Theme) {
  set('cb.theme', t);
  if (t === 'system') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
}
export function applySize(s: TextSize) { set('cb.size', s); document.documentElement.style.setProperty('--note-size', SIZES[s]); }
export function applyAccent(a: Accent) {
  set('cb.accent', a);
  const st = document.documentElement.style, d = document.documentElement.dataset;
  const def = ACCENTS.find((x) => x.id === a)!;
  if (!def.hex) { st.removeProperty('--accent'); st.removeProperty('--on-accent'); d.accent = 'mono'; }
  else { st.setProperty('--accent', def.hex); st.setProperty('--on-accent', def.dark ? '#FFFFFF' : '#1C1C1E'); d.accent = a; }
}
export const applyPrefs = () => { applyTheme(getTheme()); applySize(getSize()); applyAccent(getAccent()); };
