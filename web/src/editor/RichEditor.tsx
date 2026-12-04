import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useEditor, EditorContent, useEditorState } from '@tiptap/react';
import { BubbleMenu } from '@tiptap/react/menus';
import type { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { Markdown } from '@tiptap/markdown';
import Placeholder from '@tiptap/extension-placeholder';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import { api } from '../api';
import { AttachmentImage, prepareImage } from './image';
import { SlashCommand } from './slash';
import { Bold, Italic, Strike, InlineCode, LinkIcon, H1, H2, H3, Bullets, Numbers, Todo, Quote, CodeBlock, Divider, ImageIcon, Text, CopyIcon, Close } from '../icons';

type Props = { value: string; onChange: (md: string) => void; onBusy: (msg: string) => void; onError: (msg: string) => void };
type Act = { id: string; label: string; icon: ReactNode; active?: (e: Editor) => boolean; run: (e: Editor) => void };

const MARKS: Act[] = [
  { id: 'bold', label: 'Tebal', icon: <Bold />, active: (e) => e.isActive('bold'), run: (e) => e.chain().focus().toggleBold().run() },
  { id: 'italic', label: 'Miring', icon: <Italic />, active: (e) => e.isActive('italic'), run: (e) => e.chain().focus().toggleItalic().run() },
  { id: 'strike', label: 'Coret', icon: <Strike />, active: (e) => e.isActive('strike'), run: (e) => e.chain().focus().toggleStrike().run() },
  { id: 'code', label: 'Kode', icon: <InlineCode />, active: (e) => e.isActive('code'), run: (e) => e.chain().focus().toggleCode().run() },
];
const BLOCKS: Act[] = [
  { id: 'p', label: 'Teks', icon: <Text />, active: (e) => e.isActive('paragraph'), run: (e) => e.chain().focus().setParagraph().run() },
  { id: 'h1', label: 'Judul 1', icon: <H1 />, active: (e) => e.isActive('heading', { level: 1 }), run: (e) => e.chain().focus().toggleHeading({ level: 1 }).run() },
  { id: 'h2', label: 'Judul 2', icon: <H2 />, active: (e) => e.isActive('heading', { level: 2 }), run: (e) => e.chain().focus().toggleHeading({ level: 2 }).run() },
  { id: 'h3', label: 'Judul 3', icon: <H3 />, active: (e) => e.isActive('heading', { level: 3 }), run: (e) => e.chain().focus().toggleHeading({ level: 3 }).run() },
  { id: 'ul', label: 'Daftar poin', icon: <Bullets />, active: (e) => e.isActive('bulletList'), run: (e) => e.chain().focus().toggleBulletList().run() },
  { id: 'ol', label: 'Daftar nomor', icon: <Numbers />, active: (e) => e.isActive('orderedList'), run: (e) => e.chain().focus().toggleOrderedList().run() },
  { id: 'todo', label: 'Daftar tugas', icon: <Todo />, active: (e) => e.isActive('taskList'), run: (e) => e.chain().focus().toggleTaskList().run() },
  { id: 'quote', label: 'Kutipan', icon: <Quote />, active: (e) => e.isActive('blockquote'), run: (e) => e.chain().focus().toggleBlockquote().run() },
  { id: 'pre', label: 'Blok kode', icon: <CodeBlock />, active: (e) => e.isActive('codeBlock'), run: (e) => e.chain().focus().toggleCodeBlock().run() },
  { id: 'hr', label: 'Garis pemisah', icon: <Divider />, run: (e) => e.chain().focus().setHorizontalRule().run() },
];

// Prop BubbleMenu harus stabil (objek baru tiap render mendaftar ulang plugin dan membuat loop render).
const BUBBLE_OPTIONS = { placement: 'top' as const, offset: 10, shift: { padding: 8 }, flip: true };
const bubbleShow = ({ editor: e, state }: { editor: Editor; state: { selection: { empty: boolean } } }) => e.isEditable && !state.selection.empty && !e.isActive('image') && !e.isActive('codeBlock');

export default function RichEditor({ value, onChange, onBusy, onError }: Props) {
  const file = useRef<HTMLInputElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [linkMode, setLinkMode] = useState(false);
  const [href, setHref] = useState('');
  const [focused, setFocused] = useState(false);
  const cbs = useRef({ onChange, onBusy, onError }); cbs.current = { onChange, onBusy, onError };
  const edRef = useRef<Editor | null>(null);

  const insertFiles = useCallback(async (files: File[]) => {
    const e = edRef.current; if (!e) return;
    for (const f of files.filter((x) => /^image\/(png|jpeg|webp|gif)$/.test(x.type))) {
      cbs.current.onBusy('Mengunggah gambar…');
      try {
        const { id } = await api.upload(await prepareImage(f));
        e.chain().focus().setImage({ src: `attachment:${id}`, alt: f.name.replace(/\.[^.]+$/, '') }).run();
      } catch (err) { cbs.current.onError((err as Error).message); }
      finally { cbs.current.onBusy(''); }
    }
  }, []);
  const pickImage = useCallback(() => file.current?.click(), []);

  // Opsi editor harus stabil: objek baru tiap render membuat Tiptap mengonfigurasi ulang dan memicu loop render.
  const extensions = useMemo(() => [
    StarterKit.configure({ link: { openOnClick: false, autolink: true, HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' } } }),
    Markdown, AttachmentImage.configure({ inline: false }),
    TaskList, TaskItem.configure({ nested: true }),
    Placeholder.configure({ placeholder: 'Ketik “/” untuk perintah, atau mulai menulis…' }),
    SlashCommand(() => pickImage()),
  ], [pickImage]);
  const editorProps = useMemo(() => ({
    attributes: { class: 'prose', 'aria-label': 'Isi catatan', role: 'textbox', 'aria-multiline': 'true' },
    handlePaste: (_v: unknown, ev: ClipboardEvent) => { const fs = [...(ev.clipboardData?.files ?? [])]; if (fs.some((f) => f.type.startsWith('image/'))) { ev.preventDefault(); insertFiles(fs); return true; } return false; },
    handleDrop: (_v: unknown, ev: DragEvent) => { const fs = [...(ev.dataTransfer?.files ?? [])]; if (fs.some((f) => f.type.startsWith('image/'))) { ev.preventDefault(); insertFiles(fs); return true; } return false; },
  }), [insertFiles]);
  const initial = useRef(value);
  const editor = useEditor({
    extensions, editorProps, content: initial.current, contentType: 'markdown',
    onUpdate: ({ editor }) => cbs.current.onChange(editor.getMarkdown()),
    onFocus: () => setFocused(true), onBlur: () => setFocused(false),
  });
  useEffect(() => { edRef.current = editor; }, [editor]);

  // Menu klik kanan
  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    const k = (e: KeyboardEvent) => e.key === 'Escape' && close();
    addEventListener('pointerdown', close); addEventListener('keydown', k); addEventListener('scroll', close, true); addEventListener('resize', close);
    return () => { removeEventListener('pointerdown', close); removeEventListener('keydown', k); removeEventListener('scroll', close, true); removeEventListener('resize', close); };
  }, [menu]);

  const st = useEditorState({ editor, selector: (s) => ({ sel: s.editor ? !s.editor.state.selection.empty : false, v: s.editor?.state.doc.content.size ?? 0, a: s.transactionNumber }) });
  void st;
  if (!editor) return <div className="prose-wrap" />;

  const doLink = () => {
    const url = href.trim();
    if (!url) editor.chain().focus().unsetLink().run();
    else editor.chain().focus().extendMarkRange('link').setLink({ href: /^(https?:|mailto:)/.test(url) ? url : 'https://' + url }).run();
    setLinkMode(false); setHref('');
  };
  const Btn = ({ a, onDown }: { a: Act; onDown?: () => void }) => (
    <button type="button" className={`fmt ${a.active?.(editor) ? 'on' : ''}`} aria-label={a.label} title={a.label} aria-pressed={a.active ? a.active(editor) : undefined}
      onMouseDown={(e) => e.preventDefault()} onClick={() => { a.run(editor); onDown?.(); }}>{a.icon}</button>
  );
  const clip = async (cut: boolean) => {
    const t = editor.state.doc.textBetween(editor.state.selection.from, editor.state.selection.to, '\n');
    try { await navigator.clipboard.writeText(t); if (cut) editor.chain().focus().deleteSelection().run(); } catch { document.execCommand(cut ? 'cut' : 'copy'); }
  };
  const paste = async () => { try { editor.chain().focus().insertContent(await navigator.clipboard.readText()).run(); } catch { cbs.current.onError('Izinkan akses papan klip, atau tempel dengan Ctrl/Cmd+V.'); } };
  const hasSel = !editor.state.selection.empty;

  return (
    <div className="prose-wrap" ref={wrap}
      onContextMenu={(e) => { e.preventDefault(); const w = 232, h = 420; setMenu({ x: Math.min(e.clientX, innerWidth - w - 8), y: Math.max(8, Math.min(e.clientY, innerHeight - h - 8)) }); }}>
      <BubbleMenu editor={editor} options={BUBBLE_OPTIONS} shouldShow={bubbleShow}>
        <div className="bubble-menu glass" role="toolbar" aria-label="Format teks" onMouseDown={(e) => { if ((e.target as HTMLElement).tagName !== 'INPUT') e.preventDefault(); }}>
          {linkMode ? (
            <form className="linkform" onSubmit={(e) => { e.preventDefault(); doLink(); }}>
              <input autoFocus value={href} onChange={(e) => setHref(e.target.value)} placeholder="Tempel alamat tautan" aria-label="Alamat tautan" />
              <button type="submit" className="fmt wide">Terapkan</button>
              <button type="button" className="fmt" aria-label="Batal" onClick={() => setLinkMode(false)}><Close /></button>
            </form>
          ) : (<>
            {MARKS.map((a) => <Btn key={a.id} a={a} />)}
            <button type="button" className={`fmt ${editor.isActive('link') ? 'on' : ''}`} aria-label="Tautan" title="Tautan" onClick={() => { setHref(editor.getAttributes('link').href ?? ''); setLinkMode(true); }}><LinkIcon /></button>
            <span className="sepv" />
            {BLOCKS.filter((b) => ['h1', 'h2', 'ul', 'todo'].includes(b.id)).map((a) => <Btn key={a.id} a={a} />)}
          </>)}
        </div>
      </BubbleMenu>

      <EditorContent editor={editor} />
      <input ref={file} type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden onChange={(e) => { insertFiles([...(e.target.files ?? [])]); e.target.value = ''; }} />

      {/* Bilah format untuk layar sentuh (atas keyboard) */}
      <div className={`fmtbar glass ${focused ? 'show' : ''}`} role="toolbar" aria-label="Format teks" onMouseDown={(e) => e.preventDefault()}>
        {[...MARKS.slice(0, 3), ...BLOCKS.filter((b) => ['h1', 'h2', 'ul', 'todo', 'quote'].includes(b.id))].map((a) => <Btn key={a.id} a={a} />)}
        <button type="button" className="fmt" aria-label="Sisipkan gambar" onClick={pickImage}><ImageIcon /></button>
      </div>

      {menu && (
        <div className="ctx glass" style={{ left: menu.x, top: menu.y }} role="menu" aria-label="Menu catatan" onPointerDown={(e) => e.stopPropagation()}>
          {hasSel && (<>
            <div className="ctx-row">{MARKS.map((a) => <Btn key={a.id} a={a} onDown={() => setMenu(null)} />)}
              <button type="button" className="fmt" aria-label="Tautan" onMouseDown={(e) => e.preventDefault()} onClick={() => { setMenu(null); setHref(editor.getAttributes('link').href ?? ''); setLinkMode(true); }}><LinkIcon /></button></div>
            <div className="ctx-sep" />
          </>)}
          <p className="ctx-h">Ubah jadi</p>
          {BLOCKS.map((a) => (
            <button key={a.id} role="menuitem" className={`ctx-item ${a.active?.(editor) ? 'on' : ''}`} onMouseDown={(e) => e.preventDefault()} onClick={() => { a.run(editor); setMenu(null); }}>{a.icon}<span>{a.label}</span></button>
          ))}
          <div className="ctx-sep" />
          <button role="menuitem" className="ctx-item" onMouseDown={(e) => e.preventDefault()} onClick={() => { setMenu(null); pickImage(); }}><ImageIcon /><span>Sisipkan gambar…</span></button>
          {hasSel && <button role="menuitem" className="ctx-item" onMouseDown={(e) => e.preventDefault()} onClick={() => { clip(false); setMenu(null); }}><CopyIcon /><span>Salin</span></button>}
          {hasSel && <button role="menuitem" className="ctx-item" onMouseDown={(e) => e.preventDefault()} onClick={() => { clip(true); setMenu(null); }}><span className="gap" /><span>Potong</span></button>}
          <button role="menuitem" className="ctx-item" onMouseDown={(e) => e.preventDefault()} onClick={() => { paste(); setMenu(null); }}><span className="gap" /><span>Tempel</span></button>
        </div>
      )}
    </div>
  );
}
