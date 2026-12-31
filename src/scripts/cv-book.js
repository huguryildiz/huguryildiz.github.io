// The CV as a book: draws the pages of the published PDF and turns them like paper.
const RATIO = 612 / 792;          // letter paper, replaced by the size of the first page
const TURN = 720;                 // length of one page turn in milliseconds
const PAPER = '#fffefb';          // paper color behind the print
const book = document.querySelector('.cvbook');

if (book) {
  const $ = name => book.querySelector(`[data-${name}]`);
  const stage = $('stage'), sheets = $('sheets'), status = $('status');
  const prev = $('prev'), next = $('next'), zoom = $('zoom'), full = $('full');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let pdf, lib, count = 0, ratio = RATIO, first = 1, large = false, width = 0, timer, moving = [];
  const pages = [];               // one record per page: element, canvas width drawn, running draw

  // Two pages side by side need room; a narrow screen and the large view show one
  const single = () => large || book.clientWidth < 860;
  // Page numbers in view when n is open; the cover stands alone, as in a printed book
  const view = n => single() ? [n] : n === 1 ? [1] : [n - n % 2, n - n % 2 + 1].filter(p => p <= count);

  // Width of one page in CSS pixels
  function measure() {
    const room = stage.clientWidth, whole = document.fullscreenElement === book;
    // On the full screen a page is never taller than the window
    const fit = whole ? stage.clientHeight * ratio : 760;
    if (book.clientWidth < 860) return large ? room * 2 : Math.floor(whole ? Math.min(room, fit) : room);
    if (large) return Math.min(room, 1000);
    return Math.floor(Math.min(room / 2, fit));
  }

  // Draws one page at the current size: print, then links and selectable text on top
  async function draw(n) {
    const p = pages[n]; if (!p) return;
    const scale = Math.min(devicePixelRatio || 1, 3) * (book.clientWidth < 860 && !large ? 1.5 : 1);
    const pixels = Math.min(Math.round(width * scale), 2600);
    if (p.drawn === pixels || p.wanted === pixels) return;
    p.wanted = pixels; p.task?.cancel();
    try {
      const page = await pdf.getPage(n), viewport = page.getViewport({ scale: pixels / page.getViewport({ scale: 1 }).width });
      if (p.wanted !== pixels) return;
      const canvas = document.createElement('canvas');
      canvas.width = pixels; canvas.height = Math.round(viewport.height); canvas.setAttribute('aria-hidden', 'true');
      p.task = page.render({ canvas, viewport, background: PAPER });
      await p.task.promise;
      p.el.querySelector('canvas')?.remove(); p.el.prepend(canvas); p.drawn = pixels; p.el.classList.add('ready');
      if (!p.text) { p.text = true; await overlay(p.el, page); }
    } catch (error) {
      // A draw stopped by a newer size is expected
      if (error?.name !== 'RenderingCancelledException') throw error;
    } finally { if (p.wanted === pixels) p.wanted = 0; }
  }

  // Text that can be selected and read aloud, and the links of the PDF
  async function overlay(el, page) {
    const viewport = page.getViewport({ scale: 1 }), layer = document.createElement('div');
    layer.className = 'cvbook-text'; el.append(layer);
    await new lib.TextLayer({ textContentSource: page.streamTextContent(), container: layer, viewport }).render();
    for (const note of await page.getAnnotations()) {
      if (!note.url) continue;
      const [x1, y1, x2, y2] = note.rect, [left, bottom, right, top] = page.view, a = document.createElement('a');
      a.href = note.url; a.className = 'cvbook-link';
      if (!note.url.startsWith('mailto:')) { a.target = '_blank'; a.rel = 'noopener'; }
      a.setAttribute('aria-label', note.url.replace(/^(mailto:|https?:\/\/(www\.)?)/, ''));
      // PDF heights count from the bottom of the page
      a.style.cssText = `left:${(x1 - left) / (right - left) * 100}%;top:${(top - y2) / (top - bottom) * 100}%;`
        + `width:${(x2 - x1) / (right - left) * 100}%;height:${(y2 - y1) / (top - bottom) * 100}%`;
      el.append(a);
    }
  }

  // Without a readable page the download button is the way to the CV
  function fail(error) {
    console.error(error); book.classList.add('failed');
    status.textContent = 'The pages could not be shown here. Use the Download CV (PDF) button.';
  }

  // Shows the open pages, updates the controls and draws the neighbors in advance
  function show() {
    const open = view(first), last = open[open.length - 1];
    for (let n = 1; n <= count; n++) {
      const el = pages[n].el; el.hidden = !open.includes(n);
      el.classList.toggle('left', !single() && n % 2 === 0);
    }
    // The cover, and a last page without a partner, move to the middle
    const alone = single() || open.length > 1 ? 0 : open[0] % 2 ? -.5 : .5;
    sheets.style.transform = alone ? `translateX(${alone * width}px)` : '';
    sheets.classList.toggle('open', open.length > 1);
    prev.disabled = open[0] === 1; next.disabled = last === count;
    const text = open.length > 1 ? `Pages ${open[0]}–${last} of ${count}` : `Page ${last} of ${count}`;
    if (status.textContent !== text) status.textContent = text;
    return Promise.all(open.map(draw)).then(() => { [open[0] - 2, open[0] - 1, last + 1, last + 2].forEach(n => pages[n] && draw(n).catch(console.error)); }).catch(fail);
  }

  // Applies the current size to the paper
  function resize() {
    const now = measure(); if (!now || !count) return;
    settle(); width = now;
    book.classList.toggle('one', single()); book.classList.toggle('large', large);
    sheets.style.width = `${single() ? width : width * 2}px`; sheets.style.height = `${width / ratio}px`;
    sheets.style.setProperty('--total-scale-factor', width / pages.points);
    first = view(first)[0]; show();
  }

  // Ends a turn that is still running
  function settle() {
    moving.forEach(a => a.finish()); moving = [];
    pages.forEach(p => p.el.classList.remove('turning'));
  }

  // Turns to the next (1) or the previous (-1) opening
  function turn(way) {
    settle();
    const from = view(first), to = way > 0 ? from[from.length - 1] + 1 : from[0] - 1;
    if (!count || to < 1 || to > count) return;
    first = view(to)[0]; const open = view(first);
    show();
    if (large) stage.scrollTo({ left: 0, top: 0 });
    if (calm.matches) return;
    // One sheet of paper: the page that leaves and the page on its back turn together around the spine
    const leaves = single()
      ? [[way > 0 ? from[0] : to, way > 0 ? 0 : -180, way > 0 ? -180 : 0]]
      : way > 0 ? [[from[from.length - 1], 0, -180], [open[0], 180, 0]] : [[from[0], 0, 180], [open[open.length - 1], -180, 0]];
    // The page that stays under the turning sheet remains in view until it is covered
    const under = single() ? (way < 0 ? [from[0]] : []) : from.filter(n => n !== leaves[0][0]);
    const shown = new Set([...open, ...under, ...leaves.map(l => l[0])]);
    shown.forEach(n => { pages[n].el.hidden = false; });
    const angle = d => `perspective(2600px) rotateY(${d}deg)`;
    moving = leaves.map(([n, a, b]) => {
      const el = pages[n].el; el.classList.add('turning');
      return el.animate([{ transform: angle(a), filter: 'brightness(1)' }, { filter: 'brightness(.86)', offset: .5 }, { transform: angle(b), filter: 'brightness(1)' }],
        { duration: TURN, easing: 'cubic-bezier(.45,.05,.3,1)' });
    });
    const run = moving;
    run[0].onfinish = () => {
      if (run !== moving) return;
      moving = []; pages.forEach(p => p.el.classList.remove('turning'));
      const now = view(first); pages.forEach((p, n) => { p.el.hidden = !now.includes(n); });
    };
  }

  // Large view: one page at reading size
  function enlarge() {
    const at = view(first)[0]; large = !large; first = at;
    zoom.setAttribute('aria-pressed', String(large)); resize();
    if (large && document.fullscreenElement !== book) stage.scrollLeft = 0;
  }

  prev.addEventListener('click', () => turn(-1));
  next.addEventListener('click', () => turn(1));
  zoom.addEventListener('click', enlarge);
  // Phones that cannot show one element on the full screen do not get the button
  if (document.fullscreenEnabled) {
    full.hidden = false;
    full.addEventListener('click', () => document.fullscreenElement ? document.exitFullscreen() : book.requestFullscreen());
    document.addEventListener('fullscreenchange', () => {
      const on = document.fullscreenElement === book;
      full.setAttribute('aria-pressed', String(on)); full.querySelector('span').textContent = on ? 'Exit full screen' : 'Full screen'; resize();
    });
  }
  // Arrow keys turn pages while the reader is in the book
  book.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const way = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key];
    if (way) { e.preventDefault(); turn(way); }
  });
  // A sideways swipe turns the page, unless the reader has zoomed in
  let start;
  stage.addEventListener('touchstart', e => { start = e.touches.length === 1 ? e.touches[0] : null; }, { passive: true });
  stage.addEventListener('touchend', e => {
    if (!start || (large && book.clientWidth < 860) || (window.visualViewport?.scale || 1) > 1.05) return;
    const dx = e.changedTouches[0].clientX - start.clientX, dy = e.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > 45 && Math.abs(dx) > 2 * Math.abs(dy)) turn(dx < 0 ? 1 : -1);
    start = null;
  }, { passive: true });

  // Loads the renderer and the PDF, then opens the book
  async function open() {
    try {
      const [library, worker] = await Promise.all([import('pdfjs-dist/legacy/build/pdf.min.mjs'), import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')]);
      lib = library; lib.GlobalWorkerOptions.workerSrc = worker.default;
      pdf = await lib.getDocument({ url: book.dataset.pdf }).promise;
      const size = (await pdf.getPage(1)).getViewport({ scale: 1 });
      ratio = size.width / size.height; pages.points = size.width;
      for (let n = 1; n <= pdf.numPages; n++) {
        const el = document.createElement('div'); el.className = 'cvbook-page'; el.hidden = true;
        el.setAttribute('role', 'group'); el.setAttribute('aria-label', `Page ${n}`); sheets.append(el); pages[n] = { el };
      }
      count = pdf.numPages; book.classList.add('loaded'); resize();
      new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(() => { if (measure() !== width) resize(); }, 120); }).observe(stage);
    } catch (error) { fail(error); }
  }
  // The renderer loads only when the book comes near the screen
  book.hidden = false;
  new IntersectionObserver((seen, watch) => { if (seen.some(s => s.isIntersecting)) { watch.disconnect(); open(); } }, { rootMargin: '300px' }).observe(book);
}
