import { useState, type FormEvent } from 'react';
import { api, type User } from './api';
import { AppIcon } from './icons';

export default function Login({ onAuth }: { onAuth: (token: string, user: User) => void }) {
  const [mode, setMode] = useState<'masuk' | 'daftar'>('masuk');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      const r = mode === 'masuk' ? await api.login(email, password) : await api.register(name, email, password);
      onAuth(r.token, r.user);
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  return (
    <main className="login">
      <div className="login-card">
        <AppIcon size={80} />
        <h1>Catatan Belajar</h1>
        <p className="lede">Tulis catatan kuliah, cari berdasarkan artinya, lalu tanya balik ke catatanmu sendiri.</p>

        <div className="segmented" role="tablist" aria-label="Masuk atau daftar">
          {(['masuk', 'daftar'] as const).map((m) => (
            <button key={m} type="button" role="tab" aria-selected={mode === m} className={mode === m ? 'on' : ''} onClick={() => { setMode(m); setError(''); }}>
              {m === 'masuk' ? 'Masuk' : 'Daftar'}
            </button>
          ))}
        </div>

        <form onSubmit={submit}>
          <div className="group">
            {mode === 'daftar' && (
              <label className="field"><span>Nama</span><input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Nama lengkap" required /></label>
            )}
            <label className="field"><span>Email</span><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="nama@email.com" required /></label>
            <label className="field"><span>Sandi</span>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={mode === 'daftar' ? 8 : undefined}
                autoComplete={mode === 'masuk' ? 'current-password' : 'new-password'} placeholder={mode === 'daftar' ? 'Minimal 8 karakter' : 'Kata sandi'} required />
            </label>
          </div>
          <p className="error" role="alert" aria-live="polite">{error}</p>
          <button className="cta" disabled={busy}>{busy ? 'Memproses…' : mode === 'masuk' ? 'Masuk' : 'Buat Akun'}</button>
        </form>
        <p className="fine">Setiap catatan hanya bisa dibaca oleh akunmu.</p>
      </div>
    </main>
  );
}
