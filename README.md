# Catatan Belajar

Tulis catatan kuliah, cari berdasarkan arti, lalu tanya balik ke catatanmu sendiri.

| Bagian | Teknologi | Folder |
|---|---|---|
| Frontend | Vite + React, deploy di Vercel | `web/` |
| API | Hono di Cloudflare Workers + Workers AI (embedding `bge-m3`, jawaban Llama 3.3) | `api/` |
| Database | Neon Postgres + pgvector + Row Level Security | `db/schema.sql` |

## Menjalankan
- API: `cd api && npm i && npx wrangler deploy`. Secret lewat `wrangler secret put DATABASE_URL` dan `JWT_SECRET`.
- Web: `cd web && npm i && npm run dev`. Alamat API di `web/.env.*` (`VITE_API_URL`).
- `ALLOWED_ORIGINS` di `api/wrangler.jsonc` harus berisi domain frontend (CORS).
- Dashboard monitoring ada di `/#/monitor`.
- Aplikasi live: https://catatan-belajar-web.vercel.app (API: https://catatan-belajar-api.anonymousblack987.workers.dev). Bukti uji: `docs/hasil-uji.md`, `docs/screenshots/`, `docs/e2e.js`.
