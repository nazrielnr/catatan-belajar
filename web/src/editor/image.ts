import Image from '@tiptap/extension-image';
import { api } from '../api';

// Gambar disimpan sebagai ![alt](attachment:<id>) di Markdown; saat ditampilkan diambil dengan token pengguna.
const cache = new Map<string, Promise<string>>();
export const resolveImage = (src: string) => {
  const id = src.startsWith('attachment:') ? src.slice(11) : '';
  if (!id) return Promise.resolve(src);
  if (!cache.has(id)) cache.set(id, api.attachment(id).catch((e) => { cache.delete(id); throw e; }));
  return cache.get(id)!;
};

export const AttachmentImage = Image.extend({
  // Jangan keluarkan <img src="attachment:..."> ke DOM: browser akan mencoba memuat skema yang tidak dikenal.
  parseHTML() { return [{ tag: 'img[data-attachment]', getAttrs: (el) => ({ src: (el as HTMLElement).getAttribute('data-attachment'), alt: (el as HTMLElement).getAttribute('alt') }) }, { tag: 'img[src]:not([src^="attachment:"])' }]; },
  renderHTML({ HTMLAttributes }) { const { src, ...rest } = HTMLAttributes; return ['img', String(src).startsWith('attachment:') ? { ...rest, 'data-attachment': src } : HTMLAttributes]; },
  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement('figure'); dom.className = 'img-wrap loading';
      const img = document.createElement('img'); img.alt = node.attrs.alt ?? ''; img.draggable = false;
      dom.appendChild(img);
      resolveImage(node.attrs.src).then((u) => { img.src = u; dom.classList.remove('loading'); }).catch(() => { dom.classList.add('broken'); dom.classList.remove('loading'); img.alt = 'Gambar tidak dapat dimuat'; });
      return { dom, update: (n) => n.type === node.type && n.attrs.src === node.attrs.src };
    };
  },
});

// Perkecil gambar besar di browser sebelum diunggah (batas server 3 MB).
export async function prepareImage(file: File, maxDim = 1600): Promise<Blob> {
  if (file.type === 'image/gif' || file.size < 300_000) return file;
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, maxDim / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  const type = file.type === 'image/png' && file.size < 1_500_000 ? 'image/png' : 'image/jpeg';
  return new Promise((res) => c.toBlob((b) => res(b && b.size < file.size ? b : file), type, 0.86));
}
