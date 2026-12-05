// POST /api/solana/deposit  {action: "create" | "current" | "status" | "cancel", usd?, id?}   (wajib login: Authorization Bearer <JWT Supabase>)
// Isi saldo lewat Solana. Nominal dalam USD, saldo yang masuk = USD x kurs tetap toko (default Rp20.000), dikreditkan ke profiles.saldo
// lewat fungsi database credit_payment() yang sama dengan setoran QRIS (idempoten: flag credited, kunci baris FOR UPDATE).
// Disimpan di tabel payments (purpose = 'deposit', method = 'solana'). Verifikasi on-chain memakai helper yang sama dengan pesanan:
// transaksi FINALIZED, tidak error, memuat referensi Solana Pay ATAU transfer manual dengan jumlah lamports unik (tepat).
import {
  json, authUserId, sbGet, sbPatch, sbInsert, sbRpc, solUsdRate, usdIdr, newReference, lamportsToSol, merchantOf,
  findPayment, findPaymentByAmount, QUOTE_MINUTES, GRACE_MINUTES,
} from "../../_lib/solana.js";

const MIN_USD = 1, MAX_USD = 250;   // $250 x Rp20.000 = Rp5.000.000 (sama dengan batas deposit QRIS)
const PER_HOUR = 10;                // batas pembuatan setoran Solana per user per jam

const view = (env, d) => {
  const l = Number(d.solana_lamports), sol = lamportsToSol(l);
  return {
    id: d.id, usd: Number(d.usd_amount), idr: Number(d.amount), reference: d.solana_reference, lamports: l, sol,
    expires: d.solana_expires_at, merchant: merchantOf(env),
    uri: "solana:" + merchantOf(env) + "?amount=" + sol + "&reference=" + d.solana_reference + "&label=AlSTORE&message=" + encodeURIComponent("Isi saldo AlSTORE"),
  };
};

const loadMine = async (env, uid, id) => {
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const rows = await sbGet(env, "payments?id=eq." + id + "&user_id=eq." + uid + "&purpose=eq.deposit&method=eq.solana&select=*&limit=1");
  return rows[0] || null;
};

// Periksa on-chain lalu perbarui satu setoran. Mengembalikan "paid" | "pending" | "expired" | "cancel" | "rpc_error".
async function settle(env, d) {
  if (d.credited) return "paid";
  if (d.status === "cancel" || d.status === "expired") return d.status;
  if (d.paid_at) {   // paid_at sudah terisi tapi kredit belum selesai (misal gagal di tengah): ulangi, aman karena idempoten
    await sbRpc(env, "credit_payment", { p_payment_id: d.id });
    return "paid";
  }
  let hit = null;
  try {
    hit = await findPayment(env, d);
    if (!hit) hit = await findPaymentByAmount(env, d);
  } catch (e) { console.error("deposit rpc", e && e.message); return "rpc_error"; }   // RPC gagal != kedaluwarsa

  if (hit) {
    let rows;
    try {
      rows = await sbPatch(env, "payments?id=eq." + d.id + "&status=eq.pending&paid_at=is.null",
        { paid_at: new Date().toISOString(), tx_signature: hit.signature });
    } catch (e) {
      console.error("deposit mark", e && e.status);   // 409 = tx ini sudah melunasi pesanan/setoran lain
      return "pending";
    }
    if (!rows.length) {   // kalah balapan dengan polling lain: cek hasilnya
      const again = (await sbGet(env, "payments?id=eq." + d.id + "&select=*&limit=1"))[0];
      if (again && again.credited) return "paid";
      if (again && again.paid_at) { await sbRpc(env, "credit_payment", { p_payment_id: d.id }); return "paid"; }
      return "pending";
    }
    await sbRpc(env, "credit_payment", { p_payment_id: d.id });
    return "paid";
  }

  const deadline = Date.parse(d.solana_expires_at) + GRACE_MINUTES * 60000;
  if (Date.now() > deadline) {
    await sbPatch(env, "payments?id=eq." + d.id + "&status=eq.pending&paid_at=is.null", { status: "expired" }).catch(e => console.error("deposit expire", e && e.status));
    return "expired";
  }
  return "pending";
}

async function activeOf(env, uid) {
  const rows = await sbGet(env, "payments?user_id=eq." + uid + "&purpose=eq.deposit&method=eq.solana&status=eq.pending&select=*&order=created_at.desc&limit=1");
  return rows[0] || null;
}

async function create(env, request, uid, b) {
  const usd = Math.round(Number(b.usd) * 100) / 100;
  if (!Number.isFinite(usd) || usd < MIN_USD || usd > MAX_USD) return json({ error: "Nominal harus $" + MIN_USD + " sampai $" + MAX_USD + "." }, 400);

  // Satu setoran aktif per user: kalau masih ada yang menunggu, tampilkan itu (jangan dibuat ganda).
  const cur = await activeOf(env, uid);
  if (cur) {
    const st = await settle(env, cur);
    if (st === "paid") return json({ status: "paid", idr: Number(cur.amount) });
    if (st === "pending" || st === "rpc_error") return json({ ...view(env, cur), existing: true });
  }

  const since = new Date(Date.now() - 3600000).toISOString();
  const recent = await sbGet(env, "payments?user_id=eq." + uid + "&purpose=eq.deposit&method=eq.solana&created_at=gte." + since + "&select=id&limit=" + (PER_HOUR + 1));
  if (recent.length >= PER_HOUR) return json({ error: "Terlalu banyak permintaan. Coba lagi beberapa menit lagi." }, 429);

  let q;
  try { q = await solUsdRate(); } catch (_) { return json({ error: "Kurs SOL belum bisa diambil. Coba lagi sebentar." }, 503); }
  const idr = Math.round(usd * usdIdr(env));
  const base = Math.max(1000, Math.ceil(usd * 1e9 / q.rate));
  const reference = await newReference();
  const expires = new Date(Date.now() + QUOTE_MINUTES * 60000).toISOString();
  const ip = (request.headers.get("cf-connecting-ip") || "").slice(0, 64) || null;

  // Index unik di DB menjamin jumlah lamports pending tidak kembar (juga lintas tabel order): bentrok (409) -> coba offset lain.
  for (let i = 0; i < 8; i++) {
    const lamports = base + 1 + (crypto.getRandomValues(new Uint32Array(1))[0] % 99999);
    try {
      const rows = await sbInsert(env, "payments", {
        user_id: uid, purpose: "deposit", method: "solana", amount: idr, usd_amount: usd, status: "pending",
        solana_reference: reference, solana_lamports: lamports, solana_expires_at: expires, expiry_time: expires, client_ip: ip,
      });
      if (rows.length) return json({ ...view(env, rows[0]), rate: q.rate, rate_source: q.source });
    } catch (e) {
      if (e && e.status === 409) {
        const again = await activeOf(env, uid);   // 409 karena user ini sudah punya setoran aktif (balapan)?
        if (again) return json({ ...view(env, again), existing: true });
        continue;
      }
      throw e;
    }
  }
  return json({ error: "Gagal menyimpan setoran. Coba lagi." }, 500);
}

export async function onRequestPost({ request, env }) {
  try {
    const uid = await authUserId(env, request);
    if (!uid) return json({ error: "Masuk dulu untuk isi saldo." }, 401);
    const b = (await request.json().catch(() => null)) || {};

    if (b.action === "create") return await create(env, request, uid, b);

    if (b.action === "current") {
      const cur = await activeOf(env, uid);
      if (!cur) return json({ deposit: null });
      const st = await settle(env, cur);
      if (st === "paid") return json({ deposit: null, status: "paid", idr: Number(cur.amount) });
      if (st === "expired" || st === "cancel") return json({ deposit: null, status: st });
      return json({ deposit: view(env, cur), status: "pending" });
    }

    if (b.action === "status" || b.action === "cancel") {
      const d = await loadMine(env, uid, b.id);
      if (!d) return json({ error: "Setoran tidak ditemukan." }, 404);
      const st = await settle(env, d);   // batal pun periksa on-chain dulu: kalau SOL sudah masuk, setoran tetap dikreditkan
      if (st === "paid") return json({ status: "paid", idr: Number(d.amount) });
      if (st === "expired" || st === "cancel") return json({ status: st });
      if (b.action === "cancel") {
        if (st === "rpc_error") return json({ error: "Jaringan Solana sedang sibuk, pembayaran belum bisa dipastikan. Coba batalkan lagi sebentar." }, 503);
        await sbPatch(env, "payments?id=eq." + d.id + "&status=eq.pending&paid_at=is.null", { status: "cancel" });
        return json({ status: "cancel" });
      }
      return json(st === "rpc_error" ? { status: "pending", rpc_error: true } : { status: "pending", expires: d.solana_expires_at });
    }

    return json({ error: "Aksi tidak dikenal." }, 400);
  } catch (e) {
    console.error("solana/deposit", e && e.message);
    return json({ error: "Terjadi kesalahan. Coba lagi." }, 500);
  }
}
