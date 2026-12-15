/*
 * Interior topographic background for huguryildiz.com.
 * Simplex noise, fBm field and marching-squares contour renderer adapted from
 * Radiant's "Topographic Contour Map": https://github.com/pbakaus/radiant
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
     Keep the noise field and contour extraction out of the UI thread. */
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
      var state={
        /* CSS size of the fixed canvas (it starts below the 4rem masthead) */
        width:Math.max(1,window.innerWidth),
        height:Math.max(1,window.innerHeight-64),
        dpr:Math.min(window.devicePixelRatio||1,2),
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
      /* Static single frame for browsers without canvas workers. */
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

  /* ---- configuration (Radiant defaults, slowed for a reading background) ---- */
  var CELL=8;             /* grid cell size in CSS pixels */
  var LEVELS=14;          /* contour levels between field min and max */
  var SCALE=0.003;        /* noise frequency per CSS pixel */
  var SPEED=0.05;         /* field evolution per second */
  var FRAME_MS=50;        /* about 20 frames per second */

  var target,ctx,W,H,dpr,rgb,timer,simplex,field,cols,rows,clock=0,last=0;

  function render(state){
    clearTimeout(timer);
    if(state.pause){last=0;return;}
    if(!simplex)simplex=makeSimplex(73);
    if(state.canvas){
      target=state.canvas;
      ctx=target.getContext('2d');
    }
    if(!ctx)return;
    rgb=state.rgb;
    W=state.width;H=state.height;dpr=state.dpr||1;
    var pw=Math.round(W*dpr),ph=Math.round(H*dpr);
    if(target.width!==pw)target.width=pw;
    if(target.height!==ph)target.height=ph;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    cols=Math.ceil(W/CELL)+1;
    rows=Math.ceil(H/CELL)+1;
    if(!field||field.length!==cols*rows)field=new Float32Array(cols*rows);
    function frame(){
      var now=performance.now();
      /* advance the field by real elapsed time, capped after a pause */
      if(state.animate&&last)clock+=Math.min(0.25,(now-last)/1000)*SPEED;
      last=now;
      paint(clock);
      if(state.animate)timer=setTimeout(frame,FRAME_MS);
    }
    frame();
  }

  /* ---- compact 3D simplex noise (seeded permutation) ---- */
  function makeSimplex(seed){
    var F3=1/3,G3=1/6;
    var grad=[1,1,0,-1,1,0,1,-1,0,-1,-1,0,1,0,1,-1,0,1,1,0,-1,-1,0,-1,0,1,1,0,-1,1,0,1,-1,0,-1,-1];
    var perm=new Uint8Array(512),mod12=new Uint8Array(512),p=new Uint8Array(256),i,j,t;
    for(i=0;i<256;i++)p[i]=i;
    for(i=255;i>0;i--){
      seed=(seed*16807)%2147483647;
      j=seed%(i+1);t=p[i];p[i]=p[j];p[j]=t;
    }
    for(i=0;i<512;i++){perm[i]=p[i&255];mod12[i]=perm[i]%12;}
    /* one corner's contribution: falloff^4 times gradient dot offset */
    function corner(x,y,z,g){
      var f=0.6-x*x-y*y-z*z;
      if(f<0)return 0;
      f*=f;g*=3;
      return f*f*(grad[g]*x+grad[g+1]*y+grad[g+2]*z);
    }
    return function(xin,yin,zin){
      var s=(xin+yin+zin)*F3;
      var i0=Math.floor(xin+s),j0=Math.floor(yin+s),k0=Math.floor(zin+s);
      var t0=(i0+j0+k0)*G3;
      var x0=xin-i0+t0,y0=yin-j0+t0,z0=zin-k0+t0;
      var i1,j1,k1,i2,j2,k2;
      /* pick the simplex the point falls in */
      if(x0>=y0){
        if(y0>=z0){i1=1;j1=0;k1=0;i2=1;j2=1;k2=0;}
        else if(x0>=z0){i1=1;j1=0;k1=0;i2=1;j2=0;k2=1;}
        else{i1=0;j1=0;k1=1;i2=1;j2=0;k2=1;}
      }else{
        if(y0<z0){i1=0;j1=0;k1=1;i2=0;j2=1;k2=1;}
        else if(x0<z0){i1=0;j1=1;k1=0;i2=0;j2=1;k2=1;}
        else{i1=0;j1=1;k1=0;i2=1;j2=1;k2=0;}
      }
      var ii=i0&255,jj=j0&255,kk=k0&255;
      return 32*(
        corner(x0,y0,z0,mod12[ii+perm[jj+perm[kk]]])+
        corner(x0-i1+G3,y0-j1+G3,z0-k1+G3,mod12[ii+i1+perm[jj+j1+perm[kk+k1]]])+
        corner(x0-i2+2*G3,y0-j2+2*G3,z0-k2+2*G3,mod12[ii+i2+perm[jj+j2+perm[kk+k2]]])+
        corner(x0-1+3*G3,y0-1+3*G3,z0-1+3*G3,mod12[ii+1+perm[jj+1+perm[kk+1]]])
      );
    };
  }

  /* four-octave fractal sum of the noise */
  function fbm(x,y,z){
    var value=0,amp=1,freq=1,sum=0;
    for(var o=0;o<4;o++){
      value+=simplex(x*freq,y*freq,z)*amp;
      sum+=amp;amp*=0.5;freq*=2;
    }
    return value/sum;
  }

  /* marching squares: case index -> edge pairs (0 top, 1 right, 2 bottom, 3 left) */
  var EDGES=[[],[3,2],[2,1],[3,1],[1,0],[1,0,3,2],[2,0],[3,0],
    [0,3],[0,2],[0,3,2,1],[0,1],[1,3],[1,2],[2,3],[]];
  function cut(a,b,level){
    var d=b-a;
    return Math.abs(d)<0.0001?0.5:(level-a)/d;
  }
  /* append the point where the level crosses one cell edge */
  function edgePoint(path,edge,x,y,tl,tr,br,bl,level,move){
    var px,py;
    if(edge===0){px=x+cut(tl,tr,level)*CELL;py=y;}
    else if(edge===1){px=x+CELL;py=y+cut(tr,br,level)*CELL;}
    else if(edge===2){px=x+cut(bl,br,level)*CELL;py=y+CELL;}
    else{px=x;py=y+cut(tl,bl,level)*CELL;}
    if(move)path.moveTo(px,py);else path.lineTo(px,py);
  }

  function paint(z){
    var i,j,k,c;
    /* sample the field on the grid and normalize it to 0..1 */
    var min=Infinity,max=-Infinity;
    for(j=0;j<rows;j++){
      for(i=0;i<cols;i++){
        var v=fbm(i*CELL*SCALE,j*CELL*SCALE,z);
        field[j*cols+i]=v;
        if(v<min)min=v;
        if(v>max)max=v;
      }
    }
    var range=max-min||1;
    for(k=0;k<field.length;k++)field[k]=(field[k]-min)/range;

    ctx.clearRect(0,0,W,H);
    ctx.lineCap='round';
    var color='rgba('+rgb[0]+','+rgb[1]+','+rgb[2]+',';
    for(c=0;c<LEVELS;c++){
      var level=(c+1)/(LEVELS+1);
      /* mid levels read strongest; every fifth level is a major contour */
      var base=0.25+(1-Math.abs(level-0.5)*2)*0.45;
      var major=c%5===0;
      var path=new Path2D();
      var any=false;
      for(j=0;j<rows-1;j++){
        for(i=0;i<cols-1;i++){
          var tl=field[j*cols+i],tr=field[j*cols+i+1];
          var br=field[(j+1)*cols+i+1],bl=field[(j+1)*cols+i];
          var edges=EDGES[(tl>=level?8:0)|(tr>=level?4:0)|(br>=level?2:0)|(bl>=level?1:0)];
          if(!edges.length)continue;
          var x=i*CELL,y=j*CELL;
          for(var e=0;e<edges.length;e+=2){
            edgePoint(path,edges[e],x,y,tl,tr,br,bl,level,true);
            edgePoint(path,edges[e+1],x,y,tl,tr,br,bl,level,false);
          }
          any=true;
        }
      }
      if(!any)continue;
      /* soft glow pass, then the sharp line */
      ctx.strokeStyle=color+(base*0.25).toFixed(3)+')';
      ctx.lineWidth=major?4.5:2.5;
      ctx.stroke(path);
      ctx.strokeStyle=color+(base*(major?1:0.8)).toFixed(3)+')';
      ctx.lineWidth=major?1.2:0.6;
      ctx.stroke(path);
    }
  }
})();
