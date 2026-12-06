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
      else if(path.indexOf("/deposit") === 0){ var e0 = new Error("Sesi login habis. Keluar lalu masuk lagi dengan Google, kemudian coba lagi."); e0.status = 401; throw e0; }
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
      var ok = CUR !== "USD" && !!(p && (p.drip || p.reseller) && !dripOff(p));   /* mode USD: beli hanya pakai Saldo */
      b.hidden = !ok; b.style.display = ok ? "" : "none";
      if(ok){ b.disabled = false; b.removeAttribute("aria-disabled"); b.style.filter = ""; }
      else if(S.pay === "Solana"){ var to = CUR === "USD" ? "Saldo" : "QRIS"; S.pay = to; document.querySelectorAll(".pay").forEach(function(x){ x.setAttribute("aria-pressed", x.dataset.m === to); }); }
    }
    var _upd = updTotal;
    updTotal = function(){ var t = _upd.apply(this, arguments); try{ syncBtn(); }catch(_){} return t; };
    var buy = $("buy"), _buy = buy.onclick;
    buy.onclick = function(){
      if(S.pay === "Solana"){ var p = prod(); if(!p || (!p.drip && !p.reseller)){ flash("Bayar Solana hanya untuk produk otomatis."); return; } }
      return _buy.apply(this, arguments);
    };
    document.addEventListener("visibilitychange", function(){ if(!document.hidden && PG.name === "order" && S2.poll) check(PG.oid, false); });
    syncBtn();

    /* ================= ISI SALDO LEWAT SOLANA (nominal USD) =================
       Halaman "Isi Saldo" (app.js) punya pilihan QRIS (Rupiah) dan Solana (USD). Bagian ini mengisi #solDep.
       Server: /api/solana/deposit. Saldo masuk = USD x kurs tetap (USD_RATE di app.js), dikreditkan server lewat credit_payment(). */
    var SD = {cur: null, loaded: false, loading: false, busy: false, err: "", usd: 0, raw: "", poll: 0, cd: 0, chk: false};
    var SD_MIN = 1, SD_MAX = 250, SD_QUICK = [1, 5, 10, 25, 50, 100];
    var sdOn = function(){ return PG.name === "deposit" && DEP.method === "solana" && !!$("solDep"); };
    var sdStop = function(){ clearInterval(SD.poll); clearInterval(SD.cd); SD.poll = SD.cd = 0; };
    var usdTxt = function(n){ return "$" + Number(n).toLocaleString("en-US", {minimumFractionDigits: 2, maximumFractionDigits: 2}); };
    var sdIdr = function(u){ return Math.round(u * USD_RATE); };

    function sdQr(text){
      loadQr().then(function(){
        var el = $("sdQr"); if(!el) return; el.innerHTML = "";
        new QRCode(el, {text: text, width: 220, height: 220, correctLevel: QRCode.CorrectLevel.M});
      }).catch(function(){ var e2 = $("sdQr"); if(e2) e2.innerHTML = '<p class="mut" style="color:#333">QR gagal dimuat. Pakai tombol "Buka di Phantom" atau transfer manual.</p>'; });
    }

    function sdFormHTML(){
      var u = SD.usd;
      return '<div class="pgcard"><label class="lb" for="sdIn">Nominal isi saldo (USD)</label>' +
        '<input class="in" id="sdIn" inputmode="decimal" autocomplete="off" placeholder="$0.00" value="' + esc(SD.raw) + '">' +
        '<div class="qgrid">' + SD_QUICK.map(function(v){ return '<button type="button" data-sd="quick" data-v="' + v + '">$' + v + '</button>'; }).join("") + '</div>' +
        '<p class="mut" id="sdConv" style="margin-top:6px">' + (u >= SD_MIN ? 'Saldo bertambah ' + cp(sdIdr(u)) + ' (1 USD = ' + rp(USD_RATE) + ')' : '1 USD = ' + rp(USD_RATE)) + '</p>' +
        '<p class="mut">Minimal $' + SD_MIN + ' • Maksimal $' + SD_MAX + '</p>' +
        '<div class="err" id="sdErr" role="alert">' + esc(SD.err) + '</div>' +
        '<button type="button" class="cta" data-sd="create"' + (SD.busy ? ' disabled' : '') + '>' + (SD.busy ? 'Memproses…' : IC.wallet + 'Bayar pakai Solana (SOL)') + '</button>' +
        '<p class="mut" style="margin-top:10px">Bayar dengan SOL dari Phantom atau dompet lain. Jumlah SOL dihitung dari harga pasar saat ini dan dikunci 15 menit. Saldo bertambah otomatis setelah transaksi final.</p></div>';
    }

    function sdCardHTML(d){
      var uri = d.uri, amt = d.sol;
      return '<div class="pgcard" style="text-align:center"><small>Isi saldo pakai Solana (SOL) · ' + usdTxt(d.usd) + '</small>' +
        '<div class="qrbox" id="sdQr" style="min-height:236px;display:flex;align-items:center;justify-content:center;background:#fff;border-radius:12px;padding:8px;margin:8px auto;width:fit-content"><p class="mut" style="color:#333">Memuat QR…</p></div>' +
        '<div class="big" style="margin-top:6px">' + esc(amt) + ' SOL</div>' +
        '<p class="mut" style="margin-top:2px">≈ ' + usdTxt(d.usd) + ' · saldo bertambah ' + cp(d.idr) + ' · kurs terkunci</p>' +
        '<p class="mut" style="margin-top:4px">Bayar sebelum <b id="sdCd">--:--</b></p>' +
        '<p class="mut" id="sdSt">Menunggu pembayaran… (terdeteksi otomatis setelah transaksi final)</p>' +
        '<a class="cta" href="' + esc(uri) + '" style="display:block;text-decoration:none;margin-top:10px">Buka di Phantom / Wallet</a>' +
        '<p class="mut" style="margin-top:8px;font-size:12px">Scan QR atau pakai tombol di atas untuk dompet yang mendukung Solana Pay.</p>' +
        '<details style="margin-top:12px;text-align:left"><summary style="cursor:pointer;text-align:center;font-weight:600">Pakai exchange / dompet lain? Transfer manual</summary>' +
        '<div style="margin-top:8px">' + copyRow("Alamat tujuan (jaringan Solana)", d.merchant || MERCHANT) + copyRow("Jumlah SOL yang harus DITERIMA", amt, amt + " SOL") +
        '<p class="mut" style="margin-top:10px;font-size:12px;line-height:1.5">• Pilih jaringan <b>Solana</b> dan token <b>SOL</b>.<br>' +
        '• Kirim <b>PERSIS</b> jumlah di atas, jangan dibulatkan. Jumlah ini unik untuk setoranmu dan dipakai untuk mendeteksi pembayaran.<br>' +
        '• Dari exchange, tambahkan biaya penarikan agar jumlah yang <b>diterima</b> tepat sama.<br>' +
        '• Kurang atau lebih dari jumlah ini tidak terdeteksi otomatis. Hubungi CS dengan bukti transfer.<br>' +
        '• Selesaikan sebelum waktu habis.</p></div></details></div>' +
        '<button type="button" class="cta" data-sd="check" style="width:100%;margin-top:12px">Cek status pembayaran</button>' +
        '<button type="button" class="ghost out" data-sd="cancel" style="margin-top:8px">Batalkan setoran</button>';
    }

    function sdDraw(){
      var box = $("solDep"); if(!box) return;
      sdStop();
      if(!USER){ box.innerHTML = '<div class="pgcard"><p class="empty" style="text-align:center">Masuk dengan Google untuk isi saldo.</p></div>'; return; }
      if(SD.loading && !SD.cur){ box.innerHTML = '<div class="pgcard"><p class="empty" style="text-align:center">Memuat…</p></div>'; return; }
      if(!SD.cur){ box.innerHTML = sdFormHTML(); return; }
      box.innerHTML = sdCardHTML(SD.cur);
      sdQr(SD.cur.uri);
      var cps = box.querySelectorAll("[data-copy]");
      for(var i = 0; i < cps.length; i++){ (function(b){ b.onclick = function(){ copyText(b.getAttribute("data-copy")); }; })(cps[i]); }
      var exp = Date.parse(SD.cur.expires) || 0;
      var tick = function(){ var el = $("sdCd"); if(!el || !sdOn()){ sdStop(); return; }
        var left = Math.max(0, exp - Date.now());
        el.textContent = String(Math.floor(left / 60000)).padStart(2, "0") + ":" + String(Math.floor(left % 60000 / 1000)).padStart(2, "0"); };
      tick(); SD.cd = setInterval(tick, 1000);
      SD.poll = setInterval(function(){ if(!sdOn() || !$("sdQr")){ sdStop(); return; } if(!document.hidden) sdCheck(false); }, 3000);
    }

    async function sdLoad(){
      if(SD.loaded || SD.loading || !USER) return;
      SD.loading = true; sdDraw();
      try{
        var j = await api("/deposit", {action: "current"});
        if(j.deposit) SD.cur = j.deposit;
        else if(j.status === "paid"){ await ppLoadMine(); flash("Saldo bertambah " + cp(j.idr) + "."); }
        SD.loaded = true;
      }catch(e){ SD.err = (e && e.message) || ""; }
      SD.loading = false;
      if(sdOn()){ sdDraw(); if(j && j.status === "paid") renderPage(); }
    }

    async function sdCheck(manual){
      var d = SD.cur; if(!d || SD.chk) return; SD.chk = true;
      try{
        var j = await api("/deposit", {action: "status", id: d.id});
        if(!SD.cur || SD.cur.id !== d.id) return;
        if(j.status === "paid"){ sdStop(); SD.cur = null; SD.usd = 0; SD.raw = ""; await ppLoadMine(); flash("Saldo bertambah " + cp(j.idr) + "."); if(PG.name === "deposit"){ DEP.list = null; renderPage(); } return; }
        if(j.status === "expired" || j.status === "cancel"){ sdStop(); SD.cur = null; flash(j.status === "expired" ? "Setoran kedaluwarsa. Buat setoran baru." : "Setoran dibatalkan."); if(sdOn()){ sdDraw(); depLoad(); } return; }
        if(manual) flash(j.rpc_error ? "Jaringan Solana sedang sibuk. Coba lagi." : "Belum ada pembayaran masuk.");
      }catch(e){ if(manual) flash((e && e.message) || "Gagal cek status."); }
      finally{ SD.chk = false; }
    }

    async function sdCreate(){
      if(!USER){ openLogin(); flash("Masuk dulu untuk isi saldo."); return; }
      if(SD.busy) return;
      var u = Math.round(SD.usd * 100) / 100;
      if(!(u >= SD_MIN && u <= SD_MAX)){ SD.err = "Nominal harus $" + SD_MIN + " sampai $" + SD_MAX + "."; sdDraw(); return; }
      SD.err = ""; SD.busy = true; sdDraw();
      try{
        var j = await api("/deposit", {action: "create", usd: u});
        if(j.status === "paid"){ await ppLoadMine(); flash("Saldo bertambah " + cp(j.idr) + "."); SD.cur = null; SD.usd = 0; SD.raw = ""; SD.busy = false; if(PG.name === "deposit"){ DEP.list = null; renderPage(); } return; }
        SD.cur = j;
        if(j.existing) flash("Kamu masih punya setoran Solana yang belum dibayar.");
      }catch(e){ SD.err = (e && e.message) || "Gagal membuat setoran."; }
      SD.busy = false;
      if(sdOn()){ sdDraw(); depLoad(); }
    }

    async function sdCancel(){
      var d = SD.cur; if(!d) return;
      if(!window.confirm("Jika kamu sudah mengirim SOL, JANGAN batalkan (saldo tetap masuk otomatis). Lanjut batalkan setoran?")) return;
      try{
        var j = await api("/deposit", {action: "cancel", id: d.id});
        if(j.status === "paid"){ await ppLoadMine(); flash("Pembayaran sudah terdeteksi. Saldo bertambah " + cp(j.idr) + "."); }
        else flash("Setoran dibatalkan.");
        sdStop(); SD.cur = null; if(PG.name === "deposit"){ DEP.list = null; renderPage(); }
      }catch(e){ flash((e && e.message) || "Gagal membatalkan. Coba lagi."); }
    }

    window.solDepRender = function(){
      if(!SD.loaded && USER) sdLoad(); else sdDraw();
    };
    /* input nominal: tidak render ulang halaman supaya keyboard tidak tertutup */
    var pgb = $("pgBody");
    pgb.addEventListener("input", function(e){
      if(!e.target || e.target.id !== "sdIn") return;
      var raw = String(e.target.value).replace(",", ".").replace(/[^0-9.]/g, "");
      var dot = raw.indexOf("."); if(dot >= 0) raw = raw.slice(0, dot + 1) + raw.slice(dot + 1).replace(/\./g, "").slice(0, 2);
      if(raw !== e.target.value) e.target.value = raw;
      SD.raw = raw; SD.usd = parseFloat(raw) || 0; SD.err = "";
      var c = $("sdConv"), er = $("sdErr");
      if(er) er.textContent = "";
      if(c) c.textContent = SD.usd >= SD_MIN ? "Saldo bertambah " + cp(sdIdr(SD.usd)) + " (1 USD = " + rp(USD_RATE) + ")" : "1 USD = " + rp(USD_RATE);
    });
    pgb.addEventListener("click", function(e){
      var b = e.target.closest ? e.target.closest("[data-sd]") : null; if(!b) return;
      var a = b.getAttribute("data-sd");
      if(a === "quick"){ SD.usd = +b.getAttribute("data-v"); SD.raw = String(SD.usd); SD.err = ""; sdDraw(); }
      else if(a === "create") sdCreate();
      else if(a === "check") sdCheck(true);
      else if(a === "cancel") sdCancel();
    });
    document.addEventListener("visibilitychange", function(){ if(!document.hidden && sdOn() && SD.cur) sdCheck(false); });
    /* ganti akun / keluar: bersihkan setoran yang tersimpan di memori */
    var _sdUser = USER && USER.email;
    setInterval(function(){ var n = USER && USER.email; if(n !== _sdUser){ _sdUser = n; sdStop(); SD.cur = null; SD.loaded = false; SD.err = ""; if(sdOn()) window.solDepRender(); } }, 2000);
  }catch(e){ try{ console.warn("solana.js nonaktif:", e && e.message); }catch(_){} }
})();
