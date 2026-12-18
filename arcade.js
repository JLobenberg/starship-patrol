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
 // Arcade tuning, as shares of the Campaign values. Every ship hits softer, and
 // heavy ships carry much less shield so no single wave is a wall.
 const HIT_DAMAGE=0.7,HEAVY_SHIELDS=0.3,CUBE_HULL=0.6,BORG_RELOAD=1.8;
 const BORG_WAVE_INTERVAL=5,BORG_SHIELD_GROWTH=0.2,FIRST_CUBE_HULL_BOOST=1.2;
 // Paper ships fill out each wave: one bolt destroys them and few shoot back.
 const PAPER_HULL=8,SHIP_LIMIT=22;

 function bestScore(difficulty){
  try{
   const stored=Number(window.localStorage.getItem('starship-patrol.arcade-best.'+difficulty));
   return Number.isSafeInteger(stored)&&stored>=0?stored:0;
  }catch{return 0;}
 }

 function saveBest(run){
  if(run.score<=run.best)return;
  run.best=run.score;
  try{window.localStorage.setItem('starship-patrol.arcade-best.'+state.difficulty,String(run.best));}catch{}
 }

 function launchWave(run){
  run.wave++;
  run.nextWaveAt=null;
  state.next=Math.min(run.wave,encounters.length);
  state.respawnsSuppressed=false;
  state.repairDrops=0;
  state.attackBudget=1;
  state.crossfire=[];
  state.nextCrossfireAt=state.time+2.5;
  const borg=run.wave%BORG_WAVE_INTERVAL===0;
  const borgShieldScale=borg?1+(run.wave/BORG_WAVE_INTERVAL-1)*BORG_SHIELD_GROWTH:1;
  const formation=formations[(run.wave-1)%formations.length];
  const count=Math.min(11,5+Math.floor((run.wave-1)/2));
  const opening=Math.min(5,count),center=Math.floor(opening/2);
  for(let slot=0;slot<count;slot++){
   const rank=slot<opening?opening:count-opening;
   const lane=slot<opening?slot:slot-opening;
   const x=W*(0.13+0.74*(lane+0.5)/rank);
   let type=formation[slot%formation.length];
   if(borg)type=slot===center?'cube':slot%2===0?'sphere':type;
   spawn(type,x,state.next);
   const enemy=state.enemies.at(-1);
   enemy.arrival=state.time+(slot<opening?slot*0.14:2.4+(slot-opening)*0.75);
   soften(enemy,borgShieldScale);
   if(enemy.type==='cube'&&run.wave===BORG_WAVE_INTERVAL)enemy.hull=enemy.hp*=FIRST_CUBE_HULL_BOOST;
  }
  // Borg assaults bring a thinner swarm.
  launchSwarm(run,Math.min(SHIP_LIMIT-count,borg?6:8+run.wave));
  state.notice={text:borg?`WAVE ${run.wave} / BORG ASSAULT`:`WAVE ${run.wave}`,until:state.time+2.5};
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
  for(let i=0;i<total;i++){
   const group=Math.floor(i/4),x=W*(0.14+0.72*((i%4+0.5*(group%2))/4));
   spawn(group%3===2?'swarm':'fighter',x,state.next);
   const enemy=state.enemies.at(-1);
   Object.assign(enemy,{paper:true,hp:PAPER_HULL,hull:PAPER_HULL,shield:0,maxShield:1,secondaryShield:0,maxSecondaryShield:0,
    damage:Math.min(enemy.damage,4),interval:7,fire:i%4===0?3+group:Infinity});
   enemy.arrival=state.time+0.8+group*2.2+(i%4)*0.12;
  }
 }

 function menu(){
  dialoguePlayer?.stop();
  enableAudio();
  keys.clear();
  state=fresh(ui.difficulty.value);
  overlay('Arcade','Choose your ship.','Each ship keeps its own defenses and speed. All five carry the full Arcade arsenal.','');
  ui.start.hidden=true;
  dogfightMode.showShipPicker(start,{showLoadout:false});
  hud();
 }

 function start(shipId='reckoning'){
  const ship=dogfightMode.SHIPS[shipId];
  dogfightMode.closePicker();
  dialoguePlayer?.stop();
  enableAudio();
  keys.clear();
  PY=BASE_PY;
  state=fresh(ui.difficulty.value);
  state.mode='playing';
  Object.assign(state.player,{x:W/2,hull:ship.hull,maxHull:ship.hull,shield:ship.shield,maxShield:ship.shield,armor:ship.armor,recharge:ship.recharge});
  state.unlocks=WEAPON_SCHEDULE.map(([id])=>id);
  state.arcade={ship:shipId,speedScale:ship.speed/dogfightMode.SHIPS.reckoning.speed,wave:0,cleared:0,score:0,countedKills:0,nextWaveAt:null,best:bestScore(state.difficulty)};
  state.player.torpedoAmmo=torpedoCapacity();
  launchWave(state.arcade);
  ui.overlay.hidden=true;
  ui.choices.hidden=true;
  canvas.focus({preventScroll:true});
  previousFrame=null;
  hud();
  requestGameFrame();
 }

 function update(){
  const run=state.arcade;
  run.score+=(state.kills-run.countedKills)*(100+20*(run.wave-1));
  run.countedKills=state.kills;
  if(state.player.hull<=0||state.enemies.length)return;
  if(run.nextWaveAt===null){
   run.cleared++;
   run.score+=500;
   saveBest(run);
   run.nextWaveAt=state.time+breakTime;
   state.shots=state.shots.filter(shot=>shot.side!=='enemy');
   state.beams=[];
   const player=state.player;
   player.hull=Math.min(player.maxHull,player.hull+25);
   player.shield=Math.min(player.maxShield,player.shield+60);
   state.notice={text:'WAVE CLEARED / HULL AND SHIELDS PATCHED',until:run.nextWaveAt};
   return;
  }
  if(state.time>=run.nextWaveAt)launchWave(run);
 }

 function defeat(){
  const run=state.arcade;
  saveBest(run);
  overlay('Arcade results','Run complete',`Waves cleared ${run.cleared} · Score ${run.score.toLocaleString()} · Best ${run.best.toLocaleString()}`,'Play again');
  hud();
 }

 function updateHud(){
  const run=state.arcade;
  missionUI.missionGoal.textContent=`Arcade · Wave ${run.wave}`;
  missionUI.missionTarget.textContent=`Score ${run.score.toLocaleString()}`;
  missionUI.missionProgress.textContent=`Best ${Math.max(run.best,run.score).toLocaleString()} · ${run.cleared} waves cleared`;
  missionUI.commsSpeaker.textContent='FLIGHT CONTROL';
  missionUI.commsMessage.textContent='Clear the wave to patch hull and shields. Every fifth wave brings a Borg cube.';
  ui.threat.textContent=run.nextWaveAt===null
   ?`${difficultyRules().name} · ${state.enemies.length} hostiles remaining`
   :`Next wave in ${Math.max(0,Math.ceil(run.nextWaveAt-state.time))}s`;
  ui.build.textContent='Full arsenal online';
 }

 return {menu,start,update,defeat,updateHud,formations,bestScore};
})();
