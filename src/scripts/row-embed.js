/* The rows of the publication list come down like tilted cards, lie flat and lock into their place.
   The first rows do it once, each when it comes into view; the rows of a new filter do it faster.
   A press, a key or the focus puts every row in its place at once. */
(function(){
  var still = window.matchMedia("(prefers-reduced-motion: reduce)");
  var FIRST = 6, timers = [], io = null;
  function rows(){
    return Array.prototype.slice.call(document.querySelectorAll("#pubGroups li.pub")).filter(function(r){
      return r.getClientRects().length > 0;
    });
  }
  function finish(){
    timers.forEach(clearTimeout); timers = [];
    if (io){ io.disconnect(); io = null; }
    document.querySelectorAll("#pubGroups .pub").forEach(function(r){
      r.classList.remove("embed-wait", "embed-drop", "embed-seam", "embed-fast");
    });
  }
  function drop(r){ r.classList.remove("embed-wait"); r.classList.add("embed-drop"); }
  /* The seam lights up when the row has landed */
  document.addEventListener("animationend", function(e){
    if (e.animationName === "embed-drop"){ e.target.classList.remove("embed-drop"); e.target.classList.add("embed-seam"); }
    if (e.animationName === "embed-seam") e.target.classList.remove("embed-seam", "embed-fast");
  });
  ["pointerdown", "keydown", "focusin"].forEach(function(t){
    document.getElementById("pubGroups").addEventListener(t, finish);
  });

  /* Reduced motion switched on, the page printed, or a link inside the page followed: the finished list */
  still.addEventListener("change", finish);
  ["beforeprint", "hashchange"].forEach(function(t){ window.addEventListener(t, finish); });

  /* After a filter: the rows on screen */
  window.embedRows = function(){
    finish();
    if (still.matches) return;
    rows().filter(function(r){
      var b = r.getBoundingClientRect();
      return b.bottom > 0 && b.top < window.innerHeight;
    }).forEach(function(r, k){
      r.classList.add("embed-wait", "embed-fast");
      timers.push(setTimeout(function(){ drop(r); }, 60 + k * 110));
    });
  };

  /* On arrival; a link to one row, or a page reopened further down, shows the list at once */
  var list = document.getElementById("pubGroups");
  if (still.matches || !window.IntersectionObserver || location.hash || list.getBoundingClientRect().top < 0) return;
  var next = 0;
  io = new IntersectionObserver(function(entries){
    entries.forEach(function(e){
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      /* Rows that come into view together still land one after another */
      var now = performance.now();
      next = Math.max(now + 250, next + 260);
      timers.push(setTimeout(function(){ drop(e.target); }, next - now));
    });
  }, {threshold:.35});
  rows().slice(0, FIRST).forEach(function(r){ r.classList.add("embed-wait"); io.observe(r); });
})();
