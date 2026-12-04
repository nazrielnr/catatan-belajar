const { chromium, devices } = require('playwright');
const API = 'https://catatan-belajar-api.anonymousblack987.workers.dev';
(async () => {
  const reg = await (await fetch(API + '/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'K', email: `kb-${Date.now()}@example.com`, password: 'rahasia123' }) })).json();
  const b = await chromium.launch(); const p = await (await b.newContext({ ...devices['Pixel 7'] })).newPage();
  await p.addInitScript((t) => localStorage.setItem('cb.token', t), reg.token);
  await p.goto('http://localhost:5173'); await p.waitForTimeout(1500); await p.getByRole('button', { name: /Tanya/ }).first().click(); await p.waitForTimeout(500);
  const st = () => p.evaluate(() => ({ kb: document.querySelector('.shell').classList.contains('kb'), tab: getComputedStyle(document.querySelector('.tabbar')).opacity, composerBottom: Math.round(innerHeight - document.querySelector('.askbox').getBoundingClientRect().bottom) }));
  console.log('sebelum fokus', JSON.stringify(await st()));
  await p.getByPlaceholder('Tanya catatanmu…').focus(); await p.setViewportSize({ width: 412, height: 520 }); await p.waitForTimeout(600); // simulasi layar mengecil oleh keyboard Android
  console.log('fokus + layar mengecil', JSON.stringify(await st())); await p.screenshot({ path: '/tmp/claude-0/s/543465190929/scratchpad/shots5/kb-android.png' });
  await p.locator('.askhead h1').click(); await p.evaluate(() => document.activeElement.blur()); await p.setViewportSize({ width: 412, height: 915 }); await p.waitForTimeout(600);
  console.log('setelah blur', JSON.stringify(await st()));
  await b.close();
})();
