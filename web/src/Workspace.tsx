import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, type Hit, type Note, type User } from './api';
const Editor = lazy(() => import('./Editor'));
import Ask, { type Turn } from './Ask';
import Settings from './Settings';
import { Compose, Folder, Gear, Notes, Plus, Search, Sparkle, Wifi, Check, Close } from './icons';
import { Logo } from './Logo';
import { CACHE_KEY, group, preview, shortDate } from './util';
import { ProgressiveBlur } from './Glass';
const HEAD_BLUR = [2, 8];

type Tab = 'notes' | 'ask' | 'account';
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


// Header: judul + tombol. Tombol cari mengembang menjadi kolom input (transisi lebar), bukan input yang selalu terbuka.
function SearchHeader({ title, q, setQ, onCompose, signal, inputRef }: { title: string; q: string; setQ: (v: string) => void; onCompose?: () => void; signal: number; inputRef: React.RefObject<HTMLInputElement | null> }) {
  const [open, setOpen] = useState(false);
  const show = open || !!q;
  const openIt = useCallback(() => { setOpen(true); setTimeout(() => inputRef.current?.focus(), 60); }, [inputRef]);
  useEffect(() => { if (signal) openIt(); }, [signal, openIt]);
  const close = () => { setQ(''); setOpen(false); inputRef.current?.blur(); };
  return (
    <div className={`headrow phead ${show ? 'open' : ''}`}>
      <ProgressiveBlur edge="top" size="calc(100% + 22px)" layers={HEAD_BLUR} />
      <h1 className="large">{title}</h1>
      {onCompose && <button className="icon-btn round solid" onClick={onCompose} aria-label="Tulis catatan baru" title="Catatan baru (N)" tabIndex={show ? -1 : 0}><Compose /></button>}
      <form className="sfield" role="search" onSubmit={(e) => e.preventDefault()}>
        <button type="button" className="sbtn" aria-label="Cari berdasarkan arti" aria-expanded={show} onClick={() => (show ? inputRef.current?.focus() : openIt())}><Search size={20} /></button>
        <label className="sr" htmlFor="q">Cari berdasarkan arti</label>
        <input id="q" ref={inputRef} type="search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && close()} placeholder="Cari berdasarkan arti" tabIndex={show ? 0 : -1} enterKeyHint="search" />
        <button type="button" className="scancel" onClick={close} tabIndex={show ? 0 : -1} aria-label="Tutup pencarian"><Close /></button>
      </form>
    </div>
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
  const [accountView, setAccountView] = useState<'profile' | 'settings'>('profile');
  const [focusSig, setFocusSig] = useState(0);
  const [dbg, setDbg] = useState('');
  const [kb, setKb] = useState(false); // keyboard layar tampil (kolom teks sedang difokus)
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

  // Keyboard layar (ponsel): sembunyikan navigasi, biarkan hanya input yang tampil. Tinggi keyboard juga
  // dipakai untuk menempelkan composer/bilah format di atasnya pada browser yang tidak mengecilkan layar.
  useEffect(() => {
    if (!phone) { setKb(false); return; }
    let t = 0;
    const typing = (e: EventTarget | null) => { const el = e as HTMLElement | null; return !!el && ((/^(INPUT|TEXTAREA)$/.test(el.tagName) && !/^(checkbox|radio|file|button|submit)$/.test((el as HTMLInputElement).type)) || el.isContentEditable); };
    const on = (e: FocusEvent) => { if (typing(e.target)) { clearTimeout(t); setKb(true); } };
    const off = () => { clearTimeout(t); t = window.setTimeout(() => setKb(typing(document.activeElement)), 120); };
    const vv = window.visualViewport;
    const debug = new URLSearchParams(location.search).has('debug');
    const size = () => { const h = vv ? Math.max(0, document.documentElement.clientHeight - vv.height - vv.offsetTop) : 0; if (debug) { const sh = document.querySelector('.shell') as HTMLElement | null; setDbg(`inner ${innerHeight} client ${document.documentElement.clientHeight}\nvv ${Math.round(vv?.height ?? 0)} top ${Math.round(vv?.offsetTop ?? 0)}\nshell ${Math.round(sh?.getBoundingClientRect().height ?? 0)} scrollTop ${sh?.scrollTop ?? 0}\nkb ${Math.round(h)} sab ${getComputedStyle(document.documentElement).getPropertyValue('--sab')}`); } document.documentElement.style.setProperty('--kb', h + 'px'); if (h > 120) setKb(true); };
    document.addEventListener('focusin', on); document.addEventListener('focusout', off);
    vv?.addEventListener('resize', size); vv?.addEventListener('scroll', size); size();
    return () => { document.removeEventListener('focusin', on); document.removeEventListener('focusout', off); vv?.removeEventListener('resize', size); vv?.removeEventListener('scroll', size); document.documentElement.style.removeProperty('--kb'); clearTimeout(t); };
  }, [phone]);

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
      if (/INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.isContentEditable || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'n') { e.preventDefault(); compose(); }
      if (e.key === '/') { e.preventDefault(); setTab('notes'); setFocusSig((n) => n + 1); }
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
  const title = folder ?? 'Catatan';
  const current = selected && selected !== 'new' ? notes.find((n) => n.id === selected) : undefined;
  const doInstall = async () => { install.prompt(); await install.userChoice; setInstall(null); };

  const editor = selected !== null && (
    <Suspense fallback={<div className="boot"><span className="spinner" aria-hidden="true" /></div>}><Editor key={editorKey} note={current} subjects={subjects.map(([s]) => s)} defaultSubject={folder ?? ''}
      onBack={phone ? closeNote : undefined}
      onSaved={(n, created) => { setNotes((p) => (created ? [n, ...p] : p.map((x) => (x.id === n.id ? n : x)))); if (created) setSelected(n.id); setHits(null); load(); }}
      onDeleted={() => { setHits(null); setQ(''); load(); closeNote(); }} /></Suspense>
  );
  const settings = <Settings view={phone ? 'all' : accountView} user={user} count={notes.length} standalone={standalone} canInstall={!!install} onInstall={doInstall} onLogout={onLogout} />;
  const askView = <Ask thread={thread} setThread={setThread} onOpen={openNote} notes={sorted} />;

  const chips = (
    <div className="fchips" role="group" aria-label="Filter folder">
      <button className={`fchip ${folder === null ? 'on' : ''}`} onClick={() => setFolder(null)}>Semua</button>
      {subjects.map(([s, c]) => <button key={s} className={`fchip ${folder === s ? 'on' : ''}`} onClick={() => setFolder(folder === s ? null : s)}>{s}<small>{c}</small></button>)}
    </div>
  );
  const status = <p className="status" role="status" aria-live="polite">{searching ? 'Mencari…' : searchError || (hits ? `${hits.length} catatan cocok` : '')}</p>;
  const emptyState = (
    <div className="empty">
      {hits ? <><p><b>Tidak ada yang cukup mirip</b></p><p>Tidak ada catatanmu yang berkaitan dengan “{q}”. Coba kata lain, atau tulis catatan tentang topik itu.</p></>
        : <><p><b>Belum ada catatan</b></p><p>Mulai dari ringkasan materi hari ini. Cukup beberapa kalimat.</p>{selected === null && <button className="cta small" onClick={compose}>Tulis catatan pertama</button>}</>}
    </div>
  );
  const body: ReactNode = loading && notes.length === 0 ? <p className="muted pad"><span className="spinner" aria-hidden="true" />Memuat catatan…</p>
    : loadError && notes.length === 0 ? <p className="error pad" role="alert">{loadError} <button className="link" onClick={load}>Coba lagi</button></p>
    : listed.length === 0 ? emptyState
    : <Sections items={listed} hits={!!hits} selected={selected} onOpen={openNote} />;

  const banner = offline && <div className="offline" role="status"><Wifi /> Offline. Menampilkan salinan terakhir; perubahan disimpan saat tersambung.</div>;

  /* ---------------- Ponsel: tab bar bawah + FAB ---------------- */
  if (phone) {
    const tabs: [Tab, string, ReactNode][] = [['notes', 'Catatan', <Notes />], ['ask', 'Tanya', <Sparkle />], ['account', 'Akun', <Gear />]];
    return (
      <div className={`shell phone ${kb ? 'kb' : ''}`}>
        {dbg && <div className="kbdebug">{dbg}</div>}
        {banner}
        <div className="tabview" inert={selected !== null ? true : undefined}
          onScrollCapture={(e) => { const y = (e.target as HTMLElement).scrollTop; if (Math.abs(y - lastY.current) < 12) return; setCompact(y > lastY.current && y > 60); lastY.current = y; }}>
          {tab === 'notes' && (
            <div className="scroll">
              <SearchHeader title={title} q={q} setQ={setQ} signal={focusSig} inputRef={searchRef} />
              {status}
              {!hits && chips}
              {body}
              <div className="spacer big" />
            </div>
          )}
          {tab === 'ask' && <div className="askwrap">{askView}</div>}
          {tab === 'account' && settings}
        </div>
        <ProgressiveBlur edge="bottom" size="calc(var(--sab) + 96px)" />
        {tab === 'notes' && selected === null && <button className={`fab glass ${compact ? 'compact' : ''}`} onClick={compose} aria-label="Tulis catatan baru"><Plus /></button>}
        <nav className={`tabbar glass ${compact ? 'compact' : ''} ${selected !== null ? 'hide' : ''}`} aria-label="Navigasi utama" inert={selected !== null ? true : undefined}>
          <span className="pill" style={{ transform: `translateX(${tabs.findIndex(([t]) => t === tab) * 100}%)` }} aria-hidden="true" />
          {tabs.map(([t, label, icon]) => (
            <button key={t} className={`tab-btn ${tab === t ? 'on' : ''}`} aria-current={tab === t ? 'page' : undefined} onClick={() => { setTab(t); setCompact(false); }}>{icon}<span>{label}</span></button>
          ))}
        </nav>
        <div className={`detail-overlay ${selected !== null ? 'open' : ''}`} inert={selected === null ? true : undefined}>{editor}</div>
      </div>
    );
  }

  /* ---------------- Tablet (rail) dan desktop (sidebar) ---------------- */
  const wideTitle = tab === 'ask' || tab === 'account' ? 'Catatan' : title;
  const goAccount = (v: 'profile' | 'settings') => { setAccountView(v); setTab('account'); };
  const go = (t: Tab, f: string | null = null) => { setTab(t); if (t === 'notes') { setFolder(f); setQ(''); } };
  return (
    <div className={`shell wide ${layout}`}>
      {banner}
      {layout === 'desktop' ? (
        <nav className="nav side" aria-label="Navigasi utama">
          <div className="brand"><Logo size={30} intro /></div>
          <div className="scroll">
            <h2 className="gh">Catatan</h2>
            <div className="group list-group">
              <button className={`row ${tab === 'notes' && folder === null ? 'sel' : ''}`} onClick={() => go('notes')}><span className="ico"><Notes /></span><span className="grow">Semua Catatan</span><span className="count">{notes.length}</span></button>
              {subjects.map(([s, c]) => <button key={s} className={`row ${tab === 'notes' && folder === s ? 'sel' : ''}`} onClick={() => go('notes', s)}><span className="ico"><Folder /></span><span className="grow">{s}</span><span className="count">{c}</span></button>)}
            </div>
            <h2 className="gh">Pintar</h2>
            <div className="group list-group"><button className={`row ${tab === 'ask' ? 'sel' : ''}`} onClick={() => go('ask')}><span className="ico"><Sparkle /></span><span className="grow">Tanya Catatan</span></button></div>
          </div>
          <div className="sidefoot">
            <button className={`profile-pill ${tab === 'account' && accountView === 'profile' ? 'sel' : ''}`} onClick={() => goAccount('profile')} aria-label={`Profil ${user.name}`}>
              <span className="avatar" aria-hidden="true">{user.name.slice(0, 1).toUpperCase()}</span>
              <span className="grow"><b>{user.name}</b><small>{user.email}</small></span>
            </button>
            <button className={`gear-btn ${tab === 'account' && accountView === 'settings' ? 'sel' : ''}`} onClick={() => goAccount('settings')} aria-label="Pengaturan" title="Pengaturan"><Gear /></button>
          </div>
          <p className="keys"><kbd>N</kbd> catatan baru · <kbd>/</kbd> cari</p>
        </nav>
      ) : (
        <nav className="nav rail" aria-label="Navigasi utama">
          <div className="rail-logo"><Logo size={40} expanded={false} /></div>
          {([['notes', 'Catatan', <Notes />], ['ask', 'Tanya', <Sparkle />]] as [Tab, string, ReactNode][]).map(([t, l, i]) => (
            <button key={t} className={`rail-btn ${tab === t ? 'on' : ''}`} aria-current={tab === t ? 'page' : undefined} onClick={() => go(t)}>{i}<span>{l}</span></button>
          ))}
          <div className="rail-foot">
            <button className={`rail-avatar ${tab === 'account' && accountView === 'profile' ? 'on' : ''}`} onClick={() => goAccount('profile')} aria-label={`Profil ${user.name}`}><span className="avatar" aria-hidden="true">{user.name.slice(0, 1).toUpperCase()}</span></button>
            <button className={`rail-gear ${tab === 'account' && accountView === 'settings' ? 'on' : ''}`} onClick={() => goAccount('settings')} aria-label="Pengaturan"><Gear /></button>
          </div>
        </nav>
      )}

      <section className="listpane" aria-label="Daftar catatan">
        <div className="scroll">
          <SearchHeader title={wideTitle} q={q} setQ={setQ} onCompose={compose} signal={focusSig} inputRef={searchRef} />
          {status}
          {layout === 'tablet' && !hits && chips}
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
