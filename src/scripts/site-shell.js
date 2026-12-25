  (function(){
    var root=document.documentElement;
    var tBtn=document.getElementById('themeToggle');
    /* The control is a two-state toggle, so it reports that state rather than a
       static "switch color theme": aria-pressed says which theme is on, and the
       label names the theme the next press would bring. The markup ships the
       dark-theme wording, so the state is re-derived on load after a stored
       reader preference may have overridden the site default. */
    var themeState=function(theme){
      tBtn.setAttribute('aria-pressed',theme==='dark'?'true':'false');
      tBtn.setAttribute('aria-label',theme==='dark'?'Switch to light theme':'Switch to dark theme');
    };
    var currentTheme=function(){
      return root.getAttribute('data-theme')||'dark';
    };
    themeState(currentTheme());
    tBtn.addEventListener('click',function(){
      var next=currentTheme()==='dark'?'light':'dark';
      root.setAttribute('data-theme',next);
      themeState(next);
      try{localStorage.setItem('hy-theme',next);}catch(e){}
    });
    var navToggle=document.getElementById('navToggle'),nav=document.getElementById('primaryNav');
    navToggle.addEventListener('click',function(){
      var open=nav.classList.toggle('open');
      navToggle.setAttribute('aria-expanded',String(open));
    });
    document.addEventListener('keydown',function(event){
      if(event.key!=='Escape'||!nav.classList.contains('open'))return;
      nav.classList.remove('open');
      navToggle.setAttribute('aria-expanded','false');
      navToggle.focus();
    });
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){
      document.querySelectorAll('video[autoplay]').forEach(function(v){v.removeAttribute('autoplay');v.pause();});
    }
    /* Table-of-contents highlight. The reading position is derived from where the
       headings sit, not from an intersection band: publication groups are long
       enough that no heading is inside a narrow band for most of a scroll, which
       left the highlight stuck on whichever section was crossed last. Exposed as
       a function because the publications list rebuilds its sections on every
       filter change. */
    var tocDetach=null;
    window.initTocHighlight=function(){
      if(tocDetach){tocDetach();tocDetach=null;}
      var tocLinks=Array.prototype.slice.call(document.querySelectorAll('.cvtoc a'));
      var pairs=[];
      tocLinks.forEach(function(a){
        var sec=document.getElementById(a.getAttribute('href').slice(1));
        if(sec)pairs.push({a:a,sec:sec});
      });
      if(!pairs.length)return;
      var queued=0;
      function mark(){
        queued=0;
        var line=window.innerHeight*0.28, cur=pairs[0].sec.id==='cv-summary' ? pairs[0] : null;
        pairs.forEach(function(p){
          if(p.sec.getBoundingClientRect().top<=line)cur=p;
        });
        /* The last sections can be short enough that the reading line never
           reaches them, so the end of the page claims the final entry. */
        if(window.innerHeight+window.scrollY>=document.documentElement.scrollHeight-2)
          cur=pairs[pairs.length-1];
        pairs.forEach(function(p){
          p.a.classList.toggle('current',p===cur);
          if(p===cur)p.a.setAttribute('aria-current','location');
          else p.a.removeAttribute('aria-current');
        });
      }
      function onScroll(){
        if(!queued)queued=requestAnimationFrame(mark);
      }
      window.addEventListener('scroll',onScroll,{passive:true});
      window.addEventListener('resize',onScroll);
      tocDetach=function(){
        window.removeEventListener('scroll',onScroll);
        window.removeEventListener('resize',onScroll);
        if(queued)cancelAnimationFrame(queued);
      };
      mark();
    };
    window.initTocHighlight();
    /* Metric tiles count up from zero on load. Any prefix or suffix around the
       digits ("40+") is preserved, and the run ends on the value the page rendered. */
    if(document.documentElement.hasAttribute('data-statcount')){
      var runs=[];
      document.querySelectorAll('.stat b, .kpi-strip dd').forEach(function(el){
        var m=/^(\D*)([\d,]+)(\D*)$/.exec(el.textContent.trim());
        if(!m)return;
        var target=parseInt(m[2].replace(/,/g,''),10);
        if(!target)return;
        runs.push({el:el,pre:m[1],post:m[3],target:target,grouped:m[2].indexOf(',')>-1});
      });
      var draw=function(r,v){
        r.el.textContent=r.pre+(r.grouped?v.toLocaleString('en-US'):String(v))+r.post;
      };
      runs.forEach(function(r){draw(r,0);});
      document.documentElement.removeAttribute('data-statcount');
      var t0=null;
      var step=function(ts){
        if(t0===null)t0=ts;
        var p=Math.min(1,(ts-t0)/1100),e=1-Math.pow(1-p,3);
        runs.forEach(function(r){draw(r,Math.round(r.target*e));});
        if(p<1)requestAnimationFrame(step);
      };
      if(runs.length)requestAnimationFrame(step);
    }
  })();
