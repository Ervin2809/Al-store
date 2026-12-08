/* ALSTORE performance entry module.
 * Image optimization is isolated from product/payment business logic.
 */
import { observeImages } from "./dom-utils.js?v=2";

function startImageOptimization() {
  observeImages("#grid, #rail, #testiRail, .gx, .gal");
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", startImageOptimization, { once: true });
} else {
  startImageOptimization();
}

/* Register the existing service worker; do not cache account or payment data. */
if ("serviceWorker" in navigator && location.protocol === "https:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js?v=2", { scope: "/" })
      .catch((error) => console.warn("ALSTORE offline cache unavailable:", error));
  }, { once: true });
}
