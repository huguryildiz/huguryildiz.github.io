/* The first section after the dive builds itself once: empty frames fly in from the sides,
   then the letters of the heading arrive out of depth, and the small texts land in the frames.
   The biography never moves. A press or the keyboard focus inside the section ends it at once. */
(function(){
  var about = document.querySelector("#home-record .about"), still = matchMedia("(prefers-reduced-motion: reduce)");
  if (!about || !window.IntersectionObserver || still.matches) return;
  /* A page that opens further down shows the finished section */
  if (location.hash || about.getBoundingClientRect().top < 0) return;
  var main = about.closest("main") || document.body, head = about.querySelector("h2"), title = head.textContent;
  var all = function(s){ return Array.prototype.slice.call(about.querySelectorAll(s)); };
  /* A fixed pseudo-random number, so each visit looks the same */
  var rnd = function(i, k){ var x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
  var put = function(el, vars){ for (var k in vars) el.style.setProperty(k, vars[k]); };

  var frames = all(".about-profiles>.profilelinks>li, .kpi-row>div, .home-contact>a");
  var lines = all(".about-profiles>h2, .more-profiles, .kpi-src, .supporting");
  frames.forEach(function(el, i){
    el.classList.add("asm-frame");
    /* Left column from the left, right column from the right, each with a small turn */
    var left = !!el.closest(".about-main");
    put(el, {"--x": (left ? -1 : 1) * (220 + 90 * Math.abs(rnd(i, 1))) + "px", "--y": rnd(i, 2) * 130 + "px",
      "--r": rnd(i, 3) * 9 + "deg", "--d": .05 + i * .085 + "s", "--t": 1.55 + i * .07 + "s"});
  });
  lines.forEach(function(el, i){ el.classList.add("asm-line"); put(el, {"--t": 1.4 + i * .12 + "s"}); });
  /* The statement waits until the letters above it have landed */
  put(about.querySelector(".supporting"), {"--t": "2.2s", "--tilt": "-18deg"});

  /* Letters stay in the normal flow; words keep together at a line end */
  var n = 0;
  head.setAttribute("aria-label", title);
  head.replaceChildren.apply(head, title.split(" ").reduce(function(out, word, w){
    var box = document.createElement("span");
    box.className = "asm-word"; box.setAttribute("aria-hidden", "true");
    word.split("").forEach(function(c){
      var s = document.createElement("span");
      s.textContent = c;
      put(s, {"--x": rnd(n, 4) * 260 + "px", "--y": rnd(n, 5) * 200 + "px", "--z": -480 + rnd(n, 6) * 280 + "px",
        "--rx": rnd(n, 7) * 180 + "deg", "--ry": rnd(n, 8) * 180 + "deg", "--rz": rnd(n, 9) * 150 + "deg", "--d": .95 + n * .03 + "s"});
      box.appendChild(s); n++;
    });
    if (w) out.push(document.createTextNode(" "));
    out.push(box);
    return out;
  }, []));
  main.classList.add("asm-clip");
  about.classList.add("asm");

  var timer = 0, count = 0, io, done = false, counted = false;
  /* The three numbers start to count when they land */
  function numbers(){ clearTimeout(count); if (counted) return; counted = true; about.setAttribute("data-counted", ""); document.dispatchEvent(new Event("asm:numbers")); }
  function finish(){
    if (done) return;
    done = true;
    clearTimeout(timer); io.disconnect();
    head.textContent = title; head.removeAttribute("aria-label");
    about.classList.remove("asm", "asm-play"); main.classList.remove("asm-clip");
    frames.concat(lines).forEach(function(el){ el.classList.remove("asm-frame", "asm-line"); el.removeAttribute("style"); });
    numbers();
  }
  /* The heading counts as reached at two thirds of the window, or anywhere above */
  io = new IntersectionObserver(function(es){
    var e = es[es.length - 1];
    if (!e.isIntersecting) return;
    if (e.boundingClientRect.bottom < 0){ finish(); return; }
    io.disconnect();
    about.classList.add("asm-play");
    count = setTimeout(numbers, 1850);
    timer = setTimeout(finish, 3100);
  }, {rootMargin:"99999px 0px -33% 0px"});
  io.observe(head);
  ["pointerdown", "focusin"].forEach(function(t){ about.addEventListener(t, finish); });
  /* Reduced motion switched on, or the page printed: the finished section */
  still.addEventListener("change", finish);
  window.addEventListener("beforeprint", finish);
})();
