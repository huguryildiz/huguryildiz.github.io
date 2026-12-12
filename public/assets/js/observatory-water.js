/* Ocean observatory: WebGL water-light layer.
   Draws only the physical environment (light shafts under the surface and
   caustics on the seabed). The hero's 2D renderer composites it right after
   the terrain, so every analysis overlay stays on top. Without WebGL the
   hero simply skips this layer. */
(function(){
  'use strict';

  /* full-screen triangle; vUv runs 0..1 over the viewport */
  var VS='attribute vec2 aPos;varying vec2 vUv;'+
    'void main(){vUv=aPos*0.5+0.5;gl_Position=vec4(aPos,0.0,1.0);}';

  var FS=[
    /* sin-based hashes need highp; mediump (FP16) collapses them to zero */
    '#ifdef GL_FRAGMENT_PRECISION_HIGH',
    'precision highp float;',
    '#else',
    'precision mediump float;',
    '#endif',
    'varying vec2 vUv;',
    'uniform vec2 uRes;',       /* viewport, CSS px */
    'uniform vec4 uCam;',       /* CX, TY, SX, DH from the hero camera */
    'uniform float uPT;',       /* camera pitch factor */
    'uniform vec2 uYaw;',       /* sin(yaw), cos(yaw) */
    'uniform float uTime;',     /* seconds; constant under reduced motion */
    'uniform vec4 uTile;',      /* terrain tile rect: x, y, w, h in CSS px */
    'uniform float uSurfY;',    /* screen y of the far edge of the sea surface */
    'uniform float uSrcX;',     /* horizontal anchor of the light shafts */
    'uniform float uCaus;',     /* caustic strength */
    'uniform float uShaft;',    /* shaft strength */
    'uniform sampler2D uTex;',  /* terrain tile painted by the 2D renderer */
    /* hash for cell feature points */
    'vec2 h2(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));',
    '  return fract(sin(p)*43758.5453);}',
    /* cellular noise: F2-F1 is small along cell borders, which form the net */
    'float cell(vec2 p,float t){',
    '  vec2 i=floor(p),f=fract(p);float d1=8.0,d2=8.0;',
    '  for(int y=-1;y<=1;y++){for(int x=-1;x<=1;x++){',
    '    vec2 g=vec2(float(x),float(y));vec2 o=h2(i+g);',
    '    o=0.5+0.42*sin(t+6.2831*o);',          /* feature points drift slowly */
    '    vec2 r=g+o-f;float d=dot(r,r);',
    '    if(d<d1){d2=d1;d1=d;}else if(d<d2){d2=d;}',
    '  }}',
    '  return sqrt(d2)-sqrt(d1);}',
    /* two drifting nets at different scales give the caustic pattern */
    'float caustic(vec2 w,float t){',
    /* domain warp bends the straight cell borders into curved light lines */
    '  vec2 q=w+0.05*vec2(sin(w.y*23.0+t*0.40),sin(w.x*19.0-t*0.33));',
    '  float a=cell(q*5.5,t*0.45);',
    '  float b=cell(q*8.5+vec2(3.7,1.3),1.7-t*0.32);',
    '  float c=exp(-a*11.0)+0.5*exp(-b*13.0);',
    /* broad, slowly moving patches so the net is never uniform */
    '  float m=0.5+0.5*sin(w.x*2.1+t*0.09)*sin(w.y*1.7-t*0.07+1.3);',
    '  return c*m;}',
    /* smooth 1D value noise for shaft angles */
    'float vn(float x){float i=floor(x),f=fract(x);',
    '  float a=fract(sin(i*91.7)*43758.5),b=fract(sin((i+1.0)*91.7)*43758.5);',
    '  return mix(a,b,f*f*(3.0-2.0*f));}',
    'void main(){',
    '  vec2 px=vec2(vUv.x,1.0-vUv.y)*uRes;',   /* CSS px, y down */
    '  vec3 col=vec3(0.0);',
    /* caustics: only where the terrain tile has seabed pixels */
    '  vec2 tuv=(px-uTile.xy)/uTile.zw;',
    '  if(tuv.x>0.0&&tuv.y>0.0&&tuv.x<1.0&&tuv.y<1.0){',
    '    vec4 tc=texture2D(uTex,tuv);',
    '    if(tc.a>0.02){',
    /* invert the hero projection onto a mid-depth plane, so the pattern is
       fixed to the seabed and turns with the camera */
    '      float rx=(px.x-uCam.x)/uCam.z;',
    '      float rz=(px.y-uCam.y-0.55*uCam.w)/(uCam.z*uPT);',
    '      vec2 w=vec2(rx*uYaw.y+rz*uYaw.x,-rx*uYaw.x+rz*uYaw.y);',
    /* tinted by the sediment colour, so deep dark floor gets less light */
    '      float lum=dot(tc.rgb,vec3(0.299,0.587,0.114));',
    /* shallow, brightly lit shelf gets the light; the deep basin almost none */
    '      col+=tc.rgb*tc.a*smoothstep(0.12,0.45,lum)*caustic(w,uTime)*uCaus;',
    '    }',
    '  }',
    /* light shafts: rays fan out from a point high above the surface */
    '  float dy=px.y-uSurfY;',
    '  if(dy>0.0){',
    '    vec2 d=px-vec2(uSrcX,uSurfY-uRes.y*0.45);',
    '    float ang=atan(d.x,d.y);',
    '    float s=vn(ang*14.0+uTime*0.06)*vn(ang*6.0-uTime*0.045+4.0);',
    '    s=smoothstep(0.18,0.75,s);',
    '    float fall=exp(-dy/(uRes.y*0.42))*smoothstep(0.0,uRes.y*0.14,dy);',
    '    col+=vec3(0.55,0.80,0.88)*s*fall*uShaft;',
    '  }',
    '  gl_FragColor=vec4(col,1.0);',
    '}'
  ].join('\n');

  function compile(gl,type,src){
    var s=gl.createShader(type);
    gl.shaderSource(s,src);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){
      if(window.console){console.warn('uwsn water shader:',gl.getShaderInfoLog(s));}
      return null;
    }
    return s;
  }

  var TEX_MAX=1024;   /* mask/tint only: a small copy of the terrain tile is enough */

  function create(){
    var cv=document.createElement('canvas');
    var opts={alpha:false,antialias:false,depth:false,stencil:false,
      preserveDrawingBuffer:true,powerPreference:'low-power',failIfMajorPerformanceCaveat:true};
    var gl=cv.getContext('webgl',opts)||cv.getContext('experimental-webgl',opts);
    if(!gl){return null;}
    /* scratch canvas: the terrain tile is scaled down here before upload */
    var sc=document.createElement('canvas'),sx=sc.getContext('2d');
    if(!sx){return null;}
    var U={},texKey='',lost=false;

    /* build program, buffer and texture; runs again after a context restore */
    function setup(){
      var vs=compile(gl,gl.VERTEX_SHADER,VS),fs=compile(gl,gl.FRAGMENT_SHADER,FS);
      if(!vs||!fs){return false;}
      var pg=gl.createProgram();
      gl.attachShader(pg,vs);gl.attachShader(pg,fs);gl.linkProgram(pg);
      if(!gl.getProgramParameter(pg,gl.LINK_STATUS)){return false;}
      gl.useProgram(pg);
      /* one triangle covering the viewport */
      var buf=gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER,buf);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
      var aPos=gl.getAttribLocation(pg,'aPos');
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos,2,gl.FLOAT,false,0,0);
      /* terrain tile texture: NPOT-safe settings, no mipmaps */
      var tex=gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      /* uniform locations by name */
      var names=['uRes','uCam','uPT','uYaw','uTime','uTile','uSurfY','uSrcX',
        'uCaus','uShaft','uTex'];
      for(var i=0;i<names.length;i++){U[names[i]]=gl.getUniformLocation(pg,names[i]);}
      gl.uniform1i(U.uTex,0);
      texKey='';                                   /* force a fresh tile upload */
      return true;
    }
    if(!setup()){return null;}

    cv.addEventListener('webglcontextlost',function(e){e.preventDefault();lost=true;});
    cv.addEventListener('webglcontextrestored',function(){lost=!setup();});

    /* copy the tile into the scratch canvas, capped by TEX_MAX and the GPU limit */
    function uploadTile(tile){
      var cap=Math.min(TEX_MAX,gl.getParameter(gl.MAX_TEXTURE_SIZE)||TEX_MAX);
      var k=Math.min(1,cap/Math.max(tile.width,tile.height,1));
      var w=Math.max(1,Math.round(tile.width*k)),h=Math.max(1,Math.round(tile.height*k));
      if(sc.width!==w||sc.height!==h){sc.width=w;sc.height=h;}
      sx.clearRect(0,0,w,h);
      sx.drawImage(tile,0,0,w,h);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sc);
      return gl.getError()===gl.NO_ERROR;
    }

    /* render one frame and add it onto the 2D context; false = skipped */
    function draw(ctx,p){
      if(lost||gl.isContextLost()){return false;}
      /* Bound the cost of the soft light pass on wide screens. Geometry and
         labels are still drawn at the main canvas resolution. */
      var scale=Math.min(1,Math.sqrt(480000/(p.W*p.H)));
      var w=Math.max(1,Math.round(p.W*scale)),h=Math.max(1,Math.round(p.H*scale));
      if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}
      gl.viewport(0,0,w,h);
      /* re-upload the terrain tile only when the 2D renderer repainted it;
         a failed upload leaves the key unset, so it retries next frame */
      if(p.tileKey!==texKey){
        if(!uploadTile(p.tile)){texKey='';return false;}
        texKey=p.tileKey;
      }
      gl.uniform2f(U.uRes,p.W,p.H);
      gl.uniform4f(U.uCam,p.CX,p.TY,p.SX,p.DH);
      gl.uniform1f(U.uPT,p.PT);
      gl.uniform2f(U.uYaw,p.yawS,p.yawC);
      gl.uniform1f(U.uTime,p.t);
      gl.uniform4f(U.uTile,p.tileX,p.tileY,p.tileW,p.tileH);
      gl.uniform1f(U.uSurfY,p.surfY);
      gl.uniform1f(U.uSrcX,p.srcX);
      gl.uniform1f(U.uCaus,p.caus);
      gl.uniform1f(U.uShaft,p.shaft);
      gl.drawArrays(gl.TRIANGLES,0,3);
      /* additive: black adds nothing, so only the light lands on the scene */
      ctx.save();
      ctx.globalCompositeOperation='lighter';
      ctx.drawImage(cv,0,0,p.W,p.H);
      ctx.restore();
      return true;
    }
    return {draw:draw};
  }

  window.UWSNWater={create:create};
})();
