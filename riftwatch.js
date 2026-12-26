'use strict';
// Star Trek Arcade 2.0 is an opt-in director. It shares the actual Federation
// helm, weapons, hit resolution and input; no classic arcade state is migrated.
const riftwatch=(()=>{
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),tau=Math.PI*2;
 const charts=[
  ['Border Echo','Shuttle debris on sensors. Cut through the interceptors.','#7fe6ea'],
  ['The Silk Channel','Silk tenders bracket their target. Slip between the amber rails.','#efb774'],
  ['Ghost of Damaris','The Romulan command ship paints false echoes. Watch the solid bow.','#bb94f1'],
  ['Cold Transport','Capsules are falling into the rift. Fly through them for shield and score.','#7ce5c6'],
  ['Prism Field','Prisms shunt shields to wounded allies. Break the green link.','#92d38b'],
  ['Borg Interdictor','Fly through the grid’s missing column. Fire on the bright core after discharge.','#9cde74']
 ];
 const roster=[
  ['needle','wisp','needle','needle','wisp'],
  ['needle','weaver','needle','weaver','wisp','needle'],
  ['wisp','shade','wisp'],
  ['weaver','wisp','needle','needle','weaver','wisp'],
  ['needle','prism','weaver','wisp','prism','needle','wisp'],
  ['prism','bastion','needle','wisp']
 ];
 const hulls={
  needle:{hp:19,r:16,speed:200,cd:3.2,dmg:7,color:'#fb9b72',value:140},
  wisp:{hp:29,r:20,speed:180,cd:3.9,dmg:8,color:'#bca5ff',value:220},
  weaver:{hp:42,r:25,speed:145,cd:4.3,dmg:10,color:'#ffd27b',value:290},
  prism:{hp:52,r:24,speed:125,cd:4.5,dmg:9,color:'#83f1b8',value:340},
  shade:{hp:670,r:62,speed:100,cd:3.6,dmg:14,color:'#b694fa',value:1800},
  bastion:{hp:875,r:62,speed:90,cd:4.9,dmg:14,color:'#9af285',value:2300}
 };
 const sector=r=>charts[(r.wave-1)%charts.length];
 function launch(r){
  const i=(r.wave-1)%6, lap=Math.floor((r.wave-1)/6), now=state.time;
  r.rift??={rescued:0,chain:0,peak:0,chainUntil:0};
  const f=r.rift, d={easy:.74,medium:1,hard:1.22,q:1.47}[state.difficulty];
  Object.assign(f,{lap,idx:i,pods:[],released:0,nextPod:now+1.5,quota:i===3?3:1,kills:0,total:0,tag:'',tagUntil:0,boss:null,chain:0,chainUntil:0,last:now});
  state.horde=null;state.hadEnemies=false;state.nextCrossfireAt=Infinity;
  let ships=roster[i].slice();
  if(lap){const reinforcements=Math.min(8,lap*2);for(let j=0;j<reinforcements;j++)ships.push(['needle','weaver','wisp','prism'][(j+i)%4]);}
  if(d>1)ships.push('needle');if(d>1.4)ships.push('wisp');
  ships.forEach((kind,j)=>{
   const spec=hulls[kind], boss=kind==='shade'||kind==='bastion';
   const lane=boss ? .5 : [.24,.74,.43,.82,.16,.58,.36][(j+lap*2)%7],x=lane*W;
   const hp=Math.round(spec.hp*d*(1+Math.min(1.7,lap*.15)));
   const sh=kind==='prism'?Math.ceil(hp*.4):boss?Math.ceil(hp*.24):0;
   const e={riftKind:kind,type:kind==='bastion'?'cube':'scout',sector:1,serial:j+1,x,base:x,y:-65,hp,hull:hp,shield:sh,maxShield:Math.max(1,sh),secondaryShield:0,maxSecondaryShield:0,r:spec.r,
    damage:spec.dmg*d,armor:0,arrival:now+j*.38+(j>=4?1.35:0),cd:spec.cd,interval:spec.cd,fire:Infinity,flash:0,impacts:[],lastShieldHit:0,phaseSeed:j*1.7+lap,ready:now+2.1+j*.62,cast:null,serialCast:0};
   if(boss){e.name=kind==='shade'?'VEIL TALON':'BORG INTERDICTOR';f.boss=e;} state.enemies.push(e);
  });f.total=ships.length;
  state.notice={text:'RIFT '+r.wave+'  /  '+sector(r)[0].toUpperCase(),until:now+2.4};
 }
 function beamShot(e,x,y,dx,dy,kind,speed,dmg,r=5){
  const l=Math.hypot(dx,dy)||1;
  state.shots.push({x,y,vx:dx/l*speed,vy:dy/l*speed,life:7,side:'enemy',kind,r,damage:dmg,rift:true});
 }
 function cast(e){
  const k=e.riftKind,now=state.time,tier=e.hull<=e.hp*.52,serial=++e.serialCast,p=state.player;
  const wave=state.arcade.wave,lockX=clamp(p.x+(p.vx||0)*.1,55,W-55),lockY=Math.max(e.y+70,PY);
  const duration=({'needle':.48,'wisp':.73,'weaver':1.0,'prism':.83,'shade':tier ? .82 : 1.04,'bastion':tier?1.15:1.45})[k];
  const lanes=k==='bastion'?clamp(7+Math.floor(wave/6),8,11):0;
  e.cast={x:lockX,y:lockY,at:now+duration,duration,serial,gap:lanes?1+(serial*3+Math.floor(wave/6))%(lanes-2):0,lanes,tier};
  if(k==='bastion'||k==='shade')tone('riftWarn');
 }
 function release(e,c){
  const k=e.riftKind,s=difficultyRules().projectile, speed=(k==='needle'?250:k==='shade'?315:225)*s;
  const dx=c.x-e.x,dy=c.y-e.y,angle=Math.atan2(dy,dx);
  const shot=(off=0,ox=0,kind='railBolt',v=speed,mul=1)=>beamShot(e,e.x+ox,e.y+e.r*.62,Math.cos(angle+off),Math.sin(angle+off),kind,v,e.damage*mul);
  if(k==='bastion'){
   if(!enemyShotRoom(c.lanes-1))return;
   for(let n=0;n<c.lanes;n++)if(n!==c.gap){beamShot(e,W*(n+.5)/c.lanes,e.y+45,0,1,'plasma',s*(c.tier?230:190),e.damage,5);state.shots.at(-1).halfGrid=W/c.lanes*.42;}
   e.openUntil=state.time+1.5;
   tone('riftGrid');
  }else if(k==='weaver'){
   if(!enemyShotRoom(4))return;
   for(const off of [-.36,-.18,.18,.36])shot(off,0,'railBolt',speed*.9,.75);
  }else if(k==='shade'){
   if(!enemyShotRoom(5))return;
   for(const off of c.tier?[-.35,-.16,0,.16,.35]:[-.18,0,.18])shot(off,0,'railBolt',speed);
   e.cloakUntil=state.time+.85;tone('riftCloak');
  }else if(k==='prism'){
   const ally=state.enemies.filter(a=>a!==e&&a.hull>0&&a.y>10&&a.hull<a.hp).sort((a,b)=>a.hull/a.hp-b.hull/b.hp)[0];
   if(ally){ally.shield=Math.min(ally.hp*.32,ally.shield+9);ally.maxShield=Math.max(ally.maxShield,ally.shield);e.link={a:ally,until:state.time+.42};return;}
   if(enemyShotRoom())shot(0,0,'plasma');
  }else{if(!enemyShotRoom(k==='wisp'?2:1))return;
   if(k==='wisp'){shot(-.075,-9,'disruptor');shot(.075,9,'disruptor');}else shot(0);}
 }
 function move(e,dt){
  const now=state.time,t=now-e.arrival,k=e.riftKind,z=e.phaseSeed,spec=hulls[k], r=state.arcade;
  const tier=e.hull<=e.hp*.52;
  const boss=k==='shade'||k==='bastion', displayY=boss?156:k==='needle'?210+37*(e.serial%3):135+44*(e.serial%4);
  const weave=k==='wisp'?95:k==='needle'?60:k==='shade'?(tier?W*.31:W*.23):k==='bastion'?W*.075:32;
  const tx=clamp(e.base+Math.sin(z+t*(k==='wisp'?.94:k==='needle'?.76:k==='shade'?.53:.35))*weave, e.r+12,W-e.r-12);
  const ty=displayY+(k==='needle'?Math.max(0,Math.sin(t*.82+z))*90:Math.sin(t*.7+z)*13);
  if(e!==r.held){e.x+=clamp(tx-e.x,-dt*spec.speed,dt*spec.speed);e.y+=clamp(ty-e.y,-dt*spec.speed,dt*spec.speed);}
  e.flash=Math.max(0,e.flash-dt);tickImpacts(e,dt);
  if(e.y<35)return;
  if(!e.cast&&now>=e.ready){
   cast(e);
  }else if(e.cast&&now>=e.cast.at){
   release(e,e.cast);e.cast=null;e.ready=now+e.cd*(tier&&boss?.72:1)*(state.difficulty==='easy'?1.22:1)/(1+Math.min(.50,r.rift.lap*.08))+.15*Math.sin(z+e.serialCast);
  }
 }
 function killed(e){
  const run=state.arcade,r=run.rift,now=state.time;
  r.chain=now<=r.chainUntil?r.chain+1:1;r.peak=Math.max(r.peak,r.chain);r.chainUntil=now+3.2;r.kills++;
  const mult=1+Math.min(3,Math.floor((r.chain-1)/3))*.5;
  run.score+=Math.round(hulls[e.riftKind].value*mult*(1+r.lap*.15));
 }
 function tick(run){
  const f=run.rift,now=state.time,dt=Math.max(0,Math.min(.12,now-f.last));f.last=now;
  if(now>f.chainUntil)f.chain=0;
  if(f.released<f.quota&&now>=f.nextPod&&run.nextWaveAt===null){
   const n=f.released++;f.nextPod=now+5;
   // Rescue lanes remain reachable before the wave finishes. Pods left during
   // the intermission can still be collected; no stalled waves or escort gates.
   const x=W*[.34,.68,.48][(f.idx+f.lap+n)%3];f.pods.push({x,base:x,y:clamp(PY-170,105,H-160),born:now,id:n});
  }
  f.pods=f.pods.filter(p=>{
   p.y+=dt*54;p.x=p.base+22*Math.sin((now-p.born)*1.15+p.id);
   if(Math.hypot(p.x-state.player.x,p.y-PY)<45){
    state.player.shield=Math.min(state.player.maxShield,state.player.shield+18);run.score+=350;f.rescued++;
    f.tag='TRANSPORT COMPLETE  +350';f.tagUntil=now+1.6;tone('riftTransport');burst(p.x,p.y,'#80f6de',12);return false;
   }return p.y<H+20;
  });
 }
 function poly(c,points,fill,stroke){
  c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=1.5;c.stroke();}
 }
 function line(c,x,y,xx,yy,col,w=1){c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.stroke();}
 function renderEnemy(c,e){
  const k=e.riftKind,s=hulls[k],t=state.time-e.arrival,fill=e.flash>.14?'#f4fcff':'#26384d',edge=s.color;
  c.save();c.translate(e.x,e.y);const z=k==='shade'?1.45:k==='bastion'?1.35:1;c.scale(z,z);
  if(e.cloakUntil>state.time)c.globalAlpha=.36;
  if(k==='bastion'){
   const a=38;poly(c,[[-a,-31],[-12,-47],[44,-34],[25,-20]],'#42564b','#84aa88');
   poly(c,[[25,-20],[44,-34],[44,25],[24,44]],'#182e28','#639273');
   poly(c,[[-a,-31],[25,-20],[24,44],[-a,31]],fill,'#83c398');
   for(let j=0;j<6;j++)for(let n=0;n<6;n++){
    const x=-35+n*10,y=-27+j*10+n*1.75,b=((j*13+n*17)%7);
    c.fillStyle=b===0?'#99e482':b<3?'#51655c':'#172b25';c.fillRect(x,y,5+b%4,3+b%5);
   }
   for(let j=0;j<4;j++)line(c,29,-18+j*13,40,-27+j*13,'#5a9368',2);
   poly(c,[[-14,-4],[0,-1],[-1,12],[-15,9]],e.openUntil>state.time?'#e8fbb4':'#091c13','#a3ed8e');
  }else if(k==='shade'||k==='wisp'){
   // Twin hooked wings frame a genuine negative-space gap.
   const size=k==='shade'?1.34:.72;c.scale(size,size);
   for(const dir of [-1,1]){c.save();c.scale(dir,1);
    poly(c,[[1,-12],[13,-19],[34,-18],[29,-4],[19,14],[15,11],[21,-3],[10,-1],[6,11]],fill,edge);
    poly(c,[[11,-13],[29,-15],[22,-9],[12,-7]],'#506478');line(c,18,7,26,-7,edge,2);c.restore();}
   poly(c,[[0,-10],[6,-5],[4,13],[1,23],[-5,12],[-6,-4]],'#425672',edge);
   c.fillStyle='#dae6ff';c.fillRect(-2,2,4,9);
  }else if(k==='weaver'){
   poly(c,[[-25,-12],[-10,-7],[-6,-18],[6,-18],[10,-7],[25,-12],[20,14],[13,19],[14,2],[3,8],[-3,8],[-14,2],[-13,19],[-20,14]],fill,edge);
   for(const n of [-1,1]){line(c,20*n,-5,16*n,11,'#e9af66',3);line(c,6*n,-7,4*n,5,'#7491a0',2);}
  }else if(k==='prism'){
   poly(c,[[0,-25],[21,-8],[18,10],[0,25],[-18,10],[-21,-8]],fill,edge);
   poly(c,[[0,-19],[12,-3],[0,16],[-12,-3]],'#466f68','#a0efca');line(c,-18,8,0,-3,'#7e9f9d');line(c,18,8,0,-3,'#7e9f9d');
  }else{
   poly(c,[[0,21],[-5,4],[-15,1],[-14,-13],[-3,-8],[0,-18],[3,-8],[14,-13],[15,1],[5,4]],fill,edge);
   line(c,0,-9,0,10,'#fee1b3',3);for(const n of [-1,1])line(c,11*n,-9,11*n,-3,'#88bcca',2);
  }c.restore();
  if(e.link?.until>state.time&&e.link.a.hull>0)line(c,e.x,e.y,e.link.a.x,e.link.a.y,'#8cecba',2);
  const a=e.cast;if(!a)return;
  c.save();const u=clamp(1-(a.at-state.time)/a.duration,0,1);
  c.globalAlpha=.22+.48*u;c.setLineDash([3,7]);
  if(k==='bastion'){
   for(let n=0;n<a.lanes;n++)if(n!==a.gap){const x=W*(n+.5)/a.lanes;line(c,x,e.y+42,x,H,'#aef198',1+u*1.4);}
   const gx=W*(a.gap+.5)/a.lanes;c.setLineDash([]);c.fillStyle='#b0ffcf';c.font='bold 12px monospace';c.textAlign='center';c.fillText('GAP',gx,e.y+91);
  }else if(k==='shade'||k==='weaver'){
   const angle=Math.atan2(a.y-e.y,a.x-e.x);
   for(const v of k==='weaver'?[-.36,-.18,.18,.36]:a.tier?[-.35,-.16,0,.16,.35]:[-.18,0,.18])line(c,e.x,e.y+15,e.x+Math.cos(angle+v)*1100,e.y+15+Math.sin(angle+v)*1100,edge,1+u);
   if(k==='shade'){c.setLineDash([4,5]);for(const side of [-1,1]){c.beginPath();c.ellipse(e.x+side*95,e.y,33,13,0,0,tau);c.stroke();}}
  }else{c.setLineDash([]);c.strokeStyle=edge;c.beginPath();c.arc(e.x,e.y+e.r*.6,3+u*7,0,tau);c.stroke();}
  c.restore();
 }
 function paintGrid(c,shot){
  const x=shot.x,y=shot.y,h=shot.halfGrid;
  c.save();line(c,x-h,y,x+h,y,'#356c49',8);line(c,x-h,y,x+h,y,'#a6ffa6',2);
  for(let j=-1;j<=1;j++){const px=x+j*h*.9;line(c,px-2,y-5,px+2,y+5,'#cbffd6',2);}
  c.restore();
 }
 function field(c){
  // Topographic bands describe a breach in space rather than a scrolling wallpaper.
  // Ten shallow unblurred curves; no offscreen layers or particle allocations.
  const r=state.arcade, f=r.rift,t=state.time, mx=W*(f.idx%2 ? .76 : .25),my=H*.24;
  c.save();c.translate(mx,my);c.rotate(-.26+f.idx*.19);c.scale(1,.40);
  c.strokeStyle=sector(r)[2];c.fillStyle='#080d19';c.globalAlpha=.53;
  c.beginPath();c.ellipse(0,0,118,50,0,0,tau);c.fill();
  for(let j=0;j<10;j++){c.beginPath();c.globalAlpha=.22-j*.016;c.lineWidth=j%3?1.5:3;
   for(let n=0;n<=52;n++){const a=tau*n/52,rad=115+j*16+8*Math.sin(3*a+t*.17)+5*Math.sin(5*a+j*.27),x=Math.cos(a)*rad,y=Math.sin(a)*rad*.55;
    n?c.lineTo(x,y):c.moveTo(x,y);}c.closePath();c.stroke();}
  c.restore();
 }
 function paint(c){
  const run=state.arcade,f=run.rift,now=state.time,accent=sector(run)[2];
  c.save();
  for(const p of f.pods){
   const q=now-p.born;c.save();c.translate(p.x,p.y);
   c.strokeStyle='#84e9d5';c.globalAlpha=.32;c.beginPath();c.arc(0,0,18+6*((q%1.2)/1.2),0,tau);c.stroke();c.globalAlpha=1;
   poly(c,[[-6,-11],[5,-11],[9,-3],[6,10],[-6,10],[-9,-3]],'#244f56','#c1fcef');c.fillStyle='#f1d595';c.fillRect(-4,-5,8,4);
   c.font='bold 10px monospace';c.textAlign='center';c.fillStyle='#b7ffeb';c.fillText('RESCUE',0,31);c.restore();
  }
  // Flight strip sits below the native top HUD, left; no right-edge weapon obstruction.
  const y=82,w=Math.min(254,W*.34);
  c.fillStyle='#091c27d9';c.fillRect(18,y,w,39);c.fillStyle=accent;c.fillRect(18,y,3,39);
  c.fillStyle='#c7dddf';c.font='bold 11px monospace';c.textAlign='left';c.fillText('RIFTWATCH  /  '+sector(run)[0].toUpperCase(),26,y+14);
  c.fillStyle='#92c3bd';c.font='10px monospace';c.fillText(f.tagUntil>now?f.tag:'RESCUED '+f.rescued+'   '+(f.chain>1?'CHAIN ×'+f.chain:'TRACK '+f.kills+'/'+f.total),26,y+29);
  if(f.chain>1){c.fillStyle='#edbd7e';c.fillRect(18,y+37,w*clamp((f.chainUntil-now)/3.2,0,1),2);}
  c.restore();
 }
 function hud(r){const f=r.rift;missionUI.missionGoal.textContent='Riftwatch / '+sector(r)[0]+' · Wave '+r.wave;
  missionUI.missionProgress.textContent='Best '+Math.max(r.best,r.score).toLocaleString()+' · Rescued '+f.rescued+' · Best chain '+f.peak;
  missionUI.commsSpeaker.textContent='RIFTWATCH • TACTICAL';
  missionUI.commsMessage.textContent=sector(r)[1];}
 return {launch,move,killed,tick,renderEnemy,paintGrid,field,paint,hud,sector};
})();
