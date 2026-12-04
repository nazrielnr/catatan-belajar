export type Theme = 'system' | 'light' | 'dark';
export type TextSize = 'S' | 'M' | 'L';
const SIZES: Record<TextSize, string> = { S: '15px', M: '17px', L: '20px' };
const get = (k: string, d: string) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const set = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* abaikan */ } };
export const getTheme = () => get('cb.theme', 'system') as Theme;
export const getSize = () => get('cb.size', 'M') as TextSize;
export function applyTheme(t: Theme) {
  set('cb.theme', t);
  if (t === 'system') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
}
export function applySize(s: TextSize) { set('cb.size', s); document.documentElement.style.setProperty('--note-size', SIZES[s]); }
export const applyPrefs = () => { applyTheme(getTheme()); applySize(getSize()); };
