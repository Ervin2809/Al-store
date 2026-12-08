/* Pembayaran BNB, Ethereum, Polygon & Bitcoin untuk AlSTORE. Dimuat setelah app.js dan solana.js; membungkus fungsi app.js.
   Pola sama dengan Solana: kurs dikunci di server (/api/crypto/order), jumlah UNIK per pesanan, verifikasi on-chain di server.
   - BNB: tombol "Bayar dengan Phantom" (provider EVM Phantom, jaringan BNB Smart Chain) -> TX hash dikirim otomatis ke server.
          Transfer manual dari exchange/dompet lain: salin alamat + jumlah, lalu tempel TX hash.
   - BTC: kirim dari Phantom (Kirim > Bitcoin) / dompet lain ke alamat + jumlah persis. Terdeteksi otomatis, lunas setelah 1 konfirmasi.
   Tombol BNB/BTC hanya muncul kalau alamat toko sudah diisi (lihat /api/crypto/config). */
(function(){
  "use strict";
  var QR_CDN = "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js";
  var NAME = {BNB: "BNB", ETH: "Ethereum (ETH)", POL: "Polygon (POL)", BTC: "Bitcoin (BTC)"};
  var EVM = {BNB:{chainId:"0x38",chainName:"BNB Smart Chain",nativeCurrency:{name:"BNB",symbol:"BNB",decimals:18},rpcUrls:["https://bsc-dataseed.bnbchain.org"],blockExplorerUrls:["https://bscscan.com"]},ETH:{chainId:"0x1",chainName:"Ethereum Mainnet",nativeCurrency:{name:"Ether",symbol:"ETH",decimals:18},rpcUrls:["https://ethereum-rpc.publicnode.com"],blockExplorerUrls:["https://etherscan.io"]},POL:{chainId:"0x89",chainName:"Polygon",nativeCurrency:{name:"POL",symbol:"POL",decimals:18},rpcUrls:["https://polygon-bor-rpc.publicnode.com"],blockExplorerUrls:["https://polygonscan.com"]}};
  var EXPLORER = {BNB: "https://bscscan.com/tx/", ETH:"https://etherscan.io/tx/", POL:"https://polygonscan.com/tx/", BTC: "https://mempool.space/tx/"};
  var C = {poll: 0, cd: 0, busy: {}, err: {}, info: {}};
  window.CRY_ON = window.CRY_ON || {};
  try{
    var isCry = function(m){ return m === "BNB" || m === "ETH" || m === "POL" || m === "BTC"; };
    var onOrder = function(id){ return PG.name === "order" && PG.oid === id; };
    var getO = function(id){ return lsGet("alstore_orders", []).find(function(x){ return x.id === id; }); };
    var patchO = function(id, fn){ var l = lsGet("alstore_orders", []), x = l.find(function(y){ return y.id === id; }); if(x){ fn(x); lsSet("alstore_orders", l); } return x; };
    var stop = function(){ clearInterval(C.poll); clearInterval(C.cd); C.poll = C.cd = 0; };
    var rerender = function(id){ if(onOrder(id)) renderPage(); };
    var weiHex = function(units){ return "0x" + (BigInt(units) * 10000000000n).toString(16); };
    var isHash = function(h){ return /^0x[0-9a-fA-F]{64}$/.test(h); };
    var mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || "");
    var usdTxt = function(n){ return "$" + Number(n).toLocaleString("en-US", {minimumFractionDigits: 2, maximumFractionDigits: 2}); };

    function fallbackCopy(t){
      try{ var a = document.createElement("textarea"); a.value = t; a.setAttribute("readonly", ""); a.style.position = "fixed"; a.style.opacity = "0"; document.body.appendChild(a); a.select(); a.setSelectionRange(0, t.length); var ok = document.execCommand("copy"); document.body.removeChild(a); return !!ok; }catch(_){ return false; }
    }
    function copyText(t){
      var ok = function(){ flash("Disalin ✓"); }, bad = function(){ flash("Gagal menyalin. Tekan lama pada teks lalu salin."); };
      if(navigator.clipboard && window.isSecureContext){ navigator.clipboard.writeText(t).then(ok, function(){ fallbackCopy(t) ? ok() : bad(); }); }
      else if(fallbackCopy(t)) ok(); else bad();
    }
    function copyRow(label, value, shown){
      return '<div style="margin-top:10px"><small class="mut">' + label + '</small>' +
        '<div style="display:flex;gap:8px;align-items:center;margin-top:4px">' +
        '<code style="flex:1;min-width:0;word-break:break-all;font-size:12.5px;padding:8px 10px;border-radius:10px;background:rgba(255,255,255,.06);user-select:all">' + esc(shown || value) + '</code>' +
        '<button type="button" class="ghost out" data-copy="' + esc(value) + '" style="flex:none;width:auto;padding:8px 14px">Salin</button></div></div>';
    }
    function bindCopy(root){
      var cps = root.querySelectorAll("[data-copy]");
      for(var i = 0; i < cps.length; i++){ (function(b){ b.onclick = function(){ copyText(b.getAttribute("data-copy")); }; })(cps[i]); }
    }
    function loadQr(){
      if(window.QRCode) return Promise.resolve();
      return new Promise(function(ok, no){ var s = document.createElement("script"); s.src = QR_CDN; s.onload = ok; s.onerror = function(){ no(new Error("QR")); }; document.head.appendChild(s); });
    }
    function drawQr(elId, text){
      loadQr().then(function(){
        var el = $(elId); if(!el) return; el.innerHTML = "";
        new QRCode(el, {text: text, width: 220, height: 220, correctLevel: QRCode.CorrectLevel.M});
      }).catch(function(){ var e2 = $(elId); if(e2) e2.innerHTML = '<p class="mut" style="color:#333">QR gagal dimuat. Pakai transfer manual di bawah.</p>'; });
    }
    function countdown(elId, exp, alive){
      var tick = function(){
        var el = $(elId); if(!el || !alive()) return false;
        var left = Math.max(0, exp - Date.now());
        el.textContent = String(Math.floor(left / 60000)).padStart(2, "0") + ":" + String(Math.floor(left % 60000 / 1000)).padStart(2, "0");
        return true;
      };
      tick(); return setInterval(tick, 1000);
    }

    async function api(path, body){
      var s = await ppSession(), h = {"Content-Type": "application/json"};
      if(s && s.session) h.Authorization = "Bearer " + s.session.access_token;
      else if(path === "/deposit"){ var e0 = new Error("Sesi login habis. Keluar lalu masuk lagi dengan Google, kemudian coba lagi."); e0.status = 401; throw e0; }
      var r = await fetch("/api/crypto" + path, {method: "POST", headers: h, body: JSON.stringify(body)}), j = {};
      try{ j = await r.json(); }catch(_){}
      if(!r.ok){ var e = new Error(j.error || "Gagal memproses. Coba lagi."); e.status = r.status; throw e; }
      return j;
    }

    /* ---- Phantom EVM: kirim native BNB / ETH / POL di jaringan yang benar ---- */
    function evmProvider(){
      var ph = window.phantom && window.phantom.ethereum;
      if(ph) return ph;
      if(window.ethereum && window.ethereum.isPhantom) return window.ethereum;
      return null;
    }
    async function payEvmPhantom(coin, address, units){
      var p = evmProvider(), cfg = EVM[coin];
      if(!p){
        if(mobile){ location.href = "https://phantom.app/ul/browse/" + encodeURIComponent(location.href) + "?ref=" + encodeURIComponent(location.origin); return null; }
        window.open("https://phantom.com/download", "_blank", "noopener");
        throw new Error("Phantom belum terpasang. Pasang ekstensi Phantom lalu muat ulang halaman, atau pakai transfer manual.");
      }
      var acc = await p.request({method: "eth_requestAccounts"});
      if(!acc || !acc[0]) throw new Error("Wallet tidak terhubung.");
      try{ await p.request({method: "wallet_switchEthereumChain", params: [{chainId: cfg.chainId}]}); }
      catch(e){
        if(e && e.code === 4001) throw new Error("Ganti jaringan ke " + cfg.chainName + " dibatalkan.");
        try{ await p.request({method: "wallet_addEthereumChain", params: [cfg]}); }
        catch(_){ throw new Error("Wallet belum bisa pindah ke " + cfg.chainName + ". Aktifkan jaringan tersebut di Phantom, atau pakai transfer manual."); }
      }
      var cid = await p.request({method: "eth_chainId"}).catch(function(){ return ""; });
      if(String(cid).toLowerCase() !== cfg.chainId) throw new Error("Wallet belum di jaringan " + cfg.chainName + ". Pilih jaringan tersebut di Phantom lalu coba lagi.");
      var hash = await p.request({method: "eth_sendTransaction", params: [{from: acc[0], to: address, value: weiHex(units)}]});
      if(!isHash(hash)) throw new Error("Transaksi tidak terkirim.");
      return hash.toLowerCase();
    }
    var friendly = function(e){ return e && e.code === 4001 ? "Pembayaran dibatalkan di wallet." : (e && e.message) || "Gagal mengirim dari wallet."; };

    /* ---- kartu pembayaran (dipakai pesanan & isi saldo) ---- */
    function payCardHTML(q, pre, sub, inf, manualDeposit){
      var coin = q.coin, amt = q.amount, tx = inf.tx || q.tx;
      var st = inf.seen ? "Transaksi terlihat di jaringan ✓ Menunggu 1 konfirmasi blok (biasanya 10–30 menit). Halaman ini boleh ditutup."
        : inf.confirming ? "Transaksi terkirim ✓ Menunggu konfirmasi jaringan…"
        : coin === "BTC" ? "Menunggu pembayaran… (terdeteksi otomatis)" : (tx ? "Memeriksa transaksi…" : "Menunggu pembayaran…");
      var showQr = coin === "ETH" || coin === "BTC";
      var h = '<div class="pgcard" style="text-align:center"><small>Bayar pakai ' + NAME[coin] + ' · 0% biaya toko</small>' +
        (showQr ? '<div class="qrbox" id="' + pre + 'Qr" style="min-height:236px;display:flex;align-items:center;justify-content:center;background:#fff;border-radius:12px;padding:8px;margin:8px auto;width:fit-content"><p class="mut" style="color:#333">Memuat QR…</p></div>' : '<div id="' + pre + 'Qr" style="display:none"></div>') +
        '<div class="big" style="margin-top:6px">' + esc(amt) + ' ' + coin + '</div>' +
        '<p class="mut" style="margin-top:2px">' + sub + ' · kurs terkunci</p>' +
        (inf.seen ? "" : '<p class="mut" style="margin-top:4px">Bayar sebelum <b id="' + pre + 'Cd">--:--</b></p>') +
        '<p class="mut" id="' + pre + 'St">' + esc(st) + '</p>' +
        (inf.tx_error ? '<p class="err">' + esc(inf.tx_error) + '</p>' : "") +
        (tx ? '<p class="mut" style="font-size:12px;word-break:break-all">TX: <a href="' + EXPLORER[coin] + esc(tx) + '" target="_blank" rel="noopener">' + esc(tx.slice(0, 14) + "…" + tx.slice(-8)) + '</a></p>' : "");
      if(coin !== "BTC" && !manualDeposit){
        h += (tx && !inf.tx_error ? "" : '<button type="button" class="cta" data-cry="phantom" style="width:100%;margin-top:10px">Bayar dengan Phantom</button>' +
          '<p class="mut" style="margin-top:8px;font-size:12px">Phantom akan diminta pindah ke jaringan <b>' + esc(q.network) + '</b> lalu mengirim jumlah persis.</p>');
      } else if(coin === "BTC"){
        h += '<a class="cta" href="' + esc(q.uri) + '" style="display:block;text-decoration:none;margin-top:10px">Buka di dompet Bitcoin</a>' +
          '<p class="mut" style="margin-top:8px;font-size:12px">Di Phantom: <b>Kirim</b> → <b>Bitcoin</b> → tempel alamat dan jumlah di bawah. Atau scan QR dari dompet lain.</p>';
      }
      if(coin === "BNB" || coin === "POL"){
        h += '<div style="margin-top:12px;text-align:left">' + copyRow("Alamat wallet tujuan (" + esc(q.network) + ")", q.address) +
          '<p class="mut" style="font-size:12px">Kirim hanya ' + coin + ' melalui jaringan ' + esc(q.network) + ' ke alamat ini.</p></div>';
      }
      if(manualDeposit){
        h += '<div style="margin-top:12px;text-align:left">' +
          copyRow("Jumlah " + coin + " yang harus diterima", amt, amt + " " + coin) +
          '<p class="mut" style="margin-top:10px;font-size:12px">Setelah transfer di jaringan yang benar, tempel TXID untuk konfirmasi. Sistem akan memeriksa alamat tujuan, nominal, dan status transaksi di blockchain.</p>' +
          '<label class="lb" for="' + pre + 'Tx" style="margin-top:10px">Konfirmasi TXID setelah bayar</label>' +
          '<input class="in" id="' + pre + 'Tx" autocomplete="off" spellcheck="false" placeholder="Tempel TXID 0x…">' +
          '<button type="button" class="cta" data-cry="sendtx" style="margin-top:8px">Konfirmasi pembayaran</button></div>';
      } else {
        h += '<details style="margin-top:12px;text-align:left"' + (coin === "BTC" ? " open" : "") + '><summary style="cursor:pointer;text-align:center;font-weight:600">' +
          (coin === "BTC" ? "Alamat & jumlah" : "Pakai exchange / dompet lain? Transfer manual") + '</summary><div style="margin-top:8px">' +
          ((coin === "BNB" || coin === "POL") ? "" : copyRow("Alamat tujuan (jaringan " + esc(q.network) + ")", q.address)) +
          copyRow("Jumlah " + coin + " yang harus DITERIMA", amt, amt + " " + coin) +
          '<p class="mut" style="margin-top:10px;font-size:12px;line-height:1.5">• Pilih jaringan <b>' + esc(q.network) + '</b>' + (coin === "BNB" ? ' (BEP20), bukan Ethereum/opBNB' : "") + '.<br>' +
          '• Kirim <b>PERSIS</b> jumlah di atas, jangan dibulatkan. Jumlah ini unik dan dipakai untuk mendeteksi pembayaranmu.<br>' +
          '• Dari exchange, tambahkan biaya penarikan agar jumlah yang <b>diterima</b> tepat sama.<br>' +
          (coin === "BTC" ? '• Biaya jaringan (fee) dibayar pengirim. Pembayaran dianggap lunas setelah 1 konfirmasi.<br>' : '') +
          '• Selesaikan sebelum waktu habis. Salah jumlah / terlambat: hubungi CS dengan bukti transfer.</p>' +
          (coin !== "BTC" ? '<label class="lb" for="' + pre + 'Tx" style="margin-top:10px">Sudah transfer manual? Tempel TX hash</label>' +
            '<input class="in" id="' + pre + 'Tx" autocomplete="off" spellcheck="false" placeholder="0x…">' +
            '<button type="button" class="ghost out" data-cry="sendtx" style="margin-top:8px">Kirim TX hash</button>' : '') +
          '</div></details>';
      }
      h += '</div>';
      return h;
    }

    /* ================= PESANAN ================= */
    var ordInfo = function(id){ return C.info[id] || (C.info[id] = {}); };
    async function quote(id){
      var o = getO(id); if(!o || !o.srv || C.busy["q" + id]) return;
      C.busy["q" + id] = 1; C.err[id] = "";
      try{
        var j = await api("/order", {action: "create", id: o.srv.id, token: o.srv.token});
        patchO(id, function(x){ x.cry = {coin: j.coin, network: j.network, address: j.address, units: j.units, amount: j.amount, uri: j.uri, exp: Date.parse(j.expires) || 0, tx: j.tx || null}; });
      }catch(e){ C.err[id] = (e && e.message) || "Gagal mengambil kurs."; }
      C.busy["q" + id] = 0; rerender(id);
    }
    async function check(id, manual, tx){
      var o = getO(id); if(!o || !o.srv || !o.cry || o.status !== "pending" || C.busy["c" + id]) return null;
      C.busy["c" + id] = 1;
      var before = JSON.stringify(ordInfo(id)), j = null;
      try{
        var body = {action: "status", id: o.srv.id, token: o.srv.token};
        if(tx || o.cry.tx) body.tx = tx || o.cry.tx;
        j = await api("/order", body);
        if(j.status === "paid"){
          stop(); var st = $("cryOSt"); if(st) st.textContent = "Pembayaran diterima ✓ Mengambil key…";
          patchO(id, function(x){ x.cry.tx = j.tx || x.cry.tx; });
          C.busy["c" + id] = 0; await doCheck(id, false); rerender(id); return j;
        }
        if(j.status === "expired" || j.status === "failed"){ stop(); C.busy["c" + id] = 0; await doCheck(id, false); rerender(id); return j; }
        C.info[id] = {seen: !!j.seen, confirming: !!j.confirming, tx: j.tx || null, tx_error: j.tx_error || ""};
        if(j.tx_error) patchO(id, function(x){ x.cry.tx = null; });
        if(manual) flash(j.rpc_error ? "Jaringan sedang sibuk. Coba lagi." : j.tx_error ? j.tx_error : j.seen || j.confirming ? "Transaksi terdeteksi, menunggu konfirmasi." : "Belum ada pembayaran masuk.");
      }catch(e){ if(manual) flash((e && e.message) || "Gagal cek status."); }
      C.busy["c" + id] = 0;
      if(JSON.stringify(ordInfo(id)) !== before) rerender(id);
      return j;
    }
    async function submitTx(id, hash){
      if(!isHash(hash)){ flash("TX hash tidak valid. Contoh: 0x diikuti 64 karakter."); return; }
      patchO(id, function(x){ x.cry.tx = hash.toLowerCase(); });
      C.info[id] = {confirming: true, tx: hash.toLowerCase()};
      rerender(id);
      await check(id, true, hash.toLowerCase());
    }

    function renderCry(body, o){
      stop(); $("pgTitle").textContent = "Pembayaran";
      var q = o.cry && o.cry.units ? o.cry : null, err = C.err[o.id], h = stepper("pending");
      if(!q){
        h += '<div class="pgcard" style="text-align:center">' + (err ? '<p class="err">' + esc(err) + '</p>' : '<div class="pgspin" style="position:static;margin:8px auto"></div><p class="mut" style="margin-top:8px">Mengambil kurs ' + esc(o.method) + '…</p>') + '</div>' + orderCard(o) +
          (err ? '<button type="button" class="cta" id="cryRetry" style="width:100%;margin-top:12px">Coba lagi</button>' : "") +
          '<button type="button" class="ghost out" data-act="cancel" style="margin-top:8px">Batalkan pesanan</button>';
        body.innerHTML = h;
        var rb = $("cryRetry"); if(rb) rb.onclick = function(){ C.err[o.id] = ""; renderPage(); };
        if(!err) quote(o.id);
        doStart(o.id); return;
      }
      var inf = ordInfo(o.id);
      h += payCardHTML(q, "cryO", "≈ " + cp(o.total), inf) + orderCard(o) +
        '<button type="button" class="cta" id="cryChk" style="width:100%;margin-top:12px">Cek status pembayaran</button>' +
        (inf.seen || inf.confirming ? "" : '<button type="button" class="ghost out" data-act="cancel" style="margin-top:8px">Batalkan pesanan</button>');
      body.innerHTML = h;
      drawQr("cryOQr", q.uri);
      bindCopy(body);
      var id = o.id;
      var cb = $("cryChk"); if(cb) cb.onclick = function(){ check(id, true); };
      var pb = body.querySelector('[data-cry="phantom"]');
      if(pb) pb.onclick = async function(){
        pb.disabled = true; pb.textContent = "Membuka Phantom…";
        try{ var hash = await payEvmPhantom(q.coin, q.address, q.units); if(hash){ flash("Transaksi terkirim. Menunggu konfirmasi…"); await submitTx(id, hash); return; } }
        catch(e){ flash(friendly(e)); }
        pb.disabled = false; pb.textContent = "Bayar dengan Phantom";
      };
      var sb = body.querySelector('[data-cry="sendtx"]');
      if(sb) sb.onclick = function(){ var v = ($("cryOTx") || {}).value || ""; submitTx(id, v.trim()); };
      C.cd = countdown("cryOCd", q.exp || 0, function(){ return onOrder(id); });
      C.poll = setInterval(function(){ if(!onOrder(id) || !$("cryOQr")){ stop(); return; } if(!document.hidden) check(id, false); }, q.coin === "BTC" ? 10000 : 4000);
      check(id, false); doStart(id);
    }

    /* ---- kait ke app.js ---- */
    var _rdp = renderDripPending;
    renderDripPending = function(body, o){
      if(isCry(o.method) && o.srv && !(o.sv && (o.sv.paid || o.sv.needAdmin))){ renderCry(body, o); return; }
      stop();
      var r = _rdp.apply(this, arguments);
      if(isCry(o.method) && !o.srv){ var p = body.querySelector("p.mut"); if(p && /QRIS/.test(p.textContent)) p.textContent = "Membuat pesanan " + o.method + "…"; }
      return r;
    };
    var _doCancel = doCancel;
    doCancel = async function(id){
      var o = getO(id);
      if(o && isCry(o.method) && o.srv && o.cry && o.cry.units){
        if(!window.confirm("Jika kamu sudah mengirim " + o.method + ", JANGAN batalkan. Lanjut batalkan pesanan?")) return;
        var j = await check(id, false);
        if(!j){ flash("Gagal memeriksa pembayaran. Coba lagi."); return; }
        if(j.status === "paid"){ flash("Pembayaran sudah diterima, pesanan tidak bisa dibatalkan."); return; }
        if(j.seen || j.confirming){ flash("Transaksi sudah terkirim dan sedang dikonfirmasi. Pesanan tidak bisa dibatalkan."); return; }
      }
      return _doCancel.apply(this, arguments);
    };

    /* ---- tombol metode bayar: hanya untuk produk Drip, mode Rupiah, dan koin yang aktif ---- */
    function syncBtns(){
      var p = null; try{ p = prod(); }catch(_){}
      ["BNB", "ETH", "POL", "BTC"].forEach(function(m){
        var b = document.querySelector('.pay[data-m="' + m + '"]'); if(!b) return;
        var ok = !!window.CRY_ON[m] && !!(p && (p.drip || p.reseller) && !dripOff(p));
        b.hidden = !ok; b.style.display = ok ? "" : "none";
        if(!ok && S.pay === m){ var to = CUR === "USD" ? "Saldo" : "QRIS"; S.pay = to; document.querySelectorAll(".pay").forEach(function(x){ x.setAttribute("aria-pressed", x.dataset.m === to); }); }
      });
    }
    var _upd = updTotal;
    updTotal = function(){ var t = _upd.apply(this, arguments); try{ syncBtns(); }catch(_){} return t; };
    var buy = $("buy"), _buy = buy.onclick;
    buy.onclick = function(){
      if(isCry(S.pay)){ var p = prod(); if(!p || (!p.drip && !p.reseller)){ flash("Bayar " + S.pay + " hanya untuk produk otomatis."); return; } }
      return _buy.apply(this, arguments);
    };
    document.addEventListener("visibilitychange", function(){ if(!document.hidden && PG.name === "order" && C.poll) check(PG.oid, false); });

    /* ================= ISI SALDO LEWAT BNB / BTC (nominal USD) ================= */
    var DS = {coin: "BNB", st: {}};
    var dst = function(c){ return DS.st[c] || (DS.st[c] = {cur: null, loaded: false, loading: false, busy: false, err: "", usd: 0, raw: "", inf: {}, poll: 0, cd: 0, chk: false}); };
    var D_MIN = function(){ return PPX.isReseller ? 1 : 0.1; }, D_MAX = 250, D_QUICK = [0.1, 1, 5, 10, 25, 50, 100];
    var dOn = function(c){ return PG.name === "deposit" && DEP.method === c.toLowerCase() && !!$("cryDep"); };
    var dStop = function(c){ var s = dst(c); clearInterval(s.poll); clearInterval(s.cd); s.poll = s.cd = 0; };
    var dIdr = function(u){ return Math.round(u * USD_RATE); };

    function dFormHTML(c){
      var s = dst(c), u = s.usd;
      return '<div class="pgcard"><label class="lb" for="cdIn">Nominal isi saldo (USD)</label>' +
        '<input class="in" id="cdIn" inputmode="decimal" autocomplete="off" placeholder="$0.00" value="' + esc(s.raw) + '">' +
        '<div class="qgrid">' + D_QUICK.map(function(v){ return '<button type="button" data-cd="quick" data-v="' + v + '">$' + v + '</button>'; }).join("") + '</div>' +
        '<p class="mut" id="cdConv" style="margin-top:6px">' + (u >= D_MIN() ? 'Saldo bertambah ' + cp(dIdr(u)) + ' (1 USD = ' + rp(USD_RATE) + ')' : '1 USD = ' + rp(USD_RATE)) + '</p>' +
        '<p class="mut">Minimal $' + D_MIN + ' • Maksimal $' + D_MAX + '</p>' +
        '<div class="err" id="cdErr" role="alert">' + esc(s.err) + '</div>' +
        '<button type="button" class="cta" data-cd="create"' + (s.busy ? ' disabled' : '') + '>' + (s.busy ? 'Memproses…' : IC.wallet + 'Bayar pakai ' + NAME[c]) + '</button>' +
        '<p class="mut" style="margin-top:10px">' + (c === "BTC" ? "Kirim BTC dari Phantom atau dompet lain. Jumlah dikunci 30 menit, saldo bertambah setelah 1 konfirmasi blok." : "Bayar " + NAME[c] + " dari Phantom atau dompet lain pada jaringan " + EVM[c].chainName + ". Jumlah dikunci 15 menit, saldo bertambah otomatis setelah transaksi terkonfirmasi.") + '</p></div>';
    }

    function dDraw(c){
      var box = $("cryDep"); if(!box) return;
      var s = dst(c); dStop(c);
      if(!USER){ box.innerHTML = '<div class="pgcard"><p class="empty" style="text-align:center">Masuk dengan Google untuk isi saldo.</p></div>'; return; }
      if(s.loading && !s.cur){ box.innerHTML = '<div class="pgcard"><p class="empty" style="text-align:center">Memuat…</p></div>'; return; }
      if(!s.cur){ box.innerHTML = dFormHTML(c); return; }
      var d = s.cur, inf = s.inf;
      box.innerHTML = payCardHTML(d, "cdP", usdTxt(d.usd) + " · saldo bertambah " + cp(d.idr), inf, c === "BNB" || c === "POL") +
        '<button type="button" class="cta" data-cd="check" style="width:100%;margin-top:12px">Cek status pembayaran</button>' +
        (inf.seen || inf.confirming ? "" : '<button type="button" class="ghost out" data-cd="cancel" style="margin-top:8px">Batalkan setoran</button>');
      drawQr("cdPQr", d.uri);
      bindCopy(box);
      var pb = box.querySelector('[data-cry="phantom"]');
      if(pb) pb.onclick = async function(){
        pb.disabled = true; pb.textContent = "Membuka Phantom…";
        try{ var hash = await payEvmPhantom(c, d.address, d.units); if(hash){ flash("Transaksi terkirim. Menunggu konfirmasi…"); s.cur.tx = hash; s.inf = {confirming: true, tx: hash}; dDraw(c); await dCheck(c, true, hash); return; } }
        catch(e){ flash(friendly(e)); }
        pb.disabled = false; pb.textContent = "Bayar dengan Phantom";
      };
      var sb = box.querySelector('[data-cry="sendtx"]');
      if(sb) sb.onclick = function(){ var v = (($("cdPTx") || {}).value || "").trim(); if(!isHash(v)){ flash("TX hash tidak valid."); return; } s.cur.tx = v.toLowerCase(); s.inf = {confirming: true, tx: v.toLowerCase()}; dDraw(c); dCheck(c, true, v.toLowerCase()); };
      s.cd = countdown("cdPCd", Date.parse(d.expires) || 0, function(){ return dOn(c); });
      s.poll = setInterval(function(){ if(!dOn(c) || !$("cdPQr")){ dStop(c); return; } if(!document.hidden) dCheck(c, false); }, c === "BTC" ? 10000 : 4000);
    }

    async function dLoad(c){
      var s = dst(c);
      if(s.loaded || s.loading || !USER) return;
      s.loading = true; dDraw(c);
      var j = null;
      try{
        j = await api("/deposit", {coin: c, action: "current"});
        if(j.deposit){ s.cur = j.deposit; s.inf = {seen: !!j.seen, confirming: !!j.confirming, tx: j.tx || j.deposit.tx || null, tx_error: j.tx_error || ""}; }
        else if(j.status === "paid"){ await ppLoadMine(); flash("Saldo bertambah " + cp(j.idr) + "."); }
        s.loaded = true;
      }catch(e){ s.err = (e && e.message) || ""; }
      s.loading = false;
      if(dOn(c)){ dDraw(c); if(j && j.status === "paid") renderPage(); }
    }
    async function dCheck(c, manual, tx){
      var s = dst(c), d = s.cur; if(!d || s.chk) return null; s.chk = true;
      var j = null;
      try{
        var body = {coin: c, action: "status", id: d.id};
        if(tx || d.tx) body.tx = tx || d.tx;
        j = await api("/deposit", body);
        if(!s.cur || s.cur.id !== d.id) return j;
        if(j.status === "paid"){ dStop(c); s.cur = null; s.usd = 0; s.raw = ""; s.inf = {}; await ppLoadMine(); flash("Saldo bertambah " + cp(j.idr) + "."); if(PG.name === "deposit"){ DEP.list = null; renderPage(); } return j; }
        if(j.status === "expired" || j.status === "cancel"){ dStop(c); s.cur = null; s.inf = {}; flash(j.status === "expired" ? "Setoran kedaluwarsa. Buat setoran baru." : "Setoran dibatalkan."); if(dOn(c)){ dDraw(c); depLoad(); } return j; }
        var before = JSON.stringify(s.inf);
        s.inf = {seen: !!j.seen, confirming: !!j.confirming, tx: j.tx || null, tx_error: j.tx_error || ""};
        if(j.tx_error) s.cur.tx = null;
        if(manual) flash(j.rpc_error ? "Jaringan sedang sibuk. Coba lagi." : j.tx_error ? j.tx_error : j.seen || j.confirming ? "Transaksi terdeteksi, menunggu konfirmasi." : "Belum ada pembayaran masuk.");
        if(JSON.stringify(s.inf) !== before && dOn(c)) dDraw(c);
      }catch(e){ if(manual) flash((e && e.message) || "Gagal cek status."); }
      finally{ s.chk = false; }
      return j;
    }
    async function dCreate(c){
      if(!USER){ openLogin(); flash("Masuk dulu untuk isi saldo."); return; }
      var s = dst(c); if(s.busy) return;
      var u = Math.round(s.usd * 100) / 100;
      if(!(u >= D_MIN() && u <= D_MAX)){ s.err = "Nominal minimal $" + D_MIN().toFixed(2) + " sampai $" + D_MAX + "."; dDraw(c); return; }
      s.err = ""; s.busy = true; dDraw(c);
      try{
        var j = await api("/deposit", {coin: c, action: "create", usd: u});
        if(j.status === "paid"){ await ppLoadMine(); flash("Saldo bertambah " + cp(j.idr) + "."); s.cur = null; s.usd = 0; s.raw = ""; s.busy = false; if(PG.name === "deposit"){ DEP.list = null; renderPage(); } return; }
        s.cur = j; s.inf = {tx: j.tx || null};
        if(j.existing) flash("Kamu masih punya setoran " + c + " yang belum dibayar.");
      }catch(e){ s.err = (e && e.message) || "Gagal membuat setoran."; }
      s.busy = false;
      if(dOn(c)){ dDraw(c); depLoad(); }
    }
    async function dCancel(c){
      var s = dst(c), d = s.cur; if(!d) return;
      if(!window.confirm("Jika kamu sudah mengirim " + c + ", JANGAN batalkan (saldo tetap masuk otomatis). Lanjut batalkan setoran?")) return;
      try{
        var j = await api("/deposit", {coin: c, action: "cancel", id: d.id, tx: d.tx || undefined});
        if(j.status === "paid"){ await ppLoadMine(); flash("Pembayaran sudah terdeteksi. Saldo bertambah " + cp(j.idr) + "."); }
        else flash("Setoran dibatalkan.");
        dStop(c); s.cur = null; s.inf = {}; if(PG.name === "deposit"){ DEP.list = null; renderPage(); }
      }catch(e){ flash((e && e.message) || "Gagal membatalkan. Coba lagi."); }
    }

    window.cryDepRender = function(c){
      ["BNB", "ETH", "POL", "BTC"].forEach(function(x){ if(x !== c) dStop(x); });
      DS.coin = c;
      var s = dst(c);
      if(!s.loaded && USER) dLoad(c); else dDraw(c);
    };
    var pgb = $("pgBody");
    pgb.addEventListener("input", function(e){
      if(!e.target || e.target.id !== "cdIn") return;
      var s = dst(DS.coin);
      var raw = String(e.target.value).replace(",", ".").replace(/[^0-9.]/g, "");
      var dot = raw.indexOf("."); if(dot >= 0) raw = raw.slice(0, dot + 1) + raw.slice(dot + 1).replace(/\./g, "").slice(0, 2);
      if(raw !== e.target.value) e.target.value = raw;
      s.raw = raw; s.usd = parseFloat(raw) || 0; s.err = "";
      var cv = $("cdConv"), er = $("cdErr");
      if(er) er.textContent = "";
      if(cv) cv.textContent = s.usd >= D_MIN ? "Saldo bertambah " + cp(dIdr(s.usd)) + " (1 USD = " + rp(USD_RATE) + ")" : "1 USD = " + rp(USD_RATE);
    });
    pgb.addEventListener("click", function(e){
      var b = e.target.closest ? e.target.closest("[data-cd]") : null; if(!b) return;
      var a = b.getAttribute("data-cd"), c = DS.coin, s = dst(c);
      if(a === "quick"){ s.usd = +b.getAttribute("data-v"); s.raw = String(s.usd); s.err = ""; dDraw(c); }
      else if(a === "create") dCreate(c);
      else if(a === "check") dCheck(c, true);
      else if(a === "cancel") dCancel(c);
    });
    document.addEventListener("visibilitychange", function(){ if(!document.hidden && dOn(DS.coin) && dst(DS.coin).cur) dCheck(DS.coin, false); });
    var _cdUser = USER && USER.email;
    setInterval(function(){ var n = USER && USER.email; if(n !== _cdUser){ _cdUser = n; ["BNB", "ETH", "POL", "BTC"].forEach(function(c){ dStop(c); DS.st[c] = null; }); if(PG.name === "deposit" && $("cryDep")) window.cryDepRender(DS.coin); } }, 2000);

    /* ---- koin aktif dari server ---- */
    fetch("/api/crypto/config", {headers: {accept: "application/json"}}).then(function(r){ return r.ok ? r.json() : {coins: {}}; }).then(function(j){
      window.CRY_ON = (j && j.coins) || {};
      try{ syncBtns(); }catch(_){}
      if(PG.name === "deposit" && Object.keys(window.CRY_ON).length) renderPage();
    }).catch(function(){});
    syncBtns();
  }catch(e){ try{ console.warn("crypto.js nonaktif:", e && e.message); }catch(_){} }
})();
