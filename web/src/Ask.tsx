import { useEffect, useRef, useState, type FormEvent, Fragment } from 'react';
import { api, type Answer } from './api';
import { NewChat, Send } from './icons';

export type Turn = { q: string; a?: Answer; error?: string };
const IDEAS = ['Apa hasil dari fotosintesis?', 'Jelaskan hukum Newton', 'Ringkas catatan terakhirku'];

export default function Ask({ thread, setThread, onOpen }: { thread: Turn[]; setThread: (f: (t: Turn[]) => Turn[]) => void; onOpen: (id: string) => void }) {
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }); }, [thread, busy]);

  async function ask(text: string) {
    const q = text.trim();
    if (!q || busy) return;
    setQuestion(''); setBusy(true);
    setThread((t) => [...t, { q }]);
    try {
      const a = await api.ask(q);
      setThread((t) => t.map((x, i) => (i === t.length - 1 ? { ...x, a } : x)));
    } catch (e) {
      setThread((t) => t.map((x, i) => (i === t.length - 1 ? { ...x, error: (e as Error).message } : x)));
    } finally { setBusy(false); }
  }
  const submit = (e: FormEvent) => { e.preventDefault(); ask(question); };

  return (
    <div className="ask">
      <div className="askhead">
        <h1 className="large">Tanya Catatan</h1>
        <button className="icon-btn round" onClick={() => { setThread(() => []); setQuestion(''); }} disabled={thread.length === 0} aria-label="Percakapan baru" title="Percakapan baru"><NewChat /></button>
      </div>
      <div className="ask-scroll">
        {thread.length === 0 && (
          <div className="ask-empty">
            <h2>Apa yang ingin kamu ingat?</h2>
            <p>Jawabannya hanya diambil dari catatan yang kamu tulis sendiri, lengkap dengan sumbernya.</p>
            <div className="chips">{IDEAS.map((s) => <button key={s} className="chip" onClick={() => ask(s)}>{s}</button>)}</div>
          </div>
        )}
        {thread.map((t, i) => {
          const parts = t.a ? t.a.answer.split(/(\[\d+\])/g) : [];
          return (
            <Fragment key={i}>
              <div className="bubble me">{t.q}</div>
              {t.error ? <div className="bubble bot err" role="alert">{t.error}</div>
                : t.a ? (
                  <div className="bubble bot">
                    <p>{parts.map((p, j) => {
                      const m = p.match(/^\[(\d+)\]$/);
                      const src = m && t.a!.sources[Number(m[1]) - 1];
                      return src ? <button key={j} className="cite" onClick={() => onOpen(src.id)} title={src.title}>{m![1]}</button> : <Fragment key={j}>{p}</Fragment>;
                    })}</p>
                    {t.a.sources.length > 0 && (
                      <ul className="srcs">{t.a.sources.map((s, j) => (
                        <li key={s.id}><button className="src" onClick={() => onOpen(s.id)}><b>{j + 1}</b>{s.title}<small>{Math.round(s.score * 100)}%</small></button></li>
                      ))}</ul>
                    )}
                  </div>
                ) : <div className="bubble bot" aria-live="polite"><span className="dots" aria-label="Membaca catatanmu"><i /><i /><i /></span></div>}
            </Fragment>
          );
        })}
        <div ref={end} />
      </div>
      <form className="composer" onSubmit={submit}>
        <label className="sr" htmlFor="question">Pertanyaan</label>
        <input id="question" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Tanya sesuatu dari catatanmu" autoComplete="off" enterKeyHint="send" />
        <button className="send" disabled={busy || !question.trim()} aria-label="Kirim pertanyaan"><Send /></button>
      </form>
    </div>
  );
}
