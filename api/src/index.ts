import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { neon } from '@neondatabase/serverless';
import { SignJWT, jwtVerify } from 'jose';

type Env = {
  DATABASE_URL: string;
  JWT_SECRET: string;
  ALLOWED_ORIGINS: string;
  AI: Ai;
};
type Vars = { uid: string };

const SERVICE = 'catatan-belajar-api';
const app = new Hono<{ Bindings: Env; Variables: Vars }>();

// ---------- util ----------
const enc = new TextEncoder();
const b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b)));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function hashPassword(pw: string, salt = crypto.getRandomValues(new Uint8Array(16))) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 100000 }, key, 256);
  return `${b64(salt)}:${b64(bits)}`;
}
async function verifyPassword(pw: string, stored: string) {
  const [s] = stored.split(':');
  return (await hashPassword(pw, unb64(s))) === stored;
}
const secretKey = (env: Env) => enc.encode(env.JWT_SECRET);
const signToken = (env: Env, uid: string) =>
  new SignJWT({}).setProtectedHeader({ alg: 'HS256' }).setSubject(uid).setIssuedAt().setExpirationTime('7d').sign(secretKey(env));

const vec = (v: number[]) => `[${v.join(',')}]`;
async function embed(env: Env, texts: string[]): Promise<number[][]> {
  const r: any = await env.AI.run('@cf/baai/bge-m3', { text: texts });
  return r.data;
}

// ---------- middleware ----------
app.use('*', async (c, next) => {
  const allowed = c.env.ALLOWED_ORIGINS.split(',').map((s) => s.trim());
  return cors({
    origin: (o) => (allowed.includes(o) ? o : ''),
    allowHeaders: ['Authorization', 'Content-Type'],
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    maxAge: 86400,
  })(c, next);
});

// Catat tiap request (metode, rute, status, durasi) untuk dashboard monitoring.
app.use('*', async (c, next) => {
  const t0 = Date.now();
  await next();
  if (c.req.method === 'OPTIONS') return;
  const ms = Date.now() - t0;
  const route = c.req.routePath === '/*' ? 'unmatched' : c.req.routePath;
  const sql = neon(c.env.DATABASE_URL);
  c.executionCtx.waitUntil(
    sql`INSERT INTO request_log(service,method,route,status,duration_ms) VALUES (${SERVICE},${c.req.method},${route},${c.res.status},${ms})`.catch(() => {}),
  );
});

app.onError((e, c) => {
  console.error(e);
  return c.json({ error: 'Terjadi kesalahan di server.' }, 500);
});

const auth = async (c: any, next: any) => {
  const h = c.req.header('Authorization') ?? '';
  if (!h.startsWith('Bearer ')) return c.json({ error: 'Masuk dulu untuk melanjutkan.' }, 401);
  try {
    const { payload } = await jwtVerify(h.slice(7), secretKey(c.env));
    c.set('uid', payload.sub as string);
  } catch {
    return c.json({ error: 'Sesi berakhir. Masuk lagi.' }, 401);
  }
  await next();
};

// Semua query catatan berjalan sebagai role app_user dengan app.user_id = pengguna login.
// Filtering baris dilakukan oleh kebijakan RLS di database, bukan oleh kode ini.
function asUser<T>(env: Env, uid: string, build: (q: any) => any[]) {
  const sql = neon(env.DATABASE_URL);
  return sql.transaction([
    sql`SET LOCAL ROLE app_user`,
    sql`SELECT set_config('app.user_id', ${uid}, true)`,
    ...build(sql),
  ]).then((r: any[]) => r.slice(2) as T[]);
}

// ---------- routes ----------
app.get('/health', (c) => c.json({ ok: true, service: SERVICE }));

app.post('/auth/register', async (c) => {
  const { email, name, password } = await c.req.json().catch(() => ({}));
  if (!email || !name || !password || password.length < 8)
    return c.json({ error: 'Isi nama, email, dan kata sandi minimal 8 karakter.' }, 400);
  const sql = neon(c.env.DATABASE_URL);
  const hash = await hashPassword(password);
  const rows = await sql`INSERT INTO users(email,name,password_hash) VALUES (${String(email).toLowerCase()},${name},${hash})
    ON CONFLICT (email) DO NOTHING RETURNING id, email, name`;
  if (!rows.length) return c.json({ error: 'Email ini sudah terdaftar. Coba masuk.' }, 409);
  return c.json({ token: await signToken(c.env, rows[0].id), user: rows[0] }, 201);
});

app.post('/auth/login', async (c) => {
  const { email, password } = await c.req.json().catch(() => ({}));
  const sql = neon(c.env.DATABASE_URL);
  const rows = await sql`SELECT id, email, name, password_hash FROM users WHERE email = ${String(email ?? '').toLowerCase()}`;
  if (!rows.length || !(await verifyPassword(String(password ?? ''), rows[0].password_hash)))
    return c.json({ error: 'Email atau kata sandi salah.' }, 401);
  const { password_hash, ...user } = rows[0];
  return c.json({ token: await signToken(c.env, user.id), user });
});

app.get('/me', auth, async (c) => {
  const sql = neon(c.env.DATABASE_URL);
  const rows = await sql`SELECT id, email, name FROM users WHERE id = ${c.get('uid')}`;
  return rows.length ? c.json(rows[0]) : c.json({ error: 'Akun tidak ditemukan.' }, 401);
});

const cols = 'id, title, content, subject, created_at, updated_at';

app.get('/notes', auth, async (c) => {
  const [rows] = await asUser<any[]>(c.env, c.get('uid'), (s) => [
    s.query(`SELECT ${cols} FROM notes ORDER BY updated_at DESC LIMIT 200`),
  ]);
  return c.json(rows);
});

app.get('/notes/:id', auth, async (c) => {
  const [rows] = await asUser<any[]>(c.env, c.get('uid'), (s) => [
    s.query(`SELECT ${cols} FROM notes WHERE id = $1`, [c.req.param('id')]),
  ]);
  return rows.length ? c.json(rows[0]) : c.json({ error: 'Catatan tidak ditemukan.' }, 404);
});

app.post('/notes', auth, async (c) => {
  const { title, content, subject } = await c.req.json().catch(() => ({}));
  if (!title?.trim() || !content?.trim()) return c.json({ error: 'Judul dan isi catatan wajib diisi.' }, 400);
  const [e] = await embed(c.env, [`${title}\n${content}`]);
  const uid = c.get('uid');
  const [rows] = await asUser<any[]>(c.env, uid, (s) => [
    s.query(
      `INSERT INTO notes(user_id,title,content,subject,embedding) VALUES ($1,$2,$3,$4,$5::vector) RETURNING ${cols}`,
      [uid, title.trim(), content.trim(), subject?.trim() || null, vec(e)],
    ),
  ]);
  return c.json(rows[0], 201);
});

app.put('/notes/:id', auth, async (c) => {
  const { title, content, subject } = await c.req.json().catch(() => ({}));
  if (!title?.trim() || !content?.trim()) return c.json({ error: 'Judul dan isi catatan wajib diisi.' }, 400);
  const [e] = await embed(c.env, [`${title}\n${content}`]);
  const [rows] = await asUser<any[]>(c.env, c.get('uid'), (s) => [
    s.query(
      `UPDATE notes SET title=$2, content=$3, subject=$4, embedding=$5::vector, updated_at=now() WHERE id=$1 RETURNING ${cols}`,
      [c.req.param('id'), title.trim(), content.trim(), subject?.trim() || null, vec(e)],
    ),
  ]);
  return rows.length ? c.json(rows[0]) : c.json({ error: 'Catatan tidak ditemukan.' }, 404);
});

app.delete('/notes/:id', auth, async (c) => {
  const [rows] = await asUser<any[]>(c.env, c.get('uid'), (s) => [
    s.query(`DELETE FROM notes WHERE id = $1 RETURNING id`, [c.req.param('id')]),
  ]);
  return rows.length ? c.json({ ok: true }) : c.json({ error: 'Catatan tidak ditemukan.' }, 404);
});

async function searchNotes(env: Env, uid: string, q: string, k: number) {
  const [e] = await embed(env, [q]);
  const [rows] = await asUser<any[]>(env, uid, (s) => [
    s.query(
      `SELECT id, title, content, subject, 1 - (embedding <=> $1::vector) AS score
       FROM notes WHERE embedding IS NOT NULL ORDER BY embedding <=> $1::vector LIMIT ${k}`,
      [vec(e)],
    ),
  ]);
  return rows;
}

app.post('/search', auth, async (c) => {
  const { query } = await c.req.json().catch(() => ({}));
  if (!query?.trim()) return c.json({ error: 'Tulis kata kunci atau pertanyaan.' }, 400);
  return c.json(await searchNotes(c.env, c.get('uid'), query.trim(), 6));
});

app.post('/ask', auth, async (c) => {
  const { question } = await c.req.json().catch(() => ({}));
  if (!question?.trim()) return c.json({ error: 'Tulis pertanyaannya dulu.' }, 400);
  const hits = (await searchNotes(c.env, c.get('uid'), question.trim(), 4)).filter((h) => h.score > 0.35);
  if (!hits.length)
    return c.json({ answer: 'Aku tidak menemukan catatan yang berkaitan dengan pertanyaan ini. Coba tambahkan catatan tentang topiknya dulu.', sources: [] });
  const context = hits.map((h, i) => `[${i + 1}] ${h.title}\n${h.content}`).join('\n\n');
  const r: any = await c.env.AI.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast', {
    messages: [
      {
        role: 'system',
        content:
          'Kamu membantu mahasiswa belajar dari catatannya sendiri. Jawab dalam bahasa Indonesia, ringkas, hanya berdasarkan catatan di bawah. Sebutkan nomor sumber seperti [1]. Jika catatan tidak cukup untuk menjawab, katakan terus terang.',
      },
      { role: 'user', content: `Catatan:\n${context}\n\nPertanyaan: ${question.trim()}` },
    ],
    max_tokens: 500,
  });
  const answer = r?.choices?.[0]?.message?.content ?? r?.response ?? '';
  return c.json({ answer, sources: hits.map((h) => ({ id: h.id, title: h.title, score: h.score })) });
});

// Ringkasan metrik untuk dashboard: per menit, rentang menit terakhir.
app.get('/metrics', async (c) => {
  const minutes = Math.min(Math.max(Number(c.req.query('minutes') ?? 60), 5), 1440);
  const sql = neon(c.env.DATABASE_URL);
  const series = await sql`
    SELECT date_trunc('minute', ts) AS t, count(*)::int AS requests,
           round(avg(duration_ms)::numeric,1)::float AS avg_ms,
           round((percentile_cont(0.95) WITHIN GROUP (ORDER BY duration_ms))::numeric,1)::float AS p95_ms,
           count(*) FILTER (WHERE status >= 500)::int AS errors
    FROM request_log WHERE service=${SERVICE} AND ts > now() - make_interval(mins => ${minutes})
    GROUP BY 1 ORDER BY 1`;
  const routes = await sql`
    SELECT method, route, count(*)::int AS requests, round(avg(duration_ms)::numeric,1)::float AS avg_ms
    FROM request_log WHERE service=${SERVICE} AND ts > now() - make_interval(mins => ${minutes})
    GROUP BY 1,2 ORDER BY 3 DESC LIMIT 10`;
  return c.json({ service: SERVICE, window_minutes: minutes, units: { rate: 'permintaan/menit', latency: 'ms' }, series, routes });
});

export default app;
