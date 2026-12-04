import { useEffect, useState } from 'react';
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
    api.me().then(setUser).catch(() => setToken(null)).finally(() => setChecking(false));
  }, []);

  if (hash === '#/monitor') return <Monitor />;
  if (checking) return <div className="boot" role="status">Memuat catatanmu…</div>;
  if (!user) return <Login onAuth={(t, u) => { setToken(t); setUser(u); }} />;
  return <Workspace user={user} onLogout={() => { setToken(null); setUser(null); }} />;
}
