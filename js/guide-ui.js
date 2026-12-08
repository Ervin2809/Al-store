/* Guide page presentation only. Purchase eligibility, guide data, and progress storage remain in app.js. */
window.ALSTORE_GUIDE_UI = {
  renderList(items, h) {
    return items.map(p => {
      const a = h.guideData(p, "android"), i = h.guideData(p, "ios");
      return `<button type="button" class="lrow" data-act="gopen" data-id="${h.esc(p.id)}"><span class="oic">${h.IC.bag}</span><div><b>${h.esc(p.name)}</b><small>${a.files.length + i.files.length} file · ${a.steps.length} langkah panduan</small></div>${h.IC.xchev}</button>`;
    }).join("") || `<p class="empty" style="text-align:center">Tidak ada produk yang cocok.</p>`;
  },
  renderDetail({p, plat, g, done, key, nDone, last, helpers:h}) {
    const wa = h.wa;
    return `<button type="button" class="lnk" data-act="gback" style="padding-left:0">← Semua unduhan</button>
      <div class="pgcard row2"><div><h2 class="pgh" style="margin:0">${h.esc(p.name)}</h2><p class="mut" style="margin:4px 0 0">${last ? "Dibeli " + h.esc(h.fmtDay(last.ts)) : ""}</p></div><span class="wic">${h.IC.xdl}</span></div>
      <div class="platseg"><button type="button" data-act="plat" data-v="android" aria-pressed="${plat === "android"}">Android</button><button type="button" data-act="plat" data-v="ios" aria-pressed="${plat === "ios"}">iOS</button></div>
      <div class="shd"><em>1</em>Unduh</div>
      <div class="pgcard" style="padding:4px 12px">${g.files.map(f => `<div class="dlrow"><span class="oic">${/tool/i.test(f[1]) ? h.IC.xwrench : h.IC.xcube}</span><div><b>${h.esc(f[0])}</b><small>${h.esc(f[1])}</small></div><button type="button" class="dlbtn" data-act="dlf" data-u="${h.esc(f[2] || "")}">${h.IC.xdl}Unduh</button></div>`).join("")}</div>
      <div class="shd"><em>2</em>Panduan pasang<span>${nDone}/${g.steps.length} selesai</span></div>
      ${g.steps.map((st, i) => `<div class="pgcard stepc"><div style="display:flex;align-items:center;gap:12px"><button type="button" class="gnum ${done[key(i)] ? "ok" : ""}" data-act="gdone" data-k="${h.esc(key(i))}" aria-label="Tandai selesai">${done[key(i)] ? "✓" : i + 1}</button><b style="font-size:15px">${h.esc(st.t)}</b></div>
        ${st.video ? `<button type="button" class="vidbox" data-act="video" data-u="${h.esc(st.video)}">${h.IC.xplay}<span>Tonton video ${h.IC.xext}</span></button>` : `<button type="button" class="vidbox" disabled>${h.IC.xplay}<span>Video belum tersedia</span></button>`}
        <div style="text-align:right;margin-top:10px"><a class="lnk" style="display:inline-flex;text-decoration:none" href="${wa()}">${h.IC.xflag}&nbsp;Laporkan masalah</a></div></div>`).join("")}
      <div class="pgcard row2"><span style="font-weight:600">Macet di satu langkah?</span><a class="sm" style="text-decoration:none;display:inline-flex;gap:6px;align-items:center;padding:10px 12px" href="${wa()}">${h.IC.xhead}Hubungi dukungan</a></div>`;
  }
};
