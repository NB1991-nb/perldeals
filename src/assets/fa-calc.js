/* financeAds-Rechner: Höhe automatisch anpassen (iframe-resizer von financeAds). CSP-konform ohne Inline-Handler. */
(function () {
  var tries = 0;
  function go() {
    var fr = document.querySelectorAll("iframe.fa-calc");
    if (!fr.length) return;
    if (typeof window.iFrameResize === "function") { fr.forEach(function (f) { try { window.iFrameResize({ checkOrigin: false }, f); } catch (e) {} }); return; }
    if (++tries < 40) setTimeout(go, 250);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go();
})();
