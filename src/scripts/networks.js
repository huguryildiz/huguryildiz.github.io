/* The current research areas on the home page: one set of light points that takes the shape of each network.
   A shape gives every point a place (x, y, z), a brightness and a share of cyan. */
(function(){
var box=document.getElementById('networks'),cv=box&&box.querySelector('canvas');
if(!cv||!window.WebGLRenderingContext||!window.IntersectionObserver||!window.ResizeObserver)return;
var TAU=Math.PI*2,sin=Math.sin,cos=Math.cos,sqrt=Math.sqrt,abs=Math.abs,floor=Math.floor,min=Math.min,max=Math.max;
var wide=matchMedia('(min-width:1001px)'),still=matchMedia('(prefers-reduced-motion: reduce)');
var N=wide.matches?24000:12000;                            /* number of points */

/* ---- numbers ---- */
/* five fixed random numbers for each point, the same at every visit */
var seed=11;function rand(){seed=seed*16807%2147483647;return seed/2147483647}
function column(){var a=new Float32Array(N);for(var i=0;i<N;i++)a[i]=rand();return a}
var A=column(),B=column(),C=column(),D=column(),E=column();
function mix(a,b,t){return a+(b-a)*t}
function ease(t){t=max(0,min(1,t));return t*t*(3-2*t)}
/* 0 before a, 1 after b */
function ramp(t,a,b){return ease((t-a)/(b-a))}

/* ---- parts shared by the shapes ---- */
var O=new Float32Array(5);                                 /* the point being placed */
function put(x,y,z,b,h){O[0]=x;O[1]=y;O[2]=z;O[3]=b;O[4]=h}
/* a clear body: its edge is brighter than its middle, as with glass */
function ball(i,x,y,z,rx,ry,rz,b,h){
  var v=1-2*A[i],r=sqrt(1-v*v),q=B[i]*TAU,n=r*sin(q);
  put(x+rx*r*cos(q),y+ry*v,z+rz*n,b*(.14+.86*Math.pow(1-abs(n),1.7)),h);
}
/* a straight thin rod between two points */
function rod(i,p,q,w,b,h){var k=A[i];put(mix(p[0],q[0],k)+(B[i]-.5)*w,mix(p[1],q[1],k)+(C[i]-.5)*w,mix(p[2],q[2],k)+(D[i]-.5)*w,b,h)}
/* one packet on its way from p to q: four short wave fronts in a row */
function packet(i,p,q,at,gap,b){
  var f=at-(i>>4&3)*gap;if(f<.12||f>.90)return put(p[0],p[1],p[2],0,1);
  var dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2],l=sqrt(dx*dx+dy*dy+dz*dz),m=sqrt(dx*dx+dy*dy)+1e-4,a=(A[i]-.5)*.62,r=l*f+(B[i]-.5)*.007,c=cos(a)*r,s=sin(a)*r;
  put(p[0]+dx/l*c+dy/m*s,p[1]+dy/l*c-dx/m*s,p[2]+dz/l*c,b*min(1,(f-.12)*7)*min(1,(.90-f)*7)*(1-abs(a)*1.5),1);
}
/* rows of points over a landscape; the height comes from the function of the shape */
function land(j,n,cols,wx,wz,z0,height,b){
  var rows=Math.ceil(n/cols),x=((j%cols)/(cols-1)-.5)*wx,z=(floor(j/cols)/(rows-1)-.5)*wz+z0,y=height(x,z);
  /* the rim of the landscape fades out */
  var e=max(0,1-Math.pow(abs(x)/(wx/2),4))*max(0,1-Math.pow(abs(z-z0)/(wz/2),4));
  put(x,y[0],z,b*y[1]*e,.75);
}

/* ---- shapes ---- */
var SHAPE={};

/* five drones above the hills. One is lost, two others move closer, and after a while it is replaced */
SHAPE.drones=(function(){
  var HOME=[[-.98,.30,.10],[-.40,.70,-.50],[-.10,.04,.42],[.46,.52,-.10],[.98,.16,.20]],LOST=2,P=HOME.map(function(p){return p.slice()});
  var LINK=[[0,1],[0,2],[1,3],[2,3],[3,4]],go=1,on=1,s=0;
  function hills(x,z){var y=-.86+.15*sin(x*2.1+1.2)*cos(z*1.7)+.07*sin(x*4.7-z*2.3)+.035*sin(z*7+x*3);return[y,.30+max(0,y+.86)*3.2]}
  return{
    prep:function(t){
      s=t;var c=t%18,back=ramp(c,15,17);on=(1-ramp(c,6,7.6))+back;go=ramp(c,8,10.5)*(1-ramp(c,14.5,16.5));
      HOME.forEach(function(h,k){P[k][0]=h[0];P[k][1]=h[1]+.022*sin(t*1.2+k*2.1);P[k][2]=h[2]});
      /* the two next to the gap move towards it */
      P[0][0]+=.22*go;P[0][1]+=.10*go;P[3][0]-=.20*go;P[3][1]-=.08*go;
      if(c>6&&c<15)P[LOST][1]-=.75*ramp(c,6,8.2);
    },
    at:function(i,t){
      var u=i/N;
      if(u<.34)return land(i,N*.34,120,3.3,2.1,0,hills,1);
      if(u<.74){
        /* a drone: four rotors, arms, body and skids */
        var k=i%5,p=P[k],w=k===LOST?on:1,e=E[i],r=floor(D[i]*4),sx=r&1?1:-1,sz=r&2?1:-1,X=.155*sx,Z=.115*sz,q,d;
        if(e<.52){
          q=A[i]*TAU;d=.088*(B[i]<.55?1:sqrt(C[i]));if(B[i]>.8)q=t*9*sx*sz+(A[i]<.5?0:Math.PI);
          put(X+d*cos(q),.045,Z+d*sin(q),B[i]<.55?.72:B[i]>.8?.85:.26,.35);
        }else if(e<.76)ball(i,0,.004,0,.082,.036,.056,1.05,.05);
        else if(e<.90)rod(i,[0,.01,0],[X,.04,Z],.010,.72,.15);
        else{q=A[i];put((q-.5)*.17,-.072,.055*sz,.6,.15);if(B[i]<.35)put(.045*sx,mix(-.072,-.02,q),mix(.055,.03,q)*sz,.5,.15)}
        /* turned a little and leaning towards the reader, so the rotors are seen as circles */
        var x1=O[0]*cos(.3)+O[2]*sin(.3),z1=O[2]*cos(.3)-O[0]*sin(.3),y1=O[1];
        O[0]=x1*1.12+p[0];O[1]=(y1*.94-z1*.34)*1.12+p[1];O[2]=(z1*.94+y1*.34)*1.12+p[2];O[3]*=w;return;
      }
      /* radio packets in both directions between drones within range */
      var l=LINK[i%5],lost=l[0]===LOST||l[1]===LOST,dir=i>>9&1,a=P[l[dir]],b=P[l[1-dir]];
      packet(i,a,b,(s*.30+(i%5)*.37+dir*.5)%1.25,.052,.85*(lost?on*on*(on>.98?1:.4):1));
    }};
})();

/* sensors on open ground: each one sends to its neighbour on the way to the mast */
SHAPE.sensors=(function(){
  function ground(x,z){var y=-.62+.10*sin(x*1.6-.4)*cos(z*2.1)+.05*sin(x*3.9+z*2.7);return[y,.24+max(0,y+.62)*2.4]}
  var MAST=[.86,0,-.30],SPOT=[[.42,.10],[.50,-.72],[1.16,.42],[-.04,-.42],[-.02,.52],[-.44,.02],[-.54,-.78],[-.80,.82],[-1.08,.28],[-1.10,-.46],[.52,.78],[1.22,-.66]];
  var NEXT=[-1,-1,-1,0,0,3,3,4,5,5,0,-1],M=SPOT.length,TOP,S;
  MAST[1]=ground(MAST[0],MAST[2])[0];TOP=[MAST[0],MAST[1]+1.22,MAST[2]];
  S=SPOT.map(function(p){return[p[0],ground(p[0],p[1])[0]+.15,p[1]]});
  /* hops to the mast decide when a sensor sends */
  var HOP=NEXT.map(function(n){var h=0;while(n>=0){h++;n=NEXT[n]}return h});
  return{prep:function(){},at:function(i,t){
    var u=i/N,k=i%M,p=S[k],q,r,f;
    if(u<.34)return land(i,N*.34,120,3.3,2.2,0,ground,1);
    if(u<.54){
      /* a sensor: a box on three short legs, a tilted solar panel above it, and a thin antenna */
      var n=E[i],d=k*.7,cx=0,cy=0,cz=0,l=A[i]-.5,b=.8;
      if(n<.40){
        /* the twelve edges of the box, and a few points on its sides */
        var g1=(i>>3&1)-.5,g2=(i>>4&1)-.5,ax=(i>>5)%3;if(B[i]>.8){g1=(C[i]-.5);b=.35}
        cx=.085*(ax===0?l:g1);cy=.060*(ax===1?l:ax===0?g1:g2);cz=.070*(ax===2?l:g2);
      }else if(n<.72){
        /* the cells of the panel */
        var c1=B[i]<.5?floor(C[i]*5)/4-.5:l,c2=B[i]<.5?l:floor(C[i]*4)/3-.5;cx=.135*c1;cy=.085+.045*c2;cz=-.085*c2;b=.7;
      }else if(n<.84){cx=.052;cy=.03+A[i]*.15;b=.55}
      else{var q0=floor(B[i]*3)/3*TAU;cx=(.03+.035*A[i])*cos(q0);cz=(.03+.035*A[i])*sin(q0);cy=-.03-.12*A[i];b=.45}
      return put(p[0]+cx*cos(d)+cz*sin(d),p[1]+cy,p[2]+cz*cos(d)-cx*sin(d),b,n<.72&&n>=.40?.55:.12);
    }
    var phase=(t*.22+(2-HOP[k])*-.30+k*.013+8)%1;
    if(u<.80){
      /* the radio signal of a sensor spreads over the ground */
      f=(phase*1.5-(i>>5&1)*.13);if(f<.02||f>1)return put(p[0],p[1],p[2],0,1);
      q=A[i]*TAU;r=.05+f*.50;var X=p[0]+r*cos(q),Z=p[2]+r*sin(q);
      return put(X,mix(p[1],ground(X,Z)[0]+.02,min(1,f*2.5)),Z,.62*(1-f)*(1-f)+.10*(1-f),1);
    }
    if(u<.86){
      /* the message itself hops to the next sensor or to the mast */
      var g=NEXT[k]<0?TOP:S[NEXT[k]],e=ease(phase*1.7)-B[i]*B[i]*.10;if(phase>.62||e<0)return put(p[0],p[1],p[2],0,1);
      return put(mix(p[0],g[0],e)+(C[i]-.5)*.016,mix(p[1],g[1],e)+sin(e*Math.PI)*.16+(D[i]-.5)*.016,mix(p[2],g[2],e),.95*(1-B[i]*.8),.7);
    }
    /* the mast: three legs that lean together, cross bars, and the antenna */
    var c=i%3,h=A[i],w=.12*(1-h)+.012,a0=c/3*TAU+.4,a1=(c+1)/3*TAU+.4,y=MAST[1]+h*1.14;
    if(E[i]<.42)return put(MAST[0]+w*cos(a0),y,MAST[2]+w*sin(a0),.62,.2);
    if(E[i]<.86){f=h*9;r=floor(f);f-=r;w=.12*(1-(r+f)/9)+.012;var z=r&1?1-f:f;return put(MAST[0]+w*mix(cos(a0),cos(a1),z),y,MAST[2]+w*mix(sin(a0),sin(a1),z),.40,.4)}
    ball(i,TOP[0],TOP[1],TOP[2],.045,.045,.045,1.1,.1);
  }};
})();

/* moored sensors in deep water: sound carries the data up to one buoy */
SHAPE.acoustic=(function(){
  function bed(x,z){var y=-.93+.09*sin(x*2.3+.6)*cos(z*2)+.04*sin(x*5+z*3);return[y,.26+max(0,y+.93)*3]}
  var S=[[-1.00,-.30,.20],[-.62,.16,-.45],[-.46,-.52,.50],[.10,-.12,.18],[.56,-.55,-.35],[.78,.12,.42],[1.14,-.28,-.10]],BUOY=[.14,.74,0],now=0;
  /* who sends to whom; number 7 is the buoy */
  var LINK=[[0,1],[2,3],[4,3],[6,5],[1,7],[3,7],[5,7]],P=S.concat([BUOY]).map(function(p){return p.slice()});
  function sea(x,z){return .74+.040*sin(x*2.6+now*.9)+.030*sin(z*4.1-now*1.1+x)+.014*sin(x*7-z*5+now*1.6)}
  function surface(x,z){var y=sea(x,z);return[y,.30+max(0,y-.74)*6]}
  return{
    prep:function(t){now=t;P[7][1]=sea(BUOY[0],BUOY[2])+.02;S.forEach(function(p,k){P[k][0]=p[0]+.018*sin(t*.5+k)})},
    at:function(i,t){
      var u=i/N,k,p,e=E[i];
      if(u<.30)return land(i,N*.30,120,3.2,1.7,0,surface,1);
      if(u<.44)return land(i-floor(N*.30),N*.14,84,3.2,1.7,0,bed,1);
      if(u<.64){
        /* a sensor: a float, its instrument below, and the line to the bottom */
        k=i%7;p=P[k];
        if(e<.50)return ball(i,p[0],p[1]+.05,p[2],.060,.060,.060,1.05,.10);
        if(e<.74){var q=A[i]*TAU;return put(p[0]+.026*cos(q),p[1]-.03-B[i]*.13,p[2]+.026*sin(q),.30+.5*abs(cos(q)),.2)}
        var v=A[i],f=bed(S[k][0],S[k][2])[0];return put(mix(p[0],S[k][0],v),mix(p[1]-.16,f,v),p[2],.26,.6);
      }
      if(u<.70){
        /* the buoy: a flat float, a mast and a lamp */
        p=P[7];if(e<.55)return ball(i,p[0],p[1],p[2],.125,.050,.125,1.05,.10);
        if(e<.80)return put(p[0]+(A[i]<.5?-1:1)*.045*(1-B[i]),p[1]+.03+B[i]*.22,p[2],.65,.15);
        return ball(i,p[0],p[1]+.27,p[2],.022,.022,.022,1.1,.05);
      }
      /* first the outer sensors send, then those near the buoy pass it on */
      k=i%7;var l=LINK[k];packet(i,P[l[0]],P[l[1]],(t*.20+(k>3?.62:0)+k*.09)%1.25,.050,1);
    }};
})();

/* a hub on the seabed with two memories, and three users; bubbles rise in the path to the far one.
   The hub links one near user, then the far one, and joins the two links: fine twisted threads mark every entangled pair */
SHAPE.hub=(function(){
  function bed(x,z){var y=-.78+.05*sin(x*2.2+.3)*cos(z*2.4)+.025*sin(x*6+z*4);return[y,.26+max(0,y+.78)*4]}
  var CELL=[[-.27,.16,.05],[.27,.16,.05]],USER=[[-.98,-.30,.42],[-.86,-.02,-.78],[1.24,-.16,-.42]],FULL=[0,0],GLOW=[0,0,0],R=.225,ROUND=11.5,JOIN=5.8;
  /* seconds of a round at which the try for each memory starts and ends */
  var TRY=[[0,1.5],[1.7,3.4]],near=0,c=0,grow=[0,0],hold=1,pair=0,rest=0;
  /* a point of the bundle of threads from p to q: wide at both ends, thin in the middle, raised by `up` */
  function thread(i,t,p,q,up,grown,b){
    var z=A[i],open=abs(2*z-1);if(open<1-grown)return put(p[0],p[1],p[2],0,1);
    var n=(i>>1)%7,dx=q[0]-p[0],dz=q[2]-p[2],l=sqrt(dx*dx+dz*dz),way=n&1?-1:1,h=n*2.399+way*(z*(8+n)+t*(.8+.12*n));
    /* thread 0 is the straight core; the others turn around it, half of them the other way */
    var o=n?.078*(.16+.84*Math.pow(open,1.5))*min(1,.2+6*min(z,1-z))*(.7+.3*sin(n*1.7+z*8-t*1.3)):0,s=o*cos(h);
    var lit=n?.50+.50*Math.pow(.5+.5*sin(z*22+n*2.1-way*t*4),2):.95;
    put(p[0]+dx*z-dz/l*s,mix(p[1],q[1],z)+up*sin(z*Math.PI)+o*sin(h),p[2]+dz*z+dx/l*s,b*lit,n?.85:.25);
  }
  return{
    prep:function(t){
      c=t%ROUND;near=floor(t/ROUND)%2;hold=1-ramp(c,JOIN,JOIN+.6);
      /* a stored link lights its memory and ages until the hub joins it with the other one */
      [0,1].forEach(function(k){var e=TRY[k][1];grow[k]=ramp(c,e,e+.7);FULL[k]=ramp(c,e,e+.3)*(1-.35*ramp(c,e,JOIN))*hold});
      pair=ramp(c,JOIN+.6,JOIN+1.5);rest=1-ramp(c,ROUND-1.2,ROUND-.3);
      GLOW[0]=GLOW[1]=0;GLOW[near]=max(FULL[0],pair*rest);GLOW[2]=max(FULL[1],pair*rest);
    },
    at:function(i,t){
      var u=i/N,k,p,q,r,e=E[i],y;
      if(u<.20)return land(i,N*.20,96,3.2,2.0,0,bed,1);
      if(u<.60){
        k=i&1;p=CELL[k];
        /* the glass cell: thin rings from top to bottom */
        if(e<.40){y=1-2*(floor(A[i]*13)+.5)/13;r=sqrt(1-y*y);q=B[i]*TAU;return put(p[0]+R*r*cos(q),p[1]+R*y,p[2]+R*r*sin(q),.20+.55*Math.pow(1-abs(r*sin(q)),2),.55)}
        /* the stored link: a cloud in the middle that fades with age */
        if(e<.68){r=.105*Math.pow(C[i],.55);y=1-2*A[i];q=B[i]*TAU+t*(.5+C[i]);var w=sqrt(1-y*y);return put(p[0]+r*w*cos(q),p[1]+r*y,p[2]+r*w*sin(q),.95*FULL[k],mix(.9,.15,FULL[k]))}
        /* the frame below: a ring for each cell, posts, and one plate with a foot */
        if(e<.76){q=A[i]*TAU;return put(p[0]+.145*cos(q),p[1]-.215,p[2]+.145*sin(q),.7,.15)}
        if(e<.90){q=A[i]*TAU;r=B[i]<.5?1:.93;return put(.58*r*cos(q),-.17-(B[i]*20&1)*.055,.05+.30*r*sin(q),.62,.2)}
        q=floor(A[i]*4)/4*TAU+.78;return put(mix(.46,.60,B[i])*cos(q),mix(-.22,-.74,B[i]),.05+mix(.22,.32,B[i])*sin(q),.5,.3);
      }
      if(u<.76){
        /* a user: a dome on three legs */
        k=i%3;p=USER[k];
        if(e<.62){ball(i,p[0],p[1],p[2],.105,.105,.105,1+.5*GLOW[k],.12+.5*GLOW[k]);if(O[1]<p[1]-.02)O[1]=p[1]-.02;return}
        q=(i%9/3|0)/3*TAU+.5;var v=A[i];return put(p[0]+mix(.07,.15,v)*cos(q),mix(p[1]-.02,bed(p[0],p[2])[0],v),p[2]+mix(.07,.15,v)*sin(q),.45,.3);
      }
      if(u<.93){
        /* after the join all threads run between the two users, over the hub */
        if(c>JOIN+.6)return thread(i,t,USER[near],USER[2],.95,pair,rest);
        k=i&1;p=USER[k?2:near];var a=CELL[k];
        if(c>TRY[k][1])return thread(i,t,a,p,0,grow[k],FULL[k]);
        /* a try: photons leave the hub in two strands that turn around the line of sight; fewer arrive at the far user */
        var f=(c-TRY[k][0])/(TRY[k][1]-TRY[k][0]),s=(B[i]*.12+floor(A[i]*4)/4+c*.45)%1;
        if(f<0)return put(a[0],a[1],a[2],0,1);
        var dx=p[0]-a[0],dy=p[1]-a[1],dz=p[2]-a[2],l=sqrt(dx*dx+dz*dz),o=.026*sin(s*Math.PI),h=s*26+(i>>3&1)*Math.PI;
        var from=R/sqrt(dx*dx+dy*dy+dz*dz),z=mix(from,.93,s),lost=k&&z>.55&&C[i]>.45?.12:1;
        return put(a[0]+dx*z-dz/l*o*cos(h),a[1]+dy*z+o*sin(h),a[2]+dz*z+dx/l*o*cos(h),(.30+.75*(1-B[i]))*lost*min(1,f*6)*min(1,(1-f)*6),.95);
      }
      /* air bubbles between the hub and C */
      k=i%26;var m=(k*.618+t*(.07+(k%5)*.012))%1,b=.012+.020*((k*.37)%1);
      ball(i,.86+.11*sin(k*2.4)+.03*sin(t*1.3+k),-.74+m*1.62,-.20+.12*cos(k*1.7),b,b,b,.95*min(1,(1-m)*5),.35);
    }};
})();

/* single cells with two flagella, and the molecules they release into the water */
SHAPE.algae=(function(){
  /* place, size, and the direction a cell swims to */
  var CELL=[[-.10,.02,.35,.30,.5],[-.84,.38,-.10,.22,-.35],[.76,.50,-.20,.25,.95],[.88,-.40,.30,.26,-.9],[-.80,-.46,.15,.23,1.0],[.24,.76,-.70,.17,-.2],[.12,-.74,-.45,.18,.35]];
  var M=CELL.length,X=[],signal=0;
  return{
    prep:function(t){
      /* the signal builds up, passes the threshold, and is thinned again */
      var c=t%16;signal=ramp(c,1,9)*(1-ramp(c,12.5,15));
      CELL.forEach(function(c,k){var a=c[4]+.10*sin(t*.35+k*1.9),d=.045*sin(t*(.5+.3*signal)+k*2);X[k]=[c[0]+sin(a)*d,c[1]+cos(a)*d,c[2],c[3],sin(a),cos(a)]});
    },
    at:function(i,t){
      var u=i/N,k=u<.70?(i%16<4?0:1+(i%16-4)%6):i%M,c=X[k],s=c[3],x,y,b,q,e=E[i],h;
      if(u<.62){
        if(e<.66){ball(i,0,0,0,.70,.92,.70,1,.45);b=O[3]*(.75+.45*signal);h=.55-.25*signal}
        /* the cup inside the cell, open towards the front */
        else if(e<.92){q=B[i]*TAU;y=-.95+1.15*A[i];x=sqrt(max(0,1-y*y));O[0]=.54*x*cos(q);O[1]=.68*y;O[2]=.54*x*sin(q);b=.12+.40*Math.pow(1-abs(x*sin(q)),1.4);h=.95}
        /* the eye spot and the core */
        else{ball(i,.10,.10,.1,.17,.17,.17,.9,.1);b=O[3];h=.1}
        x=O[0]*s;y=O[1]*s;return put(c[0]+x*c[5]+y*c[4],c[1]-x*c[4]+y*c[5],c[2]+O[2]*s,b,h);
      }
      if(u<.72){
        /* a flagellum bends back from the front of the cell and beats */
        var d=i>>5&1?1:-1,v=B[i],beat=sin(t*(2.2+2.2*signal)+k-v*2.6)*.30*v;
        x=d*(.06+1.30*Math.pow(v,.85)*(1-.18*v)+beat*.35);y=.90+.72*sin(v*2.5)*(1-.15*v)-.55*v*v+beat*.8;x=x*s+(C[i]-.5)*.010;y=y*s+(D[i]-.5)*.010;
        return put(c[0]+x*c[5]+y*c[4],c[1]-x*c[4]+y*c[5],c[2],.85*(1-.5*v),.35);
      }
      /* molecules drift away from their cell; more of them while the signal is strong */
      k=i%M;c=X[k];var age=(A[i]+t*(.035+.03*B[i]))%1,r=c[3]*(.95+2.3*sqrt(age)),z=1-2*C[i],w=sqrt(1-z*z);q=D[i]*TAU+.25*sin(t*.4+i);
      put(c[0]+r*w*cos(q),c[1]+r*z,c[2]+r*w*sin(q),e<.25+.75*signal?min(1,age*9)*(1-age)*.95:0,.9);
    }};
})();

/* ---- drawing ---- */
var VERTEX='attribute vec3 p;attribute vec2 k;uniform vec4 turn;uniform vec4 lens;uniform float size;varying float b;varying float h;'+
'void main(){vec3 q=vec3(p.x*turn.x+p.z*turn.y,p.y,p.z*turn.x-p.x*turn.y);q=vec3(q.x,q.y*turn.z-q.z*turn.w,q.y*turn.w+q.z*turn.z);'+
'float d=4.6-q.z;gl_Position=vec4(q.x*lens.x/d+lens.z,q.y*lens.y/d+lens.w,0.,1.);'+
'b=k.x*mix(.5,1.12,smoothstep(-1.2,1.1,q.z));h=k.y;gl_PointSize=size*(1.+b*.55)*4.6/d;}';
var FRAGMENT='precision mediump float;varying float b;varying float h;void main(){vec2 c=gl_PointCoord-.5;float r=dot(c,c)*4.;if(r>1.)discard;'+
'float a=1.-r;a=a*a*b;gl_FragColor=vec4(mix(vec3(.93,.96,.98),vec3(.36,.78,.93),h)*a,a*.35);}';
var data=new Float32Array(N*5),from=new Float32Array(N*5),gl=null,slot;
function shader(kind,text){var s=gl.createShader(kind);gl.shaderSource(s,text);gl.compileShader(s);return s}
function setup(){
  var g=gl.createProgram();gl.attachShader(g,shader(gl.VERTEX_SHADER,VERTEX));gl.attachShader(g,shader(gl.FRAGMENT_SHADER,FRAGMENT));gl.linkProgram(g);
  if(!gl.getProgramParameter(g,gl.LINK_STATUS))return false;
  gl.useProgram(g);slot={};['turn','lens','size'].forEach(function(n){slot[n]=gl.getUniformLocation(g,n)});
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
  [['p',3,0],['k',2,12]].forEach(function(v){var a=gl.getAttribLocation(g,v[0]);gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,v[1],gl.FLOAT,false,20,v[2])});
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.clearColor(0,0,0,0);cv.width=0;return true;
}
/* the context is made only when the reader comes near; without one the section stays a plain list */
var failed=false,lost=false;
function open(){
  if(gl||failed)return;gl=cv.getContext('webgl',{antialias:false,alpha:true,premultipliedAlpha:true});
  if(!gl||!setup()){gl=null;failed=true;mode()}
}

var rows=[].slice.call(box.querySelectorAll('.nets-row')),pause=document.getElementById('networks-pause');
/* the names are plain text in the page; each one has a button that stands in for it while the light points run */
var plain=rows.map(function(r){return r.querySelector('.nets-label')}),names=rows.map(function(r){
  var b=document.createElement('button');b.type='button';b.className='nets-label';b.setAttribute('aria-controls',r.querySelector('.nets-text').id);return b;
});
function swap(old,next){
  if(!old.parentNode)return;
  while(old.firstChild)next.appendChild(old.firstChild);
  old.parentNode.replaceChild(next,old);
}
var LONG=1.8,CALM=4.2,MORPH=.55;                           /* seconds from one shape to the next; the moment shown in a still picture */
var now=0,clock=0,age=CALM,sway=0,seen=false,running=false,playing=!still.matches,last=0,shown=false;
/* before the first view the points are scattered */
for(var i0=0;i0<N;i0++){var j0=i0*5;data[j0]=(A[i0]-.5)*5;data[j0+1]=(B[i0]-.5)*3;data[j0+2]=(C[i0]-.5)*2.4;data[j0+3]=.04;data[j0+4]=.8}

function draw(){
  if(!gl||gl.isContextLost()||!box.classList.contains('live'))return;
  var dpr=min(2,devicePixelRatio||1),w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;
  var pw=Math.round(w*dpr),ph=Math.round(h*dpr);if(cv.width!==pw||cv.height!==ph){cv.width=pw;cv.height=ph;gl.viewport(0,0,pw,ph)}
  var s=SHAPE[rows[now].getAttribute('data-shape')],m=clock/LONG,i,j,c,e,arc;s.prep(age);
  for(i=0;i<N;i++){
    s.at(i,age);j=i*5;
    if(m>=1){for(c=0;c<5;c++)data[j+c]=O[c];continue}
    /* on the way to a new shape each point starts at its own moment and leaves the straight line a little */
    e=ease(m*(1+MORPH)-E[i]*MORPH);arc=sin(e*Math.PI)*.30;
    for(c=0;c<5;c++)data[j+c]=from[j+c]+(O[c]-from[j+c])*e;
    data[j]+=arc*(B[i]-.5);data[j+1]+=arc*(C[i]-.5);data[j+2]+=arc*(D[i]-.5);
  }
  /* on a wide screen the shape stands to the right of the names */
  var big=wide.matches,z=big?min(h*.86,w*.485):min(h*1.02,w*.76),a=.16*sin(sway*.13),b=.17;
  gl.uniform4f(slot.turn,cos(a),sin(a),cos(b),sin(b));gl.uniform4f(slot.lens,z/w*4.1,z/h*4.1,big?.40:0,big?.13:.03);gl.uniform1f(slot.size,max(1.6,z/300)*dpr);
  gl.clear(gl.COLOR_BUFFER_BIT);gl.bufferSubData(gl.ARRAY_BUFFER,0,data);gl.drawArrays(gl.POINTS,0,N);
}
function tick(t){
  if(!seen||!playing||failed){running=false;return}
  var dt=min(.05,(t-last)/1000);last=t;clock+=dt;age+=dt;sway+=dt;draw();requestAnimationFrame(tick);
}
/* runs while the section is on screen; when paused, one still picture is drawn */
function wake(){
  if(!seen)return;
  if(!playing){draw();return}
  if(!running){running=true;last=performance.now();requestAnimationFrame(tick)}
}
function choose(k){
  if(k===now&&shown)return;shown=true;now=k;from.set(data);clock=playing?0:LONG;age=playing?0:CALM;
  rows.forEach(function(r,n){r.classList.toggle('on',n===k)});names.forEach(function(b,n){if(b.hasAttribute('aria-expanded'))b.setAttribute('aria-expanded',n===k)});wake();
}

/* ---- the list ---- */
/* on a wide screen one text is open at a time; on a narrow one every text is open and the picture follows the scroll.
   Text too large for a fixed screen gets the plain list */
function mode(){
  var rem=parseFloat(getComputedStyle(document.documentElement).fontSize)||16,live=!failed&&!lost&&innerWidth>=17*rem&&innerHeight>=17*rem;
  box.classList.toggle('live',live);
  names.forEach(function(b,n){if(live)swap(plain[n],b);else swap(b,plain[n]);if(live&&wide.matches)b.setAttribute('aria-expanded',n===now);else b.removeAttribute('aria-expanded')});
  wake();
}
var wait=0;
names.forEach(function(b,k){
  b.addEventListener('click',function(){clearTimeout(wait);wait=0;choose(k)});
  /* a mouse that moves over a name chooses it after a short moment; a page that scrolls under a resting mouse does not,
     and neither does one whose open text holds the keyboard focus */
  b.addEventListener('pointermove',function(e){if(e.pointerType!=='mouse'||!wide.matches||wait||k===now||!(e.movementX||e.movementY)||rows[now].querySelector('.nets-text').contains(document.activeElement))return;wait=setTimeout(function(){wait=0;choose(k)},140)});
  b.addEventListener('pointerleave',function(){clearTimeout(wait);wait=0});
});
/* narrow screen: the network just below the picture is the chosen one */
var asked=false;
function follow(){
  asked=false;if(wide.matches||!seen||!box.classList.contains('live'))return;
  var y=cv.getBoundingClientRect().bottom+innerHeight*.14,k=0;rows.forEach(function(r,n){if(r.getBoundingClientRect().top<=y)k=n});
  if(k!==now)choose(k);
}
addEventListener('scroll',function(){if(!asked){asked=true;requestAnimationFrame(follow)}},{passive:true});

/* ---- start and stop ---- */
function label(){pause.textContent=playing?'Pause':'Play'}
pause.addEventListener('click',function(){playing=!playing;label();wake()});
function motion(){playing=!still.matches;if(still.matches){age=CALM;clock=LONG}label();wake()}
if(still.addEventListener){still.addEventListener('change',motion);wide.addEventListener('change',function(){mode();follow()})}
new IntersectionObserver(function(e){if(e[e.length-1].isIntersecting)open()},{rootMargin:'100% 0px'}).observe(box);
new IntersectionObserver(function(e){seen=e[e.length-1].isIntersecting;if(!seen)return;open();if(!shown)choose(now);wake();follow()},{threshold:.05}).observe(cv);
new ResizeObserver(function(){mode();if(!running)draw()}).observe(cv);
addEventListener('resize',mode);
cv.addEventListener('webglcontextlost',function(e){e.preventDefault();lost=true;mode()});
cv.addEventListener('webglcontextrestored',function(){lost=false;failed=!setup();mode()});
label();mode();
})();
