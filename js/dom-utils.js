/* ALSTORE shared DOM utilities — safe, dependency-free browser helpers. */
export function optimizeImages(root, excludedSelector = "#splash, .banner, .qrbox, .rsbox") {
  if (!root || !root.querySelectorAll) return;
  const images = [];
  if (root.matches && root.matches("img")) images.push(root);
  images.push(...root.querySelectorAll("img"));
  images.forEach((img) => {
    if (img.loading !== "eager" && !img.closest(excludedSelector)) {
      img.loading = "lazy";
      img.decoding = "async";
    }
  });
}

/* Hanya beberapa gambar teratas yang diprioritaskan. Sebelumnya semua gambar produk
   eager + fetchpriority=high sehingga puluhan file berebut bandwidth di HP dan
   foto yang paling atas justru datang terlambat. */
const PRIORITY_COUNT = 6;
export function prioritizeTopImages(container, count = PRIORITY_COUNT) {
  if (!container || !container.querySelectorAll) return;
  container.querySelectorAll("img").forEach((img, i) => {
    if (i < count) {
      img.loading = "eager";
      img.fetchPriority = "high";
    } else {
      img.loading = "lazy";
      img.fetchPriority = "low";
    }
  });
}

export function observeImages(selectors) {
  const prioritize = () => document.querySelectorAll("#grid, #rail").forEach((el) => prioritizeTopImages(el));
  const scan = (root) => {
    if (!root || root.nodeType !== 1) return;
    if (root.matches && root.matches(selectors)) optimizeImages(root);
    root.querySelectorAll && root.querySelectorAll(selectors).forEach((el) => optimizeImages(el));
    prioritize();
  };

  /* Bungkus callback: forEach mengirim (elemen, indeks, daftar), dan indeks akan
     salah terbaca sebagai excludedSelector kalau optimizeImages dipanggil langsung. */
  document.querySelectorAll(selectors).forEach((el) => optimizeImages(el));
  prioritize();
  if (!("MutationObserver" in window) || !document.body) return null;

  /* Observe body, not only roots present at startup: storefront sections can be
     mounted later by the legacy renderer after API data arrives. */
  const observer = new MutationObserver((records) => {
    records.forEach((record) => {
      record.addedNodes.forEach(scan);
    });
  });
  observer.observe(document.body, { childList: true, subtree: true });
  return observer;
}