import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { neon } from '@neondatabase/serverless';
import { SignJWT, jwtVerify } from 'jose';

type Env = {
  DATABASE_URL: string;
  JWT_SECRET: string;
  ALLOWED_ORIGINS: string;
  CF_ACCOUNT_ID?: string;
  CF_ANALYTICS_TOKEN?: string; // secret, izin baca Account Analytics saja
  AI: Ai;
};
type Vars = { uid: string };

const SERVICE = 'catatan-belajar-api';
const app = new Hono<{ Bindings: Env; Variables: Vars }>();

// ---------- util ----------
const enc = new TextEncoder();
const b64 = (b: ArrayBuffer | Uint8Array) => {
  const u = new Uint8Array(b); let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); // potongan kecil agar tidak melampaui batas argumen
  return btoa(s);
};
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
// Markdown -> teks polos untuk embedding dan konteks AI (gambar menjadi teks alternatifnya).
const plain = (md: string) => md
  .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
  .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.|- \[[ x]\])\s+/gm, '').replace(/^\s*([-*_]){3,}\s*$/gm, '')
  .replace(/(\*\*|__|~~|`{1,3}|\*|_)/g, '').trim();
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
  const [e] = await embed(c.env, [`${title}\n${plain(content)}`]);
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
  const [e] = await embed(c.env, [`${title}\n${plain(content)}`]);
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

// Ambang kemiripan minimum. Diukur dari uji: kueri relevan terendah 0,420,
// kueri tak relevan tertinggi 0,321 (docs/hasil-uji.md). 0,38 ada di celah itu.
const MIN_SCORE = 0.38;

// ---------- lampiran gambar (disimpan di Neon, dilindungi RLS yang sama) ----------
const MAX_IMG = 3 * 1024 * 1024;
app.post('/attachments', auth, async (c) => {
  const mime = (c.req.header('Content-Type') ?? '').split(';')[0];
  if (!/^image\/(png|jpeg|webp|gif)$/.test(mime)) return c.json({ error: 'Hanya gambar PNG, JPEG, WebP, atau GIF.' }, 415);
  const buf = new Uint8Array(await c.req.arrayBuffer());
  if (!buf.length) return c.json({ error: 'File kosong.' }, 400);
  if (buf.length > MAX_IMG) return c.json({ error: 'Gambar terlalu besar (maksimal 3 MB).' }, 413);
  const uid = c.get('uid');
  const [rows] = await asUser<any[]>(c.env, uid, (s) => [
    s.query(`INSERT INTO attachments(user_id,mime,size,data) VALUES ($1,$2,$3,decode($4,'base64')) RETURNING id, mime, size`, [uid, mime, buf.length, b64(buf)]),
  ]);
  return c.json(rows[0], 201);
});
app.get('/attachments/:id', auth, async (c) => {
  const [rows] = await asUser<any[]>(c.env, c.get('uid'), (s) => [
    s.query(`SELECT mime, encode(data,'base64') AS data FROM attachments WHERE id = $1`, [c.req.param('id')]),
  ]);
  if (!rows.length) return c.json({ error: 'Gambar tidak ditemukan.' }, 404);
  return new Response(unb64(rows[0].data), { headers: { 'Content-Type': rows[0].mime, 'Cache-Control': 'private, max-age=31536000, immutable' } });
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
  return c.json((await searchNotes(c.env, c.get('uid'), query.trim(), 6)).filter((h) => h.score >= MIN_SCORE));
});

app.post('/ask', auth, async (c) => {
  const { question } = await c.req.json().catch(() => ({}));
  if (!question?.trim()) return c.json({ error: 'Tulis pertanyaannya dulu.' }, 400);
  const hits = (await searchNotes(c.env, c.get('uid'), question.trim(), 4)).filter((h) => h.score >= MIN_SCORE);
  if (!hits.length)
    return c.json({ answer: 'Aku tidak menemukan catatan yang berkaitan dengan pertanyaan ini. Coba tambahkan catatan tentang topiknya dulu.', sources: [] });
  const context = hits.map((h, i) => `[${i + 1}] ${h.title}\n${plain(h.content)}`).join('\n\n');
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
  const cpu = await cpuSeries(c.env, minutes);
  return c.json({
    service: SERVICE, window_minutes: minutes,
    units: { rate: 'permintaan/menit', latency: 'ms', cpu: 'ms (waktu CPU per permintaan)' },
    series, routes, cpu,
    memory: { available: false, note: 'Cloudflare Workers tidak menyediakan metrik pemakaian RAM (hanya batas 128 MB per isolate).' },
  });
});

// Waktu CPU per invocation dari Cloudflare GraphQL Analytics (satuan asli: mikrodetik, dikonversi ke ms).
async function cpuSeries(env: Env, minutes: number) {
  if (!env.CF_ANALYTICS_TOKEN || !env.CF_ACCOUNT_ID) return { available: false, reason: 'token analytics belum dipasang', points: [] };
  const now = new Date(), from = new Date(now.getTime() - minutes * 60000);
  const query = `query($a:String!,$s:String!,$f:Time!,$t:Time!){viewer{accounts(filter:{accountTag:$a}){
    workersInvocationsAdaptive(limit:1000,filter:{scriptName:$s,datetime_geq:$f,datetime_leq:$t},orderBy:[datetimeFiveMinutes_ASC]){
      dimensions{datetimeFiveMinutes} sum{requests} quantiles{cpuTimeP50 cpuTimeP99}}}}}`;
  try {
    const r = await fetch('https://api.cloudflare.com/client/v4/graphql', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.CF_ANALYTICS_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, variables: { a: env.CF_ACCOUNT_ID, s: SERVICE, f: from.toISOString(), t: now.toISOString() } }),
    });
    const j: any = await r.json();
    const rows = j?.data?.viewer?.accounts?.[0]?.workersInvocationsAdaptive;
    if (!rows) return { available: false, reason: 'analytics tidak dapat dibaca', points: [] };
    return {
      available: true, source: 'Cloudflare GraphQL Analytics (workersInvocationsAdaptive)', resolution: '5 menit',
      points: rows.map((x: any) => ({
        t: x.dimensions.datetimeFiveMinutes, requests: x.sum.requests,
        cpu_p50_ms: +(x.quantiles.cpuTimeP50 / 1000).toFixed(2), cpu_p99_ms: +(x.quantiles.cpuTimeP99 / 1000).toFixed(2),
      })),
    };
  } catch { return { available: false, reason: 'analytics tidak dapat dihubungi', points: [] }; }
}

// Format teks Prometheus (untuk scrape/Grafana). Semua metrik dari request_log.
app.get('/metrics/prometheus', async (c) => {
  const sql = neon(c.env.DATABASE_URL);
  const byRoute = await sql`
    SELECT method, route, status, count(*)::int AS n FROM request_log WHERE service=${SERVICE} GROUP BY 1,2,3`;
  const recent = await sql`
    SELECT count(*)::int AS n, coalesce(round(avg(duration_ms)::numeric,1),0)::float AS avg_ms,
      coalesce(round((percentile_cont(0.95) WITHIN GROUP (ORDER BY duration_ms))::numeric,1),0)::float AS p95_ms
    FROM request_log WHERE service=${SERVICE} AND ts > now() - interval '1 minute'`;
  const L = [
    '# HELP catatan_http_requests_total Jumlah permintaan HTTP sejak pencatatan dimulai (permintaan).',
    '# TYPE catatan_http_requests_total counter',
    ...byRoute.map((r) => `catatan_http_requests_total{service="${SERVICE}",method="${r.method}",route="${r.route}",status="${r.status}"} ${r.n}`),
    '# HELP catatan_http_requests_last_minute Laju permintaan 1 menit terakhir (permintaan/menit).',
    '# TYPE catatan_http_requests_last_minute gauge',
    `catatan_http_requests_last_minute{service="${SERVICE}"} ${recent[0].n}`,
    '# HELP catatan_http_duration_ms Waktu respons 1 menit terakhir (milidetik).',
    '# TYPE catatan_http_duration_ms gauge',
    `catatan_http_duration_ms{service="${SERVICE}",stat="avg"} ${recent[0].avg_ms}`,
    `catatan_http_duration_ms{service="${SERVICE}",stat="p95"} ${recent[0].p95_ms}`,
  ];
  return c.text(L.join('\n') + '\n', 200, { 'Content-Type': 'text/plain; version=0.0.4' });
});

export default app;
