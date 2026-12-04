// POST /api/solana/create  {id, token}
// Mengunci kurs SOL/IDR, membuat referensi unik, menyimpannya ke store_orders, lalu mengembalikan link Solana Pay.
// Jumlah SOL dibuat UNIK per order (selisih sangat kecil) agar transfer manual tanpa referensi tetap bisa dicocokkan.
import { json, loadOwnedOrder, solIdrRate, newReference, sbGet, sbPatch, solanaUri, lamportsToSol, merchantOf, QUOTE_MINUTES } from "../../_lib/solana.js";

const view = (env, o) => ({
  reference: o.solana_reference, lamports: Number(o.solana_lamports), sol: lamportsToSol(Number(o.solana_lamports)),
  expires: o.solana_expires_at, merchant: merchantOf(env), uri: solanaUri(env, o.solana_reference, Number(o.solana_lamports), o.id),
});

export async function onRequestPost({ request, env }) {
  try {
    const { order: o, error } = await loadOwnedOrder(env, request);
    if (error) return error;
    if (o.method !== "Solana") return json({ error: "Pesanan ini bukan pembayaran Solana." }, 409);
    if (o.status !== "pending" || o.paid_at) return json({ error: "Pesanan ini sudah selesai." }, 409);
    if (o.solana_reference) return json(view(env, o));   // satu kuotasi per order, aman dipanggil ulang

    let q;
    try { q = await solIdrRate(); } catch (_) { return json({ error: "Kurs SOL belum bisa diambil. Coba lagi sebentar." }, 503); }
    const base = Math.max(1000, Math.ceil(Number(o.total) * 1e9 / q.rate));
    const reference = await newReference();
    const expires = new Date(Date.now() + QUOTE_MINUTES * 60000).toISOString();

    // Hanya satu penulis yang menang: kolom referensi harus masih kosong dan order belum dibayar.
    // Index unik di DB (solana_lamports untuk order pending) menjamin tidak ada dua order dengan jumlah sama; bentrok (409) -> coba offset lain.
    for (let i = 0; i < 8; i++) {
      const lamports = base + 1 + (crypto.getRandomValues(new Uint32Array(1))[0] % 99999);
      try {
        const rows = await sbPatch(env, "store_orders?id=eq." + o.id + "&solana_reference=is.null&paid_at=is.null&status=eq.pending",
          { solana_reference: reference, solana_lamports: lamports, solana_expires_at: expires });
        if (rows.length) return json({ ...view(env, rows[0]), rate: q.rate, rate_source: q.source });
        break;   // kalah balapan dengan penulis lain
      } catch (e) {
        if (e && e.status === 409) continue;
        throw e;
      }
    }
    const again = (await sbGet(env, "store_orders?id=eq." + o.id + "&select=*&limit=1"))[0];
    if (again && again.solana_reference) return json(view(env, again));
    return json({ error: "Gagal menyimpan pembayaran. Coba lagi." }, 500);
  } catch (e) {
    console.error("solana/create", e && e.message);
    return json({ error: "Terjadi kesalahan. Coba lagi." }, 500);
  }
}
