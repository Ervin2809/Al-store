/* Homepage UI rendering: banner, category chips and product search results.
   Product data, filtering state, navigation and product actions remain in app.js. */
window.ALSTORE_HOME_UI = {
  renderBanner({DB, $, esc, safeHref, cssUrl, waLink, goSlide}) {
    const bs = DB.banners;
    document.querySelector(".banner").hidden = !bs.length;
    $("slides").innerHTML = bs.map(b => {
      if(b.pic) return `<div class="slide pic"><img src="${esc(b.pic)}" alt="${esc(b.title)}" draggable="false"></div>`;
      const href = safeHref(b.href);
      const bg = b.img ? ` style="background-image:linear-gradient(90deg,rgba(5,2,12,.82),rgba(5,2,12,.3)),${cssUrl(b.img)};background-size:cover;background-position:center"` : "";
      return `<div class="slide ${esc(b.cls)}"${bg}><h2>${esc(b.title)}</h2>${b.text ? `<p>${esc(b.text)}</p>` : ""}${(b.logos || []).length ? `<div class="lg">${b.logos.map(u => `<span><img src="${esc(u)}" alt="" loading="lazy"></span>`).join("")}</div>` : ""}${b.cta ? `<a href="${href === "WA" ? waLink() : esc(href)}" ${/^#/.test(href) ? "" : 'target="_blank" rel="noopener"'}>${esc(b.cta)}</a>` : ""}</div>`;
    }).join("");
    $("dots").innerHTML = bs.length > 1 ? bs.map((_,i) => `<button aria-label="Slide ${i+1}" data-i="${i}"></button>`).join("") : "";
    goSlide(0);
  },
  renderPills({S, cats, $, esc}) {
    if(S.cat !== "ALL" && !cats().includes(S.cat)) S.cat = "ALL";
    $("pills").innerHTML = ["ALL", ...cats()].map(c =>
      `<button class="pill" data-c="${esc(c)}" aria-pressed="${S.cat===c}">${esc(c)}</button>`).join("");
  },
  renderGrid({DB, S, DRIP, $, gridRank, gridCard}) {
    const q = S.q.trim().toLowerCase();
    const list = DB.products.filter(p => (S.cat==="ALL" || p.cat===S.cat) && p.name.toLowerCase().includes(q)).sort((a,b) => gridRank(a)-gridRank(b));
    const grid = $("grid");
    if (!list.length) {
      grid.innerHTML = DRIP.pending ? `<p class="empty">Memuat produk…</p>` : DRIP.failed ? `<div class="empty" style="text-align:center"><p>Produk belum berhasil dimuat dari server.</p><button type="button" class="cta" data-drip-retry style="margin:10px auto 0">Coba muat ulang produk</button></div>` : `<p class="empty">${!q && S.cat !== "ALL" ? "Belum ada produk di kategori ini." : "Produk tidak ditemukan."}</p>`;
      return;
    }

    // Simpan elemen <img> lama sebelum kartu diperbarui. Memindahkan node gambar
    // mempertahankan gambar yang sudah selesai dimuat, jadi refresh tidak membuatnya blank.
    const oldCards = new Map();
    grid.querySelectorAll(".pc").forEach(card => {
      const trigger = card.querySelector(".go[data-id]");
      const image = card.querySelector(".tile img");
      if (trigger && image) oldCards.set(trigger.dataset.id, image);
    });

    const template = document.createElement("template");
    template.innerHTML = list.map(p => gridCard(p)).join("");
    template.content.querySelectorAll(".pc").forEach(card => {
      const trigger = card.querySelector(".go[data-id]");
      const freshImage = card.querySelector(".tile img");
      const oldImage = trigger && oldCards.get(trigger.dataset.id);
      if (!freshImage) return;

      // Produk katalog harus mulai dimuat serentak; jangan biarkan observer
      // mengubahnya menjadi lazy-load setelah kartu dipasang.
      freshImage.loading = "eager";
      freshImage.fetchPriority = "high";
      freshImage.decoding = "async";

      // Pertahankan node lama hanya jika URL-nya benar-benar sama. Sebelumnya
      // gambar lama selalu dipindahkan walau URL produk sudah berubah, sehingga
      // kartu bisa menampilkan foto salah / terlihat seperti foto tidak stabil.
      if (oldImage && oldImage.getAttribute("src") === freshImage.getAttribute("src")) {
        oldImage.loading = "eager";
        oldImage.fetchPriority = "high";
        oldImage.decoding = "async";
        freshImage.replaceWith(oldImage);
      }
    });
    grid.replaceChildren(template.content);
  }
};
