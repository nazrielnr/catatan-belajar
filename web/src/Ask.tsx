import { useState, type FormEvent, Fragment } from 'react';
import { api, type Answer } from './api';

export default function Ask({ onOpen }: { onOpen: (id: string) => void }) {
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [res, setRes] = useState<(Answer & { q: string }) | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!question.trim()) return;
    setBusy(true); setError('');
    try { setRes({ ...(await api.ask(question)), q: question }); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  // Ubah penanda [1] di jawaban menjadi tautan ke catatan sumbernya.
  const parts = res ? res.answer.split(/(\[\d+\])/g) : [];

  return (
    <div className="ask">
      <h2>Tanya catatanmu</h2>
      <p className="muted">Jawabannya hanya diambil dari catatan yang kamu tulis sendiri.</p>
      <form onSubmit={submit}>
        <label className="sr" htmlFor="question">Pertanyaan</label>
        <textarea id="question" className="question" rows={3} value={question} onChange={(e) => setQuestion(e.target.value)}
          placeholder="Contoh: apa hasil dari fotosintesis?" />
        <div className="bar"><button className="primary" disabled={busy || !question.trim()}>{busy ? 'Membaca catatanmu…' : 'Tanya'}</button></div>
      </form>
      <p className="error" role="alert">{error}</p>

      {res && (
        <section className="answer" aria-live="polite">
          <p className="answer-q">{res.q}</p>
          <p className="answer-body">
            {parts.map((p, i) => {
              const m = p.match(/^\[(\d+)\]$/);
              const src = m && res.sources[Number(m[1]) - 1];
              return src ? <button key={i} className="cite" onClick={() => onOpen(src.id)} title={src.title}>{m![1]}</button> : <Fragment key={i}>{p}</Fragment>;
            })}
          </p>
          {res.sources.length > 0 && (
            <>
              <h3>Diambil dari</h3>
              <ol className="sources">
                {res.sources.map((s) => (
                  <li key={s.id}><button className="link" onClick={() => onOpen(s.id)}>{s.title}</button> <span className="muted">cocok {Math.round(s.score * 100)}%</span></li>
                ))}
              </ol>
            </>
          )}
        </section>
      )}
    </div>
  );
}
