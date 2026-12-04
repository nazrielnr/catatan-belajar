# Hasil Lighthouse dan ukur frame (live)

Diuji 2026-12-04 pada https://catatan-belajar-web.vercel.app.

## Lighthouse (halaman login, tanpa masuk)
| Profil | Performance | Accessibility | Best Practices | SEO | FCP | LCP | TBT | CLS |
|---|---|---|---|---|---|---|---|---|
| Ponsel (default) | 100 | 100 | 100 | 100 | 0,9 s | 0,9 s | 0 ms | 0,003 |
| Desktop | 100 | 100 | 100 | 100 | 0,3 s | 0,3 s | 0 ms | 0,001 |

Lighthouse hanya mencapai halaman login. Progressive blur dan transisi ada di layar setelah masuk, jadi diukur terpisah di bawah.

## Frame time setelah masuk (Pixel 7 emulasi, CPU ditahan 4x, render software headless)
`docs/` skrip: perf diukur dengan `requestAnimationFrame` selama scroll daftar (24 catatan, naik-turun) dan pindah tab 5 kali. Lambat = frame > 25 ms.

| Konfigurasi | Scroll p95 | Scroll frame lambat | Pindah tab frame lambat |
|---|---|---|---|
| Progressive blur 6 lapisan, tinggi 120 px (versi awal) | 33,3 ms | 12 / 81 | 9 / 147 |
| Tanpa progressive blur | 16,7 ms | 0 / 81 | 3 / 154 |
| **Progressive blur 3 lapisan, tinggi 96 px (sekarang)** | **16,8 ms** | **0 / 81** | **3 / 152** |

Catatan: render software membesarkan biaya `backdrop-filter` dibanding GPU sungguhan, jadi angka ini batas atas. Perlu dicek di perangkat nyata.

## Setelah header sticky + progressive blur (judul Catatan, Tanya, Akun, bilah editor)
Ukur ulang dengan skrip yang sama: scroll daftar 24 catatan, naik-turun, CPU 4x.

| Konfigurasi | Scroll p95 | Frame lambat saat scroll | Pindah tab frame lambat |
|---|---|---|---|
| Blur header (2 lapisan) + blur bawah (3 lapisan) | 16,8 ms | 0 / 81 | 4 / 152 |
| Tanpa blur | 16,7 ms | 0 / 81 | 3 / 152 |
