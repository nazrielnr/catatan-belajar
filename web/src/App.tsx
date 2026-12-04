import { useCallback, useEffect, useState } from 'react';
import { api, getToken, setToken, type User } from './api';
import Login from './Login';
import Workspace from './Workspace';
import Monitor from './Monitor';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(!!getToken());
  const [hash, setHash] = useState(location.hash);

  useEffect(() => {
    const on = () => setHash(location.hash);
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);

  useEffect(() => {
    if (!getToken()) return;
    api.me().then(setUser).catch((e) => {
      // Offline: tetap masuk memakai salinan profil terakhir; token salah/kedaluwarsa: keluar.
      if (e.status === 0) {
        try { const u = JSON.parse(localStorage.getItem('cb.user') ?? 'null'); if (u) return setUser(u); } catch { /* abaikan */ }
      }
      setToken(null);
    }).finally(() => setChecking(false));
  }, []);

  const auth = (t: string, u: User) => { setToken(t); localStorage.setItem('cb.user', JSON.stringify(u)); setUser(u); };
  const logout = () => { setToken(null); localStorage.removeItem('cb.user'); localStorage.removeItem('cb.notes'); setUser(null); };

  const monOpen = hash === '#/monitor';
  const [monMounted, setMonMounted] = useState(monOpen);
  useEffect(() => { if (monOpen) setMonMounted(true); }, [monOpen]);
  const closeMon = useCallback(() => { if (location.hash === '#/monitor') location.hash = '#/'; }, []);
  const exited = useCallback(() => setMonMounted(false), []);
  const monitor = monMounted ? <Monitor open={monOpen} onClose={closeMon} onExited={exited} /> : null;

  if (checking) return <div className="boot" role="status"><span className="spinner" aria-hidden="true" />Memuat catatanmu…</div>;
  if (!user) return <>{<Login onAuth={auth} />}{monitor}</>;
  return <><Workspace user={user} onLogout={logout} />{monitor}</>;
}
