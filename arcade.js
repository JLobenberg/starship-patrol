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
  const borg=run.wave%5===0;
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
  }
  state.notice={text:borg?`WAVE ${run.wave} / BORG ASSAULT`:`WAVE ${run.wave}`,until:state.time+2.5};
 }

 function start(){
  dialoguePlayer?.stop();
  stopMusic();
  enableAudio();
  keys.clear();
  PY=BASE_PY;
  state=fresh(ui.difficulty.value);
  state.mode='playing';
  state.player.x=W/2;
  state.unlocks=WEAPON_SCHEDULE.map(([id])=>id);
  state.arcade={wave:0,cleared:0,score:0,countedKills:0,nextWaveAt:null,best:bestScore(state.difficulty)};
  state.player.torpedoAmmo=torpedoCapacity();
  launchWave(state.arcade);
  ui.overlay.hidden=true;
  ui.choices.hidden=true;
  canvas.focus({preventScroll:true});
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
   player.hull=Math.min(player.maxHull,player.hull+8);
   player.shield=Math.min(player.maxShield,player.shield+18);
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

 return {start,update,defeat,updateHud,formations};
})();
