// POST /api/crypto/order  {action: "create" | "status", id, token, tx?}
// create: kunci kurs koin/IDR + jumlah UNIK (satuan 1e-8) untuk pesanan BNB/BTC. Aman dipanggil ulang (satu kuotasi per pesanan).
// status: verifikasi on-chain (BNB lewat TX hash, BTC otomatis). Setelah lunas, paid_at terisi dan Edge Function checkout mengirim key.
import { json, sbGet, sbPatch, authUserId } from "../../_lib/solana.js";
import { coinOf, merchants, idrRate, unitsToStr, payUri, randOffset, settle } from "../../_lib/crypto.js";

const view = (coin, addr, o) => ({
  coin: coin.code, network: coin.net, address: addr, units: Number(o.crypto_units), amount: unitsToStr(o.crypto_units),
  expires: o.crypto_expires_at, uri: payUri(coin, addr, o.crypto_units, "Pesanan " + o.id), tx: o.crypto_tx_hint || o.tx_signature || null,
});

export async function onRequestPost({ request, env }) {
  try {
    const b = (await request.json().catch(() => null)) || {};
    if (typeof b.id !== "string" || !/^ALS-[A-Z0-9]{12}$/.test(b.id)) return json({ error: "ID pesanan tidak valid." }, 400);
    const o = (await sbGet(env, "store_orders?id=eq." + b.id + "&select=*&limit=1"))[0];
    const uid = o && o.user_id ? await authUserId(env, request) : null;
    if (!o || !(o.user_id ? o.user_id === uid : typeof b.token === "string" && o.guest_token === b.token)) return json({ error: "Pesanan tidak ditemukan." }, 404);
    const coin = coinOf(o.method);
    if (!coin) return json({ error: "Pesanan ini bukan pembayaran crypto." }, 409);
    const addr = (await merchants(env))[coin.code];
    if (!addr) return json({ error: "Pembayaran " + coin.code + " belum dibuka. Hubungi admin." }, 503);

    if (b.action === "create") {
      if (o.status !== "pending" || o.paid_at) return json({ error: "Pesanan ini sudah selesai." }, 409);
      if (o.crypto_units) return json(view(coin, addr, o));
      let q;
      try { q = await idrRate(coin); } catch (_) { return json({ error: "Kurs " + coin.code + " belum bisa diambil. Coba lagi sebentar." }, 503); }
      const base = Math.max(1, Math.ceil(Number(o.total) * 1e8 / q.rate));
      const expires = new Date(Date.now() + coin.quoteMin * 60000).toISOString();
      for (let i = 0; i < 8; i++) {
        try {
          const rows = await sbPatch(env, "store_orders?id=eq." + o.id + "&crypto_units=is.null&paid_at=is.null&status=eq.pending",
            { crypto_units: base + randOffset(coin), crypto_expires_at: expires, crypto_rate: q.rate });
          if (rows.length) return json({ ...view(coin, addr, rows[0]), rate: q.rate, rate_source: q.source });
          break;
        } catch (e) { if (e && e.status === 409) continue; throw e; }
      }
      const again = (await sbGet(env, "store_orders?id=eq." + o.id + "&select=*&limit=1"))[0];
      if (again && again.crypto_units) return json(view(coin, addr, again));
      return json({ error: "Gagal menyimpan pembayaran. Coba lagi." }, 500);
    }

    if (b.action === "status") {
      if (o.status === "done") return json({ status: "paid", tx: o.tx_signature || null });
      if (o.status === "fail") return json({ status: "failed" });
      const r = await settle(env, coin, addr, "store_orders", o, b.tx);
      if (r.status === "expired") return json({ status: "expired" });
      return json(r);
    }
    return json({ error: "Aksi tidak dikenal." }, 400);
  } catch (e) {
    console.error("crypto/order", e && e.message);
    return json({ error: "Terjadi kesalahan. Coba lagi." }, 500);
  }
}
