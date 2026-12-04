import { useEffect, useRef, useState } from 'react';
// Teks judul dengan transisi saat berganti: teks lama naik dan memudar, teks baru naik masuk dari bawah.
export function AnimTitle({ text, className = '' }: { text: string; className?: string }) {
  const [cur, setCur] = useState(text);
  const [prev, setPrev] = useState<string | null>(null);
  const last = useRef(text);
  useEffect(() => {
    if (text === last.current) return;
    setPrev(last.current); setCur(text); last.current = text;
    const t = setTimeout(() => setPrev(null), 450);
    return () => clearTimeout(t);
  }, [text]);
  return (
    <span className={`atitle ${className}`}>
      {prev ? <span key={`p-${prev}`} className="at-out" aria-hidden="true">{prev}</span> : null}
      <span key={cur} className={prev !== null ? 'at-in' : ''}>{cur}</span>
    </span>
  );
}
