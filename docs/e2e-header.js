const { chromium, devices } = require('playwright');
const API = 'https://catatan-belajar-api.anonymousblack987.workers.dev';
const S = '/tmp/claude-0/s/543465190929/scratchpad/shots5'; require('fs').mkdirSync(S, { recursive: true });
(async () => {
  const reg = await (await fetch(API + '/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Header', email: `hdr-${Date.now()}@example.com`, password: 'rahasia123' }) })).json();
  const H = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + reg.token };
  const topics = ['Hukum Newton', 'Mitokondria', 'Integral', 'Revolusi Prancis', 'Fotosintesis', 'Inflasi', 'DNA', 'Termodinamika'];
  const long = (t) => `## ${t}\n\nIni ringkasan tentang **${t}** untuk ujian. ` + 'Kalimat penjelasan tambahan agar catatan cukup panjang untuk digulir. '.repeat(6) + '\n\n- poin satu\n- poin dua\n- poin tiga\n\n' + 'Paragraf penutup yang menjelaskan hubungan dengan materi lain. '.repeat(5);
  await Promise.all(Array.from({ length: 16 }, (_, i) => fetch(API + '/notes', { method: 'POST', headers: H, body: JSON.stringify({ title: `${topics[i % 8]} ${Math.floor(i / 8) + 1}`, subject: ['Fisika', 'Biologi', 'Matematika'][i % 3], content: long(topics[i % 8]) }) })));
  const b = await chromium.launch();
  const shot = async (page, name) => { await page.waitForTimeout(500); await page.screenshot({ path: `${S}/${name}.png` }); };
  // phone
  let ctx = await b.newContext({ ...devices['iPhone 14'] }); let p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript((t) => localStorage.setItem('cb.token', t), reg.token);
  await p.goto('http://localhost:5173'); await p.waitForTimeout(2000);
  await shot(p, 'phone-1-notes-top');
  await p.evaluate(() => { document.querySelector('.scroll').scrollTop = 260; }); await shot(p, 'phone-2-notes-scrolled');
  await p.getByRole('button', { name: 'Cari berdasarkan arti' }).click(); await p.waitForTimeout(700); await shot(p, 'phone-3-search-open');
  await p.getByRole('button', { name: 'Tutup pencarian' }).click();
  await p.getByRole('button', { name: /Tanya/ }).first().click(); await p.waitForTimeout(400);
  await p.getByPlaceholder('Tanya catatanmu…').fill('Jelaskan hukum Newton dan integral dalam daftar poin'); await p.keyboard.press('Enter');
  await p.waitForFunction(() => document.querySelector('.ai .md') && !document.querySelector('.ai .md.streaming'), null, { timeout: 60000 }); await p.waitForTimeout(600);
  await p.getByPlaceholder('Tanya catatanmu…').fill('Dan juga fotosintesis serta inflasi'); await p.keyboard.press('Enter');
  await p.waitForFunction(() => document.querySelectorAll('.ai .md').length > 1 && !document.querySelector('.ai .md.streaming'), null, { timeout: 60000 }); await p.waitForTimeout(800);
  await shot(p, 'phone-4-ask-scrolled');
  await p.getByRole('button', { name: /Akun/ }).first().click(); await p.waitForTimeout(400); await p.evaluate(() => { document.querySelector('.settings').scrollTop = 160; }); await shot(p, 'phone-5-settings-scrolled');
  await p.locator('.tab-btn', { hasText: 'Catatan' }).click(); await p.waitForTimeout(500);
  await p.getByText('Hukum Newton 1').first().click(); await p.waitForTimeout(700); await p.evaluate(() => { document.querySelector('.editor-scroll').scrollTop = 140; }); await shot(p, 'phone-6-editor-scrolled');
  console.log('phone errors', errs); await ctx.close();
  // desktop
  ctx = await b.newContext({ viewport: { width: 1440, height: 860 } }); p = await ctx.newPage();
  await p.addInitScript((t) => localStorage.setItem('cb.token', t), reg.token);
  await p.goto('http://localhost:5173'); await p.waitForTimeout(2000);
  await p.evaluate(() => { document.querySelector('.listpane .scroll').scrollTop = 120; }); await shot(p, 'desktop-1-list-scrolled');
  await p.getByText('Hukum Newton 1').first().click(); await p.waitForTimeout(600); await p.evaluate(() => { document.querySelector('.editor-scroll').scrollTop = 120; }); await shot(p, 'desktop-2-editor-scrolled');
  await b.close();
})();
