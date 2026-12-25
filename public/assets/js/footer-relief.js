/*
 * Moves the relief above the footer like a slow swell. It starts from the still
 * picture (public/assets/images/footer/), which stays with reduced motion and
 * without scripting. scripts/build_footer_relief.py writes PROFILES and SHAPE.
 */
(function(){
  'use strict';
  var PROFILES='pK2xsa6nnZORjoV0X1BNUl1kYFpWVFRVWWVzfYF+eHN0eHx7d3FoX1lYWlpYUkpDQkdRWmFufYmSlZaVj4R0YlNEODAqIBcXJUBjiaSxr6ahp6+5xM7RzMC2qJN6X0tBQktVVVBLSEhKUWBve4GAe3ZycXJwa2ZgW1lcYWVmY15ZVlddZWxzen19ent/gHtvW0QtGg8NDQ4WJ0JihJ6usaynm6OwwM7U0MK2qJeAZks3LjI/SUtMT1ReaXF0dXZ6f4J/d29nXFJPUlpiaGtraWlnY19eYWlwd3p7d3h6eG1dSDAbEhUhLDQ7RFJmeYiUnaOmjZSeqbGzrKGalY1/ak87NDxPYGZoanB8iIiBdnBzfoWEem5kV09RXWt0dnJqZGVnZmVkaG9zdHNwbW9zcGZWRTQsMkZcbXd7fH+Jjo+Rl6CoaXN/jJSUjoaCgH54bFxSUlxte4OJj5Weo5+ThXhydHZ0bWNbVFRda3h/gHpxZ2FeXF5ja3Jzb2hjYml0enhwZl1bY3OCjZadpKy1ubm0rqupRlVqf4yOiIB5dnh7e3l6fH+DiZWktMDEwbmtnYx8c3BubGhiX2Rue4KFh4Z+cmJSSEVLVV5jZGVmanWCiomEf4KJkpqcl5WZpLO/zNXRwa6ZT2F5j52el5CIhIaNk5qiqausrrbCzdXUzce/tKWTiISFh4eDgoeQmp6fn5qPfmhRQDk8RE1SVVhdZXSDjY+LipSks7u4qZuVmaWwwtHRwaiNWGJyhZahp6mkn52gqLXE0dbX1tXV19jX09HMwrOjlIuJjJGUlpqgp66vqJuHcl9RSEJBQkZKT1ZdZXOEk56mrLjFzs/Gs52NiY2ToK2xqp6OXFxiboCUqLW4tbKzvMvX3drTzsnGyM7S09LLu6iXhnl3f42YnJ6gpa6zqpmDcGViX1lQRkNGTldgZ255iJqsusjS08u+qpaHg4WHiImHhIOFb29wdoKSpLO6vL7CytTY08i7tK+ssLe9wL+3qJWGeXJ1gpOeo6OlqbO6tKaUhHx6dGhWRTw5Oj5ESk9WY3WImq6/yMe9rZ2SkJKSi4J2bm53cXN5hJGcpauyusDExb+0qqKgoqOhnJeUk5KOh353cG1yfIeOlp6nsLe7ubKnnJSLfmpTPS0fGBskMDg+RlNkepOpuL26sqigm5iTjYeBfn6EUVVgcoSPkY+SmqCgl4NwZmp3hJGWlIqAfn+DiIuKhoSEh4qLkJWanJ2foaKhm5GJfnBeSjYgFBYlN0JHTFRkfZOlrrGytLKuqKGalJCMioqJQ0dSYnB2dG9vc3d2bFlGPUFPXm98goF+gYmWo62uq6imp6moo5uSioiMkZaYlY6KhoB2Z1VBMzA5Rk9TWWFvhZaiqaqtsrS0saylnJGHf3x6S1Vmd4B9dGtkYGBhXlNJQkNJUVlfYmRncIGWqba7uLOvrKqnnI+FgISOl5ycmZeSioJ6dG5oYVtYWFtgaXN+iI2QkpOVmp2empSNhH14eHp9Tlx2jpqYjoR5c3N5e3dybWlpaWdiXlxhbHmFj5ebnJmVko+Kf3VxdICPm6KjoqSekoZ/fYGFhH1yaWZmaW1wb2xra21wdXyBg4F6cGhkZmxzR1VthZWal5WTk5aampSQjIuLh391bWhpcHh/hYmNjo2KhYB2aVxVVVxodH6GjJSTjoaBfoCFh4R8dXBsampqZ19YVVRVXGl2fn94a15UUVNZVmFvfoqUnaizubmyppyYl5mZkIJ0aGBdYm59ipOVlZSQin9wYldQTEtKS1JebXqAf3lvZ2VsdHh3cm9vdH2DgHFhVVFTX294eG9kXFdWWVtab3h/h5Ccq73M0cu7qJiOh4OAdGliX19gZXKCj5iZm6ClpJuKfHRuaWNZUlNebnuDg3xvYl5iaW1samhsdoWRj39uY2Blc4CDeWhaVFNXXF1aiI6OjpOcrL7M0cu9rJyMfnJrYV1dYWdrbnR6fn+AiZqrtbKgkYeDg4J8cm1udX+FhX1wY15hZmhoaGltd4WRkYZ5cnF2hJOZlId5a15WUk9OlZOKgYGLnbC+w7+1qp+ShXp1cGxnY19dYGZscnd6hpipsq6ahXZxdn9/d21mZWtuaVxMPz5HU1xjaGtwe4qYnJaOiYiMmaiwrqOWg3FkX19ei4N5cnaFmqu1t7Knn5mSi4aGhYB3bGFaW2RwfIaMlaGqrKSQd2NbXmpvamNcWl5cUkEtICMxQ1JcY2VpcoCNlJSWmZ+ns7/EvrKkk4V+foB6hYB5dHeAi5Sdo6Oel5KQkpeen5yViXxvanF+j56lpqiop6OainptZWZlX1hUU1NPRjYkFxcfLj5OW2Zzf4uTlpaZoKq0wMvQzcW7rqObmZiQiYaDgH18e3uDjJKSjIWGjZijpKWknpKCdnV9i5mgnZuco6qusK2ik4h+cmpmZmFeWU5AMy0sNEVbboKVoaakoJycoqy1vMDCwb24raCUjIiFgHx6ent9fHt+gYJ/eHNydn6GiY+WmpaLfnl6gYuQkZSdq7e/yM3IvLClmZKRko6LhnxuYVpWWml9kJ+pqqOalpSZoq22trClmY+JgHduaWdp';
  var SHAPE={"rows":24,"side":81,"width":2400,"height":180,"base":[112.0,179.0],"rise":[108.0,62.0]};

  var footer=document.querySelector('footer.site'),canvas=footer&&footer.querySelector('.frelief');
  var ctx=canvas&&canvas.getContext('2d');
  if(!ctx||!window.IntersectionObserver)return;
  var still=matchMedia('(prefers-reduced-motion: reduce)');
  var bytes=Uint8Array.from(atob(PROFILES),function(c){return c.charCodeAt(0);});
  var ROOM=1.25;          /* the canvas is taller than the still picture, so crests have room */
  var FRAME=1000/30;      /* the swell is slow, 30 pictures a second are enough */
  var visible=false,queued=0,last=0,time=0,land,line,width,height,ratio;

  /* stored height of one profile, 0 to 1, by a Catmull-Rom curve */
  function stored(k,u){
    u=Math.max(0,Math.min(SHAPE.side-1,u));
    var i=Math.min(SHAPE.side-2,Math.floor(u)),t=u-i,row=k*SHAPE.side;
    var a=bytes[row+Math.max(0,i-1)],b=bytes[row+i],c=bytes[row+i+1],d=bytes[row+Math.min(SHAPE.side-1,i+2)];
    return (b+0.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a))))/255;
  }

  /* size and theme colours, read again only when they change */
  function measure(){
    var style=getComputedStyle(footer);
    ratio=Math.min(window.devicePixelRatio||1,2);
    width=canvas.clientWidth;height=canvas.clientHeight;
    canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
    land=style.backgroundColor;
    line=style.getPropertyValue('--cc-net').trim();
  }

  function draw(){
    var tall=height/ROOM,scale=tall/SHAPE.height;
    /* same place as the still picture: centred, never narrower than the page */
    var wide=Math.max(width,tall*SHAPE.width/SHAPE.height),left=(width-wide)/2;
    var grow=Math.min(1,time/3);grow=grow*grow*(3-2*grow);
    ctx.setTransform(ratio,0,0,ratio,0,0);
    ctx.clearRect(0,0,width,height);
    ctx.lineWidth=1.1*Math.max(scale,0.8);ctx.lineJoin='round';
    ctx.fillStyle=land;ctx.strokeStyle=line;
    /* from the back to the front: each profile covers the ones behind it */
    for(var k=0;k<SHAPE.rows;k++){
      var t=k/(SHAPE.rows-1);
      var base=SHAPE.base[0]+(SHAPE.base[1]-SHAPE.base[0])*Math.pow(t,1.35);
      var rise=SHAPE.rise[0]+(SHAPE.rise[1]-SHAPE.rise[0])*t;
      var crest=new Path2D(),body;
      for(var x=-6;x<=width+6;x+=6){
        var p=(x-left)/wide*SHAPE.width;
        /* the crests lean to and fro while two swells and a ripple run through */
        var lean=grow*70*Math.sin(p*0.0042+k*0.21-time*0.50);
        var swell=grow*(1-0.45*t)*(0.150*Math.sin(p*0.0105-k*0.30-time*0.95)
          +0.080*Math.sin(p*0.0182+k*0.24-time*1.35)
          +0.030*Math.sin(p*0.0370-k*0.55+time*1.50));
        var y=height-tall+scale*(base-rise*(stored(k,(p+lean)/SHAPE.width*(SHAPE.side-1))+swell));
        if(x<0)crest.moveTo(x,y);else crest.lineTo(x,y);
      }
      body=new Path2D(crest);
      body.lineTo(width+6,height+2);body.lineTo(-6,height+2);body.closePath();
      ctx.globalAlpha=1;ctx.fill(body);
      ctx.globalAlpha=0.75*(0.95-0.8*t);ctx.stroke(crest);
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
    if(still.matches)footer.classList.remove('is-moving');
    if(still.matches||!visible||document.hidden)return;
    measure();draw();
    footer.classList.add('is-moving');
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
