const BASE = import.meta.env.VITE_API_URL as string;
const KEY = 'cb.token';

export type User = { id: string; email: string; name: string };
export type Note = { id: string; title: string; content: string; subject: string | null; created_at: string; updated_at: string };
export type Hit = Note & { score: number };
export type Source = { id: string; title: string; score: number | null };
export type Answer = { answer: string; sources: Source[]; image_error?: string };

export const getToken = () => localStorage.getItem(KEY);
export const setToken = (t: string | null) => (t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY));

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function req<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(BASE + path, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    });
  } catch {
    throw new ApiError(0, 'Tidak bisa terhubung ke server. Periksa koneksi internetmu lalu coba lagi.');
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, body.error ?? 'Terjadi kesalahan. Coba lagi.');
  return body as T;
}
const send = (method: string, body?: unknown) => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });

export const api = {
  register: (name: string, email: string, password: string) => req<{ token: string; user: User }>('/auth/register', send('POST', { name, email, password })),
  login: (email: string, password: string) => req<{ token: string; user: User }>('/auth/login', send('POST', { email, password })),
  me: () => req<User>('/me'),
  list: () => req<Note[]>('/notes'),
  create: (n: Pick<Note, 'title' | 'content' | 'subject'>) => req<Note>('/notes', send('POST', n)),
  update: (id: string, n: Pick<Note, 'title' | 'content' | 'subject'>) => req<Note>(`/notes/${id}`, send('PUT', n)),
  remove: (id: string) => req<{ ok: true }>(`/notes/${id}`, send('DELETE')),
  title: (question: string, answer: string) => req<{ title: string }>('/title', send('POST', { question, answer })),
  search: (query: string) => req<Hit[]>('/search', send('POST', { query })),
  ask: (question: string) => req<Answer>('/ask', send('POST', { question })),
  // Jawaban streaming (SSE): meta -> potongan teks -> selesai. Jika server membalas JSON biasa (mis. tidak ada catatan), ditangani sebagai satu potongan.
  askStream: async (body: { question: string; note_ids?: string[]; image_id?: string }, h: { onMeta: (m: { sources: Source[]; image_error?: string }) => void; onToken: (t: string) => void }, signal?: AbortSignal) => {
    const token = getToken();
    let res: Response;
    try { res = await fetch(BASE + '/ask', { method: 'POST', signal, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify({ ...body, stream: true }) }); }
    catch (e) { if ((e as Error).name === 'AbortError') return; throw new ApiError(0, 'Tidak bisa terhubung ke server. Periksa koneksi internetmu lalu coba lagi.'); }
    if (!res.ok) { const j = await res.json().catch(() => ({})); throw new ApiError(res.status, j.error ?? 'Terjadi kesalahan. Coba lagi.'); }
    if (!(res.headers.get('content-type') ?? '').includes('text/event-stream')) { const j = (await res.json()) as Answer; h.onMeta({ sources: j.sources, image_error: j.image_error }); h.onToken(j.answer); return; }
    const reader = res.body!.getReader(), dec = new TextDecoder(); let buf = '';
    try {
      for (;;) {
        const { done, value } = await reader.read(); if (done) break;
        buf += dec.decode(value, { stream: true });
        let i: number;
        while ((i = buf.indexOf('\n\n')) >= 0) {
          const line = buf.slice(0, i).trim(); buf = buf.slice(i + 2);
          if (!line.startsWith('data:')) continue;
          const j = JSON.parse(line.slice(5));
          if (j.meta) h.onMeta(j.meta); else if (j.t) h.onToken(j.t); else if (j.error) throw new ApiError(502, j.error);
        }
      }
    } catch (e) { if ((e as Error).name !== 'AbortError') throw e; }
  },
  upload: async (blob: Blob): Promise<{ id: string }> => {
    const token = getToken();
    let res: Response;
    try { res = await fetch(BASE + '/attachments', { method: 'POST', headers: { 'Content-Type': blob.type || 'image/jpeg', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: blob }); }
    catch { throw new ApiError(0, 'Tidak bisa terhubung ke server. Periksa koneksi internetmu lalu coba lagi.'); }
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(res.status, body.error ?? 'Gagal mengunggah gambar.');
    return body;
  },
  attachment: async (id: string): Promise<string> => {
    const res = await fetch(`${BASE}/attachments/${id}`, { headers: { Authorization: `Bearer ${getToken() ?? ''}` } });
    if (!res.ok) throw new ApiError(res.status, 'Gambar tidak ditemukan.');
    return URL.createObjectURL(await res.blob());
  },
  metrics: (minutes: number) => req<Metrics>(`/metrics?minutes=${minutes}`),
};

export type Metrics = {
  service: string; window_minutes: number; units: { rate: string; latency: string };
  series: { t: string; requests: number; avg_ms: number; p95_ms: number; errors: number }[];
  routes: { method: string; route: string; requests: number; avg_ms: number }[];
  cpu: { available: boolean; reason?: string; resolution?: string; points: { t: string; requests: number; cpu_p50_ms: number; cpu_p99_ms: number }[] };
  memory: { available: boolean; note: string };
};
