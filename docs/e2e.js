const { chromium } = require('playwright');
const U='https://catatan-belajar-web.vercel.app', API='https://catatan-belajar-api.anonymousblack987.workers.dev';
const OUT='/home/user/catatan-belajar/docs/screenshots/';
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1280,height:820},deviceScaleFactor:2}); const p=await ctx.newPage();
 const errs=[]; p.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text())}); p.on('pageerror',e=>errs.push('pageerror: '+e.message)); p.on('requestfailed',r=>errs.push('reqfail: '+r.url()+' '+r.failure().errorText));
 const email=`e2e-${Date.now()}@example.com`, pw='sandi-uji-123';
 await p.goto(U); await p.waitForLoadState('networkidle'); await p.screenshot({path:OUT+'01-masuk.png'});
 await p.getByRole('tab',{name:/daftar/i}).click();
 await p.getByLabel('Nama').fill('Penguji E2E'); await p.getByLabel('Email').fill(email); await p.getByLabel('Kata sandi').fill(pw);
 await p.getByRole('button',{name:'Buat akun'}).click();
 await p.getByRole('button',{name:'Tulis catatan baru'}).waitFor();
 await p.getByRole('button',{name:'Tulis catatan baru'}).click();
 await p.getByLabel('Judul catatan').fill('Hukum Termodinamika'); await p.getByLabel('Mata kuliah').fill('Fisika');
 await p.getByLabel('Isi catatan').fill('Energi tidak dapat diciptakan atau dimusnahkan, hanya berubah bentuk. Entropi sistem terisolasi selalu naik.');
 await p.getByRole('button',{name:'Simpan catatan'}).click();
 await p.getByText('Hukum Termodinamika').first().waitFor(); await p.waitForTimeout(800);
 await p.screenshot({path:OUT+'02-catatan-dibuat.png'});
 await p.getByRole('button',{name:'Keluar'}).click();
 await p.getByRole('tab',{name:/masuk/i}).first().waitFor();
 await p.getByLabel('Email').fill(email); await p.getByLabel('Kata sandi').fill(pw);
 await p.getByRole('button',{name:'Masuk',exact:true}).click();
 await p.getByText('Hukum Termodinamika').first().waitFor();
 console.log('CATATAN MASIH ADA SETELAH LOGIN ULANG: ya'); await p.screenshot({path:OUT+'03-masuk-lagi.png'});
 // pencarian
 await p.getByLabel('Cari berdasarkan arti').fill('entropi dan energi'); await p.keyboard.press('Enter'); await p.waitForTimeout(2000); await p.screenshot({path:OUT+'04-cari.png'});
 // beban ~50 request lewat API + dashboard
 const tok=await p.evaluate(()=>{for(const k of Object.keys(localStorage)){const v=localStorage.getItem(k); if(v&&v.split('.').length===3)return v;} return null});
 if(tok){ for(let i=0;i<50;i++){ await fetch(API+(i%3?'/notes':'/me'),{headers:{Authorization:'Bearer '+tok}}).catch(()=>{}); } console.log('beban 50 request dikirim lewat token sesi'); } else console.log('token tidak ditemukan di localStorage');
 await p.goto(U+'/#/monitor'); await p.waitForLoadState('networkidle'); await p.waitForTimeout(2500);
 await p.screenshot({path:OUT+'05-monitor.png',fullPage:true});
 console.log('ERROR KONSOL:',errs.length?errs:'tidak ada');
 await b.close();
})().catch(e=>{console.error('GAGAL',e.message);process.exit(1)});
