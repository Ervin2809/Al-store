// Helper Solana Pay untuk Cloudflare Pages Functions.
// 100% kompatibel Workers: hanya fetch + WebCrypto + BigInt. Tanpa fs/path/qrcode/@solana/web3.js.
// Secret (Cloudflare > Settings > Variables and Secrets): SUPABASE_SERVICE_ROLE_KEY, HELIUS_RPC_URL
export const DEFAULT_SUPABASE_URL = "https://oktbpyuyveqegukfeydy.supabase.co";
export const DEFAULT_MERCHANT = "8vCyFKm32ashhNDC5DFwNmoziVS2xYpmDPsbKwAeppdG";
export const QUOTE_MINUTES = 15;   // kurs & jumlah SOL dikunci selama ini
export const GRACE_MINUTES = 5;    // transaksi yang masuk di masa tenggang tetap diterima sebelum order digagalkan
const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

export const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
export const merchantOf = env => env.MERCHANT_ADDRESS || DEFAULT_MERCHANT;
const sbUrl = env => (env.SUPABASE_URL || DEFAULT_SUPABASE_URL).replace(/\/+$/, "");

export function base58(bytes) {
  let n = 0n;
  for (const b of bytes) n = (n << 8n) | BigInt(b);
  let s = "";
  while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n; }
  for (const b of bytes) { if (b === 0) s = "1" + s; else break; }
  return s;
}

// Public key unik (setara Keypair.generate().publicKey.toBase58()). Ed25519 WebCrypto, cadangan 32 byte acak.
export async function newReference() {
  try {
    const kp = await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
    const raw = new Uint8Array(await crypto.subtle.exportKey("raw", kp.publicKey));
    if (raw.length === 32) return base58(raw);
  } catch (_) { /* runtime tanpa Ed25519 */ }
  return base58(crypto.getRandomValues(new Uint8Array(32)));
}

export function lamportsToSol(l) {
  const whole = Math.floor(l / 1e9), frac = String(l % 1e9).padStart(9, "0").replace(/0+$/, "");
  return frac ? whole + "." + frac : String(whole);
}

export function solanaUri(env, ref, lamports, orderId) {
  return "solana:" + merchantOf(env) + "?amount=" + lamportsToSol(lamports) + "&reference=" + ref + "&label=AlSTORE&message=" + encodeURIComponent("Pesanan " + orderId);
}

async function jget(url, ms = 6000) {
  const r = await fetch(url, { signal: AbortSignal.timeout(ms), headers: { accept: "application/json" } });
  if (!r.ok) throw new Error("http " + r.status);
  return r.json();
}
// Kurs live SOL/IDR: CoinGecko, cadangan (Binance atau Coinbase) x USD/IDR. Nilai di luar batas wajar ditolak.
export async function solIdrRate() {
  const sane = n => Number.isFinite(n) && n > 1e5 && n < 1e8;
  try { const n = Number((await jget("https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=idr"))?.solana?.idr); if (sane(n)) return { rate: n, source: "coingecko" }; } catch (_) {}
  let usd = 0;
  try { usd = Number((await jget("https://api.binance.com/api/v3/ticker/price?symbol=SOLUSDT")).price); } catch (_) {}
  if (!(usd > 1)) { try { usd = Number((await jget("https://api.coinbase.com/v2/prices/SOL-USD/spot"))?.data?.amount); } catch (_) {} }
  if (usd > 1) { try { const n = usd * Number((await jget("https://open.er-api.com/v6/latest/USD"))?.rates?.IDR); if (sane(n)) return { rate: n, source: "usd-cross" }; } catch (_) {} }
  throw new Error("RATE_UNAVAILABLE");
}

// Kurs tetap toko: 1 USD = Rp20.000 (harus sama dengan USD_RATE di app.js). Bisa diganti lewat env USD_IDR_RATE.
export const usdIdr = env => { const n = Number(env && env.USD_IDR_RATE); return Number.isFinite(n) && n > 0 ? n : 20000; };
// Kurs live SOL/USD (setoran dalam USD dibayar dengan nilai pasar SOL): CoinGecko, cadangan Binance lalu Coinbase.
export async function solUsdRate() {
  const sane = n => Number.isFinite(n) && n > 1 && n < 10000;
  try { const n = Number((await jget("https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd"))?.solana?.usd); if (sane(n)) return { rate: n, source: "coingecko" }; } catch (_) {}
  try { const n = Number((await jget("https://api.binance.com/api/v3/ticker/price?symbol=SOLUSDT")).price); if (sane(n)) return { rate: n, source: "binance" }; } catch (_) {}
  try { const n = Number((await jget("https://api.coinbase.com/v2/prices/SOL-USD/spot"))?.data?.amount); if (sane(n)) return { rate: n, source: "coinbase" }; } catch (_) {}
  throw new Error("RATE_UNAVAILABLE");
}

const sbHead =env => { const k = env.SUPABASE_SERVICE_ROLE_KEY; if (!k) throw new Error("SUPABASE_SERVICE_ROLE_KEY belum diisi"); return { apikey: k, Authorization: "Bearer " + k, "Content-Type": "application/json" }; };
export async function sbGet(env, path) {
  const r = await fetch(sbUrl(env) + "/rest/v1/" + path, { headers: sbHead(env) });
  if (!r.ok) throw new Error("supabase " + r.status);
  return r.json();
}
export async function sbPatch(env, path, body) {
  const r = await fetch(sbUrl(env) + "/rest/v1/" + path, { method: "PATCH", headers: { ...sbHead(env), Prefer: "return=representation" }, body: JSON.stringify(body) });
  if (!r.ok) { const e = new Error("supabase " + r.status); e.status = r.status; throw e; }
  return r.json();
}
export async function sbInsert(env, table, body) {
  const r = await fetch(sbUrl(env) + "/rest/v1/" + table, { method: "POST", headers: { ...sbHead(env), Prefer: "return=representation" }, body: JSON.stringify(body) });
  if (!r.ok) { const e = new Error("supabase " + r.status); e.status = r.status; throw e; }
  return r.json();
}
export async function sbRpc(env, fn, args) {
  const r = await fetch(sbUrl(env) + "/rest/v1/rpc/" + fn, { method: "POST", headers: sbHead(env), body: JSON.stringify(args) });
  if (!r.ok) throw new Error("supabase rpc " + r.status);
}
export async function authUserId(env, request) {
  const tok = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (!tok) return null;
  const r = await fetch(sbUrl(env) + "/auth/v1/user", { headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: "Bearer " + tok } });
  if (!r.ok) return null;
  const u = await r.json().catch(() => null);
  return (u && u.id) || null;
}

// Muat order milik pemanggil (token tamu atau JWT user). Mengembalikan {order} atau {error: Response}.
export async function loadOwnedOrder(env, request) {
  const b = await request.json().catch(() => null);
  const id = b && b.id;
  if (typeof id !== "string" || !/^ALS-[A-Z0-9]{12}$/.test(id)) return { error: json({ error: "ID pesanan tidak valid." }, 400) };
  const rows = await sbGet(env, "store_orders?id=eq." + id + "&select=*&limit=1");
  const o = rows[0];
  const uid = o && o.user_id ? await authUserId(env, request) : null;
  const ok = !!o && (o.user_id ? o.user_id === uid : typeof b.token === "string" && o.guest_token === b.token);
  if (!ok) return { error: json({ error: "Pesanan tidak ditemukan." }, 404) };
  return { order: o };
}

export async function rpc(env, method, params) {
  const url = env.HELIUS_RPC_URL;
  if (!url) throw new Error("RPC_NOT_CONFIGURED");
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error("rpc http " + r.status);   // URL (berisi API key) sengaja tidak pernah dimasukkan ke pesan error
  const j = await r.json();
  if (j.error) throw new Error("rpc " + (j.error.message || "error"));
  return j.result;
}

// Cari transaksi FINALIZED yang memuat referensi order, tidak error, dan menaikkan saldo wallet merchant >= jumlah terkunci.
export async function findPayment(env, order) {
  const merchant = merchantOf(env), need = Number(order.solana_lamports);
  if (!order.solana_reference || !Number.isFinite(need) || need <= 0) return null;
  const quoteStart = Date.parse(order.solana_expires_at) - QUOTE_MINUTES * 60000;
  const sigs = await rpc(env, "getSignaturesForAddress", [order.solana_reference, { limit: 10, commitment: "finalized" }]);
  for (const s of sigs || []) {
    if (s.err) continue;
    const tx = await rpc(env, "getTransaction", [s.signature, { encoding: "jsonParsed", commitment: "finalized", maxSupportedTransactionVersion: 0 }]);
    if (!tx || !tx.meta || tx.meta.err !== null) continue;
    if (tx.blockTime && tx.blockTime * 1000 < quoteStart - 120000) continue;
    const keys = (tx.transaction && tx.transaction.message && tx.transaction.message.accountKeys) || [];
    const pub = k => (typeof k === "string" ? k : k.pubkey);
    const mi = keys.findIndex(k => pub(k) === merchant), ri = keys.findIndex(k => pub(k) === order.solana_reference);
    if (mi < 0 || ri < 0) continue;
    if (typeof keys[mi] === "object" && keys[mi].signer) continue;   // merchant tidak boleh menandatangani transaksi pembayarannya sendiri
    const delta = Number(tx.meta.postBalances[mi]) - Number(tx.meta.preBalances[mi]);
    if (delta >= need) return { signature: s.signature, delta };
  }
  return null;
}

// ---- Mode transfer manual (dari exchange / dompet tanpa Solana Pay): tanpa referensi ----
// Dicocokkan lewat jumlah lamports yang UNIK per order (dijamin index unik di DB untuk order pending).
// Syarat ketat: transaksi finalized, tidak error, saldo merchant naik TEPAT sebesar jumlah terkunci (bukan >=, supaya
// pembayaran order lain yang lebih besar tidak salah dikreditkan), merchant bukan penanda tangan, dan waktu blok di dalam masa kuotasi.
// Satu transaksi hanya bisa melunasi satu order (unique tx_signature di DB, dicek di status.js).
const TX_CACHE = new Map();            // signature -> hasil parse (transaksi finalized tidak berubah)
let SIG_CACHE = { t: 0, v: [] };      // daftar signature merchant, di-cache beberapa detik agar polling tidak membanjiri RPC
export async function findPaymentByAmount(env, order) {
  const merchant = merchantOf(env), need = Number(order.solana_lamports);
  if (!Number.isFinite(need) || need <= 0 || !order.solana_expires_at) return null;
  const expMs = Date.parse(order.solana_expires_at);
  const startMs = expMs - QUOTE_MINUTES * 60000 - 30000, endMs = expMs + GRACE_MINUTES * 60000;
  if (Date.now() - SIG_CACHE.t > 4000) {
    const v = await rpc(env, "getSignaturesForAddress", [merchant, { limit: 40, commitment: "finalized" }]);
    SIG_CACHE = { t: Date.now(), v: Array.isArray(v) ? v : [] };
  }
  for (const s of SIG_CACHE.v) {
    if (s.err) continue;
    if (s.blockTime && (s.blockTime * 1000 < startMs || s.blockTime * 1000 > endMs)) continue;
    let r = TX_CACHE.get(s.signature);
    if (!r) {
      const tx = await rpc(env, "getTransaction", [s.signature, { encoding: "jsonParsed", commitment: "finalized", maxSupportedTransactionVersion: 0 }]);
      if (!tx || !tx.meta) continue;   // belum tersedia: coba lagi di polling berikutnya
      const keys = (tx.transaction && tx.transaction.message && tx.transaction.message.accountKeys) || [];
      const pub = k => (typeof k === "string" ? k : k.pubkey);
      const mi = keys.findIndex(k => pub(k) === merchant);
      r = { ok: false, delta: 0, bt: tx.blockTime ? tx.blockTime * 1000 : 0 };
      if (tx.meta.err === null && mi >= 0 && !(typeof keys[mi] === "object" && keys[mi].signer)) {
        r.ok = true; r.delta = Number(tx.meta.postBalances[mi]) - Number(tx.meta.preBalances[mi]);
      }
      if (TX_CACHE.size > 500) TX_CACHE.clear();
      TX_CACHE.set(s.signature, r);
    }
    if (!r.ok || r.delta !== need) continue;
    if (r.bt && (r.bt < startMs || r.bt > endMs)) continue;
    return { signature: s.signature, delta: r.delta };
  }
  return null;
}
