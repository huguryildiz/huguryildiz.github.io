/* The reading table of the home page. On wide screens the first pages lie in one pile
   under the lamp, beside the list, and the paper being read comes to the top. */
(() => {
  const pile = document.getElementById('pile');
  if (!pile) return;
  const items = [...pile.querySelectorAll('.homepub')];
  const papers = items.map((item) => item.querySelector('.papers'));
  const wide = matchMedia('(min-width:900px)');
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  const stage = document.createElement('div');
  stage.className = 'pile-stage';
  stage.setAttribute('aria-hidden', 'true');
  /* Resting places from the top sheet down: x and y in percent of the sheet, z in px, turn in degrees */
  const rest = [[0, 0, 70, -2], [14, -6, 34, 6.5], [-11, 2, 0, -8.5]];
  const pose = ([x, y, z, r]) => `translate3d(${x}%,${y}%,${z}px) rotate(${r}deg)`;
  let order = items.map((_, i) => i);
  let timer;

  /* Lay every sheet in its place and mark the top one */
  function place() {
    order.forEach((i, depth) => {
      papers[i].style.setProperty('--pose', pose(rest[depth]));
      papers[i].classList.toggle('is-top', depth === 0);
      items[i].classList.toggle('is-top', depth === 0);
    });
  }

  /* Lift the chosen sheet towards the reader, turn it into the light and lay it on top */
  function bring(i) {
    if (!wide.matches || order[0] === i) return;
    const from = getComputedStyle(papers[i]).transform;
    order = [i, ...order.filter((n) => n !== i)];
    place();
    if (still.matches) return;
    papers[i].getAnimations().forEach((a) => a.cancel());
    papers[i].animate([
      { transform: from, easing: 'cubic-bezier(.45,.05,.4,1)' },
      { transform: 'translate3d(13%,-1%,130px) rotateY(-16deg) rotateX(5deg) rotate(4deg)', offset: 0.46, easing: 'cubic-bezier(.3,0,.12,1)' },
      { transform: pose(rest[0]) },
    ], { duration: 1050 });
  }

  /* Wide screens share one pile; narrow screens give each paper back to its row */
  function layout() {
    pile.classList.toggle('on', wide.matches);
    if (wide.matches) {
      pile.prepend(stage);
      stage.append(...papers);
      place();
    } else {
      papers.forEach((paper, i) => items[i].prepend(paper));
      stage.remove();
    }
  }

  items.forEach((item, i) => {
    /* The short wait keeps the pile quiet while the page scrolls under the pointer */
    item.addEventListener('pointerenter', (e) => {
      clearTimeout(timer);
      if (e.pointerType === 'mouse') timer = setTimeout(bring, 110, i);
    });
    item.addEventListener('pointerleave', () => clearTimeout(timer));
    item.addEventListener('focusin', () => bring(i));
    /* A lower sheet comes to the top; the top sheet opens the paper */
    papers[i].addEventListener('click', () => {
      if (wide.matches && order[0] !== i) bring(i);
      else item.querySelector('.pdf').click();
    });
  });

  /* The table leans a few degrees towards the pointer, and the light on the paper follows it */
  pile.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || still.matches || !wide.matches) return;
    const box = pile.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width - 0.5;
    const y = 0.5 - (e.clientY - box.top) / box.height;
    stage.style.transform = `rotateX(${(y * 5).toFixed(2)}deg) rotateY(${(x * 8).toFixed(2)}deg)`;
    stage.style.setProperty('--lx', `${(34 + x * 40).toFixed(1)}%`);
    stage.style.setProperty('--ly', `${(18 - y * 30).toFixed(1)}%`);
  });
  pile.addEventListener('pointerleave', () => { stage.removeAttribute('style'); });
  wide.addEventListener('change', layout);
  layout();
})();
