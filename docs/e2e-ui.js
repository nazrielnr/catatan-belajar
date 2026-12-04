const { chromium, devices } = require('playwright');
const base = process.env.BASE || 'http://localhost:5173';
const S = process.env.SHOTS || '/tmp/claude-0/s/543465190929/scratchpad/shots3'; require('fs').mkdirSync(S, { recursive: true });
const rnd = Date.now();
// PNG 1x1 merah valid -> dibesarkan lewat canvas di browser
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
async function run(tag, ctxOpts) {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...ctxOpts, permissions: ['clipboard-read', 'clipboard-write'] }); const page = await ctx.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  const ok = (c, m) => console.log(tag, c ? 'OK  ' : 'GAGAL', m);
  await page.goto(base); await page.screenshot({ path: `${S}/${tag}-0-login.png` });
  await page.getByRole('tab', { name: 'Daftar' }).click();
  await page.getByPlaceholder('Nama lengkap').fill('Uji UI'); await page.getByPlaceholder('nama@email.com').fill(`ui3-${tag}-${rnd}@example.com`); await page.getByPlaceholder('Minimal 8 karakter').fill('rahasia123');
  await page.getByRole('button', { name: 'Buat Akun' }).click();
  await page.getByRole('button', { name: 'Tulis catatan pertama' }).waitFor();
  // --- editor: markdown lewat sintaks ketik
  await page.getByRole('button', { name: 'Tulis catatan pertama' }).click();
  await page.getByLabel('Judul catatan').fill('Sel dan Energi'); await page.locator('#subject').fill('Biologi');
  const ed = page.locator('.prose'); await ed.click();
  await page.keyboard.type('## '); await page.keyboard.type('Mitokondria'); await page.keyboard.press('Enter');
  await page.keyboard.type('Organel penghasil **energi** (ATP) bagi *sel*.'); await page.keyboard.press('Enter');
  await page.keyboard.type('- respirasi sel'); await page.keyboard.press('Enter'); await page.keyboard.type('siklus Krebs'); await page.keyboard.press('Enter'); await page.keyboard.press('Enter');
  await page.keyboard.type('/tugas'); await page.waitForTimeout(250); await page.screenshot({ path: `${S}/${tag}-1-slash.png` });
  await page.keyboard.press('Enter'); await page.keyboard.type('baca bab 3'); await page.keyboard.press('Enter'); await page.keyboard.press('Enter');
  ok(await ed.locator('h2').count() === 1 && await ed.locator('strong').count() === 1 && await ed.locator('em').count() === 1 && await ed.locator('ul li').count() >= 2 && await ed.locator('ul[data-type=taskList] li').count() === 1, 'markdown: H2, tebal, miring, daftar, tugas');
  // --- gambar lewat input file
  const img = await page.evaluate(async () => { const c = document.createElement('canvas'); c.width = 900; c.height = 420; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 900, 420); g.addColorStop(0, '#0f2027'); g.addColorStop(.5, '#2c5364'); g.addColorStop(1, '#f2994a'); x.fillStyle = g; x.fillRect(0, 0, 900, 420); x.fillStyle = '#fff'; x.font = 'bold 54px sans-serif'; x.fillText('Diagram mitokondria', 40, 230); const b = await new Promise((r) => c.toBlob(r, 'image/png')); return Array.from(new Uint8Array(await b.arrayBuffer())); });
  await page.locator('input[type=file]').setInputFiles({ name: 'diagram.png', mimeType: 'image/png', buffer: Buffer.from(img) });
  await page.locator('.img-wrap img[src^="blob:"]').waitFor({ timeout: 20000 });
  ok(true, 'gambar diunggah dan tampil (blob dari /attachments)');
  // --- menu seleksi
  await ed.locator('h2').dblclick(); await page.waitForTimeout(300);
  ok(await page.locator('.bubble-menu').isVisible(), 'menu seleksi muncul');
  await page.screenshot({ path: `${S}/${tag}-2-bubble.png` });
  await page.locator('.bubble-menu').getByRole('button', { name: 'Tebal' }).click();
  ok(await ed.locator('h2 strong').count() === 1, 'tombol Tebal pada seleksi');
  // --- klik kanan
  if (tag === 'desktop') {
    await ed.locator('p').first().click({ button: 'right' }); await page.waitForTimeout(200);
    ok(await page.locator('.ctx').isVisible(), 'menu klik kanan muncul'); await page.screenshot({ path: `${S}/${tag}-3-context.png` });
    await page.locator('.ctx').getByRole('menuitem', { name: 'Judul 3' }).click();
    ok(await ed.locator('h3').count() === 1, 'klik kanan: ubah jadi Judul 3');
  }
  await page.getByText('Tersimpan').waitFor({ timeout: 20000 });
  // --- markdown tersimpan di server
  const token = await page.evaluate(() => localStorage.getItem('cb.token'));
  const notes = await (await fetch('https://catatan-belajar-api.anonymousblack987.workers.dev/notes', { headers: { Authorization: 'Bearer ' + token } })).json();
  const md = notes[0]?.content ?? ''; console.log(tag, '--- markdown tersimpan ---\n' + md + '\n---');
  ok(/## .*Mitokondria/.test(md) && /\*\*energi\*\*/.test(md) && /!\[.*\]\(attachment:[0-9a-f-]{36}\)/.test(md) && /- \[ \]/.test(md), 'konten tersimpan sebagai Markdown dengan lampiran');
  await page.screenshot({ path: `${S}/${tag}-4-editor.png` });
  // --- kembali, header cari
  if (tag === 'phone') { await page.getByRole('button', { name: /Kembali ke daftar/ }).click(); await page.waitForTimeout(500); }
  await page.waitForTimeout(600); await page.screenshot({ path: `${S}/${tag}-5-list.png` });
  const w0 = await page.locator('.sfield').first().evaluate((e) => e.getBoundingClientRect().width);
  await page.getByRole('button', { name: 'Cari berdasarkan arti' }).click(); await page.waitForTimeout(700);
  const w1 = await page.locator('.sfield').first().evaluate((e) => e.getBoundingClientRect().width);
  ok(w0 <= 46 && w1 > 200, `tombol cari mengembang jadi input (${Math.round(w0)}px -> ${Math.round(w1)}px)`);
  await page.screenshot({ path: `${S}/${tag}-6-search-open.png` });
  await page.getByPlaceholder('Cari berdasarkan arti').fill('bagaimana sel menghasilkan tenaga'); await page.getByText(/catatan cocok/).waitFor({ timeout: 15000 });
  ok(await page.getByText('Sel dan Energi').count() > 0, 'pencarian arti menemukan catatan markdown');
  await page.screenshot({ path: `${S}/${tag}-7-search-result.png` });
  await page.getByRole('button', { name: 'Tutup pencarian' }).click(); await page.waitForTimeout(500);
  // --- tanya + chat baru
  await page.getByRole('button', { name: /Tanya/ }).first().click(); await page.waitForTimeout(400);
  await page.locator('#question').fill('Apa itu mitokondria?'); await page.getByRole('button', { name: 'Kirim pertanyaan' }).click();
  await page.locator('.bubble.bot').first().waitFor({ timeout: 30000 }); await page.waitForTimeout(1500);
  await page.screenshot({ path: `${S}/${tag}-8-ask.png` });
  await page.getByRole('button', { name: 'Percakapan baru' }).click(); await page.waitForTimeout(300);
  ok(await page.locator('.bubble').count() === 0, 'ikon chat baru mengosongkan percakapan');
  // --- akun + aksen
  await (tag === 'phone' ? page.getByRole('button', { name: /Akun/ }).first() : page.getByRole('button', { name: 'Pengaturan' })).click(); await page.waitForTimeout(400); await page.screenshot({ path: `${S}/${tag}-9-account-mono.png` });
  await page.getByRole('radio', { name: 'Biru' }).click(); await page.waitForTimeout(300);
  const acc = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim());
  ok(acc.toLowerCase() === '#0a84ff', 'ganti aksen ke Biru'); await page.screenshot({ path: `${S}/${tag}-10-account-blue.png` });
  await page.getByRole('radio', { name: 'Gelap' }).click(); await page.waitForTimeout(300); await page.screenshot({ path: `${S}/${tag}-11-dark-blue.png` });
  await page.getByRole('radio', { name: 'Monokrom' }).click(); await page.waitForTimeout(300); await page.screenshot({ path: `${S}/${tag}-12-dark-mono.png` });
  console.log(tag, 'errors:', errs); await b.close();
}
(async () => {
  const which = process.argv[2];
  if (!which || which === 'phone') await run('phone', { ...devices['iPhone 14'] });
  if (!which || which === 'tablet') await run('tablet', { viewport: { width: 820, height: 1180 }, deviceScaleFactor: 1, hasTouch: true });
  if (!which || which === 'desktop') await run('desktop', { viewport: { width: 1440, height: 860 } });
})();
