// Evaluasi pencarian semantik pada API live: 12 catatan, 10 kueri relevan (parafrase), 4 kueri tak relevan.
const API = process.env.API || 'https://catatan-belajar-api.anonymousblack987.workers.dev';
const j = async (p, o = {}, t) => { const r = await fetch(API + p, { ...o, headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: 'Bearer ' + t } : {}) } }); return r.json(); };
const NOTES = [
  ['Hukum Newton', 'Fisika', 'Gaya sama dengan massa kali percepatan. Benda diam tetap diam kecuali ada gaya luar.'],
  ['Termodinamika', 'Fisika', 'Energi tidak dapat diciptakan atau dimusnahkan, hanya berpindah bentuk. Kalor mengalir dari benda panas ke dingin.'],
  ['Mitokondria', 'Biologi', 'Mitokondria adalah organel yang menghasilkan energi (ATP) bagi sel melalui respirasi.'],
  ['Fotosintesis', 'Biologi', 'Tumbuhan mengubah cahaya matahari, air, dan karbon dioksida menjadi glukosa dan oksigen.'],
  ['DNA', 'Biologi', 'DNA menyimpan informasi genetik dalam urutan basa A, T, G, dan C pada untai ganda.'],
  ['Integral', 'Matematika', 'Integral menghitung luas di bawah kurva fungsi.'],
  ['Turunan', 'Matematika', 'Turunan menyatakan laju perubahan sesaat suatu fungsi terhadap variabelnya.'],
  ['Revolusi Prancis', 'Sejarah', 'Pada 1789 rakyat Prancis menggulingkan monarki dan menuntut kebebasan serta kesetaraan.'],
  ['Proklamasi', 'Sejarah', 'Soekarno dan Hatta membacakan teks proklamasi kemerdekaan Indonesia pada 17 Agustus 1945.'],
  ['Ikatan Kovalen', 'Kimia', 'Ikatan kovalen terbentuk ketika dua atom berbagi pasangan elektron.'],
  ['Inflasi', 'Ekonomi', 'Inflasi adalah kenaikan harga barang dan jasa secara umum dan terus-menerus dalam periode tertentu.'],
  ['Indeks Basis Data', 'Informatika', 'Indeks adalah struktur data tambahan yang mempercepat pencarian baris pada tabel basis data.'],
];
const REL = [
  ['benda bergerak karena dorongan', 'Hukum Newton'], ['bagaimana sel menghasilkan tenaga', 'Mitokondria'],
  ['luas di bawah grafik', 'Integral'], ['kejatuhan raja di Eropa', 'Revolusi Prancis'],
  ['bagaimana tanaman membuat makanan dari sinar matahari', 'Fotosintesis'], ['kenaikan harga barang secara umum', 'Inflasi'],
  ['atom berbagi elektron', 'Ikatan Kovalen'], ['seberapa cepat nilai fungsi berubah', 'Turunan'],
  ['pengumuman kemerdekaan Indonesia', 'Proklamasi'], ['membuat pencarian tabel lebih cepat', 'Indeks Basis Data'],
];
const IRR = ['resep nasi goreng', 'jadwal pertandingan sepak bola', 'cara memasang ban sepeda', 'harga tiket pesawat ke Bali'];
(async () => {
  const r = await j('/auth/register', { method: 'POST', body: JSON.stringify({ name: 'Evaluasi', email: `eval-${Date.now()}@example.com`, password: 'rahasia123' }) });
  const t = r.token;
  for (const [title, subject, content] of NOTES) await j('/notes', { method: 'POST', body: JSON.stringify({ title, subject, content }) }, t);
  let top1 = 0, within = 0, lat = [], rows = [];
  for (const [q, want] of REL) {
    const t0 = Date.now(); const h = await j('/search', { method: 'POST', body: JSON.stringify({ query: q }) }, t); lat.push(Date.now() - t0);
    const rank = h.findIndex((x) => x.title === want) + 1;
    if (rank === 1) top1++; if (rank) within++;
    rows.push(`REL  rank=${rank || '-'} n=${h.length} top=${h[0] ? h[0].title + ' ' + h[0].score.toFixed(3) : '-'}  | ${q}`);
  }
  let empty = 0;
  for (const q of IRR) { const h = await j('/search', { method: 'POST', body: JSON.stringify({ query: q }) }, t); if (!h.length) empty++; rows.push(`IRR  n=${h.length} ${h[0] ? h[0].title + ' ' + h[0].score.toFixed(3) : ''} | ${q}`); }
  lat.sort((a, b) => a - b);
  console.log(rows.join('\n'));
  console.log(`\ncatatan=${NOTES.length} relevan=${REL.length}: top1=${top1}/${REL.length}, ada di hasil=${within}/${REL.length}; tak relevan=${IRR.length}: kosong=${empty}/${IRR.length}; latensi /search median=${lat[Math.floor(lat.length / 2)]} ms maks=${lat[lat.length - 1]} ms`);
})();
