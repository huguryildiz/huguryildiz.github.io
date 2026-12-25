import { layout, position } from './wsn-position.js';

const deployments = JSON.parse(document.querySelector('.wsn').dataset.deployments);
let worker, drag;
const edits = new Map();
const scale = 2.2;
const field = document.getElementById('wsn-field');
const el = key => document.getElementById('wsn-' + key);
const value = key => Number(el(key).value);
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const format = seconds => seconds.toLocaleString('en-US', { maximumFractionDigits: 1 }) + ' s';
/* Playback clock always shows one decimal so its width never jumps */
const clockFormat = seconds => seconds.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' s';
const inputs = ['count', 'energy', 'rate', 'seed', 'limit'];
const map = field.parentElement;
/* view: the 3D scene while it is on; shown: the network on screen; orbit: a drag that turns the view */
let view, shown, orbit;
let lifetime, elapsed, batteries, particles, frame, last, phase;

let received, settings;
function resetSettings() {
  edits.clear();
  settings = {energy: Array(17).fill(10), rate: Array(17).fill(1)};
  settings.rate[0] = 0;
  el('target').value = '0';
}
function showPosition(i, point) {
  el('position').textContent = i
    ? `Sensor ${i} · x ${point[0].toFixed(1)} m  ·  y ${point[1].toFixed(1)} m`
    : view ? 'Drag a sensor, or drag the seabed to turn.' : 'Drag a sensor or use the arrow keys.';
}

function selectSensor(i) {
  showPosition(i, deployment()[i]);
  el('target').value = String(i);
  for (const node of el('network').querySelectorAll('[data-sensor]')) {
    node.setAttribute('aria-pressed', String(Number(node.dataset.sensor) === i));
  }
  view?.select(i);
  for (const key of ['energy', 'rate']) {
    const control = el(key);
    const label = control.parentElement.querySelector('b');
    const values = settings[key].slice(1, value('count') + 1);
    const mixed = !i && new Set(values).size > 1;
    control.value = i ? settings[key][i] : values[0];
    label.textContent = mixed ? 'Mixed' : control.value + label.dataset.unit;
    control.setAttribute('aria-valuetext', mixed ? 'Mixed. Adjust to set all sensors.' : label.textContent);
  }
}

// Keep labels clear of other sensors and prefer positions away from links.
function placeLabels(coords, edges) {
  const placed = [];
  return coords.map(([x,y], i) => {
    if (!i) return;
    const options = [[0,27],[0,-27],[41,0],[-41,0],[26,25],[-26,25],[26,-25],[-26,-25]];
    const score = ([dx,dy]) => {
      const u=x+dx, v=y+dy;
      let cost = Math.abs(u)>225 || v>248 || v< -238 ? 10000 : 0;
      for (const [a,b] of coords) if (Math.abs(a-u)<38 && Math.abs(b-v)<26) cost+=500;
      for (const [a,b] of placed) if (Math.abs(a-u)<47 && Math.abs(b-v)<23) cost+=1000;
      for (const [a,b] of edges) {
        const [ax,ay]=coords[a], [bx,by]=coords[b];
        const t=Math.max(0,Math.min(1,((u-ax)*(bx-ax)+(v-ay)*(by-ay))/((bx-ax)**2+(by-ay)**2)));
        if (Math.abs(ax+t*(bx-ax)-u)<23 && Math.abs(ay+t*(by-ay)-v)<12) cost++;
      }
      return cost;
    };
    const best = options.sort((a,b)=>score(a)-score(b))[0];
    placed.push([x+best[0], y+best[1]]);
    return best;
  });
}

function draw(network) {
  const {points, edges, drain, received: throughput} = network;
  shown = network;
  received = throughput;
  const coords = points.map(([x, y]) => [scale * x, -scale * y]);
  const labels = placeLabels(coords, edges);
  const links = edges.map(([i, j, flow]) => {
    const [x, y] = coords[i];
    const dx = coords[j][0] - x, dy = coords[j][1] - y;
    const end = Math.hypot(dx, dy) - (j ? 15 : 21);
    const angle = Math.atan2(dy, dx) * 180 / Math.PI;
    return `<g transform="translate(${x} ${y}) rotate(${angle})">
      <path d="M12 0H${end}" stroke="currentColor" stroke-width="${1 + 2 * Math.sqrt(flow / received)}" opacity=".72"/>
      <path d="M${end} 0l-7 -4v8Z" fill="currentColor"/>
      <circle data-end="${end}" r="3.6" fill="#ffce80" stroke="#08283f"/>
    </g>`;
  });
  const nodes = coords.map(([x, y], i) => i ?
    `<g data-sensor="${i}" role="button" tabindex="0" aria-label="Edit sensor ${i}" transform="translate(${x} ${y})">
      <rect class="wsn-hit" x="-14" y="-14" width="28" height="28" fill="transparent"/>
      <circle r="15" fill="#09283e" stroke="#bcf4f1" stroke-width="2"/>
      <text text-anchor="middle" y="5.5" font-size="16" font-weight="700" fill="white">${i}</text>
      <g transform="translate(${labels[i].join(' ')})">
        <rect x="-23" y="-10" width="46" height="22" rx="5" fill="#04192b"/>
        <text text-anchor="middle" y="4" font-size="15" font-weight="600" fill="white"></text>
        <rect data-charge="${i}" x="-20" y="7" height="3" rx="1.5"/>
      </g>
    </g>` :
    '<path d="M0 -20L20 0 0 20 -20 0Z" fill="#ffcb83"/><text text-anchor="middle" y="5" font-size="15" font-weight="700" fill="#09283e">0</text>');
  const focus = document.activeElement?.dataset?.sensor;
  el('network').innerHTML = links.join('') + nodes.join('');
  if (focus) sensor(focus)?.focus({preventScroll:true});
  el('table').innerHTML = points.slice(1).map((_, k) => {
    const routes = edges.filter(([i]) => i === k + 1)
      .map(([, j, flow]) => `${j || 'Base'} → ${Number(flow.toPrecision(4))}`);
    return `<tr><th scope="row">${k + 1}</th><td></td><td>${settings.energy[k+1]}</td><td>${settings.rate[k+1]}</td><td>${routes.join(' · ')}</td></tr>`;
  }).join('');
  const peak = Math.max(...drain);
  batteries = Array.from(el('network').querySelectorAll('[data-charge]'), (bar, k) =>
    ({bar, cell: el('table').rows[k].cells[1], relative: peak ? drain[k + 1] / peak : 0}));
  particles = Array.from(el('network').querySelectorAll('[data-end]'));
  lifetime = peak ? 1e6 / peak : 0;
  el('life').textContent = lifetime ? format(lifetime) : '—';
  view?.update(network);
  /* Reserve room for the longest clock reading of this run */
  el('clock').style.setProperty('--clock-ch', clockFormat(lifetime || 0).length);
}

function render() {
  const fraction = lifetime ? elapsed / lifetime : 0;
  el('time').value = Math.round(fraction * 1000);
  el('time').setAttribute('aria-valuetext', format(elapsed));
  el('clock').textContent = clockFormat(elapsed);
  el('total').textContent = (elapsed * received / 1000).toFixed(2) + ' kB';
  const charge = batteries.map(({relative}) => Math.max(0, 1 - relative * fraction));
  batteries.forEach(({bar, cell}, k) => {
    const left = charge[k];
    bar.previousElementSibling.textContent = left <= 1e-6 ? '0%' : left < .01 ? '<1%' : Math.round(100 * left) + '%';
    bar.setAttribute('width', 40 * left);
    bar.setAttribute('fill', left < .2 ? '#ffab79' : '#62e2ca');
    cell.textContent = left > 1e-6 && left < .001 ? '<0.1%' : (100 * left).toFixed(1) + '%';
  });
  particles.forEach((dot, i) => {
    dot.style.display = frame && !motion.matches ? '' : 'none';
    dot.setAttribute('cx', 13 + (dot.dataset.end - 13) * ((phase + i * .37) % 1));
  });
  view?.play(charge, phase, Boolean(frame));
}

function updateState() {
  const done = elapsed >= lifetime;
  el('state').textContent = frame ? 'Running' : done ? 'Complete' : elapsed ? 'Paused' : 'Ready';
  el('run').textContent = frame ? 'Pause' : done ? 'Replay' : elapsed ? 'Resume' : 'Run';
  const empty = batteries.flatMap(({relative}, i) => relative >= 1 - 1e-6 ? [i + 1] : []);
  el('note').textContent = done
    ? `First depleted at ${format(lifetime)} — ${empty.length === 1 ? 'sensor' : 'sensors'} ${empty.join(', ')}.`
    : 'Drag the timeline to inspect battery levels. Changing a network parameter resets the timeline.';
  render();
}

function pause() {
  cancelAnimationFrame(frame);
  frame = 0;
}

function tick(now) {
  const dt = Math.max(0, now - last) / 1000;
  last = now;
  elapsed = Math.min(lifetime, elapsed + dt * value('speed'));
  phase += dt;
  if (elapsed >= lifetime) {
    pause();
    updateState();
  } else {
    frame = requestAnimationFrame(tick);
    render();
  }
}

function configure() {
  drag = null;
  field.classList.remove('moving');
  pause();
  elapsed = phase = 0;
  const n = value('count');
  el('count').parentElement.querySelector('b').textContent = n;
  if (el('target').options.length !== n+1) {
    const selected = value('target');
    el('target').options.length = 1;
    for (let i=1; i<=n; i++) el('target').add(new Option('Sensor ' + i, i));
    el('target').value = selected <= n ? selected : 0;
  }
  discardWorker();
  const points = deployment();
  draw({points,edges:[],drain:points.map(() => 0),received:0});
  selectSensor(value('target'));
  render();
  el('time').disabled = el('run').disabled = true;
  el('run').textContent = 'Run';
  el('state').textContent = 'Setup';
  el('mode').textContent = 'Not solved';
  for (const key of ['objective','gap','duration','first']) el(key).textContent = '—';
  el('note').textContent = 'Select Optimize to calculate routes for these settings.';
}

function deployment() {
  const seed = value('seed');
  return layout(deployments.find(d => d.seed === seed).points, edits.get(seed) ?? [], value('count'));
}

function discardWorker() {
  worker?.terminate();
  worker = null;
  el('optimize').disabled = false;
}

function failed(message) {
  discardWorker();
  el('mode').textContent = 'No solution';
  el('state').textContent = 'Setup';
  el('note').textContent = message + ' Adjust the settings or retry Optimize.';
}

function optimize() {
  configure();
  el('optimize').disabled = true;
  el('mode').textContent = 'Solving…';
  el('state').textContent = 'Solving…';
  el('note').textContent = 'Changing a parameter cancels this calculation.';
  try {
    const current = new Worker(new URL('./wsn-worker.js', import.meta.url), {type:'module'});
    worker = current;
    current.onerror = () => {
      if (current === worker) failed('The solver could not start.');
    };
    current.onmessage = ({data}) => {
      if (current !== worker) return;
      if (data.error) return failed(data.error);
      discardWorker();
      draw(data);
      selectSensor(value('target'));
      el('mode').textContent = data.optimal ? 'Optimal' : 'Feasible · time limit';
      el('objective').textContent = (1/lifetime).toExponential(4);
      el('gap').textContent = !Number.isFinite(data.gap) ? '—' : data.gap > 0 && data.gap < .0001 ? '<0.01%' : (data.gap*100).toFixed(2)+'%';
      el('duration').textContent = (data.ms/1000).toFixed(3)+' s';
      el('first').textContent = batteries.flatMap(({relative},i) => relative >= 1-1e-6 ? [i+1] : []).join(', ');
      el('time').disabled = el('run').disabled = false;
      updateState();
    };
    current.postMessage({points:deployment(), limit:value('limit'), ...settings});
  } catch {
    failed('Web Workers are unavailable.');
  }
}
el('optimize').onclick = optimize;

el('target').onchange = () => selectSensor(value('target'));
function pick(event) {
  const node = event.target.closest('[data-sensor]');
  if (!node) return;
  event.preventDefault();
  selectSensor(Number(node.dataset.sensor));
}
el('network').onclick = pick;
function sensor(i) {
  return field.querySelector(`[data-sensor="${i}"]`);
}

function moveSensor(i, point) {
  const seed = value('seed');
  // Retain the current positions, including any displaced new sensors.
  const points = edits.get(seed) ?? [];
  deployment().forEach((p,k) => { points[k] = p; });
  points[i] = point;
  edits.set(seed, points);
  optimize();
}

function pointerPosition(event) {
  if (view) return view.locate(event);
  const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(field.getScreenCTM().inverse());
  return [p.x / scale, -p.y / scale];
}

field.onpointerdown = event => {
  const node = event.target.closest('[data-sensor]');
  if (drag || orbit || !event.isPrimary || event.button !== 0) return;
  if (!node) {
    if (!view) return;
    field.setPointerCapture(event.pointerId);
    orbit = {id:event.pointerId, x:event.clientX, y:event.clientY};
    field.classList.add('turning');
    return;
  }
  const i = Number(node.dataset.sensor);
  const points = deployment();
  selectSensor(i);
  view?.hold();
  field.setPointerCapture(event.pointerId);
  drag = {id:event.pointerId, i, points, start:pointerPosition(event), x:event.clientX, y:event.clientY};
};

field.onpointermove = event => {
  if (event.pointerId === orbit?.id) {
    view?.orbit(event.clientX - orbit.x, event.clientY - orbit.y);
    orbit.x = event.clientX;
    orbit.y = event.clientY;
    return;
  }
  if (event.pointerId !== drag?.id) return;
  const current = drag;
  const {i, points, start} = current;
  if (!current.moving) {
    if (Math.hypot(event.clientX-current.x, event.clientY-current.y) < 4) return;
    // Capture belongs to the stable SVG, so replacing its children is safe.
    configure();
    drag = current;
    current.moving = true;
    el('optimize').disabled = true;
    el('state').textContent = 'Moving';
    field.classList.add('moving');
    el('note').textContent = 'Release to optimize the new layout. Escape cancels the move.';
  }
  const at = pointerPosition(event);
  if (!at || !start) return;
  const [x,y] = at;
  const next = position(points, i, points[i][0]+x-start[0], points[i][1]+y-start[1]);
  if (!next) {
    el('position').textContent = 'Too close · Move away from other nodes';
    return;
  }
  current.point = next;
  if (view) view.move(i, next);
  else sensor(i).setAttribute('transform', `translate(${scale*next[0]} ${-scale*next[1]})`);
  showPosition(i, next);
};

function finishMove(event) {
  if (orbit && event?.pointerId === orbit.id) {
    orbit = null;
    field.classList.remove('turning');
    return;
  }
  if (!drag || (event && event.pointerId !== drag.id)) return;
  const {id, i, moving, point} = drag;
  drag = null;
  if (field.hasPointerCapture(id)) field.releasePointerCapture(id);
  if (!moving) return;
  if (event?.type === 'pointerup' && point) moveSensor(i, point);
  else optimize();
}
field.onpointerup = field.onpointercancel = field.onlostpointercapture = finishMove;
document.addEventListener('keydown', event => {
  if (drag && event.key === 'Escape') finishMove();
});

const directions = {ArrowLeft:[-1,0], ArrowRight:[1,0], ArrowDown:[0,-1], ArrowUp:[0,1]};
el('network').onkeydown = event => {
  if (drag) return;
  if (event.key === 'Enter' || event.key === ' ') return pick(event);
  if (!directions[event.key] || event.altKey || event.ctrlKey || event.metaKey) return;
  const direction = view ? view.heading(directions[event.key]) : directions[event.key];
  event.preventDefault();
  const i = Number(event.target.closest('[data-sensor]').dataset.sensor);
  selectSensor(i);
  const points = deployment();
  const step = event.shiftKey ? 5 : 1;
  const next = position(points, i, points[i][0]+step*direction[0], points[i][1]+step*direction[1]);
  if (next) moveSensor(i,next);
  else el('position').textContent = 'Too close · Choose another direction';
};
inputs.forEach(key => el(key).addEventListener('input', () => {
  if (settings[key]) {
    const i = value('target');
    if (i) settings[key][i] = value(key);
    else {
      settings[key].fill(value(key), 1);
    }
  }
  configure();
}));
el('reset').onclick = () => {
  resetSettings();
  for (const key of [...inputs, 'speed']) {
    const control = el(key);
    if (control.options) control.selectedIndex = Math.max(0, Array.from(control.options).findIndex(o => o.defaultSelected));
    else control.value = control.defaultValue;
  }
  optimize();
};
el('time').oninput = () => {
  pause();
  elapsed = lifetime * (value('time') / 1000);
  updateState();
};
el('run').onclick = () => {
  if (frame) pause();
  else {
    if (elapsed >= lifetime) elapsed = phase = 0;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
  updateState();
};
resetSettings();
optimize();

/* ---- 3D view: loaded only here, and the 2D view stays whenever it cannot run ---- */
const choices = Array.from(map.querySelectorAll('[data-view]'));
function setView(next) {
  finishMove();
  if (orbit && field.hasPointerCapture(orbit.id)) field.releasePointerCapture(orbit.id);
  orbit = null;
  view?.dispose();
  view = next;
  field.classList.remove('turning');
  map.classList.toggle('is-3d', Boolean(view));
  if (!view) field.setAttribute('viewBox', '-250 -250 500 510');
  for (const button of choices) button.setAttribute('aria-pressed', String((button.dataset.view === '3d') === Boolean(view)));
  draw(shown);
  selectSensor(value('target'));
  render();
}
let wanted = false;
async function open3D() {
  wanted = true;
  try {
    const {create} = await import('./wsn-3d.js');
    if (!wanted || view) return;
    /* a drag in progress ends first */
    if (drag) return field.addEventListener('lostpointercapture', open3D, {once:true});
    const scene = create(map, field, motion);
    /* a lost graphics context ends the 3D view, not the simulation */
    scene.canvas.addEventListener('webglcontextlost', () => { if (view === scene) setView(null); });
    setView(scene);
    el('view').hidden = false;
  } catch {
    wanted = false;
    el('view').hidden = true;
  }
}
for (const button of choices) button.onclick = () => {
  if (button.dataset.view === '3d') return open3D();
  wanted = false;
  if (view) setView(null);
};
const turns = {left:{turn:-Math.PI/8}, right:{turn:Math.PI/8}, in:{zoom:1.2}, out:{zoom:1/1.2}};
for (const button of map.querySelectorAll('[data-turn]')) button.onclick = () => drag || view?.nudge(turns[button.dataset.turn]);
el('network').addEventListener('focusin', event => {
  const node = event.target.closest('[data-sensor]');
  if (node && !drag) view?.reveal(Number(node.dataset.sensor));
});
open3D();
