import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { api, type Note, type Source } from './api';
import { Close, ImageIcon, NewChat, Notes as NotesIcon, Plus, Send } from './icons';
import { prepareImage } from './editor/image';
import Md from './Markdown';
import { ProgressiveBlur } from './Glass';
import { AnimTitle } from './AnimTitle';

export type Turn = {
  q: string; image?: string; notes?: { id: string; title: string }[];
  a?: { text: string; sources: Source[]; streaming: boolean; error?: string; imageError?: string };
};
const IDEAS = ['Apa hasil dari fotosintesis?', 'Jelaskan hukum Newton', 'Ringkas catatan terakhirku'];
type Att = { image?: { id: string; url: string }; notes: { id: string; title: string }[] };

export default function Ask({ thread, setThread, onOpen, notes, title }: { title: string; thread: Turn[]; setThread: (f: (t: Turn[]) => Turn[]) => void; onOpen: (id: string) => void; notes: Note[] }) {
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [att, setAtt] = useState<Att>({ notes: [] });
  const [menu, setMenu] = useState<'' | 'main' | 'notes'>('');
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }); }, [thread.length, thread[thread.length - 1]?.a?.text.length]);
  useEffect(() => { const t = box.current; if (t) { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 132) + 'px'; } }, [question]);
  useEffect(() => { if (!menu) return; const c = () => setMenu(''); addEventListener('pointerdown', c); return () => removeEventListener('pointerdown', c); }, [menu]);

  const patch = (f: (a: NonNullable<Turn['a']>) => NonNullable<Turn['a']>) => setThread((t) => t.map((x, i) => (i === t.length - 1 && x.a ? { ...x, a: f(x.a) } : x)));

  async function ask(text: string) {
    const q = text.trim();
    if ((!q && !att.image) || busy) return;
    const used = att; setAtt({ notes: [] }); setQuestion(''); setBusy(true); setErr('');
    setThread((t) => [...t, { q, image: used.image?.url, notes: used.notes, a: { text: '', sources: [], streaming: true } }]);
    const ctl = new AbortController(); abort.current = ctl;
    try {
      await api.askStream({ question: q, note_ids: used.notes.map((n) => n.id), image_id: used.image?.id },
        { onMeta: (m) => patch((a) => ({ ...a, sources: m.sources, imageError: m.image_error })), onToken: (tok) => patch((a) => ({ ...a, text: a.text + tok })) }, ctl.signal);
      patch((a) => ({ ...a, streaming: false }));
    } catch (e) { patch((a) => ({ ...a, streaming: false, error: (e as Error).message })); }
    finally { setBusy(false); abort.current = null; }
  }
  const stop = () => abort.current?.abort();
  const submit = (e: FormEvent) => { e.preventDefault(); busy ? stop() : ask(question); };
  const key = (e: KeyboardEvent<HTMLTextAreaElement>) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); ask(question); } };

  async function pickImage(f?: File) {
    if (!f) return; setUploading(true); setErr('');
    try { const blob = await prepareImage(f, 1024); const { id } = await api.upload(blob); setAtt((a) => ({ ...a, image: { id, url: URL.createObjectURL(blob) } })); }
    catch (e) { setErr((e as Error).message); } finally { setUploading(false); }
  }
  const canSend = !!question.trim() || !!att.image;
  const open = (t: Turn, n: number) => { const s = t.a?.sources[n - 1]; if (s) onOpen(s.id); };

  return (
    <div className="ask">
      <div className="phead askhead-wrap">
      <ProgressiveBlur edge="top" size="calc(100% + 22px)" layers={[2, 8]} />
      <div className="ask-col askhead">
        <h1 className="large" aria-label={title || 'Tanya Catatan'}><AnimTitle text={title} /></h1>
        <button className="icon-btn round" onClick={() => { abort.current?.abort(); setThread(() => []); setQuestion(''); setAtt({ notes: [] }); }} disabled={thread.length === 0} aria-label="Percakapan baru" title="Percakapan baru"><NewChat /></button>
      </div>
      </div>
      <div className="ask-scroll">
        <div className="ask-col">
          {thread.length === 0 && (
            <div className="ask-empty">
              <h2>Apa yang ingin kamu ingat?</h2>
              <p>Jawabannya hanya diambil dari catatan yang kamu tulis sendiri, lengkap dengan sumbernya.</p>
              <div className="chips">{IDEAS.map((s) => <button key={s} className="chip" onClick={() => ask(s)}>{s}</button>)}</div>
            </div>
          )}
          {thread.map((t, i) => (
            <div className="turn" key={i}>
              <div className="me">
                {(t.image || !!t.notes?.length) && (
                  <div className="me-att">
                    {t.image && <img src={t.image} alt="Gambar terlampir" />}
                    {t.notes?.map((n) => <span key={n.id} className="att-chip"><NotesIcon />{n.title}</span>)}
                  </div>
                )}
                {t.q && <div className="me-bubble">{t.q}</div>}
              </div>
              <div className="ai" aria-live="polite">
                {t.a?.error ? <p className="ai-err" role="alert">{t.a.error}</p>
                  : t.a && t.a.text ? <Md text={t.a.text} streaming={t.a.streaming} onCite={(n) => open(t, n)} />
                  : <span className="dots" aria-label="Membaca catatanmu"><i /><i /><i /></span>}
                {t.a?.imageError && <p className="ai-note">Gambar belum bisa dibaca, jawaban memakai catatan saja.</p>}
                {t.a && !t.a.streaming && t.a.sources.length > 0 && (
                  <ul className="srcs">{t.a.sources.map((s, j) => (
                    <li key={s.id}><button className="src" onClick={() => onOpen(s.id)}><b>{j + 1}</b>{s.title}{s.score != null && <small>{Math.round(s.score * 100)}%</small>}</button></li>
                  ))}</ul>
                )}
              </div>
            </div>
          ))}
          <div className="ask-tail" ref={end} />
        </div>
      </div>

      <form className="composer" onSubmit={submit}>
        {err && <p className="composer-err" role="alert">{err}</p>}
        <div className="askbox glass" onPointerDown={(e) => e.stopPropagation()}>
          {(att.image || att.notes.length > 0 || uploading) && (
            <div className="att-row">
              {uploading && <span className="att-chip"><span className="spinner" aria-hidden="true" />Mengunggah…</span>}
              {att.image && <span className="att-img"><img src={att.image.url} alt="Gambar yang akan dikirim" /><button type="button" aria-label="Lepas gambar" onClick={() => setAtt((a) => ({ ...a, image: undefined }))}><Close /></button></span>}
              {att.notes.map((n) => <span key={n.id} className="att-chip"><NotesIcon />{n.title}<button type="button" aria-label={`Lepas ${n.title}`} onClick={() => setAtt((a) => ({ ...a, notes: a.notes.filter((x) => x.id !== n.id) }))}><Close /></button></span>)}
            </div>
          )}
          <div className="askbox-row">
            <div className="plus-wrap">
              <button type="button" className="plus" aria-label="Tambah lampiran" aria-expanded={!!menu} onClick={() => setMenu(menu ? '' : 'main')}><Plus /></button>
              {menu && (
                <div className="plus-menu glass" role="menu" aria-label="Lampiran">
                  {menu === 'main' ? (<>
                    <button role="menuitem" onClick={() => { setMenu(''); file.current?.click(); }}><ImageIcon /><span>Foto atau gambar<small>Dibaca lalu dikaitkan dengan catatan</small></span></button>
                    <button role="menuitem" onClick={() => setMenu('notes')} disabled={notes.length === 0}><NotesIcon /><span>Lampirkan catatan<small>Paksa jadi konteks jawaban (maks. 3)</small></span></button>
                  </>) : (
                    <div className="plus-notes">
                      <p>Pilih catatan</p>
                      {notes.slice(0, 40).map((n) => <button key={n.id} role="menuitem" disabled={att.notes.length >= 3 || att.notes.some((x) => x.id === n.id)} onClick={() => { setAtt((a) => ({ ...a, notes: [...a.notes, { id: n.id, title: n.title }] })); setMenu(''); }}>{n.title}</button>)}
                    </div>
                  )}
                </div>
              )}
              <input ref={file} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={(e) => { pickImage(e.target.files?.[0]); e.target.value = ''; }} />
            </div>
            <label className="sr" htmlFor="question">Pertanyaan</label>
            <textarea id="question" ref={box} rows={1} value={question} onChange={(e) => setQuestion(e.target.value)} onKeyDown={key} placeholder="Tanya catatanmu…" enterKeyHint="send" />
            <button className={`send ${busy ? 'stop' : ''}`} disabled={!busy && !canSend} aria-label={busy ? 'Hentikan jawaban' : 'Kirim pertanyaan'}>{busy ? <span className="sq" /> : <Send />}</button>
          </div>
        </div>
      </form>
    </div>
  );
}
