/* ALSTORE theme controller.
 * Theme preference is bootstrapped in the document head to prevent a flash;
 * this module handles the interactive controls after the page is parsed.
 */
const THEME_KEY = "alstore_theme";

function getTheme() {
  try {
    const theme = localStorage.getItem(THEME_KEY);
    return theme === "light" || theme === "dark" ? theme : null;
  } catch (_) {
    return null;
  }
}

function setTheme(theme, keep = true) {
  if (theme !== "light" && theme !== "dark") return;
  document.documentElement.setAttribute("data-theme", theme);
  if (keep) {
    try { localStorage.setItem(THEME_KEY, theme); } catch (_) {}
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = theme === "light" ? "#f6f2ff" : "#07040f";
  const themeButton = document.getElementById("mTheme");
  if (themeButton && themeButton.querySelector("span")) {
    themeButton.querySelector("span").textContent = theme === "light" ? "Ganti ke tema gelap" : "Ganti ke tema terang";
  }
}

function askTheme() {
  const dialog = document.createElement("div");
  dialog.className = "thm";
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-modal", "true");
  dialog.setAttribute("aria-label", "Pilih tema");
  dialog.innerHTML = '<div class="box"><h3>Pilih tampilan</h3><p>Pilih warna yang nyaman untuk matamu. Bisa diganti kapan saja lewat menu.</p><div class="opts"><button type="button" data-t="light"><i></i>Terang</button><button type="button" data-t="dark"><i></i>Gelap</button></div></div>';
  dialog.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-t]");
    if (!button) return;
    setTheme(button.dataset.t);
    dialog.remove();
  });
  document.body.appendChild(dialog);
  dialog.querySelector("button").focus();
}

const savedTheme = getTheme();
setTheme(savedTheme || "dark", false);

const themeButton = document.getElementById("mTheme");
if (themeButton) {
  themeButton.addEventListener("click", (event) => {
    event.preventDefault();
    const current = document.documentElement.getAttribute("data-theme");
    setTheme(current === "light" ? "dark" : "light");
  });
}
