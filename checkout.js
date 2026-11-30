/* Checkout server: harga, pesanan, key, dan riwayat berasal dari server (edge function "checkout").
   Dimuat setelah app.js dan mengganti alur beli lama. */
(function(){
  const API = String(CONFIG.supabaseUrl || "https://oktbpyuyveqegukfeydy.supabase.co").replace(/\/$/, "") + "/functions/v1/checkout";
  async function call(body){
    const s = await ppSession().catch(() => null);
    const r = await fetch(API, {method: "POST", headers: {"Content-Type": "application/json", apikey: CONFIG.supabaseKey, Authorization: "Bearer " + (s ? s.session.access_token : CONFIG.supabaseKey)}, body: JSON.stringify(body)});
    const j = await r.json().catch(() => ({}));
    if(!r.ok){ const e = new Error(j.error || "Gagal memproses. Coba lagi."); e.status = r.status; throw e; }
    return j;
  }
  const orders = () => lsGet("alstore_orders", []);
  const tokens = () => lsGet("alstore_tokens", {});
  /* simpan hasil server dengan bentuk yang dipakai halaman Riwayat, Riwayat Key, dan Panduan */
  function store(list){
    const t = tokens(), map = new Map(orders().map(o => [o.id, o]));
    list.forEach(s => { t[s.id] = s.token; map.set(s.id, Object.assign({}, s, {token: undefined, srv: 1})); });
    lsSet("alstore_tokens", t);
    lsSet("alstore_orders", Array.from(map.values()).sort((a, b) => b.ts - a.ts).slice(0, 100));
  }

  /* key tidak pernah lagi dibuat di browser */
  setOrderStatus = function(id, st){ const l = orders(), o = l.find(x => x.id === id); if(o){ o.status = st; lsSet("alstore_orders", l); } };

  $("buy").onclick = () => {
    const p = prod(), k = p.packages[S.pkg];
    if(dripOff(p)) return;
    if(!p.drip || !k || !k[2]){ flash("Produk ini belum bisa dibeli otomatis. Hubungi admin lewat chat."); return; }
    if(k[3] !== "ready"){ flash("Paket ini sedang tidak tersedia."); return; }
    if(!USER && S.pay === "Saldo") S.pay = "QRIS";
    const qty = S.qty, method = S.pay, total = k[1] * qty, ref = crypto.randomUUID();
    $("err").textContent = "";
    openModal(`<div class="done"><div class="hd" style="justify-content:center"><h5>Konfirmasi Pesanan</h5></div><small style="color:var(--muted)">Cek lagi pesananmu. Lanjutkan?</small>
      <div class="sum"><div><span>Produk</span><b>${esc(p.name)} · ${esc(k[0])} × ${qty}</b></div><div><span>Total</span><b>${rp(total)}</b></div><div><span>Metode</span><b>${esc(method)}</b></div></div>
      <button type="button" class="wa" id="cfOk" style="width:100%;border:0">${method === "Saldo" ? "Beli" : "Konfirmasi Pesanan"}</button>
      <button type="button" class="ghost" data-close style="margin-top:8px">Batal</button></div>`);
    const btn = $("cfOk");
    btn.onclick = async () => {
      btn.disabled = true; btn.textContent = "Memproses…";
      try{
        const j = await call({action: "create", sku: k[2], qty, method, expect: total, ref, buyer: (USER && USER.name) || "Tamu"});
        store([j.order]);
        if(!USER) lsSet("alstore_active", j.order.id);
        closeAll(); showPage("order", "a", j.order.id);
        if(method === "Saldo") ppLoadMine();
      }catch(e){
        closeAll(); flash(e.message); $("err").textContent = e.message;
        sync(true);   /* kalau koneksi putus setelah saldo terpotong, pesanan tetap muncul di riwayat */
      }
    };
  };

  async function refresh(id, manual){
    try{
      const j = await call({action: "status", id, token: tokens()[id]});
      const old = orders().find(x => x.id === id);
      store([j.order]);
      const n = j.order, changed = !old || old.status !== n.status || old.paid !== n.paid || old.needAdmin !== n.needAdmin;
      if(changed && old){
        if(n.status === "done"){ clearInterval(cdTimer); flash("Pesanan selesai, key sudah siap."); notify(n); ppLoadMine(); }
        else if(n.status === "fail" && n.refunded){ flash("Pesanan gagal, uang dikembalikan ke saldo."); ppLoadMine(); }
      }
      if(changed && PG.name === "order" && PG.oid === id) renderPage();
      else if(manual) flash(n.paid ? "Pembayaran masuk, key sedang diproses." : "Belum ada pembayaran masuk.");
      return n;
    }catch(e){ if(manual) flash(e.message); return null; }
  }
  function notify(o){
    try{ if(window.Notification && Notification.permission === "granted" && document.hidden) new Notification("Pesanan selesai", {body: o.name + " · " + o.pkg}); }catch(_){}
  }

  let poll = 0;
  renderOrderPage = function(body){
    clearInterval(cdTimer); clearInterval(poll);
    const all = orders(), o = all.find(x => x.id === PG.oid) || all[0];
    if(!o){ body.innerHTML = `<p class="empty" style="text-align:center">Pesanan tidak ditemukan.</p>`; return; }
    $("pgTitle").textContent = o.status === "done" ? "Pembayaran Sukses" : "Pembayaran";
    let h = stepper(o.status);
    const home = `<button type="button" class="ghost" data-act="home" style="margin-top:8px">Kembali ke Beranda</button>`;
    if(!o.srv){
      h += `<div class="pgcard"><p class="mut">Pesanan lama ini hanya tersimpan di perangkat. Tanyakan ke admin lewat chat.</p></div>${home}`;
    } else if(o.status === "done"){
      h += `<div class="pgcard" style="text-align:center"><div style="font-size:44px;line-height:1;color:var(--ok)">✓</div><h2 class="pgh" style="margin-top:8px">Pembelian sukses</h2><p class="mut">Key kamu ada di bawah.</p></div>
        ${orderCard(Object.assign({}, o, {__opt: {reveal: true, drop: true}}))}${reviewBox(o)}
        <button type="button" class="cta" data-act="guide" style="margin-top:14px;background:#22c55e;color:#04210f">Panduan Pasang</button>
        <button type="button" class="ghost" data-act="hist" style="margin-top:8px">Lihat Riwayat Pesanan</button>${home}`;
    } else if(o.status === "fail"){
      h += `<div class="pgcard" style="text-align:center"><h2 class="pgh">Pesanan gagal / kedaluwarsa</h2><p class="mut">${o.refunded ? "Uang sudah dikembalikan ke saldo kamu." : "Silakan buat pesanan baru."}</p></div>${orderCard(o)}${home}`;
    } else if(o.paid){
      h += `<div class="pgcard" style="text-align:center"><h2 class="pgh">${o.needAdmin ? "Perlu bantuan admin" : "Pembayaran diterima"}</h2><p class="mut">${o.needAdmin ? "Key belum terkirim otomatis. Kirim ID pesanan ini ke admin lewat chat." : "Key sedang diproses, tunggu sebentar."}</p></div>${orderCard(o)}
        <button type="button" class="cta" data-act="co-check" style="width:100%;margin-top:12px">Cek status</button>${home}`;
    } else {
      h += `<div class="pgcard" style="text-align:center"><small>Scan QRIS untuk membayar</small><div class="qrbox" id="ordQr" style="min-height:220px"><p class="mut">Memuat QR…</p></div>
        <div class="big" style="margin-top:10px">${rp(o.total)}</div><p class="mut" style="margin-top:4px">Menunggu pembayaran…</p>
        ${/^https:\/\//.test(o.checkout_url || "") ? `<a class="ghost" style="display:block;text-decoration:none;margin-top:8px;text-align:center" target="_blank" rel="noopener" href="${esc(o.checkout_url)}">Buka halaman bayar</a>` : ""}</div>
        ${orderCard(o)}
        <button type="button" class="cta" data-act="co-check" style="width:100%;margin-top:12px">Cek status pembayaran</button>
        ${window.Notification && Notification.permission === "default" ? `<button type="button" class="ghost" data-act="co-notif" style="margin-top:8px">Aktifkan notifikasi pesanan selesai</button>` : ""}
        <button type="button" class="ghost out" data-act="co-cancel" style="margin-top:8px">Batalkan pesanan</button>`;
    }
    body.innerHTML = h;
    if(o.srv && o.status === "pending"){
      if(!o.paid && o.qr) qrFill("ordQr", o.qr);
      let busy = false;
      poll = setInterval(async () => {
        if(PG.name !== "order" || PG.oid !== o.id || $("pageView").hidden){ clearInterval(poll); return; }
        if(busy) return; busy = true; await refresh(o.id); busy = false;
      }, 5000);
    }
  };

  $("pgBody").addEventListener("click", async e => {
    const b = e.target.closest("[data-act]"); if(!b) return;
    if(b.dataset.act === "co-check") refresh(PG.oid, true);
    else if(b.dataset.act === "co-notif"){ try{ await Notification.requestPermission(); }catch(_){} b.remove(); }
    else if(b.dataset.act === "co-cancel"){
      b.disabled = true;
      try{ const j = await call({action: "cancel", id: PG.oid, token: tokens()[PG.oid]}); store([j.order]); clearGuestLock(); renderPage(); }
      catch(err){ flash(err.message); b.disabled = false; refresh(PG.oid); }
    }
  });

  /* lacak pesanan: tanya server kalau perangkat ini memilikinya atau akunnya pemiliknya */
  trackOrder = async function(id){
    id = String(id || "").trim().toUpperCase(); const out = $("trkOut"); if(!out) return;
    if(!id){ out.innerHTML = `<div class="err">Isi ID pesanan dulu.</div>`; return; }
    out.innerHTML = `<p class="mut">Mencari…</p>`;
    await refresh(id);
    const o = orders().find(x => x.id.toUpperCase() === id), box = $("trkOut"); if(!box) return;
    box.innerHTML = o ? orderCard(o) : `<div class="pgcard"><p class="mut">Pesanan tidak ditemukan di akun atau perangkat ini. Kirim ID ke admin untuk dicek.</p><a class="cta" style="text-decoration:none" href="${CHAT_URL}">Tanya admin</a></div>`;
  };

  /* riwayat: ambil dari server saat halaman pesanan, key, atau panduan dibuka */
  let last = 0, syncing = false;
  async function sync(force){
    if(syncing || (!force && Date.now() - last < 15000)) return;
    syncing = true; last = Date.now();
    try{
      const t = tokens(), guest = orders().filter(o => o.srv && t[o.id]).slice(0, 20).map(o => ({id: o.id, token: t[o.id]}));
      const before = JSON.stringify(orders());
      const j = await call({action: "list", guest});
      store(j.orders || []);
      if(before !== JSON.stringify(orders()) && !$("pageView").hidden && ["orders", "keys"].includes(PG.name) && !(PG.name === "orders" && PG.tab === "b")) renderPage();
    }catch(_){} finally{ syncing = false; }
  }
  const base = renderPage;
  renderPage = function(){ const r = base.apply(this, arguments); if(["orders", "keys", "guide"].includes(PG.name)) sync(); return r; };
  setTimeout(() => sync(true), 1500);
})();
