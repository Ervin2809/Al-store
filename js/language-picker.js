/* ALSTORE language and currency picker.
 * Uses a narrow bridge exposed by the legacy app.js; translation and pricing logic stay there.
 */
function bindPicker() {
  const api = window.ALSTORE_LOCALE_PICKER;
  if (!api) return;
  const locales = api.getLocales();
  const oldLang = document.getElementById("langBtn");
  const oldCur = document.getElementById("curBtn");
  if (!oldLang || !oldCur) return;

  const lang = oldLang.cloneNode(true);
  const cur = oldCur.cloneNode(true);
  oldLang.replaceWith(lang);
  oldCur.replaceWith(cur);

  function showPicker() {
    const current = api.getLang();
    const rows = Object.entries(locales).map(([code, item]) =>
      '<button type="button" data-pick-lang="' + code + '" ' + (current === code ? 'aria-current="true"' : '') +
      ' style="display:flex;align-items:center;gap:12px;width:100%;padding:14px 16px;border:0;border-bottom:1px solid var(--line);background:' + (current === code ? 'var(--surface-2)' : 'transparent') + ';color:var(--text);text-align:left;font:inherit;cursor:pointer">' +
      '<span style="font-size:24px">' + item.flag + '</span><span style="flex:1;font-weight:700">' + item.name + '</span>' +
      '<b style="font-size:13px">' + item.currency + '</b>' + (current === code ? '<span aria-label="Dipilih">✓</span>' : '') + '</button>'
    ).join("");

    try {
      api.openModal('<div class="hd"><h5>🌐 Bahasa &amp; Mata Uang</h5><button class="x" type="button" data-close aria-label="Tutup">×</button></div><div>' + rows + '</div>');
      const modal = document.getElementById("modal");
      if (!modal) return;
      modal.querySelectorAll("[data-pick-lang]").forEach((button) => {
        button.addEventListener("click", () => api.setLang(button.getAttribute("data-pick-lang")));
      });
    } catch (error) {
      console.error("Gagal membuka pemilih bahasa:", error);
      const modal = document.getElementById("modal");
      const overlay = document.getElementById("ov");
      if (modal && overlay) {
        modal.innerHTML = '<div style="padding:16px"><h3>Bahasa &amp; Mata Uang</h3>' + rows + '</div>';
        overlay.hidden = false;
        modal.hidden = false;
        modal.querySelectorAll("[data-pick-lang]").forEach((button) => {
          button.addEventListener("click", () => api.setLang(button.getAttribute("data-pick-lang")));
        });
      }
    }
  }

  const current = locales[api.getLang()] || locales.id;
  lang.textContent = current.flag;
  cur.textContent = current.currency;
  lang.title = "Pilih bahasa dan mata uang";
  cur.title = "Pilih mata uang";
  lang.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    showPicker();
  });
  cur.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    showPicker();
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bindPicker, { once: true });
} else {
  bindPicker();
}
