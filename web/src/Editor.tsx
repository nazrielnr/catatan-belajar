import { useState, type FormEvent } from 'react';
import { api, type Note } from './api';

type Props = { note?: Note; onSaved: (n: Note) => void | Promise<void>; onDeleted: () => void | Promise<void> };

export default function Editor({ note, onSaved, onDeleted }: Props) {
  const [title, setTitle] = useState(note?.title ?? '');
  const [subject, setSubject] = useState(note?.subject ?? '');
  const [content, setContent] = useState(note?.content ?? '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError(''); setMsg('');
    try {
      const body = { title, content, subject: subject || null };
      const saved = note ? await api.update(note.id, body) : await api.create(body);
      setMsg('Catatan disimpan.');
      await onSaved(saved);
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  async function del() {
    if (!note) return;
    setBusy(true); setError('');
    try { await api.remove(note.id); await onDeleted(); }
    catch (err) { setError((err as Error).message); setBusy(false); }
  }

  return (
    <form className="editor" onSubmit={save}>
      <label className="sr" htmlFor="title">Judul catatan</label>
      <input id="title" className="title-input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Judul catatan" required />
      <label className="sr" htmlFor="subject">Mata kuliah</label>
      <input id="subject" className="subject-input" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Mata kuliah (opsional)" maxLength={60} />
      <label className="sr" htmlFor="content">Isi catatan</label>
      <textarea id="content" className="paper" value={content} onChange={(e) => setContent(e.target.value)} placeholder="Tulis dengan kalimatmu sendiri. Makin jelas kalimatnya, makin mudah ditemukan nanti." required />
      <div className="bar">
        <button className="primary" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan catatan'}</button>
        {note && !confirmDel && <button type="button" className="ghost danger" onClick={() => setConfirmDel(true)}>Hapus catatan</button>}
        {note && confirmDel && (
          <span className="confirm">Hapus permanen?
            <button type="button" className="ghost danger" onClick={del} disabled={busy}>Ya, hapus</button>
            <button type="button" className="ghost" onClick={() => setConfirmDel(false)}>Batal</button>
          </span>
        )}
        <span className="status" role="status" aria-live="polite">{msg}</span>
      </div>
      <p className="error" role="alert">{error}</p>
    </form>
  );
}
