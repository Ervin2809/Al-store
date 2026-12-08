/* Product presentation templates. Pricing and product data stay in app.js. */
window.ALSTORE_PRODUCT_PRESENTATION = {
  tile(p, h) {
    const inner = p.img
      ? `<img src="${h.esc(p.img)}" alt="${h.esc(p.name)}" loading="eager" fetchpriority="auto" decoding="async">`
      : `<div class="box" style="color:#fff;background:linear-gradient(160deg,hsl(${p.hue} 70% 18%),#05020c);border:2px solid hsl(${p.hue} 90% 58%);box-shadow:0 0 18px hsl(${p.hue} 90% 50% / .45)">${h.esc(p.short)}</div>`;
    const off = h.dripOff(p);
    return `<div class="tile${off ? " off" : ""}">${inner}${off ? `<span class="mnt">${off === "maintenance" ? "MAINTENANCE" : "STOK HABIS"}</span>` : ""}</div>`;
  },
  card(p, rank, h) {
    return `<article class="card">${rank ? `<span class="rank">#${rank}</span>` : ""}${h.tile(p)}
      <div class="name">${h.esc(p.name)}</div>
      <div><small>Mulai dari</small><div class="price">${h.productPriceText(h.minPrice(p),p)}</div></div>
      ${p.sold ? `<div class="sold">${p.sold.toLocaleString("id-ID")} terjual</div>` : ""}
      <button class="go" data-id="${h.esc(p.id)}">${h.dripOff(p) ? "Detail" : "Beli"}</button></article>`;
  },
  gridCard(p, h) {
    const star = '<svg viewBox="0 0 24 24" width="14" height="14" fill="#facc15" aria-hidden="true"><path d="M12 2l3 6.9 7.5.7-5.7 5 1.7 7.4L12 18.1 5.5 22l1.7-7.4-5.7-5 7.5-.7z"/></svg>';
    const pill = p.rating > 0 ? `<span class="pill2">${star}${p.rating.toFixed(1)}${p.reviews ? " (" + p.reviews.toLocaleString("id-ID") + ") ulasan" : ""}</span>` : (p.sold ? `<span class="pill2">${p.sold.toLocaleString("id-ID")} terjual</span>` : "");
    return `<article class="pc"><div class="go" data-id="${h.esc(p.id)}">${h.tile(p)}</div>
      <div class="pb"><div class="pcat">${h.esc(p.cat)}<span class="vf">${h.IC.check}</span></div>
        <div class="pn go" data-id="${h.esc(p.id)}">${h.esc(p.name)}</div>
        ${pill}
        <div class="pp"><span class="pf">Mulai dari</span>${h.cp(h.minPrice(p))}</div>
        <button type="button" class="go pbtn" data-id="${h.esc(p.id)}">${h.IC.bag}${h.dripOff(p) ? "Detail" : "Beli"}</button></div></article>`;
  }
};
