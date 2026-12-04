import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { api, type Note } from './api';
import { Back, Trash } from './icons';

type Props = {
  note?: Note;
  subjects: string[];
  defaultSubject?: string;
  onSaved: (n: Note, created: boolean) => void;
  onDeleted: () => void;
  onBack?: () => void;
};
type St = 'idle' | 'saving' | 'saved' | 'error';

export default function Editor({ note, subjects, defaultSubject, onSaved, onDeleted, onBack }: Props) {
  const [title, setTitle] = useState(note?.title ?? '');
  const [subject, setSubject] = useState(note?.subject ?? defaultSubject ?? '');
  const [content, setContent] = useState(note?.content ?? '');
  const [st, setSt] = useState<St>(note ? 'saved' : 'idle');
  const [err, setErr] = useState('');
  const [sheet, setSheet] = useState(false);
  const idRef = useRef(note?.id);
  const dirty = useRef(false);
  const inflight = useRef(false);
  const latest = useRef({ title, subject, content });
  latest.current = { title, subject, content };
  const timer = useRef<number>(0);
  const area = useRef<HTMLTextAreaElement>(null);
  const onSavedRef = useRef(onSaved); onSavedRef.current = onSaved;

  const save = useCallback(async () => {
    window.clearTimeout(timer.current);
    if (!dirty.current || inflight.current) return;
    const { title, subject, content } = latest.current;
    if (!title.trim() && !content.trim()) return;
    const body = {
      title: title.trim() || content.trim().split('\n')[0].slice(0, 60),
      content: content.trim() ? content : title,
      subject: subject.trim() || null,
    };
    dirty.current = false; inflight.current = true; setSt('saving'); setErr('');
    try {
      const created = !idRef.current;
      const saved = idRef.current ? await api.update(idRef.current, body) : await api.create(body);
      idRef.current = saved.id;
      setSt('saved');
      onSavedRef.current(saved, created);
    } catch (e) {
      dirty.current = true; setSt('error'); setErr((e as Error).message);
    } finally {
      inflight.current = false;
      if (dirty.current && st !== 'error') timer.current = window.setTimeout(save, 400);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const touch = () => { dirty.current = true; setSt('idle'); window.clearTimeout(timer.current); timer.current = window.setTimeout(save, 900); };

  // simpan sisa perubahan saat pindah halaman, tab disembunyikan, atau koneksi kembali
  useEffect(() => {
    const flush = () => { if (document.visibilityState === 'hidden') save(); };
    document.addEventListener('visibilitychange', flush);
    addEventListener('online', save);
    return () => { document.removeEventListener('visibilitychange', flush); removeEventListener('online', save); save(); };
  }, [save]);

  useLayoutEffect(() => { const a = area.current; if (a) { a.style.height = 'auto'; a.style.height = a.scrollHeight + 'px'; } }, [content]);

  async function del() {
    setSheet(false);
    if (!idRef.current) { dirty.current = false; return onDeleted(); }
    dirty.current = false;
    try { await api.remove(idRef.current); onDeleted(); }
    catch (e) { setSt('error'); setErr((e as Error).message); }
  }

  const label = st === 'saving' ? 'Menyimpan…' : st === 'saved' ? 'Tersimpan' : st === 'error' ? 'Belum tersimpan' : dirty.current ? 'Mengetik…' : '';
  const date = note ? new Date(note.updated_at).toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' }) : new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' });

  return (
    <div className="editor">
      <div className="editor-bar">
        {onBack && <button type="button" className="navback" onClick={onBack} aria-label="Kembali ke daftar catatan"><Back /><span>Catatan</span></button>}
        <span className={`save-state ${st}`} role="status" aria-live="polite">{label}</span>
        <button type="button" className="icon-btn danger" onClick={() => setSheet(true)} aria-label="Hapus catatan"><Trash /></button>
      </div>
      <div className="editor-scroll">
        <p className="stamp">{date}</p>
        <label className="sr" htmlFor="title">Judul catatan</label>
        <input id="title" className="title-input" value={title} onChange={(e) => { setTitle(e.target.value); touch(); }} placeholder="Judul" autoFocus={!note} enterKeyHint="next" />
        <div className="subject-row">
          <label htmlFor="subject">Folder</label>
          <input id="subject" list="subjects" value={subject} onChange={(e) => { setSubject(e.target.value); touch(); }} placeholder="Mata kuliah (opsional)" maxLength={60} />
          <datalist id="subjects">{subjects.map((s) => <option key={s} value={s} />)}</datalist>
        </div>
        <label className="sr" htmlFor="content">Isi catatan</label>
        <textarea id="content" ref={area} className="body-input" value={content} onChange={(e) => { setContent(e.target.value); touch(); }}
          placeholder="Tulis dengan kalimatmu sendiri. Makin jelas kalimatnya, makin mudah ditemukan nanti." />
        {err && <p className="error" role="alert">{err} <button className="link" onClick={() => { dirty.current = true; save(); }}>Coba lagi</button></p>}
      </div>
      {sheet && (
        <div className="sheet-wrap" onClick={() => setSheet(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label="Hapus catatan" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-group"><p>Catatan ini akan dihapus permanen.</p><button className="destructive" onClick={del} autoFocus>Hapus Catatan</button></div>
            <button className="sheet-cancel" onClick={() => setSheet(false)}>Batal</button>
          </div>
        </div>
      )}
    </div>
  );
}
