import { useState } from 'react';
import type { User } from './api';
import { ACCENTS, applyAccent, applySize, applyTheme, getAccent, getSize, getTheme, type Accent, type TextSize, type Theme } from './prefs';
import { ProgressiveBlur } from './Glass';
import { Chart, Check, Download, Out, Shield, Trash } from './icons';

type Props = { view?: 'all' | 'profile' | 'settings'; user: User; count: number; standalone: boolean; canInstall: boolean; onInstall: () => void; onLogout: () => void };
function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="segmented compact" role="radiogroup" aria-label={label}>
      {options.map(([v, t]) => <button key={v} type="button" role="radio" aria-checked={value === v} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>{t}</button>)}
    </div>
  );
}

export default function Settings({ view = 'all', user, count, standalone, canInstall, onInstall, onLogout }: Props) {
  const [theme, setTheme] = useState<Theme>(getTheme);
  const [size, setSize] = useState<TextSize>(getSize);
  const [accent, setAccent] = useState<Accent>(getAccent);
  const [sheet, setSheet] = useState(false);
  const [cleared, setCleared] = useState(false);
  const ios = /iPhone|iPad/.test(navigator.userAgent);
  return (
    <div className="settings scroll">
      <div className="phead"><ProgressiveBlur edge="top" size="calc(100% + 22px)" layers={[2, 8]} /><h1 className="large">{view === 'settings' ? 'Pengaturan' : 'Akun'}</h1></div>
      {view !== 'settings' && <>
      <div className="group profile">
        <span className="avatar big" aria-hidden="true">{user.name.slice(0, 1).toUpperCase()}</span>
        <span className="grow"><b>{user.name}</b><small>{user.email}</small></span>
      </div>
      <p className="foot">{count} catatan tersimpan di akun ini.</p>
      </>}

      {view !== 'profile' && <>
      <h2 className="gh">Tampilan</h2>
      <div className="group">
        <div className="setrow"><span>Tema</span><Seg label="Tema" value={theme} onChange={(v) => { setTheme(v); applyTheme(v); }} options={[['system', 'Otomatis'], ['light', 'Terang'], ['dark', 'Gelap']]} /></div>
        <div className="setrow col"><span>Warna aksen</span>
          <div className="swatches" role="radiogroup" aria-label="Warna aksen">
            {ACCENTS.map((a) => (
              <button key={a.id} type="button" role="radio" aria-checked={accent === a.id} aria-label={a.name} title={a.name} className={`sw ${accent === a.id ? 'on' : ''}`}
                onClick={() => { setAccent(a.id); applyAccent(a.id); }}>
                <i className={a.hex ? '' : 'mono'} style={a.hex ? { background: a.hex } : undefined} />
              </button>
            ))}
          </div>
        </div>
        <div className="setrow"><span>Ukuran teks catatan</span><Seg label="Ukuran teks" value={size} onChange={(v) => { setSize(v); applySize(v); }} options={[['S', 'Kecil'], ['M', 'Sedang'], ['L', 'Besar']]} /></div>
        <div className="setrow preview"><p style={{ fontSize: 'var(--note-size)' }}>Contoh teks catatan: mitokondria menghasilkan energi bagi sel.</p></div>
      </div>

      <h2 className="gh">Aplikasi</h2>
      <div className="group">
        {standalone ? <div className="row static"><span className="ico"><Check /></span><span className="grow">Sudah terpasang di perangkat ini</span></div>
          : canInstall ? <button className="row" onClick={onInstall}><span className="ico"><Download /></span><span className="grow">Pasang aplikasi<small>Buka dari layar utama, tanpa bilah browser</small></span><span className="chev" aria-hidden="true" /></button>
          : <div className="row static"><span className="ico"><Download /></span><span className="grow">Pasang aplikasi<small>{ios ? 'Ketuk Bagikan, lalu Tambah ke Layar Utama.' : 'Gunakan menu browser: Instal aplikasi.'}</small></span></div>}
        <button className="row" onClick={() => { localStorage.removeItem('cb.notes'); setCleared(true); }}><span className="ico"><Trash /></span><span className="grow">Hapus salinan offline<small>{cleared ? 'Salinan di perangkat ini sudah dihapus.' : 'Catatan di server tidak ikut terhapus.'}</small></span></button>
      </div>

      </>}

      {view !== 'settings' && <>
      <h2 className="gh">Privasi dan sistem</h2>
      <div className="group">
        <div className="row static"><span className="ico"><Shield /></span><span className="grow">Catatan hanya milikmu<small>Basis data memakai row-level security: akun lain tidak bisa membaca catatanmu.</small></span></div>
        <a className="row" href="#/monitor"><span className="ico"><Chart /></span><span className="grow">Monitoring API<small>Laju permintaan, latensi, dan CPU</small></span><span className="chev" aria-hidden="true" /></a>
      </div>

      <div className="group gap"><button className="row red center" onClick={() => setSheet(true)}><span className="ico"><Out /></span>Keluar</button></div>
      <p className="foot center">Catatan Belajar 2.0</p>
      </>}

      {sheet && (
        <div className="sheet-wrap" onClick={() => setSheet(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label="Keluar" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-group"><p>Keluar dari {user.email}? Salinan offline di perangkat ini ikut dihapus.</p><button className="destructive" onClick={onLogout} autoFocus>Keluar</button></div>
            <button className="sheet-cancel" onClick={() => setSheet(false)}>Batal</button>
          </div>
        </div>
      )}
    </div>
  );
}
