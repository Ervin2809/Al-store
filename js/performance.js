/* ALSTORE progressive enhancement module.
 * Dipisah dari app.js; tidak mengubah alur produk, akun, atau pembayaran.
 */
/* Progressive image loading for product lists; payment QR and hero images are untouched. */
(function(){
  var roots = "#grid, #rail, #testiRail, .gx, .gal";
  function optimize(root){
    if(!root || !root.querySelectorAll) return;
    var nodes = [];
    if(root.matches && root.matches("img")) nodes.push(root);
    nodes = nodes.concat(Array.prototype.slice.call(root.querySelectorAll("img")));
    nodes.forEach(function(img){
      if(img.loading !== "eager" && !img.closest("#splash, .banner, .qrbox, .rsbox")){
        img.loading = "lazy";
        img.decoding = "async";
      }
    });
  }
  function start(){
    document.querySelectorAll(roots).forEach(optimize);
    var observer = new MutationObserver(function(records){
      records.forEach(function(record){
        record.addedNodes.forEach(function(node){
          if(node.nodeType === 1) optimize(node);
        });
      });
    });
    document.querySelectorAll(roots).forEach(function(root){
      observer.observe(root,{childList:true,subtree:true});
    });
  }
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded",start,{once:true});
  else start();
})();

/* Cache gambar lokal saja. Semua transaksi dan data akun tetap network-only. */
if ("serviceWorker" in navigator && location.protocol === "https:") {
  window.addEventListener("load", function(){
    navigator.serviceWorker.register("/sw.js?v=2", {scope:"/"})
      .catch(function(error){ console.warn("ALSTORE offline cache unavailable:", error); });
  }, {once:true});
}
