// POST /api/crypto/deposit  {coin: "BNB"|"ETH"|"POL"|"BTC", action: "create" | "current" | "status" | "cancel", usd?, id?, tx?}  (wajib login)
// Isi saldo lewat BNB/ETH/POL/BTC. Nominal USD, saldo masuk = USD x kurs tetap toko (default Rp20.000), dikreditkan lewat credit_payment().
// Disimpan di tabel payments (purpose='deposit', method='bnb'|'btc'). Satu setoran aktif per user per koin.
import { json, authUserId, sbGet, sbPatch, sbInsert, usdIdr } from "../../_lib/solana.js";
import { coinOf, merchants, usdRate, unitsToStr, payUri, randOffset, settle } from "../../_lib/crypto.js";

const MAX_USD = 250, PER_HOUR = 10;
const view = (coin, addr, d) => ({
  id: d.id, coin: coin.code, network: coin.net, usd: Number(d.usd_amount), idr: Number(d.amount), address: addr,
  units: Number(d.crypto_units), amount: unitsToStr(d.crypto_units), expires: d.crypto_expires_at,
  uri: payUri(coin, addr, d.crypto_units, "Isi saldo AlSTORE"), tx: d.crypto_tx_hint || d.tx_signature || null,
});
const activeOf = async (env, uid, coin) => (await sbGet(env, "payments?user_id=eq." + uid + "&purpose=eq.deposit&method=eq." + coin.dep + "&status=eq.pending&select=*&order=created_at.desc&limit=1"))[0] || null;
const loadMine = async (env, uid, coin, id) => {
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  return (await sbGet(env, "payments?id=eq." + id + "&user_id=eq." + uid + "&purpose=eq.deposit&method=eq." + coin.dep + "&select=*&limit=1"))[0] || null;
};

export async function onRequestPost({ request, env }) {
  try {
    const uid = await authUserId(env, request);
    if (!uid) return json({ error: "Masuk dulu untuk isi saldo." }, 401);
    const b = (await request.json().catch(() => null)) || {};
    const profile = (await sbGet(env, "profiles?id=eq." + uid + "&select=role,is_reseller&limit=1"))[0] || {};
    if (profile.role === "admin") return json({ error: "Akun admin menggunakan saldo Drip dan tidak perlu top up." }, 403);
    const minUsd = profile.is_reseller || profile.role === "reseller" ? 1 : 0.1;
    const coin = coinOf(b.coin);
    if (!coin) return json({ error: "Koin tidak dikenal." }, 400);
    const addr = (await merchants(env))[coin.code];
    if (!addr) return json({ error: "Isi saldo " + coin.code + " belum dibuka." }, 503);

    if (b.action === "current") {
      const cur = await activeOf(env, uid, coin);
      if (!cur) return json({ deposit: null });
      const r = await settle(env, coin, addr, "payments", cur);
      if (r.status === "paid") return json({ deposit: null, status: "paid", idr: Number(cur.amount) });
      if (r.status !== "pending") return json({ deposit: null, status: r.status });
      return json({ deposit: view(coin, addr, cur), ...r });
    }

    if (b.action === "create") {
      const usd = Math.round(Number(b.usd) * 100) / 100;
      if (!Number.isFinite(usd) || usd < minUsd || usd > MAX_USD) return json({ error: "Minimal top up crypto $" + minUsd.toFixed(2) + " dan maksimal $" + MAX_USD + "." }, 400);
      const cur = await activeOf(env, uid, coin);
      if (cur) {
        const r = await settle(env, coin, addr, "payments", cur);
        if (r.status === "paid") return json({ status: "paid", idr: Number(cur.amount) });
        if (r.status === "pending") return json({ ...view(coin, addr, cur), existing: true });
      }
      const since = new Date(Date.now() - 3600000).toISOString();
      const recent = await sbGet(env, "payments?user_id=eq." + uid + "&purpose=eq.deposit&method=in.(bnb,eth,pol,btc)&created_at=gte." + since + "&select=id&limit=" + (PER_HOUR + 1));
      if (recent.length >= PER_HOUR) return json({ error: "Terlalu banyak permintaan. Coba lagi beberapa menit lagi." }, 429);
      let q;
      try { q = await usdRate(coin); } catch (_) { return json({ error: "Kurs " + coin.code + " belum bisa diambil. Coba lagi sebentar." }, 503); }
      const base = Math.max(1, Math.ceil(usd * 1e8 / q.rate));
      const expires = new Date(Date.now() + coin.quoteMin * 60000).toISOString();
      const ip = (request.headers.get("cf-connecting-ip") || "").slice(0, 64) || null;
      for (let i = 0; i < 8; i++) {
        try {
          const rows = await sbInsert(env, "payments", {
            user_id: uid, purpose: "deposit", method: coin.dep, amount: Math.round(usd * usdIdr(env)), usd_amount: usd, status: "pending",
            crypto_units: base + randOffset(coin), crypto_expires_at: expires, expiry_time: expires, crypto_rate: q.rate, client_ip: ip,
          });
          if (rows.length) return json({ ...view(coin, addr, rows[0]), rate: q.rate, rate_source: q.source });
        } catch (e) {
          if (e && e.status === 409) { const again = await activeOf(env, uid, coin); if (again) return json({ ...view(coin, addr, again), existing: true }); continue; }
          throw e;
        }
      }
      return json({ error: "Gagal menyimpan setoran. Coba lagi." }, 500);
    }

    if (b.action === "status" || b.action === "cancel") {
      const d = await loadMine(env, uid, coin, b.id);
      if (!d) return json({ error: "Setoran tidak ditemukan." }, 404);
      const r = await settle(env, coin, addr, "payments", d, b.tx);   // batal pun cek on-chain dulu
      if (r.status === "paid") return json({ status: "paid", idr: Number(d.amount) });
      if (r.status !== "pending") return json({ status: r.status });
      if (b.action === "cancel") {
        if (r.rpc_error) return json({ error: "Jaringan sedang sibuk, pembayaran belum bisa dipastikan. Coba lagi sebentar." }, 503);
        if (r.seen || r.confirming) return json({ error: "Pembayaran sudah terlihat di jaringan, tunggu konfirmasi. Setoran tidak bisa dibatalkan." }, 409);
        await sbPatch(env, "payments?id=eq." + d.id + "&status=eq.pending&paid_at=is.null", { status: "cancel" });
        return json({ status: "cancel" });
      }
      return json(r);
    }
    return json({ error: "Aksi tidak dikenal." }, 400);
  } catch (e) {
    console.error("crypto/deposit", e && e.message);
    return json({ error: "Terjadi kesalahan. Coba lagi." }, 500);
  }
}
