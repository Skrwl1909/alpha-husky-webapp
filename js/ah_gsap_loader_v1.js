/* Shared lazy GSAP 3.15.1 loader. No DOM or network work until called. */
(function (w, d) {
  "use strict";
  if (typeof w.AHLoadGSAP === "function") return;
  var pin = "3.15.1", id = "ah-gsap-3-15-1", pending = null;
  function compatible() {
    return w.gsap && w.gsap.version === pin &&
      typeof w.gsap.context === "function" && typeof w.gsap.timeline === "function" ? w.gsap : null;
  }
  w.AHLoadGSAP = function () {
    var current = compatible();
    if (current) return Promise.resolve(current);
    // Never overwrite an incompatible runtime another consumer already loaded.
    if (w.gsap) return Promise.resolve(null);
    if (pending) return pending;
    var s = d.createElement("script");
    s.id = id;
    s.async = true;
    s.src = "/vendor/gsap/3.15.1/gsap.min.js";
    // This singleton owns its tag; no duplicate requests; retry only after failure.
    pending = new Promise(function (resolve) {
      var done = false;
      function settle(value) {
        if (done) return;
        done = true;
        clearTimeout(timeout);
        s.removeEventListener("load", loaded);
        s.removeEventListener("error", failed);
        if (!value) { s.remove(); pending = null; }
        resolve(value);
      }
      function loaded() { settle(compatible()); }
      function failed() { settle(null); }
      s.addEventListener("load", loaded);
      s.addEventListener("error", failed);
      var timeout = setTimeout(failed, 12000);
      d.head.appendChild(s);
    });
    return pending;
  };
})(window, document);
