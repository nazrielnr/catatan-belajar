const { chromium, devices } = require('playwright');
const base = process.env.BASE || 'http://localhost:5173';
const S = '/tmp/claude-0/s/543465190929/scratchpad/shots2'; require('fs').mkdirSync(S, { recursive: true });
const rnd = Date.now();
const notes = [['Hukum Newton','Fisika','Gaya sama dengan massa kali percepatan. Benda diam tetap diam kecuali ada gaya luar.'],['Mitokondria','Biologi','Mitokondria adalah organel yang menghasilkan energi (ATP) bagi sel melalui respirasi.'],['Integral','Matematika','Integral menghitung luas di bawah kurva fungsi.']];
async function run(tag, ctxOpts) {
  const b = await chromium.launch(); const ctx = await b.newContext(ctxOpts); const page = await ctx.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await page.goto(base);
  await page.getByRole('tab', { name: 'Daftar' }).click();
  await page.getByPlaceholder('Nama lengkap').fill('Uji UI'); await page.getByPlaceholder('nama@email.com').fill(`ui2-${tag}-${rnd}@example.com`); await page.getByPlaceholder('Minimal 8 karakter').fill('rahasia123');
  await page.getByRole('button', { name: 'Buat Akun' }).click();
  await page.getByRole('button', { name: 'Tulis catatan pertama' }).waitFor();
  await page.screenshot({ path: `${S}/${tag}-1-empty.png` });
  for (const [t, s, c] of notes) {
    await page.getByRole('button', { name: 'Tulis catatan baru' }).locator('visible=true').first().click();
    await page.getByLabel('Judul catatan').fill(t); await page.locator('#subject').fill(s); await page.getByLabel('Isi catatan').fill(c);
    await page.getByText('Tersimpan').waitFor({ timeout: 15000 });
    if (tag === 'phone') { await page.getByRole('button', { name: /Kembali ke daftar/ }).click(); await page.waitForTimeout(450); }
  }
  await page.waitForTimeout(800); await page.screenshot({ path: `${S}/${tag}-2-list.png` });
  // cari
  if (tag === 'phone') await page.getByRole('button', { name: 'Cari' }).click();
  await page.getByPlaceholder('Cari berdasarkan arti').fill('bagaimana sel menghasilkan tenaga');
  await page.getByText(/catatan cocok/).waitFor(); await page.waitForTimeout(300); await page.screenshot({ path: `${S}/${tag}-3-search.png` });
  await page.getByPlaceholder('Cari berdasarkan arti').fill('');
  // tanya
  await page.getByRole('button', { name: /Tanya/ }).first().click(); await page.waitForTimeout(400); await page.screenshot({ path: `${S}/${tag}-4-ask.png` });
  // akun
  await page.getByRole('button', { name: /Akun/ }).first().click(); await page.waitForTimeout(400); await page.screenshot({ path: `${S}/${tag}-5-account.png` });
  await page.getByRole('radio', { name: 'Gelap' }).click(); await page.waitForTimeout(300); await page.screenshot({ path: `${S}/${tag}-6-dark.png` });
  await page.getByRole('radio', { name: 'Terang' }).click();
  // buka editor
  await page.getByRole('button', { name: /^Catatan$/ }).first().click().catch(() => {});
  await page.getByText('Mitokondria').first().click(); await page.waitForTimeout(500); await page.screenshot({ path: `${S}/${tag}-7-editor.png` });
  console.log(tag, 'errors:', errs); await b.close();
}
(async () => {
  await run('phone', { ...devices['iPhone 14'] });
  await run('tablet', { viewport: { width: 820, height: 1180 }, deviceScaleFactor: 1, hasTouch: true });
  await run('desktop', { viewport: { width: 1440, height: 860 } });
})();
