import { useCallback, useEffect, useRef, useState } from 'react';
import { api, type Note } from './api';
import { Back, Trash } from './icons';
import RichEditor from './editor/RichEditor';
import { ProgressiveBlur } from './Glass';

type Props = {
  note?: Note;
  subjects: string[];
  defaultSubject?: string;
  onSaved: (n: Note, created: boolean) => void;
  onDeleted: () => void;
  onBack?: () => void;
};
type St = 'idle' | 'saving' | 'saved' | 'error';
const firstLine = (md: string) => md.split('\n').map((l) => l.replace(/^[#>\-*\d.\s[\]x!]+/i, '').replace(/[*_`~]/g, '').trim()).find(Boolean) ?? '';

export default function Editor({ note, subjects, defaultSubject, onSaved, onDeleted, onBack }: Props) {
  const [title, setTitle] = useState(note?.title ?? '');
  const [subject, setSubject] = useState(note?.subject ?? defaultSubject ?? '');
  const [st, setSt] = useState<St>(note ? 'saved' : 'idle');
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [sheet, setSheet] = useState(false);
  const content = useRef(note?.content ?? '');
  const idRef = useRef(note?.id);
  const dirty = useRef(false);
  const inflight = useRef(false);
  const latest = useRef({ title, subject });
  latest.current = { title, subject };
  const timer = useRef<number>(0);
  const onSavedRef = useRef(onSaved); onSavedRef.current = onSaved;

  const save = useCallback(async () => {
    window.clearTimeout(timer.current);
    if (!dirty.current || inflight.current) return;
    const { title, subject } = latest.current;
    const md = content.current;
    if (!title.trim() && !md.trim()) return;
    const body = { title: title.trim() || firstLine(md).slice(0, 60) || 'Tanpa judul', content: md.trim() ? md : title, subject: subject.trim() || null };
    dirty.current = false; inflight.current = true; setSt('saving'); setErr('');
    try {
      const created = !idRef.current;
      const saved = idRef.current ? await api.update(idRef.current, body) : await api.create(body);
      idRef.current = saved.id; setSt('saved'); onSavedRef.current(saved, created);
    } catch (e) { dirty.current = true; setSt('error'); setErr((e as Error).message); }
    finally { inflight.current = false; }
  }, []);

  const touch = () => { dirty.current = true; setSt('idle'); window.clearTimeout(timer.current); timer.current = window.setTimeout(save, 900); };

  useEffect(() => {
    const flush = () => { if (document.visibilityState === 'hidden') save(); };
    document.addEventListener('visibilitychange', flush); addEventListener('online', save);
    return () => { document.removeEventListener('visibilitychange', flush); removeEventListener('online', save); save(); };
  }, [save]);

  // Bilah format di atas keyboard layar: ikuti visualViewport.
  useEffect(() => {
    const vv = window.visualViewport; if (!vv) return;
    const f = () => document.documentElement.style.setProperty('--kb', Math.max(0, innerHeight - vv.height - vv.offsetTop) + 'px');
    vv.addEventListener('resize', f); vv.addEventListener('scroll', f); f();
    return () => { vv.removeEventListener('resize', f); vv.removeEventListener('scroll', f); document.documentElement.style.removeProperty('--kb'); };
  }, []);

  async function del() {
    setSheet(false);
    if (!idRef.current) { dirty.current = false; return onDeleted(); }
    dirty.current = false;
    try { await api.remove(idRef.current); onDeleted(); } catch (e) { setSt('error'); setErr((e as Error).message); }
  }

  const label = busy || (st === 'saving' ? 'Menyimpan…' : st === 'saved' ? 'Tersimpan' : st === 'error' ? 'Belum tersimpan' : dirty.current ? 'Mengetik…' : '');
  const date = new Date(note?.updated_at ?? Date.now()).toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' });

  return (
    <div className="editor">
      <div className="editor-bar phead">
        <ProgressiveBlur edge="top" size="calc(100% + 18px)" layers={[2, 8]} />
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
        <RichEditor value={content.current} onChange={(md) => { content.current = md; touch(); }} onBusy={setBusy} onError={(m) => { setErr(m); setSt('error'); }} />
        {err && <p className="error" role="alert">{err} <button className="link" onClick={() => { setErr(''); dirty.current = true; save(); }}>Coba lagi</button></p>}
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
