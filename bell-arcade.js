'use strict';
// Endless, score-attack interpretation of Campaign 2.0. No campaign flight log
// or scripted mission state is used; this director owns only arcadeRun data.
const bellArcade=(()=>{
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),tau=Math.PI*2;
 const zones=[
  ['BELL THREE','Intercept the spindle kites. Recover the lost signal.','#f5bb76',['kite','kite','needle','kite','needle']],
  ['KELP SHOAL','Amber targeting rails lock before the bolts fire.','#c4a5fc',['needle','loom','kite','loom','needle','kite']],
  ['RED SHIFT YARD','Glasswright: shoot its solid hull, not the echo.','#ff9f80',['glasswright','kite','needle']],
  ['TIDEGLASS ARRAY','Fan layers and mine tenders cover drifting signals.','#87e1cf',['spool','needle','loom','kite','needle','spool']],
  ['PELAGIC ARCHIVE','Take down the spool tenders; recover their capsules.','#93c7ff',['spool','loom','needle','spool','kite','loom','needle']],
  ['NULL MERIDIAN','Destroy both linked anchors, then the Listener core.','#ffba8b',['listener','anchor','anchor','needle']]
 ];
 const fieldIndex=[0,1,3,2,4,5];
 const value={kite:160,needle:235,loom:320,spool:520,glasswright:2400,anchor:450,listener:3200};
 const heavy=new Set(['glasswright','listener']);
 const zone=r=>zones[(r.wave-1)%zones.length];
 function say(text,seconds=2.8){state.notice={text,until:state.time+seconds};}
 function launch(run){
  const now=state.time,idx=(run.wave-1)%zones.length,lap=Math.floor((run.wave-1)/zones.length);
  const f=run.bellRun??={recovered:0,peak:0,serial:0,chain:0,chainUntil:0};
  Object.assign(f,{idx,lap,started:now,mines:[],capsules:[],chain:0,chainUntil:0,recoveredThisWave:0,baseHull:state.player.hull,spawned:0,tag:'',tagUntil:0});
  state.horde=null;state.hadEnemies=false;state.nextCrossfireAt=Infinity;
  const group=[...zone(run)[3]],extras=Math.min(5,lap+({easy:0,medium:0,hard:1,q:2}[state.difficulty]));
  for(let j=0;j<extras;j++)group.push(['kite','needle','loom','spool'][(idx+j+lap)%4]);
  let side=0;
  group.forEach((type,j)=>{
   const x=type==='listener'||type==='glasswright'?W*.5:type==='anchor'?W*(j===1?.25:.75):W*[.18,.82,.38,.63,.27,.73,.48,.11,.89][(side++ + lap)%9];
   const foe=bellLine.enemy(type,x,j,group.length);foe.arrival=now+j*.46+(j>=5?1.4:0);
  });
  f.spawned=group.length;f.nextSignal=now+2.5;say('CIRCUIT '+(lap+1)+'  /  '+zone(run)[0],3);
  bellLine.sfx('echo');
 }
 function release(f,x,y){
  if(f.capsules.length>=3)return;
  f.capsules.push({x:clamp(x,60,W-60),y:clamp(y,400,H-175),at:state.time,until:state.time+11});
 }
 function killed(e){
  const r=state.arcade,f=r?.bellRun;if(!f||!Object.hasOwn(value,e.bellHull))return;
  if(state.time>f.chainUntil)f.chain=0;
  f.chain++;f.chainUntil=state.time+3.8;f.peak=Math.max(f.peak,f.chain);
  const bonus=1+Math.min(4,Math.floor((f.chain-1)/2))*.25;
  r.score+=Math.round(value[e.bellHull]*bonus*(1+Math.min(.7,f.lap*.08)));
  if(e.bellHull==='spool'||heavy.has(e.bellHull))release(f,e.x,Math.max(435,PY-85));
  if(heavy.has(e.bellHull)){f.tag='COMMAND HULL DISABLED';f.tagUntil=state.time+2.5;bellLine.sfx('cut');}
 }
 function tick(r,dt){
  const f=r.bellRun,p=state.player,t=state.time;
  if(!f||p.hull<=0)return;
  if(t>f.chainUntil)f.chain=0;
  if(r.nextWaveAt===null&&t>=f.nextSignal){release(f,W*[.24,.75,.5][(r.wave+f.lap)%3],H*.63);f.nextSignal=Infinity;}
  for(const m of f.mines){
   m.life-=Math.max(0,dt);if(m.life<=0){burst(m.x,m.y,'#efb977',16);if(Math.hypot(p.x-m.x,PY-m.y)<72)damage(p,17,m.x,m.y);bellLine.sfx('beat');}
  }
  f.mines=f.mines.filter(m=>m.life>0);
  for(const c of f.capsules){
   if(c.until<=t)continue;
   c.y=Math.min(H-142,c.y+Math.max(0,dt)*12);
   if(Math.hypot(p.x-c.x,PY-c.y)<57){
    c.until=t;f.recovered++;f.recoveredThisWave++;r.score+=650+Math.min(350,f.chain*75);
    p.shield=Math.min(p.maxShield,p.shield+18);burst(c.x,c.y,'#ffc781',16);
    f.tag='SIGNAL RECOVERED  /  +SHIELDS';f.tagUntil=t+2;bellLine.sfx('lift');
   }
  }
  f.capsules=f.capsules.filter(c=>c.until>t);
 }
 function clear(r){
  const f=r.bellRun;f.mines=[]; // no unexploded charges between waves
  if(state.player.hull>=f.baseHull){r.score+=400;f.tag='CLEAN RUN  /  +400';f.tagUntil=state.time+2.9;}
  bellLine.sfx('lift');
 }
 function status(r){
  const f=r.bellRun,alive=state.enemies.filter(e=>e.hull>0), anchors=alive.filter(e=>e.bellHull==='anchor').length;
  if(r.nextWaveAt!==null)return 'SECTOR CLEAR · Next wave '+Math.max(0,Math.ceil(r.nextWaveAt-state.time))+'s';
  if(anchors&&alive.some(e=>e.bellHull==='listener'))return 'CORE SHIELDED · '+anchors+' anchors';
  const boss=alive.find(e=>heavy.has(e.bellHull));
  if(boss)return (boss.bellHull==='listener'?'LISTENER':'GLASSWRIGHT')+' · '+Math.ceil(100*boss.hull/boss.hp)+'% hull';
  return alive.length+' contacts · '+f.recovered+' recovered'+(f.capsules.length?' · signal available':'');
 }
 function hud(r){
  const f=r.bellRun,z=zone(r);
  missionUI.missionGoal.textContent='Arcade 2.0 · Wave '+r.wave+' / '+z[0];
  missionUI.missionTarget.textContent='Score '+r.score.toLocaleString()+' · Chain ×'+f.chain;
  missionUI.missionProgress.textContent='Best '+Math.max(r.best,r.score).toLocaleString()+' · '+r.cleared+' cleared · '+f.recovered+' recovered';
  missionUI.commsSpeaker.textContent='BELL CIRCUIT / FLIGHT CONTROL';
  missionUI.commsMessage.textContent=z[1];ui.threat.textContent=status(r);
 }
 function field(c){
  const r=state.arcade,f=r.bellRun,z=zone(r),t=state.time;
  c.save();c.globalAlpha=.75;bellLine.drawAsset(c,'field-'+fieldIndex[f.idx],W/2,H/2,W,H);c.globalAlpha=1;
  for(const m of f.mines){
   c.save();c.translate(m.x,m.y);c.strokeStyle='#ffac68';c.lineWidth=2;c.setLineDash([6,6]);c.beginPath();c.arc(0,0,72,0,tau);c.stroke();c.setLineDash([]);c.strokeStyle='#ffd799';c.lineWidth=3;c.beginPath();c.arc(0,0,10+62*clamp(1-m.life/2.2,0,1),0,tau);c.stroke();c.restore();
  }
  const boss=state.enemies.find(e=>e.bellHull==='listener'&&e.hull>0&&e.arrival<=t);
  if(boss){c.strokeStyle='#f4b16a99';c.lineWidth=3;c.setLineDash([7,7]);c.lineDashOffset=-t*30;
   for(const a of state.enemies.filter(e=>e.bellHull==='anchor'&&e.hull>0&&e.arrival<=t)){c.beginPath();c.moveTo(a.x,a.y);c.lineTo(boss.x,boss.y);c.stroke();}c.setLineDash([]);
  }
  for(const p of f.capsules){
   c.save();c.translate(p.x,p.y);c.globalAlpha=clamp(p.until-t,0,1);
   const rad=49+3*Math.sin(t*4);c.fillStyle='#76522845';c.beginPath();c.arc(0,0,rad,0,tau);c.fill();
   c.strokeStyle='#ffc781';c.lineWidth=2;c.setLineDash([10,7]);c.lineDashOffset=-t*16;c.stroke();c.setLineDash([]);
   bellLine.drawAsset(c,'capsule',0,0,41,49);c.fillStyle=z[2];c.textAlign='center';c.font='bold 12px monospace';c.fillText('RECOVER SIGNAL',0,-rad-9);c.restore();
  }c.restore();
 }
 function paintHud(c){
  const r=state.arcade,f=r.bellRun,z=zone(r),t=state.time,w=Math.min(610,W-40),x=(W-w)/2,y=14;
  const remaining=state.enemies.filter(e=>e.hull>0).length;
  const fraction=r.nextWaveAt!==null?1:clamp(1-remaining/Math.max(remaining,f.spawned),0,1);
  c.save();c.fillStyle='#091623ed';c.fillRect(x,y,w,73);c.fillStyle=z[2];c.fillRect(x,y,4,73);
  c.font='bold 12px monospace';c.textAlign='left';c.fillStyle='#b0c7d3';c.fillText('BELL CIRCUIT / WAVE '+r.wave+' · '+z[0],x+14,y+17,w-28);
  c.font='bold 16px monospace';c.fillStyle='#f4ead8';c.fillText(status(r),x+14,y+39,w-28);
  c.font='bold 12px monospace';c.fillStyle='#9de8d8';c.fillText('SCORE '+r.score.toLocaleString()+' · CHAIN ×'+f.chain+' · '+arcadeMode.rankAt(r.score).name.toUpperCase(),x+14,y+59,w-28);
  c.fillStyle='#355367';c.fillRect(x+4,y+70,w-4,3);c.fillStyle=z[2];c.fillRect(x+4,y+70,(w-4)*fraction,3);
  c.textAlign='center';c.fillStyle='#ffe3a9';c.font='bold 13px monospace';
  const note=f.tagUntil>t?f.tag:state.notice?.until>t?state.notice.text:'';
  if(note)c.fillText(note,W/2,H-46,W-60);
  if(t-f.started<4&&r.nextWaveAt===null){c.fillStyle='#071725dc';c.fillRect(W*.12,H-119,W*.76,30);c.fillStyle='#e8f4f1';c.font='13px monospace';c.fillText(z[1],W/2,H-100,W*.7);}
  c.restore();
 }
 return{launch,killed,tick,clear,status,hud,field,paintHud};
})();
