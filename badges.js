/* Label "Terlaris" dan "Baru" di kartu produk. Berdiri sendiri: baca data publik, tidak mengubah app.js. */
(function () {
  var URL_ = "https://oktbpyuyveqegukfeydy.supabase.co/rest/v1/store_products?select=name,sold,created_at&active=is.true";
  var KEY = "sb_publishable_9PvufRfJGebUKxgDhmzhTg_BvMFnifd"; /* kunci publik, aman di browser */
  var HARI_BARU = 14, JUMLAH_TERLARIS = 3;
  var list = [];

  function siapkan(rows) {
    var top = rows.filter(function (r) { return r.sold > 0; })
      .sort(function (a, b) { return b.sold - a.sold; }).slice(0, JUMLAH_TERLARIS);
    /* nama terpanjang dicek dulu, supaya "Produk 1" tidak menimpa "Produk 10" */
    list = rows.map(function (r) {
      var baru = Date.now() - Date.parse(r.created_at) < HARI_BARU * 864e5;
      return { name: String(r.name || "").toLowerCase(), label: top.indexOf(r) > -1 ? "TERLARIS" : baru ? "BARU" : "" };
    }).filter(function (r) { return r.name; })
      .sort(function (a, b) { return b.name.length - a.name.length; });
  }

  function pasang() {
    document.querySelectorAll("#rail .tile, #grid .tile").forEach(function (tile) {
      if (tile.querySelector(".lbl")) return;
      var card = tile.closest(".pc, .card");
      if (!card) return;
      var teks = card.textContent.toLowerCase();
      var p = list.find(function (r) { return teks.indexOf(r.name) > -1; });
      if (!p || !p.label) return;
      var b = document.createElement("span");
      b.className = "lbl" + (p.label === "TERLARIS" ? " hot" : "");
      b.textContent = p.label;
      tile.appendChild(b);
    });
  }

  var css = document.createElement("style");
  css.textContent = ".tile .lbl{position:absolute;right:6px;top:6px;z-index:2;background:#8b3df5;color:#fff;font-weight:800;font-size:10px;letter-spacing:.06em;line-height:1.6;padding:1px 8px;border-radius:999px;box-shadow:0 2px 10px rgba(0,0,0,.4);pointer-events:none}.tile .lbl.hot{background:#f5a524;color:#1a1200}";
  document.head.appendChild(css);

  fetch(URL_, { headers: { apikey: KEY } })
    .then(function (r) { return r.ok ? r.json() : []; })
    .then(function (rows) {
      siapkan(rows);
      pasang();
      ["rail", "grid"].forEach(function (id) {
        var el = document.getElementById(id);
        if (el) new MutationObserver(pasang).observe(el, { childList: true, subtree: true });
      });
    })
    .catch(function () { /* tanpa label kalau gagal; toko tetap jalan */ });
})();
