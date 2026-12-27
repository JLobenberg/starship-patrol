'use strict';

const arcadeMode = (() => {
 const formations = [
  ['scout','fighter','skirmisher','scout','raider'],
  ['swarm','gunship','fighter','corvette','skirmisher'],
  ['raider','lancer','scout','bomber','gunship'],
  ['fighter','viper','corvette','cutlass','skirmisher'],
  ['bomber','pike','warden','raider','javelin'],
  ['skirmisher','specter','bomber','mortar','gunship']
 ];
 const breakTime = 3;
 // Promotions are based on a single Arcade run, not accumulated points.
 // A normal medium-difficulty run needs roughly seven cleared waves for Ensign.
 const ranks=[
  {name:'Cadet',score:0},
  {name:'Ensign',score:20000},
  {name:'Lieutenant Junior Grade',score:50000},
  {name:'Lieutenant',score:100000},
  {name:'Lieutenant Commander',score:200000},
  {name:'Commander',score:400000},
  {name:'Captain',score:750000},
  {name:'Rear Admiral',score:1250000},
  {name:'Vice Admiral',score:2000000},
  {name:'Admiral',score:3500000},
  {name:'Fleet Admiral',score:5000000}
 ];
 function rankAt(score){return ranks.findLast(rank=>score>=rank.score)??ranks[0];}
 function nextRank(score){return ranks.find(rank=>rank.score>score);}
 function bestLabel(score,theme){return 'Best '+score.toLocaleString()+(theme!=='starfighter'?' · '+rankAt(score).name:'');}
 function awardRank(run){
  if(run.theme==='starfighter')return;
  const rank=rankAt(run.score);
  if(rank.score<=(run.rankScore??0))return;
  run.rankScore=rank.score;
  run.promotion={name:rank.name,until:state.time+5};
  // Record earned ranks immediately, even if the player leaves mid-wave.
  saveBest(run);
 }
 // Arcade tuning, as shares of the Campaign values. Every ship hits softer, and
 // heavy ships carry much less shield so no single wave is a wall.
 const HIT_DAMAGE=0.7,HEAVY_SHIELDS=0.3,CUBE_HULL=0.6,BORG_RELOAD=1.8;
 const BORG_WAVE_INTERVAL=5,BORG_SHIELD_GROWTH=0.2,FIRST_CUBE_HULL_BOOST=1.2;
 // Paper ships fill out each wave: one bolt destroys them and few shoot back.
 const PAPER_HULL=8;
 // [opening total, ships added per wave, total cap, combat base, combat growth, combat cap]
 const FLEET_SCALE={
  easy:{arcade:[5,2,38,2,.35,11],starfighter:[7,3,52,3,.45,15]},
  medium:{arcade:[7,3,56,3,.50,16],starfighter:[10,4,76,4,.65,20]},
  hard:{arcade:[9,4,72,4,.65,20],starfighter:[13,5,94,5,.80,24]},
  q:{arcade:[11,5,88,5,.80,25],starfighter:[16,6,112,6,.95,30]}
 };

 // Offsets are in playfield pixels at the rendered Arcade scale. The mirrored
 // Reckoning has its own 144px bitmap; the composites use a 110px baseline.
 // Each hull defines a forward phaser arc and a separate pair of launch tubes.
 const fleet={
  resolute:{role:'Hit and run',tip:'Fastest helm and quick bursts; fragile hull',arc:[-19,26,23],tube:[11,-30],
   guns:{Space:['Dual pulse cannons',.19],E:['Twin photons',2.05],F:['Quantum torpedo',6],Q:['Pulse scatter',5.2],G:['Ablative armor',19]}},
  meridian:{role:'Science cruiser',tip:'Tracks fighters and strips shields; pace the array',arc:[-13,29,25],tube:[0,-29],
   guns:{Space:['Adaptive array',.33],E:['Photon torpedo',1.8],R:['Tractor beam',7],Q:['Tricobalt device',8],G:['Shield harmonics',15]}},
  reckoning:{role:'Flagship',tip:'Flexible firepower; switch beams and pulses with T',arc:[-28,29,24],tube:[7,-38],
   guns:{Space:['Dual frontal phasers',.18],E:['Triple photons',3.3],F:['Quantum torpedo',8],R:['Phaser array',8],V:['Phaser fan',14],G:['Weapons overload',45]}},
  aurelian:{role:'Heavy assault',tip:'Heavy forward beam; piercing lance; slow helm, big gaps between volleys',arc:[-22,21,29],tube:[8,-32],
   guns:{Space:['Type XII forward phaser',.92],E:['Heavy twin photons',4.4],F:['Heavy quantum',10],X:['Phaser lance',13],Q:['Transphasic torpedo',15]}},
  colossus:{role:'Dreadnought',tip:'Strongest defenses and wide volleys; slowest helm',arc:[-20,28,25],tube:[10,-31],
   guns:{Space:['Quad pulse cannons',.33],E:['Four photons',4],Q:['Torpedo fan',6.5],V:['Phaser barrage',12],G:['Shield reinforcement',20]}}
 };
 // Regular Arcade only. Battle Arena's all-direction hulls and Star Wars keep their stats.
 const FLIGHT={
  resolute:{hull:80,shield:75,armor:.05,recharge:2.8,speed:365},
  meridian:{hull:90,shield:115,armor:.08,recharge:3.3,speed:278},
  reckoning:{hull:100,shield:100,armor:.10,recharge:2,speed:260},
  aurelian:{hull:110,shield:100,armor:.12,recharge:1.8,speed:210},
  colossus:{hull:140,shield:155,armor:.22,recharge:1.6,speed:180}
 };
 const gold='#ffda36',amber='#ff9b33',blue='#60caff',red='#ff3152',orange='#ff6130';
 function themeFleet(theme){return theme==='starfighter'?starfighterMode.ships:fleet;}
 function selectedFleet(){return themeFleet(state.arcade?.theme);}
 // Federation Arcade only. Keep the flagship's original bitmap as the reference.
 // Hull half-widths and paired exhaust offsets are measured before scaling.
 const hulls={
  resolute: {scale:.60,halfWidth:35,retroHalfWidth:32,engines:[29,44]},
  meridian: {scale:.80,halfWidth:38,retroHalfWidth:41,engines:[32,55]},
  reckoning:{scale:1,halfWidth:33,retroHalfWidth:49},
  aurelian: {scale:1.60,halfWidth:33,retroHalfWidth:48,engines:[22,52]},
  colossus: {scale:2.05,halfWidth:36,retroHalfWidth:48,engines:[30,51]}
 };
 function shipScale(ship){return hulls[ship]?.scale??1;}
 function sideClearance(ship,retro){
  const hull=hulls[ship];
  if(!hull)return 48;
  const halfWidth=retro?hull.retroHalfWidth:hull.halfWidth;
  return Math.max(48,Math.ceil(halfWidth*hull.scale)+4);
 }
 function mount(ship,bank,tube=false){
  if(state.arcade?.theme==='starfighter')return starfighterMode.mount(ship,bank,tube);
  const {arc:[y,w,h],tube:[x,t]}=selectedFleet()[ship];
  const scale=shipScale(ship);
  return (tube?[bank*x,t]:[w*bank,y-h*Math.sqrt(1-bank*bank)]).map(v=>v*scale);
 }
 function targets(){
  return state.enemies.filter(e=>e.hull>0&&e.arrival<=state.time&&e.y>=0&&e.y<PY-30)
   .sort((a,b)=>Math.hypot(a.x-state.player.x,a.y-PY)-Math.hypot(b.x-state.player.x,b.y-PY));
 }
 function effect(port,color,duration,extra={}){
  state.arcade.fx.push({port,color,start:state.time,duration,...extra});
 }
// Meridian array magazine, modelled on photon torpedoes: ARRAY_CAPACITY pulses, spent one per shot,
 // reloaded one at a time (ARRAY_RELOAD each) once the magazine is no longer full; empty means no fire until one reloads.
 const ARRAY_CAPACITY=12,ARRAY_RELOAD=.85;
 const ION_CAPACITY=18,ION_RELOAD=.45;
 function arraySpec(run){return run.theme==='starfighter'?[ION_CAPACITY,ION_RELOAD]:[ARRAY_CAPACITY,ARRAY_RELOAD];}
 function arrayRefill(run,now){
  const [capacity,reload]=arraySpec(run);
  run.arrayAmmo??=capacity;
  while(run.arrayAmmo<capacity&&now+1e-8>=run.arrayNext){run.arrayAmmo++;run.arrayNext+=reload;}
  if(run.arrayAmmo>=capacity)run.arrayNext=0;
 }
 function ray(bank,color,width,power,angle=0,lock=null,pierce=false,duration=.16,weapon=pierce?'lance':'phaser'){
  const port=mount(state.arcade.ship,bank),x=state.player.x+port[0],y=PY+port[1];
  const dx=Math.sin(angle),dy=-Math.cos(angle);
  let hit=null;
  const enemies=lock?[lock]:targets().sort((a,b)=>b.y-a.y);
  for(const e of enemies){
   if(!lock&&(e.y>y||Math.abs((e.x-x)*dy-(e.y-y)*dx)>e.r+width/2))continue;
   damage(e,power,x,y,weapon);
   burst(e.x,e.y,color,3);
   if(!pierce){hit=e;break;}
  }
  effect(port,color,duration,{width,hit,angle});
 }
 // Type XII shares Campaign forward acquisition, steering and ray geometry,
 // with Arcade's own emitter, duration, recovery and contact damage.
 const HEAVY_BEAM_DURATION=.50,HEAVY_BEAM_TICK=.06,HEAVY_BEAM_CONTACT=36,HEAVY_BEAM_DAMAGE=6,HEAVY_BEAM_MAX_TICKS=4;
 function heavyPrimary(){
  const run=state.arcade,port=mount(run.ship,0);
  const beam={port,color:red,start:state.time,duration:HEAVY_BEAM_DURATION,width:10,
   angle:0,lastAt:state.time,contact:null,contacts:new Map(),hitShips:new Set()};
  run.fx.push(beam);run.heavyBeam=beam;
  updateHeavyBeam(run);
 }
 function updateHeavyBeam(run){
  const beam=run.heavyBeam;if(!beam)return;
  const end=beam.start+beam.duration,now=Math.min(state.time,end),dt=Math.max(0,now-beam.lastAt);
  const x=state.player.x+beam.port[0],y=PY+beam.port[1];
  steerForwardPhaser(beam,x,y,dt);
  const ray=tracePhaserRay(beam.angle,'forward',{x,y});
  const contact=ray.target??ray.obstacle;
  const stayed=contact===beam.contact;
  beam.contact=contact;
  if(!beam.ship&&ray.target){
   beam.ship=ray.target;
   beam.bearing=Math.atan2(ray.target.x-x,y-ray.target.y);
  }
  // Both the visible beam and impacts use the same near-side intersection.
  Object.assign(beam,{x,y,endX:ray.endX,endY:ray.endY,lastAt:now});
  const entry=contact&&(beam.contacts.get(contact)??{ticks:0,nextHit:now});
  if(entry&&entry.ticks<HEAVY_BEAM_MAX_TICKS&&now+1e-8>=entry.nextHit){
   const first=entry.ticks===0;
   const ticks=first||!stayed?1:Math.min(HEAVY_BEAM_MAX_TICKS-entry.ticks,1+Math.floor((now+1e-8-entry.nextHit)/HEAVY_BEAM_TICK));
   const total=first?HEAVY_BEAM_CONTACT:HEAVY_BEAM_DAMAGE*ticks;
   applyPhaserHit(ray,total,beam,undefined);
   burst(ray.endX,ray.endY,red,first?9:3);
   entry.ticks+=ticks;
   entry.nextHit=stayed?entry.nextHit+ticks*HEAVY_BEAM_TICK:now+HEAVY_BEAM_TICK;
   beam.contacts.set(contact,entry);
  }
  if(state.time+1e-8>=end)run.heavyBeam=null;
 }
 function launch(bank,angle,power,kind='photon',color='#ff4930',speed=570,r=8,options={}){
  const run=state.arcade,port=mount(run.ship,bank,kind!=='pulse'&&kind!=='ion');
  run.rounds.push({x:state.player.x+port[0],y:PY+port[1],vx:Math.sin(angle)*speed,vy:-Math.cos(angle)*speed,power,kind,color,r,...options});
  effect(port,color,.09);
 }
 function later(delay,fn){state.arcade.queue.push({at:state.time+delay,fn});}
 function tickReckoningArray(run){
  const salvo=run.reckoningArray;if(!salvo)return;
  const now=state.time;
  if(state.player.hull<=0||run.nextWaveAt!==null){run.reckoningArray=null;return;}
  if(now+1e-9<salvo.nextAt)return;
  let next;
  while(salvo.targets.length){
   const slot=salvo.targets.shift(),e=slot.enemy;
   if(state.enemies.includes(e)&&e.hull>0&&e.arrival<=now&&e.y>=0&&e.y<PY-30){next=slot;break;}
  }
  if(next){ray(next.bank,amber,5,47,0,next.enemy,false,ARRAY_BEAM_DURATION);tone('phaserArray');}
  if(salvo.targets.length)salvo.nextAt=now+ARRAY_SHOT_GAP;else run.reckoningArray=null;
 }
 function shoot(key){
  const run=state.arcade,ship=run.ship,gun=selectedFleet()[ship].guns[key],now=state.time;
  if(!gun||now<(run.ready[key]||0)||state.mode!=='playing')return;
  const p=state.player,heavy=ship==='aurelian',science=ship==='meridian',tank=ship==='colossus';
  if(run.theme==='starfighter'){shootStarfighter(key,gun);return;}
  if(science&&key==='Space'){arrayRefill(run,now);if(run.arrayAmmo<1)return;}
  const active=science||key==='R'?targets():[],boost=run.boost>now?1.43:1;
  if(key==='Space'){
   if(science){
    const e=active.find(e=>Math.abs(e.x-p.x)<(PY-e.y)*.65+e.r&&Math.hypot(e.x-p.x,PY-e.y)<=490);
    if(!e)return;
    ray(0,blue,4,18,Math.max(-.78,Math.min(.78,Math.atan2(e.x-p.x,PY-e.y)+(Math.random()-.5)*.06)));tone('adaptive');
    if(run.arrayAmmo>=ARRAY_CAPACITY)run.arrayNext=now+ARRAY_RELOAD;
    run.arrayAmmo--;
   }else if(heavy){heavyPrimary();tone('heavyBeam');}
   else if(ship==='reckoning'&&!run.pulse){
    for(const bank of [-.43,.43])ray(bank,amber,4,6.4*boost,0,null,false,.19);
    if(now>=(run.voiceAt||0)){tone('dualBeam');run.voiceAt=now+.52;}
   }else{
    for(const bank of tank?[-.86,-.3,.3,.86]:[-.54,.54])
     launch(bank,tank?bank*.046:0,(tank?7:ship==='resolute'?9:8)*boost,'pulse',tank?orange:gold,930,5);
    tone(tank?'quadPulse':'dualPulse');
   }
  }else if(key==='E'){
   const [count,power]=({resolute:[2,44],meridian:[1,66],reckoning:[3,36],aurelian:[2,75],colossus:[4,36]})[ship];
   const fire=i=>{launch(count===1?0:i%2?1:-1,0,power*boost,'photon','#ff4930',heavy?500:585,heavy?10:8);if(count!==2||!i)tone('salvo');};
   for(let i=0;i<count;i++)if(count>2&&i)later(i*.14,()=>fire(i));else fire(i);
  }else if(key==='F'){
   launch(0,0,heavy?220:135,'quantum','#92dcff',520,heavy?14:10);tone(heavy?'heavyQuantum':'quantum');
  }else if(key==='X'){ray(0,red,17,245,0,null,true,.32);tone('lance');}
  else if(key==='R'){
   if(!active.length)return;
   if(science){run.held=active[0];run.holdUntil=now+3;run.hum=now;}
   else if(ship==='reckoning'){
    run.reckoningArray={targets:active.slice(0,3).map((enemy,i)=>({enemy,bank:[0,-.7,.7][i]})),nextAt:now};
    tickReckoningArray(run);
   }
  }else if(key==='Q'){
   if(science){launch(0,0,145,'tricobalt','#f4fbff',395,13);tone('tricobalt');}
   else if(heavy){launch(0,0,160,'transphasic',gold,510,10);tone('transphasic');}
   else if(tank){for(let i=0;i<6;i++)launch(i<3?-1:1,(i-2.5)*.15,44);tone('torpedo');}
   else{for(let i=-4;i<=4;i++)launch(i*.19,i*.12,28,'pulse',gold,840,7);tone('spread');}
  }else if(key==='V'){
   for(let i=0;i<(tank?17:11);i++)later(i*.055,()=>{
    const bank=i/(tank?8:5)-1,a=bank*.74;
    ray(bank*.75,gold,7,tank?34:40,a,null,true,.18);
    if(i%4===0)tone('barrage');
   });
  }else if(key==='G'){
   if(science){
    const nearby=active.filter(e=>Math.hypot(e.x-p.x,e.y-PY)<650&&(e.shield||e.secondaryShield));
    if(!nearby.length)return;
    for(const e of nearby)damage(e,Math.min(110,e.shield+(e.secondaryShield||0)),p.x,PY,'harmonics');
    effect([0,0],blue,.72,{ring:650});tone('harmonics');
   }else if(tank){
    if(p.shield>=p.maxShield)return;
    p.shield=Math.min(p.maxShield,p.shield+60);effect([0,0],blue,.65,{ring:88});tone('reinforce');
   }else if(ship==='resolute'){run.armor=now+4;tone('armor');}
   else{run.boost=now+7;tone('heavyBeam');}
  }
  run.ready[key]=now+gun[1];
 }
 const X_WING_BANKS=[-.7,.7,-.35,.35];
 function aimAt(bank,e,speed=900,tube=false){
  const [dx,dy]=mount(state.arcade.ship,bank,tube);
  return Math.atan2(e.x-state.player.x-dx,PY+dy-e.y);
 }
 function launchConcussion(bank,power,r=10,cubeDamage){
  const lock=targets()[0]??null;
  // Keep the initial launch pointed forward; the missile acquires and steers in flight.
  launch(bank,0,power,'concussion','#fff2ba',600,r,{lock,cubeDamage,tracking:true});
 }
 function fireXWingOverload(run){
  const o=run.overload,now=state.time;
  if(!o)return;
  if(o.fired>=2){if(now>=o.until)run.overload=null;return;}
  if(now+1e-8<o.nextAt)return;
  o.fired++;o.nextAt=now+1.05;o.until=now+.85;
  const opts={cubeDamage:o.cubeDamage};
  const laser=(bank,angle,power=18)=>launch(bank,angle,power,'pulse','#ff6253',900,6,opts);
  // Full arsenal each pass: front and rear S-foil banks, torpedo spread,
  // guided concussion missile, independently aimed volley and sweeping barrage.
  for(const [i,bank] of X_WING_BANKS.entries())later(i*.055,()=>laser(bank,0));
  for(const [i,angle] of [-.22,0,.22].entries())later(i*.10,()=>launch(i===1?0:i===0?-1:1,angle,42,'photon','#ffb455',585,8,opts));
  later(.12,()=>launchConcussion(0,135,10,o.cubeDamage));
  const locked=targets().slice(0,3);
  if(locked.length)for(const [i,e] of locked.entries())later(.13+i*.08,()=>{const bank=X_WING_BANKS[i];if(e.hull>0)laser(bank,aimAt(bank,e),47);else laser(bank,(i-1)*.18,47);});
  else for(const [i,angle] of [-.25,0,.25].entries())later(.13+i*.08,()=>laser(X_WING_BANKS[i],angle,47));
  for(let i=0;i<11;i++)later(.20+i*.055,()=>{laser(X_WING_BANKS[i%4],(i-5)*.148,34);if(i%4===0)tone('turbolaser');});
  tone('ultimateSalvo');tone('protonLaunch');
 }
 // Lasers are moving bolts; ions damage shields and briefly inhibit guns.
 function shootStarfighter(key,gun){
  const run=state.arcade,ship=run.ship,now=state.time,p=state.player,heavy=ship==='aurelian',tank=ship==='colossus',science=ship==='meridian',falcon=ship==='falcon';
  const boost=run.boost>now?1.43:1,laserColor='#ff6253',ionColor='#72aaff',protonColor='#ffb455';
  const laser=(bank,angle,power)=>launch(bank,angle,power*boost,'pulse',laserColor,900,heavy?8:5);
  if(key==='Space'){
   if(science){
    arrayRefill(run,now);if(run.arrayAmmo<1)return;
    launch(0,0,31,'ion',ionColor,760,7);if(run.arrayAmmo===ION_CAPACITY)run.arrayNext=now+ION_RELOAD;run.arrayAmmo--;
    tone('ionCannon');
   }else{
    const banks=tank?[-.9,-.35,.35,.9]:falcon?[-.5,.5]:[-.7,.7];
    for(const bank of banks)laser(bank,tank?bank*.035:0,heavy?29:ship==='reckoning'&&run.pulse?5:ship==='resolute'?9:falcon?13:8);
    if(ship==='reckoning'&&run.pulse)later(.075,()=>{laser(-.35,0,4);laser(.35,0,4);});
    tone(heavy?'turbolaser':'starLaser');
   }
  }else if(key==='E'){
   const [count,power]=({resolute:[2,44],meridian:[1,66],reckoning:[3,36],aurelian:[2,75],colossus:[4,36],falcon:[2,60]})[ship];
   const fire=i=>{const bank=count===1?0:i%2?1:-1;if(falcon)launchConcussion(bank,power*boost,8);else launch(bank,0,power*boost,'photon',protonColor,heavy?500:585,heavy?10:8);if(!i||count>2)tone('protonLaunch');};
   for(let i=0;i<count;i++)if(count>2&&i)later(i*.14,()=>fire(i));else fire(i);
  }else if(key==='F'){
   launchConcussion(0,heavy?220:135,heavy?14:10);tone('protonLaunch');
  }else if(key==='X'){
   for(const bank of [-.5,0,.5])laser(bank,bank*.025,82);tone('turbolaser');
  }else if(key==='R'){
   const enemies=targets();if(!enemies.length)return;
   if(science){run.held=enemies[0];run.holdUntil=now+3;run.hum=now;}
   else{enemies.slice(0,3).forEach((e,i)=>{const bank=(ship==='reckoning'?X_WING_BANKS:[-.5,.5,-.5])[i];laser(bank,aimAt(bank,e),47);});tone('starLaser');}
  }else if(key==='Q'){
   if(science){launch(0,0,250,'protonBomb',protonColor,395,16);tone('protonLaunch');}
   else if(heavy){launch(0,0,160,'tricobalt',protonColor,395,13);tone('protonLaunch');}
   else if(falcon){for(let i=0;i<12;i++)laser(i%2?-.5:.5,i*Math.PI/6,26);tone('starLaser');}
   else if(tank){for(let i=0;i<6;i++)launch(i<3?-1:1,(i-2.5)*.15,44,'photon',protonColor);tone('protonLaunch');}
   else{for(let i=-4;i<=4;i++)laser(i*.19,i*.12,28);tone('starLaser');}
  }else if(key==='V'){
   for(let i=0;i<(tank?17:11);i++)later(i*.055,()=>{const bank=i/(tank?8:5)-1;laser(ship==='reckoning'?X_WING_BANKS[i%4]:bank*.85,bank*.74,tank?34:40);if(i%4===0)tone('turbolaser');});
  }else if(key==='G'){
   if(science){
    const nearby=targets().filter(e=>Math.hypot(e.x-p.x,e.y-PY)<650&&(e.shield||e.secondaryShield));if(!nearby.length)return;
    for(const e of nearby)damage(e,Math.min(110,e.shield+(e.secondaryShield||0)),p.x,PY,'ion');effect([0,0],ionColor,.72,{ring:650});tone('ionCannon');
   }else if(tank){if(p.shield>=p.maxShield)return;p.shield=Math.min(p.maxShield,p.shield+55);effect([0,0],ionColor,.65,{ring:88});tone('reinforce');}
   else if(ship==='resolute'||falcon){run.armor=now+4;tone('reinforce');}else if(ship==='reckoning'){if(run.overload)return;run.overload={fired:0,nextAt:now+.35,until:now+2.25,cubeDamage:new WeakMap()};tone('ultimateCharge');}
  }
  run.ready[key]=now+gun[1];
 }
 function tickWeapons(dt){
  const run=state.arcade,now=state.time;
  updateHeavyBeam(run);
  run.fx=run.fx.filter(f=>now-f.start<f.duration);
  if(run.reckoningArray)tickReckoningArray(run);
  if(run.overload)fireXWingOverload(run);
  if(run.held&&(run.held.hull<=0||now>=run.holdUntil))run.held=null;
  if(run.held&&now>=run.hum){tone('tractor');run.hum=now+.41;}
  for(const key of ['Space','E','F','X','Q'])if(flightHeld(key==='Space'?key:'Key'+key))shoot(key);
  for(let i=0;i<run.queue.length;){
   if(run.queue[i].at<=now)run.queue.splice(i,1)[0].fn();else i++;
  }
  const enemies=run.rounds.length?state.enemies.filter(e=>e.arrival<=now&&e.y>=0&&e.hull>0):[];
  run.rounds=run.rounds.filter(s=>{
   if(s.tracking){
    if(!s.lock||s.lock.hull<=0||s.lock.arrival>now||s.lock.y>s.y+25)s.lock=enemies.filter(e=>e.hull>0&&e.y<s.y+25).sort((a,b)=>Math.hypot(a.x-s.x,a.y-s.y)-Math.hypot(b.x-s.x,b.y-s.y))[0]??null;
    if(s.lock){const angle=Math.atan2(s.vx,-s.vy),desired=Math.atan2(s.lock.x-s.x,s.y-s.lock.y),delta=Math.atan2(Math.sin(desired-angle),Math.cos(desired-angle)),next=angle+Math.max(-2.2*dt,Math.min(2.2*dt,delta)),speed=Math.hypot(s.vx,s.vy);s.vx=Math.sin(next)*speed;s.vy=-Math.cos(next)*speed;}
   }
   const dx=s.vx*dt,dy=s.vy*dt;
   let first=Infinity,hit;
   for(const e of enemies){
    if(e.hull<=0)continue;
    const t=Math.max(0,Math.min(1,((e.x-s.x)*dx+(e.y-s.y)*dy)/(dx*dx+dy*dy||1)));
    if(t<first&&Math.hypot(e.x-s.x-t*dx,e.y-s.y-t*dy)<=s.r+e.r){hit=e;first=t;}
   }
   if(!hit){s.x+=dx;s.y+=dy;return s.y>-30&&s.y<H+30&&s.x>-30&&s.x<W+30;}
   if(s.kind==='ion'){const shields=hit.shield+(hit.secondaryShield||0);damage(hit,shields>0?Math.min(s.power,shields):7,s.x,s.y,'ion');hit.fire=Math.max(hit.fire||0,.65);burst(hit.x,hit.y,s.color,10);return false;}
   const bypass=s.kind==='transphasic'&&(hit.shield||hit.secondaryShield)?s.power*.55:0;
   if(bypass)hit.hull=Math.max(0,hit.hull-bypass*(1-(hit.armor||0)));
   damage(hit,s.power-bypass,s.x,s.y,s.kind,false,s.cubeDamage);
   burst(hit.x,hit.y,s.color,s.kind==='pulse'?4:19);
   if(s.kind!=='pulse'&&s.kind!=='ion'){
    const bomb=s.kind==='protonBomb',tri=s.kind==='tricobalt',trans=s.kind==='transphasic',quantum=s.kind==='quantum',radius=bomb?330:trans?260:tri?225:quantum?180:s.kind==='photon'?105:0;
    if(bomb||tri||trans||now>=(run.impactAt||0)){tone(bomb||tri||trans?'tricobaltHit':'torpedoImpact');run.impactAt=now+.09;}
    if(radius){
     run.fx.push({x:hit.x,y:hit.y,color:s.color,start:now,duration:bomb||trans?.55:quantum?.42:.32,ring:radius});
     for(const e of enemies)if(e!==hit&&e.hull>0){
      const fraction=1-Math.hypot(e.x-hit.x,e.y-hit.y)/radius;
      if(fraction>0)damage(e,s.power*(bomb?.95:tri||trans?.85:quantum?.70:.45)*(bomb||trans?fraction**.65:fraction),hit.x,hit.y,s.kind,false,s.cubeDamage);
     }
    }
   }
   return false;
  });
 }
 function paint(c){
  const run=state.arcade,p=state.player,t=state.time;
  const retro=typeof retroGraphics==='function'&&retroGraphics();
  c.save();c.lineCap=retro?'butt':'round';c.globalCompositeOperation=retro?'source-over':'lighter';
  function line(x,y,u,v,color,w){
   c.beginPath();c.moveTo(x,y);c.lineTo(u,v);
   c.strokeStyle=color;c.shadowColor=color;c.shadowBlur=retro?0:8;c.lineWidth=w;c.stroke();
   if(retro)return;
   c.shadowBlur=0;c.strokeStyle='#fff';c.lineWidth=w*.34;c.stroke();
  }
  function ring(x,y,r,color){
   c.strokeStyle=color;c.lineWidth=2;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.stroke();
  }
  for(const s of run.rounds){
   const {x,y,r,color}=s;
   if(retro){paintRetroProjectile(c,s,color);continue;}
   if(s.kind==='pulse'||s.kind==='ion')line(x,y,x-s.vx*.021,y-s.vy*.021,color,run.theme==='starfighter'?Math.max(3,s.r*.8):5);
   else{
    line(x,y,x-s.vx*.042,y-s.vy*.042,color,r*.85);
    line(x-r,y,x+r,y,color,2);line(x,y-r,x,y+r,color,2);
    c.shadowBlur=13;c.shadowColor=c.fillStyle=color;c.beginPath();c.arc(x,y,r*.75,0,7);c.fill();
    c.fillStyle='#fff';c.beginPath();c.arc(x,y,r*.39,0,7);c.fill();c.shadowBlur=0;
   }
  }
  if(run.held){
   const [dx,dy]=mount(run.ship,0);
   c.globalAlpha=.36+.12*Math.cos(t*14);
   for(const d of [-12,0,12])line(p.x+dx,PY+dy,run.held.x+d,run.held.y,'#51dfff',6);
  }
  for(const f of run.fx){
   const x=f.endX!==undefined?f.x:f.port?p.x+f.port[0]:f.x,y=f.endY!==undefined?f.y:f.port?PY+f.port[1]:f.y;
   const age=(t-f.start)/f.duration;c.globalAlpha=Math.max(0,1-age*age);
   if(f.ring){ring(x,y,age*f.ring,f.color);continue;}
   if(f.width)line(x,y,f.endX??f.hit?.x??x+Math.sin(f.angle)*1400,f.endY??f.hit?.y??y-Math.cos(f.angle)*1400,run.boost>t?'#ffd9a1':f.color,f.width);
   c.shadowBlur=retro?0:10;c.shadowColor=f.color;c.fillStyle=f.color;c.beginPath();c.arc(x,y,4,0,7);c.fill();c.shadowBlur=0;
  }
  c.globalAlpha=.7;
  if(run.overload){c.globalAlpha=.55+.25*Math.sin(t*24);ring(p.x,PY,65+5*Math.sin(t*15),'#ffba6a');}
  if(run.armor>t||run.boost>t)ring(p.x,PY,58,run.armor>t?'#b7dcff':amber);
  c.restore();
 }
 function describe(id,button,role,theme){
  const spec=themeFleet(theme)[id];role.textContent=spec.role;
  const info=document.createElement('span');info.className='fleet-info';
  info.textContent=Object.entries(spec.guns).map(([key,[name]])=>key+' · '+name).join('\n');
  const tip=document.createElement('span');tip.textContent=spec.tip??spec.style;
  const score=document.createElement('b');score.textContent=bestLabel(bestScore(ui.difficulty.value,id,theme),theme);
  score.dataset.fleetScore=id;button.append(info,tip,score);
 }
 let keyHint=key=>key;
 function setKeyHints(resolve){keyHint=resolve;}
 function refreshPrompts(){
  const run=state.arcade;if(!run)return;
  for(const [key,{label,bar}] of Object.entries(run.meters??{})){
   const name=key==='Space'&&run.ship==='reckoning'
    ?(run.theme==='starfighter'?(run.pulse?'Burst laser cannons':'Dual laser cannons'):(run.pulse?'Twin pulses':'Dual phasers'))
    :themeFleet(run.theme)[run.ship].guns[key][0];
   const text=name+' ['+keyHint(key)+']';
   if(label.textContent!==text){label.textContent=text;bar.setAttribute('aria-label',name+' recharge');}
  }
  for(const [key,node] of Object.entries(run.keyLabels??{})){
   const text=keyHint(key);if(node.textContent!==text)node.textContent=text;
  }
  if(run.toggle){
   const action=run.theme==='starfighter'?(run.pulse?'Switch to dual lasers':'Switch to burst lasers'):(run.pulse?'Switch to beams':'Switch to pulses');
   const text=keyHint('T')+' · '+action;
   if(run.toggle.textContent!==text)run.toggle.textContent=text;
  }
  const spec=themeFleet(run.theme)[run.ship];
  const tip=(spec.tip??spec.style).replace(/ with T$/, ' with '+keyHint('T'));
  const build=spec.role+' · '+tip;if(ui.build.textContent!==build)ui.build.textContent=build;
 }
 function setupPanel(run){
  const host=document.getElementById('arcadePanels');
  if(!host?.replaceChildren)return;
  host.replaceChildren();run.meters={};run.keyLabels={};
  const controls=document.getElementById('arcadeKeys');
  controls.replaceChildren();
  for(const [key,[name]] of Object.entries(themeFleet(run.theme)[run.ship].guns)){
   if(key==='Space')continue;
   const dt=document.createElement('dt'),dd=document.createElement('dd');
   dt.textContent=name;dd.textContent=keyHint(key);run.keyLabels[key]=dd;controls.append(dt,dd);
  }
  if(run.ship==='reckoning'){
   const dt=document.createElement('dt'),dd=document.createElement('dd');
   dt.textContent=run.theme==='starfighter'?'Switch laser firing mode':'Switch phasers';dd.textContent=keyHint('T');run.keyLabels.T=dd;controls.append(dt,dd);
  }
  for(const [heading,group,style] of [['Special Weapons',['R','Q','V','G'],'specials'],['Primary Weapons',['Space','E','F','X'],'weapons']]){
   const section=document.createElement('section');section.className='panel '+style;
   const title=document.createElement('h2');title.textContent=heading;section.append(title);
   for(const key of group){
    const gun=themeFleet(run.theme)[run.ship].guns[key];if(!gun)continue;
    const row=document.createElement('div');row.className='readout';
    const label=document.createElement('span'),status=document.createElement('span'),bar=document.createElement('progress');
    label.textContent=gun[0]+' ['+keyHint(key)+']';bar.max=gun[1];bar.setAttribute('aria-label',gun[0]+' recharge');
    row.append(label,status);section.append(row,bar);run.meters[key]={bar,status,label};
    if(key==='Space'&&run.ship==='reckoning'){
     const toggle=document.createElement('button');toggle.type='button';toggle.className='fleet-switch';
     toggle.onclick=()=>{switchPrimary();canvas.focus({preventScroll:true});};section.append(toggle);run.toggle=toggle;
    }
   }
   host.append(section);
  }
 }
 function meters(run){
  if(!run.meters)return;
  for(const [key,{bar,label,status}] of Object.entries(run.meters)){
   const left=Math.max(0,(run.ready[key]||0)-state.time);
   const active=key==='G'?Math.max(run.armor||0,run.boost||0):key==='R'&&run.held?run.holdUntil:0;
   let text=key==='G'&&run.overload?(run.overload.fired?`SALVO ${run.overload.fired}/2`:'WINDUP'):active>state.time?'ON '+Math.ceil(active-state.time)+'s':left?(Math.ceil(left*10)/10).toFixed(1)+'s':'READY';
   if(run.ship==='meridian'&&key==='Space'){
    // magazine meter, same read-out as the photon torpedoes: shots left, plus time to the next reload
    arrayRefill(run,state.time);
    const [capacity,reload]=arraySpec(run);
    const reloading=run.arrayAmmo<capacity,wait=reloading?Math.max(0,run.arrayNext-state.time):0;
    bar.max=capacity;bar.value=reloading?run.arrayAmmo+1-wait/reload:run.arrayAmmo;
    text=run.arrayAmmo+'/'+capacity+(reloading?' · '+(Math.ceil(wait*10)/10).toFixed(1)+'s':'');
    if(status.textContent!==text)status.textContent=text;
    continue;
   }
   if(status.textContent!==text)status.textContent=text;
   bar.value=bar.max-left;
  }
  if(run.toggle)run.toggle.disabled=state.mode!=='playing';
  refreshPrompts();
 }

 function bestScore(difficulty,ship,theme='arcade'){
  if(ship===undefined)return Math.max(bestScore(difficulty,'',theme),...Object.keys(themeFleet(theme)).map(id=>bestScore(difficulty,id,theme)));
  try{
   const stored=Number(window.localStorage.getItem('starship-patrol.'+theme+'-best.'+difficulty+(ship?'.'+ship:'')));
   return Number.isSafeInteger(stored)&&stored>=0?stored:0;
  }catch{return 0;}
 }

 function saveBest(run){
  if(run.score<=run.best)return;
  run.best=run.score;
  try{window.localStorage.setItem('starship-patrol.'+(run.theme??'arcade')+'-best.'+state.difficulty+'.'+run.ship,String(run.best));}catch{}
 }

 // Small opening groups, then progressively larger fighter-heavy fleets.
 // A separate, visible heavy bolt for the scheduled Arcade boss only.
 // Aim updates during the tell, then locks and launches a straight projectile.
 const BOSS_BOLT_WINDUP=1.12,BOSS_BOLT_LOCK=.32,BOSS_BOLT_RELOAD=8,BOSS_BOLT_ERROR=.026;
 function bossBoltMuzzle(boss){return [boss.x,boss.y+(boss.imperialDeathStar?boss.r*.66:49)];}
 function bossBoltError(run,serial){
  // Local deterministic spread: never consume the simulation's random stream.
  let word=(Math.imul(run.wave,0x9e3779b1)^Math.imul(serial,0x85ebca6b)^(run.theme==='starfighter'?0x27d4eb2d:0x165667b1))|0;
  word^=word<<13;word^=word>>>17;word^=word<<5;
  return ((word>>>0)/0x100000000*2-1)*BOSS_BOLT_ERROR;
 }
 function tickBossBolt(playerVy){
  const run=state.arcade,boss=run.boltBoss,now=state.time;
  if(!boss||boss.hull<=0||boss.arrival>now||boss.y<0||run.nextWaveAt!==null){run.bossBolt=null;return;}
  const [x,y]=bossBoltMuzzle(boss),p=state.player;
  if(!run.bossBolt){
   if(now<(run.bossBoltReadyAt??0)||PY-y<95)return;
   run.bossBoltSerial=(run.bossBoltSerial??0)+1;
   run.bossBolt={until:now+BOSS_BOLT_WINDUP,error:bossBoltError(run,run.bossBoltSerial),angle:null,frozen:false};
   tone('enemyCharge');
  }
  const cue=run.bossBolt,speed=(boss.imperialDeathStar?165:150)*difficultyRules().projectile;
  if(!cue.frozen){
   const lead=Math.min(.42,.4*Math.hypot(p.x-x,PY-y)/speed);
   const targetX=Math.max(35,Math.min(W-35,p.x+(p.vx||0)*lead));
   const targetY=Math.max(y+45,PY+playerVy*lead);
   cue.angle=Math.atan2(targetY-y,targetX-x)+cue.error;
   cue.frozen=now+1e-8>=cue.until-BOSS_BOLT_LOCK;
  }
  if(now+1e-8<cue.until)return;
  run.bossBolt=null;
  // Don't displace existing batteries or bypass the established enemy shot cap.
  if(!enemyShotRoom()){run.bossBoltReadyAt=now+2;return;}
  run.bossBoltReadyAt=now+BOSS_BOLT_RELOAD;
  state.shots.push({x,y,vx:Math.cos(cue.angle)*speed,vy:Math.sin(cue.angle)*speed,r:5,
   damage:boss.imperialDeathStar?18:14,side:'enemy',kind:'arcadeBossBolt',imperial:!!boss.imperialDeathStar,life:7});
  tone('enemyBolt');
 }
 function paintBossBoltTell(c){
  const run=state.arcade,cue=run?.bossBolt,boss=run?.boltBoss;
  if(!cue||!boss||boss.hull<=0)return;
  const [x,y]=bossBoltMuzzle(boss),color=boss.imperialDeathStar?'#ff895e':'#7cffaa';
  c.save();c.strokeStyle=c.fillStyle=color;c.lineWidth=cue.frozen?2:1.2;
  c.globalAlpha=cue.frozen?.72:.38;c.setLineDash(cue.frozen?[]:[5,9]);
  c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(cue.angle)*1350,y+Math.sin(cue.angle)*1350);c.stroke();
  c.setLineDash([]);c.globalAlpha=.90;c.beginPath();c.arc(x,y,cue.frozen?7:5,0,Math.PI*2);c.fill();c.restore();
 }
 function paintBossBolt(c,shot){
  const angle=Math.atan2(shot.vy,shot.vx);
  c.save();c.translate(shot.x,shot.y);c.rotate(angle);
  c.fillStyle=shot.imperial?'#ff7845':'#54ff91';c.fillRect(-23,-4,28,8);
  c.fillStyle='#fff6dc';c.fillRect(-16,-1.5,20,3);
  c.restore();
 }
 function waveRoster(run){
  const theme=run.theme==='starfighter'?'starfighter':'arcade',wave=run.wave;
  const [start,growth,cap,combatBase,combatGrowth,combatCap]=FLEET_SCALE[state.difficulty][theme];
  const total=Math.min(cap,start+growth*(wave-1));
  const combat=Math.min(total,combatCap,combatBase+Math.floor(wave*combatGrowth));
  return {total,combat};
 }
 function launchWave(run){
  run.wave++;
  run.nextWaveAt=null;
  run.boltBoss=null;run.bossBolt=null;run.bossBoltReadyAt=0;run.bossBoltSerial=0;
  state.next=Math.min(run.wave,encounters.length);
  state.respawnsSuppressed=false;
  state.sectorStarted=state.time;state.reinforcements=0;
  state.repairDrops=0;
  state.attackBudget=1;
  state.crossfire=[];
  state.nextCrossfireAt=state.time+2.5;
  if(run.theme==='rift'){riftwatch.launch(run);return;}
  if(run.theme==='bell-arcade'){bellArcade.launch(run);return;}
  const borg=run.wave%BORG_WAVE_INTERVAL===0;
  const borgShieldScale=borg?1+(run.wave/BORG_WAVE_INTERVAL-1)*BORG_SHIELD_GROWTH:1;
  const formation=formations[(run.wave-1)%formations.length];
  const imperial=run.theme==='starfighter';
  const {total,combat:count}=waveRoster(run);
  const opening=Math.min(imperial?6:5,count),center=Math.floor(opening/2);
  for(let slot=0;slot<count;slot++){
   const rankStart=Math.floor(slot/opening)*opening;
   const rank=Math.min(opening,count-rankStart);
   const lane=slot-rankStart;
   let x=W*(0.13+0.74*(lane+0.5)/rank);
   if(imperial&&borg&&slot<opening){
    x=slot===center?W/2:slot<center?W*(.10+.15*(slot+.5)/center):W*(.75+.15*(slot-center-.5)/Math.max(1,opening-center-1));
   }
   let type=formation[slot%formation.length];
   if(borg)type=slot===center?'cube':slot%2===0?'sphere':type;
   spawn(type,x,state.next);
   const enemy=state.enemies.at(-1);
   enemy.arrival=state.time+Math.floor(slot/opening)*(imperial?2.0:2.2)+lane*.16;
   soften(enemy,borgShieldScale);
   if(imperial)outfitImperial(enemy,run);
   if(enemy.type==='cube'){
    run.boltBoss=enemy;
    if(run.wave===BORG_WAVE_INTERVAL)enemy.hull=enemy.hp*=FIRST_CUBE_HULL_BOOST;
   }
  }
  // Boss waves still have escorts; small ships make up most of every growing fleet.
  launchSwarm(run,total-count);
  state.notice={text:borg?`WAVE ${run.wave} / ${run.theme==='starfighter'?'IMPERIAL SIEGE':'BORG ASSAULT'}`:`WAVE ${run.wave}`,until:state.time+2.5};
 }

 function outfitImperial(enemy,run){
    enemy.name=enemy.type==='cube'?'DEATH STAR':undefined;
    if(enemy.type==='cube'){
     const tier=Math.floor(run.wave/BORG_WAVE_INTERVAL)-1;
     enemy.imperialDeathStar=true;enemy.spriteLength=Math.min(400,350+tier*8);enemy.r=Math.round(enemy.spriteLength*.46);
     enemy.hp*=3.4*(1+tier*.15);enemy.hull=enemy.hp;
     enemy.maxShield*=2.8*(1+tier*.10);enemy.shield=enemy.maxShield;
     enemy.maxSecondaryShield*=2.3*(1+tier*.10);enemy.secondaryShield=enemy.maxSecondaryShield;
     enemy.armor=Math.min(.45,.32+tier*.025);enemy.damage*=1.5;enemy.interval*=.75;
     enemy.shieldRecharge={...enemy.shieldRecharge,cap:(enemy.shieldRecharge?.cap??2.5)*2};
    }else if(starfighterMode.isDestroyer(enemy.type)){
     enemy.imperialDestroyer=true;enemy.spriteLength=Math.min(254,Math.max(210,enemy.r*4.4));
     enemy.r=Math.round(enemy.spriteLength*.36);
     enemy.name='STAR DESTROYER';enemy.hp*=1.35;enemy.hull=enemy.hp;
     enemy.maxShield=Math.max(enemy.maxShield*1.65,enemy.hp*.85);enemy.shield=enemy.maxShield;
     enemy.armor=Math.max(enemy.armor??0,Math.min(.38,.28+run.wave*.006));
     enemy.speed*=.72;
    }
   }

 function soften(enemy,borgShieldScale){
  const borg=enemy.type==='cube'||enemy.type==='sphere';
  const heavy=HEAVY_CRUISERS.has(enemy.type)||enemy.type==='cube';
  enemy.damage*=HIT_DAMAGE;
  if(borg)enemy.interval*=BORG_RELOAD;
  if(enemy.type==='cube')enemy.hull=enemy.hp*=CUBE_HULL;
  if(!heavy&&!borg)return;
  const shieldScale=(heavy?HEAVY_SHIELDS:1)*(borg?borgShieldScale:1);
  enemy.shield=enemy.maxShield*=shieldScale;
  enemy.secondaryShield=enemy.maxSecondaryShield*=shieldScale;
 }

 // Paper ships arrive in groups of four through the fight.
 function launchSwarm(run,total){
  const imperial=run.theme==='starfighter',groupSize=imperial?6:5;
  for(let i=0;i<total;i++){
   const group=Math.floor(i/groupSize),x=W*(0.14+0.72*((i%groupSize+0.5*(group%2))/groupSize));
   spawn(group%3===2?'swarm':'fighter',x,state.next);
   const enemy=state.enemies.at(-1);
   Object.assign(enemy,{paper:true,hp:PAPER_HULL,hull:PAPER_HULL,shield:0,maxShield:1,secondaryShield:0,maxSecondaryShield:0,
    damage:Math.min(enemy.damage,4),interval:7,fire:i%(imperial?3:4)===0?3+group:Infinity});
   enemy.arrival=state.time+.8+group*(imperial?1.45:1.75)+(i%groupSize)*.12;
  }
 }

 // The shared Campaign HUD/siren reads state.horde. Arcade owns deployment
 // and recurrence, while using the same warning countdown and announced roster.
 const AMBUSH_WINGS=[
  ['fighter','scout','swarm','skirmisher','raider'],
  ['fighter','lancer','swarm','viper','scout'],
  ['bomber','fighter','corvette','swarm','skirmisher'],
  ['scout','pike','fighter','skirmisher','swarm'],
  ['swarm','warden','raider','scout','fighter'],
  ['fighter','gunship','skirmisher','scout','swarm']
 ];
 const AMBUSH_FIRST={easy:50,medium:40,hard:32,q:25};
 const AMBUSH_REPEAT={easy:65,medium:55,hard:45,q:35};
 function arcadeAmbushPlan(number=1){
  // Rotate group order and lanes per event; each roster remains exactly 30.
  const groups=AMBUSH_WINGS.map((_,index)=>{
   const wing=AMBUSH_WINGS[(index+number-1)%AMBUSH_WINGS.length];
   return wing.map((type,lane)=>[type,.12+.76*(lane+.5)/wing.length]);
  });
  return {arcade:true,number,groups,nextGroup:0,wavesLeft:Infinity,done:false,at:state.time+(number===1?AMBUSH_FIRST:AMBUSH_REPEAT)[state.difficulty]};
 }
 function updateAmbush(run){
  const h=state.horde;
  if(!h?.arcade||h.done||run.nextWaveAt!==null||state.time<h.at)return;
  const group=h.groups[h.nextGroup];if(!group)return;
  const imperial=run.theme==='starfighter',limit=Math.max(34,waveRoster(run).total+12);
  if(state.enemies.length+group.length>limit){h.waitingForRoom=true;h.at=state.time+.8;return;}
  h.waitingForRoom=false;
  const first=h.nextGroup===0;
  for(const [i,[type,x]] of group.entries()){
   spawn(type,x*W,state.next);
   const e=state.enemies.at(-1);soften(e,1);
   if(imperial)outfitImperial(e,run);
   // Diverse but lighter escorts; no extra Borg cubes or Death Stars.
   e.hp*=.68;e.hull=e.hp;e.maxShield*=.65;e.shield=e.maxShield;
   e.maxSecondaryShield*=.65;e.secondaryShield=e.maxSecondaryShield;
   e.damage*=.8;e.ambusher=true;e.arcadeAmbush=h.number;
   e.arrival=state.time+i*.10;
  }
  h.nextGroup++;
  if(first)state.notice={text:imperial?'IMPERIAL AMBUSH / 30 HOSTILES INBOUND':'ENEMY AMBUSH / 30 HOSTILES INBOUND',until:state.time+3};
  if(h.nextGroup<h.groups.length){h.at=state.time+1.15;return;}
  state.horde=arcadeAmbushPlan(h.number+1);
 }
 // Distress calls are separate from the recurring 30-ship ambush timer.
 function distressCountdown(){
  const run=state.arcade,d=difficultyRules();
  if(!run||run.rift||run.bellRun||state.mode!=='playing'||state.player.hull<=0||run.nextWaveAt!==null||state.respawnsSuppressed||
    state.reinforcements>=d.reinforceLimit||!state.enemies.some(e=>e.hull>0))return null;
  return Math.max(0,d.reinforceAfter+state.reinforcements*d.reinforceEvery-(state.time-state.sectorStarted));
 }
 function updateDistress(run){
  if(distressCountdown()!==0)return;
  const d=difficultyRules(),imperial=run.theme==='starfighter';
  const size=Math.min(12,d.reinforceSize+({easy:0,medium:1,hard:2,q:3})[state.difficulty]+Math.min(4,Math.floor((run.wave-1)/5)));
  // Separate reserve capacity allows simultaneous ambush and distress arrivals.
  const limit=Math.max(34,waveRoster(run).total+12)+8;
  const count=Math.min(size,limit-state.enemies.length);
  if(count<=0)return;
  const roster=['fighter','swarm','scout','raider','skirmisher','lancer','fighter','gunship'];
  for(let i=0;i<count;i++){
   const type=roster[(i+state.reinforcements)%roster.length];
   spawn(type,W*(.12+.76*(i+.5)/count),state.next);
   const e=state.enemies.at(-1);soften(e,1);if(imperial)outfitImperial(e,run);
   e.hp*=.8;e.hull=e.hp;e.maxShield*=.8;e.shield=e.maxShield;e.maxSecondaryShield*=.8;e.secondaryShield=e.maxSecondaryShield;e.damage*=.85;
   e.distressReinforcement=true;e.arrival=state.time+i*.22;
  }
  state.reinforcements++;
  const simultaneous=state.notice?.text?.includes('AMBUSH')&&state.notice.until>state.time;
  state.notice={text:simultaneous?'AMBUSH + DISTRESS REINFORCEMENTS / HOSTILES INBOUND':`DISTRESS CALL ANSWERED / ${count} REINFORCEMENTS INBOUND`,until:state.time+4};
 }
 function menu(theme='arcade'){
  dialoguePlayer?.stop();
  enableAudio();
  clearFlightInput();
  state=fresh(ui.difficulty.value);
  overlay(theme==='starfighter'?'Star Wars Arcade':theme==='rift'?'Riftwatch / Star Trek Arcade 2.0':theme==='bell-arcade'?'The Bell Circuit / Arcade 2.0':'Arcade','Choose your ship.','Select a ship to launch. Each carries its own weapons and special systems.','');
  ui.start.hidden=true;
  dogfightMode.showShipPicker(id=>start(id,theme),{showLoadout:false,theme,describe:(id,button,role)=>describe(id,button,role,theme)});
  hud();
 }

 function start(shipId='reckoning',theme='arcade'){
  const ship=theme==='starfighter'?{...dogfightMode.SHIPS[shipId],...starfighterMode.ships[shipId]}:FLIGHT[shipId];
  dogfightMode.closePicker();
  configureBattlefield();
  dialoguePlayer?.stop();
  enableAudio();
  clearFlightInput();
  PY=BASE_PY;
  state=fresh(ui.difficulty.value);
  state.mode='playing';
  Object.assign(state.player,{x:W/2,hull:ship.hull,maxHull:ship.hull,shield:ship.shield,maxShield:ship.shield,armor:ship.armor,recharge:ship.recharge});
  state.unlocks=[];
  state.arcade={ship:shipId,theme,speedScale:ship.speed/dogfightMode.SHIPS.reckoning.speed,wave:0,cleared:0,score:0,countedKills:0,nextWaveAt:null,best:bestScore(state.difficulty,shipId,theme),ready:{},queue:[],rounds:[],fx:[]};
  setupPanel(state.arcade);
  launchWave(state.arcade);
  state.horde=state.arcade.rift||state.arcade.bellRun?null:arcadeAmbushPlan();
  ui.overlay.hidden=true;
  ui.choices.hidden=true;
  canvas.focus({preventScroll:true});
  previousFrame=null;
  hud();
  requestGameFrame();
 }

 function update(dt=0){
  const run=state.arcade;
  if(run.bellRun)bellArcade.tick(run,dt);
  else if(run.rift)riftwatch.tick(run);
  else run.score+=(state.kills-run.countedKills)*(100+20*(run.wave-1));
  run.countedKills=state.kills;
  awardRank(run);
  if(state.player.hull<=0)return;
  updateAmbush(run);
  updateDistress(run);
  if(state.enemies.length||state.horde?.nextGroup>0)return;
  if(run.nextWaveAt===null){
   run.cleared++;
   run.score+=500;
   if(run.bellRun)bellArcade.clear(run);
   awardRank(run);
   saveBest(run);
   run.nextWaveAt=state.time+breakTime;
   run.reckoningArray=null;
   if(state.horde?.arcade)state.horde.at=Math.max(state.horde.at,run.nextWaveAt+AMBUSH_WARNING_TIME);
   state.shots=state.shots.filter(shot=>shot.side!=='enemy');
   state.beams=[];
   const player=state.player;
   player.hull=Math.min(player.maxHull,player.hull+((run.rift||run.bellRun)&&run.wave%3?12:25));
   player.shield=Math.min(player.maxShield,player.shield+((run.rift||run.bellRun)&&run.wave%3?30:60));
   state.notice={text:'WAVE CLEARED / HULL AND SHIELDS PATCHED',until:run.nextWaveAt};
   return;
  }
  if(state.time>=run.nextWaveAt)launchWave(run);
 }

 function defeat(){
  const run=state.arcade;
  saveBest(run);
  overlay(run.theme==='starfighter'?'Star Wars Arcade results':run.rift?'Riftwatch debrief':run.bellRun?'Bell Circuit debrief':'Arcade results','Run complete',`Waves cleared ${run.cleared} · Score ${run.score.toLocaleString()} · ${bestLabel(run.best,run.theme)}`+(run.rift?' · '+run.rift.rescued+' rescued · Best chain '+run.rift.peak:run.bellRun?' · '+run.bellRun.recovered+' signals recovered · Best chain '+run.bellRun.peak:'')+(run.theme!=='starfighter'?' · Rank achieved: '+rankAt(run.score).name:''),'Play again');
  hud();
 }

 function updateHud(){
  const run=state.arcade;
  missionUI.missionGoal.textContent=`${run.theme==='starfighter'?'Star Wars Arcade':'Arcade'} · Wave ${run.wave}`;
  missionUI.missionTarget.textContent=`Score ${run.score.toLocaleString()}`+(run.theme!=='starfighter'?' · '+rankAt(run.score).name:'');
  missionUI.missionProgress.textContent=`Best ${Math.max(run.best,run.score).toLocaleString()} · ${run.cleared} waves cleared`;
  if(run.theme==='arcade'){
   const next=nextRank(run.score);
   missionUI.missionProgress.textContent+=next?' · Next: '+next.name+' at '+next.score.toLocaleString()+' ('+(next.score-run.score).toLocaleString()+' pts to go)':' · Highest rank achieved';
  }
  missionUI.commsSpeaker.textContent='FLIGHT CONTROL';
  missionUI.commsMessage.textContent=run.theme==='starfighter'?'Clear the wave to repair hull and deflectors. The Death Star arrives every fifth wave. Watch for 30-ship Imperial ambushes.':'Clear the wave to patch hull and shields. Every fifth wave brings a Borg cube. Watch for 30-ship ambushes.';
  ui.threat.textContent=run.nextWaveAt===null
   ?`${difficultyRules().name} · ${state.enemies.length} hostiles remaining`
   :`Next wave in ${Math.max(0,Math.ceil(run.nextWaveAt-state.time))}s`;
  const countdown=distressCountdown();
  if(countdown!==null)ui.threat.textContent+=` / Distress call in ${Math.ceil(countdown)}s`;
  const h=state.horde;
  if(h?.arcade&&run.nextWaveAt===null)ui.threat.textContent+=h.nextGroup>0?` / AMBUSH: ${ambushShipsRemaining(h)} inbound`:h.waitingForRoom?' / Ambush queued':` / Ambush in ${Math.ceil(Math.max(0,h.at-state.time))}s`;
  if(run.rift)riftwatch.hud(run);
  if(run.bellRun)bellArcade.hud(run);
  meters(run);
  if(!run.meters)refreshPrompts();
 }

 function resolveHeavyBeam(){updateHeavyBeam(state.arcade);}
 return {fleet,shipScale,sideClearance,engineOffsets:ship=>hulls[ship]?.engines,shoot,tickWeapons,resolveHeavyBeam,tickBossBolt,paintBossBoltTell,paintBossBolt,paint,menu,start,update,defeat,updateHud,refreshPrompts,setKeyHints,formations,bestScore,bestLabel,ranks,rankAt,nextRank,arcadeAmbushPlan,distressCountdown};
})();
