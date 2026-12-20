// Scripted probes compare modes; this is not a substitute for a human playtest.
const fs=require('node:fs'),vm=require('node:vm');
function probe(mode,seed,continueBudget=0,targetSectors=24){
 const nodes=new Map(),sandbox={document:{getElementById(id){if(!nodes.has(id))nodes.set(id,{getContext(){return{};},blur(){},focus(){}});return nodes.get(id);},addEventListener(){}},window:{addEventListener(){}},requestAnimationFrame(){},HTMLElement:class{}};
 vm.createContext(sandbox);vm.runInContext(fs.readFileSync(`${__dirname}/game.js`,'utf8'),sandbox);
 return vm.runInContext(`{
 let seed=${seed};Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 soundOn=false;ui.difficulty.value='${mode}';start();
 let deaths=0;enableAudio=()=>{};
 let sampleCleared=false;
 for(let frame=0;frame<360000&&state.mode!=='won';frame++){
  if(state.mode==='lost'){if(deaths>=${continueBudget})break;continueSector();deaths++;}
  if(state.mode==='story')dismissStory();
  if(state.mode==='upgrade'){
   const p=state.player;chooseUpgrade(p.hull<p.maxHull*0.65?2:state.offers[1].startsWith('unlock')?1:p.shield<p.maxShield*0.25?0:1);
  }
  if(${targetSectors}<24&&state.next===${targetSectors}&&!state.journey&&!state.gate&&state.mode==='playing'){sampleCleared=true;break;}
  keys.clear();
  if(state.mode==='playing'){
   const p=state.player,active=state.enemies.filter(e=>e.arrival<=state.time&&e.hull>0);
   const target=active.find(e=>e.type==='cube')||active.reduce((best,e)=>!best||e.hull+(e.secondaryShield||0)+e.shield<best.hull+(best.secondaryShield||0)+best.shield?e:best,null);
   const wreck=state.journey?.wreck;
   const aim=target?target.x:wreck?.hp>0&&wreckY(wreck)<PY+30?820:p.x;
   const candidates=[p.x,p.x-100,p.x+100,p.x-180,p.x+180,aim].map(x=>Math.max(60,Math.min(W-60,x)));
   let best=p.x,bestScore=Infinity;
   for(const x of candidates){let score=Math.abs(x-aim)*(target?.type==='cube'?0.035:0.02)+Math.abs(x-p.x)*0.001;
    for(const s of state.shots)if(s.side==='enemy'&&s.vy>0){const t=(PY-s.y)/s.vy;if(t>0&&t<0.9){const predicted=s.x+s.vx*t,reachable=p.x+Math.max(-280*t,Math.min(280*t,x-p.x));score+=Math.max(0,65-Math.abs(reachable-predicted))*(1-t)*0.12;}}
    for(const b of state.beams)if(!b.fired&&b.charge-b.age<0.65)score+=Math.max(0,70-Math.abs(x-b.aimX))*0.08;
    if(score<bestScore){bestScore=score;best=x;}
   }
   if(best>p.x+8)keys.add('KeyD');else if(best<p.x-8)keys.add('KeyA');
   if((state.journey&&!state.gate&&!state.enemies.length)||(!state.hadEnemies&&(state.gate||p.shield>=shieldLimit()*0.9||state.next===encounters.length)))keys.add('KeyW');
   else if(PY<650)keys.add('KeyS');else if(PY>710)keys.add('KeyW');
   keys.add('Space');keys.add('KeyE');specialWeapon('target');
   for(const[id,key]of[['spread','KeyQ'],['quantum','KeyF'],['lance','KeyX']])if(weaponUnlocked(id))keys.add(key);
   if(active.length>=6||(state.gate?.active&&state.gate.hp>400&&state.gate.boss?.phase!=='charge'))startUltimate();
   if(active.length>=3||active.some(e=>e.type==='cube')||(state.gate&&!gateLocked()))specialWeapon('barrage');
  }
  update(1/60);
 }
 keys.clear();({mode:'${mode}',seed:${seed},result:sampleCleared?'sample-cleared':state.mode,sector:state.next,patrol:state.journey?.nextWave??0,phase:state.gate?'blockade':state.journey?'journey':'transit',kills:state.kills,seconds:Math.round(state.time),hull:Math.round(state.player.hull),refits:state.upgrades.length,continues:deaths});
 }`,sandbox);
}
const modes=process.argv.slice(2).filter(x=>!x.startsWith('--'));const budget=process.argv.includes('--continue')?20:0;const sectorArg=process.argv.find(x=>x.startsWith('--sectors=')),sectors=sectorArg?Number(sectorArg.split('=')[1]):24;
if(!Number.isInteger(sectors)||sectors<1||sectors>24)throw new Error('--sectors must be 1 through 24');
if(modes.some(mode=>!["easy","medium","hard","q"].includes(mode)))throw new Error("Unknown campaign difficulty");
const rows=[];for(const mode of modes.length?modes:['easy','medium','hard','q'])for(const seed of[7,29])rows.push(probe(mode,seed,budget,sectors));console.table(rows);
