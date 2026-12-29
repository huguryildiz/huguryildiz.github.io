/*
 * Moves the relief above the footer like a slow swell. It starts from the still
 * picture (public/assets/images/footer/), which stays without
 * scripting. With reduced motion it draws one picture at rest. scripts/build_footer_relief.py writes PROFILES and SHAPE.
 */
(function(){
  'use strict';
  var PROFILES='foqZp7S9wcC7tKujm5aUlpujrbjDzdXa2tXLvq+gk4iBe3d1dXl+hYuNioByYU8/MionKCwyOkJMV2NudnyAg4WJjZGVmJuhqrbE0Nrf4N7baXaGlqa0vcLDwsC+vr7AxMnP19/o8Pb49u7i0b6snZKLh4eJjpScpKmqpJiGcVtHNikhHR0gJi46SFdoeIaUoay3v8PDwb68vsTL0tbX1dHMXWp5i52uu8XLztHU1tnc3+Lm6vD1+/7//PTo18WzpJqUlJedpKy1vMDAuayZgmtUQC4gFhAPEhklNEdbcIacscTT3uLg2tLLx8bHyMjFwr24VWJxg5Wnt8PL0dXY2tvc3Nze4OTo6+3u7Ofe0sO1qaGen6SqsrrCyMzMxrqplH5nUDsoFwsEAwgSITNJYXqVr8fa5+zr5NrQyMO+u7axrKejT1tqe42erbjBxsnKycbCv72+wMPGyczOz87Lxr62rqmnqayxt7zBxsnKx7+yoo96ZE03IhEGAAEIFSY6UWuGobrO3eTk39jPxr62rqafmZSRSVZkdYaVoquxtLWyrqegmpeXmZyfoqaprrO3urq4tbOxsbGysrO0t7q8vbqzqZuKdmFLNSMVDQsOFyQ1SV93j6W3xc3Qz8vFvrWroJaOh4OASFVkdYWTnaSoqaeim5KIgHx6enx+gYSKkpymr7a6u7q4tbGspqKfn6Glqauqpp6Sg3FdSzotJCEiJy87Sltuf4+cpq2ytbWzrqWbj4R7dXBuT1xre4uZo6qurqulm5CFe3RvbWtqam1zfYqYprG4vL26ta2jmI+IhYaKkJWZm5iRhnhpWk1DPTk5O0BJU19rdn6Eio+Ump2em5OIfHFnYVxaXGh2hpalsrvAwr63q56RhXtzbGZhXl9lbnyMm6mzury6tKqcjoB2cXByd36EiImGf3RoXFNNSklJS1BWX2hvdHd4eXyCiI6Rjod7bmJYUU1KbXeDkaCxwM3V2NXMwLChk4Z7cWhgW1pdZnOCkqGut7y8t6ydjHxvZ2NjZWpvdHZ1b2VaUEpHSEpOU1lhanN5fHx6eXyBiZCTkIh7bF9UTEdEfIOLl6W1xtXg5OLZzLysnZCEeW9mX1xdZG99jZyqtr7BvbSlk4J0aWJfXl5hY2RhWU9EOjU1OkFJU11pdH+GioqJio2UnKOmopiJeWpdVE5KhIeMlaCvwM/b4N/Xy72vopeNg3pxamVkaHB9jJyruMLIx7+yopGCdmxlYF1bWVdRRzotIx8hKTVDUmFwf4yVm56goqiwucDBvLGgjn5vZV5Z';
  var SHAPE={"rows":12,"side":81,"width":2400,"height":180,"base":[96.0,190.0],"rise":[94.0,60.0]};

  var footer=document.querySelector('footer.site'),canvas=footer&&footer.querySelector('.frelief');
  var ctx=canvas&&canvas.getContext('2d');
  if(!ctx||!window.IntersectionObserver)return;
  var still=matchMedia('(prefers-reduced-motion: reduce)');
  var bytes=Uint8Array.from(atob(PROFILES),function(c){return c.charCodeAt(0);});
  var ROOM=1.25;          /* the canvas is taller than the still picture, so crests have room */
  var FRAME=1000/30;      /* the swell is slow, 30 pictures a second are enough */
  var visible=false,queued=0,last=0,time=0,land,page,line,width,height,ratio;

  /* stored height of one profile, 0 to 1, by a Catmull-Rom curve */
  function stored(k,u){
    u=Math.max(0,Math.min(SHAPE.side-1,u));
    var i=Math.min(SHAPE.side-2,Math.floor(u)),t=u-i,row=k*SHAPE.side;
    var a=bytes[row+Math.max(0,i-1)],b=bytes[row+i],c=bytes[row+i+1],d=bytes[row+Math.min(SHAPE.side-1,i+2)];
    return (b+0.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a))))/255;
  }

  /* a CSS colour as [red, green, blue] */
  function rgb(color){
    ctx.fillStyle='#000';ctx.fillStyle=color;
    var hex=ctx.fillStyle;
    return [1,3,5].map(function(i){return parseInt(hex.slice(i,i+2),16);});
  }
  function mix(a,b,t){return a.map(function(v,i){return v+(b[i]-v)*t;});}
  function css(c,alpha){return 'rgba('+c.map(Math.round).join(',')+','+alpha+')';}

  /* size and theme colours, read again only when they change */
  function measure(){
    var style=getComputedStyle(footer);
    ratio=Math.min(window.devicePixelRatio||1,2);
    width=canvas.clientWidth;height=canvas.clientHeight;
    canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
    land=rgb(style.backgroundColor);
    page=rgb(style.getPropertyValue('--bg').trim());
    line=rgb(style.getPropertyValue('--cc-net').trim());
  }

  function draw(){
    var tall=height/ROOM,scale=tall/SHAPE.height;
    /* same place as the still picture: centred, never narrower than the page */
    var wide=Math.max(width,tall*SHAPE.width/SHAPE.height),left=(width-wide)/2;
    var grow=Math.min(1,time/4);grow=grow*grow*(3-2*grow);
    ctx.setTransform(ratio,0,0,ratio,0,0);
    ctx.clearRect(0,0,width,height);
    ctx.lineJoin='round';
    /* from the back to the front: each profile covers the ones behind it */
    for(var k=0;k<SHAPE.rows;k++){
      var t=k/(SHAPE.rows-1);
      var base=SHAPE.base[0]+(SHAPE.base[1]-SHAPE.base[0])*t;
      var rise=SHAPE.rise[0]+(SHAPE.rise[1]-SHAPE.rise[0])*t;
      var crest=new Path2D(),body,top=Infinity,low=-Infinity;
      for(var x=-6;x<=width+6;x+=6){
        var p=(x-left)/wide*SHAPE.width;
        /* two long swells; the phase changes little from row to row, so neighbours move together */
        var lean=grow*40*Math.sin(p*0.0026+k*0.10-time*0.32);
        var swell=grow*(0.110*Math.sin(p*0.0068-k*0.17-time*0.55)
          +0.045*Math.sin(p*0.0125+k*0.13-time*0.80));
        var y=height-tall+scale*(base-rise*(stored(k,(p+lean)/SHAPE.width*(SHAPE.side-1))+swell));
        top=Math.min(top,y);low=Math.max(low,y);
        if(x<0)crest.moveTo(x,y);else crest.lineTo(x,y);
      }
      body=new Path2D(crest);
      body.lineTo(width+6,height+2);body.lineTo(-6,height+2);body.closePath();
      /* far water is close to the page colour, near water to the footer; the crests catch some light */
      var tone=mix(page,land,0.25+0.75*t),fill=ctx.createLinearGradient(0,top,0,height);
      fill.addColorStop(0,css(mix(tone,line,0.05+0.15*(1-t)),1));
      fill.addColorStop(0.6,css(tone,1));
      fill.addColorStop(1,css(land,1));
      ctx.fillStyle=fill;ctx.fill(body);
      /* a line is bright on its crests and thin in its troughs */
      var alpha=0.9*Math.pow(1-t,1.5)+0.1,ink=ctx.createLinearGradient(0,top,0,low+1);
      ink.addColorStop(0,css(line,alpha));
      ink.addColorStop(1,css(line,alpha*0.3));
      ctx.lineWidth=k?0.9:1.4;
      ctx.strokeStyle=ink;ctx.stroke(crest);
    }
  }

  function step(now){
    queued=requestAnimationFrame(step);
    if(now-last<FRAME-2)return;
    /* a pause does not make the water jump */
    time+=Math.min(0.1,(now-last)/1000);
    last=now;
    draw();
  }

  function sync(){
    cancelAnimationFrame(queued);queued=0;
    /* the still picture leaves only after the first drawn frame */
    if(!visible||document.hidden)return;
    /* with reduced motion the picture is drawn once, at rest */
    if(still.matches)time=0;
    measure();draw();
    footer.classList.add('is-drawn');
    if(still.matches)return;
    last=performance.now();
    queued=requestAnimationFrame(step);
  }

  new IntersectionObserver(function(entries){
    visible=entries[entries.length-1].isIntersecting;sync();
  },{rootMargin:'150px'}).observe(canvas);
  document.addEventListener('visibilitychange',sync);
  still.addEventListener('change',sync);
  addEventListener('resize',sync);
  new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
})();
