const { chromium, devices } = require('playwright');
const API = 'https://catatan-belajar-api.anonymousblack987.workers.dev';
const S = '/tmp/claude-0/s/543465190929/scratchpad/shots4'; require('fs').mkdirSync(S, { recursive: true });
async function run(tag, opts) {
  const reg = await (await fetch(API + '/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Chat', email: `chat-${tag}-${Date.now()}@example.com`, password: 'rahasia123' }) })).json();
  const H = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + reg.token };
  await fetch(API + '/notes', { method: 'POST', headers: H, body: JSON.stringify({ title: 'Mitokondria', subject: 'Biologi', content: '## Mitokondria\n\nOrganel penghasil **energi** (ATP) bagi sel.\n\n- respirasi seluler\n- siklus Krebs\n- rantai transpor elektron' }) });
  const b = await chromium.launch(); const ctx = await b.newContext(opts); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.addInitScript((t) => localStorage.setItem('cb.token', t), reg.token);
  const ok = (c, m) => console.log(tag, c ? 'OK  ' : 'GAGAL', m);
  await p.goto('http://localhost:5173'); await p.waitForTimeout(1500);
  await (tag === 'phone' ? p.getByRole('button', { name: /Tanya/ }).first() : p.getByRole('button', { name: /Tanya Catatan/ })).click(); await p.waitForTimeout(500);
  await p.screenshot({ path: `${S}/${tag}-1-empty.png` });
  // keselarasan tepi kiri
  const left = await p.evaluate(() => ({ h: document.querySelector('.askhead h1').getBoundingClientRect().left, empty: document.querySelector('.ask-empty h2').getBoundingClientRect().left, pill: document.querySelector('.askbox').getBoundingClientRect().left }));
  ok(Math.abs(left.h - left.empty) < 1, `judul dan konten sejajar (judul ${left.h}px, isi ${left.empty}px; pil composer ${left.pill}px berdiri sendiri)`);
  const bg = await p.evaluate(() => { const c = getComputedStyle(document.querySelector('.composer')); return [c.backgroundColor, c.borderTopWidth]; });
  ok(bg[0] === 'rgba(0, 0, 0, 0)' && bg[1] === '0px', `wrapper composer transparan tanpa garis (${bg.join(', ')})`);
  ok(await p.getByPlaceholder('Tanya catatanmu…').count() === 1, 'placeholder "Tanya catatanmu…"');
  // plus menu
  await p.getByRole('button', { name: 'Tambah lampiran' }).click(); await p.waitForTimeout(300); await p.screenshot({ path: `${S}/${tag}-2-plus.png` });
  await p.getByRole('menuitem', { name: /Lampirkan catatan/ }).click(); await p.waitForTimeout(200);
  await p.getByRole('menuitem', { name: 'Mitokondria' }).click(); await p.waitForTimeout(200);
  ok(await p.locator('.att-chip', { hasText: 'Mitokondria' }).count() === 1, 'catatan terlampir sebagai chip');
  // tanya + amati streaming
  await p.getByPlaceholder('Tanya catatanmu…').fill('Jelaskan mitokondria dalam daftar poin dan tebalkan istilah penting');
  await p.keyboard.press('Enter');
  const snaps = [];
  for (let i = 0; i < 40; i++) { await p.waitForTimeout(150); const s = await p.evaluate(() => { const m = document.querySelector('.ai .md'); return m ? { html: m.innerHTML.slice(0, 2000), streaming: m.classList.contains('streaming'), len: m.textContent.length } : null; }); if (s) snaps.push(s); if (s && !s.streaming) break; }
  const mid = snaps.find((s) => s.streaming && /<(ul|ol|strong|h[1-4])/.test(s.html));
  ok(!!mid, 'markdown (daftar/tebal/judul) sudah ter-render saat masih streaming (panjang teks saat itu ' + (mid?.len ?? '-') + ')');
  ok(snaps.length > 1 && new Set(snaps.map((s) => s.len)).size > 2, `teks bertambah bertahap (${snaps.length} cuplikan)`);
  await p.waitForTimeout(800);
  ok(await p.locator('.bubble').count() === 0 && await p.locator('.ai').evaluate((e) => getComputedStyle(e).backgroundColor) === 'rgba(0, 0, 0, 0)', 'jawaban AI tanpa bubble');
  await p.screenshot({ path: `${S}/${tag}-3-answer.png` });
  const edge = await p.evaluate(() => ({ h: document.querySelector('.askhead h1').getBoundingClientRect().left, ai: document.querySelector('.ai').getBoundingClientRect().left }));
  ok(Math.abs(edge.h - edge.ai) < 1, `jawaban AI sejajar judul (${edge.h} vs ${edge.ai})`);
  console.log(tag, 'errors:', errs); await b.close();
}
(async () => { const w = process.argv[2]; if (!w || w === 'phone') await run('phone', { ...devices['iPhone 14'] }); if (!w || w === 'desktop') await run('desktop', { viewport: { width: 1440, height: 860 } }); })();
