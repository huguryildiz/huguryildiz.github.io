/*
 * Interior topographic background for huguryildiz.com.
 * Visual direction adapted from Radiant's "Topographic Contour Map":
 * https://github.com/pbakaus/radiant
 *
 * Radiant is MIT licensed.
 * Copyright (c) 2025 Paul Bakaus
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 * The above copyright notice and this permission notice shall be included in
 * all copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND.
 */
(function(){
  'use strict';

  /* The same file runs as the worker and as its small DOM controller.
     Keep the expensive noise table and raster loop out of the UI thread. */
  if(typeof document!=='undefined'){
    var canvas=document.querySelector('.topographic-bg');
    if(!canvas)return;
    var source=document.currentScript.src;
    var motion=matchMedia('(prefers-reduced-motion: reduce)');
    var record=document.getElementById('home-record');
    var visible=!record,worker=null,queued=0;
    function sync(){
      queued=0;
      if(!visible||document.hidden){
        if(worker)worker.postMessage({pause:true});
        return;
      }
      var scale=window.innerWidth<680?0.42:0.5;
      var state={
        width:Math.max(1,Math.ceil(window.innerWidth*scale)),
        height:Math.max(1,Math.ceil((window.innerHeight-64)*scale)),
        rgb:getComputedStyle(canvas).color.match(/\d+/g).slice(0,3).map(Number),
        animate:!canvas.hasAttribute('data-static')&&!motion.matches
      };
      if(!worker&&canvas.transferControlToOffscreen&&window.Worker){
        try{
          worker=new Worker(source);
          state.canvas=canvas.transferControlToOffscreen();
          worker.postMessage(state,[state.canvas]);
          return;
        }catch(error){
          if(worker)worker.terminate();
          worker=null;
        }
      }
      if(worker){worker.postMessage(state);return;}
      /* Static, lower-resolution fallback for browsers without canvas workers. */
      state.width=Math.ceil(state.width/2);
      state.height=Math.ceil(state.height/2);
      state.canvas=canvas;
      state.animate=false;
      render(state);
    }
    function schedule(){
      if(!queued)queued=requestAnimationFrame(sync);
    }
    if(record&&window.IntersectionObserver){
      new IntersectionObserver(function(entries){
        visible=entries[0].isIntersecting;
        schedule();
      }).observe(record);
    }else{visible=true;schedule();}
    window.addEventListener('resize',schedule,{passive:true});
    document.addEventListener('visibilitychange',schedule);
    if(motion.addEventListener)motion.addEventListener('change',schedule);
    else motion.addListener(schedule);
    new MutationObserver(schedule).observe(document.documentElement,{
      attributes:true,attributeFilter:['data-theme']
    });
  }else{
    self.onmessage=function(event){render(event.data);};
  }

  var target,ctx,image,width,height,rgb,timer,random,gradX,gradY;
  function render(state){
    clearTimeout(timer);
    if(state.pause)return;
    if(!random)initNoise();
    if(state.canvas){
      target=state.canvas;
      ctx=target.getContext('2d');
    }
    if(!ctx)return;
    rgb=state.rgb;
    if(!image||width!==state.width||height!==state.height){
      target.width=width=state.width;
      target.height=height=state.height;
      image=ctx.createImageData(width,height);
    }
    function frame(){
      paint(state.animate?performance.now()/1000:0);
      if(state.animate)timer=setTimeout(frame,166);
    }
    frame();
  }

  function initNoise(){
    random=new Float32Array(65536);
    var seed=73;

    for(var r=0;r<random.length;r++){
      seed=(seed*16807)%2147483647;
      random[r]=(seed-1)/2147483646;
    }
    /* One unit gradient per lattice point, so contours bend smoothly instead of
       following the square grid of plain value noise. */
    gradX=new Float32Array(65536);
    gradY=new Float32Array(65536);
    for(var g=0;g<random.length;g++){
      gradX[g]=Math.cos(random[g]*6.2832);
      gradY[g]=Math.sin(random[g]*6.2832);
    }
  }

  function fade(t){
    return t*t*t*(t*(t*6-15)+10);
  }

  function mix(a,b,t){
    return a+(b-a)*t;
  }

  /* Gradient noise mapped to roughly 0..1. */
  function noise(x,y){
    var ix=Math.floor(x);
    var iy=Math.floor(y);
    var dx=x-ix;
    var dy=y-iy;
    var u=fade(dx);
    var v=fade(dy);
    var a=((iy&255)<<8)+(ix&255);
    var b=((iy&255)<<8)+((ix+1)&255);
    var c=(((iy+1)&255)<<8)+(ix&255);
    var d=(((iy+1)&255)<<8)+((ix+1)&255);
    var n=mix(
      mix(gradX[a]*dx+gradY[a]*dy,gradX[b]*(dx-1)+gradY[b]*dy,u),
      mix(gradX[c]*dx+gradY[c]*(dy-1),gradX[d]*(dx-1)+gradY[d]*(dy-1),u),
      v
    );
    return .5+n*.75;
  }

  function field(x,y,time){
    var value=0;
    var amplitude=.54;
    var frequency=1;
    var total=0;
    for(var octave=0;octave<2;octave++){
      value+=noise(
        x*frequency+time*(.072+octave*.009),
        y*frequency-time*(.046+octave*.006)
      )*amplitude;
      total+=amplitude;
      amplitude*=.5;
      frequency*=2.03;
    }
    return value/total;
  }

  function smoothstep(a,b,value){
    var t=Math.max(0,Math.min(1,(value-a)/(b-a)));
    return t*t*(3-2*t);
  }

  function paint(time){
    var pixels=image.data;
    var levels=9;
    var aspect=width/Math.max(1,height);
    var offset=0;

    for(var y=0;y<height;y++){
      var ny=(y/height-.5)*4.2;
      for(var x=0;x<width;x++){
        var nx=(x/width-.5)*4.2*aspect;
        var elevation=field(nx,ny,time);
        var stepped=elevation*levels;
        var fraction=stepped-Math.floor(stepped);
        var distance=Math.min(fraction,1-fraction);
        var line=1-smoothstep(.018,.092,distance);
        var major=Math.floor(stepped)%3===0?1:.58;
        var alpha=Math.round(118*line*major);

        pixels[offset]=rgb[0];
        pixels[offset+1]=rgb[1];
        pixels[offset+2]=rgb[2];
        pixels[offset+3]=alpha;
        offset+=4;
      }
    }
    ctx.putImageData(image,0,0);
  }
})();
