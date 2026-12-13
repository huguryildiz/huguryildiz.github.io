(function(){
  var grid = document.getElementById('rmapGrid');
  if (!grid) return;
  var svg = grid.querySelector('.rmap-wires');
  var core = document.getElementById('rmapCore');
  var nodes = Array.prototype.slice.call(grid.querySelectorAll('details.rmap-node'));
  var NS = 'http://www.w3.org/2000/svg';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion:reduce)').matches;
  var revealed = reduce, wiresDrawn = reduce, hlId = null;

  function anchor(el){
    var g = grid.getBoundingClientRect(), r = el.getBoundingClientRect();
    return {left:r.left-g.left, right:r.right-g.left, top:r.top-g.top,
            bottom:r.bottom-g.top, cx:r.left-g.left+r.width/2, cy:r.top-g.top+r.height/2};
  }
  function path(d, frontier, key){
    var p = document.createElementNS(NS,'path');
    p.setAttribute('d', d);
    if (frontier) p.setAttribute('class','frontier');
    if (key) p.setAttribute('data-k', key);
    svg.appendChild(p);
    return p;
  }
  function draw(){
    if (grid.hidden || getComputedStyle(svg).display === 'none') return;
    var g = grid.getBoundingClientRect();
    svg.setAttribute('viewBox','0 0 '+g.width+' '+g.height);
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var c = anchor(core);
    var est = nodes.filter(function(n){return n.classList.contains('established');});
    est.forEach(function(n,i){
      var s = anchor(n.querySelector('summary'));
      var y0 = c.top + (c.bottom - c.top) * (0.3 + 0.2*i);
      var mx = (c.right + s.left)/2;
      path('M'+c.right+' '+y0+' C'+mx+' '+y0+' '+mx+' '+s.cy+' '+s.left+' '+s.cy, false, n.id);
    });
    var ml = grid.querySelector('#map-ml'), q = grid.querySelector('#map-quantum');
    if (ml){
      var m = anchor(ml.querySelector('summary'));
      var my = (c.bottom + m.top)/2;
      path('M'+c.cx+' '+c.bottom+' C'+c.cx+' '+my+' '+m.cx+' '+my+' '+m.cx+' '+m.top, true, 'map-ml');
      if (q){
        var qa = anchor(q.querySelector('summary')), ma = anchor(ml);
        path('M'+ma.right+' '+m.cy+' L'+qa.left+' '+m.cy, true, 'map-ml map-quantum');
      }
      var mo = grid.querySelector('#map-molecular');
      if (mo){
        var oa = anchor(mo.querySelector('summary')), mb = anchor(ml), ox = (mb.right + oa.left)/2;
        path('M'+mb.right+' '+m.cy+' C'+ox+' '+m.cy+' '+ox+' '+oa.cy+' '+oa.left+' '+oa.cy, true, 'map-ml map-molecular');
      }
    }
    if (!wiresDrawn) armWires();
    applyHl();
  }

  /* Wires start fully retracted and draw themselves once the map scrolls into view. */
  function armWires(){
    Array.prototype.forEach.call(svg.querySelectorAll('path'), function(p){
      var L = p.getTotalLength() || 1;
      p.style.strokeDasharray = L + ' ' + L;
      p.style.strokeDashoffset = L;
    });
    if (revealed) runWires();
  }
  var wireRun = 0;
  function runWires(){
    var ps = Array.prototype.slice.call(svg.querySelectorAll('path'));
    if (!ps.length) return;   /* wires are display:none on narrow screens; arm them if they come back */
    var run = ++wireRun;
    ps.forEach(function(p,i){
      p.style.transition = 'stroke-dashoffset .7s cubic-bezier(.3,0,.2,1) ' + (i*90) + 'ms';
      p.getBoundingClientRect();
      p.style.strokeDashoffset = '0';
    });
    setTimeout(function(){
      if (run !== wireRun) return;
      wiresDrawn = true;
      Array.prototype.forEach.call(svg.querySelectorAll('path'), function(p){
        p.style.transition = ''; p.style.strokeDasharray = ''; p.style.strokeDashoffset = '';
      });
      grid.classList.add('rm-lit');
    }, 760 + ps.length*90);
  }

  function applyHl(){
    Array.prototype.forEach.call(svg.querySelectorAll('path'), function(p){
      var keys = (p.getAttribute('data-k') || '').split(' ');
      p.classList.toggle('hl', !!hlId && keys.indexOf(hlId) > -1);
    });
  }
  function setHl(id){
    hlId = id;
    if (id) grid.setAttribute('data-hl',''); else grid.removeAttribute('data-hl');
    nodes.forEach(function(n){ n.classList.toggle('is-hl', n.id === id); });
    applyHl();
  }
  nodes.forEach(function(n){
    var s = n.querySelector('summary');
    s.addEventListener('mouseenter', function(){ setHl(n.id); });
    s.addEventListener('mouseleave', function(){ setHl(null); });
    s.addEventListener('focus', function(){ setHl(n.id); });
    s.addEventListener('blur', function(){ setHl(null); });
  });

  /* Publication counts tick up with the cards, once. */
  function countUp(el){
    var t = el.firstChild, target = parseInt(t.nodeValue, 10);
    if (!target || target < 2) return;
    var t0 = null;
    function step(now){
      if (t0 === null) t0 = now;
      var k = Math.min(1, (now - t0) / 900), e = 1 - Math.pow(1 - k, 3);
      t.nodeValue = String(Math.round(target * e));
      if (k < 1) requestAnimationFrame(step);
    }
    t.nodeValue = '0';
    requestAnimationFrame(step);
  }

  var cards = [core].concat(nodes);
  if (!reduce) cards.forEach(function(el){ el.classList.add('rm-pre'); });
  function reveal(){
    if (revealed) return;
    revealed = true;
    cards.forEach(function(el,i){
      el.style.setProperty('--d', (i*70) + 'ms');
      el.classList.remove('rm-pre');
      el.classList.add('rm-in');
    });
    Array.prototype.forEach.call(grid.querySelectorAll('.rmap-node > summary .rmap-count'), function(el,i){
      setTimeout(function(){ countUp(el); }, 260 + i*70);
    });
    setTimeout(runWires, 220);
  }

  var booting = true;
  let openingTargets = false;
  Array.prototype.forEach.call(grid.querySelectorAll('details'), function(n){
    n.addEventListener('toggle', function(){
      draw();
      if (booting || openingTargets) return;
      if (n.open) history.replaceState(null,'','#'+n.id);
      else if (location.hash === '#'+n.id)
        history.replaceState(null,'', location.pathname + location.search);
    });
  });
  setTimeout(function(){ booting = false; }, 250);
  if ('ResizeObserver' in window) new ResizeObserver(draw).observe(grid);
  window.addEventListener('resize', draw);

  const map = document.getElementById('research-map');
  const find = selector => map.querySelector(selector);
  const wrap = find('.rgraph-wrap');
  const tools = find('.rg-tools');
  const filter = find('.rg-tools select');
  const stage = find('.rgraph-stage');
  const graph = find('.rgraph');
  const topics = [...graph.querySelectorAll('.rg-node')];
  const edges = [...graph.querySelectorAll('.rg-edge')];
  const picker = find('#rg-topic');
  const related = find('.rg-related');
  const action = find('.rg-action');
  const clear = find('.rg-kicker button');
  const heading = find('.rg-info h2');
  const [plus, minus] = map.querySelectorAll('.rg-zoom button');
  const full = find('.rg-full');
  let selected, scale = 1;

  function showView(view){
    grid.hidden = view !== 'tree';
    wrap.hidden = tools.hidden = !grid.hidden;
    find('figcaption').hidden = grid.hidden;
    map.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === view));
    if (grid.hidden){
      if (document.getElementById(location.hash.slice(1))?.closest('#rmapGrid'))
        history.replaceState(null, '', location.pathname + location.search);
      center();
    }
    else { draw(); reveal(); }
  }
  map.querySelectorAll('[data-view]').forEach(b => b.onclick = () => showView(b.dataset.view));

  function center(){
    const point = selected?.transform.baseVal.getItem(0).matrix;
    stage.scrollLeft = (point ? point.e / 900 : .5) * graph.clientWidth - stage.clientWidth / 2;
    stage.scrollTop = (point ? point.f / 560 : .5) * graph.clientHeight - stage.clientHeight / 2;
  }
  function zoom(value){
    scale = value;
    graph.style.width = scale * 100 + '%';
    graph.style.minWidth = scale * 760 + 'px';
    minus.disabled = scale <= 1;
    plus.disabled = scale >= 2;
    center();
  }
  plus.onclick = () => zoom(scale + .25);
  minus.onclick = () => zoom(scale - .25);
  full.hidden = !document.fullscreenEnabled;
  full.onclick = async () => {
    try {
      if (document.fullscreenElement === map) await document.exitFullscreen();
      else await map.requestFullscreen();
    } catch { full.hidden = true; }
  };
  document.addEventListener('fullscreenchange', () => {
    full.setAttribute('aria-label', document.fullscreenElement === map ? 'Exit fullscreen' : 'Enter fullscreen');
    center();
  });

  function neighbors(id){
    const links = new Set();
    for (const edge of edges){
      if (edge.classList.contains('excluded')) continue;
      const {from,to} = edge.dataset;
      if (from === id) links.add(to);
      if (to === id) links.add(from);
    }
    return links;
  }
  function highlight(node){
    const id = node?.dataset.id;
    const links = neighbors(id);
    for (const edge of edges){
      edge.classList.toggle('hl', [edge.dataset.from,edge.dataset.to].includes(id));
    }
    for (const n of topics) n.classList.toggle('muted', !!node && n !== node && !links.has(n.dataset.id));
    graph.toggleAttribute('data-focus', !!node);
  }
  function select(node){
    selected = node;
    const {id,name,meta,open} = node?.dataset || {};
    topics.forEach(n => n.setAttribute('aria-pressed', n === node));
    highlight(node);
    picker.value = id || '';
    clear.hidden = !node;
    heading.textContent = node ? name : 'Explore the map';
    find('.rg-meta span').textContent = meta || 'Select a topic to explore its connections.';
    find('.rg-meta svg').style.display = meta?.includes('publication') ? '' : 'none';
    const art = ['underwater','voids','msink','kconn'].includes(id) ? 'waves' :
      ['quantum','molecular','ml','param'].includes(id) ? 'orbits' : 'network';
    map.querySelectorAll('[data-art]').forEach(g => g.style.display = g.dataset.art === art ? '' : 'none');
    const links = neighbors(id);
    find('.rg-info label').textContent = node ? 'Related topics' : 'Research topics';
    related.replaceChildren();
    for (const n of topics){
      if (node ? !links.has(n.dataset.id) : n.classList.contains('excluded')) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = n.dataset.name;
      button.onclick = () => { select(n); center(); heading.focus(); };
      related.append(button);
    }
    related.scrollTop = 0;
    action.textContent = !open ? 'View overview' : node.classList.contains('exploratory') ?
      'View research direction' : node.classList.contains('topic') ? 'View publication groups' : 'View publications';
  }
  for (const n of topics){
    n.onmouseenter = n.onfocus = () => highlight(n);
    n.onmouseleave = n.onblur = () => highlight(selected);
    n.onclick = () => {
      select(n);
      if (window.matchMedia('(max-width: 960px)').matches) heading.focus();
    };
    n.onkeydown = e => {
      if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); n.onclick(); heading.focus(); }
    };
  }
  clear.onclick = () => { select(null); heading.focus(); };
  picker.onchange = () => { select(topics.find(n => n.dataset.id === picker.value)); center(); };
  function applyFilter(){
    for (const edge of edges){
      const group = edge.classList.contains('dashed') ? 'frontier' : 'published';
      edge.classList.toggle('excluded', filter.value !== 'all' && filter.value !== group);
    }
    for (const n of topics){
      const excluded = !neighbors(n.dataset.id).size;
      n.classList.toggle('excluded', excluded);
      picker.querySelector('option[value="' + n.dataset.id + '"]').disabled = excluded;
    }
    select(selected && !selected.classList.contains('excluded') ? selected : null);
    center();
  }
  filter.onchange = applyFilter;
  function reset(){
    filter.value = 'all';
    selected = find('[data-id="underwater"]');
    applyFilter();
    zoom(1);
  }
  find('.rg-reset').onclick = reset;

  function openTargets(ids){
    const targets = ids.map(id => document.getElementById(id)).filter(Boolean);
    openingTargets = true;
    grid.querySelectorAll('details[open]').forEach(d => d.open = false);
    for (const d of targets){
      d.open = true;
      d.parentElement.closest('details')?.setAttribute('open','');
      d.querySelectorAll('details').forEach(sub => sub.open = true);
    }
    showView('tree');
    const hash = targets.length ? '#' + targets[0].id : '';
    history.replaceState(null, '', location.pathname + location.search + hash);
    requestAnimationFrame(() => { openingTargets = false; });
    const first = targets[0]?.querySelector('summary') || find('[data-view="tree"]');
    first.focus({preventScroll:true});
    first.scrollIntoView({block:'center'});
  }
  action.onclick = () => openTargets(selected?.dataset.open?.split(' ') || []);
  reset();
  if ('ResizeObserver' in window) new ResizeObserver(center).observe(stage);
  const target = document.getElementById(location.hash.slice(1));
  if (target?.matches('#research-map details')) openTargets([target.id]);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
  draw();
})();
