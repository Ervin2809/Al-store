# CS Chat 24 Jam — Panduan Setup (versi sederhana)

Isi folder: `schema.sql` (database) · `worker.js` (otak bot) · `wrangler.toml` (opsional, untuk terminal) · README ini.

---
## LANGKAH 1 — Database (Supabase)
1. Buka project Supabase → **SQL Editor** → **New query**.
2. Tempel seluruh isi `schema.sql` → **Run**. Harus sukses tanpa error merah.
3. Catat dua hal di **Project Settings → API**:
   - **Project URL** → untuk `SUPABASE_URL`
   - **service_role key** (rahasia) → untuk `SUPABASE_SERVICE_ROLE_KEY`

## LANGKAH 2 — Buat Worker (Cloudflare, bisa dari HP)
1. `dash.cloudflare.com` → **Workers & Pages** → **Create** → **Start with Hello World** → beri nama `cs-chat` → **Deploy**.
2. Klik **Edit code** → hapus semua isi → tempel seluruh `worker.js` → **Deploy**.
3. Isi `STORE_KNOWLEDGE` di bagian atas `worker.js` dengan info tokomu (harga, cara pakai, refund). **AI hanya menjawab dari sini.**

## LANGKAH 3 — Pasang API key AI
Buka Worker → **Settings → Variables and Secrets → Add**. Nama harus persis sama.
Key AI selalu bertipe **Secret**. Jangan pernah ditempel di chat/WA/file.

| AI | Dapat key di | Nama secret | Wajib? |
|---|---|---|---|
| **Gemini** (utama) | `aistudio.google.com/apikey` → Create API key | `GEMINI_API_KEY` | Ya |
| **Mistral** (cadangan 1) | `console.mistral.ai` → API Keys | `MISTRAL_API_KEY` | Tidak |
| **OpenRouter** (cadangan 2) | `openrouter.ai/keys` | `OPENROUTER_API_KEY` + variabel Text `OPENROUTER_MODEL` (model berakhiran `:free`, lihat `openrouter.ai/models`) | Tidak |
| **Cerebras** (cadangan 3) | `cloud.cerebras.ai` → API Keys | `CEREBRAS_API_KEY` + variabel Text `CEREBRAS_MODEL` | Tidak |

Urutan pemakaian: Gemini → model Gemini cadangan → Mistral → OpenRouter → Cerebras. Yang key-nya belum diisi otomatis dilewati. Mulai dari Gemini saja sudah cukup.

Catatan model:
- Default Gemini `gemini-3.5-flash`. Model `gemini-2.5-flash` kemungkinan sudah dimatikan Google, jadi jangan dipakai. Mau ganti model: tambah variabel Text `GEMINI_MODEL`.
- Cek nama model yang tersedia: `curl https://api.mistral.ai/v1/models -H "Authorization: Bearer KEY"` (Cerebras: `https://api.cerebras.ai/v1/models`).
- Tier gratis ada batas per menit/hari. Kalau chat ramai, cadangan akan ikut bekerja otomatis.

## LANGKAH 4 — Variabel lain
Tambahkan **Secret**:
- `SUPABASE_SERVICE_ROLE_KEY`

Tambahkan **Text**:
- `SUPABASE_URL`
- `ALLOWED_ORIGINS` — (nanti, opsional) domain webmu, mis. `https://al-store.biz.id`. Kosong = semua situs boleh.

Opsional: `REQUIRE_CONTACT_MATCH` = `1` (pelanggan harus menyebut email/WA order sebelum key diberikan — disarankan setelah Drip dipasang), `ADMIN_WEBHOOK_URL` (Secret, notifikasi ke Discord/n8n saat butuh admin).

Lalu klik **Deploy**.

## LANGKAH 5 — Tes
Buka `https://cs-chat.<akunmu>.workers.dev/health` → harus muncul `{"ok":true}`.
Tes chat dari terminal/Postman:
```bash
curl -s -X POST https://cs-chat.<akunmu>.workers.dev/chat -H 'Content-Type: application/json' \
  -d '{"session_id":"tes1234567890abcdef","message":"halo kak, cara pakai key gimana?"}'
```

## LANGKAH 6 — Sambungkan ke website
```js
const API = "https://cs-chat.<akunmu>.workers.dev";
const sid = localStorage.cs_sid ||= crypto.randomUUID().replaceAll("-", "");   // 32 karakter, jangan dibagikan

async function send(message, file) {
  let image;
  if (file) {  // kecilkan dulu supaya < 4MB
    const b64 = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result.split(",")[1]); fr.readAsDataURL(file); });
    image = { mime: file.type, data: b64 };
  }
  const res = await fetch(API + "/chat", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ session_id: sid, message, image }) });
  return (await res.json()).reply;   // tampilkan sebagai teks biasa (jangan innerHTML)
}
```

### Format request / response
`POST /chat` — request: `{ "session_id": "...", "message": "...", "image": {"mime":"image/jpeg","data":"<base64>"} }` (`image` opsional).
Response: `{ "reply": "...", "escalated": false, "transaction": { "trx_id": "...", "situasi": "...", "key_delivered": false } | null }`.
Error: `400 bad_session_id|bad_json|empty|bad_image`, `429 rate_limited`, `500 server_error` — jika ada `reply`, tampilkan saja.
`GET /history?session_id=...` → `{ "messages": [{ "role": "user|assistant", "content": "...", "created_at": "..." }] }`.

---
## Status key / Drip (nanti)
Selama `PROVIDER_URL` kosong, bot **tidak mengirim key**: pelanggan yang minta key diteruskan ke admin (kamu kirim manual), dan data transaksi tidak diubah. Setelah punya API key Drip (akun Seller/Reseller), kabari untuk dipasangkan endpoint `POST /order` dan Service Binding `DRIP`.

Bot membaca pesanan dari tabel Supabase `transactions`. Pastikan pesanan yang sudah dibayar tercatat di tabel itu.

## Keamanan
- Key AI / service_role yang pernah tertulis di chat atau WA **wajib dibuat ulang**.
- Jangan taruh `service_role` atau API key AI di kode website (frontend).
- Pelanggan bisa lihat antrean admin lewat `select * from admin_escalations;` di Supabase.
