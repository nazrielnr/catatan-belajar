# Hasil uji API (backend live)

Dijalankan 2026-12-04 terhadap https://catatan-belajar-api.anonymousblack987.workers.dev. Token disembunyikan. Skrip: `docs/uji.sh`.

```
## Registrasi dua akun uji
{"token":"<disembunyikan>","user":{"id":"bb3f52c2-c56a-4556-8097-1dbdd380242f","email":"uji-a-109328294@example.com","name":"Uji A"}}
[HTTP 201]
{"token":"<disembunyikan>","user":{"id":"b5068afe-3bc0-4799-8b1b-57242716442f","email":"uji-b-109328294@example.com","name":"Uji B"}}
[HTTP 201]
## A membuat catatan
{"id":"de0ddc6f-e6fc-46ac-b354-f99d5b0d271e","title":"Hukum Newton","content":"Gaya sama dengan massa kali percepatan. Benda diam tetap diam kecuali ada gaya luar.","subject":"Fisika","created_at":"2026-12-04T08:25:19.629Z","updated_at":"2026-12-04T08:25:19.629Z"}
[HTTP 201]
## B membuat catatan
{"id":"6894d2f6-fa0f-4c3b-8c8e-3ce034442922","title":"Fotosintesis","content":"Tumbuhan mengubah cahaya matahari, air, dan karbon dioksida menjadi glukosa dan oksigen.","subject":"Biologi","created_at":"2026-12-04T08:25:20.339Z","updated_at":"2026-12-04T08:25:20.339Z"}
[HTTP 201]
## A membaca catatannya sendiri
{"id":"de0ddc6f-e6fc-46ac-b354-f99d5b0d271e","title":"Hukum Newton","content":"Gaya sama dengan massa kali percepatan. Benda diam tetap diam kecuali ada gaya luar.","subject":"Fisika","created_at":"2026-12-04T08:25:19.629Z","updated_at":"2026-12-04T08:25:19.629Z"}
[HTTP 200]
## A mengubah catatannya sendiri
{"id":"de0ddc6f-e6fc-46ac-b354-f99d5b0d271e","title":"Hukum Newton (revisi)","content":"F = m a. Hukum I: kelembaman. Hukum III: aksi-reaksi.","subject":"Fisika","created_at":"2026-12-04T08:25:19.629Z","updated_at":"2026-12-04T08:25:21.486Z"}
[HTTP 200]
## B membaca catatan A (harus 404)
{"error":"Catatan tidak ditemukan."}
[HTTP 404]
## B mengubah catatan A (harus 404)
{"error":"Catatan tidak ditemukan."}
[HTTP 404]
## B menghapus catatan A (harus 404)
{"error":"Catatan tidak ditemukan."}
[HTTP 404]
## Daftar catatan B (tidak memuat catatan A)
ada id A: False
## A masih punya catatannya (judul tidak berubah oleh B)
"title":"Hukum Newton (revisi)"
## Tanpa token (harus 401)
{"error":"Masuk dulu untuk melanjutkan."}
[HTTP 401]
## Pencarian semantik oleh A (tambah beberapa catatan)
### query: benda bergerak karena dorongan
  0.463  Hukum Newton (revisi)
  0.434  Integral
  0.371  Mitokondria
  0.305  Revolusi Prancis
### query: bagaimana sel menghasilkan tenaga
  0.564  Mitokondria
  0.344  Hukum Newton (revisi)
  0.336  Integral
  0.301  Revolusi Prancis
### query: luas di bawah grafik
  0.598  Integral
  0.377  Hukum Newton (revisi)
  0.318  Mitokondria
  0.270  Revolusi Prancis
### query: kejatuhan raja di Eropa
  0.420  Revolusi Prancis
  0.292  Integral
  0.275  Hukum Newton (revisi)
  0.211  Mitokondria
### query: resep nasi goreng
  0.321  Integral
  0.320  Hukum Newton (revisi)
  0.275  Mitokondria
  0.264  Revolusi Prancis
## Beban ~50 request
50 request terkirim
{"service":"catatan-belajar-api","window_minutes":60,"units":{"rate":"permintaan/menit","latency":"ms"},"series":[{"t":"2026-12-04T08:15:00.000Z","requests":2,"avg_ms":370,"p95_ms":703,"errors":0},{"t":"2026-12-04T08:16:00.000Z","requests":18,"avg_ms":724.8,"p95_ms":969.4,"errors":3},{"t":"2026-12-04T08:17:00.000Z","requests":3,"avg_ms":767,"p95_ms":1185,"errors":0},{"t":"2026-12-04T08:19:00.000Z","requests":9,"avg_ms":584.2,"p95_ms":1139.6,"errors":0},{"t":"2026-12-04T08:25:00.000Z","requests":70,"avg_ms":286.7,"p95_ms":887.7,"errors":0}],"routes":[{"method":"GET","route":"/notes","requests":24,"avg_ms":320},{"method":"GET","route":"/health","requests":21,"avg_ms":0},{"method":"POST","route":"/notes","requests":11,"avg_ms":739.6},{"method":"POST","route":"/search","requests":10,"avg_ms":506},{"method":"GET","route":"/me","requests":8,"avg_ms":501.6},{"method":"POST","route":"/auth/register","requests":8,"avg_ms":628.4},{"method":"POST","route":"/ask","requests":5,"avg_ms":1023},{"method":"GET","route":"/notes/:id","requests":4,"avg_ms":628.3},{"method":"PUT","route":"/notes/:id","requests":3,"avg_ms":560.3},{"method":"GET","route":"unmatched","requests":3,"avg_ms":0}]}
[HTTP 200]
```

## Tambahan: metrik CPU dan format Prometheus

CPU dari Cloudflare GraphQL Analytics (P99, ms per permintaan, resolusi 5 menit); RAM tidak disediakan platform. Endpoint `/metrics/prometheus` (teks Prometheus) siap di-scrape oleh Grafana Cloud/Prometheus:
```
catatan_http_requests_total{service="catatan-belajar-api",method="POST",route="/auth/register",status="201"} 10
# HELP catatan_http_requests_last_minute Laju permintaan 1 menit terakhir (permintaan/menit).
# TYPE catatan_http_requests_last_minute gauge
catatan_http_requests_last_minute{service="catatan-belajar-api"} 31
# HELP catatan_http_duration_ms Waktu respons 1 menit terakhir (milidetik).
# TYPE catatan_http_duration_ms gauge
catatan_http_duration_ms{service="catatan-belajar-api",stat="avg"} 376.3
catatan_http_duration_ms{service="catatan-belajar-api",stat="p95"} 1288.5
```
