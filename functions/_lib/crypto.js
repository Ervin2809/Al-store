// Helper pembayaran BNB (BNB Smart Chain) & BTC untuk Cloudflare Pages Functions. Pola sama dengan Solana:
// kurs live dikunci, jumlah UNIK per pesanan (satuan 1e-8 koin), verifikasi on-chain di server.
//  - BNB: transfer native BNB ke alamat EVM Phantom. Dibayar dari Phantom (tx hash otomatis dikirim) atau transfer
//         manual lalu tempel TX hash. Diverifikasi lewat RPC BSC: tujuan, jumlah TEPAT, status sukses, konfirmasi, waktu blok.
//  - BTC: transfer ke alamat Bitcoin Phantom (Native SegWit bc1q... disarankan). Dideteksi otomatis lewat mempool.space
//         (cadangan blockstream.info): output ke alamat toko dengan jumlah satoshi TEPAT. Lunas setelah 1 konfirmasi.
// Alamat tujuan: env BNB_MERCHANT / BTC_MERCHANT, atau tabel Supabase ai_config key crypto_bnb_address / crypto_btc_address.
import { sbGet, sbPatch, sbRpc } from "./solana.js";

export const COINS = {
  BNB: { code: "BNB", dep: "bnb", net: "BNB Smart Chain (BEP20)", quoteMin: 15, graceMin: 5, offsetMax: 999, conf: 3,
         cg: "binancecoin", binance: "BNBUSDT", coinbase: null, usd: [20, 50000],
         envKey: "BNB_MERCHANT", cfgKey: "crypto_bnb_address", valid: a => /^0x[0-9a-fA-F]{40}$/.test(a) },
  BTC: { code: "BTC", dep: "btc", net: "Bitcoin", quoteMin: 30, graceMin: 15, offsetMax: 199, conf: 1,
         cg: "bitcoin", binance: "BTCUSDT", coinbase: "BTC-USD", usd: [1000, 5000000],
         envKey: "BTC_MERCHANT", cfgKey: "crypto_btc_address", valid: a => /^(bc1[02-9ac-hj-np-z]{11,71}|[13][1-9A-HJ-NP-Za-km-z]{25,34})$/.test(a) },
};
export const coinOf = c => COINS[String(c || "").toUpperCase()] || null;

// ---- alamat toko (dibaca ulang tiap 60 dtk supaya perubahan di ai_config langsung berlaku) ----
let ADDR = { t: 0, v: {} };
export async function merchants(env) {
  if (Date.now() - ADDR.t > 60000) {
    const v = {};
    let cfg = [];
    try { cfg = await sbGet(env, "ai_config?key=in.(crypto_bnb_address,crypto_btc_address)&select=key,value"); } catch (_) {}
    for (const c of Object.values(COINS)) {
      const a = String(env[c.envKey] || (cfg.find(r => r.key === c.cfgKey) || {}).value || "").trim();
      if (c.valid(a)) v[c.code] = c.code === "BNB" ? a.toLowerCase() : a;
    }
    ADDR = { t: Date.now(), v };
  }
  return ADDR.v;
}

// ---- angka: satuan 1e-8 koin ----
export const unitsToStr = u => { u = Number(u); const w = Math.floor(u / 1e8), f = String(u % 1e8).padStart(8, "0").replace(/0+$/, ""); return f ? w + "." + f : String(w); };
export const unitsToWei = u => BigInt(u) * 10000000000n;
export function payUri(coin, addr, units, label) {
  if (coin.code === "BTC") return "bitcoin:" + addr + "?amount=" + unitsToStr(units) + "&label=AlSTORE&message=" + encodeURIComponent(label);
  return "ethereum:" + addr + "@56?value=" + unitsToWei(units).toString();
}
export const randOffset = coin => 1 + (crypto.getRandomValues(new Uint32Array(1))[0] % coin.offsetMax);

// ---- kurs ----
async function jget(url, ms = 6000) {
  const r = await fetch(url, { signal: AbortSignal.timeout(ms), headers: { accept: "application/json" } });
  if (!r.ok) throw new Error("http " + r.status);
  return r.json();
}
export async function usdRate(coin) {
  const sane = n => Number.isFinite(n) && n > coin.usd[0] && n < coin.usd[1];
  try { const n = Number((await jget("https://api.coingecko.com/api/v3/simple/price?ids=" + coin.cg + "&vs_currencies=usd"))?.[coin.cg]?.usd); if (sane(n)) return { rate: n, source: "coingecko" }; } catch (_) {}
  try { const n = Number((await jget("https://api.binance.com/api/v3/ticker/price?symbol=" + coin.binance)).price); if (sane(n)) return { rate: n, source: "binance" }; } catch (_) {}
  if (coin.coinbase) { try { const n = Number((await jget("https://api.coinbase.com/v2/prices/" + coin.coinbase + "/spot"))?.data?.amount); if (sane(n)) return { rate: n, source: "coinbase" }; } catch (_) {} }
  throw new Error("RATE_UNAVAILABLE");
}
export async function idrRate(coin) {
  const sane = n => Number.isFinite(n) && n > coin.usd[0] * 10000 && n < coin.usd[1] * 25000;
  try { const n = Number((await jget("https://api.coingecko.com/api/v3/simple/price?ids=" + coin.cg + "&vs_currencies=idr"))?.[coin.cg]?.idr); if (sane(n)) return { rate: n, source: "coingecko" }; } catch (_) {}
  const u = await usdRate(coin);
  const n = u.rate * Number((await jget("https://open.er-api.com/v6/latest/USD"))?.rates?.IDR);
  if (sane(n)) return { rate: n, source: "usd-cross" };
  throw new Error("RATE_UNAVAILABLE");
}

// ---- BNB Smart Chain ----
const BSC_RPCS = ["https://bsc-dataseed.bnbchain.org", "https://bsc-rpc.publicnode.com", "https://bsc-dataseed1.binance.org"];
async function bsc(env, method, params) {
  const list = env.BSC_RPC_URL ? [env.BSC_RPC_URL, ...BSC_RPCS] : BSC_RPCS;
  let last;
  for (const url of list) {
    try {
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(8000) });
      if (!r.ok) throw new Error("http " + r.status);
      const j = await r.json();
      if (j.error) throw new Error(j.error.message || "rpc");
      return j.result;
    } catch (e) { last = e; }
  }
  throw new Error("BSC_RPC " + (last && last.message));
}
export const isEvmHash = h => typeof h === "string" && /^0x[0-9a-fA-F]{64}$/.test(h);

// Periksa satu TX BNB. state: ok | wait (belum masuk blok / kurang konfirmasi) | unknown (belum terlihat) | bad (bukan pembayaran ini)
export async function checkBnbTx(env, addr, row, hash) {
  const tx = await bsc(env, "eth_getTransactionByHash", [hash]);
  if (!tx) return { state: "unknown" };
  if (String(tx.to || "").toLowerCase() !== addr) return { state: "bad", reason: "Alamat tujuan TX ini bukan alamat toko." };
  if (BigInt(tx.value) !== unitsToWei(row.crypto_units)) return { state: "bad", reason: "Jumlah BNB di TX ini tidak sama persis dengan tagihan." };
  if (!tx.blockNumber) return { state: "wait" };
  const rc = await bsc(env, "eth_getTransactionReceipt", [hash]);
  if (!rc) return { state: "wait" };
  if (rc.status !== "0x1") return { state: "bad", reason: "Transaksi gagal di jaringan." };
  const head = Number(BigInt(await bsc(env, "eth_blockNumber", [])));
  const bn = Number(BigInt(rc.blockNumber));
  if (head - bn + 1 < COINS.BNB.conf) return { state: "wait" };
  const blk = await bsc(env, "eth_getBlockByNumber", [rc.blockNumber, false]);
  const t = Number(BigInt(blk.timestamp)) * 1000;
  const exp = Date.parse(row.crypto_expires_at);
  if (t < exp - COINS.BNB.quoteMin * 60000 - 120000) return { state: "bad", reason: "TX ini dibuat sebelum tagihan dibuat." };
  if (t > exp + COINS.BNB.graceMin * 60000) return { state: "bad", reason: "TX masuk setelah waktu bayar habis. Hubungi CS dengan TX hash ini." };
  return { state: "ok", signature: hash.toLowerCase() };
}

// ---- Bitcoin (Esplora: mempool.space, cadangan blockstream.info) ----
const BTC_APIS = ["https://mempool.space/api", "https://blockstream.info/api"];
async function esplora(env, path) {
  const list = env.BTC_API ? [env.BTC_API, ...BTC_APIS] : BTC_APIS;
  let last;
  for (const base of list) {
    try {
      const r = await fetch(base + path, { signal: AbortSignal.timeout(8000), headers: { accept: "application/json" } });
      if (r.status === 404 || r.status === 400) return null;
      if (!r.ok) throw new Error("http " + r.status);
      return await r.json();
    } catch (e) { last = e; }
  }
  throw new Error("BTC_API " + (last && last.message));
}
let BTC_TXS = { t: 0, a: "", v: [] };
const payOut = (tx, addr, units) => (tx.vout || []).some(o => o.scriptpubkey_address === addr && Number(o.value) === Number(units));

// state: ok (>=1 konfirmasi) | seen (di mempool, belum konfirmasi) | dropped (tx yang diklaim hilang) | none
export async function checkBtc(env, addr, row) {
  const exp = Date.parse(row.crypto_expires_at), start = exp - COINS.BTC.quoteMin * 60000 - 120000;
  const ok = tx => tx.status && tx.status.confirmed;
  if (row.tx_signature) {
    const tx = await esplora(env, "/tx/" + row.tx_signature);
    if (!tx || !payOut(tx, addr, row.crypto_units)) return { state: "dropped" };
    return ok(tx) ? { state: "ok", signature: row.tx_signature } : { state: "seen", signature: row.tx_signature };
  }
  if (Date.now() - BTC_TXS.t > 5000 || BTC_TXS.a !== addr) {
    const v = await esplora(env, "/address/" + addr + "/txs");
    BTC_TXS = { t: Date.now(), a: addr, v: Array.isArray(v) ? v : [] };
  }
  const late = Date.now() > exp + COINS.BTC.graceMin * 60000;
  for (const tx of BTC_TXS.v) {
    if (!payOut(tx, addr, row.crypto_units)) continue;
    if (ok(tx)) {
      const bt = Number(tx.status.block_time) * 1000;
      if (bt < start || bt > exp + 6 * 3600000) continue;
      return { state: "ok", signature: tx.txid };
    }
    if (!late) return { state: "seen", signature: tx.txid };
  }
  return { state: "none" };
}

// ---- penyelesaian satu baris (store_orders atau payments) ----
// table: "store_orders" | "payments". Mengembalikan { status: paid|pending|expired, ...info untuk UI }.
const enc = encodeURIComponent;
async function markPaid(env, table, row, sig) {
  const base = table + "?id=eq." + enc(row.id) + "&paid_at=is.null&status=eq.pending";
  let rows;
  try { rows = await sbPatch(env, base, { paid_at: new Date().toISOString(), tx_signature: sig }); }
  catch (e) { if (e && e.status === 409) return { status: "pending", conflict: true, tx_error: "TX ini sudah dipakai untuk pembayaran lain." }; throw e; }
  if (table === "payments") {
    if (!rows.length) { const a = (await sbGet(env, "payments?id=eq." + enc(row.id) + "&select=credited,paid_at"))[0]; if (!(a && a.paid_at)) return { status: "pending" }; }
    await sbRpc(env, "credit_payment", { p_payment_id: row.id });
  }
  return { status: "paid", tx: sig };
}
async function expire(env, table, row) {
  if (table === "store_orders") await sbRpc(env, "checkout_fail", { p_order: row.id, p_error: "BAYAR_EXPIRED" }).catch(e => console.error("crypto expire", e && e.message));
  else await sbPatch(env, "payments?id=eq." + enc(row.id) + "&status=eq.pending&paid_at=is.null", { status: "expired" }).catch(e => console.error("crypto expire", e && e.status));
  return { status: "expired" };
}
export async function settle(env, coin, addr, table, row, clientTx) {
  if (row.paid_at) {
    if (table === "payments" && !row.credited) await sbRpc(env, "credit_payment", { p_payment_id: row.id });
    return { status: "paid", tx: row.tx_signature || null };
  }
  if (row.status !== "pending") return { status: row.status === "fail" ? "expired" : row.status };
  if (!row.crypto_units) return { status: "pending", quoted: false };
  const exp = Date.parse(row.crypto_expires_at), deadline = exp + coin.graceMin * 60000;
  const one = table + "?id=eq." + enc(row.id) + "&paid_at=is.null&status=eq.pending";

  if (coin.code === "BNB") {
    let hash = row.crypto_tx_hint;
    if (isEvmHash(clientTx) && clientTx.toLowerCase() !== hash) {
      hash = clientTx.toLowerCase();
      await sbPatch(env, one, { crypto_tx_hint: hash }).catch(() => {});
    }
    if (!hash) return Date.now() > deadline ? await expire(env, table, row) : { status: "pending", need_tx: true };
    let r;
    try { r = await checkBnbTx(env, addr, row, hash); } catch (e) { console.error("bnb rpc", e && e.message); return { status: "pending", rpc_error: true, tx: hash }; }
    if (r.state === "ok") return await markPaid(env, table, row, r.signature);
    if (r.state === "bad") {
      await sbPatch(env, one, { crypto_tx_hint: null }).catch(() => {});
      return Date.now() > deadline ? await expire(env, table, row) : { status: "pending", tx_error: r.reason, need_tx: true };
    }
    // wait / unknown: beri waktu ekstra 30 menit setelah batas untuk TX yang sudah dikirim
    if (Date.now() > deadline + 30 * 60000) return await expire(env, table, row);
    return { status: "pending", confirming: r.state === "wait", tx: hash };
  }

  // BTC
  let r;
  try { r = await checkBtc(env, addr, row); } catch (e) { console.error("btc api", e && e.message); return { status: "pending", rpc_error: true }; }
  if (r.state === "dropped") {
    await sbPatch(env, one + "&tx_signature=eq." + enc(row.tx_signature), { tx_signature: null, crypto_seen_at: null }).catch(() => {});
    row = { ...row, tx_signature: null };
    try { r = await checkBtc(env, addr, row); } catch (_) { return { status: "pending", rpc_error: true }; }
  }
  if (r.state === "ok") return await markPaid(env, table, row, r.signature);
  if (r.state === "seen") {
    if (row.tx_signature !== r.signature) {
      try { await sbPatch(env, one + "&tx_signature=is.null", { tx_signature: r.signature, crypto_seen_at: new Date().toISOString() }); }
      catch (e) { if (e && e.status === 409) return { status: "pending" }; throw e; }
    }
    return { status: "pending", seen: true, tx: r.signature };
  }
  if (Date.now() > deadline) return await expire(env, table, row);
  return { status: "pending" };
}
