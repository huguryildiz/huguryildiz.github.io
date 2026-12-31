/* The home page dive: pictures of camera ways rendered in Blender, driven by scroll, with live drawings of four small network models.
   Each stop below holds its own model and drawing code; the part after the stops is shared. */
(function(){
var clamp=function(v){return Math.min(1,Math.max(0,v))}, ease=function(t){t=clamp(t);return t*t*(3-2*t)}, mix=function(a,b,t){return a+(b-a)*t};
var still=matchMedia('(prefers-reduced-motion: reduce)'), el=function(i){return document.getElementById(i)}, cv=el('dive-canvas'), x=cv.getContext('2d');
var W=1,Ht=1,dpr=1,cam='wide',box=[0,0,1,1],dirty=true,playing=!still.matches;   /* shared by the stops */
var STOPS=[],ROOT='/assets/images/dive/';
/* ---- stop: air ---- */
STOPS.push((function(){
var KEY='air', $=function(i){return document.getElementById(KEY+'-'+i)}, pics={}, arrive=0, down=0, p=0;
var SCENE={"wide":{"size":[2560,1440],"cuts":{"00":[0.33656,0.54604,0.21133,0.3757],"01":[0.51905,0.5208,0.19971,0.35505],"11":[0.47212,0.44794,0.17148,0.30485],"12":[0.61608,0.43377,0.16121,0.2866],"21":[0.43806,0.39517,0.14951,0.2658],"23":[0.68285,0.3746,0.13428,0.23872],"24":[0.79361,0.36712,0.12549,0.22309],"32":[0.52488,0.3455,0.12729,0.2263],"33":[0.63119,0.33784,0.12129,0.21563],"42":[0.49345,0.31539,0.1147,0.20391]},"grid":[[[0.44222,0.73389],[0.61891,0.69833],[0.77815,0.66627],[0.92242,0.63723],[1.05373,0.61079]],[[0.40624,0.6258],[0.55786,0.60036],[0.69668,0.57707],[0.82426,0.55567],[0.94189,0.53593]],[[0.38006,0.54717],[0.51282,0.52807],[0.63578,0.51039],[0.74999,0.49396],[0.85635,0.47867]],[[0.36016,0.48739],[0.47821,0.47254],[0.58852,0.45865],[0.69184,0.44565],[0.7888,0.43345]],[[0.34452,0.44042],[0.45079,0.42853],[0.55079,0.41735],[0.64508,0.4068],[0.73411,0.39684]]],"depth":[[5.005,5.296,5.749,6.329,7.004],[5.921,6.169,6.561,7.075,7.685],[6.859,7.075,7.42,7.877,8.429],[7.814,8.003,8.31,8.721,9.222],[8.778,8.947,9.222,9.594,10.052]]},"tall":{"size":[1080,1920],"cuts":{"00":[0.04028,0.57635,0.28037,0.15771],"01":[0.26491,0.56463,0.27991,0.15745],"11":[0.25619,0.50756,0.25316,0.1424],"12":[0.45305,0.49933,0.24957,0.14038],"21":[0.24961,0.46131,0.2303,0.12954],"23":[0.60347,0.44843,0.22266,0.12524],"24":[0.77435,0.44314,0.21593,0.12146],"32":[0.40846,0.41722,0.20865,0.11737],"33":[0.56903,0.41207,0.20483,0.11522],"42":[0.39162,0.38581,0.19229,0.10817]},"grid":[[[0.18046,0.6552],[0.40487,0.64336],[0.6212,0.63193],[0.8299,0.62091],[1.03135,0.61028]],[[0.18119,0.5883],[0.38277,0.57876],[0.57783,0.56952],[0.76668,0.56058],[0.94962,0.55192]],[[0.18178,0.53393],[0.36476,0.52608],[0.54235,0.51846],[0.7148,0.51106],[0.88232,0.50387]],[[0.18227,0.48887],[0.34979,0.4823],[0.51278,0.4759],[0.67144,0.46968],[0.82594,0.46361]],[[0.18269,0.45092],[0.33715,0.44534],[0.48776,0.4399],[0.63468,0.43458],[0.77802,0.4294]]],"depth":[[7.863,7.875,8.014,8.272,8.638],[8.696,8.708,8.833,9.068,9.403],[9.562,9.572,9.686,9.901,10.209],[10.451,10.461,10.565,10.762,11.046],[11.359,11.368,11.464,11.646,11.909]]}};
var CASE={"grid":5,"step_m":100,"range_m":180,"drones":[[0,0],[0,1],[1,1],[1,2],[2,1],[2,3],[2,4],[3,2],[3,3],[4,2]],"fails":[1,2],"weak":[[3,2],[2,1],[1,1]],"moves":[[[0,0],[1,0]],[[1,1],[1,2]]],"total_m":200,"optima":1,"single_m":224,"k_before":2,"k_failed":1,"k_after":2};
var tm=0;
var air=0,links=0,fail=0,marks=0,plan=0,go=0;
var at=function(p){return[box[0]+p[0]*box[2],box[1]+p[1]*box[3]]};
/* ---- the network: positions in grid steps; links and weak points are worked out from the positions on screen ---- */
var key=function(p){return p[0]+''+p[1]}, RANGE=CASE.range_m/CASE.step_m;
var DR=CASE.drones.map(function(p){var m=CASE.moves.filter(function(m){return key(m[0])===key(p)})[0];return{id:key(p),from:p,to:m?m[1]:p,move:!!m,lost:key(p)===key(CASE.fails),pos:p,on:1}});
var gap=function(a,b){return Math.hypot(a.pos[0]-b.pos[0],a.pos[1]-b.pos[1])};
/* one network without the drone at index skip? */
function whole(set,skip){
  var left=set.filter(function(d,i){return i!==skip}),todo=[left[0]],seen=[left[0]];
  while(todo.length){var d=todo.pop();left.forEach(function(e){if(seen.indexOf(e)<0&&gap(d,e)<=RANGE+1e-9){seen.push(e);todo.push(e)}})}
  return seen.length===left.length;
}
var alive=[],weak=[],joined=true;
function check(){alive=DR.filter(function(d){return!(d.lost&&fail>.35)});joined=whole(alive,-1);weak=joined?alive.filter(function(d,i){return!whole(alive,i)}):[]}

/* a grid position, also between two grid points, to the picture: [x, y, distance from the camera] */
function spot(d){
  var S=SCENE[cam],a=S.grid[d.from[0]][d.from[1]],b=S.grid[d.to[0]][d.to[1]],za=S.depth[d.from[0]][d.from[1]],zb=S.depth[d.to[0]][d.to[1]],t=d.move?go:0,z=mix(za,zb,t);
  return[mix(a[0]*za,b[0]*zb,t)/z,mix(a[1]*za,b[1]*zb,t)/z,za/z];
}

/* ---- overlay ---- */
function label(s,p,al){x.globalAlpha=al;x.font='600 '+(W<600?14:16)+'px "Source Sans 3",sans-serif';x.textAlign='center';p=[Math.min(W-30,Math.max(30,p[0])),p[1]];x.lineWidth=4;x.lineJoin='round';x.strokeStyle='rgba(6,21,36,.85)';x.strokeText(s,p[0],p[1]);x.fillStyle='#EEF3F5';x.fillText(s,p[0],p[1]);x.globalAlpha=1}
function line(a,b,al,w,c){x.globalAlpha=al;x.beginPath();x.moveTo(a[0],a[1]);x.lineTo(b[0],b[1]);x.lineWidth=w;x.strokeStyle=c;x.stroke();x.globalAlpha=1}

/* radio, not cables: faint dots mark who hears whom, and short groups of bowed wave fronts cross the gap, widening and fading */
function route(a,b,al,r,u){var d=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(2,Math.round(d/(9*u))),i;x.globalAlpha=al;x.fillStyle='#7fdcec';x.beginPath();for(i=1;i<n;i++){var X=mix(a[0],b[0],i/n),Y=mix(a[1],b[1],i/n);x.moveTo(X+r,Y);x.arc(X,Y,r,0,7)};x.fill();x.globalAlpha=1}
/* n fronts from a to b; head: how far the first one has come, in lengths of the way */
function wave(a,b,head,n,al,u){
  var dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1,g=Math.atan2(dy,dx),j;x.lineCap='round';
  for(j=0;j<n;j++){
    var q=head-j*6.5*u/d;if(q<=0||q>=1)continue;
    var R=(5+9*q)*u,s=q*d-R,e=al*Math.min(1,q*6,(1-q)*6)*(1-.35*q);x.beginPath();x.arc(a[0]+dx/d*s,a[1]+dy/d*s,R,g-.72,g+.72);
    x.strokeStyle='#7fdcec';x.globalAlpha=e*.22;x.lineWidth=4.6*u;x.stroke();x.strokeStyle='#dff6fa';x.globalAlpha=e*.95;x.lineWidth=1.6*u;x.stroke();
  }
  x.globalAlpha=1;x.lineCap='butt';
}
/* the sender starts with a ring that opens and fades; o runs from 0 to 1 */
function ring(a,o,al,u){if(o<=0||o>=1)return;x.globalAlpha=al*(1-o)*.7;x.beginPath();x.arc(a[0],a[1],(4+20*o)*u,0,7);x.lineWidth=1.5*u;x.strokeStyle='#bfeef6';x.stroke();x.globalAlpha=1}

function scene(){
  var P=pics[cam],S=SCENE[cam],u=box[3]*(cam==='wide'?.001:.00062);          /* u: one unit of drawing size */
  if(!P.base&&!P.view)return;                                       /* nothing floats before the picture is there */
  if(P.base)x.drawImage(P.base,box[0],box[1],box[2],box[3]);
  sea(pics[cam]);                                                   /* the same view with moving waves, once its film runs */
  /* where every drone is now: hover, and the fall of the lost one */
  var A=DR.map(function(d,i){var s=spot(d),q=at(s),r=S.cuts[d.id][3]*box[3]*s[2]/2;d.r=r;
    q[1]+=Math.sin(tm*1.3+i*2.4)*r*.05*air+(d.lost?fail*fail*r*3.2:0);return q});
  /* radio links between drones in range; each drone sends in its turn, and every drone in range hears it */
  var turn=DR.map(function(d,i){return(tm*.22+i*.618)%1});
  for(var i=0;i<DR.length;i++){
    if(links>0&&!DR[i].lost)ring(A[i],turn[i]/.2,links,u*2.6);
    for(var j=0;j<DR.length;j++){
      var g=gap(DR[i],DR[j]);if(i===j||g>RANGE)continue;
      var a=links*ease((RANGE-g)/.10)*(DR[i].lost||DR[j].lost?1-ease(fail/.35):1);if(a<=.004)continue;
      if(j<i)route(A[i],A[j],a*.85,1.35*u,u);
      wave(A[i],A[j],turn[i]/.5,3,a,u*1.55);
    }
  }
  /* the planned moves: a dashed way from the old place to the new one */
  DR.forEach(function(d){if(!d.move||plan<=0)return;
    var a=at(S.grid[d.from[0]][d.from[1]]),b=at(S.grid[d.to[0]][d.to[1]]);x.setLineDash([7*u,6*u]);line(a,[mix(a[0],b[0],plan),mix(a[1],b[1],plan)],.95,2.4*u,'#EBB289');x.setLineDash([]);
    x.globalAlpha=plan*.95;x.beginPath();x.ellipse(b[0],b[1],d.r*.42,d.r*.22,0,0,7);x.lineWidth=1.8*u;x.strokeStyle='#EBB289';x.stroke();x.globalAlpha=1});
  /* drones, far ones first */
  DR.map(function(d,i){return i}).sort(function(i,j){return A[i][1]-A[j][1]}).forEach(function(i){
    var d=DR[i],c=S.cuts[d.id],k=spot(d)[2],w=c[2]*box[2]*k,h=c[3]*box[3]*k,al=d.lost?1-ease((fail-.25)/.75):1;if(!P[d.id]||al<=0)return;
    x.save();x.globalAlpha=al;x.translate(A[i][0],A[i][1]);if(d.lost)x.rotate(fail*.5);x.drawImage(P[d.id],-w/2,-h/2,w,h);x.restore();
  });
  /* weak points: a double ring, only while the loss of that drone would split the network */
  if(marks>0)weak.forEach(function(d){var q=A[DR.indexOf(d)],r=d.r*.47;[1,1.13].forEach(function(k){x.globalAlpha=marks*.95;x.beginPath();x.ellipse(q[0],q[1],r*k,r*k*.66,0,0,7);x.lineWidth=1.8*u;x.strokeStyle='#EBB289';x.stroke()});x.globalAlpha=1});
  DR.forEach(function(d,i){
    if(d.lost&&fail>0&&fail<1)label('lost',[A[i][0],A[i][1]-d.r*.6],Math.sin(Math.PI*clamp(fail)));
    /* the length of a move stands beside the middle of its way, and on a low screen above the line about the network */
    if(d.move&&plan>0){var a=at(S.grid[d.from[0]][d.from[1]]),b=at(S.grid[d.to[0]][d.to[1]]),v=[b[1]-a[1],a[0]-b[0]],l=Math.hypot(v[0],v[1]),s=v[1]<0?-1:1;
      label(CASE.step_m+' m',[(a[0]+b[0])/2+s*v[0]/l*34,Math.min(Ht-(Ht<430?72:0),(a[1]+b[1])/2+s*v[1]/l*20+6)],plan)}});
}
/* the state of the network in words, from the check above */
function tell(){
  var n=alive.length,s=!joined?'The network is partitioned.':weak.length?n+' drones, connected. '+weak.length+' critical drone'+(weak.length>1?'s.':'.'):n+' drones, connected. No critical drone.';
  if(go>0)s=(go<1?'Relocating. ':'Total movement 200 m. ')+s;
  if($('line').textContent!==s)$('line').textContent=s;
}

function place(m,n){
  /* every part of the scene follows the scroll, so it also runs backwards; without motion each text shows its end state */
  air=m?0:arrive;links=m?1:ease((p-.43)/.05);
  fail=m?+(n>1):clamp((p-.635)/.055);marks=m?+(n===2):ease((p-.69)/.03);
  plan=m?+(n>2):ease((p-.825)/.035);go=m?+(n>2):ease((p-.865)/.075);
  DR.forEach(function(d){d.pos=[mix(d.from[0],d.to[0],d.move?go:0),mix(d.from[1],d.to[1],d.move?go:0)]});check();tell();
}

return{key:KEY,film:1,fall:190,leave:150,lap:60,dip:1,title:0,N:{way:127,out:64},SCENE:SCENE,KEYS:DR.map(function(d){return d.id}),pics:pics,SPAN:[[-1,-1,.02,.12],[.43,.48,.58,.62],[.62,.66,.77,.81],[.81,.85,2,3]],left:function(w){return (W-w)*(cam==='wide'?.86:.55)},high:function(){return .5},
  place:function(q,a,d,m,n){p=q;arrive=a;down=d;place(m,n)},step:function(dt){tm+=dt},scene:function(){scene()}};
})());
/* ---- stop: deep ---- */
STOPS.push((function(){
var KEY='deep', $=function(i){return document.getElementById(KEY+'-'+i)}, pics={}, arrive=0, down=0, p=0;
var SCENE={"wide":{"size":[2560,1440],"entry":{"11-1":[0.60643,0.54079]},"at":[[0.42763,0.10812],[0.68438,0.32294],[0.51401,0.31022],[0.61245,0.82221],[0.74067,0.20963],[0.5422,0.69398],[0.81784,0.62437],[0.43086,0.40666],[0.47135,0.57146],[0.77454,0.19502],[0.49189,0.72555],[0.57929,0.61665],[0.62921,0.20887]],"half":[0.03848,0.03368,0.02947,0.0472,0.02974,0.03673,0.0445,0.0342,0.03501,0.03922,0.04496,0.03218,0.03624],"depth":[8.591,9.764,10.873,7.014,11.383,8.778,7.762,9.349,9.111,8.758,7.188,9.984,9.239],"void":[0.62959,0.48094,0.10278,8.824],"buoy":[0.62903,0.08555]},"tall":{"size":[1080,1920],"entry":{"11-1":[0.48587,0.49945]},"at":[[0.17012,0.28179],[0.60212,0.39039],[0.35658,0.38509],[0.41556,0.63334],[0.71347,0.33453],[0.36247,0.57412],[0.75037,0.53693],[0.19993,0.43207],[0.26005,0.51391],[0.71252,0.32511],[0.2394,0.58666],[0.44547,0.53735],[0.5,0.35147]],"half":[0.02512,0.02195,0.01927,0.03019,0.01948,0.02371,0.02862,0.02225,0.02269,0.02555,0.02886,0.02087,0.0237],"depth":[9.067,9.757,11.163,7.127,11.275,9.001,7.525,9.793,9.471,8.625,7.521,10.133,9.361],"void":[0.5,0.4684,0.16152,8.909],"buoy":[0.5,0.27089]}};
var NET={"f_kHz":26,"spreading":2,"noise_bandwidth_kHz":1,"rate_kbps":13.9,"sound_mps":1500,"transducer":0.8,"P_tx_W":15,"P_rx_W":1.3,"P_standby_W":0.0025,"data_bytes":3000,"header_bytes":20,"ack_bytes":20,"payloads":[3000,1500,750,600,500,375,300,250,200,150,100,75,50,30],"round_s":150,"battery_MJ":10.7,"shipping":0.5,"wind_mps":5,"wind_storm_mps":7,"sink":12,"guard_s":40.377828,"links":[[0,3,6.717585,0.333332],[0,5,4.579951,0.333485],[0,10,3.118149,0.333184],[1,12,3.058065,1.333607],[2,12,5.587591,1.333214],[3,12,3.601361,1.333332],[4,1,4.302776,0.333607],[4,6,5.723596,0.333115],[4,9,4.412658,0.333278],[5,12,3.607023,1.333512],[6,12,5.887874,1.333115],[7,2,4.360723,0.333214],[7,8,1.804884,0.333173],[7,11,6.688296,0.333586],[8,12,6.487023,1.333173],[9,12,5.160497,1.333278],[10,12,6.095115,1.333184],[11,12,2.595168,1.333586]],"calm_bytes":3000,"best_bytes":750,"rounds":298984.78,"storm":{"3000":0.40936,"1500":0.83196,"750":0.94811,"600":0.93731,"500":0.92615,"375":0.9037,"300":0.88176,"250":0.8606,"200":0.83044,"150":0.78432,"100":0.70556,"75":0.64102,"50":0.54162,"30":0.41321},"with_new_routes":[1500,0.96321]};
var tm=103.50;
var links=0,gap=0,chart=0;
var at=function(p){return[box[0]+p[0]*box[2],box[1]+p[1]*box[3]]};
/* ---- the network: every number on the page is worked out here from the model in NET (sound loss, noise, bit errors, tries, energy) ---- */
var N=NET.sink, SIZES=NET.payloads, SHOW=SIZES.slice(0,SIZES.indexOf(NET.best_bytes)+1), size_=SIZES[0], wind=NET.wind_mps, tries=[], life=0, FULL=0;
function erfc(z){var t=1/(1+z/2);return t*Math.exp(-z*z-1.26551223+t*(1.00002368+t*(.37409196+t*(.09678418+t*(-.18628806+t*(.27886807+t*(-1.13520398+t*(1.48851587+t*(-.82215223+t*.17087277)))))))))}
function noise(w){var l=Math.log10,f=NET.f_kHz;return 10*l([17-30*l(f),40+20*(NET.shipping-.5)+26*l(f)-60*l(f+.03),50+7.5*Math.sqrt(w)+20*l(f)-40*l(f+.4),-15+20*l(f)].reduce(function(a,q){return a+Math.pow(10,q/10)},0))}
/* chance that one bit arrives over d km of water */
function bit(d,w){
  var f=NET.f_kHz,a=.11*f*f/(1+f*f)+44*f*f/(4100+f*f)+2.75e-4*f*f+.003,l=Math.log10;
  var s=10*l(NET.P_tx_W)+170.8+10*l(NET.transducer)-noise(w)-10*NET.spreading*l(1000*d)-d*a;
  return 1-.5*erfc(Math.sqrt(Math.pow(10,s/10)*NET.noise_bandwidth_kHz/NET.rate_kbps));
}
/* rounds until the first battery is empty, for one packet size and one wind; also keeps the tries per packet on every link */
function lifetime(L,w,keep){
  var B=NET.rate_kbps*125,td=(L+NET.header_bytes)/B,ta=NET.ack_bytes/B,S=NET.P_standby_W,R=NET.P_rx_W,P=NET.P_tx_W,use=[];
  NET.links.forEach(function(l,k){
    var b=bit(l[2],w),pd=Math.pow(b,8*(L+NET.header_bytes)),pa=Math.pow(b,8*NET.ack_bytes),h=pd*pa,slot=td+ta+2000*l[2]/NET.sound_mps+NET.guard_s,n=l[3]*SIZES[0]/L;
    use[l[0]]=(use[l[0]]||0)+n*(S*(slot-td-ta)+P*td+R*ta+(S*(slot-td)+P*td)*(1-h)/h);
    if(l[1]!==N)use[l[1]]=(use[l[1]]||0)+n*((S*(slot-td-ta)+P*ta+R*td)/pa+S*slot*(1-pd)/h);
    if(keep)tries[k]=1/h;
  });
  return NET.battery_MJ*1e6/Math.max.apply(null,use);
}
function plan(){life=lifetime(size_,wind,true)}
/* the flows must balance, and the lifetimes must be the ones the solver wrote down */
function sure(){
  var flows=NET.links.length&&Array.apply(null,Array(N+1)).every(function(_,i){var b=0;NET.links.forEach(function(l){if(l[0]===i)b+=l[3];if(l[1]===i)b-=l[3]});return Math.abs(b-(i===N?-N:1))<5e-3});
  return flows&&Math.abs(FULL/NET.rounds-1)<1e-3&&SIZES.every(function(L){return Math.abs(lifetime(L,NET.wind_storm_mps)/FULL-NET.storm[L])<1e-3});
}

/* ---- overlay ---- */
function label(s,p,al){x.globalAlpha=al;x.font='600 '+(W<600?14:16)+'px "Source Sans 3",sans-serif';x.textAlign='center';p=[Math.min(W-30,Math.max(30,p[0])),p[1]];x.lineWidth=4;x.lineJoin='round';x.strokeStyle='rgba(6,21,36,.85)';x.strokeText(s,p[0],p[1]);x.fillStyle='#EEF3F5';x.fillText(s,p[0],p[1]);x.globalAlpha=1}
/* a straight sound path that stops short of both sensors, and a point on it */
function ends(l){var P=SCENE[cam].at,a=at(P[l[0]]),b=at(P[l[1]]),d=Math.hypot(b[0]-a[0],b[1]-a[1])||1,ga=.55*SCENE[cam].half[l[0]]*box[3],gb=(l[1]===N?.35:.55)*SCENE[cam].half[l[1]]*box[3];
  return[[a[0]+(b[0]-a[0])*ga/d,a[1]+(b[1]-a[1])*ga/d],[b[0]-(b[0]-a[0])*gb/d,b[1]-(b[1]-a[1])*gb/d]]}
var on=function(a,b,t){return[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]};

/* a fixed chance for each packet, so a paused or repeated picture stays the same */
function luck(a,b,c){var v=Math.sin(a*127.1+b*311.7+c*74.7)*43758.5453;return v-Math.floor(v)}
var AMBER=[235,178,137],CYAN=[127,220,236],tint=function(q){return'rgb('+CYAN.map(function(v,i){return Math.round(mix(v,AMBER[i],q))}).join()+')'};
function scene(){
  var B=pics[cam],S=SCENE[cam],u=box[3]*(cam==='wide'?.00115:.00068);   /* u: one unit of drawing size */
  if(!B.base&&!B.view)return;                                       /* nothing floats before the picture is there */
  if(B.base)x.drawImage(B.base,box[0],box[1],box[2],box[3]);
  if(links<=.004)return;
  /* noise from the wind: faint waves that sink from the surface and die out with depth */
  if(gap>0)for(var g=0;g<7;g++){
    var y=((g/7+tm*.035)%1),f=y*.62*Ht,X;x.globalAlpha=gap*links*.30*Math.sin(Math.PI*Math.min(1,y*4)/2)*Math.pow(1-y,1.4);x.beginPath();
    for(X=0;X<=W+12;X+=12)x.lineTo(X,f+Math.sin(X/(46*u)+g*2.1+tm*.9)*5*u*Math.sin(X/(310*u)+g)); x.lineWidth=1.4*u;x.strokeStyle='#EBB289';x.stroke();x.globalAlpha=1;
  }
  /* sound, not cables: a packet is a train of wave fronts that widens on its way; only faint dots mark the route.
     the data of one round travels as one long train or as several short ones; a train that breaks turns amber, scatters and does not arrive */
  var parts=SIZES[0]/size_,LONG=.36,len=LONG/parts,gap_=parts>1?.045:0,all=LONG+gap_*(parts-1);
  NET.links.forEach(function(l,k){
    var e=ends(l),A=e[0],Z=e[1],bad=clamp((tries[k]-1.8)/1.2),c=tint(bad),dx=Z[0]-A[0],dy=Z[1]-A[1],d=Math.hypot(dx,dy)||1,X=dx/d,Y=dy/d,i,j;
    var dots=Math.max(2,Math.round(d/(13*u)));x.fillStyle=c;x.globalAlpha=links*mix(.42,.8,bad);
    for(i=0;i<=dots;i++){x.beginPath();x.arc(A[0]+dx*i/dots,A[1]+dy*i/dots,1.05*u,0,7);x.fill()}
    x.globalAlpha=1;
    var t=tm*.17+k*.37,turn=Math.floor(t),head=(t-turn)*(1+all);
    if(luck(turn,k,3)>=.75*tries[k])return;                  /* the more tries a packet needs, the more often its link is busy */
    /* the sender starts with a ring that opens and fades */
    var o=(t-turn)/.22;if(o<1){x.globalAlpha=links*(1-o)*.7;x.beginPath();x.arc(A[0],A[1],(3+17*o)*u,0,7);x.lineWidth=1.5*u;x.strokeStyle='#bfeef6';x.stroke();x.globalAlpha=1}
    var fronts=Math.max(1,Math.round(len*d/(10.5*u)));
    for(i=0;i<parts;i++){
      var h=head-i*(len+gap_);if(h<=0||h-len>=1)continue;
      var lost=luck(k,turn,i+parts*7)<1-1/tries[k],at_=.42+.2*luck(i,k,turn),broken=lost?clamp((h-at_)/.16):0,al=links*(1-clamp((h-at_-.16)/.2)*(lost?1:0));
      if(al<=.01)continue;
      for(j=0;j<fronts;j++){
        var q=h-len*(j+.5)/fronts;if(q<=0||q>=1)continue;
        /* a front is a shallow bow across the path; broken ones drift apart and tilt */
        var w=(4.5+7.5*q)*u*(.75+.3*l[3]),off=broken*(luck(j,i,k)-.5)*26*u,tilt=broken*(luck(j,k,i+9)-.5)*1.8,ca=Math.cos(tilt),sa=Math.sin(tilt),ex=X*ca-Y*sa,ey=X*sa+Y*ca,m=[A[0]+dx*q-Y*off,A[1]+dy*q+X*off];
        x.beginPath();x.moveTo(m[0]-ey*w-ex*w*.42,m[1]+ex*w-ey*w*.42);x.quadraticCurveTo(m[0]+ex*w*.62,m[1]+ey*w*.62,m[0]+ey*w-ex*w*.42,m[1]-ex*w-ey*w*.42);
        var edge=Math.min(1,q*9,(1-q)*9)*(fronts>3?.45+.55*Math.sin(Math.PI*(j+.5)/fronts):.9);x.lineCap='round';x.strokeStyle=broken>0?'#EBB289':'#7fdcec';x.globalAlpha=al*edge*.20;x.lineWidth=4.4*u;x.stroke();
        x.strokeStyle=broken>0?'#EBB289':'#dff6fa';x.globalAlpha=al*edge*.95;x.lineWidth=1.5*u;x.stroke();x.globalAlpha=1;x.lineCap='butt';
      }
    }
  });
  /* sensors that must send most packets again carry a ring */
  NET.links.forEach(function(l,k){var q=clamp((tries[k]-1.8)/1.2)*links,i=l[0];if(q<.05)return;var h=at(S.at[i]),R=S.half[i]*box[3]*1.18;x.globalAlpha=q*.95;x.beginPath();x.ellipse(h[0],h[1],R*.68,R,0,0,7);x.lineWidth=1.8*u;x.strokeStyle='#EBB289';x.stroke();x.globalAlpha=1});
  var b=at(S.buoy);if(W>=600?b[1]+5*u>20:Ht>680)label('Buoy',W<600?[b[0]+38,b[1]+.1*box[3]]:[b[0]+58,b[1]+5*u],links);   /* on a phone, beside the foot of the buoy and below the text; a small phone has no free place for it, and on a low screen the place can be above the picture */
}
/* the state of the network in words and in the bars, from the numbers above */
var bars=SIZES.map(function(L){var i=document.createElement('i');i.style.height=100*NET.storm[L]+'%';$('bars').appendChild(i);return i});
function tell(){
  var t='Wind '+(Math.abs(wind-Math.round(wind))<.05?Math.round(wind):wind.toFixed(1))+' m/s. Data per packet '+size_+' bytes. Network lifetime '+Math.round(100*life/FULL)+'%.';
  if($('line').textContent!==t)$('line').textContent=t;
  $('sizes').style.opacity=links*chart;bars.forEach(function(e,i){e.className=SIZES[i]===size_?(life/FULL<.6?'on bad':'on'):''});
}

function place(m,n){
  /* every part of the scene follows the scroll, so it also runs backwards; without motion each text shows its end state */
  links=m?1:ease((p-.43)/.05);
  gap=m?+(n>1):ease((p-.59)/.06);wind=mix(NET.wind_mps,NET.wind_storm_mps,gap);chart=m?+(n>2):ease((p-.77)/.03);
  /* each change is complete when its text is there; the packet size steps through the sizes of the model, down to the best one */
  size_=SHOW[m?(n>2?SHOW.length-1:0):Math.round(clamp((p-.775)/.07)*(SHOW.length-1))];plan();tell();
}
FULL=lifetime(NET.calm_bytes,NET.wind_mps);if(!sure())console.error('acoustic: the numbers differ from the solver');
return{key:KEY,fall:190,leave:105,lap:30,dip:0,title:0,N:{way:80,out:48},SCENE:SCENE,KEYS:[],pics:pics,SPAN:[[-1,-1,.02,.12],[.43,.48,.58,.62],[.62,.66,.77,.81],[.81,.85,2,3]],left:function(w){return cam==='wide'?Math.max(W-w,Math.min(0,W-20-.84*w)):(W-w)*.45},high:function(){return cam==='wide'&&Ht<430?.15:.5},   /* a low screen keeps the buoy at the top in view */
  place:function(q,a,d,m,n){p=q;arrive=a;down=d;place(m,n)},step:function(dt){tm+=dt},scene:function(){scene()}};
})());
/* ---- stop: seabed ---- */
STOPS.push((function(){
var KEY='seabed', $=function(i){return document.getElementById(KEY+'-'+i)}, pics={}, arrive=0, down=0, p=0;
var SCENE={"wide":{"size":[2560,1440],"layers":{"A":[0.0306,0.33102,0.9694,0.66898],"B":[0.14453,0.33102,0.85547,0.66898],"C":[0.36393,0.30208,0.63607,0.69792],"m1":[0.5918,0.33796,0.18034,0.64352],"m2":[0.64648,0.32986,0.32031,0.64931],"uA":[0.37305,0.34954,0.31771,0.65046],"uB":[0.39583,0.35069,0.60352,0.64931],"uC":[0.66081,0.30671,0.32878,0.69329]},"at":{"mem":[[0.65746,0.38627],[0.71238,0.38548]],"user":{"A":[0.39073,0.48172],"B":[0.8923,0.60675],"C":[0.87104,0.31699]},"lens":{"HA":[0.62094,0.49463],"HB":[0.71783,0.51667],"HC":[0.71105,0.465],"A":[0.42324,0.5186],"B":[0.86106,0.63458],"C":[0.86284,0.34871]},"vent":[0.8007,0.51456],"top":[0.82364,0.03041]}},"tall":{"size":[1080,1920],"layers":{"A":[0.0,0.34792,0.77531,0.46458],"B":[0.0037,0.35486,0.9963,0.51528],"C":[0.13457,0.33333,0.8642,0.325],"m1":[0.40741,0.37917,0.09136,0.62083],"m2":[0.4284,0.37708,0.21481,0.19028],"uA":[0.12593,0.43194,0.05062,0.05833],"uB":[0.50123,0.41042,0.36543,0.21458],"uC":[0.42099,0.33472,0.31235,0.22917]},"at":{"mem":[[0.43946,0.39389],[0.49907,0.39257]],"user":{"A":[0.14419,0.43634],"B":[0.63011,0.487],"C":[0.72646,0.33814]},"lens":{"HA":[0.40249,0.43153],"HB":[0.49938,0.44063],"HC":[0.50787,0.41501],"A":[0.18313,0.44711],"B":[0.60859,0.49248],"C":[0.71541,0.35062]},"vent":[0.63059,0.41794],"top":[0.64718,0.24664]}}};
"use strict";
// Hub model: slot dynamics, legality and control rules, ported rule for rule from the research code.
// Shared as globals with js/app.js.
// ---------- model (ported rule for rule from the research code) ----------
var TAU=0.5/182, M=5, PA=0.309;
var IDLE=0, SAB=10, SAC=11;
var CMDS=["idle","tA'","tB'","tC'","tA","tB","tC","tAB","tAC","tBC","sAB","sAC"];
var LABEL=["Idle","Attempt A, keep older","Attempt B, keep older","Attempt C, keep older","Attempt A","Attempt B","Attempt C","Attempt A and B","Attempt A and C","Attempt B and C","Swap for A-B","Swap for A-C"];
// links attempted per command. An attempt drops stored links in its own slot when it needs their memory; commands 1 to 3
// are second versions of the single attempts, which keep the older of the two other stored links instead of the younger.
var ATTEMPT={1:[0],2:[1],3:[2],4:[0],5:[1],6:[2],7:[0,1],8:[0,2],9:[1,2]};
var ATT_IDX={"0":4,"1":5,"2":6,"0,1":7,"0,2":8,"1,2":9};
var USER=["A","B","C"];
var RETA=182,CEXT=0.182;
function pOfD(d){return 1-Math.exp(-RETA*TAU*Math.exp(-CEXT*d));}
var ICONS={pause:"M8 5v14M16 5v14",bolt:"M13 2L4 14h7l-1 8 9-12h-7z",swap:"M4 8h13l-3-3M20 16H7l3 3",
 hub:"M5 5h14v14H5zM9 9h6v6H9z",link:"M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1",
 clock:"M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2",drop:"M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z",
 rules:"M5 6h14M5 12h14M5 18h9M3 6h.01M3 12h.01M3 18h.01",play:"M7 4l13 8-13 8z",sliders:"M4 7h10M18 7h2M4 17h2M10 17h10M14 5v4M6 15v4",
 chart:"M4 20V4M4 20h16M8 16l4-5 3 3 5-7",table:"M4 5h16v14H4zM4 10h16M10 5v14",book:"M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM9 8h5",gauge:"M4 16a8 8 0 1 1 16 0M12 16l4-5",info:"M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8h.01"};
function ic(n,sz){return '<svg class="ic" viewBox="0 0 24 24" '+(sz?'style="width:'+sz+'px;height:'+sz+'px" ':'')+'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+ICONS[n]+'"/></svg>';}
function grp(u){return u===0?"idle":u<=9?"attempt":"swap";}
function iconOf(u){return {idle:"pause",attempt:"bolt",swap:"swap"}[grp(u)];}
function chip(u){return '<span class="chip g-'+grp(u)+'">'+ic(iconOf(u),14)+LABEL[u]+'</span>';}

function legal(inv,u){
  if(u===IDLE||(u>=4&&u<=9))return true;  // an attempt makes the room it needs
  if(u>=1&&u<=3){for(var x=0;x<3;x++)if(x!==u-1&&!(inv[x]>0))return false;return true;}  // both other links stored
  var j=u===SAB?1:2;
  return inv[0]>0&&inv[j]>0&&inv[0]+inv[j]<=M;
}
// links that a legal command drops before its attempts: the stored links it attempts, then as many others as do not fit
// in the two memories, oldest first (ties C, B, A); a second version drops the younger of the two others instead
function drops(inv,u){
  var S=ATTEMPT[u];if(!S)return [];
  var others=[0,1,2].filter(function(x){return inv[x]>0&&S.indexOf(x)<0;}).sort(function(a,b){return (inv[b]-inv[a])||(b-a);});
  var gone=u>=4?others.slice(0,Math.max(0,others.length+S.length-2)):others.slice(1);
  return [0,1,2].filter(function(x){return gone.indexOf(x)>=0||(inv[x]>0&&S.indexOf(x)>=0);});
}
function pick(prio,dAB,dAC){return prio==="AB"?0:prio==="AC"?1:(dAB>=dAC?0:1);}
function fill(inv,j,p){
  var held=[];for(var x=0;x<3;x++)if(inv[x]>0)held.push(x);
  var free=2-held.length,part=1+j;
  var miss=[0,part].filter(function(y){return inv[y]===0;});
  if(miss.length>free)miss=miss.sort(function(a,b){return (p[b]-p[a])||(a-b);}).slice(0,free);
  var S=miss.slice();
  if(S.length<free){
    [0,2-j].filter(function(y){return inv[y]===0&&S.indexOf(y)<0;}).forEach(function(y){if(S.length<free)S.push(y);});
  }
  if(!S.length)return IDLE;
  return ATT_IDX[S.slice().sort(function(a,b){return a-b;}).join(",")];
}
// What a rule sees of the memories. A stored link counts as absent when it is older than the cutoff ("cut"), when it
// expires at the end of this slot and cannot be swapped now ("last"), or when it is the older one of two links that
// cannot be swapped ("older", ties C, B, A). It stays stored until an attempt needs its memory or it expires.
// Returns the swap to perform (or null), the links seen and the reason per absent link.
function view(inv,cut){
  var why={},seen=inv.slice();
  function pair(x,y){return x!==y&&(x===0||y===0)&&inv[x]+inv[y]<=M;}
  var within=[0,1,2].filter(function(x){if(inv[x]>0&&cut!==undefined&&inv[x]>cut)why[x]="cut";return inv[x]>0&&!why[x];});
  within.forEach(function(x){if(inv[x]>=M-1&&!within.some(function(y){return pair(x,y);}))why[x]="last";});
  var held=within.filter(function(x){return !why[x];}),swap=null;
  if(held.indexOf(0)>=0&&held.indexOf(1)>=0&&pair(0,1))swap=SAB;
  else if(held.indexOf(0)>=0&&held.indexOf(2)>=0&&pair(0,2))swap=SAC;
  else if(held.length===2)why[inv[held[0]]>inv[held[1]]?held[0]:held[1]]="older";
  for(var x=0;x<3;x++)if(why[x])seen[x]=0;
  return {swap:swap,seen:seen,why:why};
}
// executed command of an attempt chosen on the view: the version that keeps every link the rule sees
function translate(inv,seen,u){
  if(u===IDLE)return IDLE;
  var c=[u];if(ATTEMPT[u].length===1)c.push(1+ATTEMPT[u][0]);
  for(var i=0;i<c.length;i++)if(legal(inv,c[i])&&!drops(inv,c[i]).some(function(x){return seen[x]>0;}))return c[i];
  throw new Error("no version of "+CMDS[u]+" keeps the links the rule sees");
}
// age cutoff of each rule: k where the page offers it, 4 for the channel-dependent threshold, none elsewhere
function cutOf(rule,s){return {fixAB:1,fixAC:1,fixAoE:1,sw:1,deadline:1}[rule]?s.k:rule==="chthr"?4:undefined;}
// the state as the rule reads it: the links seen in place of the stored ones
function seenState(s,v){var o={};for(var k in s)o[k]=s[k];o.inv=v.seen;return o;}
function cmp(a,b){for(var i=0;i<a.length;i++){if(a[i]>b[i])return 1;if(a[i]<b[i])return -1;}return 0;}
function n2req(inv,dAB,dAC,p){
  var sc=[];
  [[0,dAB],[1,dAC]].forEach(function(jd){var pr=1;[0,1+jd[0]].forEach(function(x){if(inv[x]===0)pr*=p[x];});sc.push(jd[1]*pr);});
  return sc[0]>=sc[1]?0:1;
}
// request j's fill command, its attempt set and its success chance pi_j (0 when a missing link is not attempted)
function attemptJ(inv,j,p){
  var u=fill(inv,j,p),S=ATTEMPT[u]||[],pi=1;
  [0,1+j].forEach(function(x){if(inv[x]===0)pi*=S.indexOf(x)>=0?p[x]:0;});
  return [u,S,pi];
}
// age term of request j: stored ages of its held links, plus 1/p per missing link for the proxy
function ageTerm(inv,j,p,age){
  var a=inv[0]+inv[1+j];
  if(age==="proxy")[0,1+j].forEach(function(x){if(inv[x]===0)a+=1/p[x];});
  return a;
}
// penalty and saving index: I_j = w_j d_j pi_j / (1 + beta age_j); idle below kappa; ties larger AoE, then A-B
function faIndex(s,r){
  var inv=s.inv,d=[s.dAB,s.dAC],I=[0,1].map(function(j){return (j===1?r.w:1)*d[j]*attemptJ(inv,j,s.p)[2]/(1+r.beta*ageTerm(inv,j,s.p,r.age));});
  if(Math.max(I[0],I[1])<r.kappa)return IDLE;
  var j=(I[1]>I[0]||(I[1]===I[0]&&d[1]>d[0]))?1:0;
  return attemptJ(inv,j,s.p)[0];
}
var OFF=1e9;  // a threshold this high never fires
// The choice of each rule on the links it sees; it is asked only when no swap is possible, so at most one link is seen.
var CHOICE={
  // switch family: A-B rescue when its AoE passes tau in the channel states the variant names, else the index
  rescue:function(s){
    var r=s.rs,good=s.z!==0,tau=r.variant==="bad"?(good?OFF:r.tau):r.variant==="good"?(good?r.tau:OFF):r.tau;
    if(s.dAB>tau){var u0=attemptJ(s.inv,0,s.p)[0];if(u0!==IDLE)return u0;}
    return faIndex(s,r);
  },
  // channel-dependent age threshold: A-B above tAB, A-C above the threshold of the current C state
  chthr:function(s){
    var c=s.ct,tAC=s.z!==0?c.tAC1:c.tAC0,a0=s.dAB>c.tAB,a1=s.dAC>tAC;
    var r0=attemptJ(s.inv,0,s.p),r1=attemptJ(s.inv,1,s.p),U0=r0[2],U1=c.w*r1[2];
    if(a0&&a1)return (U1>U0||(U1===U0&&s.dAC>s.dAB))?r1[0]:r0[0];
    return a0?r0[0]:a1?r1[0]:IDLE;
  },
  fixAB:function(s){return fill(s.inv,pick("AB",s.dAB,s.dAC),s.p);},
  fixAC:function(s){return fill(s.inv,pick("AC",s.dAB,s.dAC),s.p);},
  fixAoE:function(s){return fill(s.inv,pick("AoE",s.dAB,s.dAC),s.p);},
  sw:function(s){
    var inv=s.inv,prio="AB";
    var a0=s.ha?s.ha:inv[0];
    if(inv[0]&&!inv[1]&&!inv[2]&&a0<=M-2&&a0>s.theta)prio="AC";
    return fill(inv,pick(prio,s.dAB,s.dAC),s.p);
  },
  n1:function(s){
    var inv=s.inv,p=s.p,free=2-inv.filter(function(a){return a>0;}).length,best=null;
    [4,5,6,7,8,9].forEach(function(ui){
      var S=ATTEMPT[ui];
      if(S.length>free||S.some(function(x){return inv[x]>0;}))return;
      var val=0;
      [[0,s.dAB],[1,s.dAC]].forEach(function(jd){var pr=1;[0,1+jd[0]].forEach(function(x){pr*=inv[x]?1:(S.indexOf(x)>=0?p[x]:0);});val+=jd[1]*pr;});
      var key=[val,S.reduce(function(a,x){return a+p[x];},0),S.indexOf(1)>=0?1:0];
      if(!best||cmp(key,best.key)>0)best={key:key,ui:ui};
    });
    return best?best.ui:IDLE;
  },
  n2:function(s){return fill(s.inv,n2req(s.inv,s.dAB,s.dAC,s.p),s.p);},
  deadline:function(s){
    var inv=s.inv,a=s.ha?s.ha:inv[0];
    if(inv[0]&&!inv[1]&&!inv[2]){
      var h=Math.min(M-a-1,s.k-a);
      if(h>0){
        var sc=[];
        [[1,s.dAB],[2,s.dAC]].forEach(function(jd){
          var j=jd[0],d=jd[1],Pj=1-Math.pow(1-s.p[j],h),W=Math.min(s.D,d+h+1)-Math.min(s.D,a+h+1);
          sc.push([s.q*Pj*W*(j===2?s.beta:1.0),s.p[j],-j,j]);
        });
        var best=sc.reduce(function(x,y){return cmp(y,x)>0?y:x;});
        return ATT_IDX[String(best[3])];
      }
    }
    return fill(inv,n2req(inv,s.dAB,s.dAC,s.p),s.p);
  }
};
// full rules: swap when the links seen allow it, else choose on them and run the attempt that keeps them
var RULES={idle:function(){return IDLE;}};  // always idle never swaps
Object.keys(CHOICE).forEach(function(r){RULES[r]=function(s){
  var v=view(s.inv,cutOf(r,s));
  return v.swap!==null?v.swap:translate(s.inv,v.seen,CHOICE[r](seenState(s,v)));
};});
// one slot: returns the executed command, the dropped links, the random draws and the new state
function stepSlot(inv,dAB,dAC,u,p,q,D,rnd){
  if(!legal(inv,u))u=IDLE;
  var n2=inv.slice(),ev=null,draws=[],attempts=0,swapRes=null,dropped=drops(inv,u);
  dropped.forEach(function(x){n2[x]=0;});  // gone even when the attempt fails
  if(ATTEMPT[u]){
    ATTEMPT[u].forEach(function(x){
      attempts++;var ok=rnd()<p[x];draws.push({x:x,ok:ok});
      if(ok)n2[x]=-1;
    });
  }else if(u===SAB||u===SAC){
    var j=u===SAB?1:2,ok=rnd()<q;
    swapRes={ok:ok,j:j-1,sum:inv[0]+inv[j],a:inv[0],b:inv[j]};
    n2[0]=n2[j]=0;
    if(ok)ev={j:j-1,r:inv[0]+inv[j]};
  }
  var aged=[],expired=[];
  for(var x=0;x<3;x++){
    var a=n2[x];
    if(a===0){aged.push(0);continue;}
    a=a===-1?1:a+1;
    if(a>M-1){aged.push(0);expired.push(x);}else aged.push(a);
  }
  var nAB=Math.min(D,dAB+1),nAC=Math.min(D,dAC+1);
  if(ev){if(ev.j===0)nAB=Math.min(D,ev.r);else nAC=Math.min(D,ev.r);}
  return {u:u,inv:aged,dAB:nAB,dAC:nAC,draws:draws,attempts:attempts,swap:swapRes,expired:expired,dropped:dropped};
}

var tm=0;
var at=function(p){return[box[0]+p[0]*box[2],box[1]+p[1]*box[3]]};
/* ---- hub model: same slot rule as the study code, Max-Weight choosing the request ---- */
var SLOT=1.4, Q=.9, CAP=150, PB=.10, PG=pOfD(3.32), PI=.359, L=4;
var seed=11, rnd=function(){seed=(seed*16807)%2147483647;return seed/2147483647};
var hold=1;                                                /* channel of C set by the text on screen; null lets it switch by itself */
var st={inv:[0,0,0],dAB:9,dAC:6,z:1}, cell=[-1,-1,-1], cur=null, t0=0;
function speak(e,u){
  /* two parts: what the hub does, then what came of it */
  var n=function(l){return l.map(function(i){return USER[i]}).join(' and ')};
  if(e.swap)return['Swapping the links of A and '+USER[e.swap.j+1]+'.',e.swap.ok?'A and '+USER[e.swap.j+1]+' now share an entangled pair.':'It fails, and both links are used up.'];
  if(!ATTEMPT[u])return['The hub waits.',''];
  var got=e.draws.filter(function(d){return d.ok}).map(function(d){return d.x}), c=!st.z&&ATTEMPT[u].indexOf(2)>=0;
  return['Trying '+n(ATTEMPT[u])+(!c?'.':ATTEMPT[u].length>1?', with bubbles in the path to C.':' through the bubbles.'),got.length?'Link with '+n(got)+' stored.':'No link this time.'];
}
function say(t){var s=cur.text[0]+(t>(cur.e.swap?.4:.55)?' '+cur.text[1]:'');if($('line').textContent!==s)$('line').textContent=s}
function next(){
  /* apply the slot that just ended */
  if(cur){st={inv:cur.e.inv,dAB:cur.e.dAB,dAC:cur.e.dAC,z:hold!=null?hold:rnd()<(cur.z?1-(1-PI)/(PI*L):1/L)?1:0};cell=cur.after}
  var p=[PA,PA,st.z?PG:PB], s={inv:st.inv,dAB:st.dAB,dAC:st.dAC,p:p,q:Q,D:CAP,z:st.z}, u=RULES.n2(s), e=stepSlot(st.inv,st.dAB,st.dAC,u,p,Q,CAP,rnd);
  /* give each new link the memory that is free after the drops of this slot */
  var held=cell.slice(), after=cell.slice(); e.dropped.forEach(function(k){held[k]=after[k]=-1});
  if(e.swap)after[0]=after[e.swap.j+1]=-1;
  e.draws.forEach(function(d){if(d.ok)after[d.x]=after.indexOf(0)<0?0:1});
  var made=after.slice(); e.expired.forEach(function(k){after[k]=-1});
  cur={u:u,e:e,inv:st.inv,z:st.z,held:held,made:made,after:after,text:speak(e,u)};
}

var full=box,lean=0;
/* the view leans towards the path to C while the text speaks of it */
function look(){var z=1+(cam==='wide'?.20:.12)*lean,f=cam==='wide'?[.80,.42]:[.60,.40],w=full[2]*z,h=full[3]*z;box=[full[0]-f[0]*(w-full[2]),full[1]-f[1]*(h-full[3]),w,h]}
function layer(k,a){
  var i=pics[cam][k];if(!i||a<=.004)return;var r=SCENE[cam].layers[k],p=at(r);
  x.globalAlpha=Math.min(1,a);x.drawImage(i,p[0],p[1],r[2]*box[2],r[3]*box[3]);
}

/* ---- overlay ---- */
function label(s,p,dx,dy,al){x.globalAlpha=al==null?1:al;x.font='600 '+(W<600?14:16)+'px "Source Sans 3",sans-serif';x.textAlign=al==null?'center':dx<0?'right':'left';x.lineWidth=4;x.lineJoin='round';x.strokeStyle='rgba(6,21,36,.8)';x.strokeText(s,p[0]+dx,p[1]+dy);x.fillStyle='#EEF3F5';x.fillText(s,p[0]+dx,p[1]+dy);x.globalAlpha=1}
/* entanglement looks as on the Research page: a clear ball with two orbits at each end, and twisted threads between them.
   The colours go from cyan at the balls to violet in the middle. */
var END=[95,208,230],MID=[128,72,240],CORE=[196,166,255];
function tone(a,b,t,v){return 'rgba('+a.map(function(c,i){return Math.round(mix(c,b[i],t))}).join(',')+','+Math.max(0,v).toFixed(3)+')'}
/* threads along the curve a-m-b, wide near the balls and thin in the middle.
   o.al strength, o.grow 0 to 1 (light leaves both ends and meets in the middle), o.age 1 to 4 (older is fainter and more broken), o.n threads, o.wide largest width, o.sd shape */
function strands(a,m,b,o){
  if(o.al<=.004||o.grow<=.004)return;
  var N=72,len=Math.hypot(b[0]-a[0],b[1]-a[1]),old=clamp((o.age-1)/3),amp=Math.min(o.wide,len*.075),P=[],T=tm,i,k;
  /* points, normals and width of the bundle along the curve */
  for(i=0;i<=N;i++){var f=i/N,g=1-f,dx=g*(m[0]-a[0])+f*(b[0]-m[0]),dy=g*(m[1]-a[1])+f*(b[1]-m[1]),d=Math.hypot(dx,dy)||1;
    P.push([g*g*a[0]+2*g*f*m[0]+f*f*b[0],g*g*a[1]+2*g*f*m[1]+f*f*b[1],-dy/d,dx/d,amp*(.17+.83*Math.pow(Math.abs(2*f-1),1.7))*Math.min(1,.25+7*Math.min(f,g))])}
  /* colour along the curve; soft gaps open in it as the link ages */
  var paint=function(mid,v){var q=x.createLinearGradient(a[0],a[1],b[0],b[1]);for(var n=0;n<=48;n++){var u=n/48,open=Math.abs(2*u-1),gap=Math.min(1,old*1.25)*(.5+.5*Math.sin(u*50+o.sd));
    q.addColorStop(u,tone(mid,END,ease((open-.1)/.85),v*(1-gap)*clamp((open-1+o.grow*1.06)/.06)))}return q};
  var way=function(off){x.beginPath();for(var n=0;n<=N;n++){var q=P[n],w=off?off(n/N)*q[4]:0;x.lineTo(q[0]+q[2]*w,q[1]+q[3]*w)}x.stroke()};
  var S=o.al*(1-.45*old);
  x.save();x.globalCompositeOperation='lighter';x.lineJoin='round';
  /* soft light around the bundle */
  x.strokeStyle=paint(MID,S*.045);for(k=1;k<=8;k++){x.lineWidth=2+amp*.9*k*k/64;way()}
  /* threads twist around the middle line, half of them the other way */
  for(k=0;k<o.n;k++){(function(n,s){x.strokeStyle=paint(MID,S*(n%3?.36:.60));x.lineWidth=n%3?.9:1.4;
    way(function(f){return Math.cos(n*2.399+o.sd+s*(f*(5+n*.55)+T*(.5+.05*n)))*(.62+.38*Math.sin(n*1.7+f*9-T*.9))})})(k,k%2?-1:1)}
  /* bright core */
  x.lineWidth=1.8;x.strokeStyle=paint(CORE,S*.6);way();
  x.restore();
}
/* one end of an entangled pair: a clear ball with a bright heart; hand is the sense in which its orbits turn */
function ball(p,r,al,hand){
  if(al<=.004)return;
  x.save();x.translate(p[0],p[1]);x.globalCompositeOperation='lighter';
  var g=x.createRadialGradient(0,0,0,0,0,r);
  [[0,CORE,MID,0,.95],[.15,CORE,MID,.1,.9],[.30,CORE,MID,.8,.55],[.46,MID,END,.1,.26],[.80,MID,END,.9,.16],[.93,END,END,0,.38],[.985,END,END,0,.62],[1,END,END,0,0]].forEach(function(q){g.addColorStop(q[0],tone(q[1],q[2],q[3],q[4]*al))});
  x.fillStyle=g;x.beginPath();x.arc(0,0,r,0,7);x.fill();
  /* two orbits, each with a point that runs along it */
  x.strokeStyle=x.fillStyle=tone([165,236,245],END,0,.75*al);x.lineWidth=Math.max(.8,r*.035);
  [[.35,.40,2.1],[-.75,.66,-1.7]].forEach(function(q){var w=hand*q[2]*tm;x.save();x.rotate(q[0]);
    x.beginPath();x.ellipse(0,0,r*.8,r*.8*q[1],0,0,7);x.stroke();x.beginPath();x.arc(r*.8*Math.cos(w),r*.8*q[1]*Math.sin(w),Math.max(1.4,r*.10),0,7);x.fill();x.restore()});
  x.restore();
}
/* a stored link between a memory cell and a user; it is smaller than a delivered pair */
function link(a,b,age,al,grow,sd){
  var m=[(a[0]+b[0])/2,Math.min(a[1],b[1])-Math.hypot(a[0]-b[0],a[1]-b[1])*.20],r=box[3]*(cam==='wide'?.028:.016),v=al*(1-.15*(age-1));
  strands(a,m,b,{al:al,grow:grow,age:age,n:10,wide:r*.85,sd:sd});ball(a,r,v,1);ball(b,r,v,-1);
}
/* light pulses that run along a spoke during an attempt */
function pulses(k,t,al){
  var a=at(SCENE[cam].at.lens['H'+k]),b=at(SCENE[cam].at.lens[k]);
  for(var i=0;i<4;i++){var f=(t*1.6+i/4)%1,g=x.createRadialGradient(0,0,0,0,0,7),v=al*Math.sin(f*Math.PI);
    if(k==='C'&&!cur.z&&f>.5)v*=.18;                       /* bubbles scatter the light before C */
    g.addColorStop(0,'rgba(200,214,255,'+v+')');g.addColorStop(1,'rgba(90,120,255,0)');x.save();x.translate(mix(a[0],b[0],f),mix(a[1],b[1],f));x.fillStyle=g;x.fillRect(-7,-7,14,14);x.restore()}
}
/* air bubbles: a few in the good channel, a curtain in the bad one */
var BUB=[];for(var i=0;i<130;i++)BUB.push([rnd(),rnd(),rnd()]);
var fog=0;
function bubbles(T){
  var v=at(SCENE[cam].at.vent),h=(v[1]-at(SCENE[cam].at.top)[1]),n=mix(10,BUB.length,fog);
  for(var i=0;i<n;i++){var b=BUB[i],f=(b[0]+T*(.10+.07*b[1]))%1,r=(1+2.6*b[2]*b[2])*(.7+.7*f)*h/330,al=Math.min(1,f*9)*(1-f)*.95*Math.min(1,n-i);
    var px=v[0]+((b[1]-.5)*.11+(b[2]-.5)*.17*f+.012*Math.sin(T*2.1+i))*h,py=v[1]-f*h;
    x.globalAlpha=al;x.beginPath();x.arc(px,py,r,0,7);x.fillStyle='rgba(150,195,220,.16)';x.fill();x.lineWidth=.9;x.strokeStyle='rgba(205,230,242,.75)';x.stroke();
    x.beginPath();x.arc(px-r*.35,py-r*.35,r*.28,0,7);x.fillStyle='#fff';x.fill()}
  x.globalAlpha=1;
}

/* fine particles, each at its own depth; they rise past the view as the camera sinks */
var MOTE=[];for(i=0;i<150;i++)MOTE.push([rnd(),rnd(),rnd()]);
function water(){
  var k=1-arrive;
  x.fillStyle='#cfe6ee';
  MOTE.forEach(function(m){var z=.35+m[2]*m[2]*1.3,y=((m[1]-down*z*2.6)%1+1)%1,e=Math.min(1,y*8,(1-y)*8);
    x.globalAlpha=k*e*(.12+.40*m[2]);x.beginPath();x.arc(m[0]*W,y*Ht,.6+1.5*m[2]*m[2],0,7);x.fill()});
  x.globalAlpha=1;
}
function scene(){
  if(!cur)return;
  var P=pics[cam],S=SCENE[cam].at,t=clamp((tm-t0)/SLOT),e=cur.e,try_=ATTEMPT[cur.u]||[];
  x.setTransform(dpr,0,0,dpr,0,0);x.globalCompositeOperation='source-over';x.globalAlpha=1;x.fillStyle='#061524';x.fillRect(0,0,W,Ht);
  say(t);
  if(!P.base&&!P.view)return;                                       /* nothing floats before the picture is there */
  if(P.base)x.drawImage(P.base,box[0],box[1],box[2],box[3]);
  /* light added by the beams, the memories and the user stations */
  var beam=ease(t/.12)*(1-ease((t-.52)/.14)), got=ease((t-.50)/.12), end=ease((t-.90)/.10), swapT=e.swap?ease((t-.18)/.22):0;
  x.globalCompositeOperation='lighter';
  try_.forEach(function(k){layer(USER[k],beam*(k===2&&!cur.z?.42:1))});
  var on=[0,1,2].map(function(k){
    var was=cur.held[k]>=0?1:0,made=e.draws.some(function(d){return d.x===k&&d.ok})?got:0;
    var a=Math.max(was,made)*(e.swap&&(k===0||k===e.swap.j+1)?1-swapT:1)*(e.expired.indexOf(k)>=0?1-end:1);return a});
  on.forEach(function(a,k){if(a>0){var fresh=[1,1,.82,.64,.48][cur.inv[k]||1];layer('m'+(cur.made[k]>=0?cur.made[k]+1:cur.held[k]+1),a*fresh);layer('u'+USER[k],a*fresh)}});
  try_.forEach(function(k){pulses(USER[k],(tm-t0)/SLOT,beam)});
  x.globalCompositeOperation='source-over';
  bubbles(tm);
  /* stored links */
  on.forEach(function(a,k){if(a<=0)return;var m=cur.made[k]>=0?cur.made[k]:cur.held[k],held=cur.held[k]>=0,age=held?cur.inv[k]:1;
    /* the threads age smoothly over the start of a slot; a new link grows from both ends */
    link(at(S.mem[m]),at(S.user[USER[k]]),age>1?age-1+ease(t/.25):1,a,held?1:ease((t-.52)/.22),1+k*2.1)});
  /* a delivered pair: threads from user to user, which grow from both ends */
  if(e.swap&&e.swap.ok){var a=ease((t-.18)/.10)*(1-ease((t-.90)/.10)),A=at(S.user.A),B=at(S.user[USER[e.swap.j+1]]),r=box[3]*(cam==='wide'?.045:.024);
    var top=Math.min(at(S.mem[0])[1],A[1],B[1])-box[3]*.17;
    strands(A,[(A[0]+B[0])/2,top-(A[1]+B[1]-2*at(S.mem[0])[1])*.3],B,{al:a,grow:ease((t-.20)/.22),age:1,n:15,wide:r*.9,sd:.7});ball(A,r,a,1);ball(B,r,a,-1)}
  /* names, and the age of each stored link beside its memory */
  var up=box[3]*(cam==='wide'?.070:.040);
  'ABC'.split('').forEach(function(k){var p=at(S.user[k]);label(k,p,0,-up)});
  on.forEach(function(a,k){if(a<.05||cur.held[k]<0)return;var m=cur.held[k];label(USER[k]+', age '+cur.inv[k],at(S.mem[m]),(m?1:-1)*box[3]*(cam==='wide'?.075:.034),cam==='wide'?5:m?12:26,a)});
}

/* without motion each text gets one telling moment of the run: a stored link, a try through the bubbles, a delivered pair */
var posed=-1;
function pose(n){
  if(n===posed)return;posed=n;
  for(var i=0;i<2000;i++){next();var e=cur.e,held=cur.held.some(function(v){return v>=0}),u=ATTEMPT[cur.u]||[];
    if(n===3?e.swap&&e.swap.ok:held&&!e.swap&&(n<2?cur.z&&u.length:!cur.z&&u.indexOf(2)>=0))break}
  t0=tm-SLOT*(n===3?.6:.3);dirty=true;
}
/* bubbles follow the text at once; the hub meets the new channel in its next slot */
function settle(dt){var f=((hold==null?cur.z:hold)?0:1)-fog;if(Math.abs(f)>.004){fog+=f*(playing?Math.min(1,dt*2.5):1);dirty=true}}
function place(m,n){
  lean=m?0:ease((p-.62)/.07)*(1-ease((p-.80)/.07));
  /* C is clear while the hub is introduced, fades with the bubble text, then switches by itself */
  hold=p<.62?1:p<.83?0:null;
  if(m&&!playing)pose(n);
}
next();
return{key:KEY,fall:150,leave:95,lap:35,dip:0,title:0,N:{way:127,out:48},SCENE:SCENE,KEYS:['A','B','C','m1','m2','uA','uB','uC'],pics:pics,SPAN:[[-1,-1,.02,.12],[.43,.48,.60,.64],[.64,.68,.79,.83],[.83,.87,2,3]],left:function(w){return (W-w)*(cam==='wide'?.86:.42)},high:function(){return cam==='wide'?.55:.5},
  place:function(q,a,d,m,n){p=q;arrive=a;down=d;place(m,n)},step:function(dt){tm+=dt;if(tm-t0>=SLOT){t0+=SLOT;next()}},scene:function(){full=box;look();scene()},settle:settle,over:function(w){var a=arrive;arrive=1-(1-a)*w;water();arrive=a},rise:function(t){var a=arrive,d=down;arrive=1-ease(t/.25);down=1-t;water();arrive=a;down=d}};
})());
/* ---- stop: light ---- */
STOPS.push((function(){
var KEY='light', $=function(i){return document.getElementById(KEY+'-'+i)}, pics={}, arrive=0, down=0, p=0;
var SCENE={"wide":{"size":[2560,1440],"cells":[{"at":[0.63979,0.62025],"front":[0.58712,0.5004],"side":[0.65961,0.39971],"depth":15.496,"r":0.09142,"cut":[0.23404,0.41606]},{"at":[0.82328,0.36519],"front":[0.88181,0.28759],"side":[0.88771,0.30776],"depth":17.89,"r":0.07375,"cut":[0.1888,0.33564]},{"at":[0.52586,0.3227],"front":[0.5428,0.21779],"side":[0.4861,0.2056],"depth":18.852,"r":0.06778,"cut":[0.17352,0.30847]},{"at":[0.69688,0.2009],"front":[0.6396,0.17019],"side":[0.62349,0.23732],"depth":19.734,"r":0.06334,"cut":[0.16215,0.28827]},{"at":[0.44148,0.68727],"front":[0.49853,0.63932],"side":[0.4999,0.7133],"depth":17.867,"r":0.06996,"cut":[0.1791,0.3184]},{"at":[0.87232,0.79005],"front":[0.8459,0.66252],"side":[0.9159,0.61299],"depth":17.296,"r":0.07869,"cut":[0.20145,0.35813]},{"at":[0.6946,0.83238],"front":[0.75,0.8622],"side":[0.72437,0.84411],"depth":18.54,"r":0.06592,"cut":[0.16876,0.30001]},{"at":[0.65111,0.43713],"front":[0.6872,0.51112],"side":[0.72932,0.45151],"depth":21.734,"r":0.05879,"cut":[0.1505,0.26756]},{"at":[0.84722,0.18542],"front":[0.87157,0.09335],"side":[0.85074,0.06286],"depth":21.603,"r":0.05786,"cut":[0.14812,0.26333]},{"at":[0.52921,0.8173],"front":[0.48889,0.75463],"side":[0.5051,0.69769],"depth":21.581,"r":0.05792,"cut":[0.14828,0.2636]},{"at":[0.41554,0.43883],"front":[0.46703,0.42257],"side":[0.47716,0.51168],"depth":22.248,"r":0.05619,"cut":[0.14385,0.25573]},{"at":[0.85038,0.55051],"front":[0.80232,0.584],"side":[0.78199,0.60363],"depth":22.694,"r":0.05753,"cut":[0.14728,0.26183]},{"at":[0.46238,0.20679],"front":[0.4384,0.13404],"side":[0.39378,0.18362],"depth":24.177,"r":0.05285,"cut":[0.1353,0.24053]},{"at":[0.71259,0.60582],"front":[0.75479,0.56131],"side":[0.75852,0.5272],"depth":24.808,"r":0.05319,"cut":[0.13617,0.24207]}]},"tall":{"size":[1080,1920],"cells":[{"at":[0.41022,0.64352],"front":[0.34529,0.59678],"side":[0.43466,0.5575],"depth":19.61,"r":0.11219,"cut":[0.28721,0.16155]},{"at":[0.70132,0.5],"front":[0.77152,0.47013],"side":[0.78967,0.47534],"depth":21.529,"r":0.09367,"cut":[0.2398,0.13488]},{"at":[0.35928,0.48191],"front":[0.38144,0.44031],"side":[0.31488,0.43418],"depth":22.871,"r":0.08417,"cut":[0.21548,0.1212]},{"at":[0.55093,0.42508],"front":[0.47894,0.41239],"side":[0.45195,0.44106],"depth":23.471,"r":0.08202,"cut":[0.20997,0.11811]},{"at":[0.27714,0.5615],"front":[0.34729,0.54225],"side":[0.34243,0.57091],"depth":21.999,"r":0.0875,"cut":[0.224,0.126]},{"at":[0.69134,0.68022],"front":[0.65864,0.62979],"side":[0.74962,0.60948],"depth":21.022,"r":0.10029,"cut":[0.25674,0.14442]},{"at":[0.48761,0.73691],"front":[0.55828,0.74761],"side":[0.53796,0.73654],"depth":22.779,"r":0.08048,"cut":[0.20603,0.11589]},{"at":[0.52507,0.52417],"front":[0.56985,0.55424],"side":[0.62568,0.52962],"depth":25.609,"r":0.07517,"cut":[0.19244,0.10824]},{"at":[0.72547,0.4002],"front":[0.75582,0.36273],"side":[0.72045,0.35146],"depth":25.102,"r":0.07669,"cut":[0.19633,0.11043]},{"at":[0.30873,0.67458],"front":[0.2585,0.64847],"side":[0.27242,0.62642],"depth":25.897,"r":0.07433,"cut":[0.19028,0.10704]},{"at":[0.26559,0.41341],"front":[0.3326,0.40661],"side":[0.34788,0.44442],"depth":26.505,"r":0.07263,"cut":[0.18593,0.10459]},{"at":[0.75737,0.57139],"front":[0.69281,0.58567],"side":[0.67437,0.5918],"depth":26.317,"r":0.07663,"cut":[0.19617,0.11035]},{"at":[0.43125,0.36741],"front":[0.40039,0.33775],"side":[0.34283,0.35804],"depth":28.25,"r":0.06814,"cut":[0.17444,0.09812]},{"at":[0.61257,0.57237],"front":[0.66865,0.55376],"side":[0.66736,0.54062],"depth":28.624,"r":0.07045,"cut":[0.18035,0.10145]}]}};
var CASE={"growth_per_h":0.1,"signal_loss_h":2,"v0_um_s":15,"vmax_um_s":40,"threshold":1.0,"k_m":1.0,"signal_at_capacity":1.8,"start_share":0.9,"kept_share":0.5,"hours":30,"cells_at_capacity":15,"before":{"n":0.9,"signal":1.58188,"speed":24.015},"after":{"signal":0.79094,"speed":15},"back_h":6.18,"n_back":0.6028,"end":{"n":0.94264,"signal":1.67328,"speed":25.074}};
var tm=0;
var links=0,wash=0,air=0;
var way=0,stroke=0;
var at=function(p){return[box[0]+p[0]*box[2],box[1]+p[1]*box[3]]};
/* ---- the colony: size n, signal c and swimming speed v, worked out here from the same balances as the solver ---- */
var M=CASE, MU=M.growth_per_h, LOSS=1/M.signal_loss_h, MAKE=M.signal_at_capacity*LOSS, STEP=.01, table=[];
function speed(c){return M.v0_um_s+(c>=M.threshold?M.vmax_um_s*(c-M.threshold)/(M.k_m+c):0)}
/* one Runge-Kutta step of: dn/dt = growth, dc/dt = release - loss */
function step(s,h){
  var f=function(n,c){return[MU*n*(1-n),MAKE*n-LOSS*c]},a=f(s[0],s[1]),b=f(s[0]+h/2*a[0],s[1]+h/2*a[1]),d=f(s[0]+h/2*b[0],s[1]+h/2*b[1]),e=f(s[0]+h*d[0],s[1]+h*d[1]);
  return[s[0]+h/6*(a[0]+2*b[0]+2*d[0]+e[0]),s[1]+h/6*(a[1]+2*b[1]+2*d[1]+e[1])];
}
/* 40 hours of quiet growth give the state before the disturbance */
var full0=M.start_share,s0=[full0/(full0+(1-full0)*Math.exp(MU*40)),0],i0;for(i0=0;i0<4000;i0++)s0=step(s0,STEP);
(function(){var s=[s0[0]*M.kept_share,s0[1]*M.kept_share],i,n=Math.round(M.hours/STEP);for(i=0;i<=n;i++){table.push(s);s=step(s,STEP)}})();
function sure(){
  var e=table[table.length-1],k=0;while(table[k][1]<M.threshold)k++;
  return Math.abs(s0[1]-M.before.signal)<1e-4&&Math.abs(speed(s0[1])-M.before.speed)<1e-2&&Math.abs(table[0][1]-M.after.signal)<1e-4&&Math.abs(k*STEP-M.back_h)<.02&&Math.abs(e[1]-M.end.signal)<1e-4&&Math.abs(speed(e[1])-M.end.speed)<1e-2;
}
var size_n=0,sig=0,vel=0,hour=0;
function colony(){
  if(hour>0){var s=table[Math.min(table.length-1,Math.round(hour/STEP))];size_n=s[0];sig=s[1]}
  else{var k=mix(1,M.kept_share,wash);size_n=s0[0]*k;sig=s0[1]*k}
  vel=speed(sig);
}

/* ---- who is washed away, and in which order the daughters fill the colony again ---- */
var LOST=[2,6,11,9,8,12,7], KEEPERS=[0,1,3,4,5,10,13];

/* ---- overlay ---- */
/* one flagellum: control points in cell lengths (sideways, forward), swung around the root by the beat; drawn as one tapered ribbon */
var WHIP=[[.05,.93],[.13,1.14],[.52,1.42],[1.02,1.30],[1.36,.92],[1.48,.52]];
function whip(o,A,B,s,beat,lw,al){
  var P=WHIP.map(function(p,j){var k=j/5,t=Math.sin(beat-k*1.9)*.62*Math.sqrt(k)*air,X=p[0]-.05,Y=p[1]-.93,c=Math.cos(t),d=Math.sin(t),u=(.05+X*c+Y*d)*s,v=.93-X*d+Y*c;return[o[0]+A[0]*v+B[0]*u,o[1]+A[1]*v+B[1]*u]});
  /* cubic B-spline through the pattern, with fixed ends as in the picture */
  var Q=[P[0],P[0],P[0]].concat(P.slice(1,5),[P[5],P[5],P[5]]),n=Q.length-3,R=[],i,j;
  for(i=0;i<n;i++)for(j=0;j<(i===n-1?6:5);j++){var t=j/5,a=(1-t)*(1-t)*(1-t)/6,b=(3*t*t*t-6*t*t+4)/6,c=(-3*t*t*t+3*t*t+3*t+1)/6,d=t*t*t/6;R.push([a*Q[i][0]+b*Q[i+1][0]+c*Q[i+2][0]+d*Q[i+3][0],a*Q[i][1]+b*Q[i+1][1]+c*Q[i+2][1]+d*Q[i+3][1]])}
  /* a soft wide ribbon first, then the clear one */
  [[1.9,.30],[1,.9]].forEach(function(w){
    var l=[],r=[];R.forEach(function(q,k){var e=R[Math.max(0,k-1)],f=R[Math.min(R.length-1,k+1)],m=Math.hypot(f[0]-e[0],f[1]-e[1])||1,h=lw*w[0]/2*(1-.55*k/(R.length-1)),X=(f[1]-e[1])/m*h,Y=(e[0]-f[0])/m*h;l.push([q[0]+X,q[1]+Y]);r.unshift([q[0]-X,q[1]-Y])});
    x.beginPath();l.concat(r).forEach(function(q,k){k?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1])});x.closePath();x.globalAlpha=al*w[1];x.fillStyle='#93cbb6';x.fill()});
  x.globalAlpha=1;
}
/* repeatable numbers between 0 and 1 */
function rnd(i){var v=Math.sin(i*127.1+11.7)*43758.5453;return v-Math.floor(v)}
function scene(){
  var B=pics[cam],C=SCENE[cam].cells,u=box[3]*(cam==='wide'?.00115:.00068);          /* u: one unit of drawing size */
  if(!B.base&&!B.view)return;                                       /* nothing floats before the picture is there */
  if(B.base)x.drawImage(B.base,box[0],box[1],box[2],box[3]);
  /* the current: pale streaks that cross the colony while it is thinned; the scroll moves them */
  var f=Math.sin(Math.PI*wash);
  if(f>.01)for(var i=0;i<46;i++){var a=mix(-.5,1.5,(rnd(i)+wash*1.6)%1),y=mix(-.15,1.05,rnd(i+60)),l=.10+.16*rnd(i+120),p=at([a,y+a*.16]),q=at([a+l,y+(a+l)*.16]),g=x.createLinearGradient(p[0],p[1],q[0],q[1]);
    g.addColorStop(0,'rgba(225,245,245,0)');g.addColorStop(.7,'rgba(225,245,245,'+(.10+.22*rnd(i+180))*f+')');g.addColorStop(1,'rgba(225,245,245,0)');
    x.beginPath();x.moveTo(p[0],p[1]);x.quadraticCurveTo((p[0]+q[0])/2,(p[1]+q[1])/2-6*u,q[0],q[1]);x.lineWidth=(1+3*rnd(i+240))*u;x.strokeStyle=g;x.stroke()}
  /* where every cell is: its place, its own small round trip, the push of the water, and the way from its mother cell */
  var count=size_n*M.cells_at_capacity,on=C.map(function(){return 1}),k=C.map(function(){return 1}),pos=C.map(function(c,i){
    var o=at(c.at),e=at(c.front),A=[(e[0]-o[0])/.93,(e[1]-o[1])/.93],r=c.r*box[2],w=.8+.35*rnd(i+5),h=way*w,push=Math.sin(Math.PI*clamp(wash))*r*.35;
    return[o[0]+(A[0]*.24*Math.sin(h)+r*.10*Math.sin(h*1.7+i)-r*.10*Math.sin(i))*air+push,o[1]+(A[1]*.24*Math.sin(h)+r*.10*Math.sin(h*1.3+i*2)-r*.10*Math.sin(i*2))*air+push*.16]});
  LOST.forEach(function(i,j){
    var g=ease((count-(KEEPERS.length+j)-.25)/.75),away=ease((wash-.08*rnd(i+9)-j*.03)/.72);
    if(hour>0){var m=0,b=1e9;KEEPERS.forEach(function(q){var d=Math.hypot(C[q].at[0]-C[i].at[0],(C[q].at[1]-C[i].at[1])*.6);if(d<b){b=d;m=q}});
      on[i]=clamp(g*4);k[i]=mix(.62,1,g);pos[i]=[mix(pos[m][0]+C[m].r*box[2]*.5,pos[i][0],g),mix(pos[m][1]+C[m].r*box[2]*.3,pos[i][1],g)]}
    else{on[i]=1-ease((away-.35)/.6);pos[i][0]+=away*box[2]*.55;pos[i][1]+=away*box[2]*.09}
  });
  C.forEach(function(c,i){if(!B[i])on[i]=0});             /* a cell whose picture is missing sends nothing */
  /* signal molecules drift away from the cell that released them; their number follows the signal */
  var sum=on.reduce(function(a,b){return a+b},0)||1,per=sig*78/sum;
  function dots(front){C.forEach(function(c,i){var r=c.r*box[2];for(var d=0;d<Math.min(24,per);d++){if((d%2===0)!==front)continue;
    var s=i*31+d,age=(rnd(s)+tm*(.055+.03*rnd(s+400)))%1,t=rnd(s+800)*6.283+Math.sin(tm*.5+s)*.35,e=r*(.55+2.1*Math.sqrt(age))*(.6+.6*rnd(s+1200)),al=air*on[i]*clamp(per-d)*Math.sin(Math.PI*Math.pow(age,.7))*.95;if(al<.02)continue;
    var X=pos[i][0]+Math.cos(t)*e,Y=pos[i][1]+Math.sin(t)*e,R=(1.5+1.3*rnd(s+1600))*u*(front?1.15:.85);
    x.fillStyle='#7fdcec';x.globalAlpha=al*.22;x.beginPath();x.arc(X,Y,R*2.6,0,7);x.fill();x.globalAlpha=al;x.beginPath();x.arc(X,Y,R,0,7);x.fill();x.globalAlpha=1}})}
  /* the signal as a haze around the cells: it gets denser and thinner with the signal */
  x.globalCompositeOperation='lighter';
  C.forEach(function(c,i){var v=air*on[i]*.115*sig,R=c.r*box[2]*2.7,o=pos[i];if(v<.004)return;
    var g=x.createRadialGradient(o[0],o[1],0,o[0],o[1],R);[[0,1],[.35,.8],[.65,.32],[1,0]].forEach(function(q){g.addColorStop(q[0],'rgba(70,190,215,'+(v*q[1]).toFixed(3)+')')});
    x.fillStyle=g;x.fillRect(o[0]-R,o[1]-R,2*R,2*R)});
  x.globalCompositeOperation='source-over';
  dots(false);
  /* cells, far ones first; an outline with a soft glow marks those that respond to the signal.
     All cells pass the threshold together; just above it a ring leaves each of them. It follows the signal, so it also runs backwards */
  var over=sig/M.threshold-1,answer=ease(over/.10)*links,ring=clamp(over/.40)*links;
  C.map(function(c,i){return i}).sort(function(a,b){return C[b].depth-C[a].depth}).forEach(function(i){
    var c=C[i],o=at(c.at),e=at(c.front),s=c.side?at(c.side):null,A=[(e[0]-o[0])/.93*k[i],(e[1]-o[1])/.93*k[i]],r=c.r*box[2]*k[i],B_=s?[(s[0]-e[0])*k[i],(s[1]-e[1])*k[i]]:[-A[1],A[0]],P=pos[i],w=c.cut[0]*box[2]*k[i],h=c.cut[1]*box[3]*k[i],al=on[i];
    if(al<=.01||!B[i])return;var beat=stroke*(.9+.2*rnd(i+3))+i*2.1,fa=al*mix(.92,.5,clamp((c.depth-C[0].depth)/10));
    whip(P,A,B_,1,beat,r*.036,fa);whip(P,A,B_,-1,beat,r*.036,fa);
    x.globalAlpha=al;x.drawImage(B[i],P[0]-w/2,P[1]-h/2,w,h);
    if(answer>.01){var L=Math.max(Math.hypot(A[0],A[1]),r*.82)*1.1,turn=Math.atan2(A[1],A[0]),oval=function(z,w,v){x.globalAlpha=al*v;x.beginPath();x.ellipse(P[0],P[1],L*z,r*.92*z,turn,0,7);x.lineWidth=w*u;x.stroke()};
      x.strokeStyle='#7fdcec';[[18,.05],[11,.08],[6,.14],[2.2,.85]].forEach(function(q){oval(1,q[0],answer*q[1])});
      if(ring<1)oval(1+.45*ring,2.4,.7*answer*(1-ring))}
    x.globalAlpha=1;
  });
  dots(true);
}
/* the state of the colony in words, from the numbers above */
function tell(){
  var h=Math.round(hour),s=hour>0?(h<1?'The current has passed. ':h+(h===1?' hour':' hours')+' later. '):wash>0?(wash<1?'A current flows in. ':'The current has passed. '):'';
  s+='Signal: '+Math.round(100*sig/M.threshold)+'%. Swimming speed: '+Math.round(vel)+' \u00b5m/s.';
  if($('line').textContent!==s)$('line').textContent=s;$('fill').style.width='calc('+(clamp(sig/M.threshold/2)*100)+'% - 2px)';
}

function place(m,n){
  /* every part of the scene follows the scroll, so it also runs backwards; without motion each text shows its end state */
  links=m?1:ease((p-.43)/.05);
  air=m?1:arrive;wash=m?+(n>1):clamp((p-.635)/.075);hour=M.hours*Math.pow(m?+(n>2):clamp((p-.835)/.12),1.8);colony();tell();
}
if(!sure())console.error('algae: the page and the solver do not agree');
return{key:KEY,fall:280,leave:0,lap:0,dip:0,title:[.17,.21,.30,.34],N:{way:148,out:0},SCENE:SCENE,KEYS:SCENE.wide.cells.map(function(c,i){return i}),pics:pics,SPAN:[[-1,-1,.02,.12],[.43,.48,.58,.62],[.62,.66,.77,.81],[.81,.85,2,3]],left:function(w){return (W-w)*(cam==='wide'?(W/Ht<1.5?.72:.94):.5)},high:function(){return .5},
  place:function(q,a,d,m,n){p=q;arrive=a;down=d;place(m,n)},step:function(dt){tm+=dt;way+=dt*1.2*vel/24;stroke+=dt*7*vel/24},scene:function(){scene()}};
})());

/* ---- the way through the stops, in hundredths of the screen height. A stop is: the way in, its story, a short rest, and the way out.
   Its way out and the next way in run at the same time for LAP, so the camera never stands still between two scenes ---- */
var LAP,LEN,FALL,LEAVE,HOLD=20,START,TOTAL;
function plan_(){
  var m=still.matches;LAP=STOPS.map(function(s,i){return m||i===STOPS.length-1?0:s.lap});FALL=STOPS.map(function(s){return s.fall});LEAVE=STOPS.map(function(s){return m?0:s.leave});
  LEN=STOPS.map(function(s,i){return m?(i?280:350):s.fall+245+HOLD+s.leave});
  var a=0;START=LEN.map(function(l,i){var v=a;a+=l-LAP[i];return v});TOTAL=a;
  track.style.height=(TOTAL+100)+'vh';if(window.CSS&&CSS.supports('height','1svh'))track.style.height=(TOTAL+100)+'svh';
  anchors();
}
/* the links of the list lead to the first text of each stop */
function anchors(){var m=still.matches,h=track.offsetHeight-Ht;STOPS.forEach(function(s,i){el(s.key).style.top=(START[i]+(m?middle(i,1):where(i,.5)))/TOTAL*h+'px'})}
/* a stop's own progress p (0 to 1, as in its scene) at a distance from its start, and back */
/* with reduced motion a stop shows one text after the other; the first stop begins with the identity (-1) */
function part(i,d){return Math.min(3,Math.floor(clamp(d/LEN[i])*(i?4:5))-(i?0:1))}
function middle(i,k){return i?LEN[i]*(k+.5)/4:LEN[i]*(k+1.5)/5}
function local(i,d){var f=FALL[i],e=f+245;return d<f?.39*d/f:.39+.61*clamp((d-f)/(e-f))}
function where(i,p){var f=FALL[i],e=f+245;return p<.39?p/.39*f:f+(p-.39)/.61*(e-f)}

/* ---- pictures: only the stop on screen and the next one are loaded; far stops give their memory back ---- */
/* four camera steps in a row share one picture, two by two; the pictures are asked for from coarse to fine */
var CELL={wide:[1588,892,1587,892],tall:[724,1286,723,1286]};
function order(n){var o=[],d,i;for(d=16;d>=1;d/=2)for(i=0;i<n;i+=d)if(o.indexOf(i)<0)o.push(i);return o}
function sheets(s,w){return Math.ceil(s.N[w]/4)}
function ready_(b,s,P,k){if(s.pics[cam]!==P){if(b.close)b.close();return}P[k]=b;dirty=true}
function bitmap(i){return i.decode().then(function(){return window.createImageBitmap?createImageBitmap(i).catch(function(){return i}):i})}
/* a picture that did not come is asked for again, twice, unless its stop has been left */
function again(ask,gone,n){return ask().catch(function(e){if(gone()||n>1)throw e;return new Promise(function(r){setTimeout(r,900*(n+1))}).then(function(){if(gone())throw e;return again(ask,gone,n+1)})})}
/* a step of the camera, kept as a compressed file in memory; some browsers read it only through an image element */
function open_(b){
  var old=function(){var i=new Image(),u=URL.createObjectURL(b);i.src=u;return i.decode().then(function(){return i}).finally(function(){URL.revokeObjectURL(u)})};
  return window.createImageBitmap?createImageBitmap(b).catch(old):old();
}
function load(s){
  if(!s.pics[cam]){var P=s.pics[cam]={};var c_=cam;['base','first'].concat(s.KEYS).forEach(function(k){again(function(){var i=new Image();i.src=ROOT+s.key+'/'+c_+'-'+k+'.avif';return bitmap(i)},function(){return s.pics[c_]!==P},0).then(function(b){ready_(b,s,P,k)}).catch(function(){})})}
  if(still.matches)return;
  way(s,'way');if(s.N.out&&(s.on||s.passed))way(s,'out');
}
/* the files of one way of the camera; they stay compressed in memory until their pictures are needed */
function way(s,w){
  var c=cam+'-'+w;s.file=s.file||{};s.held=s.held||{};if(!s.held[c])s.held[c]={at:{},busy:0,run:{},n:s.N[w]};
  if(s.file[c])return;
  var F=s.file[c]=[],dir=ROOT+s.key+'/'+c,q=order(sheets(s,w)),left=function(){return !s.file||s.file[c]!==F};if(w==='out'&&s.passed)q.reverse();
  /* the picture for the present place comes first */
  if(s.on){var c0=Math.floor((w==='out'?s.o:s.d)*(s.N[w]-1))>>2;q=[c0].concat(q.filter(function(n){return n!==c0}))}
  var more=function(){if(!q.length||left())return;var n=q.shift();again(function(){return fetch(dir+(n<10?'0':'')+n+'.avif').then(function(r){if(!r.ok)throw 0;return r.blob()})},left,0).then(function(b){F[n]=b;if(!left())stock(s)}).catch(function(){}).then(more)};
  for(var k=0;k<(w==='way'?5:3);k++)more();
}
function free(s){
  s.file={};
  Object.keys(s.pics).forEach(function(c){var P=s.pics[c];delete s.pics[c];unreel(P);Object.keys(P).forEach(function(k){if(P[k].close)P[k].close()})});
  Object.keys(s.held||{}).forEach(function(c){var A=s.held[c].at;s.held[c].gone=true;delete s.held[c];Object.keys(A).forEach(function(k){if(A[k].close)A[k].close()})});
}
/* ---- a stop may have a film of its still view: moving water, one loop without a seam, that starts at the still picture.
   The still picture stays wherever the film is not wanted, not ready or not allowed ---- */
var lean=navigator.connection&&navigator.connection.saveData;
function reel(s){
  var P=s.pics[cam];if(!s.film||still.matches||lean||!P||P.reel)return;
  var v=document.createElement('video'),av1=v.canPlayType('video/mp4; codecs="av01.0.08M.10"');P.reel=v;P.shown=0;
  v.muted=v.loop=v.playsInline=true;v.setAttribute('playsinline','');v.preload='auto';v.src=ROOT+s.key+'/'+cam+'-sea'+(av1?'.av1':'')+'.mp4';
}
function unreel(P){var v=P.reel;if(!v)return;delete P.reel;v.pause();v.removeAttribute('src');v.load()}
/* runs the film only while its view is on screen; before the camera arrives it waits at its first picture */
function roll(s,dt){
  var P=s.pics[cam],v=P&&P.reel;if(!v)return;
  var run=playing&&seen&&!document.hidden&&s.on&&s.a>0&&s.o<=.07;
  if(run&&v.paused&&!P.asked){P.asked=1;var q=v.play();if(q)q.catch(function(){}).then(function(){setTimeout(function(){P.asked=0},500)});else P.asked=0}
  if(!run&&!v.paused)v.pause();
  if(s.a<=0&&s.o<=0&&v.currentTime>0&&!v.seeking){v.currentTime=0;P.shown=0}
  if(run&&!v.paused&&v.readyState>1)P.shown=Math.min(1,P.shown+dt/.6);
}
function sea(P){var v=P.reel;if(!v||P.shown<=0||v.readyState<2)return;x.globalAlpha=ease(P.shown);x.drawImage(v,box[0],box[1],box[2],box[3]);x.globalAlpha=1}
/* the pictures worth holding ready: around the present step, and the middle one for quick jumps; a waiting stop holds only the one that comes first */
function wish(s,w){
  var n=sheets(s,w),t=w==='way'?s.d:s.o,c,dir=want>=pos?1:-1;if(!s.near||still.matches)return[];
  if(w==='way'){if(!s.on)return s.passed?[]:[0];if(s.o>.1)return[];if(s.d>=1&&s.a>=1)return[n-1]}
  else{if(!s.on)return s.passed?[n-1]:[];if(s.o<=0)return s.p>.55?[0]:[]}
  c=Math.floor(t*(s.N[w]-1))>>2;return [c,c+dir,c-dir,n>>1].filter(function(i,k,v){return i>=0&&i<n&&v.indexOf(i)===k});
}
function stock(s){['way','out'].forEach(function(w){
  var H=s.held&&s.held[cam+'-'+w],F=s.file&&s.file[cam+'-'+w];if(!H||!F)return;var v=wish(s,w);
  Object.keys(H.at).forEach(function(k){if(v.indexOf(+k)<0){if(H.at[k].close)H.at[k].close();delete H.at[k]}});
  v.forEach(function(i){
    if(H.at[i]||!F[i]||H.busy>=2||H.run[i])return;H.busy++;H.run[i]=1;
    open_(F[i]).then(function(b){if(H.gone){if(b.close)b.close();return}H.at[i]=b;dirty=true}).catch(function(){F[i]=null}).then(function(){H.busy--;delete H.run[i];if(!H.gone)stock(s)});
  });
})}
function near(H,i,dir){for(var k=i;k>=0&&k<H.n;k+=dir)if(H.at[k>>2])return k;return -1}
function put(H,i,b){var c=CELL[cam],k=i&3;x.drawImage(H.at[i>>2],k%2*c[0],(k>>1)*c[1],c[2],c[3],b[0],b[1],b[2],b[3])}
/* can a stop show the picture that belongs to this place? */
var FAR=20,late=0;
function fit(s){
  if(still.matches||s.a>=1&&s.o<=0)return !!(s.pics[cam]&&(s.pics[cam].base||s.held&&s.held[cam+'-way']&&near(s.held[cam+'-way'],s.N.way-1,-1)>=0));
  var w=s.o>0?'out':'way',t=s.o>0?s.o:s.d,H=s.held&&s.held[cam+'-'+w],f,k;if(w==='way'&&t<.15&&s.pics[cam]&&s.pics[cam].first)return true;if(!H)return false;
  f=t*(H.n-1);for(k in H.at)if(Math.abs(4*k+1.5-f)<FAR)return true;return w==='out'&&t<.05&&!!(s.pics[cam]&&s.pics[cam].base);
}
/* the picture of one way at t (0 to 1); false when none is ready */
function film(s,w,t,al,b){
  var H=s.held&&s.held[cam+'-'+w];if(!H)return false;var q=t*(H.n-1),f=mix(q,Math.round(q),rest),i=near(H,Math.floor(f),-1),j=near(H,Math.min(H.n-1,Math.floor(f)+1),1);
  if(i>=0&&f-i>FAR)i=-1;if(j>=0&&j-f>FAR)j=-1;if(i<0)i=j;if(i<0)return false;
  /* a picture far from the present step is shown alone, without mixing */
  if(j>i&&j-i>2){i=f-i<j-f?i:j;j=-1}
  var m=j>i?al*(f-i)/(j-i):0;x.globalAlpha=m<1?(al-m)/(1-m):0;put(H,i,b);if(m>0){x.globalAlpha=m;put(H,j,b)}x.globalAlpha=1;return true;
}

/* ---- drawing: the stop on screen, and over it the next one while it fades in ---- */
/* where the picture lies when it is larger than the screen; on the way out it slides to the place of the next scene */
function frame(s){var z=s.SCENE[cam].size,k=Math.max(W/z[0],Ht/z[1]),w=z[0]*k,h=z[1]*k,n=s.o>0&&s.after,e=ease(s.o),l=s.left(w),v=s.high();return[n?mix(l,n.left(w),e):l,(Ht-h)*(n?mix(v,n.high(),e):v),w,h]}
function paint(s,al){
  box=frame(s);x.globalAlpha=1;x.globalCompositeOperation='source-over';var b=box,out=ease(s.o/.07);
  if(s.a>0&&s.pics[cam]&&out<1){if(!s.pics[cam].base)s.pics[cam].view=film(s,'way',1,1,b);s.scene();x.globalAlpha=1;x.globalCompositeOperation='source-over'}
  if(still.matches)return;
  if(s.o>0){if(!film(s,'out',s.o,out*al,b)&&out>=1&&s.pics[cam]){s.scene();x.globalAlpha=1;x.globalCompositeOperation='source-over'}if(s.rise)s.rise(s.o);return}
  if(s.a>=1)return;
  if(!film(s,'way',s.d,(1-s.a)*al,b)){var o=s.pics[cam]&&s.pics[cam].first;if(o){x.globalAlpha=(1-s.a)*al;x.drawImage(o,b[0],b[1],b[2],b[3]);x.globalAlpha=1}return}
  if(s.over)s.over(al);x.globalAlpha=1;
}
/* the water line climbs over the lens: air above it, the next scene below it */
function line_(t,X){var u=X/Math.max(W,Ht*.9);return Ht*(1.10-1.24*t)+Ht*(.030*Math.sin(u*6.1+wave*.9)+.013*Math.sin(u*15.3-wave*1.4+1)+.005*Math.sin(u*37+wave*2.2))*Math.sin(Math.PI*clamp(t*.9+.08))}
function under(s,t){
  var X,g=Math.max(6,W/160),y0=1e9;x.save();x.beginPath();x.moveTo(-9,Ht+9);for(X=-9;X<=W+g;X+=g){var y=line_(t,X);y0=Math.min(y0,y);x.lineTo(X,y)}x.lineTo(W+g,Ht+9);x.closePath();x.clip();x.fillStyle='#06293c';x.fillRect(0,y0,W,Ht-y0+9);paint(s,1);x.restore();
  /* the skin of the water: a dark bend, a bright edge and a soft glow under it */
  [[.034,.066,'rgba(3,20,34,',.10],[.022,.040,'rgba(3,20,34,',.13],[.012,.020,'rgba(3,18,32,',.20],[.005,.008,'rgba(120,170,196,',.22],[-.004,.008,'rgba(16,26,48,',.26],[.0005,.0022,'rgba(206,222,238,',.55]].forEach(function(q){
    x.beginPath();for(X=-9;X<=W+g;X+=g)x.lineTo(X,line_(t,X)+q[0]*Ht);x.lineWidth=Math.max(1,q[1]*Ht);x.strokeStyle=q[2]+q[3]+')';x.stroke()});
}
var wave=0,idle=0;
function draw(){
  /* for a few seconds the last good picture stays, rather than a wrong one or none */
  if(!fit(STOPS[now])||next_>0&&!fit(STOPS[now+1])){late=late||performance.now();if(performance.now()-late<4000)return}else late=0;
  dirty=false;x.setTransform(dpr,0,0,dpr,0,0);x.globalAlpha=1;x.globalCompositeOperation='source-over';x.fillStyle='#061524';x.fillRect(0,0,W,Ht);
  paint(STOPS[now],1);if(next_>0){if(STOPS[now].dip)under(STOPS[now+1],next_);else paint(STOPS[now+1],ease(next_))}
}

/* ---- scroll: pos is the distance travelled; eased a little so wheel steps do not jerk ---- */
/* text too large for a fixed screen: the opening is then one plain screen that grows with its words */
var plain=false;
var track=el('dive-track'),pos=0,want=0,rest=1,now=0,next_=0,seen=true;
STOPS.forEach(function(s,i){s.layer=el(s.key+'-layer');s.says=[].slice.call(s.layer.querySelectorAll('.dive-say'));s.line=el(s.key+'-now');s.SPAN[0]=i?s.title||[.12,.17,.27,.32]:[.15,.19,.29,.34];s.after=STOPS[i+1];s.o=0;s.p=0});
var marks=[].slice.call(document.querySelectorAll('#dive-stops a')),play=el('dive-play');
var who=el('dive-identity'),rest_=[].slice.call(document.querySelectorAll('.dive-stops,.dive-keys')),plate=el('dive'),mast=document.querySelector('.masthead'),page=document.documentElement,lastY=0,turn=0;
/* the masthead lies over the scene: clear at the start, away while the reader scrolls down, back on the way up */
function rail(){
  var y=scrollY,end=plate.offsetTop+plate.offsetHeight-mast.offsetHeight,over=y<end;if((y>lastY)!==(lastY>turn))turn=lastY;
  page.classList.toggle('obs-over',over);page.classList.toggle('obs-scrolled',y>8);
  if(!over||y<Ht*.4)page.classList.remove('dive-on');else if(y-turn>12)page.classList.add('dive-on');else if(turn-y>12)page.classList.remove('dive-on');
  lastY=y;
}
/* when the window has just changed, the old place is kept until the stage has been measured again */
function aim(){if(cv.clientWidth!==W||cv.clientHeight!==Ht)return;var r=track.getBoundingClientRect();want=plain?0:clamp(-r.top/Math.max(1,r.height-Ht))*TOTAL;rail()}
function show(s,i,o){
  var m=still.matches,d=pos-START[i],n=0,p=m?0:local(i,d);
  if(m){n=part(i,d);p=n>0?s.SPAN[n][0]+.01:0}
  s.p=p;s.o=LEAVE[i]?clamp((d-(LEN[i]-LEAVE[i]))/LEAVE[i]):0;o*=1-ease(s.o/.16);
  s.d=m?1:clamp((p-(i?0:.02))/(i?.40:.38));s.a=m?1:ease((p-.39)/.045);s.place(p,s.a,s.d,m,Math.max(0,n));
  if(n<0)o=0;s.layer.style.opacity=o;s.layer.style.setProperty('--foot',s.a);s.line.style.opacity=s.a;
  s.says.forEach(function(e,k){var v=s.SPAN[k],q=ease((p-v[0])/(v[1]-v[0]||1))*(1-ease((p-v[2])/(v[3]-v[2])));if(m)q=k===n?1:0;
    e.style.opacity=q;e.style.pointerEvents=q*o>.5?'auto':'none';e.style.transform=m?'':'translateY('+((1-q)*(p<v[1]?14:-14))+'px)'});
}
function place(){
  var id=still.matches?(part(0,pos)<0?1:0):1-ease((pos-6)/38);who.style.opacity=id;who.style.transform=still.matches?'':'translateY('+(id-1)*24+'px)';who.inert=id<.4;rest_.forEach(function(e){e.style.opacity=1-id;e.inert=id>.6});
  now=0;STOPS.forEach(function(s,i){if(pos>=START[i]+(i?LAP[i-1]:0))now=i});
  next_=LAP[now]?clamp((pos-START[now+1])/LAP[now]):0;
  STOPS.forEach(function(s,i){
    s.on=i===now||i===now+1&&next_>0;s.passed=i<now;s.near=s.on||i===now+1&&pos>START[now]+LEN[now]*.3||i===now-1&&pos<START[now]+LEN[now]*.7;if(!s.on)s.o=0;
    if(s.on)show(s,i,i===now?1-ease(next_*2):ease(next_*2-1));else s.layer.style.opacity=0;s.layer.classList.toggle('away',i!==(next_>.5?now+1:now));
    if(s.near)load(s);else free(s);
    if(s.on&&s.d>.3)reel(s);                /* the film comes after the pictures of the way */
  });
  STOPS.forEach(stock);
  var at_=next_>.5?now+1:now;marks.forEach(function(a,i){if(i===at_)a.setAttribute('aria-current','true');else a.removeAttribute('aria-current')});
  play.classList.toggle('off',STOPS[at_].a<.5||STOPS[at_].o>.1);
}
addEventListener('scroll',aim,{passive:true});
/* after a click with the mouse the name of the stop does not stay on screen */
marks.forEach(function(a){a.addEventListener('click',function(e){if(e.detail)a.blur()})});
/* a link reached by keyboard brings its text on screen */
STOPS.forEach(function(s,i){s.layer.addEventListener('focusin',function(e){var k=s.says.indexOf(e.target.closest('.dive-say'));if(k<0||s.on&&s.o<=0&&s.says[k].style.opacity*s.layer.style.opacity>.9)return;
  var d=START[i]+(still.matches?middle(i,k):where(i,Math.min(.97,s.SPAN[k][1]+.03)));scrollTo(0,track.offsetTop+d/TOTAL*(track.offsetHeight-Ht))})});

/* ---- loop: a scene runs only once its camera has arrived, while playing and on screen ---- */
var last=0;
function tick(t){
  requestAnimationFrame(tick);var dt=Math.min(.05,(t-last)/1000);last=t;STOPS.forEach(function(s){roll(s,dt)});if(!seen||document.hidden)return;
  var was=pos;pos=still.matches||Math.abs(want-pos)<.15||Math.abs(want-pos)>220?want:pos+(want-pos)*(1-Math.exp(-dt*10));if(pos!==was){place();dirty=true}
  var q=rest+((Math.abs(want-pos)<.4?1:0)-rest)*Math.min(1,dt*7);if(Math.abs(q-rest)>.002)dirty=true;rest=q;
  /* the water line comes to rest a few seconds after the last scroll */
  idle=pos!==was?0:idle+dt;if(next_>0&&STOPS[now].dip&&playing&&idle<4){wave+=dt*(1-idle/4);dirty=true}
  STOPS.forEach(function(s){if(!s.on||s.a<=0||s.o>.07)return;if(s.settle)s.settle(dt);if(playing){s.step(dt);dirty=true}});
  if(dirty)draw();
}
/* the pictures are at most 2560 wide, so a larger canvas would only cost time */
/* where the words of a stop cannot fit, the page shows the opening alone, without the scenes */
function size(){var rem=parseFloat(getComputedStyle(page).fontSize)||16;plain=innerWidth<17*rem||innerHeight<17*rem||innerWidth>innerHeight&&(innerWidth<35*rem||innerHeight<18*rem);page.classList.toggle('dive-plain',plain);page.style.setProperty('--masthead-height',mast.offsetHeight+'px');W=cv.clientWidth;Ht=cv.clientHeight;dpr=Math.min(devicePixelRatio||1,2,Math.max(1,2560/Math.max(W,Ht)));cv.width=W*dpr;cv.height=Ht*dpr;var c=W/Ht<1.1?'tall':'wide';if(c!==cam){STOPS.forEach(free);cam=c}anchors()}
function button(){play.textContent=playing?'Pause':'Play'}
function start(){size();aim();pos=want;place();button();draw()}
/* the reader stays at the same place of the story when the window or the kind of motion changes */
var room=0;
function stay(d){var h=track.offsetHeight-Ht,y=lastY-track.offsetTop;if(!plain&&y>0&&y<room+2)scrollTo({top:track.offsetTop+d/TOTAL*h,behavior:'instant'})}
if(still.addEventListener)still.addEventListener('change',function(){
  var i=now,s=STOPS[i],m=!still.matches,d=pos-START[i],k=i?0:-1;if(m)k=part(i,d);else s.SPAN.forEach(function(v,n){if(s.p>=v[0])k=n});var inside=scrollY<track.offsetTop+track.offsetHeight-Ht;
  playing=!still.matches;plan_();if(inside)scrollTo({top:track.offsetTop+(START[i]+(still.matches?middle(i,k):k<0?0:where(i,Math.min(.97,Math.max(0,s.SPAN[k][1])+.03))))/TOTAL*(track.offsetHeight-Ht),behavior:'instant'});start()});
document.addEventListener('visibilitychange',function(){STOPS.forEach(function(s){roll(s,0)})});
play.addEventListener('click',function(){playing=!playing;button();dirty=true});
new IntersectionObserver(function(e){seen=e[0].isIntersecting}).observe(cv);
new ResizeObserver(function(){var d=pos,w=W,h=Ht;size();if(w>1&&(w!==W||h!==Ht))stay(d);room=track.offsetHeight-Ht;aim();pos=want;place();draw()}).observe(cv);
plan_();start();
document.fonts.ready.then(function(){dirty=true});
requestAnimationFrame(tick);
})();
