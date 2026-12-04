import { Extension, type Editor, type Range } from '@tiptap/core';
import Suggestion from '@tiptap/suggestion';

export type SlashItem = { title: string; hint: string; glyph: string; keys: string; run: (e: Editor, r: Range) => void };
export const slashItems = (pickImage: () => void): SlashItem[] => [
  { title: 'Teks', hint: 'Paragraf biasa', glyph: 'T', keys: 'teks paragraf text', run: (e, r) => e.chain().focus().deleteRange(r).setParagraph().run() },
  { title: 'Judul 1', hint: 'Judul besar', glyph: 'H1', keys: 'judul heading h1 1', run: (e, r) => e.chain().focus().deleteRange(r).setHeading({ level: 1 }).run() },
  { title: 'Judul 2', hint: 'Judul sedang', glyph: 'H2', keys: 'judul heading h2 2', run: (e, r) => e.chain().focus().deleteRange(r).setHeading({ level: 2 }).run() },
  { title: 'Judul 3', hint: 'Judul kecil', glyph: 'H3', keys: 'judul heading h3 3', run: (e, r) => e.chain().focus().deleteRange(r).setHeading({ level: 3 }).run() },
  { title: 'Daftar poin', hint: 'Daftar dengan titik', glyph: '•', keys: 'daftar poin bullet list ul', run: (e, r) => e.chain().focus().deleteRange(r).toggleBulletList().run() },
  { title: 'Daftar nomor', hint: 'Daftar berurutan', glyph: '1.', keys: 'daftar nomor numbered list ol', run: (e, r) => e.chain().focus().deleteRange(r).toggleOrderedList().run() },
  { title: 'Daftar tugas', hint: 'Centang yang sudah selesai', glyph: '☐', keys: 'tugas todo checklist centang', run: (e, r) => e.chain().focus().deleteRange(r).toggleTaskList().run() },
  { title: 'Kutipan', hint: 'Tandai kutipan', glyph: '”', keys: 'kutipan quote', run: (e, r) => e.chain().focus().deleteRange(r).toggleBlockquote().run() },
  { title: 'Blok kode', hint: 'Teks monospasi', glyph: '</>', keys: 'kode code', run: (e, r) => e.chain().focus().deleteRange(r).toggleCodeBlock().run() },
  { title: 'Garis pemisah', hint: 'Pisahkan bagian', glyph: '—', keys: 'garis pemisah divider hr', run: (e, r) => e.chain().focus().deleteRange(r).setHorizontalRule().run() },
  { title: 'Gambar', hint: 'Unggah dari perangkat', glyph: '▣', keys: 'gambar image foto media', run: (e, r) => { e.chain().focus().deleteRange(r).run(); pickImage(); } },
];

// Popup perintah "/" berupa DOM biasa: mudah dipakai keyboard (panah + Enter) dan tidak butuh library tambahan.
export const SlashCommand = (pickImage: () => void) => Extension.create({
  name: 'slashCommand',
  addProseMirrorPlugins() {
    return [Suggestion<SlashItem, SlashItem>({
      editor: this.editor, char: '/', allowSpaces: false,
      items: ({ query }) => { const q = query.toLowerCase(); return slashItems(pickImage).filter((i) => !q || (i.title + ' ' + i.keys).toLowerCase().includes(q)); },
      command: ({ editor, range, props }) => props.run(editor, range),
      render: () => {
        let box: HTMLDivElement, sel = 0, cur: any;
        const paint = () => {
          box.innerHTML = '';
          if (!cur.items.length) { box.innerHTML = '<p class="slash-empty">Tidak ada perintah</p>'; return; }
          cur.items.forEach((it: SlashItem, i: number) => {
            const b = document.createElement('button'); b.type = 'button'; b.className = 'slash-item' + (i === sel ? ' on' : ''); b.setAttribute('role', 'option');
            b.innerHTML = `<span class="g"></span><span><b></b><small></small></span>`;
            (b.querySelector('.g') as HTMLElement).textContent = it.glyph; (b.querySelector('b') as HTMLElement).textContent = it.title; (b.querySelector('small') as HTMLElement).textContent = it.hint;
            b.onmousedown = (e) => { e.preventDefault(); cur.command(it); };
            box.appendChild(b);
          });
          (box.querySelector('.on') as HTMLElement | null)?.scrollIntoView({ block: 'nearest' });
        };
        const place = () => {
          const r = cur.clientRect?.(); if (!r) return;
          const h = box.offsetHeight, below = innerHeight - r.bottom;
          box.style.left = Math.max(8, Math.min(r.left, innerWidth - box.offsetWidth - 8)) + 'px';
          box.style.top = (below > h + 16 ? r.bottom + 6 : Math.max(8, r.top - h - 6)) + 'px';
        };
        return {
          onStart: (p) => { cur = p; sel = 0; box = document.createElement('div'); box.className = 'slash-menu glass'; box.setAttribute('role', 'listbox'); box.setAttribute('aria-label', 'Perintah'); document.body.appendChild(box); paint(); place(); },
          onUpdate: (p) => { cur = p; sel = Math.min(sel, Math.max(0, p.items.length - 1)); paint(); place(); },
          onKeyDown: ({ event }) => {
            if (!cur.items.length) return false;
            if (event.key === 'ArrowDown') { sel = (sel + 1) % cur.items.length; paint(); return true; }
            if (event.key === 'ArrowUp') { sel = (sel - 1 + cur.items.length) % cur.items.length; paint(); return true; }
            if (event.key === 'Enter' || event.key === 'Tab') { cur.command(cur.items[sel]); return true; }
            if (event.key === 'Escape') { box.remove(); return true; }
            return false;
          },
          onExit: () => box?.remove(),
        };
      },
    })];
  },
});
