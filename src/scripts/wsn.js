import scenarios from '../../data/wsn.json';

const el = key => document.getElementById('wsn-' + key);
const value = key => Number(el(key).value);
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const format = seconds => seconds.toLocaleString('en-US', { maximumFractionDigits: 1 }) + ' s';
const inputs = ['count', 'energy', 'rate', 'seed', 'limit'];
let lifetime, elapsed, batteries, particles, frame, last, phase;

function draw({points, edges, drain}) {
  const coords = points.map(([x, y]) => [2 * x, -2 * y]);
  const links = edges.map(([i, j, flow]) => {
    const [x, y] = coords[i];
    const dx = coords[j][0] - x, dy = coords[j][1] - y;
    const end = Math.hypot(dx, dy) - (j ? 15 : 21);
    const angle = Math.atan2(dy, dx) * 180 / Math.PI;
    return `<g transform="translate(${x} ${y}) rotate(${angle})">
      <path d="M12 0H${end}" stroke="currentColor" stroke-width="${1 + Math.sqrt(flow)}" opacity=".72"/>
      <path d="M${end} 0l-7 -4v8Z" fill="currentColor"/>
      <circle data-end="${end}" r="3.6" fill="var(--accent)" stroke="var(--bg)"/>
    </g>`;
  });
  const nodes = coords.map(([x, y], i) => i ?
    `<g transform="translate(${x} ${y})">
      <circle r="13" fill="var(--head)" stroke="var(--surface)" stroke-width="2"/>
      <text text-anchor="middle" y="5" font-size="14" font-weight="600" fill="var(--bg)">${i}</text>
      <rect x="-11" y="14" width="22" height="10" rx="2" fill="var(--bg)" stroke="var(--ink-soft)" stroke-width="1.4"/>
      <path d="M12 17v4" stroke="var(--ink-soft)" stroke-width="2"/>
      <rect data-charge="${i}" x="-9" y="16" height="6"/>
    </g>` :
    '<path d="M0 -19L19 0 0 19 -19 0Z" fill="var(--accent)"/><text text-anchor="middle" y="5" font-size="15" font-weight="700" fill="var(--bg)">0</text>');
  el('network').innerHTML = links.join('') + nodes.join('');
  el('table').innerHTML = points.slice(1).map((_, k) => {
    const routes = edges.filter(([i]) => i === k + 1)
      .map(([, j, flow]) => `${j || 'Base'} → ${Number((flow * value('rate')).toPrecision(4))}`);
    return `<tr><th scope="row">${k + 1}</th><td></td><td>${routes.join(' · ')}</td></tr>`;
  }).join('');
  const peak = Math.max(...drain);
  batteries = Array.from(el('network').querySelectorAll('[data-charge]'), (bar, k) =>
    ({bar, cell: el('table').rows[k].cells[1], relative: drain[k + 1] / peak}));
  particles = Array.from(el('network').querySelectorAll('[data-end]'));
  lifetime = value('energy') * 1e6 / (peak * value('rate'));
  el('life').textContent = format(lifetime);
}

function render() {
  const fraction = elapsed / lifetime;
  el('time').value = Math.round(fraction * 1000);
  el('time').setAttribute('aria-valuetext', format(elapsed));
  el('clock').textContent = format(elapsed);
  el('total').textContent = (elapsed * value('rate') * batteries.length / 1000).toFixed(2) + ' kB';
  batteries.forEach(({bar, cell, relative}) => {
    const left = 1 - relative * fraction;
    bar.setAttribute('width', 18 * left);
    bar.setAttribute('fill', left < .2 ? 'var(--accent)' : 'var(--cc-ai)');
    cell.textContent = left > 1e-6 && left < .001 ? '<0.1%' : (100 * left).toFixed(1) + '%';
  });
  particles.forEach((dot, i) => {
    dot.style.display = frame && !motion.matches ? '' : 'none';
    dot.setAttribute('cx', 13 + (dot.dataset.end - 13) * ((phase + i * .37) % 1));
  });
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
  pause();
  elapsed = phase = 0;
  for (const input of document.querySelectorAll('.wsn-settings input')) {
    const label = input.parentElement.querySelector('b');
    label.textContent = input.value + label.dataset.unit;
  }
  draw(scenarios.find(s => s.seed === value('seed') && s.limit === value('limit')
    && s.points.length === value('count') + 1));
  updateState();
}

inputs.forEach(key => el(key).addEventListener('input', configure));
el('reset').onclick = () => {
  for (const key of [...inputs, 'speed']) {
    const control = el(key);
    if (control.options) control.selectedIndex = key === 'speed' ? 2 : 0;
    else control.value = control.defaultValue;
  }
  configure();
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
configure();
