import { useEffect, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { NoteEditIcon } from '@hugeicons/core-free-icons';
// Logo Catatan: lencana bundar berisi ikon kertas yang sedang ditulisi + nama. Lencana bisa berdiri sendiri (rail).

export function Mark({ size = 28 }: { size?: number }) {
  return (
    <span className="mark" style={{ width: size, height: size }} aria-hidden="true">
      <HugeiconsIcon icon={NoteEditIcon} size={Math.round(size * 0.58)} strokeWidth={1.7} />
    </span>
  );
}

// expanded=false: hanya lencana. expanded=true: lencana + "Catatan". size = tinggi teks (px), sama dengan judul header lain.
export function Logo({ size = 19, expanded = true, intro = false }: { size?: number; expanded?: boolean; intro?: boolean }) {
  const [open, setOpen] = useState(!intro && expanded);
  useEffect(() => { if (!intro) { setOpen(expanded); return; } const t = setTimeout(() => setOpen(expanded), 350); return () => clearTimeout(t); }, [intro, expanded]);
  return (
    <span className={`logo ${open ? 'expanded' : ''}`} style={{ fontSize: size }} role="img" aria-label="Catatan">
      <Mark size={Math.round(size * 1.6)} />
      <span className="logo-rest" aria-hidden="true"><b>Catatan</b></span>
    </span>
  );
}
export const Wordmark = Logo;
