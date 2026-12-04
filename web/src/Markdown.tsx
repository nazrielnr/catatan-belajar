import { memo, type ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

// Tutup penanda Markdown yang belum selesai agar teks yang sedang mengalir tetap ter-render rapi.
export function heal(md: string): string {
  let s = md;
  if ((s.match(/```/g) ?? []).length % 2) s += '\n```';
  else {
    const noFence = s.replace(/```[\s\S]*?```/g, '');
    if ((noFence.match(/\*\*/g) ?? []).length % 2) s += '**';
    if ((noFence.replace(/\*\*/g, '').match(/`/g) ?? []).length % 2) s += '`';
  }
  return s;
}

type Props = { text: string; onCite?: (n: number) => void; streaming?: boolean };
function Md({ text, onCite, streaming }: Props) {
  // [1] -> tautan khusus yang dirender sebagai lencana sumber
  const src = heal(text).replace(/\[(\d{1,2})\](?!\()/g, '[$1](#cite-$1)');
  return (
    <div className={`md ${streaming ? 'streaming' : ''}`}>
      <ReactMarkdown remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children }: { href?: string; children?: ReactNode }) => {
            const m = href?.match(/^#cite-(\d+)$/);
            if (m) return <button type="button" className="cite" onClick={() => onCite?.(Number(m[1]))} aria-label={`Sumber ${m[1]}`}>{m[1]}</button>;
            return <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
          },
        }}>{src}</ReactMarkdown>
    </div>
  );
}
export default memo(Md);
