/* Publication data — sourced from data/publications.yml, injected by publications.astro.
   The list above is rendered from the same file at build time; this copy exists only
   for the counts and the two charts, which need the whole set regardless of what
   the current filter shows. */
var PUBS = __PUBS__;

(function(){
  var $ = function(s){return document.querySelector(s);};
  var $$ = function(s){return Array.prototype.slice.call(document.querySelectorAll(s));};

  var state = {type:"all", year:"all", q:"all"};
  var nq = function(q){return PUBS.filter(function(p){return p.type === "journal" && p.q === q;}).length;};

  /* Quartile distribution — clickable rows that drive the quartile filter. */
  var qCounts = {Q1: nq("Q1"), Q2: nq("Q2"), Q3: nq("Q3")};
  (function(){
    var qmax = Math.max(qCounts.Q1, qCounts.Q2, qCounts.Q3) || 1;
    var rows = ["Q1", "Q2", "Q3"].map(function(q){
      var c = qCounts[q];
      var w = c ? c / qmax * 100 : 0;
      return '<button type="button" class="qrow" data-q="' + q + '" aria-pressed="false" ' +
        'aria-label="' + q + ' journal articles: ' + c + '. Filter to ' + q + '.">' +
        '<span class="ql">' + q + '</span>' +
        '<span class="qtrack"><span class="qbar ' + q.toLowerCase() + '" style="width:' + w + '%"></span></span>' +
        '<span class="qn">' + c + '</span></button>';
    }).join("");
    $("#qChart").innerHTML = rows + '<div class="sr-only" id="qCap">Journal articles by quartile</div>';
  })();

  /* Publications per year — clickable bars that drive the year filter. */
  var yearCounts = {}, yMeta = {};
  (function(){
    var years = PUBS.map(function(p){return p.year;});
    var y0 = Math.min.apply(null, years), y1 = Math.max.apply(null, years), y;
    for (y = y0; y <= y1; y++) yearCounts[y] = 0;
    years.forEach(function(yy){yearCounts[yy]++;});
    yMeta.y0 = y0; yMeta.y1 = y1;
    yMeta.max = Math.max.apply(null, Object.keys(yearCounts).map(function(k){return yearCounts[k];}));
    yMeta.cum = [];
    var run = 0;
    for (y = y0; y <= y1; y++){ run += yearCounts[y]; yMeta.cum.push(run); }
  })();

  /* Shared bar geometry for both per-year charts. o.pick marks the bars as filter
     controls; without it they are plain marks with a hover title only. o.title overrides
     the tooltip text, and o.sparse labels only every other bar (plus the last) so wide
     running totals do not collide. */
  function barsSVG(W, y0, y1, valueOf, max, o){
    var nb = y1 - y0 + 1, y;
    var LT = 17, plotH = 60, base = LT + plotH, H = base + 21;
    var inset = 7, pitch = (W - inset * 2) / nb, gap = Math.max(4, Math.min(18, pitch * 0.3)), bw = pitch - gap;
    var body = '<line class="axline" x1="0" y1="' + base + '" x2="' + W + '" y2="' + base + '"/>';
    for (y = y0; y <= y1; y++){
      var c = valueOf(y), i = y - y0, edge = ((i % 2 === 0 && y < y1 - 1) || y === y1);
      var h = c ? Math.max(3, Math.round(c / max * plotH)) : 1.5;
      var cx = inset + i * pitch + pitch / 2, x = (cx - bw / 2).toFixed(1), top = base - h;
      var lab = y + ": " + c + " " + o.noun + (c === 1 ? "" : "s");
      var hit = o.pick
        ? ' data-year="' + y + '" tabindex="0" role="button" aria-pressed="false" aria-label="' +
          lab + '. Filter to this year."'
        : "";
      var hi = c === max;
      body += '<rect class="bar' + (hi ? " hi" : "") + '"' + hit + ' x="' + x +
        '" y="' + top + '" width="' + bw.toFixed(1) + '" height="' + h + '"><title>' +
        (o.title ? o.title(y, c) : lab) + '</title></rect>';
      if ((!o.sparse && pitch >= 21) || edge){
        body += '<text class="blab' + (hi ? " hi" : "") + '" x="' + cx.toFixed(1) +
          '" y="' + (top - 3) + '" text-anchor="middle">' + c.toLocaleString("en-US") + '</text>';
      }
      if (edge){
        body += '<line class="axtick" x1="' + cx.toFixed(1) + '" y1="' + base +
          '" x2="' + cx.toFixed(1) + '" y2="' + (base + 3) + '"/>';
        body += '<text class="axyr" x="' + cx.toFixed(1) + '" y="' + (H - 3) +
          '" text-anchor="middle">' + y + '</text>';
      }
    }
    return '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + " " + H +
      '" role="' + (o.pick ? "group" : "img") + '" aria-label="' + o.aria + '">' + body + '</svg>';
  }

  function fmt(v){ return v.toLocaleString("en-US"); }
  /* Per-year / cumulative switch shared by both charts. */
  function segHTML(label, cum){
    return '<div class="chartseg" role="group" aria-label="' + label + '">' +
      '<button type="button" data-mode="year" aria-pressed="' + String(!cum) + '">Per year</button>' +
      '<button type="button" data-mode="cum" aria-pressed="' + String(cum) + '">Cumulative</button>' +
      '</div>';
  }

  /* Draw (or redraw) the year chart to fill the given pixel width. Only the per-year bars
     drive the filter — a cumulative bar spans every year up to it, so there is no single
     year to select. */
  var pubMode = "year";
  function drawYearChart(W){
    var cum = pubMode === "cum", total = yMeta.cum[yMeta.cum.length - 1];
    var svg = cum
      ? barsSVG(W, yMeta.y0, yMeta.y1, function(y){return yMeta.cum[y - yMeta.y0];}, total,
          {pick:false, noun:"publication", sparse:true,
           title:function(y, c){return "Through " + y + ": " + c + " publications";},
           aria:"Cumulative publications through each year, " + yMeta.y0 + " to " + yMeta.y1 +
                ", ending at " + total + "."})
      : barsSVG(W, yMeta.y0, yMeta.y1, function(y){return yearCounts[y];}, yMeta.max,
          {pick:true, noun:"publication",
           aria:"Publications per year, " + yMeta.y0 + " to " + yMeta.y1 +
                ". Select a bar to filter."});
    /* Kept so paintCharts can restore it when the year filter is cleared. */
    yMeta.capHTML = "Publications" +
      (cum ? ' <span class="capnote">· ' + total + ' total</span>' : "");
    $("#yearChart").classList.toggle("static", cum);
    $("#yearChart").innerHTML =
      '<div class="capline"><div class="sr-only" id="yearCap">' + yMeta.capHTML + '</div>' +
      segHTML("Publication chart scale", cum) + '</div>' + svg;
  }
  var lastYW = Math.round($("#yearChart").clientWidth) || 480;
  drawYearChart(lastYW);

  /* Citations per year — Google Scholar's own profile histogram, verbatim. It is a
     sliding window and its last year is still accruing, so the bars are read-only:
     the year filter above works on publication year, which is a different quantity. */
  var CITES = __CITES__ || [];
  var citeHost = $("#citeChart"), lastCW = 0, cMeta = {};
  (function(){
    if (!citeHost || !CITES.length) return;
    var i, sum = 0;
    cMeta.y0 = CITES[0].year;
    cMeta.y1 = CITES[CITES.length - 1].year;
    cMeta.byYear = {};
    for (i = 0; i < CITES.length; i++){
      cMeta.byYear[CITES[i].year] = CITES[i].citations;
      sum += CITES[i].citations;
    }
    cMeta.max = Math.max.apply(null, CITES.map(function(d){return d.citations;})) || 1;
    /* Scholar's histogram is a sliding window, so it can start above zero. The running
       total is offset by the citations earned before the window, which is what the
       profile total minus the window sum leaves. If the two disagree the other way, the
       offset is dropped and the line shows the window's own running total. */
    var offset = __CITATIONS__ - sum;
    cMeta.pre = offset > 0 ? offset : 0;
    cMeta.cum = [];
    var run = cMeta.pre;
    for (i = 0; i < CITES.length; i++){ run += CITES[i].citations; cMeta.cum.push(run); }
  })();
  var citeMode = "year";
  function drawCiteChart(W){
    var cum = citeMode === "cum", total = cMeta.cum[cMeta.cum.length - 1];
    var svg = cum
      ? barsSVG(W, cMeta.y0, cMeta.y1, function(y){return cMeta.cum[y - cMeta.y0];}, total,
          {pick:false, noun:"citation", sparse:true,
           title:function(y, c){return "Through " + y + ": " + fmt(c) + " citations";},
           aria:"Cumulative citations through each year, " + cMeta.y0 + " to " + cMeta.y1 +
                ", ending at " + fmt(total) + "."})
      : barsSVG(W, cMeta.y0, cMeta.y1, function(y){return cMeta.byYear[y] || 0;}, cMeta.max,
          {pick:false, noun:"citation",
           title:function(y, c){return y + ": " + c + " citations · " +
             fmt(cMeta.cum[y - cMeta.y0]) + " cumulative";},
           aria:"Citations per year from Google Scholar, " + cMeta.y0 + " to " + cMeta.y1 + "."});
    citeHost.innerHTML =
      '<div class="capline"><div class="sr-only">Citations' +
      (cum ? ' <span class="capnote">· ' + fmt(total) + ' total</span>' : "") +
      '</div>' + segHTML("Citation chart scale", cum) + '</div>' + svg;
  }
  if (citeHost && CITES.length){
    lastCW = Math.round(citeHost.clientWidth) || 480;
    drawCiteChart(lastCW);
    citeHost.addEventListener("click", function(e){
      var b = e.target.closest(".chartseg button");
      if (!b || b.dataset.mode === citeMode) return;
      citeMode = b.dataset.mode;
      drawCiteChart(lastCW);
      citeHost.querySelector('.chartseg button[data-mode="' + citeMode + '"]').focus();
    });
  }

  var yearSel = $("#yearSel"), qSel = $("#qSel");
  var uniqueYears = PUBS.map(function(p){return p.year;}).filter(function(v,i,a){return a.indexOf(v)===i;}).sort(function(a,b){return b - a;});
  uniqueYears.forEach(function(yy){
    var o = document.createElement("option");
    o.value = yy; o.textContent = yy; yearSel.appendChild(o);
  });

  function match(p){
    if (state.type !== "all" && p.type !== state.type) return false;
    if (state.year !== "all" && p.year !== Number(state.year)) return false;
    if (state.q !== "all" && p.q !== state.q) return false;
    return true;
  }
  /* The list itself is rendered by Astro, above. Filtering only toggles what is
     already in the document: an entry is hidden, never destroyed and rebuilt, so
     the outbound-click bindings survive and the record stays in the markup. */
  function render(){
    var shown = 0, groups = 0;
    $$("#pubGroups .pubgroup").forEach(function(g){
      var count = 0, prev = null;
      $$('#pubGroups .pubgroup[data-group="' + g.dataset.group + '"] li.pub').forEach(function(li){
        var on = match({type: li.dataset.type, year: Number(li.dataset.year), q: li.dataset.q || null});
        li.hidden = !on;
        /* A year that repeats the row above it steps back. */
        if (on){ count += 1; li.classList.toggle("sameyear", li.dataset.year === prev); prev = li.dataset.year; }
      });
      g.hidden = count === 0;
      g.querySelector(".count").textContent = count;
      shown += count;
      if (count) groups += 1;
      /* The table of contents follows the sections it points at, and disappears
         once a filter leaves a single group — a one-entry list navigates nothing. */
      var tocItem = document.getElementById("toc-" + g.dataset.group);
      if (tocItem) tocItem.hidden = count === 0;
    });
    $("#pubToc").hidden = groups < 2;

    $("#pubEmpty").hidden = shown !== 0;
    $("#pubCount").textContent = "Showing " + shown + " of " + PUBS.length;
    var isDefault = state.type === "all" && state.year === "all" && state.q === "all";
    $("#resetBtn").disabled = isDefault;
  }
  /* The quartile whose chart row is selected: only when the list shows what the row counts. */
  function chartQ(){ return state.type === "journal" && state.year === "all" ? state.q : "all"; }
  /* Repaint every control (selects, segment, charts) from the current state, then render. */
  function paintCharts(){
    /* Cumulative bars carry no single year, so the selection highlight and the
       year caption only apply in per-year mode. */
    var sel = pubMode === "year" && state.year !== "all";
    var svg = $("#yearChart svg");
    if (svg) svg.classList.toggle("hasSel", sel);
    $$("#yearChart .bar").forEach(function(b){
      var on = sel && b.dataset.year === String(state.year);
      b.classList.toggle("sel", on);
      b.setAttribute("aria-pressed", String(on));
    });
    var yCap = $("#yearCap");
    if (yCap){
      if (sel){
        var yc = yearCounts[state.year] || 0;
        yCap.textContent = state.year + " · " + yc + " publication" + (yc === 1 ? "" : "s");
      } else yCap.innerHTML = yMeta.capHTML;
    }
    var cq = chartQ();
    var qc = $("#qChart");
    if (qc) qc.classList.toggle("hasSel", cq !== "all");
    $$("#qChart .qrow").forEach(function(r){
      var on = cq !== "all" && r.dataset.q === cq;
      r.classList.toggle("sel", on);
      r.setAttribute("aria-pressed", String(on));
    });
    var qCap = $("#qCap");
    if (qCap){
      if (cq !== "all"){
        var qn = qCounts[cq] || 0;
        qCap.textContent = cq + " · " + qn + " journal article" + (qn === 1 ? "" : "s");
      } else qCap.textContent = "Journal articles by quartile";
    }
  }
  function sync(){
    yearSel.value = state.year;
    qSel.value = state.q;
    $$("#typeSeg button").forEach(function(x){x.setAttribute("aria-pressed", String(x.dataset.type === state.type));});
    paintCharts();
    render();
    /* Not yet defined at the first call, so only a filter brings the rows down again. */
    if (window.embedRows) window.embedRows();
  }

  $$("#typeSeg button").forEach(function(b){b.addEventListener("click", function(){
    state.type = b.dataset.type; sync();
  });});
  yearSel.addEventListener("change", function(){ state.year = yearSel.value; sync(); });
  qSel.addEventListener("change", function(){ state.q = qSel.value; sync(); });

  function pickYear(y){ state.year = (String(state.year) === String(y)) ? "all" : String(y); sync(); }
  $("#yearChart").addEventListener("click", function(e){
    var s = e.target.closest(".chartseg button");
    if (s){
      if (s.dataset.mode === pubMode) return;
      pubMode = s.dataset.mode;
      drawYearChart(lastYW);
      paintCharts();
      $('#yearChart .chartseg button[data-mode="' + pubMode + '"]').focus();
      return;
    }
    var b = e.target.closest(".bar");
    if (b && b.dataset.year) pickYear(b.dataset.year);
  });
  $("#yearChart").addEventListener("keydown", function(e){
    if (e.key !== "Enter" && e.key !== " ") return;
    var b = e.target.closest(".bar");
    if (!b || !b.dataset.year) return;
    e.preventDefault(); pickYear(b.dataset.year);
  });
  $("#qChart").addEventListener("click", function(e){
    var r = e.target.closest(".qrow"); if (!r) return;
    var off = chartQ() === r.dataset.q;
    /* The chart counts the journal articles of every year, so a row selects exactly those. */
    state.year = "all"; state.type = off ? "all" : "journal"; state.q = off ? "all" : r.dataset.q; sync();
  });

  window.resetFilters = function(){
    state.type = "all"; state.year = "all"; state.q = "all"; sync();
    /* Both reset controls become disabled or hidden. */
    $('#typeSeg button[data-type="all"]').focus();
  };
  $("#resetBtn").addEventListener("click", window.resetFilters);
  /* The empty-state button clears the filters too (wired here, not with an inline onclick) */
  var emptyReset = $("#emptyResetBtn");
  if (emptyReset) emptyReset.addEventListener("click", window.resetFilters);

  if (window.ResizeObserver){
    var ro = new ResizeObserver(function(){
      var w = Math.round($("#yearChart").clientWidth);
      if (w && w !== lastYW){ lastYW = w; drawYearChart(w); paintCharts(); }
    });
    ro.observe($("#yearChart"));
    if (citeHost && CITES.length){
      var cro = new ResizeObserver(function(){
        var w = Math.round(citeHost.clientWidth);
        if (w && w !== lastCW){ lastCW = w; drawCiteChart(w); }
      });
      cro.observe(citeHost);
    }
  }
  sync();
})();
