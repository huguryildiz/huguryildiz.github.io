/*
 * Topographic background for huguryildiz.com: a contour-line terrain, seen from
 * above at an angle, that turns slowly. The terrain is modelled in Blender by
 * scripts/build_topographic_terrain.py, which writes HEIGHTS below.
 */
(function(){
  'use strict';

  /* The same file runs as the worker and as its small DOM controller.
     Keep the terrain and its drawing out of the UI thread. */
  if(typeof document!=='undefined'){
    var canvas=document.querySelector('.topographic-bg');
    if(!canvas)return;
    var source=document.currentScript.src;
    var offscreen=workerCanDraw();
    var motion=matchMedia('(prefers-reduced-motion: reduce)');
    var record=document.getElementById('home-record');
    var visible=!record,worker=null,queued=0,sent='';
    /* a worker needs its own canvas and WebGL 2 on it */
    function workerCanDraw(){
      try{
        return !!(window.Worker&&canvas.transferControlToOffscreen&&
          new OffscreenCanvas(1,1).getContext('webgl2'));
      }catch(error){return false;}
    }
    /* the worker cannot draw after all: a new canvas gets one static frame */
    function fallBack(){
      if(!worker)return;
      worker.terminate();
      worker=null;offscreen=false;sent='';
      var fresh=canvas.cloneNode(false);
      canvas.replaceWith(fresh);
      canvas=fresh;
      schedule();
    }
    function sync(){
      cancelAnimationFrame(queued);
      queued=0;
      if(!visible||document.hidden){
        if(worker)worker.postMessage({pause:true});
        sent='';
        return;
      }
      var state={
        /* CSS size, which stays put while a phone hides its address bar */
        width:Math.max(1,canvas.clientWidth),
        height:Math.max(1,canvas.clientHeight),
        dpr:Math.min(window.devicePixelRatio||1,2),
        rgb:getComputedStyle(canvas).color.match(/\d+/g).slice(0,3).map(Number),
        animate:!canvas.hasAttribute('data-static')&&!motion.matches
      };
      /* nothing to redraw when neither size, colour nor motion changed */
      var key=JSON.stringify(state);
      if(key===sent)return;
      sent=key;
      if(!worker&&offscreen){
        try{
          worker=new Worker(source);
          worker.onmessage=worker.onerror=fallBack;
          state.canvas=canvas.transferControlToOffscreen();
          worker.postMessage(state,[state.canvas]);
          return;
        }catch(error){
          fallBack();
          return;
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
      /* the research areas between the two text blocks are opaque: no terrain behind them */
      var parts=record.querySelectorAll('.shell'),inView=new Set();
      var watch=new IntersectionObserver(function(entries){
        entries.forEach(function(e){inView[e.isIntersecting?'add':'delete'](e.target);});
        visible=inView.size>0;
        schedule();
      });
      parts.forEach(function(part){watch.observe(part);});
    }else{visible=true;schedule();}
    window.addEventListener('resize',schedule,{passive:true});
    /* a hidden page gets no animation frames, so pause it at once */
    document.addEventListener('visibilitychange',sync);
    if(motion.addEventListener)motion.addEventListener('change',schedule);
    else motion.addListener(schedule);
    new MutationObserver(schedule).observe(document.documentElement,{
      attributes:true,attributeFilter:['data-theme']
    });
  }else{
    self.onmessage=function(event){render(event.data);};
  }

  /* ---- configuration ---- */
  var TURN=1;             /* degrees per second */
  var FRAME_MS=50;        /* about 20 frames per second */
  var HALF=20;            /* half width of the terrain in metres */
  var SIDE=81;            /* stored heights per side */
  var MESH=401;           /* drawn vertices per side */
  var HEIGHTS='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8V8ia9F7BY5InrqpUa4Grbqo26PcnzedUpl6juuC6Ht0fG2FcpKjnI2hdKFan1ifGZlijnSDRXt9dy14sXjJdR5vzGY5YYxgBWS2auxyRnoFfhF+Mn73fnuAZINFiOSM+Y5xjXCICYEaeIJxOm/ecQJ3xXwVToFcS3Z+jt2aeZhCjtmEr3kjc99zW3nLe/d3pnITbVdpQ2ngaTdneWIlXthcOmEJbAl5noUMkHmX6ptMnJ2Z7JVuknWPoIqwf291B3HndL6A5Y/0m0GiP6ODoqSkcZ6UktGGBX8vfSyBbYWLhCt9AXKfaStmOGYLaRxtG3CVb6VsQWvQa7NtFXD3dBp82oH7g4yBunqLcOpnK2RnZjps6nMgSoVYK3NWjYOcV536lZiOBYYFgqmEG4t8jVOJ1oMIfuZ5FXnsd2ZzHW2kZ4ZlL2kjcu96RYLKhwWML5D2kf6QyI4MjLCISYKidatpomMaZvhwNoDEjaSWyJoJnUehj51ulB+LE4Xug4+HrosDi++DH3lDcZ9skmlcaF9oFGiHZR1hgF4WXh1fUmCVZfBvMHrKgI+Bi3v4bqlhvlizVntahWKxR+FUJm2+hceVNZr9l8mVHJMvk7WWGptkmhCVmpACjSeLNouYh4x/vXUGbRpoZWmccJp4tX87hWiJJ42SjjeNMIrnhRqA8HYaaWdcF1U+Vblca2hJdFJ+JYbwjC6UAJRAjuuGA4GFft2A+IX7hyaEDnxWdUBwZmzDatpqsWoSZ3Ff1lgEVQlU5lQoXORp6nbGflN/sXjVa/1dQ1QHUVFTLlmhS0ZX/2pUf02O0ZWYmSied6JNpuWolai5omubsJdblvOW1ZdLkYqFYnjCbEdlF2T0aZpz6326humMJpCbkJuOlYp6hLR7TW8UYe1UVE1OS1JOClR8W7NkXW/BeiGFhIiyhT5/63epcjxztnlKf7V/DnuUddNwT25db+lyh3WWcQFmRFoxUhdPc1AxWulpsHbke794U3AyZbZaZlQ0UwRVg1ePVuNgPm8SfrmKW5SlndCoPrNjuVy51rIZpxydpZjSlzaZ25mAkHiCMnQhaDRgtl2uYuZugX2OikqT9pXplXOU9ZBxipp/PHA1YmFXOlCBTBpLGEqtS2pSY148bRl6VICOfwh5dG/nZm9lpmzwdMl4Bne+cgVvKW+RdDx954NDgEtxHGGMVRJRg1NGXwVvwnhleGVvoGRAXBRXUlbbWOFaGVoAZYpuMXgOgkSMFZdopIK01sJ1yfHFXbl1qIKbjpTJkZ2Rp5AwhUZ3I2sVYrlc5VpuX2tt2H6OjrOYrZowmymcgJvhlseLX3rTbHNjDF1JWH9TyEzDSEdM+ldyaIx2Zn6jfoh3wWtcYOZcmmOZbMtxenE0bstrnG4PeFqFt4/OjBd8r2m6XEhYIlwOaXd3/XxtdoRnlFqNVPNT7VehXcdfwFwmb4B453+qhwCRjZygq3u9h8wc0uDLw7s0qNeYQI59h7CDKoADdPhoM2JuX5FfsWA0ZTdyFYL+j3mYhZnrmyCheaUapQScHormfD50QW4maQRjsVmhUsNTH14Kbp97eoPIg0d8iW/iYvhduGLJaYZtpmwgaqJoTWzfdoyFP5Euj0t/N24IY3pgtmXzclyAkoPoeTJoMFolVLlTn1fDXMldQVq4eRyCMYeqjH6UnZ/NrqLAGM/v0yjN67zDqV6ZSIvrf8J3q3FcZjRf2F3EYK1lp2nObfp2OYFwidGNCo7ckymfYqr0r02qpJj1ijyC/nxjef50NGzGYxVi4GiGdVKBboiDiA6BcnTlZ3FiUGX+abdrCmqeaPNnVWsRdfaCgY6IjeF/lXHsaA1ox20ie0iJyY2vhUV1T2fUXdhXxVUmVutUfVKeiDqOlo76jjiTB51jrJi+Bc0P0hzMcr1srKGcnowIfrhyMGulYQdds13cYUtnf2vibqR0R3onfst/E4CIiYaaqqvztciy2aB1kdyHvYNKg/eCVXypcu9sMm7gdaB/14U6hTF9NXC9Y79evGGDZrhoMGixaGxpTW0VdwmFJJG/kUCG7nlYcnxxt3YQhE6TEJrllAuHY3l2a7xeFFb3UXZPXE5Kk9yUCZBGi1mMn5XNpX245MZGzIjHGbsJrVift499gGt0NG38ZSFiS2FjYmRkcmZBadRtPXJZdRh3c3gphM2XD6uFtq2zAqHPjhqDV38IgoiGPIN5eZJwxmyob2x3NHzdeRVwymEjVY5RyVZNXopj9GXSaA1rzm8geqOItJUhmPmOmYTLfYV8BIELjqqd76Uko5CXPorneIhn9lrzVNhSSlIAlh+THIrrgbmBCYzLncOwtb7zw/y/grVsqsqfnpJPhel6oHXpcGpssmcAYyZfj10ZYOhlmWyOchp3RHpRhvCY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';

  var target,gl,current,uniforms,count,rgb,timer,pixel=1,angle=0,last=0;

  function render(state){
    clearTimeout(timer);
    current=state;
    if(state.pause){last=0;return;}
    if(state.canvas&&!gl){
      target=state.canvas;
      gl=target.getContext('webgl2',{antialias:true,powerPreference:'low-power'});
      if(!gl){
        /* tell the page, which then draws the static frame itself */
        if(typeof document==='undefined')self.postMessage('no webgl2');
        return;
      }
      setup();
      /* the browser may drop the context, for example after sleep */
      target.addEventListener('webglcontextlost',function(event){
        event.preventDefault();
        clearTimeout(timer);
      });
      target.addEventListener('webglcontextrestored',function(){
        setup();
        render(current);
      });
    }
    if(!gl||gl.isContextLost())return;
    rgb=state.rgb;
    var pw=Math.round(state.width*state.dpr),ph=Math.round(state.height*state.dpr);
    if(target.width!==pw)target.width=pw;
    if(target.height!==ph)target.height=ph;
    pixel=state.dpr;
    function frame(){
      var now=performance.now();
      /* turn by real elapsed time, capped after a pause */
      if(state.animate&&last)angle=(angle+Math.min(0.25,(now-last)/1000)*TURN)%360;
      last=now;
      paint(rgb);
      if(state.animate)timer=setTimeout(frame,FRAME_MS);
    }
    frame();
  }

  /* ---- terrain mesh ---- */
  function terrain(){
    var bytes=Uint8Array.from(atob(HEIGHTS),function(c){return c.charCodeAt(0);}).buffer;
    var range=new Float32Array(bytes,0,2),stored=new Uint16Array(bytes,8);
    var low=range[0],step=(range[1]-range[0])/65535;
    function at(i,j){
      i=Math.max(0,Math.min(SIDE-1,i));j=Math.max(0,Math.min(SIDE-1,j));
      return stored[j*SIDE+i];
    }
    /* Catmull-Rom curve between b and c */
    function curve(a,b,c,d,t){
      return b+0.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
    }
    var points=new Float32Array(MESH*MESH*3),n=0,i,j,k;
    for(j=0;j<MESH;j++){
      for(i=0;i<MESH;i++){
        var u=i/(MESH-1)*(SIDE-1),v=j/(MESH-1)*(SIDE-1);
        var x=Math.floor(u),y=Math.floor(v),row=[];
        for(k=-1;k<3;k++)row.push(curve(at(x-1,y+k),at(x,y+k),at(x+1,y+k),at(x+2,y+k),u-x));
        points[n++]=HALF*(2*i/(MESH-1)-1);
        points[n++]=HALF*(2*j/(MESH-1)-1);
        points[n++]=low+step*curve(row[0],row[1],row[2],row[3],v-y);
      }
    }
    /* two triangles per grid cell */
    var faces=new Uint32Array((MESH-1)*(MESH-1)*6);
    n=0;
    for(j=0;j<MESH-1;j++){
      for(i=0;i<MESH-1;i++){
        k=j*MESH+i;
        faces[n++]=k;faces[n++]=k+1;faces[n++]=k+MESH;
        faces[n++]=k+1;faces[n++]=k+MESH+1;faces[n++]=k+MESH;
      }
    }
    return {points:points,faces:faces};
  }

  /* camera 22 m away, looking down at the centre at 52 degrees */
  var VERTEX='#version 300 es\n'+
    'in vec3 point;uniform float angle;uniform vec2 zoom;out float height;out float radius;'+
    'void main(){'+
      'float c=cos(angle),s=sin(angle);'+
      'vec3 p=vec3(c*point.x-s*point.y,s*point.x+c*point.y,point.z);'+
      'height=point.z;radius=length(point.xy);'+
      'const float C=0.6157,S=0.7880;'+
      'vec3 d=p-22.0*vec3(0.0,-C,S);'+
      'float depth=dot(d,vec3(0.0,C,-S));'+
      'gl_Position=vec4(d.x*zoom.x,dot(d,vec3(0.0,S,C))*zoom.y,depth*1.02-2.0,depth);'+
    '}';
  /* Lines keep one width in pixels. The clear surface between them still hides
     the lines behind a hill, because it writes depth. Lines fade where they
     crowd together and on nearly flat ground, where they would turn ragged. */
  var FRAGMENT='#version 300 es\n'+
    'precision highp float;in float height;in float radius;'+
    'uniform vec3 color;uniform float pixel;out vec4 result;'+
    'float contour(float spacing,float width){'+
      'float level=height/spacing,change=max(fwidth(level),1e-5);'+
      'float away=abs(fract(level-0.5)-0.5)/change;'+
      'float fade=(1.0-smoothstep(0.25,0.6,change))*smoothstep(0.0015,0.005,change*spacing*5.0*pixel);'+
      'return (1.0-smoothstep(width-0.5,width+0.5,away))*fade;'+
    '}'+
    'void main(){'+
      'float line=max(0.6*contour(0.2,0.55*pixel),contour(1.0,0.9*pixel));'+
      'line*=1.0-smoothstep(14.0,20.0,radius);'+
      'result=vec4(color*line,line);'+
    '}';

  function setup(){
    var program=gl.createProgram();
    [[gl.VERTEX_SHADER,VERTEX],[gl.FRAGMENT_SHADER,FRAGMENT]].forEach(function(part){
      var shader=gl.createShader(part[0]);
      gl.shaderSource(shader,part[1]);
      gl.compileShader(shader);
      gl.attachShader(program,shader);
    });
    gl.linkProgram(program);
    gl.useProgram(program);
    uniforms={};
    ['angle','zoom','color','pixel'].forEach(function(name){
      uniforms[name]=gl.getUniformLocation(program,name);
    });
    var mesh=terrain(),slot=gl.getAttribLocation(program,'point');
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,mesh.points,gl.STATIC_DRAW);
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot,3,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.faces,gl.STATIC_DRAW);
    count=mesh.faces.length;
    gl.enable(gl.DEPTH_TEST);
  }

  function paint(tone){
    var aspect=target.width/target.height;
    /* fill tall and wide windows without showing the edge of the terrain */
    var across=Math.max(1.88,3.2/aspect);
    gl.viewport(0,0,target.width,target.height);
    gl.uniform1f(uniforms.angle,angle*Math.PI/180);
    gl.uniform2f(uniforms.zoom,across,across*aspect);
    gl.uniform3f(uniforms.color,tone[0]/255,tone[1]/255,tone[2]/255);
    gl.uniform1f(uniforms.pixel,pixel);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,0);
  }
})();
