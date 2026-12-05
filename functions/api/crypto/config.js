// GET /api/crypto/config -> koin yang aktif (alamat toko sudah diisi) beserta alamat & jaringannya.
import { json } from "../../_lib/solana.js";
import { COINS, merchants } from "../../_lib/crypto.js";

export async function onRequestGet({ env }) {
  try {
    const m = await merchants(env), coins = {};
    for (const c of Object.values(COINS)) if (m[c.code]) coins[c.code] = { address: m[c.code], network: c.net, minutes: c.quoteMin };
    return json({ coins });
  } catch (e) {
    console.error("crypto/config", e && e.message);
    return json({ coins: {} });
  }
}
