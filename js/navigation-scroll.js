/* ALSTORE navigation scroll persistence.
 * Kept separate from checkout/order routing; this module only stores and restores
 * viewport positions keyed by the current URL.
 */
const STORAGE_KEY = "alstore_scr";
const readPositions = () => {
  try {
    const value = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
    return value && typeof value === "object" ? value : {};
  } catch (_) {
    return {};
  }
};
const positions = readPositions();
const pageKey = () => location.pathname + location.search;
const bridge = window.ALSTORE_SCROLL;

try {
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
} catch (_) {}

window.addEventListener("scroll", () => {
  if (bridge?.isLoading?.()) return;
  positions[pageKey()] = window.scrollY;
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(positions));
  } catch (_) {}
}, { passive: true });

if (bridge) {
  bridge.savedPosition = (key = pageKey()) => Number(positions[key]) || 0;
  bridge.restore = () => {
    const top = bridge.isRouting?.() ? (Number(positions[pageKey()]) || 0) : 0;
    window.scrollTo({ top, left: 0, behavior: "instant" });
  };
}

/* Restore scroll after reload or browser back-forward navigation. */
try {
  const nav = performance.getEntriesByType("navigation")[0];
  if ((nav?.type === "back_forward" || nav?.type === "reload") &&
      !document.getElementById("homeView")?.hidden) {
    const top = Number(positions[pageKey()]) || 0;
    if (top > 0) {
      const restore = () => window.scrollTo({ top, left: 0, behavior: "instant" });
      restore();
      setTimeout(restore, 150);
      setTimeout(restore, 500);
      window.addEventListener("load", restore, { once: true });
    }
  }
} catch (_) {}
