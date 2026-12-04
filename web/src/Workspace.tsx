import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, type Hit, type Note, type User } from './api';
import Editor from './Editor';
import Ask, { type Turn } from './Ask';
import Settings from './Settings';
import { AppIcon, Compose, Folder, Gear, Notes, Plus, Search, Sparkle, Wifi, Check } from './icons';
import { CACHE_KEY, group, preview, shortDate } from './util';
import { ProgressiveBlur } from './Glass';

type Tab = 'notes' | 'search' | 'ask' | 'account';
type Layout = 'phone' | 'tablet' | 'desktop';
const layoutNow = (): Layout => (innerWidth < 700 ? 'phone' : innerWidth < 1100 ? 'tablet' : 'desktop');
const useLayout = () => {
  const [l, setL] = useState(layoutNow);
  useEffect(() => { const f = () => setL(layoutNow()); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  return l;
};
const readCache = (): Note[] => { try { return JSON.parse(localStorage.getItem(CACHE_KEY) ?? '[]'); } catch { return []; } };
type Item = Note & { score?: number };

function Sections({ items, hits, selected, onOpen }: { items: Item[]; hits: boolean; selected: string | null; onOpen: (id: string) => void }) {
  const sections = hits ? [{ title: 'Paling Mirip', items }] : group(items);
  return (
    <>
      {sections.map((s) => (
        <div key={s.title}>
          <h2 className="gh">{s.title}</h2>
          <ul className="group list-group notes">
            {s.items.map((n) => (
              <li key={n.id}>
                <button className={`row note ${selected === n.id ? 'sel' : ''}`} onClick={() => onOpen(n.id)}>
                  <span className="grow">
                    <span className="nt">{n.title}</span>
                    <span className="nm"><span className="when">{n.score !== undefined ? `${Math.round(n.score * 100)}%` : shortDate(n.updated_at)}</span><span className="pv">{preview(n.content)}</span></span>
                    {n.subject && <span className="nf"><Folder />{n.subject}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}

export default function Workspace({ user, onLogout }: { user: User; onLogout: () => void }) {
  const layout = useLayout();
  const phone = layout === 'phone';
  const [notes, setNotes] = useState<Note[]>(readCache);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(!navigator.onLine);
  const [loadError, setLoadError] = useState('');
  const [tab, setTab] = useState<Tab>('notes');
  const [folder, setFolder] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [editorKey, setEditorKey] = useState('');
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [thread, setThread] = useState<Turn[]>([]);
  const [install, setInstall] = useState<any>(null);
  const [standalone] = useState(() => matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true);
  const searchRef = useRef<HTMLInputElement>(null);
  const [compact, setCompact] = useState(false); // tab bar mengecil saat digulir ke bawah
  const lastY = useRef(0);

  const load = useCallback(async () => {
    try { const n = await api.list(); setNotes(n); setLoadError(''); setOffline(false); localStorage.setItem(CACHE_KEY, JSON.stringify(n)); }
    catch (e) { setLoadError((e as Error).message); if ((e as any).status === 0) setOffline(true); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const on = () => { setOffline(false); load(); }, off = () => setOffline(true);
    const bip = (e: Event) => { e.preventDefault(); setInstall(e); };
    addEventListener('online', on); addEventListener('offline', off); addEventListener('beforeinstallprompt', bip);
    return () => { removeEventListener('online', on); removeEventListener('offline', off); removeEventListener('beforeinstallprompt', bip); };
  }, [load]);

  // Ponsel: editor tampil sebagai layar yang di-push; tombol/gestur kembali menutupnya.
  useEffect(() => { const pop = () => setSelected(null); addEventListener('popstate', pop); return () => removeEventListener('popstate', pop); }, []);
  const closeNote = () => { if (phone && history.state?.cb) history.back(); else setSelected(null); };
  const reveal = () => { if (phone && selected === null) history.pushState({ cb: 1 }, ''); };
  const openNote = (id: string) => { reveal(); setSelected(id); setEditorKey(id); if (!phone) setTab('notes'); };
  const compose = useCallback(() => { if (phone && selected === null) history.pushState({ cb: 1 }, ''); setSelected('new'); setEditorKey('new-' + Date.now()); if (!phone) setTab('notes'); }, [phone, selected]);
  useEffect(() => { if (new URLSearchParams(location.search).has('baru')) { compose(); history.replaceState(history.state, '', '/'); } }, []); // eslint-disable-line

  // Pintasan keyboard (desktop/tablet dengan keyboard): N = catatan baru, / = cari.
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (/INPUT|TEXTAREA|SELECT/.test(t.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'n') { e.preventDefault(); compose(); }
      if (e.key === '/') { e.preventDefault(); if (phone) setTab('search'); else setTab('notes'); setTimeout(() => searchRef.current?.focus(), 30); }
    };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, [compose, phone]);

  useEffect(() => {
    if (!q.trim()) { setHits(null); setSearchError(''); setSearching(false); return; }
    setSearching(true);
    const t = setTimeout(async () => {
      try { setHits(await api.search(q.trim())); setSearchError(''); } catch (e) { setSearchError((e as Error).message); }
      finally { setSearching(false); }
    }, 450);
    return () => clearTimeout(t);
  }, [q]);

  const subjects = useMemo(() => {
    const m = new Map<string, number>();
    notes.forEach((n) => n.subject && m.set(n.subject, (m.get(n.subject) ?? 0) + 1));
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0], 'id'));
  }, [notes]);
  const sorted = useMemo(() => [...notes].sort((a, b) => b.updated_at.localeCompare(a.updated_at)), [notes]);
  const inFolder = (n: Note) => folder === null || n.subject === folder;
  const listed: Item[] = hits ? hits.filter(inFolder) : sorted.filter(inFolder);
  const title = folder ?? 'Semua Catatan';
  const current = selected && selected !== 'new' ? notes.find((n) => n.id === selected) : undefined;
  const doInstall = async () => { install.prompt(); await install.userChoice; setInstall(null); };

  const editor = selected !== null && (
    <Editor key={editorKey} note={current} subjects={subjects.map(([s]) => s)} defaultSubject={folder ?? ''}
      onBack={phone ? closeNote : undefined}
      onSaved={(n, created) => { setNotes((p) => (created ? [n, ...p] : p.map((x) => (x.id === n.id ? n : x)))); if (created) setSelected(n.id); setHits(null); load(); }}
      onDeleted={() => { setHits(null); setQ(''); load(); closeNote(); }} />
  );
  const settings = <Settings user={user} count={notes.length} standalone={standalone} canInstall={!!install} onInstall={doInstall} onLogout={onLogout} />;
  const askView = <Ask thread={thread} setThread={setThread} onOpen={openNote} />;

  const chips = (
    <div className="fchips" role="group" aria-label="Filter folder">
      <button className={`fchip ${folder === null ? 'on' : ''}`} onClick={() => setFolder(null)}>Semua</button>
      {subjects.map(([s, c]) => <button key={s} className={`fchip ${folder === s ? 'on' : ''}`} onClick={() => setFolder(folder === s ? null : s)}>{s}<small>{c}</small></button>)}
    </div>
  );
  const searchBox = (autoFocus = false) => (
    <form className="searchbox" role="search" onSubmit={(e) => e.preventDefault()}>
      <Search />
      <label className="sr" htmlFor="q">Cari berdasarkan arti</label>
      <input id="q" ref={searchRef} type="search" value={q} autoFocus={autoFocus} onChange={(e) => setQ(e.target.value)} placeholder="Cari berdasarkan arti" enterKeyHint="search" />
    </form>
  );
  const status = <p className="status" role="status" aria-live="polite">{searching ? 'Mencari…' : searchError || (hits ? `${hits.length} catatan cocok` : '')}</p>;
  const emptyState = (
    <div className="empty">
      {hits ? <><p><b>Tidak ada yang cukup mirip</b></p><p>Tidak ada catatanmu yang berkaitan dengan “{q}”. Coba kata lain, atau tulis catatan tentang topik itu.</p></>
        : <><p><b>Belum ada catatan</b></p><p>Mulai dari ringkasan materi hari ini. Cukup beberapa kalimat.</p><button className="cta small" onClick={compose}>Tulis catatan pertama</button></>}
    </div>
  );
  const body: ReactNode = loading && notes.length === 0 ? <p className="muted pad"><span className="spinner" aria-hidden="true" />Memuat catatan…</p>
    : loadError && notes.length === 0 ? <p className="error pad" role="alert">{loadError} <button className="link" onClick={load}>Coba lagi</button></p>
    : listed.length === 0 ? emptyState
    : <Sections items={listed} hits={!!hits} selected={selected} onOpen={openNote} />;

  const banner = offline && <div className="offline" role="status"><Wifi /> Offline. Menampilkan salinan terakhir; perubahan disimpan saat tersambung.</div>;

  /* ---------------- Ponsel: tab bar bawah + FAB ---------------- */
  if (phone) {
    const tabs: [Tab, string, ReactNode][] = [['notes', 'Catatan', <Notes />], ['search', 'Cari', <Search size={24} />], ['ask', 'Tanya', <Sparkle />], ['account', 'Akun', <Gear />]];
    return (
      <div className="shell phone">
        {banner}
        <div className="tabview" inert={selected !== null ? true : undefined}
          onScrollCapture={(e) => { const y = (e.target as HTMLElement).scrollTop; if (Math.abs(y - lastY.current) < 12) return; setCompact(y > lastY.current && y > 60); lastY.current = y; }}>
          {tab === 'notes' && (
            <div className="scroll">
              <h1 className="large">{title}</h1>
              {chips}
              {body}
              <div className="spacer big" />
            </div>
          )}
          {tab === 'search' && (
            <div className="scroll">
              <h1 className="large">Cari</h1>
              {searchBox(true)}{status}
              {!q.trim() ? <div className="empty tip"><p><b>Cari berdasarkan arti</b></p><p>Tidak perlu kata yang persis sama. Coba tulis “bagaimana sel menghasilkan tenaga”.</p></div>
                : hits && hits.length === 0 ? emptyState : hits && <Sections items={hits} hits selected={selected} onOpen={openNote} />}
              <div className="spacer big" />
            </div>
          )}
          {tab === 'ask' && <div className="askwrap"><h1 className="large pagehead">Tanya</h1>{askView}</div>}
          {tab === 'account' && settings}
        </div>
        <ProgressiveBlur edge="top" size="calc(var(--sat) + 10px)" />
        <ProgressiveBlur edge="bottom" size="calc(var(--sab) + 120px)" />
        {tab === 'notes' && selected === null && <button className={`fab glass ${compact ? 'compact' : ''}`} onClick={compose} aria-label="Tulis catatan baru"><Plus /></button>}
        <nav className={`tabbar glass ${compact ? 'compact' : ''} ${selected !== null ? 'hide' : ''}`} aria-label="Navigasi utama" inert={selected !== null ? true : undefined}>
          <span className="pill" style={{ transform: `translateX(${tabs.findIndex(([t]) => t === tab) * 100}%)` }} aria-hidden="true" />
          {tabs.map(([t, label, icon]) => (
            <button key={t} className={`tab-btn ${tab === t ? 'on' : ''}`} aria-current={tab === t ? 'page' : undefined} onClick={() => { setTab(t); setCompact(false); if (t === 'search') setTimeout(() => searchRef.current?.focus(), 30); }}>{icon}<span>{label}</span></button>
          ))}
        </nav>
        <div className={`detail-overlay ${selected !== null ? 'open' : ''}`} inert={selected === null ? true : undefined}>{editor}</div>
      </div>
    );
  }

  /* ---------------- Tablet (rail) dan desktop (sidebar) ---------------- */
  const wideTitle = tab === 'ask' || tab === 'account' ? 'Semua Catatan' : title;
  const go = (t: Tab, f: string | null = null) => { setTab(t); if (t === 'notes') { setFolder(f); setQ(''); } };
  return (
    <div className={`shell wide ${layout}`}>
      {banner}
      {layout === 'desktop' ? (
        <nav className="nav side" aria-label="Navigasi utama">
          <div className="brand"><AppIcon size={30} /><b>Catatan Belajar</b></div>
          <div className="scroll">
            <h2 className="gh">Catatan</h2>
            <div className="group list-group">
              <button className={`row ${tab === 'notes' && folder === null ? 'sel' : ''}`} onClick={() => go('notes')}><span className="ico"><Notes /></span><span className="grow">Semua Catatan</span><span className="count">{notes.length}</span></button>
              {subjects.map(([s, c]) => <button key={s} className={`row ${tab === 'notes' && folder === s ? 'sel' : ''}`} onClick={() => go('notes', s)}><span className="ico"><Folder /></span><span className="grow">{s}</span><span className="count">{c}</span></button>)}
            </div>
            <h2 className="gh">Pintar</h2>
            <div className="group list-group"><button className={`row ${tab === 'ask' ? 'sel' : ''}`} onClick={() => go('ask')}><span className="ico"><Sparkle /></span><span className="grow">Tanya Catatan</span></button></div>
          </div>
          <button className={`account-row ${tab === 'account' ? 'sel' : ''}`} onClick={() => go('account')} aria-label="Akun dan pengaturan">
            <span className="avatar" aria-hidden="true">{user.name.slice(0, 1).toUpperCase()}</span>
            <span className="grow"><b>{user.name}</b><small>Akun dan pengaturan</small></span><Gear />
          </button>
          <p className="keys"><kbd>N</kbd> catatan baru · <kbd>/</kbd> cari</p>
        </nav>
      ) : (
        <nav className="nav rail" aria-label="Navigasi utama">
          <AppIcon size={36} />
          {([['notes', 'Catatan', <Notes />], ['ask', 'Tanya', <Sparkle />]] as [Tab, string, ReactNode][]).map(([t, l, i]) => (
            <button key={t} className={`rail-btn ${tab === t ? 'on' : ''}`} aria-current={tab === t ? 'page' : undefined} onClick={() => go(t)}>{i}<span>{l}</span></button>
          ))}
          <button className={`rail-btn bottom ${tab === 'account' ? 'on' : ''}`} aria-current={tab === 'account' ? 'page' : undefined} onClick={() => go('account')}><Gear /><span>Akun</span></button>
        </nav>
      )}

      <section className="listpane" aria-label="Daftar catatan">
        <div className="listhead">
          <h1 className="large">{wideTitle}</h1>
          <button className="icon-btn filled" onClick={compose} aria-label="Tulis catatan baru" title="Catatan baru (N)"><Compose /></button>
        </div>
        <div className="scroll">
          {searchBox()}{status}
          {layout === 'tablet' && chips}
          {body}
        </div>
      </section>

      <main className="mainpane">
        {tab === 'ask' ? askView : tab === 'account' ? settings : editor || (
          <div className="placeholder"><Check /><p>Pilih catatan di daftar, atau tulis yang baru.</p><p className="muted">Setiap catatan hanya bisa dibaca oleh akunmu.</p></div>
        )}
      </main>
    </div>
  );
}
