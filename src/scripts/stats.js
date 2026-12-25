(function(){
  'use strict';

  /* The snapshot timestamp is stamped in UTC; show it in the reader's own
     clock, keeping the rendered UTC string when the browser cannot format it. */
  var stamp = document.getElementById('reachUpdated');
  if (stamp) {
    var when = new Date(stamp.getAttribute('datetime'));
    if (!isNaN(when.getTime())) {
      try {
        stamp.textContent = when.toLocaleString('en-GB', { day:'numeric', month:'short', year:'numeric',
                                                           hour:'2-digit', minute:'2-digit', timeZoneName:'short' });
      } catch (e) { /* keep the server-rendered UTC string */ }
    }
  }

  var host = document.getElementById('reachData');
  if (!host) return;
  var DATA;
  try { DATA = JSON.parse(host.textContent); } catch (e) { return; }

  var SERIES = (DATA.timeseries || []).map(function(p){
    return { date:p.date, views:Number(p.views) || 0 };
  }).filter(function(p){ return p.date; });
  if (!SERIES.length) return;

  var NS = 'http://www.w3.org/2000/svg';
  var DAY = 86400000;
  /* days = length of the window, offset = how many days back it ends. Every
     preset is measured from the last day in the snapshot, not the wall clock,
     so the figures always match the data that is actually stored. */
  var WINDOW_SPEC = {
    'today':     { days:1,    offset:0 },
    'yesterday': { days:1,    offset:1 },
    '7d':        { days:7,    offset:0 },
    '30d':       { days:30,   offset:0 },
    '90d':       { days:90,   offset:0 },
    '12m':       { days:365,  offset:0 },
    'all':       { days:null, offset:0 }
  };
  var WINDOW_LABELS = { 'today':'Latest day', 'yesterday':'Previous day', '7d':'Last 7 days',
                        '30d':'Last 30 days', '90d':'Last 90 days',
                        '12m':'Last 12 months', 'all':'All time' };
  var PRESET_ORDER = ['today', 'yesterday', '7d', '30d', '90d', '12m', 'all'];
  var FIRST = SERIES[0].date, LAST = SERIES[SERIES.length - 1].date;

  var fmt = function(n){ return Number(n || 0).toLocaleString('en-US'); };
  var toDate = function(s){ return new Date(s + 'T00:00:00Z'); };
  var toKey = function(d){ return d.toISOString().slice(0, 10); };
  var shortDate = function(s){
    return toDate(s).toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric', timeZone:'UTC' });
  };
  var tickDate = function(s){
    return toDate(s).toLocaleDateString('en-GB', { day:'numeric', month:'short', timeZone:'UTC' });
  };

  function plural(n, word){ return fmt(n) + ' ' + word + (n === 1 ? '' : 's'); }
  function el(tag, cls, text){
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }
  function svgEl(name, attrs, text){
    var node = document.createElementNS(NS, name);
    Object.keys(attrs || {}).forEach(function(k){ node.setAttribute(k, attrs[k]); });
    if (text != null) node.textContent = text;
    return node;
  }
  function empty(host, title, body){
    var box = el('div', 'reach-empty'); box.setAttribute('role', 'status');
    var inner = el('div');
    inner.appendChild(el('h3', null, title));
    inner.appendChild(el('p', null, body));
    box.appendChild(inner);
    host.replaceChildren(box);
  }

  /* ---- window arithmetic; every total is derived from the one daily series --- */
  var customRange = null;
  /* The newest stretch of the selection whose days all carry location,
     referral and environment detail; set by detailKey(), read by bounds(). */
  /* Dated sub-ranges used when only part of a selection is fully stored. */
  var covered = {};
  var chartMode = 'raw';  /* 'raw' | 'mean' | 'cumulative' */
  var lastBounds = null, lastPoints = null;

  function dayCount(start, end){
    return Math.round((toDate(end).getTime() - toDate(start).getTime()) / DAY) + 1;
  }
  function bounds(key){
    if (key === 'custom' && customRange) {
      return { key:key, start:customRange.start, end:customRange.end,
               days:dayCount(customRange.start, customRange.end) };
    }
    if (covered[key]) {
      return { key:key, start:covered[key].start, end:covered[key].end,
               days:dayCount(covered[key].start, covered[key].end) };
    }
    var spec = WINDOW_SPEC[key] || WINDOW_SPEC.all;
    if (spec.days == null) return { key:key, start:FIRST, end:LAST, days:SERIES.length };
    var end = toKey(new Date(toDate(LAST).getTime() - spec.offset * DAY));
    var start = toKey(new Date(toDate(end).getTime() - (spec.days - 1) * DAY));
    return { key:key, start:start < FIRST ? FIRST : start, end:end, days:spec.days };
  }
  function slice(start, end){
    return SERIES.filter(function(p){ return p.date >= start && p.date <= end; });
  }
  function total(points){
    return points.reduce(function(t, p){ return t + p.views; }, 0);
  }
  /* Only compare against a preceding period that is fully inside the tracked
     window — a partial one would understate the previous total. */
  function previousTotal(b){
    if (b.key === 'all') return null;
    var prevEnd = new Date(toDate(b.start).getTime() - DAY);
    var prevStart = new Date(prevEnd.getTime() - (b.days - 1) * DAY);
    if (toKey(prevStart) < FIRST) return null;
    return total(slice(toKey(prevStart), toKey(prevEnd)));
  }

  /* ---- breakdowns: preset blocks or exact merges of stored site days ------- */
  /* A preset response can occasionally be sliced on a different boundary by
     one GoatCounter endpoint. The daily series is the KPI authority; never
     put a mismatched preset block under that KPI as though it described the
     same dates. */
  function windowBlock(key){
    var block = (DATA.windows || {})[key] || null;
    if (!block) return null;
    var b = bounds(key);
    return Number(block.pageviews) === total(slice(b.start, b.end)) ? block : null;
  }
  function dailyBlocks(start, end){
    var stored = DATA.daily_breakdowns || {};
    var rows = [], cursor = toDate(start), last = toDate(end);
    while (cursor <= last) {
      var key = toKey(cursor);
      if (!Object.prototype.hasOwnProperty.call(stored, key)) return null;
      rows.push(stored[key]);
      cursor = new Date(cursor.getTime() + DAY);
    }
    return rows;
  }
  function rowKey(name, row){
    if (name === 'pages' || name === 'events') return row.path || row.title || '';
    if (name === 'countries') return row.code || row.name || '';
    if (name === 'regions') return (row.country_code || row.country || '') + '|' + (row.code || row.name || '');
    return row.name || '';
  }
  function mergeBreakdown(blocks, name){
    var merged = {};
    for (var i = 0; i < blocks.length; i += 1) {
      if (!Array.isArray(blocks[i][name])) return null;
      blocks[i][name].forEach(function(row){
        var key = rowKey(name, row);
        if (!key) return;
        if (!merged[key]) {
          merged[key] = {};
          Object.keys(row).forEach(function(field){
            if (field !== 'count' && field !== 'refs') merged[key][field] = row[field];
          });
          merged[key].count = 0;
        }
        merged[key].count += Number(row.count) || 0;
      });
    }
    return Object.keys(merged).map(function(key){ return merged[key]; })
      .filter(function(row){ return row.count > 0; })
      .sort(function(a, b){ return b.count - a.count; });
  }
  function rowTotal(rows){
    return rows.reduce(function(sum, row){ return sum + (Number(row.count) || 0); }, 0);
  }
  var COMPLETE_VIEW_BREAKDOWNS = { pages:1 };
  function breakdownMatchesViews(name, rows, expected){
    /* Browser, system, language, and location rows may omit requests for
       which GoatCounter stored no value. Screen-size collection may be
       disabled, in which case an empty list is an exact absence rather than a
       zero-view claim. Only content pages must partition every page view. */
    if (!COMPLETE_VIEW_BREAKDOWNS[name] && name !== 'sizes') return true;
    if (name === 'sizes' && !rows.length) return true;
    return rowTotal(rows) === expected;
  }
  function breakdownInfo(rows, expected, source){
    return { rows:rows, count:rows.length, observed:rowTotal(rows), expected:expected,
             exact:true, source:source };
  }
  function attachPresetPageRefs(key, rows){
    var preset = key === 'custom' ? null : windowBlock(key);
    if (!preset || !Array.isArray(preset.pages)) return rows;
    var refs = {};
    preset.pages.forEach(function(row){
      if (row.path && Array.isArray(row.refs)) refs[row.path] = { count:Number(row.count) || 0, rows:row.refs };
    });
    return rows.map(function(row){
      var stored = refs[row.path];
      if (stored && stored.count === Number(row.count)) row.refs = stored.rows;
      return row;
    });
  }
  function breakdown(key, name){
    var b = bounds(key);
    var expected = total(slice(b.start, b.end));

    /* Daily blocks are the one authority for every re-sliceable panel. This
       prevents a preset API response and an identical custom range from
       publishing different country, referrer, or environment totals. */
    {
      var blocks = dailyBlocks(b.start, b.end);
      var trusted = DATA.schema === 3 || name === 'pages' || name === 'events';
      var rows = trusted && blocks && mergeBreakdown(blocks, name);
      /* "(unknown)" is a missing value, not a category: drop it so shares cover known values only */
      if (rows && name !== 'pages') rows = rows.filter(function(r){ return r.name !== '(unknown)'; });
      if (rows && (name === "events" || rowTotal(rows) <= expected) && breakdownMatchesViews(name, rows, expected)) {
        if (name === 'pages') rows = attachPresetPageRefs(key, rows);
        return breakdownInfo(rows, expected, 'daily');
      }
    }

    /* Days stored before province rows were cached have no daily regions;
       only the stored latest-week preset can then supply them, and a custom
       range never borrows them from a broader window. */
    /* Only the latest-week preset is fetched with provinces; the others
       carry an empty placeholder list that must not read as exact. */
    if (name !== 'regions' || key !== '7d') {
      return { rows:[], count:0, observed:0, expected:expected, exact:false, source:null };
    }
    var w = windowBlock(key);
    /* An empty list beside views from Türkiye means the lookup failed. */
    var trViews = w && (w.countries || []).some(function(r){ return r.code === 'TR' && Number(r.count) > 0; });
    if (w && Array.isArray(w.regions) && (w.regions.length || !trViews)) {
      var info = breakdownInfo(w.regions, expected, 'preset-regions');
      info.count = Number(w.regions_total) || w.regions.length;
      return info;
    }
    return { rows:[], count:0, observed:0, expected:expected, exact:false, source:null };
  }
  /* Detail panels follow the selection when every selected day is stored.
     Otherwise they use the newest run of fully stored days inside it, so a
     long range still shows exact, separately dated figures and never blends
     partial days. Returns null when no day at the end of the range qualifies. */
  function detailKey(key){
    return newestStoredRun(key, 'covered', ['countries', 'referrers', 'browsers', 'systems', 'languages']);
  }
  /* Same rule for one set of daily fields: the selection itself when every
     day carries them, else the newest unbroken run of days that does. */
  function newestStoredRun(key, runKey, dims){
    if (breakdown(key, dims[0]).exact) return key;
    var b = bounds(key), stored = DATA.daily_breakdowns || {};
    var full = function(day){
      var block = stored[toKey(day)];
      return !!block && dims.every(function(d){ return Array.isArray(block[d]); });
    };
    /* Step back past unstored days, then collect the run of stored ones. */
    var first = toDate(b.start), cursor = toDate(b.end), end = null, start = null;
    while (cursor >= first && !full(cursor)) cursor = new Date(cursor.getTime() - DAY);
    while (cursor >= first && full(cursor)) {
      if (!end) end = toKey(cursor);
      start = toKey(cursor);
      cursor = new Date(cursor.getTime() - DAY);
    }
    if (!start) return null;
    covered[runKey] = { start:start, end:end };
    return breakdown(runKey, dims[0]).exact ? runKey : null;
  }
  function staleNote(host, info){
    if (info.exact) return;
    var note = el('p', 'reach-flag', 'Complete daily detail is not stored for this range, so no broader or partial figures are shown.');
    host.appendChild(note);
  }
  function coverageNote(host, info, label, remainder){
    if (!info.exact || !info.expected || info.observed >= info.expected) return;
    var pct = (info.observed / info.expected * 100).toFixed(1);
    host.appendChild(el('p', 'reach-note reach-coverage', label + ' for ' +
      fmt(info.observed) + ' of ' + fmt(info.expected) + ' page views (' + pct + '%). ' + remainder));
  }

  /* ---- KPI row ------------------------------------------------------------ */
  /* The qualifier goes inside the <dd>, not beside it: a <dl> grouping <div> may
     only hold <dt> and <dd>, and a stray <p> there is what made the list invalid. */
  function metric(label, value, sub){
    var wrap = el('div');
    var dt = el('dt', null, label);
    var icon = svgEl('svg', { 'aria-hidden':'true', width:16, height:16 });
    icon.appendChild(svgEl('use', { href:'#i-' + ({'Page views':'chart','Countries reached':'globe','Daily average':'calendar','Tracked clicks':'link'})[label] }));
    dt.prepend(icon);
    wrap.appendChild(dt);
    var dd = el('dd');
    dd.appendChild(el('span', 'reach-metric-value', value));
    if (sub) dd.appendChild(sub);
    wrap.appendChild(dd);
    return wrap;
  }
  function deltaNode(current, previous){
    if (previous == null) return el('p', 'reach-delta reach-delta-none', 'No comparable prior period');
    if (previous === 0) return el('p', 'reach-delta reach-delta-none', 'No views in prior period');
    var pct = (current - previous) / previous * 100;
    var dir = pct > 0.05 ? 'up' : (pct < -0.05 ? 'down' : 'flat');
    var node = el('p', 'reach-delta reach-delta-' + dir);
    var arrow = el('span', 'reach-delta-mark', dir === 'up' ? '▲' : (dir === 'down' ? '▼' : '–'));
    arrow.setAttribute('aria-hidden', 'true');
    node.appendChild(arrow);
    var word = dir === 'up' ? 'up' : (dir === 'down' ? 'down' : 'level');
    node.appendChild(el('span', null, (dir === 'flat' ? 'Level' : (Math.abs(pct) >= 100 ? Math.round(Math.abs(pct)) : Math.abs(pct).toFixed(1)) + '%') + ' vs previous period'));
    node.setAttribute('aria-label', word + ' ' + Math.abs(pct).toFixed(1) + ' percent versus the previous period');
    return node;
  }
  function renderMetrics(b, points){
    var host = document.getElementById('reachMetrics');
    var views = total(points);
    /* Countries follow the same stored stretch as the map, and say so. */
    var dk = detailKey(b.key);
    var countries = breakdown(dk || b.key, 'countries');
    var since = dk && dk !== b.key ? shortDate(bounds(dk).start) + ' – ' + shortDate(bounds(dk).end) + ' · ' : '';
    var clicks = breakdown(b.key, 'events');
    var note = function(text){ return el('p', 'reach-delta', text); };
    var nodes = [
      metric('Page views', fmt(views), deltaNode(views, previousTotal(b))),
      metric('Countries reached', countries.exact ? fmt(countries.count) : '—',
             note(countries.exact ? since + fmt(countries.observed) + ' views with location' : 'Awaiting verification')),
      metric('Daily average', (views / Math.max(1, points.length)).toFixed(1), note('Across ' + plural(points.length, 'day'))),
      metric('Tracked clicks', clicks.exact ? fmt(clicks.observed) : '—', note('PDFs and links'))
    ];
    if (points.length > 1 && views) {
      var spark = svgEl('svg', {viewBox:'0 0 78 24', class:'reach-spark', 'aria-hidden':'true'});
      var max = Math.max.apply(null, points.map(function(p){ return p.views; }));
      spark.appendChild(svgEl('polyline', {points:points.map(function(p,i){
        return (1 + i * 76 / (points.length - 1)) + ',' + (22 - p.views * 20 / max);
      }).join(' ')}));
      nodes[0].querySelector('dd').appendChild(spark);
    }
    host.replaceChildren.apply(host, nodes);
  }

  /* ---- trend chart -------------------------------------------------------- */
  function bucket(points, weekly){
    if (!weekly) return points.slice();
    var out = [];
    points.forEach(function(p){
      var d = toDate(p.date);
      var monday = new Date(d);
      monday.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
      var key = toKey(monday);
      if (key < points[0].date) key = points[0].date;
      var last = out[out.length - 1];
      if (!last || last.date !== key) out.push({ date:key, views:p.views });
      else last.views += p.views;
    });
    return out;
  }
  function renderChart(b, points){
    var host = document.getElementById('reachChart');
    var summary = document.getElementById('reachChartSummary');
    var weekly = b.days > 92;
    var rawRows = bucket(points, weekly);
    var meanButton = modeGroup.querySelector('[data-mode="mean"]');
    meanButton.hidden = weekly || points.length < 7;
    if (meanButton.hidden && chartMode === 'mean') chartMode = 'raw';
    modeGroup.querySelector('[data-mode="raw"]').textContent = weekly ? 'Weekly' : 'Daily';
    modeGroup.querySelectorAll('button').forEach(function(btn){ btn.setAttribute('aria-pressed', String(btn.dataset.mode === chartMode)); });
    var mean = chartMode === 'mean';
    var cumulative = chartMode === 'cumulative';
    var bucketWord = weekly ? 'week' : 'day';
    /* Cumulative runs within the selected range, so the last point equals the
       "Page views" figure above and the two can always be reconciled. */
    var rows = mean ? points.slice(6).map(function(p,i){
      return { date:p.date, views:total(points.slice(i,i+7)) / 7 };
    }) : rawRows;
    if (cumulative) {
      var run = 0;
      rows = rawRows.map(function(r){ run += r.views; return { date:r.date, views:run }; });
    }

    if (!rawRows.length || !total(rawRows)) {
      summary.textContent = '';
      empty(host, 'No activity in this range', 'Select a longer date range to see recorded page views.');
      return;
    }

    var W = Math.max(300, host.clientWidth), H = W < 540 ? 215 : 280, left = 43, right = 16, top = 42, bottom = 42;
    var plotW = W - left - right, plotH = H - top - bottom;
    var peakValue = Math.max.apply(null, rows.map(function(r){ return r.views; }));
    /* Round the axis up to a clean step so the ticks read 0/5/10 rather than 0/6.5/13. */
    var step = (function(v){
      var target = v / 5, mag = Math.pow(10, Math.floor(Math.log(target) / Math.LN10));
      return [1, 2, 5, 10].map(function(m){ return m * mag; })
        .filter(function(s){ return s >= Math.max(1, target); })[0] || mag * 10;
    })(Math.max(1, peakValue));
    var max = Math.max(1, Math.ceil(peakValue / step)) * step;
    var tickCount = Math.round(max / step);
    var peak = rawRows.reduce(function(best, r){ return r.views > best.views ? r : best; }, rawRows[0]);
    var sum = total(rawRows);
    var unitText = mean ? '7-day mean · views / day' : cumulative ? 'cumulative page views' : 'page views / ' + bucketWord;

    var svg = svgEl('svg', { viewBox:'0 0 ' + W + ' ' + H, role:'img',
                             'aria-labelledby':'reachChartTitle reachChartDesc' });
    svg.appendChild(svgEl('title', { id:'reachChartTitle' },
      (mean ? 'Seven-day moving average' : cumulative ? 'Cumulative page views' : (weekly ? 'Weekly' : 'Daily') + ' page views')));
    svg.appendChild(svgEl('desc', { id:'reachChartDesc' },
      'From ' + shortDate(b.start) + ' to ' + shortDate(b.end) + ', ' + fmt(sum) +
      ' page views in total' + (cumulative ? ', accumulating across the range.'
        : '. Busiest ' + bucketWord + ': ' + shortDate(peak.date) + ', ' + fmt(peak.views) + '.')));
    /* Name the y unit on the axis itself, not only in the panel header. */
    svg.appendChild(svgEl('text', { class:'reach-chart-unit', x:left, y:14, 'text-anchor':'start' }, unitText));

    for (var t = 0; t <= tickCount; t++){
      var value = Math.round(step * (tickCount - t)), y = top + plotH * t / tickCount;
      svg.appendChild(svgEl('line', { class:'reach-chart-grid', x1:left, y1:y, x2:W - right, y2:y }));
      svg.appendChild(svgEl('text', { class:'reach-chart-y', x:left - 9, y:y + 4, 'text-anchor':'end' }, fmt(value)));
    }

    var xAt = function(i){ return left + (rows.length > 1 ? i / (rows.length - 1) * plotW : plotW / 2); };
    var yAt = function(v){ return top + plotH * (1 - v / max); };
    var pts = rows.map(function(r, i){ return [xAt(i), yAt(r.views)]; });
    var line = pts.map(function(p, i){ return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
    svg.appendChild(svgEl('path', { class:'reach-chart-area',
      d:line + ' L' + pts[pts.length - 1][0].toFixed(1) + ' ' + (top + plotH) + ' L' + pts[0][0].toFixed(1) + ' ' + (top + plotH) + ' Z' }));
    svg.appendChild(svgEl('path', { class:'reach-chart-line', d:line, 'vector-effect':'non-scaling-stroke' }));
    var best = rows.findIndex(function(r){ return r.views === peakValue; });
    if (best >= 0) {
      var x = xAt(best), yPeak = yAt(peakValue);
      svg.appendChild(svgEl('circle', { class:'reach-chart-dot', r:4.5, cx:x, cy:yPeak }));
      svg.appendChild(svgEl('text', {class:'reach-peak', x:x, y:yPeak-9,
        'text-anchor':x < left+30 ? 'start' : x > W-45 ? 'end' : 'middle'}, mean ? peakValue.toFixed(1) : fmt(peakValue)));
    }

    var ticks = [0, Math.round((rows.length - 1) / 3), Math.round((rows.length - 1) * 2 / 3), rows.length - 1]
      .filter(function(v, i, a){ return a.indexOf(v) === i; });
    if (W < 460 && rows.length > 1) ticks = [0, rows.length-1];
    ticks.forEach(function(i){
      svg.appendChild(svgEl('text', { class:'reach-chart-x', x:xAt(i), y:H - 13,
        'text-anchor':i === 0 ? 'start' : (i === rows.length - 1 ? 'end' : 'middle') }, tickDate(rows[i].date)));
    });

    /* Crosshair layer: the reader aims at a date, never at a 2px line. */
    var cross = svgEl('line', { class:'reach-chart-cross', x1:0, y1:top, x2:0, y2:top + plotH });
    cross.setAttribute('opacity', '0');
    var dot = svgEl('circle', { class:'reach-chart-dot', r:4.5, cx:0, cy:0 });
    dot.setAttribute('opacity', '0');
    svg.appendChild(cross); svg.appendChild(dot);
    host.replaceChildren(svg);

    var tip = el('div', 'reach-tip'); tip.hidden = true;
    host.appendChild(tip);

    function pick(clientX){
      var box = svg.getBoundingClientRect();
      var x = (clientX - box.left) / box.width * W;
      var i = Math.round((x - left) / plotW * (rows.length - 1));
      return Math.max(0, Math.min(rows.length - 1, i));
    }
    function show(clientX){
      var i = pick(clientX), r = rows[i];
      cross.setAttribute('x1', xAt(i)); cross.setAttribute('x2', xAt(i)); cross.setAttribute('opacity', '1');
      dot.setAttribute('cx', xAt(i)); dot.setAttribute('cy', yAt(r.views)); dot.setAttribute('opacity', '1');
      tip.replaceChildren(el('strong', null, mean ? r.views.toFixed(1) + ' views / day' : plural(r.views, 'view')),
                          el('span', null, cumulative
                            ? 'total by ' + shortDate(r.date)
                            : (weekly ? 'Week of ' : '') + shortDate(r.date)));
      tip.hidden = false;
      var box = svg.getBoundingClientRect();
      tip.style.left = (xAt(i) / W * box.width) + 'px';
      tip.style.top = (yAt(r.views) / H * box.height) + 'px';
    }
    function hide(){ cross.setAttribute('opacity', '0'); dot.setAttribute('opacity', '0'); tip.hidden = true; }
    svg.addEventListener('pointermove', function(e){ show(e.clientX); });
    svg.addEventListener('pointerleave', hide);

    summary.textContent = mean ? 'Trailing seven-day mean · ' + fmt(sum) + ' total views · Busiest day ' + shortDate(peak.date) + ': ' + fmt(peak.views) : rows.length === 1
      ? fmt(sum) + ' views on ' + shortDate(rows[0].date)
      : fmt(sum) + ' views across ' + plural(rows.length, bucketWord) +
        (cumulative ? ' · Running total, reset at the start of the range'
                    : ' · Busiest ' + bucketWord + ' ' + shortDate(peak.date) + ': ' + fmt(peak.views));
  }

  /* ---- ranked bar lists --------------------------------------------------- */
  var PAGE_LABELS = { '/':'Home', '/cv':'Curriculum Vitae', '/publications':'Publications',
    '/research':'Research', '/service':'Service', '/teaching':'Teaching',
    '/students':'Students', '/software':'Software', '/writing':'Writing', '/stats':'Site Reach' };
  var HIDDEN_PAGES = { '/404.html':1, '/stats':1, '/stats/':1 };

  function barList(host, rows, opts){
    if (!rows.length) {
      empty(host, opts.emptyTitle, opts.emptyBody);
      return;
    }
    var max = rows[0].count || 1;
    var list = el('ol', 'reach-bars');
    list.setAttribute('aria-label', opts.label);
    rows.forEach(function(row, i){
      var li = el('li');
      li.style.setProperty('--reach-value', row.count);
      li.style.setProperty('--reach-max', max);
      var rank = el('span', 'reach-rank', ('0' + (i + 1)).slice(-2));
      rank.setAttribute('aria-hidden', 'true');
      li.appendChild(rank);
      if (row.href) {
        var a = el('a', null, row.name);
        a.href = row.href;
        li.appendChild(a);
      } else {
        li.appendChild(el('span', null, row.name));
      }
      var bar = el('span', 'reach-bar'); bar.setAttribute('aria-hidden', 'true');
      bar.appendChild(el('i'));
      li.appendChild(bar);
      var strong = el('strong', null, fmt(row.count));
      strong.appendChild(el('span', 'sr-only', ' ' + (opts.unit || 'page view') + (row.count === 1 ? '' : 's')));
      li.appendChild(strong);
      /* An optional second line under the bar — used for the per-page
         referrer split, which qualifies the row it sits under. */
      if (row.refs && row.refs.length) {
        var detail = el('details', 'reach-ref-detail');
        detail.appendChild(el('summary', null, 'Sources'));
        detail.appendChild(sourceStrip(row.refs));
        li.appendChild(detail);
      }
      list.appendChild(li);
    });
    host.replaceChildren(list);
  }

  /* ---- referrer chips ------------------------------------------------------ */
  /* GoatCounter reports a referrer as a bare host or host+path string. Rendered
     verbatim they read as a run-on line, so each one is classified into a kind
     (own site / search / social / other), given a short human label, and drawn
     as a chip. The raw string stays in the title attribute so nothing is lost. */
  var REF_NAMES = { 'www.linkedin.com':'LinkedIn', 'linkedin.com':'LinkedIn',
    'lnkd.in':'LinkedIn', 'com.linkedin.android':'LinkedIn app',
    'github.com':'GitHub', 'chatgpt.com':'ChatGPT', 'bing.com':'Bing',
    'duckduckgo.com':'DuckDuckGo', 'search.marginalia.nu':'Marginalia',
    'avesis.tedu.edu.tr':'TEDU AVESİS', 'scholar.google.com':'Google Scholar' };
  var REF_ICONS = { site:'i-home', search:'i-globe', social:'i-linkedin', other:'i-link' };

  function classifyRef(name){
    var raw = String(name || '');
    var own = raw.match(/^(?:www\.)?huguryildiz\.(?:com|github\.io)(\/.*)?$/i);
    if (own) return { kind:'site', label:own[1] ? own[1].replace(/\/$/, '') : 'Home page' };
    var host = raw.replace(/^www\./i, '');
    if (/^google/i.test(raw) || /^(bing|duckduckgo|yandex|ecosia|search)\b/i.test(host)) {
      return { kind:'search', label:REF_NAMES[host] || REF_NAMES[raw] || raw };
    }
    if (/linkedin|lnkd\.in|github\.com|^x\.com|twitter|facebook|bsky|mastodon/i.test(raw)) {
      return { kind:'social', label:REF_NAMES[raw] || REF_NAMES[host] || host };
    }
    return { kind:'other', label:REF_NAMES[host] || host };
  }

  /* The same origin can arrive under two hosts (huguryildiz.com and the
     github.io mirror) or two LinkedIn surfaces; once they collapse to one
     label their counts must collapse too, or the strip shows the same chip
     twice with a split figure. */
  function mergeRefs(refs){
    var order = [], byLabel = {};
    refs.forEach(function(ref){
      var info = classifyRef(ref.name);
      var key = info.kind + '|' + info.label;
      if (byLabel[key]) {
        byLabel[key].count += ref.count;
        byLabel[key].names.push(ref.name);
      } else {
        byLabel[key] = { kind:info.kind, label:info.label, count:ref.count, names:[ref.name] };
        order.push(key);
      }
    });
    return order.map(function(k){ return byLabel[k]; })
      .sort(function(a, b){ return b.count - a.count; });
  }

  function sourceStrip(refs){
    var strip = el('p', 'reach-srcs');
    strip.appendChild(el('span', 'reach-srcs-label', 'Reached via'));
    mergeRefs(refs).slice(0, 3).forEach(function(info){
      var chip = el('span', 'reach-src is-' + info.kind);
      chip.title = info.names.join(', ') + ' — ' + fmt(info.count) +
        ' view' + (info.count === 1 ? '' : 's');
      var icon = document.createElementNS(NS, 'svg');
      icon.setAttribute('aria-hidden', 'true');
      var use = document.createElementNS(NS, 'use');
      use.setAttribute('href', '#' + REF_ICONS[info.kind]);
      icon.appendChild(use);
      chip.appendChild(icon);
      chip.appendChild(el('span', 'reach-src-name', info.label));
      chip.appendChild(el('b', null, fmt(info.count)));
      strip.appendChild(chip);
    });
    return strip;
  }

  /* GoatCounter stores the page title it saw; it is the better label whenever
     the curated map has no entry, and it keeps new pages from showing up as
     bare paths until someone remembers to add them here. */
  function pageLabel(row){
    /* Drop the site-name suffix GoatCounter keeps from the document title */
    var title = (row.title || '').replace(/\s*\|\s*H[uü]seyin U[gğ]ur Y[iı]ld[iı]z\s*$/i, '');
    return PAGE_LABELS[row.path] || title || row.path;
  }

  /* Only a path on this site becomes a link; the browser also reads "/\" as the start of another host */
  function onThisSite(href){
    try { return href.charAt(0) === '/' && new URL(href, location.origin).origin === location.origin; }
    catch (e) { return false; }
  }

  function renderPages(key){
    var host = document.getElementById('reachPages');
    var info = breakdown(key, 'pages');
    var rows = info.rows.filter(function(r){ return !HIDDEN_PAGES[r.path]; }).slice(0, 5)
      .map(function(r){
        var href = r.path === '/' ? '/' : (r.path.charAt(r.path.length - 1) === '/' ? r.path : r.path + '/');
        return { name:pageLabel(r), count:r.count, href:onThisSite(href) ? href : null, refs:r.refs || [] };
      });
    barList(host, rows, { label:'Most viewed content pages',
      emptyTitle:info.exact ? 'No page views in this range' : 'No page ranking available',
      emptyBody:info.exact ? 'No content page views were recorded in the selected date range.'
                           : 'Content rankings will appear after the next successful data refresh.' });
    staleNote(host, info);
  }

  /* ---- tracked interactions ------------------------------------------------ */
  function renderEvents(key){
    var panel = document.getElementById('reachEventsPanel');
    var host = document.getElementById('reachEvents');
    if (!panel || !host) return;
    var info = breakdown(key, 'events');
    panel.hidden = false;
    if (!info.rows.length) {
      empty(host, info.exact ? 'No interactions in this range' : 'Interaction data unavailable',
        info.exact ? 'No tracked download, DOI, or outbound-link clicks were recorded in the selected date range.'
                   : 'Complete daily interaction detail is not stored for this range.');
      return;
    }
    barList(host, info.rows.slice(0, 6).map(function(r){
      return { name:r.title || r.path, count:r.count };
    }), { label:'Most clicked downloads and outbound links', unit:'click',
          emptyTitle:'', emptyBody:'' });
    staleNote(host, info);
  }

  /* ---- hour-of-day profile ------------------------------------------------- */
  function renderHours(key){
    var panel = document.getElementById('reachHoursPanel');
    var host = document.getElementById('reachHours');
    if (!panel || !host) return;
    var hours = [];
    var b = bounds(key);
    var blocks = dailyBlocks(b.start, b.end);
    if (blocks && blocks.every(function(block){ return Array.isArray(block.hourly) && block.hourly.length === 24; })) {
      hours = new Array(24).fill(0);
      blocks.forEach(function(block){
        block.hourly.forEach(function(value, i){ hours[i] += Number(value) || 0; });
      });
    }
    var sum = hours.reduce(function(t, v){ return t + (Number(v) || 0); }, 0);
    if (hours.length !== 24 || !sum || sum !== total(lastPoints)) { panel.hidden = true; return; }
    panel.hidden = false;

    var zone = DATA.report_timezone || (DATA.site || {}).timezone || 'Europe/Istanbul';
    var zoneLabel = document.getElementById('reachHoursZone');
    if (zoneLabel) zoneLabel.textContent = zone ? 'Hours, ' + zone : 'By hour of day';

    var peak = hours.indexOf(Math.max.apply(null, hours));
    var max = hours[peak] || 1;
    /* The viewBox tracks the rendered width so one user unit stays one CSS
       pixel: a fixed wide box would shrink the hour labels to a few pixels on
       a phone, and a fixed narrow one would balloon them on a desktop. */
    var W = Math.max(320, Math.round(host.clientWidth) || 720);
    var H = Math.round(Math.min(210, Math.max(150, W / 7.5)));
    var left = 8, right = 8, top = 14, bottom = 34;
    var plotW = W - left - right, plotH = H - top - bottom;
    var band = plotW / 24;

    var svg = svgEl('svg', { viewBox:'0 0 ' + W + ' ' + H, role:'img',
                             'aria-labelledby':'reachHoursTitle reachHoursDesc' });
    svg.appendChild(svgEl('title', { id:'reachHoursTitle' }, 'Page views by hour of day'));
    svg.appendChild(svgEl('desc', { id:'reachHoursDesc' },
      'Busiest hour: ' + hourLabel(peak) + ' with ' + fmt(hours[peak]) + ' of ' + fmt(sum) +
      ' page views' + (zone ? ', in ' + zone : '') + '.'));

    var bars = hours.map(function(value, hour){
      var h = Math.max(1, plotH * (value / max));
      var bar = svgEl('rect', { class:'reach-hour-bar' + (hour === peak ? ' is-peak' : ''),
        x:(left + band * hour + band * 0.15).toFixed(1), y:(top + plotH - h).toFixed(1),
        width:(band * 0.7).toFixed(1), height:h.toFixed(1), rx:2 });
      /* Labelled rather than titled: a native <title> tooltip would race the
         styled one below, and every bar is reachable by keyboard. */
      bar.setAttribute('tabindex', '0');
      bar.setAttribute('role', 'img');
      bar.setAttribute('aria-label', hourLabel(hour) + ', ' + plural(value, 'page view'));
      svg.appendChild(bar);
      return bar;
    });
    [0, 6, 12, 18].forEach(function(hour){
      svg.appendChild(svgEl('text', { class:'reach-chart-x', x:(left + band * hour + band / 2).toFixed(1),
        y:H - 8, 'text-anchor':'middle' }, hourLabel(hour)));
    });
    host.replaceChildren(svg);

    var tip = el('div', 'reach-tip'); tip.hidden = true;
    host.appendChild(tip);
    var hovered = null;
    function showHour(hour){
      if (hovered) hovered.classList.remove('is-hover');
      hovered = bars[hour];
      hovered.classList.add('is-hover');
      tip.replaceChildren(el('strong', null, plural(hours[hour], 'view')),
                          el('span', null, 'at ' + hourLabel(hour)));
      tip.hidden = false;
      var box = svg.getBoundingClientRect();
      var h = Math.max(1, plotH * (hours[hour] / max));
      tip.style.left = ((left + band * hour + band / 2) / W * box.width) + 'px';
      tip.style.top = ((top + plotH - h) / H * box.height) + 'px';
    }
    function hideHour(){
      if (hovered) hovered.classList.remove('is-hover');
      hovered = null;
      tip.hidden = true;
    }
    svg.addEventListener('pointermove', function(e){
      var box = svg.getBoundingClientRect();
      var x = (e.clientX - box.left) / box.width * W;
      showHour(Math.max(0, Math.min(23, Math.floor((x - left) / band))));
    });
    svg.addEventListener('pointerleave', hideHour);
    bars.forEach(function(bar, hour){
      bar.addEventListener('focus', function(){ showHour(hour); });
      bar.addEventListener('blur', hideHour);
    });

    host.appendChild(el('p', 'reach-chart-summary',
      'Busiest hour ' + hourLabel(peak) + ' · ' + Math.round(hours[peak] / sum * 100) + '% of views in this range'));
  }
  function hourLabel(hour){ return (hour < 10 ? '0' : '') + hour + ':00'; }

  /* ---- per-page trend lines ------------------------------------------------ */
  function renderTrails(b){
    var panel = document.getElementById('reachTrailsPanel');
    var host = document.getElementById('reachTrails');
    if (!panel || !host) return;
    var days = dailyBlocks(b.start, b.end);
    var series = days ? Object.keys(PAGE_LABELS).filter(function(path){ return !HIDDEN_PAGES[path]; }).map(function(path){
      var stats = days.map(function(day,i){
        var row = day.pages.find(function(r){ return r.path === path; });
        return { date:lastPoints[i].date, views:row ? row.count : 0 };
      });
      return { path:path, title:PAGE_LABELS[path], stats:stats, count:total(stats) };
    }).filter(function(s){ return s.count; }) : [];
    if (!series.length) { panel.hidden = true; return; }
    panel.hidden = false;
    var range = document.getElementById('reachTrailsRange');
    if (range) range.textContent = b.start === b.end ? shortDate(b.start)
      : shortDate(b.start) + ' – ' + shortDate(b.end);

    /* One shared vertical scale across all the small charts: drawing each to
       its own peak would make a 3-view page look like a 60-view one. */
    var peak = 1;
    series.forEach(function(s){
      s.stats.forEach(function(p){ peak = Math.max(peak, Number(p.views) || 0); });
    });

    var blocks = series.map(function(s){
      var wrap = el('article', 'reach-trail');
      var head = el('div', 'reach-trail-head');
      head.appendChild(el('h3', null, pageLabel(s)));
      head.appendChild(el('span', 'reach-trail-total', plural(s.count, 'view')));
      wrap.appendChild(head);

      var W = 320, H = 54, pad = 3;
      var points = s.stats.map(function(p){ return Number(p.views) || 0; });
      var stepX = points.length > 1 ? (W - pad * 2) / (points.length - 1) : 0;
      var yAt = function(v){ return pad + (H - pad * 2) * (1 - v / peak); };
      var d = points.map(function(v, i){
        return (i ? 'L' : 'M') + (pad + stepX * i).toFixed(1) + ' ' + yAt(v).toFixed(1);
      }).join(' ');

      var best = points.indexOf(Math.max.apply(null, points));
      var svg = svgEl('svg', { viewBox:'0 0 ' + W + ' ' + H, class:'reach-spark',
                               preserveAspectRatio:'none', role:'img',
                               'aria-label':pageLabel(s) + ': ' + plural(s.count, 'page view') +
                                 ' over ' + plural(points.length, 'day') + ', busiest ' +
                                 shortDate(s.stats[best].date) + ' with ' + fmt(points[best]) + '.' });
      svg.appendChild(svgEl('path', { class:'reach-spark-area',
        d:d + ' L' + (pad + stepX * (points.length - 1)).toFixed(1) + ' ' + (H - pad) +
          ' L' + pad + ' ' + (H - pad) + ' Z' }));
      svg.appendChild(svgEl('path', { class:'reach-spark-line', d:d, 'vector-effect':'non-scaling-stroke' }));
      /* Same crosshair-and-tooltip idiom as the main trend chart, so a reader
         who has learned one chart on this page has learned all of them. */
      var cross = svgEl('line', { class:'reach-chart-cross', x1:0, y1:pad, x2:0, y2:H - pad });
      cross.setAttribute('opacity', '0');
      var dot = svgEl('circle', { class:'reach-chart-dot', r:3.5, cx:0, cy:0 });
      dot.setAttribute('opacity', '0');
      svg.appendChild(cross); svg.appendChild(dot);
      wrap.appendChild(svg);

      var tip = el('div', 'reach-tip'); tip.hidden = true;
      wrap.appendChild(tip);
      svg.addEventListener('pointermove', function(e){
        var box = svg.getBoundingClientRect();
        var i = Math.round((e.clientX - box.left) / box.width * (points.length - 1));
        i = Math.max(0, Math.min(points.length - 1, i));
        cross.setAttribute('x1', (pad + stepX * i).toFixed(1));
        cross.setAttribute('x2', (pad + stepX * i).toFixed(1));
        cross.setAttribute('opacity', '1');
        dot.setAttribute('cx', (pad + stepX * i).toFixed(1));
        dot.setAttribute('cy', yAt(points[i]).toFixed(1));
        dot.setAttribute('opacity', '1');
        tip.replaceChildren(el('strong', null, plural(points[i], 'view')),
                            el('span', null, shortDate(s.stats[i].date)));
        tip.hidden = false;
        tip.style.left = ((pad + stepX * i) / W * box.width) + 'px';
        tip.style.top = (yAt(points[i]) / H * box.height) + 'px';
      });
      svg.addEventListener('pointerleave', function(){
        cross.setAttribute('opacity', '0');
        dot.setAttribute('opacity', '0');
        tip.hidden = true;
      });

      wrap.appendChild(el('p', 'reach-trail-foot',
        'Busiest ' + shortDate(s.stats[best].date) + ' · ' + fmt(points[best])));
      return wrap;
    });
    host.replaceChildren.apply(host, blocks);
  }

  function renderReferrers(key){
    var host = document.getElementById('reachReferrers');
    var info = breakdown(key, 'referrers');
    barList(host, info.rows.slice(0, 5), { label:'Top referrer sources',
      emptyTitle:info.exact ? 'No discovery sources in this range' : 'No discovery data available',
      emptyBody:info.exact ? 'No referrer sources were recorded in the selected date range.'
                           : 'Referrer aggregates will appear after a successful refresh.' });
    staleNote(host, info);
    coverageNote(host, info, 'A named external referrer was retained',
      'The remainder was direct, internal, or had no retained referrer.');
  }

  function renderCountries(key){
    var host = document.getElementById('reachCountries');
    var note = document.getElementById('worldScope');
    note.hidden = true;
    /* Prefer the stored part of the selection itself over an unrelated preset. */
    var dk = detailKey(key);
    var info = breakdown(dk || key, 'countries');
    var dates = bounds(dk || key);
    /* A covered stretch is explained once, in the flag above the board. */
    if (!info.exact) {
      /* Never blend partial days into the selected range. */
      ['30d', '7d', 'yesterday', 'today'].some(function(range){
        var recent = breakdown(range, 'countries');
        if (!recent.exact || !recent.rows.length) return false;
        dates = bounds(range);
        info = recent;
        note.textContent = 'Country data is incomplete for the selection. This map and ranking show the recent period dated above.';
        note.hidden = false;
        return true;
      });
    }
    document.getElementById('worldRange').textContent = shortDate(dates.start)
      + (dates.start === dates.end ? '' : ' – ' + shortDate(dates.end)) + (DATA.report_timezone ? ' · UTC' : '');
    barList(host, info.rows.slice(0, 10), { label:'Countries with the most page views',
      emptyTitle:info.exact ? 'No geographic activity in this range' : 'No geographic aggregate available',
      emptyBody:info.exact ? 'No country-level page views were recorded in the selected date range.'
                           : 'The report does not currently contain country-level data.' });
    staleNote(host, info);
    coverageNote(host, info, 'Country was recorded',
      'Views without a resolved country are excluded from the map and ranking.');
    document.getElementById('mapCredit').hidden = !worldMap.loaded();
    worldMap.paint(info.rows);
    /* A one- or two-country range leaves the ranked column almost empty; a
       full-height world map beside it reads as a layout accident rather than
       a chart, so the map shrinks to match the little there is to show. */
    var layout = document.querySelector('.reach-map-layout');
    if (layout) layout.classList.toggle('reach-map-sparse', info.rows.length < 3);
  }

  /* ---- choropleth maps ----------------------------------------------------- */
  /* Both maps key shapes by the code in their SVG and receive
     {code, name, count} rows. The world map follows the active filter; the
     Türkiye map is rendered once from its explicitly dated snapshot. */
  function createMap(hostId, ariaLabel, failText, onPick){
    var host = document.getElementById(hostId), svg = null, tip = null;

    /* Outlines the selected country and keeps the pressed state on the shapes
       that act as buttons, so pointer and screen reader agree on what is on. */
    function mark(name){
      if (!svg) return;
      svg.querySelectorAll('path[data-code]').forEach(function(path){
        var on = !!(name && path.__reach && path.__reach.name === name);
        path.classList.toggle('wm-sel', on);
        if (path.classList.contains('wm-pick')) path.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }

    function paint(rows, pickable){
      if (!svg) return;
      var byCode = {}, max = 0, observed = rowTotal(rows);
      rows.forEach(function(r){
        if (!r.code) return;
        byCode[String(r.code).toLowerCase()] = r;
        if (r.count > max) max = r.count;
      });
      var bucketOf = function(v){ return Math.max(1, Math.min(5, Math.ceil(Math.log(v + 1) / Math.log(max + 1) * 5))); };

      svg.querySelectorAll('path[data-code]').forEach(function(path){
        var row = byCode[(path.getAttribute('data-code') || '').toLowerCase()];
        path.classList.remove('wm-on', 'wm-pick', 'wm-sel', 'wm-b1', 'wm-b2', 'wm-b3', 'wm-b4', 'wm-b5');
        path.removeAttribute('tabindex');
        path.removeAttribute('role');
        path.removeAttribute('aria-label');
        path.removeAttribute('aria-pressed');
        path.__reach = null;
        if (!row || !max) return;
        path.classList.add('wm-on', 'wm-b' + bucketOf(row.count));
        path.setAttribute('tabindex', '0');
        var canPick = typeof pickable === 'function' && pickable(row);
        var name = path.getAttribute('data-name') || row.name;
        /* The SVG carries the canonical place name; the row carries the count.
           Falling back to the row name keeps a tooltip if the two ever differ. */
        if (canPick) {
          path.classList.add('wm-pick');
          path.setAttribute('role', 'button');
          path.setAttribute('aria-pressed', 'false');
          path.setAttribute('aria-label', name + ', ' + fmt(row.count) + ' page views. Filter the regional breakdown to this country.');
        } else {
          path.setAttribute('role', 'img');
          path.setAttribute('aria-label', name + ', ' + fmt(row.count) + ' page views');
        }
        path.__reach = row;
        path.__share = (100 * row.count / observed).toFixed(1) + '%';
        path.setAttribute('aria-label', path.getAttribute('aria-label') + ', ' + path.__share + ' of mapped records');
      });
    }

    /* The map SVG is large (the world map is about 1.2 MB), so it is fetched only when
       its section comes within 600 px of the viewport; the ranked list does not wait. */
    function load(onReady){
      if (!host || !window.fetch) return;
      if (!('IntersectionObserver' in window)) { fetchMap(onReady); return; }
      var io = new IntersectionObserver(function(entries){
        if (!entries.some(function(e){ return e.isIntersecting; })) return;
        io.disconnect();
        fetchMap(onReady);
      }, { rootMargin:'600px 0px' });
      io.observe(host);
    }

    function fetchMap(onReady){
      fetch(host.dataset.mapUrl).then(function(res){
        if (!res.ok) throw new Error('Map request failed: ' + res.status);
        return res.text();
      }).then(function(source){
        var doc = new DOMParser().parseFromString(source, 'image/svg+xml');
        if (doc.querySelector('parsererror')) throw new Error('Map SVG could not be parsed');
        svg = document.importNode(doc.documentElement, true);
        svg.classList.add('worldmap-svg');
        svg.setAttribute('role', 'group');
        svg.setAttribute('aria-label', ariaLabel);
        tip = el('div', 'worldmap-tip'); tip.hidden = true;

        var show = function(e){
          var path = e.currentTarget, row = path.__reach;
          if (!row) return;
          tip.textContent = (path.getAttribute('data-name') || row.name) + ' · ' + fmt(row.count) + ' views · ' + path.__share;
          tip.hidden = false;
          var box = host.getBoundingClientRect(), mark = path.getBoundingClientRect();
          tip.style.left = ((e && Number.isFinite(e.clientX) ? e.clientX - box.left : mark.left - box.left + mark.width / 2)) + 'px';
          tip.style.top = ((e && Number.isFinite(e.clientY) ? e.clientY - box.top : mark.top - box.top)) + 'px';
        };
        var hide = function(){ tip.hidden = true; };
        var pick = function(e){
          var path = e.currentTarget;
          if (!onPick || !path.__reach || !path.classList.contains('wm-pick')) return;
          onPick(path.__reach);
        };
        svg.querySelectorAll('path[data-code]').forEach(function(path){
          path.addEventListener('mouseenter', show);
          path.addEventListener('mousemove', show);
          path.addEventListener('mouseleave', hide);
          path.addEventListener('focus', show);
          path.addEventListener('blur', hide);
          path.addEventListener('click', pick);
          path.addEventListener('keydown', function(e){
            if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') return;
            e.preventDefault();
            pick(e);
          });
        });

        host.replaceChildren(svg, tip);
        var credit = document.getElementById('mapCredit');
        if (credit) credit.hidden = false;
        if (onReady) onReady();
      }).catch(function(){
        var fallback = host.querySelector('.reach-map-fallback');
        if (fallback) fallback.textContent = failText;
      });
    }

    return { load:load, paint:paint, mark:mark, loaded:function(){ return !!svg; } };
  }

  var worldMap = createMap('worldMap',
    'World map of page views by country. Use Tab to inspect countries with recorded views.',
    'The map could not be loaded. The ranked country list remains available.');
  var turkeySnapshotMap = createMap('turkeySnapshotMap',
    'Map of Türkiye showing page views by province for the selected period. Use Tab to inspect provinces with recorded views.',
    'The province map could not be loaded.');

  function renderTurkeySnapshot(key){
    /* The selection, or its newest stretch of days with stored province rows;
       the latest week when no such stretch exists. */
    var rk = newestStoredRun(key, 'covered-tr', ['regions']) || '7d';
    var info = breakdown(rk, 'regions');
    var dates = bounds(rk);
    var rows = (info.exact ? info.rows : []).filter(function(r){
      return r.country_code === 'TR' && r.code && Number(r.count) > 0;
    });
    var nations = breakdown(rk, 'countries');
    var country = nations.rows.find(function(r){ return r.code === 'TR'; });
    var observed = rowTotal(rows), expected = country ? Number(country.count) : 0;
    if (observed > expected) rows = [];
    var partial = rk !== key;
    document.getElementById('turkeySnapshotRange').textContent = (partial ? 'Province data · ' : '') +
      shortDate(dates.start) + ' – ' + shortDate(dates.end) + (DATA.report_timezone ? ' · UTC' : '');
    var host = document.getElementById('reachProvinces');
    host.replaceChildren();
    /* National total as a headline figure above the province ranking. */
    var head = document.getElementById('turkeyTotal');
    head.hidden = !expected;
    if (expected) {
      head.replaceChildren(el('b', null, fmt(expected)),
        el('span', null, (expected === 1 ? 'page view' : 'page views') + ' from Türkiye'
          + (rows.length ? ' · ' + plural(rows.length, 'province') : '')));
    }
    if (rows.length) barList(host, rows.slice(0, 7), { label:'Provinces with the most page views' });
    document.getElementById('turkeySnapshotNote').textContent = (rows.length
      ? 'Province recorded for ' + fmt(observed) + ' of ' + fmt(expected) + ' views from Türkiye.'
      : expected ? plural(expected, 'page view') + ' from Türkiye. Province details are unavailable.'
                 : nations.exact ? 'No page views from Türkiye in this period.'
                 : 'Country details are not yet stored for this period.') +
      (partial ? ' Province details are stored for ' + shortDate(dates.start) + ' – ' + shortDate(dates.end)
                 + ' only, so the map covers that period.' : '');
    turkeySnapshotMap.paint(rows);
  }

  /* ---- reading environment: part-to-whole stacked bars --------------------- */
  var STACKS = [
    { key:'browsers', title:'Browsers' },
    { key:'systems', title:'Operating systems' },
    { key:'sizes', title:'Screen classes' },
    { key:'languages', title:'Browser languages' }
  ];
  var SLOTS = 4; /* four brand hues, then a neutral "Other" */

  /* Colour follows the entity, not its rank in the current range: slots are
     assigned once from the daily all-time ordering, so filtering never repaints. */
  var slotIndex = {};
  STACKS.forEach(function(stack){
    /* Every stored day that carries this dimension, whether or not the
       full history is complete, so colours exist from the first refresh. */
    var stored = DATA.daily_breakdowns || {};
    var days = Object.keys(stored).map(function(d){ return stored[d]; })
      .filter(function(d){ return Array.isArray(d[stack.key]); });
    var rows = (mergeBreakdown(days, stack.key) || [])
      .filter(function(r){ return r.name !== '(unknown)'; });
    slotIndex[stack.key] = {};
    rows.slice(0, SLOTS).forEach(function(r, i){ slotIndex[stack.key][r.name] = i + 1; });
  });

  function renderStacks(key){
    var host = document.getElementById('reachEnvironment');
    var blocks = [];
    STACKS.forEach(function(stack){
      var info = breakdown(key, stack.key);
      if (!info.rows.length) return;
      var sum = info.rows.reduce(function(t, r){ return t + r.count; }, 0);
      if (!sum) return;

      /* Named slots keep their hue; everything else folds into "Other". */
      var named = info.rows.filter(function(r){ return slotIndex[stack.key][r.name]; });
      var rest = info.rows.filter(function(r){ return !slotIndex[stack.key][r.name]; });
      var segments = named.map(function(r){
        return { name:r.name, count:r.count, slot:slotIndex[stack.key][r.name] };
      });
      var otherCount = rest.reduce(function(t, r){ return t + r.count; }, 0);
      if (otherCount) segments.push({ name:'Other', count:otherCount, slot:0 });
      segments.sort(function(a, b){ return b.count - a.count; });

      var wrap = el('section', 'reach-stack');
      var head = el('div', 'reach-stack-head');
      head.appendChild(el('h3', null, stack.title));
      head.appendChild(el('span', 'reach-stack-total', info.expected && sum < info.expected
        ? fmt(sum) + ' of ' + fmt(info.expected) + ' views'
        : fmt(sum) + ' views'));
      wrap.appendChild(head);

      var plot = el('div', 'reach-stack-plot');
      var tip = el('div', 'reach-tip'); tip.hidden = true;
      var showTip = function(seg, s){
        tip.textContent = s.name + ' · ' + (s.count / sum * 100).toFixed(1) + '% · ' + fmt(s.count) + ' views';
        tip.hidden = false;
        var box = plot.getBoundingClientRect(), mark = seg.getBoundingClientRect();
        var x = mark.left - box.left + mark.width / 2;
        var half = tip.getBoundingClientRect().width / 2;
        tip.style.left = Math.min(Math.max(x, half), Math.max(box.width - half, half)) + 'px';
      };
      var hideTip = function(){ tip.hidden = true; };

      var track = el('div', 'reach-stack-track');
      track.setAttribute('role', 'img');
      track.setAttribute('aria-label', stack.title + ': ' + segments.map(function(s){
        return s.name + ' ' + (s.count / sum * 100).toFixed(1) + '%';
      }).join(', '));
      /* The segments used to be buttons: focusable, role="button", each with its own
         label. That made every band a control inside a role="img" container — an
         interactive element the container claims is a picture — and the smallest of
         them was 3.3px wide, far under any usable target. A chart is one thing or the
         other, so this one is the picture: the track carries the whole reading in its
         label and the legend below carries every value in text. What is left on a
         segment is a pointer-only tooltip, which adds nothing a keyboard or screen
         reader user is not already given. */
      segments.forEach(function(s){
        var seg = el('span', 'reach-seg reach-seg-' + s.slot);
        seg.style.setProperty('--reach-share', (s.count / sum * 100).toFixed(3) + '%');
        seg.setAttribute('aria-hidden', 'true');
        seg.addEventListener('mouseenter', function(){ showTip(seg, s); });
        seg.addEventListener('mouseleave', function(){ tip.hidden = true; });
        track.appendChild(seg);
      });
      plot.appendChild(track);
      plot.appendChild(tip);
      wrap.appendChild(plot);
      wrap.__closeTip = hideTip;

      /* The legend carries every value, so nothing is gated behind hover. */
      var legend = el('ul', 'reach-legend');
      segments.forEach(function(s){
        var li = el('li');
        var swatch = el('span', 'reach-swatch reach-seg-' + s.slot);
        swatch.setAttribute('aria-hidden', 'true');
        li.appendChild(swatch);
        li.appendChild(el('span', 'reach-legend-name', s.name));
        li.appendChild(el('span', 'reach-legend-value', (s.count / sum * 100).toFixed(1) + '% · ' + fmt(s.count)));
        legend.appendChild(li);
      });
      wrap.appendChild(legend);
      if (!info.exact) wrap.appendChild(el('p', 'reach-flag', 'Complete daily detail is not stored for this range.'));
      blocks.push(wrap);
    });

    if (!blocks.length) {
      var exact = STACKS.every(function(stack){ return breakdown(key, stack.key).exact; });
      empty(host, exact ? 'No reading-environment data in this range' : 'No environment breakdown available',
        exact ? 'No browser, operating-system, screen-class or language data was recorded in the selected date range.'
              : 'Browser, operating-system and screen-class aggregates will appear after the next successful refresh.');
      return;
    }
    host.replaceChildren.apply(host, blocks);
  }

  /* A tooltip left open by a pointer that never fired mouseleave — a resize, a
     scroll under the cursor — closes on the next click or on Escape. */
  function closeStackTips(){
    document.querySelectorAll('.reach-stack').forEach(function(w){ if (w.__closeTip) w.__closeTip(); });
  }
  document.addEventListener('click', closeStackTips);
  document.addEventListener('keydown', function(e){ if (e.key === 'Escape') closeStackTips(); });
  window.addEventListener('resize', closeStackTips);   /* a placed tip would otherwise drift */

  /* Both plots size their viewBox from the rendered width. */
  var hoursRedraw = null;
  window.addEventListener('resize', function(){
    clearTimeout(hoursRedraw);
    hoursRedraw = setTimeout(function(){ if (lastBounds) renderChart(lastBounds, lastPoints); renderHours(current); }, 150);
  });

  /* ---- date-range picker: presets first, calendar behind the hairline ------ */
  var scope = document.getElementById('reachScope');
  var toolbar = document.getElementById('reachToolbar');
  var pickBtn = document.getElementById('reachRangeBtn');
  var pickValue = document.getElementById('reachRangeValue');
  var pickPop = document.getElementById('reachRangePop');

  /* Presets come from this fixed list rather than the snapshot: totals and
     trends are derived from the daily series, so every one of them is exact
     even before the pipeline has stored a matching breakdown block. */
  var presets = PRESET_ORDER.filter(function(k){
    var spec = WINDOW_SPEC[k];
    /* Never offer a window that reaches back further than the data itself. */
    return spec.days == null || spec.days + spec.offset <= SERIES.length;
  });
  if (presets.indexOf('all') < 0) presets.push('all');

  var current = presets.indexOf('30d') >= 0 ? '30d' : presets[0];
  var viewMonth = null;   /* first day of the month shown in the calendar */
  var pendingDay = null;  /* first click of a range, waiting for the second */
  var calView = 'day';    /* 'day' | 'month' | 'year' */

  var MONTH_FIRST = new Date(Date.UTC(toDate(FIRST).getUTCFullYear(), toDate(FIRST).getUTCMonth(), 1));
  var MONTH_LAST = new Date(Date.UTC(toDate(LAST).getUTCFullYear(), toDate(LAST).getUTCMonth(), 1));

  function monthLabel(d){
    return d.toLocaleDateString('en-GB', { month:'long', year:'numeric', timeZone:'UTC' });
  }
  function shiftMonth(d, by){
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + by, 1));
  }
  function currentLabel(){
    if (current === 'custom' && customRange) {
      return shortDate(customRange.start) + ' – ' + shortDate(customRange.end);
    }
    return WINDOW_LABELS[current] || current;
  }

  function buildPresets(){
    var list = el('div', 'reach-presets');
    list.setAttribute('role', 'group');
    list.setAttribute('aria-label', 'Preset ranges');
    presets.forEach(function(key){
      var row = el('button', 'reach-preset');
      row.type = 'button';
      row.setAttribute('aria-pressed', current === key ? 'true' : 'false');
      var mark = el('span', 'reach-preset-mark', current === key ? '✓' : '');
      mark.setAttribute('aria-hidden', 'true');
      row.appendChild(mark);
      row.appendChild(el('span', null, WINDOW_LABELS[key] || key));
      row.addEventListener('click', function(){
        current = key;
        customRange = null;
        pendingDay = null;
        closePicker(true);
        apply();
      });
      list.appendChild(row);
    });
    return list;
  }

  /* The calendar drills up: days -> months of a year -> years of a decade.
     Clicking a month or a year only navigates; a range is always chosen by
     clicking two days. */
  var YEAR_MIN = toDate(FIRST).getUTCFullYear();
  var YEAR_MAX = toDate(LAST).getUTCFullYear();

  function decadeStart(year){ return Math.floor(year / 10) * 10; }
  function monthHasData(year, month){
    var first = toKey(new Date(Date.UTC(year, month, 1)));
    var last = toKey(new Date(Date.UTC(year, month + 1, 0)));
    return !(last < FIRST || first > LAST);
  }
  function yearHasData(year){ return !(year < YEAR_MIN || year > YEAR_MAX); }

  function buildHead(){
    var head = el('div', 'reach-cal-head');
    var prev = el('button', 'reach-cal-nav is-prev', '‹');
    prev.type = 'button';
    var next = el('button', 'reach-cal-nav is-next', '›');
    next.type = 'button';
    var year = viewMonth.getUTCFullYear();
    var title;

    if (calView === 'day') {
      prev.setAttribute('aria-label', 'Previous month');
      next.setAttribute('aria-label', 'Next month');
      prev.disabled = viewMonth <= MONTH_FIRST;
      next.disabled = viewMonth >= MONTH_LAST;
      prev.addEventListener('click', function(){ viewMonth = shiftMonth(viewMonth, -1); repaintAt('prev'); });
      next.addEventListener('click', function(){ viewMonth = shiftMonth(viewMonth, 1); repaintAt('next'); });
      title = el('button', 'reach-cal-title', monthLabel(viewMonth));
      title.type = 'button';
      title.setAttribute('aria-label', monthLabel(viewMonth) + ' — choose a different month');
      title.addEventListener('click', function(){ calView = 'month'; repaintAt('cell'); });
    } else if (calView === 'month') {
      prev.setAttribute('aria-label', 'Previous year');
      next.setAttribute('aria-label', 'Next year');
      prev.disabled = year <= YEAR_MIN;
      next.disabled = year >= YEAR_MAX;
      prev.addEventListener('click', function(){ viewMonth = shiftMonth(viewMonth, -12); repaintAt('prev'); });
      next.addEventListener('click', function(){ viewMonth = shiftMonth(viewMonth, 12); repaintAt('next'); });
      title = el('button', 'reach-cal-title', String(year));
      title.type = 'button';
      title.setAttribute('aria-label', year + ' — choose a different year');
      title.addEventListener('click', function(){ calView = 'year'; repaintAt('cell'); });
    } else {
      var from = decadeStart(year);
      prev.setAttribute('aria-label', 'Previous decade');
      next.setAttribute('aria-label', 'Next decade');
      prev.disabled = from <= decadeStart(YEAR_MIN);
      next.disabled = from >= decadeStart(YEAR_MAX);
      prev.addEventListener('click', function(){ viewMonth = shiftMonth(viewMonth, -120); repaintAt('prev'); });
      next.addEventListener('click', function(){ viewMonth = shiftMonth(viewMonth, 120); repaintAt('next'); });
      title = el('span', 'reach-cal-title is-static', from + ' – ' + (from + 9));
    }

    head.appendChild(prev); head.appendChild(title); head.appendChild(next);
    return head;
  }

  function buildDayGrid(){
    var frag = document.createDocumentFragment();
    var names = el('div', 'reach-cal-names');
    names.setAttribute('aria-hidden', 'true');
    ['Mo','Tu','We','Th','Fr','Sa','Su'].forEach(function(n){ names.appendChild(el('span', null, n)); });
    frag.appendChild(names);

    var grid = el('div', 'reach-cal-grid');
    grid.setAttribute('role', 'grid');
    grid.setAttribute('aria-label', monthLabel(viewMonth));
    var firstWeekday = (viewMonth.getUTCDay() + 6) % 7;
    for (var pad = 0; pad < firstWeekday; pad++) grid.appendChild(el('span', 'reach-cal-pad'));

    var daysInMonth = new Date(Date.UTC(viewMonth.getUTCFullYear(), viewMonth.getUTCMonth() + 1, 0)).getUTCDate();
    var focusSet = false;
    for (var d = 1; d <= daysInMonth; d++){
      var iso = toKey(new Date(Date.UTC(viewMonth.getUTCFullYear(), viewMonth.getUTCMonth(), d)));
      var cell = el('button', 'reach-cal-day', String(d));
      cell.type = 'button';
      cell.dataset.date = iso;
      cell.setAttribute('role', 'gridcell');
      var outside = iso < FIRST || iso > LAST;
      cell.disabled = outside;
      if (outside) {
        cell.setAttribute('aria-disabled', 'true');
      } else {
        var inRange = customRange && iso >= customRange.start && iso <= customRange.end;
        if (inRange) cell.classList.add('is-in');
        if (customRange && (iso === customRange.start || iso === customRange.end)) cell.classList.add('is-edge');
        if (pendingDay === iso) cell.classList.add('is-edge');
        cell.setAttribute('aria-label', shortDate(iso));
        if (inRange || pendingDay === iso) cell.setAttribute('aria-selected', 'true');
        cell.tabIndex = focusSet ? -1 : 0;
        focusSet = true;
        cell.addEventListener('click', function(){ pickDay(this.dataset.date); });
      }
      grid.appendChild(cell);
    }
    grid.addEventListener('keydown', onCalendarKey);
    frag.appendChild(grid);
    return frag;
  }

  function buildMonthGrid(){
    var year = viewMonth.getUTCFullYear();
    var grid = el('div', 'reach-cal-months');
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', 'Months of ' + year);
    for (var m = 0; m < 12; m++){
      var label = new Date(Date.UTC(year, m, 1)).toLocaleDateString('en-GB', { month:'short', timeZone:'UTC' });
      var cell = el('button', 'reach-cal-cell', label);
      cell.type = 'button';
      cell.dataset.month = m;
      if (!monthHasData(year, m)) {
        cell.disabled = true;
        cell.setAttribute('aria-disabled', 'true');
      } else {
        if (year === viewMonth.getUTCFullYear() && m === viewMonth.getUTCMonth()) cell.classList.add('is-edge');
        cell.addEventListener('click', function(){
          viewMonth = new Date(Date.UTC(year, Number(this.dataset.month), 1));
          calView = 'day';
          repaintAt('cell');
        });
      }
      grid.appendChild(cell);
    }
    return grid;
  }

  function buildYearGrid(){
    var from = decadeStart(viewMonth.getUTCFullYear());
    var grid = el('div', 'reach-cal-years');
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', 'Years ' + from + ' to ' + (from + 9));
    for (var i = 0; i < 10; i++){
      var y = from + i;
      var cell = el('button', 'reach-cal-cell', String(y));
      cell.type = 'button';
      cell.dataset.year = y;
      if (!yearHasData(y)) {
        cell.disabled = true;
        cell.setAttribute('aria-disabled', 'true');
      } else {
        if (y === viewMonth.getUTCFullYear()) cell.classList.add('is-edge');
        cell.addEventListener('click', function(){
          var picked = Number(this.dataset.year);
          var month = picked === viewMonth.getUTCFullYear() ? viewMonth.getUTCMonth() : 0;
          viewMonth = new Date(Date.UTC(picked, month, 1));
          calView = 'month';
          repaintAt('cell');
        });
      }
      grid.appendChild(cell);
    }
    return grid;
  }

  function buildCalendar(){
    var wrap = el('div', 'reach-cal');
    wrap.appendChild(buildHead());
    if (calView === 'day') wrap.appendChild(buildDayGrid());
    else if (calView === 'month') wrap.appendChild(buildMonthGrid());
    else wrap.appendChild(buildYearGrid());

    var hint;
    if (calView !== 'day') {
      hint = calView === 'month' ? 'Choose a month to open its days.' : 'Choose a year to see its months.';
    } else {
      hint = pendingDay ? 'Start ' + shortDate(pendingDay) + ' — now pick the end date.'
                        : 'Pick a start date, then an end date.';
    }
    wrap.appendChild(el('p', 'reach-cal-hint', hint));
    return wrap;
  }

  function onCalendarKey(e){
    var step = { ArrowLeft:-1, ArrowRight:1, ArrowUp:-7, ArrowDown:7 }[e.key];
    if (!step) return;
    var focused = document.activeElement;
    if (!focused || !focused.dataset || !focused.dataset.date) return;
    e.preventDefault();
    var target = toKey(new Date(toDate(focused.dataset.date).getTime() + step * DAY));
    if (target < FIRST || target > LAST) return;
    var targetMonth = new Date(Date.UTC(toDate(target).getUTCFullYear(), toDate(target).getUTCMonth(), 1));
    if (targetMonth.getTime() !== viewMonth.getTime()) { viewMonth = targetMonth; paintPicker(); }
    focusDay(target);
  }

  function focusDay(iso){
    var cell = pickPop.querySelector('.reach-cal-day[data-date="' + iso + '"]');
    if (!cell) return;
    pickPop.querySelectorAll('.reach-cal-day').forEach(function(c){ c.tabIndex = -1; });
    cell.tabIndex = 0;
    cell.focus();
  }

  function pickDay(iso){
    if (!pendingDay) {
      pendingDay = iso;
      paintPicker();
      /* the calendar was drawn again, so the keyboard goes back to the chosen day */
      focusDay(iso);
      return;
    }
    var start = pendingDay <= iso ? pendingDay : iso;
    var end = pendingDay <= iso ? iso : pendingDay;
    pendingDay = null;
    customRange = { start:start, end:end };
    current = 'custom';
    closePicker(true);
    apply();
  }

  function paintPicker(){
    pickPop.replaceChildren(buildPresets(), el('div', 'reach-picker-rule'), buildCalendar());
  }

  /* Drawing the calendar again removes the focused button, so the keyboard goes back to its successor:
     the same arrow, or the marked (else the first usable) cell. An arrow that has reached its end
     hands over to the opposite one, where a repeated Enter cannot pick a date. */
  function repaintAt(what){
    paintPicker();
    var order = what === 'cell' ? [] : ['.reach-cal-nav.is-' + what + ':not(:disabled)', '.reach-cal-nav:not(:disabled)'];
    order.push('.reach-cal-cell.is-edge:not(:disabled)', '.reach-cal-day:not(:disabled), .reach-cal-cell:not(:disabled)');
    for (var i = 0; i < order.length; i++){
      var target = pickPop.querySelector(order[i]);
      if (target) { target.focus(); return; }
    }
  }

  function openPicker(){
    if (!viewMonth) viewMonth = MONTH_LAST;
    calView = 'day';
    paintPicker();
    pickPop.hidden = false;
    pickBtn.setAttribute('aria-expanded', 'true');
    document.addEventListener('mousedown', onOutside, true);
    document.addEventListener('keydown', onEscape, true);
  }
  function closePicker(focusBtn){
    /* Drop a half-finished range so reopening never shows a stale start date. */
    pendingDay = null;
    pickPop.hidden = true;
    pickBtn.setAttribute('aria-expanded', 'false');
    document.removeEventListener('mousedown', onOutside, true);
    document.removeEventListener('keydown', onEscape, true);
    if (focusBtn) pickBtn.focus();
  }
  function onOutside(e){
    if (!pickPop.contains(e.target) && e.target !== pickBtn && !pickBtn.contains(e.target)) closePicker(false);
  }
  function onEscape(e){
    if (e.key === 'Escape') closePicker(true);
  }

  pickBtn.addEventListener('click', function(){
    if (pickPop.hidden) openPicker(); else closePicker(true);
  });

  var modeGroup = document.getElementById('reachChartMode');
  modeGroup.addEventListener('click', function(e){
    var btn = e.target.closest('button[data-mode]');
    if (!btn || btn.dataset.mode === chartMode) return;
    chartMode = btn.dataset.mode;
    modeGroup.querySelectorAll('button[data-mode]').forEach(function(b){
      b.setAttribute('aria-pressed', b.dataset.mode === chartMode ? 'true' : 'false');
    });
    if (lastBounds) renderChart(lastBounds, lastPoints);
  });

  function apply(){
    var b = bounds(current);
    var points = slice(b.start, b.end);
    lastBounds = b; lastPoints = points;
    pickValue.textContent = currentLabel();
    scope.textContent = (b.start === b.end ? shortDate(b.start) : shortDate(b.start) + ' – ' + shortDate(b.end))
      + ' · ' + plural(points.length, 'day') + (DATA.report_timezone ? ' · UTC' : '');
    renderMetrics(b, points);
    renderChart(b, points);
    renderPages(current);
    /* Detail panels use the selection, or its newest fully stored stretch. */
    var dk = detailKey(current);
    var flag = document.getElementById('reachPending');
    flag.hidden = dk === current;
    flag.classList.toggle('is-blocked', !dk);
    flag.textContent = dk ? 'Location, referral and browser details are complete for '
        + shortDate(bounds(dk).start) + ' – ' + shortDate(bounds(dk).end)
        + ' only, the latest such period in this selection. Those panels cover it; totals, trends and pages cover the full range.'
      : 'Country, referral and browser breakdowns are unavailable until all selected days have been verified.';
    ['discovery','environment'].forEach(function(name){
      document.querySelector('.reach-' + name).hidden = !dk;
    });
    var detailUnit = dk && dk !== current
      ? shortDate(bounds(dk).start) + ' – ' + shortDate(bounds(dk).end) : '';
    document.getElementById('discoveryRange').textContent = detailUnit;
    document.getElementById('environmentRange').textContent = detailUnit || 'Share of recorded data';
    renderCountries(current);
    renderReferrers(dk || current);
    renderStacks(dk || current);
    renderEvents(current);
    renderHours(current);
    renderTrails(b);
    renderTurkeySnapshot(current);
  }

  toolbar.hidden = false;
  apply();
  worldMap.load(function(){ renderCountries(current); });
  turkeySnapshotMap.load(function(){ renderTurkeySnapshot(current); });
})();
