/* Solana Pay (Phantom) untuk AlSTORE. Dimuat setelah app.js; membungkus fungsi app.js tanpa mengubahnya.
   Alur: checkout (Supabase) buat order Solana -> /api/solana/create kunci kurs + referensi -> QR + tombol Phantom
   (atau transfer manual: alamat + jumlah unik, bisa disalin) -> polling /api/solana/status tiap 2 dtk
   -> setelah PAID, checkout (deliver) mengirim key. */
(function(){
  "use strict";
  var MERCHANT = "8vCyFKm32ashhNDC5DFwNmoziVS2xYpmDPsbKwAeppdG";
  var QR_CDN = "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js";
  var S2 = {poll: 0, cd: 0, busy: {}, err: {}};
  try{
    var onOrder = function(id){ return PG.name === "order" && PG.oid === id; };
    var getO = function(id){ return lsGet("alstore_orders", []).find(function(x){ return x.id === id; }); };
    var patchO = function(id, fn){ var l = lsGet("alstore_orders", []), x = l.find(function(y){ return y.id === id; }); if(x){ fn(x); lsSet("alstore_orders", l); } return x; };
    var stop = function(){ clearInterval(S2.poll); clearInterval(S2.cd); S2.poll = S2.cd = 0; };
    var rerender = function(id){ if(onOrder(id)) renderPage(); };
    var amountOf = function(l){ var w = Math.floor(l / 1e9), f = String(l % 1e9).padStart(9, "0").replace(/0+$/, ""); return f ? w + "." + f : String(w); };
    var uriOf = function(o){ return "solana:" + MERCHANT + "?amount=" + amountOf(o.sol.lamports) + "&reference=" + o.sol.ref + "&label=AlSTORE&message=" + encodeURIComponent("Pesanan " + o.id); };

    function fallbackCopy(t){
      try{ var a = document.createElement("textarea"); a.value = t; a.setAttribute("readonly", ""); a.style.position = "fixed"; a.style.opacity = "0"; document.body.appendChild(a); a.select(); a.setSelectionRange(0, t.length); var ok = document.execCommand("copy"); document.body.removeChild(a); return !!ok; }catch(_){ return false; }
    }
    function copyText(t){
      var ok = function(){ flash("Disalin ✓"); }, bad = function(){ flash("Gagal menyalin. Tekan lama pada teks lalu salin."); };
      if(navigator.clipboard && window.isSecureContext){ navigator.clipboard.writeText(t).then(ok, function(){ fallbackCopy(t) ? ok() : bad(); }); }
      else if(fallbackCopy(t)) ok(); else bad();
    }

    async function api(path, body){
      var s = await ppSession(), h = {"Content-Type": "application/json"};
      if(s && s.session) h.Authorization = "Bearer " + s.session.access_token;
      var r = await fetch("/api/solana" + path, {method: "POST", headers: h, body: JSON.stringify(body)}), j = {};
      try{ j = await r.json(); }catch(_){}
      if(!r.ok){ var e = new Error(j.error || "Gagal memproses. Coba lagi."); e.status = r.status; throw e; }
      return j;
    }
    function loadQr(){
      if(window.QRCode) return Promise.resolve();
      return new Promise(function(ok, no){ var s = document.createElement("script"); s.src = QR_CDN; s.onload = ok; s.onerror = function(){ no(new Error("QR")); }; document.head.appendChild(s); });
    }
    function drawQr(text){
      var el = $("solQr"); if(!el) return;
      loadQr().then(function(){
        el = $("solQr"); if(!el) return; el.innerHTML = "";
        new QRCode(el, {text: text, width: 220, height: 220, correctLevel: QRCode.CorrectLevel.M});
      }).catch(function(){ var e2 = $("solQr"); if(e2) e2.innerHTML = '<p class="mut">QR gagal dimuat. Pakai tombol "Buka di Phantom" atau transfer manual.</p>'; });
    }

    /* ---- kuotasi: kunci kurs + referensi di server ---- */
    async function quote(id){
      var o = getO(id); if(!o || !o.srv || S2.busy["q" + id]) return;
      S2.busy["q" + id] = 1; S2.err[id] = "";
      try{
        var j = await api("/create", {id: o.srv.id, token: o.srv.token});
        patchO(id, function(x){ x.sol = {ref: j.reference, lamports: j.lamports, exp: Date.parse(j.expires) || 0, tx: null}; });
      }catch(e){ S2.err[id] = (e && e.message) || "Gagal mengambil kurs SOL."; }
      S2.busy["q" + id] = 0; rerender(id);
    }
    /* ---- cek on-chain ---- */
    async function check(id, manual){
      var o = getO(id); if(!o || !o.srv || !o.sol || o.status !== "pending" || S2.busy["c" + id]) return;
      S2.busy["c" + id] = 1;
      try{
        var j = await api("/status", {id: o.srv.id, token: o.srv.token});
        if(j.status === "paid"){
          stop(); var st = $("solSt"); if(st) st.textContent = "Pembayaran terdeteksi ✓ Mengambil key…";
          patchO(id, function(x){ x.sol.tx = j.tx || null; });
          S2.busy["c" + id] = 0; await doCheck(id, false); rerender(id); return;
        }
        if(j.status === "expired" || j.status === "failed"){ stop(); S2.busy["c" + id] = 0; await doCheck(id, false); rerender(id); return; }
        if(manual) flash(j.rpc_error ? "Jaringan Solana sedang sibuk. Coba lagi." : "Belum ada pembayaran masuk.");
      }catch(e){ if(manual) flash((e && e.message) || "Gagal cek status."); }
      S2.busy["c" + id] = 0;
    }

    function copyRow(label, value, shown){
      return '<div style="margin-top:10px"><small class="mut">' + label + '</small>' +
        '<div style="display:flex;gap:8px;align-items:center;margin-top:4px">' +
        '<code style="flex:1;min-width:0;word-break:break-all;font-size:12.5px;padding:8px 10px;border-radius:10px;background:rgba(255,255,255,.06);user-select:all">' + esc(shown || value) + '</code>' +
        '<button type="button" class="ghost out" data-copy="' + esc(value) + '" style="flex:none;width:auto;padding:8px 14px">Salin</button></div></div>';
    }

    function renderSol(body, o){
      stop(); $("pgTitle").textContent = "Pembayaran";
      var q = o.sol && o.sol.ref ? o.sol : null, err = S2.err[o.id], h = stepper("pending");
      if(!q){
        h += '<div class="pgcard" style="text-align:center">' + (err ? '<p class="err">' + esc(err) + '</p>' : '<div class="pgspin" style="position:static;margin:8px auto"></div><p class="mut" style="margin-top:8px">Mengambil kurs SOL…</p>') + '</div>' + orderCard(o) +
          (err ? '<button type="button" class="cta" id="solRetry" style="width:100%;margin-top:12px">Coba lagi</button>' : "") +
          '<button type="button" class="ghost out" data-act="cancel" style="margin-top:8px">Batalkan pesanan</button>';
        body.innerHTML = h;
        var rb = $("solRetry"); if(rb) rb.onclick = function(){ S2.err[o.id] = ""; renderPage(); };
        if(!err) quote(o.id);
        doStart(o.id); return;
      }
      var uri = uriOf(o), amt = amountOf(q.lamports);
      h += '<div class="pgcard" style="text-align:center"><small>Bayar pakai Solana (SOL) · 0% biaya toko</small>' +
        '<div class="qrbox" id="solQr" style="min-height:236px;display:flex;align-items:center;justify-content:center;background:#fff;border-radius:12px;padding:8px;margin:8px auto;width:fit-content"><p class="mut" style="color:#333">Memuat QR…</p></div>' +
        '<div class="big" style="margin-top:6px">' + esc(amt) + ' SOL</div>' +
        '<p class="mut" style="margin-top:2px">≈ ' + rp(o.total) + ' · kurs terkunci</p>' +
        '<p class="mut" style="margin-top:4px">Bayar sebelum <b id="payCd">--:--</b></p>' +
        '<p class="mut" id="solSt">Menunggu pembayaran… (terdeteksi otomatis setelah transaksi final)</p>' +
        '<a class="cta" id="solOpen" href="' + esc(uri) + '" style="display:block;text-decoration:none;margin-top:10px">Buka di Phantom / Wallet</a>' +
        '<p class="mut" style="margin-top:8px;font-size:12px">Scan QR atau pakai tombol di atas untuk dompet yang mendukung Solana Pay.</p>' +
        '<details style="margin-top:12px;text-align:left"><summary style="cursor:pointer;text-align:center;font-weight:600">Pakai exchange / dompet lain? Transfer manual</summary>' +
        '<div style="margin-top:8px">' +
        copyRow("Alamat tujuan (jaringan Solana)", MERCHANT) +
        copyRow("Jumlah SOL yang harus DITERIMA", amt, amt + " SOL") +
        '<p class="mut" style="margin-top:10px;font-size:12px;line-height:1.5">• Pilih jaringan <b>Solana</b> dan token <b>SOL</b>.<br>' +
        '• Kirim <b>PERSIS</b> jumlah di atas, jangan dibulatkan. Jumlah ini unik untuk pesananmu dan dipakai untuk mendeteksi pembayaran.<br>' +
        '• Dari exchange, tambahkan biaya penarikan agar jumlah yang <b>diterima</b> tepat sama.<br>' +
        '• Kurang atau lebih dari jumlah ini tidak terdeteksi otomatis. Hubungi CS dengan bukti transfer.<br>' +
        '• Selesaikan sebelum waktu habis.</p></div></details></div>' +
        orderCard(o) +
        '<button type="button" class="cta" id="solChk" style="width:100%;margin-top:12px">Cek status pembayaran</button>' +
        '<button type="button" class="ghost out" data-act="cancel" style="margin-top:8px">Batalkan pesanan</button>';
      body.innerHTML = h;
      drawQr(uri);
      var cps = body.querySelectorAll("[data-copy]");
      for(var ci = 0; ci < cps.length; ci++){ (function(b){ b.onclick = function(){ copyText(b.getAttribute("data-copy")); }; })(cps[ci]); }
      var cb = $("solChk"); if(cb) cb.onclick = function(){ check(o.id, true); };
      var id = o.id, exp = q.exp || 0;
      var tick = function(){
        var el = $("payCd"); if(!el || !onOrder(id)){ stop(); return; }
        var left = Math.max(0, exp - Date.now());
        el.textContent = String(Math.floor(left / 60000)).padStart(2, "0") + ":" + String(Math.floor(left % 60000 / 1000)).padStart(2, "0");
      };
      tick(); S2.cd = setInterval(tick, 1000);
      S2.poll = setInterval(function(){ if(!onOrder(id) || !$("solQr")){ stop(); return; } check(id, false); }, 2000);
      check(id, false); doStart(id);
    }

    /* ---- kait ke app.js ---- */
    var _doApply = doApply;
    doApply = function(id, v){
      var r = _doApply.apply(this, arguments);
      try{ if(v && v.method === "Solana") patchO(id, function(x){ if(v.sol_ref) x.sol = {ref: v.sol_ref, lamports: v.sol_lamports, exp: Date.parse(v.sol_expires) || 0, tx: v.sol_tx || null}; }); }catch(_){}
      return r;
    };
    var _rdp = renderDripPending;
    renderDripPending = function(body, o){
      if(o.method === "Solana" && o.srv && !(o.sv && (o.sv.paid || o.sv.needAdmin))){ renderSol(body, o); return; }
      stop();
      var r = _rdp.apply(this, arguments);
      if(o.method === "Solana" && !o.srv){ var p = body.querySelector("p.mut"); if(p && /QRIS/.test(p.textContent)) p.textContent = "Membuat pesanan Solana…"; }
      return r;
    };
    var _doCancel = doCancel;
    doCancel = async function(id){
      var o = getO(id);
      if(o && o.method === "Solana" && o.srv && o.sol && o.sol.ref){
        if(!window.confirm("Jika kamu sudah mengirim SOL, JANGAN batalkan. Lanjut batalkan pesanan?")) return;
        try{
          var j = await api("/status", {id: o.srv.id, token: o.srv.token});
          if(j.status === "paid"){ flash("Pembayaran sudah terdeteksi, pesanan tidak bisa dibatalkan."); await doCheck(id, false); rerender(id); return; }
        }catch(_){ flash("Gagal memeriksa pembayaran. Coba lagi."); return; }
      }
      return _doCancel.apply(this, arguments);
    };

    /* ---- tombol metode bayar: hanya untuk produk Drip yang tersedia ---- */
    function syncBtn(){
      var b = document.querySelector('.pay[data-m="Solana"]'); if(!b) return;
      var p = null; try{ p = prod(); }catch(_){}
      var ok = !!(p && p.drip && !dripOff(p));
      b.hidden = !ok; b.style.display = ok ? "" : "none";
      if(ok){ b.disabled = false; b.removeAttribute("aria-disabled"); b.style.filter = ""; }
      else if(S.pay === "Solana"){ S.pay = "QRIS"; document.querySelectorAll(".pay").forEach(function(x){ x.setAttribute("aria-pressed", x.dataset.m === "QRIS"); }); }
    }
    var _upd = updTotal;
    updTotal = function(){ var t = _upd.apply(this, arguments); try{ syncBtn(); }catch(_){} return t; };
    var buy = $("buy"), _buy = buy.onclick;
    buy.onclick = function(){
      if(S.pay === "Solana"){ var p = prod(); if(!p || !p.drip){ flash("Bayar Solana hanya untuk produk otomatis."); return; } }
      return _buy.apply(this, arguments);
    };
    document.addEventListener("visibilitychange", function(){ if(!document.hidden && PG.name === "order" && S2.poll) check(PG.oid, false); });
    syncBtn();
  }catch(e){ try{ console.warn("solana.js nonaktif:", e && e.message); }catch(_){} }
})();
