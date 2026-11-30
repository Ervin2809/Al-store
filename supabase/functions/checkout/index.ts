// Checkout AlSTORE: harga dari katalog server, order di database, key dari Drip Client.
// Secret: AUTOGOPAY_API_KEY (sudah dipakai fungsi autogopay), DRIP_API_KEY (scope orders:write).
import { createClient } from "npm:@supabase/supabase-js@2.49.1";

const env = (k: string) => Deno.env.get(k) ?? "";
const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
const CATALOG = env("CATALOG_URL") || "https://dripervin.al-store.biz.id/catalog";
const DRIP = "https://dripclientofficial.dev/api/v1/orders";
const AGP = "https://v1-gateway.autogopay.site";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
class Err extends Error { constructor(public status: number, message: string) { super(message); } }
const fail = (s: number, m: string): never => { throw new Err(s, m); };
const isUuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

// deno-lint-ignore no-explicit-any
type Any = any;

async function agp(path: string, body: Any) {
  const r = await fetch(AGP + path, { method: "POST", headers: { Authorization: "Bearer " + env("AUTOGOPAY_API_KEY"), "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) });
  const j = await r.json().catch(() => null);
  if (!r.ok || j?.success !== true || !j.data) fail(502, "Layanan pembayaran sedang bermasalah. Coba lagi.");
  return j.data;
}
const getOrder = async (id: string) => (await db.from("store_orders").select("*").eq("id", id).maybeSingle()).data;
const getPay = async (id: string) => (await db.from("payments").select("*").eq("id", id).maybeSingle()).data;
const failOrder = async (id: string, why: string) => { const { error } = await db.rpc("checkout_fail", { p_order: id, p_error: why }); if (error) console.error("checkout_fail", error.message); };

// Ambil key dari Drip. Aman dipanggil berulang: Idempotency-Key tetap per order.
async function deliver(o: Any) {
  if (o.status !== "pending" || !o.paid_at || !o.drip_sku || !env("DRIP_API_KEY")) return;
  if (o.fulfil_error && !o.user_id) return; // menunggu admin
  if (o.fulfil_started_at) {
    // Drip hanya menyimpan Idempotency-Key 24 jam; lewat dari itu mengulang bisa membeli dua kali.
    if (Date.now() - Date.parse(o.fulfil_started_at) > 23 * 3600e3) {
      await db.from("store_orders").update({ fulfil_error: "CEK_MANUAL" }).eq("id", o.id);
      return;
    }
  } else {
    const { error } = await db.from("store_orders").update({ fulfil_started_at: new Date().toISOString() }).eq("id", o.id).is("fulfil_started_at", null);
    if (error) return;
  }
  let r: Response, j: Any;
  try {
    r = await fetch(DRIP, { method: "POST", headers: { Authorization: "Bearer " + env("DRIP_API_KEY"), "Idempotency-Key": o.idem_key, "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ sku: o.drip_sku, quantity: o.qty }), signal: AbortSignal.timeout(20000) });
    j = await r.json();
  } catch { return; } // hasil belum pasti: coba lagi nanti dengan key yang sama
  if (r.ok) {
    const keys = (j?.data?.keys ?? []).map((k: Any) => typeof k === "string" ? k : k?.key ?? k?.code).filter((k: Any) => typeof k === "string" && k);
    if (!keys.length) { console.error("drip: respons tanpa key", o.id); return; }
    const { error } = await db.from("store_orders").update({ status: "done", keys, done_at: new Date().toISOString(), fulfil_error: null, updated_at: new Date().toISOString() }).eq("id", o.id).eq("status", "pending");
    if (error) console.error("simpan key", error.message);
    return;
  }
  const code = String(j?.error?.code ?? "");
  if (r.status >= 500 || r.status === 429 || code === "PURCHASE_PENDING") return;
  console.error("drip gagal", o.id, r.status, code);
  await failOrder(o.id, code || "DRIP_" + r.status);
}

// Sinkronkan status bayar lalu kirim key.
async function advance(o: Any) {
  if (o.status !== "pending") return o;
  if (!o.paid_at && o.method === "QRIS" && o.payment_id) {
    let p = await getPay(o.payment_id);
    if (p?.status === "pending") {
      try {
        const d = await agp("/qris/status", { transaction_id: p.agp_transaction_id });
        const s = String((d.data ?? d).transaction_status ?? (d.data ?? d).status ?? "").toLowerCase();
        if (s === "settlement") await db.rpc("credit_payment", { p_payment_id: p.id });
        else if (s === "expire" || s === "cancel") await db.from("payments").update({ status: s === "expire" ? "expired" : "cancel" }).eq("id", p.id).eq("status", "pending");
        p = await getPay(o.payment_id);
      } catch (e) { console.error("status qris", (e as Error).message); }
    }
    if (p?.status === "paid" && p.amount === o.total) await db.from("store_orders").update({ paid_at: p.paid_at ?? new Date().toISOString() }).eq("id", o.id).is("paid_at", null);
    else if (p?.status === "expired" || p?.status === "cancel") await failOrder(o.id, "BAYAR_" + p.status.toUpperCase());
    o = await getOrder(o.id);
  }
  await deliver(o);
  return await getOrder(o.id);
}

async function view(o: Any) {
  const p = o.status === "pending" && !o.paid_at && o.payment_id ? await getPay(o.payment_id) : null;
  return { id: o.id, token: o.guest_token, pid: o.product_id, name: o.product_name, pkg: o.package_label, qty: o.qty, total: o.total, method: o.method, status: o.status, paid: !!o.paid_at, refunded: o.refunded,
    needAdmin: o.status === "pending" && !!o.fulfil_error, ts: Date.parse(o.created_at), keys: o.status === "done" ? o.keys : [],
    qr: p?.qr_string ?? null, checkout_url: p?.checkout_url ?? null, expires: p?.expiry_time ?? null };
}
const owns = (o: Any, uid: string | null, token: unknown) => !!o && (o.user_id ? o.user_id === uid : o.guest_token === token);

async function create(b: Any, uid: string | null, ip: string) {
  if (!env("DRIP_API_KEY")) fail(503, "Pembelian otomatis belum dibuka. Hubungi admin.");
  const qty = b.qty, method = b.method;
  if (!Number.isInteger(qty) || qty < 1 || qty > 10 || !["QRIS", "Saldo"].includes(method) || typeof b.sku !== "string" || !isUuid(b.ref)) fail(400, "Input tidak valid.");
  if (method === "Saldo" && !uid) fail(401, "Masuk dengan Google untuk bayar pakai saldo.");
  const { data: dup } = await db.from("store_orders").select("*").eq("client_ref", b.ref).maybeSingle();
  if (dup) { if (dup.user_id !== uid) fail(409, "Permintaan ganda."); return await view(dup); }
  const r = await fetch(CATALOG, { signal: AbortSignal.timeout(15000) }).catch(() => null);
  const cat = r?.ok ? await r.json().catch(() => null) : null;
  if (!Array.isArray(cat?.products)) fail(502, "Katalog tidak bisa dibaca. Coba lagi.");
  let prod: Any, item: Any;
  for (const p of cat.products) for (const i of p.items ?? []) if (i.sku === b.sku) { prod = p; item = i; }
  if (!item || !Number.isInteger(item.price) || item.price <= 0) fail(404, "Paket tidak ditemukan.");
  if (item.status !== "ready") fail(409, "Stok paket ini sedang tidak tersedia.");
  if (b.expect !== item.price * qty) fail(409, "Harga berubah. Muat ulang halaman lalu coba lagi.");
  if (method === "QRIS") {
    const { error } = await db.rpc("reserve_payment_generation", { p_user_id: uid, p_purpose: "order", p_ref: b.ref, p_client_ip: ip });
    if (error) fail(error.message.includes("RATE_LIMIT") ? 429 : 500, error.message.includes("RATE_LIMIT") ? "Terlalu banyak percobaan. Coba lagi nanti." : "Gagal membuat pesanan.");
  }
  const { data, error } = await db.rpc("checkout_create", { p_user: uid, p_pid: "d-" + prod.code, p_pname: prod.title, p_label: item.duration || item.label, p_sku: item.sku, p_qty: qty, p_unit: item.price, p_method: method, p_buyer: typeof b.buyer === "string" ? b.buyer : null, p_client_ref: b.ref });
  if (error) fail(error.message.includes("INSUFFICIENT") ? 402 : 500, error.message.includes("INSUFFICIENT") ? "Saldo tidak cukup." : "Gagal membuat pesanan.");
  let o: Any = Array.isArray(data) ? data[0] : data;
  if (method === "QRIS") {
    try {
      const d = await agp("/qris/generate", { amount: o.total });
      if (!d.transaction_id || !d.qr_string || Number(d.amount) !== o.total) fail(502, "Gagal membuat QRIS. Coba lagi.");
      const exp = new Date(String(d.expiry_time).replace(" ", "T") + "+07:00");
      const { data: p, error: pe } = await db.from("payments").insert({ user_id: uid, purpose: "order", ref: o.id, amount: o.total, status: "pending", agp_transaction_id: d.transaction_id, agp_order_id: d.order_id, qr_string: d.qr_string, checkout_url: d.checkout_url, expiry_time: Number.isNaN(exp.getTime()) ? new Date(Date.now() + 15 * 60e3).toISOString() : exp.toISOString(), client_ip: ip }).select("id").single();
      if (pe) fail(500, "Gagal menyimpan pembayaran.");
      const { error: le } = await db.from("store_orders").update({ payment_id: p!.id }).eq("id", o.id);
      if (le) fail(500, "Gagal menyimpan pembayaran.");
    } catch (e) { await failOrder(o.id, "QRIS_GAGAL"); throw e; }
    o = await getOrder(o.id);
  } else o = await advance(o);
  return await view(o);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Metode tidak diizinkan" }, 405);
  try {
    const b: Any = await req.json().catch(() => fail(400, "Body tidak valid."));
    const tok = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
    const uid = tok ? (await db.auth.getUser(tok)).data.user?.id ?? null : null;
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim().slice(0, 64) || "unknown";
    if (b?.action === "create") return json({ order: await create(b, uid, ip) });
    if (b?.action === "status" || b?.action === "cancel") {
      let o: Any = typeof b.id === "string" ? await getOrder(b.id) : null;
      if (!owns(o, uid, b.token)) fail(404, "Pesanan tidak ditemukan.");
      o = await advance(o); // cek bayar dulu supaya order yang sudah dibayar tidak dibatalkan
      if (b.action === "cancel") {
        if (o.status !== "pending" || o.paid_at) fail(409, "Pesanan ini tidak bisa dibatalkan.");
        const p = o.payment_id ? await getPay(o.payment_id) : null;
        if (p?.status === "pending") {
          await agp("/qris/cancel", { transaction_id: p.agp_transaction_id });
          await db.from("payments").update({ status: "cancel" }).eq("id", p.id).eq("status", "pending");
        }
        await failOrder(o.id, "DIBATALKAN");
        o = await getOrder(o.id);
      }
      return json({ order: await view(o) });
    }
    if (b?.action === "list") {
      const found = new Map<string, Any>();
      if (uid) for (const o of (await db.from("store_orders").select("*").eq("user_id", uid).order("created_at", { ascending: false }).limit(50)).data ?? []) found.set(o.id, o);
      for (const g of Array.isArray(b.guest) ? b.guest.slice(0, 20) : []) {
        if (typeof g?.id !== "string" || found.has(g.id)) continue;
        const o = await getOrder(g.id); if (owns(o, uid, g.token)) found.set(o.id, o);
      }
      const out = []; let budget = 5;
      for (let o of found.values()) { if (o.status === "pending" && budget-- > 0) o = await advance(o); out.push(await view(o)); }
      return json({ orders: out });
    }
    return json({ error: "Action tidak dikenal" }, 400);
  } catch (e) {
    if (e instanceof Err) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: "Terjadi kesalahan. Coba lagi." }, 500);
  }
});
