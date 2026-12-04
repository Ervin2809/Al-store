// POST /api/solana/status  {id, token}
// Verifikasi on-chain. Hanya jika transaksi FINALIZED, tidak error, dan:
//  (a) memuat referensi order (Solana Pay) dan saldo wallet merchant naik >= jumlah terkunci, ATAU
//  (b) transfer manual: saldo merchant naik TEPAT sebesar jumlah unik order dalam masa kuotasi.
// paid_at + tx_signature ditulis. Pengiriman key dilakukan Edge Function checkout (deliver) begitu paid_at terisi.
import { json, loadOwnedOrder, findPayment, findPaymentByAmount, sbPatch, sbRpc, GRACE_MINUTES } from "../../_lib/solana.js";

export async function onRequestPost({ request, env }) {
  try {
    const { order: o, error } = await loadOwnedOrder(env, request);
    if (error) return error;
    if (o.method !== "Solana") return json({ error: "Pesanan ini bukan pembayaran Solana." }, 409);
    if (o.paid_at || o.status === "done") return json({ status: "paid", tx: o.tx_signature || null });
    if (o.status === "fail") return json({ status: "failed" });
    if (!o.solana_reference) return json({ status: "pending", quoted: false });

    let hit = null;
    try {
      hit = await findPayment(env, o);
      if (!hit) hit = await findPaymentByAmount(env, o);
    }
    catch (e) { console.error("solana/status rpc", e && e.message); return json({ status: "pending", rpc_error: true }); }   // RPC gagal != kedaluwarsa

    if (hit) {
      try {
        await sbPatch(env, "store_orders?id=eq." + o.id + "&paid_at=is.null&status=eq.pending&solana_reference=eq." + o.solana_reference,
          { paid_at: new Date().toISOString(), tx_signature: hit.signature });
      } catch (e) {
        // 409 = tx_signature sudah dipakai order lain: satu transaksi hanya boleh melunasi satu order.
        console.error("solana/status mark", e && e.status);
        return json({ status: "pending", conflict: e && e.status === 409 });
      }
      return json({ status: "paid", tx: hit.signature });
    }

    const deadline = Date.parse(o.solana_expires_at) + GRACE_MINUTES * 60000;
    if (Date.now() > deadline) {
      await sbRpc(env, "checkout_fail", { p_order: o.id, p_error: "BAYAR_EXPIRED" }).catch(e => console.error("solana/status fail", e && e.message));
      return json({ status: "expired" });
    }
    return json({ status: "pending", expires: o.solana_expires_at });
  } catch (e) {
    console.error("solana/status", e && e.message);
    return json({ error: "Terjadi kesalahan. Coba lagi." }, 500);
  }
}
