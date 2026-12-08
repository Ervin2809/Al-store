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

export function observeImages(selectors) {
  const roots = document.querySelectorAll(selectors);
  roots.forEach(optimizeImages);
  if (!("MutationObserver" in window)) return null;
  const observer = new MutationObserver((records) => {
    records.forEach((record) => {
      record.addedNodes.forEach((node) => {
        if (node.nodeType === 1) optimizeImages(node);
      });
    });
  });
  roots.forEach((root) => observer.observe(root, { childList: true, subtree: true }));
  return observer;
}
