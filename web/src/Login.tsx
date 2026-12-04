import { useState, type FormEvent } from 'react';
import { api, type User } from './api';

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
    } catch (err) {
      setError((err as Error).message);
    } finally { setBusy(false); }
  }

  return (
    <main className="login">
      <section className="login-demo" aria-label="Contoh pencarian berdasarkan arti">
        <p className="demo-query"><span className="demo-label">Kamu mencari</span>bagaimana tanaman membuat makanan dari sinar matahari</p>
        <article className="demo-note">
          <p className="demo-match">Cocok 64%</p>
          <h2>Fotosintesis</h2>
          <p className="note-body">
            Tumbuhan mengubah cahaya matahari, air, dan karbon dioksida menjadi{' '}
            <mark className="sweep">glukosa dan oksigen</mark> di kloroplas.
          </p>
        </article>
        <p className="demo-caption">Tidak ada kata yang sama persis, tapi catatannya tetap ketemu.</p>
      </section>

      <section className="login-form">
        <h1>Catatan Belajar</h1>
        <p className="lede">Tulis catatan kuliah, cari berdasarkan artinya, lalu tanya balik ke catatanmu sendiri.</p>

        <div className="tabs" role="tablist" aria-label="Masuk atau daftar">
          {(['masuk', 'daftar'] as const).map((m) => (
            <button key={m} role="tab" aria-selected={mode === m} className={mode === m ? 'tab on' : 'tab'} onClick={() => { setMode(m); setError(''); }}>
              {m === 'masuk' ? 'Masuk' : 'Daftar'}
            </button>
          ))}
        </div>

        <form onSubmit={submit} noValidate={false}>
          {mode === 'daftar' && (
            <label>Nama<input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required /></label>
          )}
          <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></label>
          <label>Kata sandi
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={mode === 'daftar' ? 8 : undefined}
              autoComplete={mode === 'masuk' ? 'current-password' : 'new-password'} required />
            {mode === 'daftar' && <span className="hint">Minimal 8 karakter.</span>}
          </label>
          <p className="error" role="alert" aria-live="polite">{error}</p>
          <button className="primary" disabled={busy}>{busy ? 'Memproses…' : mode === 'masuk' ? 'Masuk' : 'Buat akun'}</button>
        </form>
      </section>
    </main>
  );
}
