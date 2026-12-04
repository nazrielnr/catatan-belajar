import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, type Hit, type Note, type User } from './api';
import Editor from './Editor';
import Ask from './Ask';

const fmt = (iso: string) => new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

export default function Workspace({ user, onLogout }: { user: User; onLogout: () => void }) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [selected, setSelected] = useState<string | 'new' | null>(null);
  const [view, setView] = useState<'tulis' | 'tanya'>('tulis');
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');

  const load = useCallback(async () => {
    try { setNotes(await api.list()); setLoadError(''); }
    catch (e) { setLoadError((e as Error).message); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function search(e: FormEvent) {
    e.preventDefault();
    if (!q.trim()) { setHits(null); return; }
    setSearching(true); setSearchError('');
    try { setHits(await api.search(q)); } catch (err) { setSearchError((err as Error).message); }
    finally { setSearching(false); }
  }

  const open = (id: string | 'new') => { setSelected(id); setView('tulis'); };
  const list: (Note & { score?: number })[] = hits ?? notes;
  const current = selected && selected !== 'new' ? notes.find((n) => n.id === selected) ?? hits?.find((n) => n.id === selected) : undefined;
  const showMain = view === 'tanya' || selected !== null;

  return (
    <div className={`shell ${showMain ? 'show-main' : ''}`}>
      <aside className="side">
        <header className="side-head">
          <div>
            <p className="who">{user.name}</p>
            <p className="mail">{user.email}</p>
          </div>
          <button className="ghost" onClick={onLogout}>Keluar</button>
        </header>

        <form className="search" onSubmit={search} role="search">
          <label className="sr" htmlFor="q">Cari berdasarkan arti</label>
          <input id="q" value={q} onChange={(e) => { setQ(e.target.value); if (!e.target.value) setHits(null); }} placeholder="Cari berdasarkan arti, lalu tekan Enter" />
        </form>
        <p className="status" role="status" aria-live="polite">
          {searching ? 'Mencari…' : searchError || (hits ? `${hits.length} catatan paling mirip` : '')}
        </p>

        <div className="side-actions">
          <button className="primary" onClick={() => open('new')}>Tulis catatan baru</button>
          <button className={view === 'tanya' ? 'secondary on' : 'secondary'} onClick={() => setView('tanya')}>Tanya catatanmu</button>
        </div>

        {loading ? <p className="muted pad">Memuat daftar catatan…</p>
          : loadError ? <p className="error pad" role="alert">{loadError} <button className="link" onClick={load}>Coba lagi</button></p>
          : list.length === 0 ? (
            <div className="empty">
              <p><strong>{hits ? 'Tidak ada yang mirip.' : 'Belum ada catatan.'}</strong></p>
              <p>{hits ? 'Coba kata lain, atau tulis catatan tentang topik itu.' : 'Mulai dari ringkasan materi hari ini. Cukup beberapa kalimat.'}</p>
            </div>
          ) : (
            <ul className="notes">
              {list.map((n) => (
                <li key={n.id}>
                  <button className={selected === n.id && view === 'tulis' ? 'note-row on' : 'note-row'} onClick={() => open(n.id)}>
                    <span className="note-title">{n.title}</span>
                    <span className="note-meta">
                      {n.subject && <span className="subject">{n.subject}</span>}
                      <span>{n.score !== undefined ? `cocok ${Math.round(n.score * 100)}%` : fmt(n.updated_at)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
      </aside>

      <main className="main">
        <button className="back" onClick={() => { setSelected(null); setView('tulis'); }}>‹ Daftar catatan</button>
        {view === 'tanya' ? <Ask onOpen={open} />
          : selected ? (
            <Editor key={selected} note={current} onSaved={async (n) => { await load(); setSelected(n.id); }} onDeleted={async () => { setSelected(null); await load(); setHits(null); setQ(''); }} />
          ) : (
            <div className="placeholder">
              <p>Pilih catatan di daftar, atau tulis yang baru.</p>
              <p className="muted">Setiap catatan hanya bisa dibaca oleh akunmu.</p>
            </div>
          )}
      </main>
    </div>
  );
}
