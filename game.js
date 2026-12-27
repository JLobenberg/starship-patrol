'use strict';
const canvas=document.getElementById('game'),ctx=canvas.getContext('2d');
const ui=Object.fromEntries(['overlay','label','title','message','start','storySkip','continue','save','load','saveStatus','shield','hull','shieldText','hullText','status','primaryLabel','switchPrimary','switchTarget','primaryMode','disruptorCharge','disruptorChargeText','torpedo','torpedoText','targetCharge','targetChargeText','barrageCharge','barrageChargeText','ultimateCharge','ultimateChargeText','spreadCharge','spreadChargeText','quantumCharge','quantumChargeText','lanceCharge','lanceChargeText','distance','distanceText','kills','pause','fullscreen','gameShell','viewStatus','sound','music','choices','choice0','choice1','choice2','build','sector','sectorProgress','sectorDistance','difficulty','threat','frameRate','frameRateText','graphicsQuality','engine','musicVolume','musicLevel'].map(id=>[id,document.getElementById(id)]));
const missionUI=Object.fromEntries(['missionGoal','missionTarget','missionProgress','commsSpeaker','commsMessage'].map(id=>[id,document.getElementById(id)]));
const weaponReadouts=document.querySelectorAll?.('[data-weapon]')??[];
const BASE_W=1000;let W=BASE_W;
const H=950,BASE_PY=595,SECTOR_LENGTH=8000,ROUTE=500+24*SECTOR_LENGTH+600,REFIT_INTERVAL=4,keys=new Set();
let PY=BASE_PY;
const controllerKeys=new Set(),touchKeys=new Set();
function clearFlightInput(){keys.clear();controllerKeys.clear();touchKeys.clear();}
function flightHeld(code){return keys.has(code)||touchKeys.has(code)||controllerKeys.has(code);}
const GRAPHICS_QUALITY_KEY='starship-patrol.graphics-quality',GRAPHICS_SCALE={low:1,medium:1,high:1.5,cartoony:1};
let graphicsQuality='medium';
try{const saved=window.localStorage.getItem(GRAPHICS_QUALITY_KEY);if(Object.hasOwn(GRAPHICS_SCALE,saved))graphicsQuality=saved;}catch{}
function resizeRenderBuffer(){
 const scale=GRAPHICS_SCALE[graphicsQuality];
 canvas.logicalWidth=W;canvas.logicalHeight=H;
 canvas.width=Math.round(W*scale);canvas.height=Math.round(H*scale);
}
resizeRenderBuffer();
const SHIELD_DELAY=7,SHIELD_RATE=2,LOW_SHIELD=25,TARGET_RECHARGE=8;
const BLOCKADE_ARENA_Y=35;
const ULTIMATE_CHARGE_TIME=120,ULTIMATE_WINDUP=0.35,ULTIMATE_SALVO_GAP=1,ULTIMATE_SALVOS=2;
const OVERLOAD_CUBE_SHIELD_SHARE=0.85;
const OVERLOAD_BEAM_ANGLES=[-0.42,-0.21,0,0.21,0.42],OVERLOAD_BEAM_INTERVAL=0.11;
const TORPEDO_CAPACITY=3,TORPEDO_FIRE_DELAY=0.2;
// Campaign magazines. Arcade uses independent launcher cooldowns.
const torpedoCapacity=()=>TORPEDO_CAPACITY;
const QUANTUM_GAP=0.35;
const DISRUPTOR_BURST_SIZE=5,DISRUPTOR_SHOT_SPACING=0.075,DISRUPTOR_RECOVERY=0.42;
const DISRUPTOR_CYCLE=(DISRUPTOR_BURST_SIZE-1)*DISRUPTOR_SHOT_SPACING+DISRUPTOR_RECOVERY;
const DISRUPTOR_DAMAGE_SCALE=1.8,DISRUPTOR_FLASH_TIME=0.054;
const difficulties={
 easy:{name:'Easy',hullGrowth:0.07,shieldGrowth:0.08,damageGrowth:0.04,cadenceGrowth:0.015,reinforceAfter:35,reinforceEvery:30,reinforceLimit:2},
 medium:{name:'Medium',hullGrowth:0.1,shieldGrowth:0.12,damageGrowth:0.065,cadenceGrowth:0.025,reinforceAfter:25,reinforceEvery:20,reinforceLimit:3},
 hard:{name:'Hard',hullGrowth:0.12,shieldGrowth:0.14,damageGrowth:0.085,cadenceGrowth:0.035,reinforceAfter:18,reinforceEvery:15,reinforceLimit:4},
 q:{name:'Q Thinks This Is Funny',hullGrowth:0.15,shieldGrowth:0.18,damageGrowth:0.1,cadenceGrowth:0.045,reinforceAfter:12,reinforceEvery:10,reinforceLimit:5}
};
const difficultyRuleCache={easy:[],medium:[],hard:[],q:[]};
function difficultyRules(){
 const base=difficulties[state.difficulty],sector=Math.max(1,state.next);
 const early=sector<6,mid=sector<12,act=early?0:mid?1:2;
 const cached=difficultyRuleCache[state.difficulty];
 if(cached[act])return cached[act];
 const knobs={easy:{hull:0.76,shield:0.7,damage:0.8,interval:1.15,projectile:0.9,projectileCap:26,maxHit:18,hitGrace:0.25},medium:{hull:1,shield:1,damage:0.95,interval:1.05,projectile:1,projectileCap:40,maxHit:24,hitGrace:0.2},hard:{hull:1.15,shield:1.15,damage:1.08,interval:0.95,projectile:1.08,projectileCap:54,maxHit:32,hitGrace:0.18},q:{hull:1.3,shield:1.3,damage:1.18,interval:0.85,projectile:1.15,projectileCap:64,maxHit:40,hitGrace:0.16}}[state.difficulty];
 return cached[act]={...base,...knobs,attackRate:{easy:1.4,medium:2.2,hard:early?2.65:3,q:early?3.15:3.5}[state.difficulty],beamCharge:{easy:1.6,medium:1.3,hard:1.1,q:0.9}[state.difficulty],reinforceAfter:early?{easy:35,medium:32,hard:32,q:28}[state.difficulty]:mid?{easy:35,medium:28,hard:26,q:22}[state.difficulty]:base.reinforceAfter,reinforceEvery:early?{easy:30,medium:25,hard:24,q:20}[state.difficulty]:mid?{easy:30,medium:22,hard:20,q:16}[state.difficulty]:base.reinforceEvery,reinforceSize:early?3:mid?4:5};
}
function enemyShotRoom(count=1){
 let remaining=Math.floor(difficultyRules().projectileCap*(state.arcade?.theme==='starfighter'?1.3:1))-count;
 for(const shot of state.shots)if(shot.side==='enemy'&&shot.life>0&&--remaining<0)return false;
 return remaining>=0;
}
function aggressiveMode(){return state.difficulty==='hard'||state.difficulty==='q';}
const ENEMY_FLEET_GROWTH=0.1,ENEMY_POPULATION_CAP=22,ENEMY_DURABILITY_MULTIPLIER=1.25,ENEMY_SHIELD_MULTIPLIER=1.25;
const AMBUSH_WARNING_TIME=5;
const SHIELD_DROP_CHANCE={easy:0.9,medium:0.75,hard:0.6,q:0.45};
const ARCADE_SHIELD_DROP_CHANCE={easy:.40,medium:.25,hard:.18,q:.12};
const ARCADE_SHIELD_PICKUP_CAP={easy:4,medium:3,hard:2,q:2};
const REPAIR_STATION_SECTORS=new Set([2,6,10,14,18,22]);
const DOCK_RANGE=175,DOCK_BAY_OFFSET=96,DOCK_APPROACH_TIME=0.72,DOCK_EXIT_TIME=0.48;
const FULL_STATION_REPAIR_TIME=10;
const BLOCKADE_DAMAGE_SCALE=0.75;
const BLOCKADE_HULL_MULTIPLIER=1.05,BLOCKADE_ARMOR_RATE=0.08,BLOCKADE_ARMOR_PER_HIT=2;
function weaponUnlocked(id){return (state.unlocks||[]).includes(id);}
// Q: a fan of heavy pulses, each passing through every ship in its path.
const SPREAD_ANGLES=[-0.42,-0.28,-0.14,0,0.14,0.28,0.42],SPREAD_RADIUS=11,SPREAD_DAMAGE=7;
// The ship starts with disruptors alone; each other system comes online as the campaign gets busier.
// [id, sector, name, key, patrol within that sector]
const WEAPON_SCHEDULE=[['torpedo',1,'Photon torpedoes','E',4],['target',2,'Phaser Array','R',2],['barrage',6,'Phaser fan','V',1],['spread',8,'Piercing spread','Q',1],['overload',10,'Weapons Overload','G',1],['quantum',12,'Quantum torpedoes','F',1],['lance',15,'Heavy phaser lance','X',1]];
const WEAPON_INTRO_DELAY=1.4;
// Opening: the ship limps out of the nebula with shields and weapons dark, then rebuilds in stages.
// Between stages 2 and 3 (second patrol cleared) the crew also splices wreck plating onto the hull.
// 0 dark -> 1 retrofit announced -> 2 single disruptor bolt -> 3 shields at 25% (a hard cap) -> 3s into patrol 3 the
// disruptor becomes a two-bolt burst -> then, during the first harder fight
// (patrol 4): 4 full burst at +10s, 5 full shields at +25s. 6 torpedoes come 8s into the next patrol (5).
const REBUILD_RETROFIT_AFTER=7,REBUILD_BOLT_AFTER=15,REBUILD_SHIELD_AT=0.25,REBUILD_SHIELD_CHARGE=0.25,REBUILD_BURST_AT=10,REBUILD_SHIELDS_AT=25,REBUILD_TORPEDO_AFTER=8,DISRUPTOR_SINGLE_CYCLE=0.45,REBUILD_TWIN_AFTER=3,REBUILD_HULL_PATCH=40,OPENING_SCOUT_DAMAGE=0.25;
function rebuildStage(){return state.rebuild?state.rebuild.stage:6;}
function disruptorOnline(){return rebuildStage()>=2;}
function shieldsOnline(){return rebuildStage()>=3;}
function shieldLimit(){
 const stage=rebuildStage(),capacity=state.player.maxShield;
 return stage<3?0:stage<5?capacity*REBUILD_SHIELD_CHARGE:capacity;
}
function shieldStatusText(){
 if(state.player.shield<=0)return 'Shields down';
 return rebuildStage()<5?'PARTIALLY OPERABLE':null;
}
function disruptorBurstSize(){return rebuildStage()>=4?DISRUPTOR_BURST_SIZE:state.rebuild?.twin?2:1;}
function disruptorCycle(size){return size>=DISRUPTOR_BURST_SIZE?DISRUPTOR_CYCLE:(size-1)*DISRUPTOR_SHOT_SPACING+DISRUPTOR_SINGLE_CYCLE;}
// Each repair interrupts play with a card the first time; retries fall back to a comms line.
function rebuildNotice(id){
 if(!showStory(id))transmit(id,'ENGINEERING',storyCards[id][2]);
}
function startRebuild(){state.rebuild={stage:0,t0:null};state.player.shield=0;}
function leavingVeil(){return state.rebuild?.emerge&&state.time<3&&!state.journey;}
function rebuildCue(label,detail){state.rebuildCue={label,detail,until:state.time+4};}
function retrofitVisible(){
 const rb=state.rebuild;
 return rb&&rb.t0!=null&&state.journey?.nextWave===1&&state.journey.inCombat&&
  (rb.stage<2||state.time-rb.t0<REBUILD_BOLT_AFTER+5);
}
function updateRebuild(){
 const rb=state.rebuild;if(!rb)return;
 const p=state.player;
 // Partial shields are a hard ceiling until full restoration.
 p.shield=Math.min(p.shield,shieldLimit());
 if(rb.t0===null){
  if(state.journey?.nextWave>=1&&state.enemies.some(e=>e.hull>0)){
   rb.t0=state.time;
   transmit('rebuild-evade','ENGINEERING','Shields and weapons are down. Engineering is sorting through the salvage.');
  }
  return;
 }
 const since=state.time-rb.t0,progress=(state.distance-encounters[0].at)/SECTOR_LENGTH;
 if(!rb.patched&&rb.stage>=2&&state.journey&&state.journey.nextWave>=2&&!state.journey.inCombat&&!state.enemies.some(e=>e.hull>0)){
  rb.patched=true;p.hull=Math.min(p.maxHull,p.hull+REBUILD_HULL_PATCH);
  rebuildCue("HULL BREACHES SEALED","SALVAGE PLATING INSTALLED");
  rebuildNotice('rebuild-hull');
  tone('pickup');
  if(state.mode!=='playing')return;
 }
 if(rb.stage===0&&since>=REBUILD_RETROFIT_AFTER){
  rb.stage=1;
  transmit('rebuild-retrofit','ENGINEERING','We’re wiring a salvaged disruptor into the primary controls.');
 }
 if(rb.stage===1&&since>=REBUILD_BOLT_AFTER){
  rb.stage=2;
  transmit('rebuild-bolt','ENGINEERING','Captain, you’ve got one working disruptor. Make it count.');
  tone('primaryOnline');
 }
 if(rb.stage===2&&progress>=REBUILD_SHIELD_AT){
  rb.stage=3;p.shield=p.maxShield*REBUILD_SHIELD_CHARGE;
  rebuildCue("SHIELD EMITTERS ONLINE","25% CAPACITY / EMERGENCY POWER");
  rebuildNotice('rebuild-shields');
  tone('pickup');
 }
 if(rb.fight3===undefined&&state.journey?.nextWave>=3){
  rb.fight3=state.time;
  if(rb.stage===3){
   // Stagger the canisters across the approach so they reach the ship at different times.
   for(const [lane,lead]of[[0.25,96],[0.5,168],[0.75,240]]){
    dropShieldPickup({x:W*lane,y:PY-lead,amount:25});
   }
  }
 }
 if(!rb.twin&&rb.stage>=2&&rb.fight3!==undefined&&state.time-rb.fight3>=REBUILD_TWIN_AFTER){
  rb.twin=true;
  rebuildCue("DUAL DISRUPTOR BURST","SECOND BOLT CALIBRATED");
  transmit('rebuild-twin','ENGINEERING','Captain, engineering. Things are heating up out there. The enemy has taken notice of us and is sending more ships. We have coaxed a second bolt out of the disruptor, and we are working to get more systems back online to give us a better chance. Hold on.');
  tone('pickup');
 }
 if(rb.fight4===undefined&&state.journey?.nextWave>=4)rb.fight4=state.time;
 if(rb.stage===3&&rb.fight4!==undefined&&state.time-rb.fight4>=REBUILD_BURST_AT){
  rb.stage=4;p.forwardPhaser=true;
  rebuildCue("FORWARD PHASER ONLINE","HOLD SPACE / T TO SWITCH PRIMARY");
  rebuildNotice('rebuild-calibrated');
  tone('pickup');
 }
 if(rb.stage===4&&state.time-rb.fight4>=REBUILD_SHIELDS_AT){
  rb.stage=5;p.shield=p.maxShield;
  rebuildCue("SHIELDS RESTORED","FULL GENERATOR CAPACITY");
  rebuildNotice('rebuild-shields-full');
  tone('pickup');
  if(state.mode!=='playing')return;
 }
 if(rb.fight5===undefined&&state.journey?.nextWave>=5)rb.fight5=state.time;
 if(rb.stage===5&&rb.fight5!==undefined&&state.time-rb.fight5>=REBUILD_TORPEDO_AFTER){
  state.rebuild=null;
  rebuildCue("PHOTON TORPEDOES ONLINE","PRESS E TO LAUNCH");
  if(!weaponUnlocked('torpedo'))(state.unlocks??=[]).push('torpedo');
  state.weaponHint={id:'torpedo',name:'Photon torpedoes',key:'E'};
  rebuildNotice('rebuild-torpedoes');
  tone('pickup');
 }
}
function grantWeapons(){
 for(const[id,sector,name,key,patrol]of WEAPON_SCHEDULE){
  if(id==='torpedo'&&state.rebuild)continue;
  const reached=state.next>sector||(state.next===sector&&(!state.journey||state.journey.nextWave>=patrol));
  if(!reached||weaponUnlocked(id))continue;
  (state.unlocks??=[]).push(id);
  // Only a weapon that arrives now gets an introduction; loading further ahead just lists it.
  (state.weaponNews??=[]).push({id,name,key,at:state.time,fresh:state.next===sector});
  if(id==='overload'&&state.next===sector)state.player.ultimateCharge=ULTIMATE_CHARGE_TIME;
 }
}
function weaponUsed(id){
 const p=state.player;
 if(id==='torpedo')return p.torpedoAmmo<torpedoCapacity();
 if(id==='overload')return Boolean(state.ultimate);
 return(p[`${id}Cooldown`]??0)>0||(id==='barrage'&&Boolean(state.barrage));
}
// Each new weapon pauses for a briefing once the fight is on screen, then prompts until it has been fired.
function announceWeapons(){
 if(state.weaponHint&&weaponUsed(state.weaponHint.id))state.weaponHint=null;
 const news=state.weaponNews;
 if(!news?.length)return;
 const next=news.find(item=>item.fresh);
 if(next){
  if(state.time-next.at<WEAPON_INTRO_DELAY)return;
  news.splice(news.indexOf(next),1);
  state.weaponHint={id:next.id,name:next.name,key:next.key};
  if(!showStory(`weapon-${next.id}`))transmit(`weapons-${next.id}`,'ENGINEERING',`${next.name} online. Press ${next.key}.`);
  return;
 }
 if(state.comms&&state.time<state.comms.until)return;
 const text=news.map(item=>`${item.name} (press ${item.key})`).join(', ');
 transmit(`weapons-${news.map(item=>item.id).join('-')}`,'ENGINEERING',`Weapons online: ${text}.`);
 state.weaponNews=[];
}
let state,audio,soundOn=true,soundstage,recordedMusic,engineOn=true,dialoguePlayer;
let musicOn=true,musicVolume=0.25;
const musicVoices=new Set();
const POPUP_MUSIC_LEVEL=0.45,MUSIC_BEAT_SECONDS=0.625;
let musicBeat=0,nextMusicBeat=0;
function stopMusic(){
 recordedMusic?.pause();
 soundstage?.stopScore();
 for(const voice of musicVoices){try{voice.stop(audio.currentTime+0.05);}catch{}}
 musicVoices.clear();
 nextMusicBeat=0;
}
function tickMusic(){
 const playing=state?.mode==='playing';
 soundstage?.setAmbience(engineOn&&soundOn&&playing,flightHeld('KeyW')||flightHeld('ArrowUp'));
 if(!musicOn||!soundOn||!audio)return;
 const ducked=state?.mode==='story'||state?.mode==='upgrade'||ui.quitDialog?.open||dialoguePlayer?.speaking;
 const critical=playing&&!ducked&&lowShields();
 const openingLevel=playing&&state.rebuild&&state.rebuild.stage<2?(state.journey?0.75:0.42):1;
 const volume=musicVolume*(ducked?POPUP_MUSIC_LEVEL:1)*openingLevel;
 if(recordedMusic&&!recordedMusic.failed){recordedMusic.update(true,critical,volume,state?.mode==='briefing');return;}
 if(!soundstage||audio.state!=='running')return;
 soundstage.setMusicVolume(volume);
 const now=audio.currentTime;
 if(now<nextMusicBeat)return;
 const combat=playing&&(state.dogfight?state.dogfight.foes.length>0:state.enemies.some(e=>e.arrival<=state.time));
 soundstage.scoreBeat(musicBeat++,combat,critical,musicVoices);
 nextMusicBeat=Math.max(nextMusicBeat,now-0.2)+MUSIC_BEAT_SECONDS;
}
if(typeof setInterval==='function')setInterval(tickMusic,100);
const stars=Array.from({length:150},(_,i)=>({x:i*193.73%W,y:i*117.31%H,r:i%7?0.8:1.6,d:0.2+i%5*0.15}));
// The final patrol in each sector starts from one of these formations.
const finalFormations=[
 [['scout',300],['scout',540]],
 [['scout',220],['raider',550]],
 [['scout',180],['scout',410],['scout',620]],
 [['raider',260],['raider',550]],
 [['cruiser',400]],
 [['scout',200],['raider',490],['scout',650]],
 [['raider',240],['raider',560]],
 [['cruiser',340],['scout',630]],
 [['scout',170],['raider',390],['scout',620]],
 [['cruiser',400],['raider',620]],
 [['raider',230],['raider',560],['scout',400]],
 [['cruiser',310],['cruiser',590]],
 [['scout',190],['raider',520]],
 [['raider',260],['scout',600]],
 [['cruiser',390],['scout',170]],
 [['raider',240],['raider',570]],
 [['scout',180],['scout',420],['raider',630]],
 [['cruiser',330],['scout',630]],
 [['raider',210],['raider',540]],
 [['cruiser',380],['raider',640]],
 [['scout',180],['raider',420],['scout',650]],
 [['cruiser',270],['raider',580]],
 [['raider',180],['cruiser',470]],
 [['cruiser',260],['cruiser',590]]
];
const fighterLine=[0.311,0.365,0.419,0.473,0.527,0.581,0.635,0.689].map(x=>['fighter',x]);
const veilPatrols={
 squadron:{opening:fighterLine.length,ships:fighterLine},
 strikeWing:{opening:fighterLine.length+1,ships:[['gunship',0.19],...fighterLine,['corvette',0.81]]},
 beamEscort:{opening:3,ships:[['lancer',0.61],['scout',0.3],['skirmisher',0.83],['fighter',0.45],['fighter',0.51]]},
 cruiserEscort:{opening:3,ships:[['cruiser',0.55],['fighter',0.37],['fighter',0.43],['skirmisher',0.16],['swarm',0.79]]},
 bomberScreen:{opening:3,ships:[['bomber',0.46],['gunship',0.72],['scout',0.21],['fighter',0.57],['fighter',0.63]]},
 escort:{opening:4,ships:[['gunship',0.45],['fighter',0.36],['fighter',0.54],['scout',0.75],['raider',0.19]]},
 plasma:{opening:3,ships:[['corvette',0.63],['raider',0.27],['skirmisher',0.12],['gunship',0.82]]},
 screen:{opening:4,ships:[['scout',0.22],['raider',0.5],['scout',0.78],['swarm',0.36]]},
 flank:{opening:3,ships:[['scout',0.3],['raider',0.5],['scout',0.68],['skirmisher',0.12],['swarm',0.87]]},
 column:{opening:4,ships:[['raider',0.46],['swarm',0.55],['scout',0.63],['skirmisher',0.87]]},
 pincer:{opening:3,ships:[['raider',0.26],['scout',0.43],['skirmisher',0.12],['swarm',0.78],['swarm',0.89]]}
};
const veilPatrolOrder=[
 ['screen','screen','screen','escort','squadron'],
 ['plasma','screen','beamEscort','flank','squadron','strikeWing'],
 ['escort','column','plasma','cruiserEscort','pincer','strikeWing'],
 ['screen','squadron','column','plasma','bomberScreen','strikeWing']
];
// Later regions reuse the flight patterns with their own mixes of enemy roles.
const routePatterns=[
 {opening:4,lanes:[0.18,0.39,0.62,0.82,0.49]},
 {opening:3,lanes:[0.28,0.51,0.72,0.12,0.87,0.58]},
 {opening:4,lanes:[0.34,0.43,0.54,0.65,0.83]},
 {opening:3,lanes:[0.16,0.82,0.51,0.29,0.70,0.91]}
];
const regionLineups=[
 ['scout','gunship','swarm','skirmisher','lancer','corvette'],
 ['raider','bomber','gunship','skirmisher','lancer','corvette'],
 ['cruiser','gunship','swarm','corvette','bomber','lancer'],
 ['bomber','cruiser','skirmisher','gunship','lancer','swarm'],
 ['cruiser','skirmisher','lancer','swarm','bomber','corvette']
];
const ELITE_SHIPS={
 pike:{name:'Pike',hp:166,r:46,speed:81,interval:4.4,damage:22,armor:0.13,shieldScale:1.08,weave:48},
 mortar:{name:'Mortar',hp:192,r:53,speed:63,interval:5.4,damage:29,armor:0.2,shieldScale:1.12,weave:25},
 warden:{name:'Warden Tender',hp:176,r:48,speed:68,interval:5.7,damage:23,armor:0.16,shieldScale:1.26,weave:40},
 specter:{name:'Specter',hp:160,r:45,speed:83,interval:4.8,damage:23,armor:0.12,shieldScale:1.15,weave:110},
 adapter:{name:'Borg Adapter',hp:207,r:55,speed:48,interval:4.9,damage:24,armor:0.19,shieldScale:1.32,weave:22}
};
const VETERAN_SHIPS={
 cutlass:{name:'Cutlass',hp:94,r:32,speed:115,interval:3.7,damage:16,armor:0.07,shieldScale:1.04,weave:86},
 buckler:{name:'Buckler',hp:128,r:39,speed:67,interval:4.7,damage:18,armor:0.13,shieldScale:1.14,weave:36},
 javelin:{name:'Javelin',hp:111,r:35,speed:90,interval:4.3,damage:23,armor:0.09,shieldScale:1.06,weave:60},
 viper:{name:'Viper',hp:104,r:34,speed:120,interval:4.2,damage:18,armor:0.08,shieldScale:1.05,weave:115}
};
const eliteTypes=Object.keys(ELITE_SHIPS),veteranTypes=Object.keys(VETERAN_SHIPS);
const HEAVY_CRUISERS=new Set(['cruiser','bomber',...eliteTypes]);
const BAJORK={name:'THE EXECUTIONER',hp:1200,r:78,speed:65,damage:35,interval:1.05,armor:0.12,shieldScale:1.25,weave:16};
// Mid-sector mini-bosses. Each takes over one route patrol (wave counts from 1) and has one trick.
const MINIBOSSES={
 magpie:{sector:2,wave:5,name:'MAGPIE QUILL',escort:'scout',look:'mortar',glow:'#ffd36a',hp:330,r:58,speed:70,damage:17,interval:3.4,armor:0.08,shieldScale:1,weave:150,
  defeat:'My birds... fine. Keep your shiny convoy. The wrecks were paying better anyway.'},
 needle:{sector:3,wave:5,name:'THE NEEDLE',escort:'raider',look:'cutlass',glow:'#ff6fae',hp:340,r:48,speed:110,damage:18,interval:3.8,armor:0.08,shieldScale:1.1,weave:20,
  defeat:'You found the thread. Bajork will not enjoy hearing that.'},
 anvil:{sector:6,wave:5,name:'OLD ANVIL',escort:'corvette',look:'pike',glow:'#8fd0ff',hp:520,r:66,speed:55,damage:20,interval:3.6,armor:0.15,shieldScale:1.15,weave:60,
  defeat:'Hah! Forty years and nobody cracked that bulwark. Go on, before Sable hears you.'},
 flock:{sector:10,wave:5,name:'THE HOLLOW FLOCK',escort:'sphere',look:'mortar',glow:'#59e08a',hp:560,r:60,speed:70,damage:18,interval:3.2,armor:0.1,shieldScale:1.1,weave:170,
  defeat:'It’s out. It’s out of my head. I owe you one, darling, and Quill always pays.'},
 rook:{sector:18,wave:5,name:'IRON ROOK',escort:'gunship',look:'pike',glow:'#ff7b6e',hp:760,r:64,speed:60,damage:19,interval:3.4,armor:0.16,shieldScale:1.2,weave:90,
  defeat:'Enough. Maybe the Admiral saw something I would not. Get your convoy out of here.'},
 echo:{sector:22,wave:5,name:'THE ECHO',escort:'adapter',look:'specter',glow:'#59e08a',hp:720,r:52,speed:80,damage:18,interval:4.2,armor:0.1,shieldScale:1.35,weave:0,
  defeat:'HOLD... YOUR... FIRE...'}
};
const ROOK_SALVO_EVERY=4.5,ECHO_LANCE_EVERY=3.6,ECHO_AIM_TIME=0.7;
const ANVIL_CYCLE=9,ANVIL_BULWARK_TIME=3,ANVIL_BULWARK_REDUCTION=0.8,MAGPIE_LAUNCH_EVERY=7,MAGPIE_DRONE_LIMIT=4,NEEDLE_JUMP_EVERY=5,NEEDLE_AIM_TIME=0.8;
function miniBossForWave(){
 return Object.entries(MINIBOSSES).find(([,m])=>m.sector===state.next&&m.wave===state.journey?.nextWave)?.[0]??null;
}
function miniBossRoster(type){
 const m=MINIBOSSES[type];
 return[{type,x:W/2,delay:0,backup:false},{type:m.escort,x:W*0.2,delay:1.2,backup:false},{type:m.escort,x:W*0.8,delay:1.8,backup:false}];
}
function miniBossAlive(){return state.enemies.some(e=>e.hull>0&&Object.hasOwn(MINIBOSSES,e.type));}
function updateMiniBoss(e,dt){
 if(e.y<60)return;
 if(e.type==='magpie'||e.type==='flock'){
  e.ability=(e.ability??3)-dt;
  if(e.ability>0)return;
  e.ability=MAGPIE_LAUNCH_EVERY;
  if(state.enemies.filter(d=>d.drone&&d.hull>0).length>=MAGPIE_DRONE_LIMIT)return;
  for(const side of[-90,90]){
   const drone=deployPatrolShip({type:e.type==='flock'?'sphere':'swarm',x:Math.max(60,Math.min(W-60,e.x+side)),delay:0,backup:true});
   drone.y=e.y;drone.drone=true;
  }
  state.notice={text:`${MINIBOSSES[e.type].name} / DRONES AWAY`,until:state.time+2};tone('enemyCharge');
 }else if(e.type==='needle'){
  if(e.aiming>0){
   e.aiming-=dt;
   if(e.aiming>0||!enemyShotRoom(5))return;
   const a=Math.atan2(PY-e.y,state.player.x-e.x),speed=260*difficultyRules().projectile;
   for(const offset of[-0.3,-0.15,0,0.15,0.3])state.shots.push({x:e.x,y:e.y+20,vx:Math.cos(a+offset)*speed,vy:Math.sin(a+offset)*speed,r:5,damage:e.damage*0.7,side:'enemy',kind:'disruptor',life:6,source:'needle'});
   tone('enemyBolt');return;
  }
  e.ability=(e.ability??NEEDLE_JUMP_EVERY)-dt;
  if(e.ability>0)return;
  e.ability=NEEDLE_JUMP_EVERY;e.aiming=NEEDLE_AIM_TIME;
  burst(e.x,e.y,'#ff6fae',18);
  e.base=e.x<W/2?W*0.78:W*0.22;e.x=e.base;
  burst(e.x,e.y,'#ff6fae',18);tone('enemyCharge');
 }else if(e.type==='rook'){
  e.ability=(e.ability??2.5)-dt;
  if(e.ability>0||!enemyShotRoom(12))return;
  e.ability=ROOK_SALVO_EVERY;e.salvos=(e.salvos??0)+1;
  // A rank of shots across the field with one opening that moves each salvo.
  const gap=[2,8,5,10,3][e.salvos%5],speed=150*difficultyRules().projectile;
  for(let i=0;i<13;i++){
   if(Math.abs(i-gap)<=1||!enemyShotRoom(1))continue;
   state.shots.push({x:40+i*(W-80)/12,y:e.y+20,vx:0,vy:speed,r:7,damage:e.damage*0.8,side:'enemy',kind:'plasma',life:9,source:'rook'});
  }
  tone('enemyPlasma');
 }else if(e.type==='echo'){
  if(!(e.aiming>0)){
   const mirror=Math.max(70,Math.min(W-70,W-state.player.x));
   e.base+=Math.max(-190*dt,Math.min(190*dt,mirror-e.base));e.x=e.base;
  }
  if(e.aiming>0){
   e.aiming-=dt;
   if(e.aiming>0||!enemyShotRoom(6))return;
   const speed=340*difficultyRules().projectile;
   for(const port of[-22,22])for(let i=0;i<3;i++)state.shots.push({x:e.x+port,y:e.y+24+i*22,vx:0,vy:speed,r:5,damage:e.damage*0.5,side:'enemy',kind:'disruptor',life:6,source:'echo'});
   tone('enemyBolt');return;
  }
  e.ability=(e.ability??ECHO_LANCE_EVERY)-dt;
  if(e.ability>0)return;
  e.ability=ECHO_LANCE_EVERY;e.aiming=ECHO_AIM_TIME;tone('enemyCharge');
 }else if(e.type==='anvil'){
  if(e.bulwark>0){
   e.bulwark-=dt;
   if(e.bulwark>0)return;
   // Vent the stored energy as a slow fan with one gap to slip through.
   e.vents=(e.vents??0)+1;
   const gap=[3,7,5][e.vents%3],speed=130*difficultyRules().projectile;
   for(let i=0;i<11;i++){
    if(Math.abs(i-gap)<=1||!enemyShotRoom(1))continue;
    const a=Math.PI*(0.15+0.7*i/10);
    state.shots.push({x:e.x,y:e.y+20,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,r:8,damage:e.damage*0.8,side:'enemy',kind:'plasma',life:9,source:'anvil'});
   }
   tone('enemyPlasma');return;
  }
  e.ability=(e.ability??ANVIL_CYCLE/2)-dt;
  if(e.ability>0)return;
  e.ability=ANVIL_CYCLE;e.bulwark=ANVIL_BULWARK_TIME;
  state.notice={text:'OLD ANVIL / BULWARK UP / HOLD FIRE AND FIND THE GAP',until:state.time+3};tone('enemyCharge');
 }
}
function miniBossDefeated(e){
 const m=MINIBOSSES[e.type],p=state.player;
 p.hull=Math.min(p.maxHull,p.hull+30);p.shield=Math.min(p.maxShield,p.shield+40);
 state.notice={text:`${m.name} DEFEATED / +30 HULL / +40 SHIELDS`,until:state.time+4};
 transmit(`defeat-${e.type}`,m.name,m.defeat);
 tone('pickup');
}
// Harder specialists and events added on top of chosen route patrols.
const HAZARD_SHIPS={
 minelayer:{name:'Minelayer',hp:135,r:40,speed:60,interval:4.4,damage:12,armor:0.12,shieldScale:1,weave:150},
 ram:{name:'Ramship',hp:120,r:32,speed:80,interval:9,damage:24,armor:0.18,shieldScale:0.8},
 mender:{name:'Mender',hp:125,r:36,speed:70,interval:5,damage:10,armor:0.05,shieldScale:1.2},
 mine:{name:'Mine',hp:10,r:17,speed:75,interval:9,damage:14,shieldScale:0.05},
 courier:{name:'Supply runner',hp:70,r:28,speed:115,interval:9,damage:0,shieldScale:0.6}
};
const HAZARD_HAILS={
 minelayer:['TACTICAL','Minelayer on the field. Its mines drift toward us. Shoot them or steer wide.'],
 ram:['TACTICAL','Ramship! When the red line locks on, get out of its path.'],
 mender:['TACTICAL','That Mender is repairing their fleet. Take it out first.'],
 courier:['FLEET OPS','Venn’s supply runner is making a break for it. Stop it and we salvage the cargo.']
};
function hazardsForWave(sector,wave){
 const early={'1:4':['courier'],'2:3':['minelayer'],'2:6':['courier'],'3:3':['ram'],'3:6':['minelayer','ram'],'5:3':['mender'],'5:6':['courier'],'6:3':['minelayer','mender']};
 if(sector<7)return early[`${sector}:${wave}`]??[];
 const cycle=['minelayer','ram','mender'];
 if(wave===3)return[cycle[sector%3]];
 if(wave===6)return[cycle[(sector+1)%3],cycle[(sector+2)%3]];
 return wave===4&&sector%4===1?['courier']:[];
}
function moveHazard(e,dt){
 const p=state.player,age=state.time-e.arrival,gone=()=>{e.gone=true;e.hull=0;};
 if(e.type!=='minelayer'&&e.type!=='mender')e.fire=99;
 if(e.type==='mine'){
  e.y+=e.speed*dt;e.x+=Math.max(-45*dt,Math.min(45*dt,p.x-e.x));
  if(Math.hypot(e.x-p.x,e.y-PY)<e.r+28){damage(p,Math.min(e.damage,difficultyRules().maxHit),e.x,e.y);burst(e.x,e.y,'#ff6a3d',30);tone('explosion');gone();}
  else if(e.y>H+30)gone();
 }else if(e.type==='courier'){
  e.direction??=e.base<W/2?1:-1;
  e.y+=Math.max(-160*dt,Math.min(160*dt,210+Math.sin(age*2)*45-e.y));
  e.x+=e.direction*e.speed*dt;
  if(e.direction>0?e.x>=W-60:e.x<=60)gone();
 }else if(e.type==='ram'){
  e.phase??='stalk';e.timer??=2.5;e.timer-=dt;
  if(e.phase==='stalk'){
   e.y+=Math.max(-150*dt,Math.min(150*dt,190-e.y));e.x+=Math.max(-90*dt,Math.min(90*dt,p.x-e.x));
   if(e.timer<=0&&e.y>100){e.phase='lock';e.timer=0.9;e.aimX=p.x;e.aimY=PY;tone('enemyCharge');}
  }else if(e.phase==='lock'){
   if(e.timer<=0){const d=Math.hypot(e.aimX-e.x,e.aimY-e.y)||1;e.vx=(e.aimX-e.x)/d*620;e.vy=(e.aimY-e.y)/d*620;e.phase='dash';e.struck=false;}
  }else{
   e.x+=e.vx*dt;e.y+=e.vy*dt;
   if(!e.struck&&Math.hypot(e.x-p.x,e.y-PY)<e.r+30){e.struck=true;damage(p,Math.min(e.damage,difficultyRules().maxHit),e.x,e.y);burst(e.x,e.y,'#ffb067',20);}
   if(e.y>H+60){e.y=-50;e.phase='stalk';e.timer=2.5;}
  }
 }else{
  // Minelayer sweeps high; Mender hides behind the line.
  const targetY=e.type==='mender'?130:175;
  e.y+=Math.max(-e.speed*dt,Math.min(e.speed*dt,targetY-e.y));
  e.x=e.base+Math.sin(age*(e.type==='mender'?0.5:0.8))*(e.weave??60);
  e.ability=(e.ability??2)-dt;e.healFlash=Math.max(0,(e.healFlash??0)-dt);
  if(e.ability>0||e.y<60)return;
  if(e.type==='minelayer'){
   e.ability=2.8;
   if(state.enemies.filter(m=>m.type==='mine'&&m.hull>0).length<5){const mine=deployPatrolShip({type:'mine',x:e.x,delay:0,backup:false});mine.y=e.y+40;}
  }else{
   e.ability=3;
   const hurt=state.enemies.filter(a=>a!==e&&a.hull>0&&a.type!=='mine'&&Math.hypot(a.x-e.x,a.y-e.y)<380&&(a.hull<a.hp||a.shield<a.maxShield));
   for(const ally of hurt){ally.hull=Math.min(ally.hp,ally.hull+ally.hp*0.07);ally.shield=Math.min(ally.maxShield,ally.shield+ally.maxShield*0.14);}
   e.healing=hurt;e.healFlash=hurt.length?0.6:0;
  }
 }
}
function courierCaught(){
 const p=state.player;
 p.hull=Math.min(p.maxHull,p.hull+25);p.shield=Math.min(p.maxShield,p.shield+40);
 state.notice={text:'SUPPLY CARGO SALVAGED / +25 HULL / +40 SHIELDS',until:state.time+3};tone('pickup');
}
// Sector conditions change how a patrol plays. They apply to route patrols, not the blockade fight.
const SECTOR_CONDITIONS={2:'asteroids',3:'nebula',5:'asteroids',7:'nebula',11:'asteroids',15:'nebula',17:'asteroids',19:'nebula',23:'asteroids'};
const NEBULA_SIGHT=360,NEBULA_HIT_REVEAL_TIME=1,ROCK_HULL=80;
const CONDITION_HAILS={
 asteroids:['TACTICAL','Asteroid field ahead. The rocks stop their fire and ours. Use them for cover.'],
 nebula:['TACTICAL','Sensors are blind in this nebula. We will only see them clearly up close.']
};
// Bajork returns as a reluctant ally once Venn's network turns on his crew.
const BAJORK_RETURN={sector:13,wave:4};
// Scenery arrives and leaves on screen; nothing appears or vanishes in place.
const ROCK_ARRIVAL_SPEED=190,ROCK_DEPARTURE_SPEED=260,HAZE_RATE=0.35;
function startCondition(){
 const condition=SECTOR_CONDITIONS[state.next]??null;
 // One field lasts the whole sector, so patrols don't reset it or rebuild broken rocks.
 if(state.conditionSector===state.next)return;
 state.conditionSector=state.next;
 clearRocks();
 state.condition=condition;
 if(condition==='asteroids')state.rocks.push(...[[0.16,330],[0.38,470],[0.64,350],[0.84,500],[0.5,200]].map(([x,y],i)=>({x:W*x,y:y-H*0.75,restY:y,r:30+(i*13)%22,hp:ROCK_HULL,drift:(i%2?1:-1)*(12+i*3),spin:i})));
 if(condition)transmit(`condition-${state.next}`,...CONDITION_HAILS[condition]);
}
function clearRocks(){state.rocks??=[];for(const rock of state.rocks)rock.leaving=true;}
function endCondition(){state.condition=null;clearRocks();if(state.escortAlly)state.escortAlly.leaving=true;}
function updateScenery(dt){
 const haze=state.haze??0,target=state.condition==='nebula'?1:0;
 state.haze=haze+Math.max(-HAZE_RATE*dt,Math.min(HAZE_RATE*dt,target-haze));
 for(const rock of state.rocks??[]){
  if(rock.leaving)rock.y+=ROCK_DEPARTURE_SPEED*dt;
  else if(rock.y<rock.restY)rock.y=Math.min(rock.restY,rock.y+ROCK_ARRIVAL_SPEED*dt);
  rock.x+=rock.drift*dt;rock.spin+=dt*0.3;
  if(rock.x<rock.r||rock.x>W-rock.r){rock.drift=-rock.drift;rock.x=Math.max(rock.r,Math.min(W-rock.r,rock.x));}
 }
 if(state.rocks)state.rocks=state.rocks.filter(rock=>rock.y<H+rock.r*2);
}
function damageRock(rock,amount){
 rock.hp-=amount;
 if(rock.hp<=0){burst(rock.x,rock.y,'#a8998a',18);tone('enemyHull');}
}
function hitRock(shot,oldY){
 for(const rock of state.rocks??[]){
  if(rock.hp<=0||Math.abs(shot.x-rock.x)>=rock.r+shot.r||rock.y<Math.min(oldY,shot.y)-rock.r||rock.y>Math.max(oldY,shot.y)+rock.r)continue;
  if(shot.side==='player')damageRock(rock,shot.damage);
  burst(shot.x,rock.y,'#b9aa99',3);
  return true;
 }
 return false;
}
function updateEscortAlly(dt){
 if(state.next===BAJORK_RETURN.sector&&state.journey?.nextWave>=BAJORK_RETURN.wave&&!state.gate&&!state.escortAlly){
  state.escortAlly={x:W-120,y:H+90,fire:1};
  showStory('bajork-return');
 }
 const ally=state.escortAlly;
 if(!ally||state.mode!=='playing')return;
 if(ally.leaving){ally.y+=220*dt;if(ally.y>H+100)state.escortAlly=null;return;}
 const targetX=state.player.x<W/2?W-130:130;
 ally.x+=Math.max(-140*dt,Math.min(140*dt,targetX-ally.x));
 ally.y+=Math.max(-200*dt,Math.min(200*dt,Math.min(H-200,PY+20)-ally.y));
 ally.fire-=dt;
 if(ally.fire>0||ally.y>H-60)return;
 const target=state.enemies.filter(e=>e.hull>0&&e.arrival<=state.time&&e.y>40&&e.y<ally.y-40).sort((a,b)=>Math.hypot(a.x-ally.x,a.y-ally.y)-Math.hypot(b.x-ally.x,b.y-ally.y))[0]??(state.gate?.allies&&state.gate.active?{x:W/2,y:gateY()}:null);
 if(!target)return;
 ally.fire=1.1;
 const a=Math.atan2(target.y-ally.y,target.x-ally.x);
 for(const port of[-12,12])state.shots.push({x:ally.x+port,y:ally.y-30,vx:Math.cos(a)*440,vy:Math.sin(a)*440,r:4,damage:14,side:'player',kind:'disruptor',source:'bajork-ally',life:2.3});
}
const rockArt=[1,2,3].map(i=>{
 const art=typeof Image==='function'?new Image():null;
 if(art)art.src=`assets/asteroid-${i}.png`;
 return art;
});
function paintWeaponHint(){
 const hint=state.weaponHint;
 if(!hint)return;
 ctx.save();ctx.textAlign='center';ctx.globalAlpha=0.75+0.25*Math.sin(state.time*5);
 ctx.fillStyle='#071923e6';ctx.fillRect(W/2-190,H-212,380,34);ctx.strokeStyle='#ffd18c';ctx.lineWidth=2;ctx.strokeRect(W/2-190,H-212,380,34);
 ctx.fillStyle='#ffd18c';ctx.font='bold 15px monospace';ctx.fillText(`PRESS ${hint.key} TO FIRE ${hint.name.toUpperCase()}`,W/2,H-190);
 ctx.restore();
}
function paintRocks(){
 for(const[index,rock]of(state.rocks??[]).entries()){
  if(rock.hp<=0)continue;
  ctx.save();ctx.translate(rock.x,rock.y);ctx.rotate(rock.spin);
  const art=rockArt[index%rockArt.length];
  if(art?.complete&&art.naturalWidth){const size=rock.r*2.4;ctx.drawImage(art,-size/2,-size/2,size,size);ctx.restore();continue;}
  const shade=ctx.createRadialGradient(-rock.r*0.35,-rock.r*0.35,rock.r*0.1,0,0,rock.r);
  shade.addColorStop(0,'#9a8c7c');shade.addColorStop(1,'#3a322c');
  ctx.fillStyle=shade;ctx.strokeStyle='#1d1915';ctx.lineWidth=2;ctx.beginPath();
  for(let i=0;i<9;i++){const angle=i*Math.PI*2/9,r=rock.r*(0.82+((i*7)%5)*0.06);ctx[i?'lineTo':'moveTo'](Math.cos(angle)*r,Math.sin(angle)*r);}
  ctx.closePath();ctx.fill();ctx.stroke();
  ctx.fillStyle='#2a241f';for(const[x,y,r]of[[0.25,0.1,0.18],[-0.3,0.35,0.12],[-0.1,-0.3,0.1]]){ctx.beginPath();ctx.arc(x*rock.r,y*rock.r,r*rock.r,0,Math.PI*2);ctx.fill();}
  ctx.restore();
 }
}
function paintNebula(){
 if(!state.haze)return;
 ctx.save();ctx.globalAlpha=state.haze;
 for(let i=0;i<7;i++){
  const x=(i*263+Math.sin(state.time*0.15+i)*60)%W,y=(i*197+state.distance*0.08)%H,r=170+(i%3)*50;
  const cloud=ctx.createRadialGradient(x,y,0,x,y,r);
  cloud.addColorStop(0,i%2?'#7a4aa838':'#2f7a9a38');cloud.addColorStop(1,'#00000000');
  ctx.fillStyle=cloud;ctx.fillRect(x-r,y-r,r*2,r*2);
 }
 ctx.restore();
}
function hiddenByNebula(e){
 return (state.haze??0)>0.5&&state.time>=(e.nebulaRevealUntil??0)&&
  Math.hypot(e.x-state.player.x,e.y-PY)>NEBULA_SIGHT;
}
function paintEscortAlly(){
 const ally=state.escortAlly;
 if(!ally)return;
 ctx.save();ctx.translate(ally.x,ally.y);ctx.scale(0.55,0.55);ctx.rotate(Math.PI);
 if(typeof paintShip==='function')paintShip(ctx,'bajork');
 ctx.restore();
 ctx.save();ctx.strokeStyle='#8fe8b0aa';ctx.lineWidth=2;ctx.beginPath();ctx.arc(ally.x,ally.y,58,0,Math.PI*2);ctx.stroke();ctx.restore();
 ctx.save();ctx.textAlign='center';ctx.font='bold 11px monospace';ctx.fillStyle='#8fe8b0';ctx.fillText('BAJORK / ALLY',ally.x,ally.y+66);ctx.restore();
}
// Sector 1 eases the player in: its first patrols are small, fixed and get no backups, ambushes or reinforcements.
const OPENING_RAMP=[
 {opening:3,ships:[['scout',0.3],['scout',0.5],['scout',0.7]]},
 {opening:3,ships:[['scout',0.3],['raider',0.5],['scout',0.7]]},
 {opening:4,ships:[['gunship',0.5],['raider',0.28],['raider',0.72],['scout',0.14],['scout',0.86],['swarm',0.4],['skirmisher',0.6]]}
];
function openingPatrolActive(){return state.next===1&&!state.gate&&state.journey?.nextWave>0&&state.journey.nextWave<=OPENING_RAMP.length;}
function promotePatrol(ships,sector,wave){
 const veteranWave=sector>=2&&(wave===0||(sector>=4&&wave===2)||(sector>=7&&wave===4)||(sector>=12&&wave===5));
 if(veteranWave){
  const count=sector>=8&&(sector+wave)%3===0?2:1;
  for(let slot=0;slot<count;slot++)ships.at(-1-slot)[0]=veteranTypes[(sector+wave+slot-2)%veteranTypes.length];
 }
 if(sector>=2&&sector<6&&wave===3)ships.at(-1)[0]=eliteTypes[sector-2];
 else if((sector>=6&&wave===3)||(sector>=13&&wave===6)){
  const rotation=sector>=9?eliteTypes.length:eliteTypes.length-1;
  ships.at(-1)[0]=eliteTypes[(sector+wave)%rotation];
 }
}
const encounters=finalFormations.map((formation,i)=>{
 const sector=i+1,at=500+i*SECTOR_LENGTH;
 const finalShips=[
  ...formation.map(([type,x])=>[type,x]),
  ...formation.slice(0,2).map(([type,x])=>[type==='cruiser'?'raider':type,800-x])
 ];
 if(i%3===1)finalShips[0][0]='lancer';
 if(i%4===2)finalShips[1][0]='bomber';
 if(i%3===2)finalShips[finalShips.length-1][0]='swarm';
 if(sector%6===0){finalShips[0][0]='cube';finalShips.push(['sphere',190],['sphere',610]);}
 while(finalShips.length<4)finalShips.push(['scout',finalShips.length%2?620:180]);
 finalShips.push([sector%6===0?'adapter':sector===1?'swarm':'skirmisher',i%2?104:696]);
 if(sector>=12&&sector%6===0)finalShips[1][0]='adapter';
 finalShips.push([sector%6===0?'sphere':'swarm',i%2?696:104]);
 finalShips.push([sector%6===0?'scout':'fighter',i%2?285:515]);
 if(sector===4)finalShips.splice(0,2,['corvette',210],['corvette',590],['bajork',400]);

 const count=sector===1?6:sector<6?7:8;
 const region=Math.max(0,Math.floor(i/4)-1),lineup=regionLineups[region];
 const waves=Array.from({length:count},(_,wave)=>{
  const waveAt=at+Math.round(wave*(SECTOR_LENGTH-850)/(count-1));
  if(wave===count-1)return{at:waveAt,ships:finalShips.map(([type,x])=>[type,x*W/800]),final:true,opening:sector===4?3:formation.length};

  const ramp=sector===1?OPENING_RAMP[wave]:null;
  if(ramp)return{at:waveAt,ships:ramp.ships.map(([type,x])=>[type,x*W]),final:false,opening:ramp.opening,gentle:true};
  const fighterPatrol=sector>=5&&sector%3===2&&wave===1;
  const patrolName=veilPatrolOrder[i]?.[wave]??(fighterPatrol?(sector%6===5?'strikeWing':'squadron'):null);
  const veilPatrol=veilPatrols[patrolName];
  const mirror=((veilPatrol?i:Math.floor(i/4))+wave)%2!==0;
  const pattern=routePatterns[(i+wave)%routePatterns.length];
  const slots=veilPatrol?.ships??pattern.lanes.map((x,slot)=>[lineup[(i+2*wave+slot)%lineup.length],x]);
  const ships=slots.map(([type,x])=>[type,(mirror?1-x:x)*W]);
  const singleTurret=sector>=9&&wave===(sector%2?2:3);
  const pairedTurrets=sector>=17&&sector%2===0&&wave===5;
  if(singleTurret||pairedTurrets)ships[0]=['turret',(mirror?0.82:0.18)*W];
  if(pairedTurrets)ships[2]=['turret',(mirror?0.18:0.82)*W];
  if(patrolName==='squadron'){
   ships.push(['fighter',0.257*W],['fighter',0.743*W]);
   return{at:waveAt,ships,final:false,opening:ships.length};
  }
  const escorts=sector<6?['swarm']:['swarm','scout'];
  for(const [slot,type] of escorts.entries())ships.push([type,((slot===0)===mirror?0.09:0.91)*W]);
  promotePatrol(ships,sector,wave);
  return{at:waveAt,ships,final:false,opening:veilPatrol?.opening??pattern.opening};
 });
 return{at,end:at+SECTOR_LENGTH,waves};
});
const upgrades={
 unlockSpread:{name:'Unlock piercing spread [Q]',description:'Seven heavy pulses that pass through ships. 5-second cooldown.',apply(){state.unlocks??=[];if(!weaponUnlocked('spread'))state.unlocks.push('spread');}},
 unlockQuantum:{name:'Unlock quantum torpedoes [F]',description:'150 base damage plus photon tuning bonuses. 8-second cooldown.',apply(){state.unlocks??=[];if(!weaponUnlocked('quantum'))state.unlocks.push('quantum');}},
 unlockLance:{name:'Unlock heavy phaser lance [X]',description:'Pierce aligned enemies with a heavy beam. 10-second cooldown.',apply(){state.unlocks??=[];if(!weaponUnlocked('lance'))state.unlocks.push('lance');}},
 // Retain the refit label for checkpoints saved before V became a starting weapon.
 unlockBarrage:{name:'Phaser barrage refit'},
 lattice:{name:'Shield lattice',description:'+25 maximum shields and restore 25 shields.',apply(p){p.maxShield+=25;p.shield=Math.min(p.maxShield,p.shield+25);}},
 capacitor:{name:'Regenerative capacitors',description:'+0.6 shield recharge per second. Restore 20 shields. The 7-second delay remains.',apply(p){p.recharge+=0.6;p.shield=Math.min(p.maxShield,p.shield+20);}},
 phaser:{name:'Energy weapon amplification',description:'Add 1.8 damage per disruptor bolt and strengthen phaser weapons.',apply(p){p.phaserDamage+=1;}},
 torpedo:{name:'Photon tuning',description:'+20 torpedo damage and 0.15s faster reload (minimum 1.5s).',apply(p){p.torpedoDamage+=20;p.torpedoReload=Math.max(1.5,p.torpedoReload-0.15);p.torpedoRecharge=Math.min(p.torpedoRecharge,p.torpedoReload);}},
 plating:{name:'Reinforced hull',description:'+25 maximum structural integrity and repair 40 hull.',apply(p){p.maxHull+=25;p.hull=Math.min(p.maxHull,p.hull+40);}},
 salvageArmor:{name:'Armor shims',description:'Reduce incoming damage by 3%.',apply(p){p.damageFactor*=0.97;}},
 salvageYield:{name:'Photon warheads',description:'Add 8 damage to each photon direct hit.',apply(p){p.torpedoDamage+=8;}},
 salvageBlast:{name:'Proximity fuses',description:'Expand the photon splash radius by 8 units.',apply(p){p.photonSplashBonus+=8;}},
 armor:{name:'Ablative armor',description:'Take 8% less incoming damage. Repair 20 hull. Repeated armor upgrades multiply.',apply(p){p.damageFactor*=0.92;p.hull=Math.min(p.maxHull,p.hull+20);}}
};
// Select the logical battle width at launch, using the actual space between the
// HUD stations. Keep it stable for the run so movement, targeting and saves
// never change when a player resizes or toggles fullscreen during combat.
function setBattlefieldWidth(width){
 const next=Math.max(BASE_W,Math.min(2000,Math.round(width)));
 if(!Number.isFinite(next)||next===W)return;
 const ratio=next/W;
 for(const route of encounters)for(const wave of route.waves)for(const entry of wave.ships)entry[1]*=ratio;
 for(const star of stars)star.x*=ratio;
 W=next;WRECK_LEFT=65*W/BASE_W;WRECK_RIGHT=635*W/BASE_W;
 resizeRenderBuffer();
}
function configureBattlefield(){
 if(typeof window.innerWidth!=='number'||!document.querySelector||!ui.gameShell.dataset)return;
 if((typeof mobileControls!=='undefined'&&mobileControls.enabled())||window.innerWidth<=1080){setBattlefieldWidth(BASE_W);return;}
 // Measure the game grid before launching; both HUDs come back synchronously.
 ui.gameShell.dataset.screen='game';
 const viewport=document.querySelector('.viewport');
 const box=viewport?.getBoundingClientRect();
 if(box?.width>2&&box.height>2)setBattlefieldWidth(Math.round((box.width-2)*H/(box.height-2)));
}
function fresh(difficulty='medium'){return{mode:'briefing',difficulty:Object.hasOwn(difficulties,difficulty)?difficulty:'medium',distance:0,time:0,player:{x:400,shield:100,maxShield:100,hull:100,maxHull:100,recharge:SHIELD_RATE,phaserDamage:5,torpedoDamage:65,photonSplashBonus:0,torpedoReload:3,damageFactor:1,lastHit:-10,disruptorReadyAt:0,disruptorFlash:0,torpedoAmmo:TORPEDO_CAPACITY,torpedoRecharge:0,torpedoDelay:0,torpedoQueued:0,ultimateCharge:0,flash:0,impacts:[]},enemies:[],shots:[],pickups:[],particles:[],kills:0,next:0,supply:1400,quietUntil:0,hadEnemies:false,alarmAt:0,offers:[],upgrades:[],sectorStarted:0,reinforcements:0,beams:[],gate:null,journey:null,pendingRefit:false,disruptorBurst:null,horde:null,crossfire:[],nextCrossfireAt:Infinity,impactSoundAt:0};}
state=fresh();
function enableAudio(){
 try{
  audio??=new(window.AudioContext||window.webkitAudioContext)();
  if(!soundstage&&typeof createSoundstage==='function')soundstage=createSoundstage(audio);
  soundstage?.setMuted(!soundOn);
  audio.resume().catch(()=>{});
 }catch{
  soundOn=false;ui.sound.textContent='Sound unavailable';
  return;
 }
 // Use the bundled recordings when present; the synthesized score is the fallback.
 if(!recordedMusic&&typeof createRecordedPlaylist==='function'){
  recordedMusic=createRecordedPlaylist();
 }
 tickMusic();
}
function startMenuAudio(){
 if(soundOn&&(!audio||audio.state==='suspended'))enableAudio();
}
window.addEventListener('pointerup',startMenuAudio,{capture:true});
window.addEventListener('keydown',startMenuAudio,{capture:true});
function tone(kind){if(!audio||!soundOn)return;if(state.arcade?.theme==='starfighter'){if(['enemyBolt','borgPlasma','enemyBeam','borgBeam'].includes(kind))kind='imperialLaser';}if(soundstage)soundstage.play(kind);}
function lowShields(){return shieldsOnline()&&state.player.shield/state.player.maxShield*100<LOW_SHIELD&&state.player.hull>0;}
function updateAlarm(){if(!lowShields()){state.alarmAt=0;return;}if(state.mode==='playing'&&state.time>=state.alarmAt){tone('alarm');state.alarmAt=state.time+1.6;}}
const storyCards={
 'obsidian-armada':['Grand Marshal Kest','Priority hail / Obsidian Armada','“Reckoning. This is Grand Marshal Kest. The fifteen ships behind me have silenced entire systems without losing a single hull. Your distress call will go unanswered. Your name will disappear from the charts. You have my word on both counts. Armada. Bring every gun to bear.”'],
 'weapon-torpedo':['Photon torpedoes','Engineering / New weapon','“Captain, we have more weapon systems back online. Our photon torpedo launchers are now operational. Press E to fire. You have three in the tube and they reload one at a time, so save them for the tough ones or a tight cluster.”'],
 'weapon-target':['Phaser Array','Engineering / New weapon','“Captain, the Phaser Array is online. Press R to lock onto the three enemies closest to your ship. The array tracks and hits each one in turn. Ready again in eight seconds.”'],
 'weapon-barrage':['Phaser fan','Engineering / New weapon','“Captain, we have more weapon systems back online. Our phaser fan is now operational. Press V to sweep the whole field three times. Use it when they crowd you. It takes ten seconds to recharge.”'],
 'weapon-spread':['Piercing spread','Engineering / New weapon','“Captain, we have more weapon systems back online. Our piercing spread is now operational. Press Q for seven heavy pulses that pass through every ship in their path. Line them up.”'],
 'weapon-overload':['Weapons Overload','Engineering / New weapon','“Captain, we have more weapon systems back online. Our Weapons Overload is now operational. It is charged now. Press G to unleash two salvos and a torpedo fan. After that it recharges while you fight.”'],
 'weapon-quantum':['Quantum torpedoes','Engineering / New weapon','“Captain, we have more weapon systems back online. Our quantum torpedo launcher is now operational. Press F. One hit does the work of several photons, so put it where it counts.”'],
 'weapon-lance':['Heavy phaser lance','Engineering / New weapon','“Captain, we have more weapon systems back online. Our heavy phaser lance is now operational. Press X to fire a single piercing beam. Use it when ships are stacked in front of you.”'],
 'entry-1':['Out of the nebula','Ship\'s log / The Halcyon Veil','We made it out of the nebula, Captain, but it cost us. Shields are down and every weapon is offline. Engineering has a hull, a pile of salvage and a lot of improvising to do. Convoy One is trapped behind Captain Bajork\'s gates in sectors 1-4, and Admiral Venn holds five more behind them. We rebuild this ship as we fly.'],
 'opening-hail':['The Drazhi picket','Intercepted transmission / Drazhi Directorate','“Federation hull, you are drifting dark inside a sealed corridor. No shields. No guns. How generous of the nebula. Admiral Venn pays well for a wreck that arrives already broken, and the Drazhi collect on wrecks. Convoy One stays where it is, and so do you. Scouts, take it apart slowly.”'],
 'gazar-hail':['Patrol Commander Fez Gazar','Tight-beam transmission / Sector 1 patrol command','“USS Reckoning. You have cut down the picket ahead of me, and now you are in my lane. This is my patrol, and you have no business in this sector. Turn back now and I will log it as a navigation error. Push on, and I will have to log it as something else.”'],
 'rebuild-hull':['Salvage plating','Engineering / Systems report','“Captain, the wrecks out here are a gift. We have been cutting plating off the dead ships the same way we pulled that disruptor, and we have spliced a patch over your worst breaches. It is ugly and it will not hold forever, but forty points of structural integrity are back in the hull. Try not to give them back.”'],
 'rebuild-shields':['Shields partially operable','Engineering / Systems report','“Shields are coming up, Captain. We have twenty-five percent, and the generators will not hold more than that yet. We will take every point of it. Do not let them chew through it.”'],
 'rebuild-calibrated':['Primary weapons online','Engineering / Urgent','“Captain, the forward phaser is online and selected. Hold Space to fire. Keep the beam on target to build damage. Press T to switch to full disruptor bursts. Shields are next, then torpedoes.”'],
 'rebuild-shields-full':['Shields restored','Engineering / Systems report','“Shields are back at full strength, Captain! That is all the power we can spare for now. The torpedo launcher is next, once we have rerouted what is left, so hold the line.”'],
 'rebuild-torpedoes':['Photon torpedoes online','Engineering / Systems report','“The launcher is back, Captain, and the photon torpedoes are loaded. Press E to fire. Make them count.”'],
 'entry-2':['Ghosts in the wreckage','Ops report / Convoy One is still trapped','The first gate is open, but Bajork still controls the sector-4 exit. Take the open lane on the right, or break the wreckage for supplies. We need the ship intact when we reach his command gate.'],
 'entry-3':['The people behind the beacons','Unencrypted civilian channel / Transport Lantern','“Reckoning, this is Captain Mara Sen, evacuation coordinator. We have teachers, engineers, patients and families packed into six convoys. My ship is in the last one. I promised the first convoy they would see daylight again before I did. Bajork told us to remain at anchor. We have been waiting so long that our children think the stars never move. Please keep coming.”'],
 'bajork':['Captain Bajork','Incoming transmission from The Executioner','“Admiral Venn ordered this corridor sealed. I mean to keep it that way. Your trail of terror ends here, USS Reckoning. I’ve heard the last transmission from too many of my captains and commanders. You won’t destroy another ship in my fleet. Today you’ll suffer the fate you gave them. Frigates, screen The Executioner. All batteries, fire on my mark.”','assets/captain-bajork.jpg'],
 'mini-magpie':['Captain "Magpie" Quill','Salvage claim / Ghost field','“Ooh, a Federation hull, barely scratched. Sorry, darling, Admiral Venn pays by the wreck and you look expensive. Birds! Go fetch me something shiny.”','assets/captain-quill.jpg'],
 'mini-needle':['Commander Ilsa "The Needle" Vex','Tight-beam transmission','“Bajork asked me to stop you quietly. I do not miss, USS Reckoning, and I am never where you last saw me. Watch the flash. It is the only warning you get.”','assets/commander-vex.jpg'],
 'mini-anvil':['Marshal Brakka "Old Anvil" Tull','Hail from the relay approach','“So you slipped past Bajork. He’s young. My bulwark has turned away better ships than yours. Hit it while it’s up if you like wasting power. When I vent, you had better find the gap.”','assets/marshal-tull.jpg'],
 'sable-return':['Warden Sable','Hail from the quarantine grid / signal corrupted','“USS Reckoning... this is Sable. We are Sable. My hands are on the batteries and I did not put them there. Do not slow down for me. Break the gate. If there is anything left of me when it falls... pull me out.”','assets/warden-sable-borg.jpg'],
 'mini-flock':['"Magpie" Quill','Distress call / hostile weapons lock','“Darling, it’s Quill. Bad news: something is flying my ship, and it flies my birds better than I ever did. Good news: I’m still in here. Shoot the ship, not the chair I’m sitting in.”','assets/quill-hollow.jpg'],
 'mini-rook':['Commander Idris Rook','Fleet channel / cease-fire refused','“The Admiral lost her nerve. I buried friends to hold this corridor shut, and I will not open it because a machine frightened her. My guns fire in ranks, USS Reckoning. Find the hole or be the hole.”','assets/commander-rook.jpg'],
 'mini-echo':['The Echo','Transmission on your own command frequency','“HOLD YOUR FIRE, USS RECKONING.” The voice is yours. So is the hull. The Core has built a copy of this ship from everything it watched you do. It moves where you move, only mirrored.','assets/echo.svg'],
 'core-allies':['Captain Bajork','Priority hail / friendly weapons signature','“You did not think I would let you take the glory alone? Venn is holding the power steady. Quill is towing survivors. My guns are yours, USS Reckoning. Finish it.”','assets/captain-bajork.jpg'],
 'bajork-return':['Captain Bajork','Incoming transmission / no weapons lock','“Hold your fire, USS Reckoning. Venn’s network has turned on my crew. It flew my own escorts into us. I despise needing you, and you have every reason to refuse me. Take my guns through this stretch. We settle the rest later.”','assets/captain-bajork.jpg'],
 'davis-arrival':['Captain Davis','Incoming transmission from the Wayfarer','“USS Reckoning, we tracked Bajork from a nearby nebula. I’m bringing our experimental forcefield online. It’ll only buy us ten seconds, but that should be enough to turn this around. Your hull’s nearly gone. Full repairs coming your way.”','assets/captain-davis.jpg'],
 'davis-exit':['Captain Davis','Outgoing transmission from the Wayfarer','“Convoy One has a clear route. We need to get back to our survey. Good luck out there, USS Reckoning. Wayfarer out.”','assets/captain-davis.jpg'],
 'chapter-1':['The network is listening','Recovered relay log','Bajork escaped in a shuttle. We pulled a log from The Executioner before it went dark. Admiral Venn’s network had been using our weapons telemetry to update his firing solutions. The last update came from a Borg address. Find the source before the convoy reaches the next relay.'],
 'entry-5':['A borrowed defense','Engineering log','The gates are running recovered Borg code. Venn used it to predict raids. Now the network is tagging the convoy beacons as targets. The next relay holds their flight plans. Reach it before it uploads them.'],
 'sable':['The Warden','Relay station scan','Venn’s station has gone silent. Warden Sable is sweeping its approaches with slow plasma barrages. Watch which batteries light up and cross through the gap. Hit the station while its capacitors cool.','assets/warden-sable.jpg'],
 'entry-6':['The old guard','Intercepted fleet traffic','Marshal Tull commanded the relay approach for forty years. Warden Sable was Tull’s last student, and holds the relay with the flight plans of every civilian ship. Neither of them knows the network is reading their orders before they give them.'],
 'entry-7':['An impossible choice','Recovered quarantine order / Drazhi Directorate','The Directorate imposed its original quarantine after a disastrous raid on the corridor. Admiral Venn ordered the recovered network to defend the colony ships at any cost. Its first recommendation was to detain every civilian vessel: a convoy that cannot move cannot be ambushed. Warden Sable is still obeying the order. The order has never been revoked, even though the attack is over.'],
 'entry-9':['A signal from inside','USS Reckoning command log','We erased the flight plans. The network already has a copy. Sable’s last message says it was never Venn’s weapon. It is a Borg seed, and it is growing. Its signal leads to a cube, and Captain Quill’s salvage flock went quiet somewhere along the way.'],
 'entry-11':['The shape of the trap','Lantern / Emergency burst from Captain Sen','“We just received a navigation update from the first convoy. They are already outside the Veil, but the message used their old beacon codes. It ordered us to assemble at a dead relay. Someone is wearing the voices of ships that got away. We are keeping radio silence from here on. If you hear me again, ask for the word Lantern.”'],
 'relay':['The uplink','Tactical report','The cube and its escorts are down. The relay is still broadcasting. It is charging a pulse from its center. Move off the firing line, then hit it before the shield comes back.'],
 'entry-13':['Orders from Venn','Intercepted transmission','“I ordered the network to protect our ships. It has stopped taking orders.” Quill warned us: the network now flies any ship it can reach. Venn has moved her flagship to the next crossing. She thinks destroying the network will bring down the corridor with it. The evacuation cannot wait.'],
 'counterattack-retreat':['Fall back','Emergency tactical order / Sector 14','Reckoning, the network has seized the Directorate patrol fleet. We cannot fight this entire formation in open space. Reverse course to Station Aegis. The heading is reversed; your weapons now fire aft toward the pursuing ships. Maneuver as usual. Survive until the station is in range.'],
 'counterattack-station':['Hold the line','Station Aegis / Defensive command','“Reckoning, Aegis here. We have two escort ships and fully charged shields. Turn around and join our defensive line. We will lend you our batteries, but you must stop the attack waves before they destroy this station.”'],
 'counterattack-victory':['Aegis stands','Station Aegis / Fleet report','“We have counted the survivors. Both escorts are intact, and the station is still holding. You bought us time to isolate our power grid. The enemy is withdrawing. Take that opening and get to Venn before the network regroups.”'],
 'boss-bastion':['Commander Rell','The Bastion / Directorate quarantine command','“Sable trusts the relay. I trust armor. You have come far enough, Reckoning. My battleship can absorb your first attack and the second. We will see what remains of you after the third.”'],
 'boss-harbinger':['Captain Neral','The Harbinger / Directorate loyalist fleet','“The Admiral asked for time. I will give her time. I have two batteries trained on your ship, and I intend to use both. You will not cross this gate while I command it.”'],
 'boss-custodian':['Custodian','Autonomous heavy command vessel','“EVACUATION DENIED. QUARANTINE PROTOCOL OVERRIDES FLEET COMMAND. WEAPON PATTERNS ACQUIRED. COUNTERMEASURES ACTIVE.”'],
 'entry-15':['The price of surrender','Recovered personal dispatch / Admiral Venn','“Bajork, I thought I could make this corridor safe. The network has seized the power controls. If it dies while the gates are energized, the evacuation lanes collapse with it. If I surrender those controls, I may be surrendering everyone aboard my own ship. I cannot ask the Reckoning to trust my orders. I can only ask that its captain understands why I am afraid.”','assets/admiral-venn.jpg'],
 'venn':['The last quarantine','Incoming message from Admiral Venn','“My crew is still aboard. I cannot let you cut power blind.” Her flagship is charging fast bolts and a slower plasma fan. Survive the combined attack, then force her to disengage.','assets/admiral-venn.jpg'],
 'entry-17':['An open channel','USS Reckoning command log','Venn stood down. She gave us the relay’s access key and stayed behind to keep the corridor powered. Not everyone followed her. Commander Rook has taken part of the fleet and calls the cease-fire treason.'],
 'entry-18':['The orders we live by','Fleet intercept / Commander Rook','“The Admiral calls it a cease-fire. I call it abandoning the people who died defending this corridor. I will hold my crossing until my crew tells me otherwise, not some captain from the other side. Let the Reckoning come. We will see what a promise is worth when the batteries open.”','assets/commander-rook.jpg'],
 'entry-19':['A beacon we know','Sensor report','Warden Sable’s escape pod is broadcasting from inside the quarantine grid. The voice is Sable’s. The words are not. The network has taken its first prisoner from us, and put that prisoner in command of the next gate.'],
 'entry-21':['The last crossing','Convoy Six transmission','“USS Reckoning, all ships accounted for. We can hold one more cycle.” The Halcyon Core is feeding on the corridor’s power, and it has been studying how you fight. Cut it loose at the final blockade and reach extraction.'],
 'entry-23':['Lantern','Civilian tight-beam / Convoy Six','“Lantern. It is Mara Sen, Captain. Five convoys are out. We are the last. I have switched every transmitter to manual and put the children to work counting stars so they stop listening to the alarms. We have waited this long. We can wait a little longer. Come back with us when it is over, Reckoning.”'],
 'core':['The Halcyon Core','Engineering report','The core is cycling through the defenses it learned from Venn’s fleet. Its firing pattern changes as the hull fails, but every attack leaves a gap in the shield. Break the core and open the final crossing. Hold on. You may not be alone out there.','assets/echo.svg'],
 'extract':['The corridor is open','Final transmission','Convoy Six confirms the last evacuation ship has crossed. The Borg signal is gone. Venn reports her crew is safe. Sable is breathing on their own again. Quill has already filed a salvage claim on the Core. USS Reckoning, you have clearance to come home.']
};
const MISSION_STAGES=[
 {goal:'Rescue Convoy One',target:'Captain Bajork / Sector 4',objective:'Open Bajork\'s four gates so the first civilian convoy can leave.',outcome:'The Executioner is down. Bajork escaped in a shuttle. Convoy One is clear to cross.'},
 {goal:'Protect Convoy Two',target:'Warden Sable / Sector 8',objective:'Erase the civilian flight plans before the network can use them.',outcome:'Sable\'s relay is down. Convoy Two has a clear escape lane.'},
 {goal:'Free Convoy Three',target:'Borg Uplink / Sector 12',objective:'Sever the signal targeting civilian ships.',outcome:'Uplink severed. Convoy Three is crossing safely.'},
 {goal:'Release Convoy Four',target:'Admiral Venn / Sector 16',objective:'Disable Venn\'s flagship without losing the evacuation corridor.',outcome:'Venn has stood down. Convoy Four is clear of the quarantine.'},
 {goal:'Clear Convoy Five',target:'Sable, assimilated / Sector 20',objective:'Break the network’s hold on Sable and open the grid.',outcome:'The crossing is open. Convoy Five is away.'},
 {goal:'Save the last convoy',target:'Halcyon Core / Sector 24',objective:'Free Captain Sen and the last civilian convoy, then reach extraction.',outcome:'Core destroyed. Convoy Six is away. All civilian routes are open.'}
];
function missionStatus(){
 const cleared=Math.max(0,state.next-(state.journey||state.gate?1:0));
 const opened=Math.min(6,Math.floor(cleared/4)),stage=MISSION_STAGES[Math.min(5,opened)];
 return{...stage,opened,objective:opened===6?'All convoys clear. Reach the extraction beacon.':stage.objective};
}
// Soft comm chirp when a message arrives; skipped for the opening line and rate-limited so overlaps stay quiet.
function commAlert(){if(state.time-(state.commBeepAt??-9)<0.4)return;state.commBeepAt=state.time;tone('comm');}
function playDialogue(id){
 if(!soundOn||typeof createDialoguePlayer!=='function')return 0;
 dialoguePlayer??=createDialoguePlayer();
 return dialoguePlayer.play(id);
}
function transmit(id,speaker,text,portrait=null){
 state.commsSeen??=new Set();if(state.commsSeen.has(id))return;
 state.commsSeen.add(id);
 if(id!=='mission-start'&&id!=='rebuild-bolt')commAlert();
 const voiceDuration=state.mode==='playing'?playDialogue(id):0;
 const minimumDisplay=id==='rebuild-bolt'?5:9;
 state.comms={speaker,text,portrait,at:state.time,until:state.time+Math.max(minimumDisplay,voiceDuration+0.25)};
}
const BLOCKADE_WARDEN_HAILS={
 1:'USS Reckoning, this is a quarantine checkpoint. Cut your engines and turn back.',
 2:'Those wrecks are what’s left of the last ships that tried to cross. Take the warning and turn around.',
 3:'Captain Bajork has closed this crossing. Withdraw while he’s still giving you the choice.',
 5:'Your clearance was revoked at the last gate, USS Reckoning. You are not authorized to proceed.',
 6:'We’ve lost contact with the relay. Until it answers, every ship on this side stays here.',
 7:'The system has flagged your transponder. Back away from the gate. I can still hold the batteries.',
 9:'I’ve got civilian beacons flickering all over my scope. Nobody crosses until we know what’s out there.',
 10:'We’ve been ordered to hold this gate even if Fleet Command goes dark. Come no closer.',
 11:'Our sensor feed is repeating your flight path before you fly it. Turn back while your controls still answer.',
 13:'Admiral Venn is holding the next crossing herself. Her orders are to stop you here.',
 14:'You think opening the gate gets those people out. My readouts say it gives the relay a clear shot at them.',
 15:'One more gate and you’ll be in the Admiral’s firing lane. I have orders to keep you on this side.',
 17:'The Admiral’s stand-down came through. The gate won’t accept it. Keep clear while we try to regain control.',
 18:'The relay just locked us out of our own weapons. If you cross the line, I can’t stop them firing.',
 19:'We’ve sent three release orders. The gate keeps asking for more targets. Stay back, USS Reckoning.',
 20:'Convoy Five is on my scope. Get them clear of the firing lane. I can’t hold these batteries much longer.',
 21:'The Core has rerouted power to this crossing. I’m telling you to turn back before it notices your approach.',
 22:'That last gate fired on its own patrol. Keep your distance. Whatever’s running this one is still listening.',
 23:'The Core has every battery on a hair trigger. Once you cross, the whole grid will know you’re here.'
};
function recordMissionBreach(sector){
 if(sector%4!==0){transmit(`gate-${sector}`,'FLEET OPS',`Gate ${sector} breached. ${4-sector%4} more gates before this convoy can escape.`);return;}
 const convoy=sector/4;
 transmit(`convoy-${convoy}`,'FLEET OPS',MISSION_STAGES[convoy-1].outcome);
 state.convoyPassage={convoy,at:state.time,duration:8};
}
function showStory(id,replay=false){
 const card=storyCards[id],story=state.story;
 if(!card||!story||(!replay&&story.seen.has(id)))return false;
 dialoguePlayer?.stop();
 story.current=id;state.mode='story';clearFlightInput();state.player.torpedoQueued=0;
 if(!/^(entry-|chapter-|extract)/.test(id))commAlert();
 syncAmbushSiren();soundstage?.setAmbience(false);
 overlay(card[1],card[0],card[2],'Continue');
 const portrait=document.getElementById('storyPortrait');
 portrait.hidden=!card[3];
 if(card[3]){portrait.src=card[3];portrait.alt=card[0];}
 ui.overlay.className='overlay story';ui.storySkip.hidden=false;ui.start.focus();
 playDialogue(id);
 hud();requestGameFrame();
 return true;
}
function dismissStory(){
 if(state.bell&&state.mode==='story')return bellLine.dismiss();
 if(state.mode!=='story')return;
 dialoguePlayer?.stop();
 const card=state.story.current;
 state.story.seen.add(card);state.story.current=null;
 state.mode='playing';clearFlightInput();ui.overlay.hidden=true;ui.storySkip.hidden=true;
 document.getElementById('storyPortrait').hidden=true;
 if(card==='entry-1'&&state.rebuild?.emerge&&!state.journey)transmit('mission-start','FLEET OPS','Hold W or ↑ to clear the nebula. Convoy One is counting on us.');
 if(card==='bajork')releaseBajorkFleet();
 if(card==='davis-arrival')deployWayfarerSupport();
 if(card==='davis-exit'&&state.wayfarer)startWayfarerDeparture();
 if(card==='obsidian-armada')launchObsidianArmada();
 canvas.focus({preventScroll:true});if(typeof mobileControls!=='undefined')mobileControls.sync();requestGameFrame();
}
function startObsidianEncounter(){
 configureBattlefield();
 dialoguePlayer?.stop();enableAudio();
 state=fresh(ui.difficulty.value);state.playtest='obsidian';state.story={seen:new Set()};
 state.player.x=W/2;PY=BASE_PY;
 state.unlocks=WEAPON_SCHEDULE.map(([id])=>id);
 state.player.ultimateCharge=ULTIMATE_CHARGE_TIME;
 state.quietUntil=Infinity;state.supply=Infinity;
 showStory('obsidian-armada');
}
function launchObsidianArmada(){
 for(let row=0;row<3;row++){
  for(let column=0;column<5;column++){
   const x=W*(0.14+column*0.18)+(row%2?22:-22);
   state.enemies.push({type:'dreadnought',base:x,x,y:-52,formationY:122+row*120,
    r:40,hull:6,hp:6,shield:0,maxShield:1,damage:0,interval:1.35,speed:370,
    arrival:state.time+row*0.26,fire:0.65+column*0.15,flash:0,impacts:[]});
  }
 }
}
function start(){
 if(document.getElementById('gameMode').value==='bell')return bellLine.start();
 if(document.getElementById('gameMode').value==='dogfight'&&typeof dogfightMode!=='undefined'){dogfightMode.menu();return;}
 if(['arcade','rift','bell-arcade','starfighter'].includes(document.getElementById('gameMode').value)&&typeof arcadeMode!=='undefined'){arcadeMode.menu(document.getElementById('gameMode').value);return;}
 configureBattlefield();dialoguePlayer?.stop();enableAudio();PY=BASE_PY;state=fresh(ui.difficulty.value);state.story={seen:new Set()};startRebuild();state.rebuild.emerge=true;state.player.x=W/2;state.mode='playing';clearFlightInput();ui.overlay.hidden=true;ui.choices.hidden=true;canvas.focus({preventScroll:true});hud();requestGameFrame();showStory('entry-1');}
function updateArcadeMenuScore(){
 const score=document.getElementById('arcadeMenuScore');
 if(!score)return;
 const theme=document.getElementById('gameMode').value,arcade=['arcade','rift','bell-arcade','starfighter'].includes(theme)&&typeof arcadeMode!=='undefined';
 score.hidden=!arcade;
 if(arcade)for(const node of document.querySelectorAll?.('[data-fleet-score]')??[])node.textContent=arcadeMode.bestLabel(arcadeMode.bestScore(ui.difficulty.value,node.dataset.fleetScore,theme),theme);
 if(arcade){
  const best=arcadeMode.bestScore(ui.difficulty.value,undefined,theme);
  score.textContent=`${theme==='starfighter'?'Star Wars Arcade':theme==='rift'?'Star Trek Arcade 2.0':theme==='bell-arcade'?'Arcade 2.0':'Arcade'} high score · ${best.toLocaleString()}`+(theme!=='starfighter'?' · '+arcadeMode.rankAt(best).name:'');
 }
 const ladder=document.getElementById('arcadeRankLadder'),list=document.getElementById('arcadeRankList');
 if(ladder)ladder.hidden=!['arcade','rift','bell-arcade'].includes(theme);
 if(list&&['arcade','rift','bell-arcade'].includes(theme))list.textContent=arcadeMode.ranks.map(rank=>rank.name+' · '+(rank.score?rank.score.toLocaleString():'Starting status')).join('\n');
}
// The how-to panel follows the selected mode and shows only before a game starts.
function showHowToPlay(){
 updateArcadeMenuScore();
 const panel=document.getElementById('howToPlay');
 if(!panel)return;
 panel.hidden=state.mode!=='briefing';
 const mode=document.getElementById('gameMode').value||'campaign';
 for(const section of panel.querySelectorAll?.('[data-how]')??[])section.hidden=section.dataset.how!==mode;
}
function overlay(label,title,message,button){if(typeof dogfightMode!=='undefined')dogfightMode.closePicker();ui.overlay.hidden=false;ui.overlay.className='overlay';ui.label.hidden=false;ui.label.textContent=label;ui.title.textContent=title;ui.message.textContent=message;ui.start.textContent=button;ui.start.hidden=false;ui.storySkip.hidden=true;ui.continue.hidden=true;ui.choices.hidden=true;ui.save.hidden=true;ui.load.hidden=true;ui.saveStatus.hidden=true;const bajorkShortcut=state.playtest==='bajork';
 document.getElementById('gameModeField').hidden=!['briefing','lost','won'].includes(state.mode);
 showHowToPlay();showCampaignSlots();
 document.getElementById('playtestMenu').hidden=bajorkShortcut||!(['briefing','lost','won'].includes(state.mode)||(state.mode==='paused'&&state.playtest));}
const PLAYTEST_SCENARIOS={
 forward:{sector:2,wave:2,modules:[]},
 bajork:{sector:4,final:true,modules:['salvageArmor']},
 sector4:{sector:4,final:false,modules:['salvageArmor']},
 magpie:{sector:2,wave:4,final:false,modules:[]},
 needle:{sector:3,wave:4,final:false,modules:[]},
 anvil:{sector:6,wave:4,final:false,modules:['salvageArmor']},
 asteroids:{sector:2,wave:0,final:false,modules:[]},
 nebula:{sector:3,wave:1,final:false,modules:[]},
 flock:{sector:10,wave:4,final:false,modules:['salvageArmor','lattice','plating']},
 rook:{sector:18,wave:4,final:false,modules:['salvageArmor','lattice','lattice','plating','plating','plating']},
 echo:{sector:22,wave:4,final:false,modules:['salvageArmor','lattice','lattice','plating','plating','plating']},
 sable:{sector:20,final:true,modules:['salvageArmor','lattice','lattice','plating','plating','plating']},
 core:{sector:24,final:true,modules:['salvageArmor','lattice','lattice','plating','plating','plating']},
 counterattack:{sector:14,wave:2,final:false,modules:['salvageArmor','salvageYield','lattice','plating','phaser','torpedo']},
 bastion:{sector:7,final:true,modules:['salvageArmor','lattice','plating']},
 harbinger:{sector:15,final:true,modules:['salvageArmor','lattice','plating','phaser','torpedo','salvageYield']},
 custodian:{sector:23,final:true,modules:['salvageArmor','lattice','lattice','plating','plating','phaser','torpedo','salvageYield']},
 bajorkAlly:{sector:13,wave:3,final:false,modules:['salvageArmor','lattice','lattice','plating','plating']}
};
function startPlaytest(id){
 const scenario=Object.hasOwn(PLAYTEST_SCENARIOS,id)?PLAYTEST_SCENARIOS[id]:null;
 if(!scenario)return false;
 configureBattlefield();
 dialoguePlayer?.stop();enableAudio();PY=BASE_PY;clearFlightInput();
 state=fresh(ui.difficulty.value);state.playtest=id;state.story={seen:new Set()};state.mode='playing';
 state.player.x=W/2;
 for(const module of scenario.modules){upgrades[module].apply(state.player);state.upgrades.push(module);}
 const index=scenario.sector-1,route=encounters[index];
 state.next=index;state.distance=route.at;
 if(scenario.final){
  state.distance=route.waves.at(-1).at;
  state.next=scenario.sector;state.hadEnemies=true;
  state.journey={index,nextWave:route.waves.length-1,inCombat:false};
 }
 if(scenario.wave!==undefined){
  state.distance=route.waves[scenario.wave].at;
  state.next=scenario.sector;state.hadEnemies=true;
  state.journey={index,nextWave:scenario.wave,inCombat:false};
 }
 state.supply=1400+2300*Math.max(0,Math.ceil((state.distance-1400)/2300));
 ui.overlay.hidden=true;ui.choices.hidden=true;canvas.focus({preventScroll:true});
 if(id==='forward'){
  state.player.forwardPhaser=true;
  state.unlocks=['target','torpedo'];
  state.journey.nextWave++;
  state.journey.inCombat=true;
  // Start in range so the cruiser patrol is immediately playable.
  const ships=[];
  for(const [type,x,y] of [['cruiser',W/2,180],['scout',235*W/BASE_W,230],['scout',625*W/BASE_W,265],['scout',765*W/BASE_W,230]]){
   const ship=deployPatrolShip({type,x,delay:0});
   ship.y=y;
   ship.fire=4;
   ships.push(ship);
  }
  assignScoutWing(ships,state.next,state.journey.nextWave);
  transmit('forward-test','TACTICAL','The cruiser holds the line while its scouts take turns diving. Hold Space to build phaser damage. Press T to switch weapons.');
 }else updateJourney();
 hud();requestGameFrame();
 return true;
}
document.getElementById('bajorkShortcut').onclick=()=>startPlaytest('bajork');
document.getElementById('testForward').onclick=()=>startPlaytest('forward');
document.getElementById('playtestMenu').onclick=event=>{
 const id=event.target.closest('[data-playtest]')?.dataset.playtest;
 if(id)startPlaytest(id);
};
function sectorCheckpoint(index){
 return {index,distance:encounters[index].at,player:{...state.player,impacts:[]},kills:state.kills,supply:state.supply,upgrades:[...state.upgrades],unlocks:[...(state.unlocks||[])],difficulty:state.difficulty};
}
function captureCheckpoint(){state.respawnsSuppressed=false;state.repairDrops=0;state.sectorHullDamaged=false;state.attackBudget=1;state.midSectorCheckpoint=null;state.checkpoint=sectorCheckpoint(state.next);}

function halfwayDistance(route){return (route.at+route.end)/2;}
const REBUILD_CLOCK_FIELDS=['t0','fight3','fight4','fight5'];
function captureSectorMidpoint(){
 if(state.playtest||state.midSectorCheckpoint||!state.journey)return;
 const index=state.journey.index,distance=halfwayDistance(encounters[index]);
 if(state.distance<distance)return;
 const rebuild=state.rebuild?{...state.rebuild}:null;
 if(rebuild){
  for(const field of REBUILD_CLOCK_FIELDS)if(Number.isFinite(rebuild[field]))rebuild[field]-=state.time;
 }
 state.midSectorCheckpoint={...sectorCheckpoint(index),distance,
  storySeen:[...(state.story?.seen??[])],
  midpoint:{rebuild,wreckHull:state.journey.wreck?.hp??null}};
}

function restoreSectorMidpoint(checkpoint){
 const {index,midpoint}=checkpoint,route=encounters[index];
 state.next=index+1;
 state.hadEnemies=true;
 state.journey={index,nextWave:route.waves.filter(wave=>wave.at<checkpoint.distance).length,inCombat:false};
 if(index===1){
  const wreck=createWreckfield();
  if(midpoint.wreckHull!==null)wreck.hp=Math.min(wreck.maxHp,midpoint.wreckHull);
  state.journey.wreck=wreck;
 }
 if(midpoint.rebuild){
  state.rebuild={...midpoint.rebuild};
  for(const field of REBUILD_CLOCK_FIELDS)if(Number.isFinite(state.rebuild[field]))state.rebuild[field]+=state.time;
  state.player.shield=shieldLimit();
 }
 state.horde=planAmbush();
 state.midSectorCheckpoint=checkpoint;
}

const SAVE_KEY='starship-patrol.checkpoint';
const SAVE_SLOTS=[1,2,3];
// Slot 1 keeps the original storage key, preserving all existing saved patrols.
let activeSaveSlot=1;
function saveSlotKey(slot){return slot===1?SAVE_KEY: SAVE_KEY+'.'+slot;}
const SAVED_STATS=['x','maxHull','maxShield','recharge','phaserDamage','torpedoDamage','torpedoReload','damageFactor'];
function validBajorkCheckpoint(index,checkpoint){
 if(checkpoint===undefined)return true;
 if(index!==3||!checkpoint||!Number.isFinite(checkpoint.playerY)||!Number.isFinite(checkpoint.allyX)||!Array.isArray(checkpoint.fleet))return false;
 const formation=encounters[index].waves.at(-1).ships;
 const slots=new Set();
 for(const enemy of checkpoint.fleet){
  if(!enemy||!Number.isInteger(enemy.slot)||!formation[enemy.slot]||slots.has(enemy.slot)||
     ![enemy.x,enemy.y,enemy.hull,enemy.shield,enemy.secondaryShield].every(Number.isFinite)||
     enemy.hull<=0||enemy.shield<0||enemy.secondaryShield<0)return false;
  slots.add(enemy.slot);
 }
 return [...slots].some(slot=>formation[slot][0]==='bajork');
}
function validSectorMidpoint(index,midpoint){
 if(midpoint===undefined)return true;
 if(!midpoint||!(midpoint.wreckHull===null||(index===1&&Number.isFinite(midpoint.wreckHull)&&midpoint.wreckHull>=0)))return false;
 const rebuild=midpoint.rebuild;
 if(rebuild===null)return true;
 return index===0&&rebuild&&Number.isInteger(rebuild.stage)&&rebuild.stage>=0&&rebuild.stage<=5&&
  REBUILD_CLOCK_FIELDS.every(field=>(field==='t0'?rebuild[field]===null:rebuild[field]===undefined)||
   (Number.isFinite(rebuild[field])&&rebuild[field]<=0));
}
function readSavedPatrol(slot=activeSaveSlot){
 if(!SAVE_SLOTS.includes(slot))return null;
 try{
  const save=JSON.parse(window.localStorage.getItem(saveSlotKey(slot)));
  if(save?.version!==1||!Number.isInteger(save.index)||!encounters[save.index]||
     !Object.hasOwn(difficulties,save.difficulty)||!Number.isSafeInteger(save.kills)||save.kills<0||
     !Number.isFinite(save.supply)||!Array.isArray(save.upgrades)||
     !save.upgrades.every(id=>Object.hasOwn(upgrades,id))||!Array.isArray(save.unlocks)||
     !save.unlocks.every(id=>['torpedo','target','overload','spread','quantum','barrage','lance'].includes(id))||
     !save.player||!SAVED_STATS.every(stat=>Number.isFinite(save.player[stat])&&save.player[stat]>0)||
     !validBajorkCheckpoint(save.index,save.bajork)||!validSectorMidpoint(save.index,save.midpoint)||
     (save.bajork&&save.midpoint))return null;
  const player=fresh(save.difficulty).player;
  for(const stat of SAVED_STATS)player[stat]=save.player[stat];
  player.forwardPhaser=save.player.forwardPhaser===true;
  const splash=save.player.photonSplashBonus;
  if(Number.isFinite(splash))player.photonSplashBonus=Math.max(0,Math.min(48,splash));
  const storySeen=Array.isArray(save.storySeen)?save.storySeen.filter(id=>Object.hasOwn(storyCards,id)):[];
  const charge=save.player.ultimateCharge;
  if(Number.isFinite(charge))player.ultimateCharge=Math.max(0,Math.min(ULTIMATE_CHARGE_TIME,charge));
  const route=encounters[save.index];
  const distance=save.midpoint?halfwayDistance(route):save.bajork?route.waves.at(-1).at:route.at;
  return {...save,storySeen,player,distance};
 }catch{return null;}
}
function showSaveStatus(message){
 ui.saveStatus.textContent=message;
 ui.saveStatus.hidden=false;
}
function savePatrol(){
 if(state.bell)return;
 if(state.mode!=='paused'||state.playtest||state.arcade||state.dogfight)return;
 const checkpoint=state.journey||state.gate?(state.midSectorCheckpoint??state.checkpoint):encounters[state.next]&&sectorCheckpoint(state.next);
 if(!checkpoint)return;
 const player=Object.fromEntries(SAVED_STATS.map(stat=>[stat,checkpoint.player[stat]]));
 player.forwardPhaser=(checkpoint.midpoint?checkpoint.player:state.player).forwardPhaser===true;
 player.ultimateCharge=checkpoint.player.ultimateCharge;
 player.photonSplashBonus=checkpoint.player.photonSplashBonus;
 try{
  const storySeen=checkpoint.storySeen??[...(state.story?.seen??[])];
  window.localStorage.setItem(saveSlotKey(activeSaveSlot),JSON.stringify({...checkpoint,version:1,player,storySeen,savedAt:Date.now()}));
  showSaveStatus('Slot '+activeSaveSlot+' · '+(checkpoint.midpoint?`Sector ${checkpoint.index+1} halfway checkpoint saved.`:
   checkpoint.bajork?'Wayfarer arrival checkpoint saved.':`Sector ${checkpoint.index+1} checkpoint saved. Saving again replaces this checkpoint.`));
 }catch{showSaveStatus('The browser could not save your checkpoint.');}
 ui.save.blur();
}
function loadPatrol(slot=activeSaveSlot){
 if(state.mode!=='briefing'||!SAVE_SLOTS.includes(slot))return;
 const checkpoint=readSavedPatrol(slot);
 if(checkpoint){activeSaveSlot=slot;configureBattlefield();if(W!==BASE_W)checkpoint.player.x=W/2;ui.load.blur();restoreCheckpoint(checkpoint,0);}
 else{ui.load.hidden=true;showSaveStatus('The saved patrol is unavailable.');}
}
function nextPatrol(){return state.journey?encounters[state.journey.index].waves[state.journey.nextWave]??null:null;}
function ambushDeploying(){const h=state.horde;return Boolean(h&&!h.done&&h.nextGroup>0&&h.nextGroup<h.groups.length);}
function battleActive(){return Boolean(state.journey?.inCombat||state.enemies.some(e=>e.hull>0)||ambushDeploying());}
function areaSecured(){return Boolean(state.journey&&!state.gate&&nextPatrol()&&!battleActive());}
function patrolDeployment(wave){
 const roster=wave.ships.map(([type,x],i)=>({type,x,delay:i<wave.opening?0:1.5+(i-wave.opening)*0.8,backup:false}));
 if(wave.final||wave.gentle)return roster;
 const baselineCap=Math.round(ENEMY_POPULATION_CAP/(1+ENEMY_FLEET_GROWTH));
 const baselineBackup=Math.min(baselineCap-roster.length,Math.ceil(roster.length*(aggressiveMode()?1:0.5)));
 const extra=Math.min(ENEMY_POPULATION_CAP-roster.length,baselineBackup+Math.round((roster.length+baselineBackup)*ENEMY_FLEET_GROWTH));
 const firstArrival=Math.max(3,roster.at(-1).delay+1.2),spacing=aggressiveMode()?1.6:2;
 for(let i=0;i<extra;i++)roster.push({type:i%3===2?'scout':'fighter',x:(i%2?0.77:0.23)*W+(Math.floor(i/2)%3-1)*35,delay:firstArrival+Math.floor(i/3)*spacing,backup:true});
 return roster;
}
function deployPatrolShip({type,x,delay,backup}){
 spawn(type,x,state.next);
 const enemy=state.enemies.at(-1);enemy.arrival=state.time+delay;
 if(backup){enemy.hp*=0.8;enemy.hull=enemy.hp;enemy.maxShield*=0.8;enemy.shield=enemy.maxShield;}
 // The first scouts meet an unarmed ship, so they fire lighter shots while the crew gets the disruptor in.
 if(state.rebuild&&state.next===1&&state.journey?.nextWave===1)enemy.damage*=OPENING_SCOUT_DAMAGE;
 // The Raider leading the second sector 1 patrol is Patrol Commander Fez Gazar.
 if(state.next===1&&state.journey?.nextWave===2&&type==='raider')enemy.name='FEZ GAZAR';
 return enemy;
}
const BAJORK_ENTRANCE_TIME=2.6,BAJORK_ENTRANCE_START=-113,BAJORK_ENTRANCE_END=240;
function startBajorkEntrance(roster){
 const fleet=roster.map((ship,slot)=>({...ship,slot}));
 const flagshipSlot=fleet.find(ship=>ship.type==='bajork');
 const flagship=deployPatrolShip(flagshipSlot);
 flagship.bajorkSlot=flagshipSlot.slot;
 flagship.y=BAJORK_ENTRANCE_START;
 state.bajorkIntro={flagship,escorts:fleet.filter(ship=>ship.type!=='bajork'),elapsed:0};
 PY=Math.max(PY,WAYFARER_BARRIER_Y+FLEET_LINE_CLEARANCE);
 state.mode='cutscene';clearFlightInput();state.player.torpedoQueued=0;
 state.shots=[];state.beams=[];state.traces=[];state.forwardBeam=null;
 syncAmbushSiren();
 tone('enemyCharge');
 hud();
}
function updateBajorkEntrance(dt){
 const intro=state.bajorkIntro;
 intro.elapsed=Math.min(BAJORK_ENTRANCE_TIME,intro.elapsed+dt);
 const progress=intro.elapsed/BAJORK_ENTRANCE_TIME;
 const travel=1-(1-Math.min(1,progress/0.82))**2;
 intro.flagship.y=BAJORK_ENTRANCE_START+(BAJORK_ENTRANCE_END-BAJORK_ENTRANCE_START)*travel;
 if(progress===1&&!showStory('bajork',true))releaseBajorkFleet();
}
function releaseBajorkFleet(){
 const intro=state.bajorkIntro;
 if(!intro)return;
 state.bajorkIntro=null;state.mode='playing';
 intro.escorts.forEach((ship,index)=>{
  const enemy=deployPatrolShip({...ship,delay:ship.delay+0.38+index*0.17});
  enemy.y=-15;enemy.commandEscort=ship.type==='corvette';enemy.bajorkSlot=ship.slot;
 });
 state.wayfarer={launchedAt:null,delivered:false};
 hud();
}
// Sector 14's third patrol is a self-contained mission. It ends before the
// existing halfway checkpoint, so a pre-mission save always replays it.
const COUNTERATTACK_SECTOR=14,COUNTERATTACK_PATROL=3,RETREAT_SECONDS=24;
const COUNTERATTACK_RULES={
 easy:{pursuers:4,waves:[6,8,10],shield:1100,hull:520,support:24},
 medium:{pursuers:5,waves:[8,10,12],shield:1000,hull:460,support:22},
 hard:{pursuers:6,waves:[10,13,16,18],shield:950,hull:420,support:20},
 q:{pursuers:7,waves:[12,15,18,21],shield:900,hull:400,support:19}
};
function counterattackRoster(count,wave,retreating=false){
 const light=['fighter','scout','swarm','fighter','raider','scout'];
 for(let i=0;i<count&&state.enemies.length<ENEMY_POPULATION_CAP;i++){
  const heavy=!retreating&&i>=count-2;
  const type=heavy?(i===count-1&&wave>=2?'cruiser':'gunship'):light[(i+wave)%light.length];
  const e=deployPatrolShip({type,x:W*(.10+.8*((i+wave*2)%count)/Math.max(1,count-1)),delay:Math.floor(i/3)*.85,backup:false});
  // Light attack craft make up most of the fleet; keep the time-limited pursuit readable.
  if(retreating){e.hp*=.8;e.hull=e.hp;e.maxShield*=.8;e.shield=e.maxShield;}
 }
}
function beginCounterattack(){
 const rules=COUNTERATTACK_RULES[state.difficulty];
 state.horde=null;state.crossfire=[];state.nextCrossfireAt=Infinity;clearRocks();state.condition=null;
 state.shots=[];state.beams=[];state.traces=[];state.forwardBeam=null;state.targetSalvo=null;state.disruptorBurst=null;state.barrage=null;state.ultimate=null;
 state.counterattack={phase:'retreat',start:state.time,wave:0,pursuit:1,station:{x:W/2,y:H-105,shield:rules.shield,maxShield:rules.shield,hull:rules.hull,maxHull:rules.hull,impacts:[],lastHit:-Infinity},allies:[],nextFire:0};
 counterattackRoster(rules.pursuers,0,true);
 syncAmbushSiren();
 showStory('counterattack-retreat');
}
function counterattackStationHit(shot,oldY){
 const phase=state.counterattack;if(phase?.phase!=='defend')return false;
 const station=phase.station,r=88+shot.r;
 if(Math.abs(shot.x-station.x)>r||Math.max(oldY,shot.y)<station.y-r||Math.min(oldY,shot.y)>station.y+r)return false;
 const dealt=Math.min(shot.damage,difficultyRules().maxHit*1.2);
 const absorbed=Math.min(station.shield,dealt);
 station.shield-=absorbed;station.hull=Math.max(0,station.hull-(dealt-absorbed));station.lastHit=state.time;
 station.impacts.push({angle:Math.atan2(shot.y-station.y,shot.x-station.x),life:.55});station.impacts=station.impacts.slice(-6);
 shot.life=0;burst(shot.x,shot.y,'#7cddff',5);return true;
}
function counterattackSupport(c,dt){
 const station=c.station;tickImpacts(station,dt);
 if(state.time-station.lastHit>3)station.shield=Math.min(station.maxShield,station.shield+dt*7);
 const guns=[...c.allies,station],rules=COUNTERATTACK_RULES[state.difficulty];
 for(const gun of guns){
  if(state.time<(gun.nextFire??0))continue;
  const target=state.enemies.filter(e=>e.hull>0&&e.arrival<=state.time&&e.y>30&&e.y<gun.y-30).sort((a,b)=>Math.hypot(a.x-gun.x,a.y-gun.y)-Math.hypot(b.x-gun.x,b.y-gun.y))[0];
  if(!target)continue;
  gun.nextFire=state.time+(gun===station?1.5:2.05);
  const power=rules.support*(gun===station?1.5:1);
  damage(target,power,target.x,target.y,'phaser');
  state.traces??=[];state.traces.push({kind:'targetPhaser',x:gun.x,y:gun.y-(gun===station?55:35),endX:target.x,endY:target.y,damage:power,side:'player',life:.24,duration:.24});
  tone('targetBeam');
 }
 // Assault craft periodically direct a visible volley at the station rather than the player.
 if(state.time<(c.nextFire??0)||!enemyShotRoom(3))return;
 const attacker=state.enemies.find(e=>e.hull>0&&e.arrival<=state.time&&e.y>50);
 if(!attacker)return;
 c.nextFire=state.time+(aggressiveMode()?1.65:2.4);
 const angle=Math.atan2(station.y-attacker.y,station.x-attacker.x);
 for(const offset of [-.10,0,.10]){
  const a=angle+offset,speed=235*difficultyRules().projectile;
  state.shots.push({x:attacker.x,y:attacker.y+15,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,r:7,damage:14*difficultyRules().damage,side:'enemy',kind:'plasma',life:8,source:'station-assault'});
 }
}
function updateCounterattack(dt){
 const c=state.counterattack;if(!c||state.player.hull<=0)return;
 const rules=COUNTERATTACK_RULES[state.difficulty];
 if(c.phase==='retreat'){
  const elapsed=state.time-c.start;
  while(c.pursuit<3&&elapsed>=c.pursuit*8){
   counterattackRoster(rules.pursuers,c.pursuit,true);c.pursuit++;
  }
  if(elapsed<RETREAT_SECONDS)return;
  c.phase='defend';c.wave=0;c.nextWaveAt=state.time+2;
  c.allies=[{x:W/2-190,y:H-200,nextFire:state.time+.3,label:'USS SENTINEL'},{x:W/2+190,y:H-200,nextFire:state.time+.7,label:'USS VIGILANT'}];
  PY=Math.min(PY,H-245);state.player.hull=Math.min(state.player.maxHull,state.player.hull+20);state.player.shield=Math.min(state.player.maxShield,state.player.shield+35);
  state.shots=state.shots.filter(s=>s.side==='player');state.beams=[];state.traces=[];state.forwardBeam=null;
  showStory('counterattack-station');
  return;
 }
 if(c.station.hull<=0){
  state.failureReason='Station Aegis was destroyed. Retry the counterattack from the sector checkpoint.';
  state.shots=[];state.beams=[];state.traces=[];clearFlightInput();showDefeat();return;
 }
 counterattackSupport(c,dt);
 if(state.enemies.some(e=>e.hull>0))return;
 if(c.wave>=rules.waves.length){
  state.counterattack=null;state.crossfire=[];state.nextCrossfireAt=state.time+3;
  state.horde=planAmbush();state.player.shield=Math.min(state.player.maxShield,state.player.shield+25);
  state.notice={text:'STATION AEGIS SECURED / HOSTILE COUNTERATTACK REPELLED',until:state.time+5};
  showStory('counterattack-victory');return;
 }
 if(c.nextWaveAt===null){c.nextWaveAt=state.time+3;return;}
 if(state.time<c.nextWaveAt)return;
 counterattackRoster(rules.waves[c.wave],c.wave);
 c.wave++;c.nextWaveAt=null;
 state.shots=state.shots.filter(s=>s.side==='player');state.beams=[];
 state.notice={text:'STATION DEFENSE / ASSAULT WAVE '+c.wave+' OF '+rules.waves.length,until:state.time+4};
 tone('enemyCharge');
}
function counterattackStatus(){
 const c=state.counterattack;if(!c)return '';
 if(c.phase==='retreat')return 'RETREAT / AFT WEAPONS ONLINE / STATION IN '+Math.max(0,Math.ceil(RETREAT_SECONDS-(state.time-c.start)))+'s';
 return 'DEFEND STATION AEGIS / WAVE '+c.wave+'/'+COUNTERATTACK_RULES[state.difficulty].waves.length+' / SHIELDS '+Math.ceil(100*c.station.shield/c.station.maxShield)+'% / HULL '+Math.ceil(100*c.station.hull/c.station.maxHull)+'%';
}
function paintCounterattack(){
 const c=state.counterattack;if(!c)return;
 const station=c.station;
 const progress=Math.min(1,(state.time-c.start)/RETREAT_SECONDS);
 const y=c.phase==='retreat'?station.y+(1-progress)*450:station.y;
 if(typeof paintRepairStation==='function'){ctx.save();ctx.translate(station.x,y);ctx.scale(.68,.68);paintRepairStation(ctx,0,0,state.time,false);ctx.restore();}
 else{ctx.fillStyle='#8aa9b9';ctx.fillRect(station.x-90,y-70,180,110);}
 if(c.phase==='defend'){
  ctx.save();ctx.translate(station.x,y);if(typeof paintShield==='function')paintShield(ctx,88,station.shield/station.maxShield,station.impacts,state.time);ctx.restore();
  paintShipMeters(station.x,y-125,170,station.hull/station.maxHull,station.shield/station.maxShield);
  for(const ally of c.allies){ctx.save();ctx.translate(ally.x,ally.y);if(typeof paintWayfarer==='function')paintWayfarer(ctx,{x:0,y:0,warpProgress:1,label:ally.label,delivered:true},state.time);else if(typeof paintShip==='function')paintShip(ctx,'player');else{ctx.fillStyle='#7abccb';ctx.fillRect(-15,-35,30,70);}ctx.restore();}
 }
 ctx.save();ctx.textAlign='center';ctx.fillStyle='#b8f5ff';ctx.font='bold 13px monospace';ctx.fillText('STATION AEGIS',station.x,y+72);
 ctx.font='bold 16px monospace';ctx.fillText(counterattackStatus(),W/2,55);ctx.restore();
}

function updateJourney(){
 if(state.counterattack)return;
 grantWeapons();
 captureSectorMidpoint();
 if(!state.journey&&!state.gate&&!state.pendingRefit&&state.enemies.length===0&&state.time>=state.quietUntil&&state.next<encounters.length&&state.distance>=encounters[state.next].at){
  state.station=null;captureCheckpoint();state.journey={index:state.next,nextWave:0,inCombat:false};state.next++;state.hadEnemies=true;
  state.horde=planAmbush();
  if(state.next===2)state.journey.wreck=createWreckfield();
  grantWeapons();
  if(showStory(`entry-${state.next}`))return;
 }
 const wave=nextPatrol();
 if(!wave||state.enemies.some(e=>e.hull>0)||state.distance<wave.at||state.time<state.quietUntil)return;
 // The first patrol is announced by an alien picket that has seen how crippled the ship is.
 if(state.rebuild&&state.next===1&&state.journey.nextWave===0&&!state.openingHailSent){state.openingHailSent=true;if(!showStory('opening-hail'))transmit('opening-hail','DRAZHI PICKET / ALL FREQUENCIES',storyCards['opening-hail'][2]);}
 // Patrol Commander Fez Gazar hails the ship just before the second patrol arrives.
 if(state.next===1&&state.journey.nextWave===1&&!state.gazarHailSent){state.gazarHailSent=true;if(!showStory('gazar-hail'))transmit('gazar-hail','PATROL COMMANDER FEZ GAZAR','USS Reckoning. You have cut down the picket ahead of me, and now you are in my lane. This is my patrol, and you have no business in this sector. Turn back now and I will log it as a navigation error. Push on, and I will have to log it as something else.');}
 if(state.mode!=='playing')return;
 let roster=patrolDeployment(wave);
 state.journey.nextWave++;state.journey.inCombat=true;state.sectorStarted=state.time;state.reinforcements=0;state.attackBudget=1;
 state.crossfire=[];state.nextCrossfireAt=state.time+2.5;
 state.nextSalvoAt=state.salvoReadyAt=state.time;
 if(state.next===COUNTERATTACK_SECTOR&&state.journey.nextWave===COUNTERATTACK_PATROL&&(!state.playtest||state.playtest==='counterattack')){beginCounterattack();return;}
 if(state.next===1&&state.journey.nextWave===4)transmit('bajork-intro','CAPTAIN BAJORK / QUARANTINE COMMAND','Your weapons will not change my orders, USS Reckoning. Sector 4 stays sealed.');
 if(state.next===3&&state.journey.nextWave===1)transmit('bajork-reminder','FLEET OPS','Bajork commands the next sector. Defeat him and Convoy One can leave.');
 if(wave.final){
  if(state.station?.beforeBajork)state.station=null;
  state.gate=createBlockade(state.next,encounters[state.journey.index].end);
  if(state.gate.fleetDefense||state.gate.boss){state.horde=null;syncAmbushSiren();}
  state.notice={text:'SECTOR END / BLOCKADE AND FINAL DEFENDERS AHEAD',until:state.time+3};
  if(state.gate.fleetDefense){
   startBajorkEntrance(roster);
   return;
  }
  if(state.gate.boss)transmit(`boss-${state.next}`,'TACTICAL',`${state.gate.boss.name}: ${state.gate.boss.role}. Destroy the escorts, then strike the exposed emitter.`);
  else transmit(`warden-${state.next}`,`BLOCKADE WARDEN / GATE ${String(state.next).padStart(2,'0')}`,BLOCKADE_WARDEN_HAILS[state.next],'warden');
 }
 else{
  const turrets=wave.ships.some(([type])=>type==='turret');
  state.notice={text:`SECTOR ${state.next} / PATROL ${state.journey.nextWave} OF ${encounters[state.journey.index].waves.length}${turrets?' / DEFENSE TURRETS':''}`,until:state.time+2.5};
 }
 if(wave.final){if(state.escortAlly)transmit('bajork-leaves','CAPTAIN BAJORK','This is as far as my hull will take me. Do not waste it, USS Reckoning.');endCondition();}
 else startCondition();
 const mini=wave.final?null:miniBossForWave();
 if(mini){
  roster=miniBossRoster(mini);
  state.horde=null;syncAmbushSiren();
  state.notice={text:`SECTOR ${state.next} / ${MINIBOSSES[mini].name}`,until:state.time+3};
 }
 const hazards=wave.final||mini?[]:hazardsForWave(state.next,state.journey.nextWave);
 hazards.forEach((type,i)=>roster.push({type,x:type==='courier'?60:W*(i?0.72:0.28),delay:1+i*1.5,backup:false}));
 assignScoutWing(roster.map(deployPatrolShip),state.next,state.journey.nextWave);
 for(const type of hazards)transmit(`hazard-${type}`,...HAZARD_HAILS[type]);
 if(mini)showStory(`mini-${mini}`);
}
function continueSector(){
 if(state.mode!=='lost')return false;
 if(state.bell)return bellLine.start(state.bell.slot,state.bell.index,state.difficulty);
 const checkpoint=state.checkpoint;
 if(checkpoint?.bajork)return restoreCheckpoint(checkpoint,state.time);
 if(state.playtest)return startPlaytest(state.playtest);
 if(!checkpoint){start();return true;}
 return restoreCheckpoint(checkpoint,state.time);
}
function restoreCheckpoint(checkpoint,time){
 const seen=checkpoint.storySeen??state.story?.seen,playtest=state.playtest;
 dialoguePlayer?.stop();PY=BASE_PY;const difficulty=checkpoint.difficulty;state=fresh(difficulty);
 if(seen)state.story={seen:new Set(seen)};
 state.time=time;state.mode='playing';state.distance=checkpoint.distance;state.next=checkpoint.index;state.kills=checkpoint.kills;state.supply=checkpoint.supply;state.upgrades=[...checkpoint.upgrades];
 state.player={...checkpoint.player,hull:checkpoint.player.maxHull,shield:checkpoint.player.maxShield,disruptorReadyAt:0,disruptorFlash:0,torpedoAmmo:TORPEDO_CAPACITY,torpedoRecharge:0,torpedoDelay:0,torpedoQueued:0,targetCooldown:0,spreadCooldown:0,quantumCooldown:0,lanceCooldown:0,barrageCooldown:0,lastHit:time-7,flash:0,vx:0,impacts:[]};state.unlocks=[...(checkpoint.unlocks||[])];state.quietUntil=time+0.5;state.checkpoint=checkpoint;
 if(checkpoint.midpoint)restoreSectorMidpoint(checkpoint);
 else if(checkpoint.bajork){state.playtest=playtest;restoreBajorkCheckpoint(checkpoint);}
 else if(checkpoint.index===0)startRebuild();
 clearFlightInput();ui.overlay.hidden=true;ui.choices.hidden=true;ui.continue.hidden=true;ui.continue.blur();ui.difficulty.value=difficulty;enableAudio();canvas.focus({preventScroll:true});hud();requestGameFrame();return true;
}
ui.continue.onclick=continueSector;
ui.save.onclick=savePatrol;
ui.load.onclick=()=>loadPatrol();
function showCampaignSlots(){
 if(state.mode==='briefing'&&document.getElementById('gameMode').value==='bell')return bellLine.slots();
 const panel=document.getElementById('campaignSlots');
 const visible=state.mode==='briefing'&&(document.getElementById('gameMode').value||'campaign')==='campaign';
 panel.hidden=!visible;ui.load.hidden=true;
 if(!visible)return;
 ui.start.hidden=true;
 for(const slot of SAVE_SLOTS){
  const save=readSavedPatrol(slot),progress=document.getElementById('slotProgress'+slot),checkpoint=document.getElementById('slotCheckpoint'+slot);
  const difficulty=document.getElementById('slotDifficulty'+slot),play=document.getElementById('slotPlay'+slot),remove=document.getElementById('slotDelete'+slot);
  progress.textContent=save?(save.difficulty==='q'?'Q':difficulties[save.difficulty].name)+' · Sector '+(save.index+1):'Empty';
  checkpoint.hidden=!save;
  checkpoint.textContent=save?(save.midpoint?'Halfway checkpoint':save.bajork?'Wayfarer arrival':'Sector entrance')+(Number.isFinite(save.savedAt)?' · '+new Date(save.savedAt).toLocaleDateString():''):'';
  difficulty.hidden=Boolean(save);remove.hidden=!save;
  if(!save&&!Object.hasOwn(difficulties,difficulty.value))difficulty.value=ui.difficulty.value||'medium';
  play.textContent=save?'Resume':'New campaign';
  play.onclick=()=>selectCampaignSlot(slot);
  remove.onclick=()=>deleteCampaignSlot(slot);
 }
}
function selectCampaignSlot(slot){
 if(state.mode!=='briefing'||(document.getElementById('gameMode').value||'campaign')!=='campaign'||!SAVE_SLOTS.includes(slot))return;
 if(readSavedPatrol(slot)){loadPatrol(slot);return;}
 activeSaveSlot=slot;
 ui.difficulty.value=document.getElementById('slotDifficulty'+slot).value||'medium';
 start();
}
function deleteCampaignSlot(slot){
 if(state.mode!=='briefing'||(document.getElementById('gameMode').value||'campaign')!=='campaign'||!SAVE_SLOTS.includes(slot)||!readSavedPatrol(slot))return;
 if(!window.confirm('Delete the saved campaign in Slot '+slot+'? This cannot be undone.'))return;
 try{window.localStorage.removeItem(saveSlotKey(slot));showCampaignSlots();}
 catch{showSaveStatus('The browser could not delete your checkpoint.');}
}
showCampaignSlots();
function offerUpgrades(){
 state.mode='upgrade';clearFlightInput();state.ultimate=null;state.forwardBeam=null;state.disruptorBurst=null;state.player.torpedoQueued=0;state.shots=[];soundstage?.setAmbience(false);
 state.moduleRefit=state.next%REFIT_INTERVAL===2;
 if(state.moduleRefit)state.offers=['salvageArmor','salvageYield','salvageBlast'];
 else{
 state.offers=[['lattice','capacitor'],weaponUnlocked('target')?['phaser','torpedo']:['torpedo'],['plating','armor']].map(pool=>pool[Math.floor(Math.random()*pool.length)]);
 }
 overlay(`Sector ${state.next} secured`,state.moduleRefit?'Choose a salvage module.':'Choose your refit.',state.moduleRefit?'Recovered parts are ready to install. Choose one module.':`Choose one upgrade. Routine service also repairs 15 hull, restores 20 shields, and boosts disruptor and phaser damage. ${state.next<encounters.length?'Next sector: stronger opposition.':'Final refit, then extraction.'}`,'');
 ui.start.hidden=true;ui.choices.hidden=false;ui.overlay.className='overlay refit';
 state.offers.forEach((id,i)=>{ui[`choice${i}`].textContent=`${i+1}. ${upgrades[id].name}\n${upgrades[id].description}`;});
 ui.choice0.focus({preventScroll:true});
}
function chooseUpgrade(index){
 if(state.mode!=='upgrade'||!Number.isInteger(index)||index<0||index>=state.offers.length)return false;
 const id=state.offers[index];upgrades[id].apply(state.player);
 if(!state.moduleRefit){state.player.hull=Math.min(state.player.maxHull,state.player.hull+15);state.player.shield=Math.min(state.player.maxShield,state.player.shield+20);state.player.phaserDamage+=0.5;}
 state.upgrades.push(id);state.offers=[];state.moduleRefit=false;
 state.mode='playing';state.quietUntil=state.time+(aggressiveMode()?1.5:3);clearFlightInput();ui.overlay.hidden=true;ui.choices.hidden=true;
 canvas.focus({preventScroll:true});updateAlarm();hud();tone('refitInstall');requestGameFrame();if(state.next===4)showStory('chapter-1');return true;
}
for(let i=0;i<3;i++)ui[`choice${i}`].onclick=()=>chooseUpgrade(i);
function pause(){if(state.mode==='playing'){dialoguePlayer?.pause();state.mode='paused';if(state.dogfight)dogfightMode.releaseControls();previousFrame=null;syncAmbushSiren();clearFlightInput();state.player.torpedoQueued=0;overlay('Conn suspended','Patrol paused','Your ship and all combat are paused.','Resume patrol');ui.save.hidden=Boolean(state.bell||state.playtest||state.arcade||state.dogfight)||(!state.journey&&!state.gate&&!encounters[state.next]);if(typeof mobileControls!=='undefined')mobileControls.sync();if(!ui.save.hidden){ui.save.textContent='Save checkpoint / Slot '+activeSaveSlot;showSaveStatus((state.journey||state.gate)&&state.midSectorCheckpoint?'Save resumes at the sector halfway point with a repaired ship.':state.checkpoint?.bajork?'Save resumes at the Wayfarer’s arrival with a repaired ship.':'Save resumes from the start of the sector with a repaired ship.');}}else if(state.mode==='paused'){state.mode='playing';if(soundOn){enableAudio();dialoguePlayer?.resume();}ui.overlay.hidden=true;canvas.focus({preventScroll:true});if(typeof mobileControls!=='undefined')mobileControls.sync();requestGameFrame();}}
ui.storySkip.onclick=dismissStory;
ui.start.onclick=()=>{if(state.mode==='story'){dismissStory();return;}if(state.mode==='upgrade')return;state.mode==='paused'?pause():['lost','won'].includes(state.mode)&&!state.arcade&&!state.dogfight&&!state.playtest?quitToMenu():start();ui.start.blur();};
ui.pause.onclick=()=>{pause();ui.pause.blur();};
ui.fullscreen.onclick=async()=>{
 ui.viewStatus.textContent='';
 try{
  if(window.patrolDesktop)await window.patrolDesktop.toggleFullscreen();
  else if(document.fullscreenElement===ui.gameShell)await document.exitFullscreen();
  else await ui.gameShell.requestFullscreen();
 }catch{
  ui.viewStatus.textContent='Fullscreen is unavailable. You can keep playing in this window.';
 }
 if(state.mode==='playing')canvas.focus({preventScroll:true});
};
function syncFullscreen(active){
 const wasActive=ui.fullscreen.getAttribute('aria-pressed')==='true';
 ui.fullscreen.setAttribute('aria-pressed',String(active));
 ui.fullscreen.textContent=active?'Exit fullscreen':'Fullscreen';
 if(wasActive&&!active&&state.mode==='playing')pause();
 if(active&&state.mode==='playing')canvas.focus({preventScroll:true});
 requestGameFrame();
}
document.addEventListener('fullscreenchange',()=>{
 syncFullscreen(document.fullscreenElement===ui.gameShell);
});
if(window.patrolDesktop){
 const updateDesktopFullscreen=active=>{
  ui.gameShell.classList.toggle('desktop-fullscreen',active);
  syncFullscreen(active);
 };
 window.patrolDesktop.onFullscreenChanged(updateDesktopFullscreen);
 window.patrolDesktop.getFullscreen().then(updateDesktopFullscreen).catch(()=>{});
}
ui.sound.onclick=()=>{soundOn=!soundOn;if(!soundOn&&state.bell)bellLine.stopVoice();if(soundOn)enableAudio();else{dialoguePlayer?.stop();stopMusic();}soundstage?.setMuted(!soundOn);syncAmbushSiren();ui.sound.textContent=`Sound: ${soundOn?'ON':'OFF'}`;ui.sound.blur();};
ui.music.onclick=()=>{musicOn=!musicOn;if(musicOn)enableAudio();else stopMusic();ui.music.textContent=`Music: ${musicOn?'ON':'OFF'}`;ui.music.blur();};
let localSoundtrackUrls=[];
const soundtrackInput=document.getElementById('soundtrackFiles');
document.getElementById('loadSoundtrack').onclick=()=>soundtrackInput.click();
soundtrackInput.onchange=()=>{
 const tracks=Array.from(soundtrackInput.files);
 if(!tracks.length)return;
 soundtrackInput.value='';
 stopMusic();
 for(const url of localSoundtrackUrls)URL.revokeObjectURL(url);
 localSoundtrackUrls=tracks.map(file=>URL.createObjectURL(file));
 recordedMusic=createRecordedPlaylist(localSoundtrackUrls);
 enableAudio();
 recordSoundtrackStatus();
};
function recordSoundtrackStatus(){
 const status=document.getElementById('soundtrackStatus');
 status.textContent='Local soundtrack loaded for this session.';
 recordedMusic.player.addEventListener('error',()=>{
  if(recordedMusic.failed)status.textContent='Local tracks could not play. Using the built-in score.';
 });
}
ui.musicVolume.oninput=()=>{musicVolume=Math.max(0,Math.min(1,Number(ui.musicVolume.value)/100));if(!musicVolume&&recordedMusic?.player)recordedMusic.player.volume=0;ui.musicLevel.textContent=`${Math.round(musicVolume*100)}%`;tickMusic();};
ui.engine.onclick=()=>{engineOn=!engineOn;if(!engineOn)soundstage?.setAmbience(false);ui.engine.textContent=`Engine: ${engineOn?'ON':'OFF'}`;ui.engine.blur();};
const movementKeys=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight']);
const flightKeys=new Set([...movementKeys,'Space','KeyE','KeyR','KeyQ','KeyF','KeyV','KeyX','KeyG','KeyC','KeyT']);
const specialKeys={KeyR:'target',KeyQ:'spread',KeyF:'quantum',KeyV:'barrage',KeyX:'lance'};
function handleKeyDown(e,inputKeys=keys){
 // The confirmation box handles its own keys, Escape included.
 if(ui.quitDialog?.open===true)return;
 if(e.defaultPrevented||e.isComposing||e.metaKey||e.ctrlKey||e.altKey)return;
 if(state.mode==='briefing'&&e.shiftKey&&e.code==='KeyD'&&!e.repeat){
  e.preventDefault();startObsidianEncounter();return;
 }
 if(e.code==='Escape'){
  if(!e.repeat&&!document.fullscreenElement&&ui.fullscreen.getAttribute('aria-pressed')!=='true')pause();
  return;
 }
 if(state.mode==='upgrade'){
  if(e.code==='Space')e.preventDefault();
  if(/^(Digit|Numpad)[123]$/.test(e.code)){
   e.preventDefault();
   if(!e.repeat)chooseUpgrade(Number(e.code.slice(-1))-1);
  }
  return;
 }
 if(e.target instanceof HTMLElement&&e.target.closest('button, input, select, textarea, a[href], [contenteditable]'))return;
 if(e.code==='KeyP'&&['playing','paused'].includes(state.mode)){
  e.preventDefault();
  if(!e.repeat)pause();
  return;
 }
 if(e.code==='KeyR'&&!e.repeat&&['lost','won'].includes(state.mode)){
  if(!state.arcade&&!state.dogfight&&!state.playtest)quitToMenu();else start();
  return;
 }
 if(state.dogfight){if(state.mode==='playing')dogfightMode.key(e,inputKeys===keys?undefined:inputKeys);return;}
 if(state.mode!=='playing'||!flightKeys.has(e.code))return;
 e.preventDefault();
 if(state.station?.docking)return;
 // Movement is shared across Campaign and Arcade; only weapon keys use ship loadouts.
 if(movementKeys.has(e.code)){inputKeys.add(e.code);return;}
 if(e.code==='KeyT'){
  if(!e.repeat)switchPrimary();
  return;
 }
 if(state.arcade){
  if(!e.repeat)arcadeMode.shoot(e.code==='Space'?'Space':e.code.slice(3));
  if(['Space','KeyE','KeyF','KeyX','KeyQ'].includes(e.code))inputKeys.add(e.code);
  return;
 }
 if(e.code==='KeyC'){if(!e.repeat)requestDock();return;}
 if(e.code!=='KeyR'&&e.code!=='KeyV'&&e.code!=='KeyG')inputKeys.add(e.code);
 if(e.repeat)return;
 if(e.code==='KeyG'){startUltimate();return;}
 if(e.code==='Space')updatePrimary(true);
 const weapon=specialKeys[e.code];
 if(weapon)specialWeapon(weapon);
 if(e.code==='KeyE'&&weaponUnlocked('torpedo')&&!torpedo()){
  const p=state.player;
  p.torpedoQueued=Math.min(p.torpedoAmmo,p.torpedoQueued+1);
 }
}
window.addEventListener('keydown',handleKeyDown);
window.addEventListener('keyup',e=>{
 if(state.mode==='upgrade'&&e.code==='Space')e.preventDefault();
 keys.delete(e.code);
});
window.addEventListener('blur',()=>{clearFlightInput();if(state.mode==='playing')pause();});
document.addEventListener('visibilitychange',()=>{
 if(state.bell)bellLine.syncVoice();
 if(document.hidden){
  dialoguePlayer?.pause();
  previousFrame=null;
  if(state.mode==='playing')pause();
 }else{
  if(soundOn&&state.mode==='story')dialoguePlayer?.resume();
  requestGameFrame();
 }
});
const ENEMY_RECHARGE_RULES={
 easy:{delay:10,fraction:0.01,cap:2},
 medium:{delay:9,fraction:0.015,cap:2.5},
 hard:{delay:8,fraction:0.0175,cap:3},
 q:{delay:7,fraction:0.02,cap:3.5}
};
function enemyRechargeProfile(type){
 return HEAVY_CRUISERS.has(type)||['cube','adapter','bajork'].includes(type)?ENEMY_RECHARGE_RULES[state.difficulty]:null;
}
function enemyShieldRecovery(maxShield,lastHit,dt,profile){
 const elapsed=Math.min(dt,Math.max(0,state.time-lastHit-profile.delay));
 return Math.min(profile.cap,maxShield*profile.fraction)*elapsed;
}
function updateEnemyShield(enemy,dt){
 enemy.shieldRecharging=false;
 const profile=enemy.shieldRecharge;
 if(!profile||enemy.shieldGeneratorOffline||enemy.hull<=0||enemy.arrival>state.time||enemy.y<45)return;
 if(enemy.shield<=0){enemy.shieldGeneratorOffline=true;return;}
 if(enemy.shield>=enemy.maxShield)return;
 // Only count the portion of this frame after arrival and the last-hit delay.
 const amount=enemyShieldRecovery(enemy.maxShield,Math.max(enemy.lastShieldHit,enemy.arrival),dt,profile);
 if(amount<=0)return;
 enemy.shield=Math.min(enemy.maxShield,enemy.shield+amount);enemy.shieldRecharging=true;
}
function spawn(type,x,sector=Math.max(1,state.next)){
 // Slower per-sector growth fits six refits over the longer 24-sector campaign.
 const s=type==='bajork'?BAJORK:MINIBOSSES[type]??HAZARD_SHIPS[type]??ELITE_SHIPS[type]??VETERAN_SHIPS[type]??{scout:{hp:34,r:23,speed:100,interval:2,damage:8},raider:{hp:78,r:34,speed:60,interval:2.5,damage:12},cruiser:{hp:210,r:52,speed:35,interval:3.2,damage:14},lancer:{hp:65,r:30,speed:65,interval:4.8,damage:23},bomber:{hp:110,r:40,speed:45,interval:3.8,damage:24},swarm:{hp:22,r:18,speed:140,interval:1.6,damage:6},fighter:{hp:12,r:16,speed:200,interval:3.5,damage:4},gunship:{hp:76,r:34,speed:115,interval:3.6,damage:17},corvette:{hp:90,r:38,speed:86,interval:4.6,damage:20},skirmisher:{hp:39,r:28,speed:104,interval:3.25,damage:8},turret:{hp:94,r:39,speed:137,interval:3.6,damage:18},cube:{hp:300,r:85,speed:28,interval:4.5,damage:24},sphere:{hp:42,r:21,speed:110,interval:2.2,damage:9}}[type],rank=(sector-1)*0.25,d=difficultyRules();
 const borgTier=Math.floor((sector-1)/6);
 const borgHull=type==='cube'?1.12+borgTier*0.075:type==='sphere'?1.06+borgTier*0.04:1;
 const baseHull=s.hp*ENEMY_DURABILITY_MULTIPLIER*borgHull;
 const hp=baseHull*d.hull*(1+rank*d.hullGrowth)*(type==='cube'&&state.difficulty==='q'?0.8:1);
 const heavyCruiser=HEAVY_CRUISERS.has(type);
 const shieldSize=heavyCruiser||type==='bajork'||type==='cube'?4:Object.hasOwn(MINIBOSSES,type)?1.5:1;
 const maxShield=baseHull*0.45*(s.shieldScale??1)*ENEMY_SHIELD_MULTIPLIER*d.shield*(1+rank*d.shieldGrowth)*shieldSize;
 const threshold=state.difficulty==='q'?2:state.difficulty==='hard'?4:state.difficulty==='medium'?8:12;
 const veteranLayer=type==='buckler'&&sector>=threshold;
 const layered=type==='cube'||type==='adapter'||(Object.hasOwn(ELITE_SHIPS,type)&&sector>=threshold)||veteranLayer||(type==='cruiser'&&sector>=threshold)||(type==='bomber'&&sector>=threshold+6);
 const maxSecondaryShield=layered?maxShield*(veteranLayer?0.55:1)*(state.difficulty==='q'?0.85:state.difficulty==='hard'?0.8:state.difficulty==='medium'?0.65:0.5):0;
 state.enemies.push({...s,type,sector,hp,damage:s.damage*d.damage*(1+rank*d.damageGrowth)*(heavyCruiser?1.18:1)*(type==='cube'?1.06+borgTier*0.04:type==='sphere'?1.04+borgTier*0.025:1),interval:s.interval*d.interval*0.9*(heavyCruiser?0.8:1)/(1+rank*d.cadenceGrowth),x,base:x,y:-80,hull:hp,shield:maxShield,maxShield,secondaryShield:maxSecondaryShield,maxSecondaryShield,shieldRecharge:enemyRechargeProfile(type),lastShieldHit:state.time,fire:type==='turret'?(x<W/2?2.2:2.8):type==='fighter'?2+Math.abs(x-W/2)*0.008:2,flash:0,impacts:[],arrival:state.time});
}
function hasPatrolShips(){return state.enemies.some(e=>e.hull>0&&!e.ambusher);}
function reinforcementCountdown(){if(state.arcade)return arcadeMode.distressCountdown();if(state.counterattack)return null;const d=difficultyRules();return !state.respawnsSuppressed&&!miniBossAlive()&&!openingPatrolActive()&&state.hadEnemies&&hasPatrolShips()&&state.reinforcements<d.reinforceLimit?Math.max(0,d.reinforceAfter+state.reinforcements*d.reinforceEvery-(state.time-state.sectorStarted)):null;}
function reinforce(){
 if(state.bell)return;
 if(state.arcade)return; // Arcade independently processes both enemy-event timers.
 if(reinforcementCountdown()!==0||state.enemies.length>=ENEMY_POPULATION_CAP)return;
 const size=difficultyRules().reinforceSize,progress=size*ENEMY_FLEET_GROWTH;
 // Carry fractional growth into the next reinforcement wave.
 const bonus=Math.round((state.reinforcements+1)*progress)-Math.round(state.reinforcements*progress);
 const count=Math.min(size+bonus,ENEMY_POPULATION_CAP-state.enemies.length);
 for(let i=0;i<count;i++){spawn(['swarm','scout','raider','lancer'][(state.reinforcements+i)%4],(110+(i+state.reinforcements*2)*137%580)*W/800,state.next);const e=state.enemies.at(-1);e.arrival=state.time+i*0.5;e.hp*=0.8;e.hull=e.hp;e.maxShield*=0.8;e.shield=e.maxShield;e.damage*=0.85;}
 state.reinforcements++;
}
function ambushWarning(){
 if(state.arcade?.nextWaveAt!=null||(state.arcade&&state.horde?.waitingForRoom))return null;
 const h=state.horde;
 return state.mode==='playing'&&h&&!h.done&&h.nextGroup===0&&h.at-state.time<=AMBUSH_WARNING_TIME?h:null;
}
function syncAmbushSiren(){soundstage?.setAmbushSiren(Boolean(soundOn&&ambushWarning()));}
function ambushGroups(escortCount,sector){
 const leader=sector<6?'gunship':sector<12?'bomber':'cruiser';
 const bonus=Math.round((escortCount+1+2*fighterLine.length)*ENEMY_FLEET_GROWTH);
 const escorts=Array.from({length:escortCount+bonus},(_,i)=>[
  [i%4===3?'raider':'swarm',(90+(i*83)%620)/800]
 ]);
 const wings=[0,0.32].map(offset=>fighterLine.map(([type,x])=>[type,x*0.68+offset]));
 const split=Math.ceil(escorts.length/2);
 return [[[leader,0.5]],wings[0],...escorts.slice(0,split),wings[1],...escorts.slice(split)];
}
function ambushShipsRemaining(h){return h.groups.slice(h.nextGroup).reduce((n,group)=>n+group.length,0);}
function updateHorde(){
 if(state.bell)return;
 if(state.arcade)return; // Arcade uses the shared warning but owns its recurring ambush schedule.
 const h=state.horde;
 // Hold the first ambush back until the opening patrols are cleared.
 if(h&&state.next===1&&state.journey&&!state.gate&&state.journey.nextWave<=OPENING_RAMP.length)h.at=Math.max(h.at,state.time+12);
 if(!h||h.done||state.time<h.at)return;
 const started=h.nextGroup>0;
 let room=ENEMY_POPULATION_CAP-state.enemies.length,delay=0;
 while(h.nextGroup<h.groups.length){
  const group=h.groups[h.nextGroup];
  // Wait for the whole squadron so it enters and maneuvers together.
  if(group.length>room)break;
  for(const [type,x] of group){
   spawn(type,x*W,state.next);
   const e=state.enemies.at(-1);
   e.arrival=state.time+delay;e.ambusher=true;
   if(h.nextGroup>0&&type!=='fighter'){
    e.hp*=0.55;e.hull=e.hp;e.maxShield*=0.5;e.shield=e.maxShield;e.damage*=0.75;
   }
  }
  room-=group.length;delay+=0.35;h.nextGroup++;
 }
 if(!started&&h.nextGroup>0){
  if(state.journey)state.journey.inCombat=true;
  state.notice={text:'ENEMY AMBUSH / HOSTILES ARRIVING',until:state.time+2.5};
 }
 if(h.nextGroup<h.groups.length){h.at=state.time+1;return;}
 h.wavesLeft--;
 h.done=h.wavesLeft<=0;
 if(!h.done){
  const early=state.next<6,mid=state.next<12,q=state.difficulty==='q',hard=state.difficulty==='hard';
  const escorts=(q?(early?4:mid?7:10):hard?(early?3:mid?5:7):3)+Math.floor(Math.random()*3);
  h.at=state.time+(early?28:q?20:hard?24:28)+Math.random()*4;
  h.groups=ambushGroups(2*escorts+2,state.next);
  h.nextGroup=0;
 }
}
let WRECK_LEFT=65,WRECK_RIGHT=635;const WRECK_HALF_HEIGHT=24;
function createWreckfield(){
 return {at:encounters[1].waves[1].at+520,hp:135,maxHp:135};
}
function wreckY(wreck){return BASE_PY-(wreck.at-state.distance);}
function wreckInLane(wreck,x){return x>WRECK_LEFT&&x<WRECK_RIGHT&&wreck.hp>0;}
function hitWreckfield(shot,oldY){
 const wreck=state.journey?.wreck;
 if(!wreck||!wreckInLane(wreck,shot.x))return false;
 const y=wreckY(wreck);
 if(Math.min(oldY,shot.y)-shot.r>y+WRECK_HALF_HEIGHT||Math.max(oldY,shot.y)+shot.r<y-WRECK_HALF_HEIGHT)return false;
 if(shot.side==='player')damageWreckfield(wreck,shot.x,y,shot.damage);
 return true;
}
function damageWreckfield(wreck,x,y,amount){
 wreck.hp=Math.max(0,wreck.hp-amount);
 burst(x,y,'#e7a86b',wreck.hp===0?26:4);
 if(wreck.hp===0){
  const salvaged=dropShieldPickup({x,y,kind:'wreckShield',amount:25});
  state.notice={text:salvaged?'SHORTCUT CLEARED / SALVAGED SHIELDS AHEAD':'SHORTCUT CLEARED',until:state.time+3};
  tone('breach');
 }
}
function gateY(){return state.gate?BASE_PY-(state.gate.at-state.distance):0;}
function gateLocked(){return Boolean(state.gate?.fleetDefense)||(state.hadEnemies&&hasPatrolShips());}
function gateStandOff(){return gateLocked()?300:blockadeRules().standOff;}
function blockadeRules(sector=state.gate?.sector??Math.max(1,state.next)){
 const profiles={
  easy:{hull:460,growth:20,firstVolley:1.2,interval:2.25,speed:225,damage:7,fan:[-0.24,0,0.24],lead:0,heavyInterval:0},
  medium:{hull:750,growth:34,firstVolley:0.95,interval:1.55,speed:260,damage:9,fan:[-0.32,-0.16,0,0.16,0.32],lead:0.18,heavyInterval:sector>=6?5.2:0,heavyStart:3.6,charge:1.2,heavySpeed:145,heavyDamage:18,heavyFan:[-0.18,0,0.18]},
  hard:{hull:1080,growth:44,firstVolley:0.82,interval:1.15,speed:290,damage:11,fan:[-0.42,-0.28,-0.14,0,0.14,0.28,0.42],lead:0.28,heavyInterval:3.9,heavyStart:2.7,charge:1.05,heavySpeed:167,heavyDamage:22,heavyFan:[-0.2,0,0.2]},
  q:{hull:1420,growth:60,firstVolley:0.72,interval:0.88,speed:315,damage:13,fan:[-0.52,-0.39,-0.26,-0.13,0,0.13,0.26,0.39,0.52],lead:0.36,heavyInterval:3.2,heavyStart:2.2,charge:0.95,heavySpeed:190,heavyDamage:26,heavyFan:[-0.28,-0.14,0,0.14,0.28]}
 };
 const profile=profiles[state.difficulty];
 const openingQ=state.difficulty==='q'&&sector===1;
 const fan=openingQ?[-0.36,-0.24,-0.12,0,0.12,0.24,0.36]:profile.fan;
 return{...profile,fan,firstVolley:openingQ?1:profile.firstVolley,interval:openingQ?1.25:profile.interval,
  alternatePorts:openingQ,maxHp:Math.round((profile.hull+profile.growth*sector)*BLOCKADE_HULL_MULTIPLIER),standOff:180};
}
const CAMPAIGN_BOSSES={
 7:{name:'THE BASTION',role:'Commander Rell / heavy siege ship',card:'boss-bastion',sprite:'dreadnought',pattern:'pulse',shieldFraction:.38,hpScale:1.12,recoveryScale:.87,fireScale:1.08},
 15:{name:'THE HARBINGER',role:'Captain Neral / twin battery command ship',card:'boss-harbinger',sprite:'cruiser',pattern:'crossfire',shieldFraction:.5,hpScale:1.12,recoveryScale:.92,fireScale:1.04},
 23:{name:'THE CUSTODIAN',role:'Autonomous quarantine command ship',card:'boss-custodian',sprite:'cube',pattern:'cycle',shieldFraction:.45,hpScale:1.15,recoveryScale:.85,fireScale:1.08},

 8:{name:'WARDEN SABLE',role:'Relay guardian holding the convoy flight plans',card:'sable',sprite:'turret',pattern:'sweep'},
 12:{name:'BORG UPLINK',role:'Signal targeting the civilian convoys',card:'relay',sprite:'cube',pattern:'pulse'},
 16:{name:'ADMIRAL VENN',role:'Quarantine architect refusing to open the crossing',card:'venn',sprite:'cruiser',pattern:'crossfire'},
 20:{name:'SABLE ASSIMILATED',role:'The network’s prisoner holding the quarantine grid',card:'sable-return',sprite:'turret',pattern:'cycle'},
 24:{name:'HALCYON CORE',role:'Borg controller sealing the last escape route',card:'core',sprite:'cube',pattern:'cycle'}
};
function createBlockade(sector,at){
 const rules=blockadeRules(sector);
 const profile=CAMPAIGN_BOSSES[sector];
 const boss=profile?{...profile,phase:'approach',port:W*0.26,remaining:0}:null;
 const maxHp=Math.round(rules.maxHp*(boss?.hpScale??1));
 if(boss?.sprite==='cruiser'||boss?.shieldFraction){
  boss.maxShield=Math.round(maxHp*(boss.shieldFraction??0.45));
  boss.shield=boss.maxShield;
  boss.lastShieldHit=state.time;
 }
 return{at,sector,hp:maxHp,maxHp,armor:BLOCKADE_ARMOR_PER_HIT,boss,fleetDefense:sector===4,flash:0,fire:rules.firstVolley,secondaryFire:rules.heavyStart??0,heavyCharge:null,volleys:0,active:false,muzzleFlash:0,nextPort:rules.alternatePorts?210:null,lastVolleyPort:null};
}
function bossPattern(gate){
 if(gate.boss.pattern!=='cycle')return gate.boss.pattern;
 const fraction=gate.hp/gate.maxHp;
 return fraction>0.66?'sweep':fraction>0.33?'pulse':'crossfire';
}
function chargeBoss(gate,duration){
 const boss=gate.boss,pattern=bossPattern(gate);
 boss.phase='charge';boss.remaining=duration;boss.attack=pattern;
 boss.aimX=Math.max(65,Math.min(W-65,state.player.x+(aggressiveMode()?(state.player.vx??0)*0.25:0)));
 tone('enemyCharge');
}
function bossBatteries(boss){
 if(boss.attack==='crossfire')return[boss.port,W-boss.port];
 if(boss.attack==='pulse')return[W/2];
 return[boss.port];
}
function bossAimX(boss,x){
 return boss.attack==='sweep'?(x<W/2?W*0.35:W*0.65):boss.aimX;
}
const BOSS_TAUNTS={
 8:['WARDEN SABLE','You fly well. That is exactly what worries me. The system is taking notes.','sable'],
 16:['ADMIRAL VENN','Shields failing. Why are my own batteries refusing my orders?','venn'],
 20:['WARDEN SABLE','I can feel it letting go. Do not stop now.','sableBorg'],
 24:['HALCYON CORE','RESISTANCE HAS BEEN RECORDED. RESISTANCE WILL BE REPEATED AGAINST YOU.','echo']
};
function updateBossEvents(gate){
 const fraction=gate.hp/gate.maxHp,taunt=BOSS_TAUNTS[gate.sector];
 if(taunt&&fraction<=0.7)transmit(`taunt-${gate.sector}`,...taunt);
 if(gate.sector===24&&fraction<=0.5&&!gate.allies){
  gate.allies=true;
  state.escortAlly={x:W-120,y:H+90,fire:1};
  state.player.shield=state.player.maxShield;
  showStory('core-allies');
 }
}
function updateCampaignBoss(gate,dt){
 const boss=gate.boss;
 if(!gate.active){
  if(showStory(boss.card))return;
  gate.active=true;
  chargeBoss(gate,1.25);
  return;
 }
 updateBossEvents(gate);
 if(state.mode!=='playing')return;
 if(boss.shield>0&&boss.phase!=='recovery'){
  boss.shield=Math.min(boss.maxShield,boss.shield+enemyShieldRecovery(boss.maxShield,boss.lastShieldHit,dt,ENEMY_RECHARGE_RULES[state.difficulty]));
 }
 boss.remaining=Math.max(0,boss.remaining-dt);
 if(boss.remaining>0)return;
 if(boss.phase==='recovery'){
  boss.port=W-boss.port;
  chargeBoss(gate,gate.overdrive?0.8:1.05);
  return;
 }
 const d=difficultyRules(),hard=aggressiveMode(),easy=state.difficulty==='easy';
 const spread=easy?[-0.32,-0.16,0,0.16,0.32]:hard?[-0.44,-0.33,-0.22,-0.11,0,0.11,0.22,0.33,0.44]:[-0.39,-0.26,-0.13,0,0.13,0.26,0.39];
 const batteries=bossBatteries(boss);
 const offsets=boss.attack==='crossfire'?[spread.filter((_,i)=>i%2===0),[-0.26,0,0.26]]:
  [boss.attack==='pulse'?(hard?[-0.21,0,0.21]:[0]):spread];
 const rounds=offsets.reduce((total,fan)=>total+fan.length,0);
 if(!enemyShotRoom(rounds))return;
 const y=gateY()+52;
 for(const [index,x] of batteries.entries()){
  const slow=boss.attack==='sweep'||boss.attack==='pulse'||index===1;
  const baseSpeed=(slow?180:275)*d.projectile;
  const aim=Math.atan2(PY-y,bossAimX(boss,x)-x);
  for(const offset of offsets[index]){
   const angle=aim+offset;
   state.shots.push({x,y,vx:Math.cos(angle)*baseSpeed,vy:Math.sin(angle)*baseSpeed,r:slow?9:6,
    damage:(slow?18:14)*d.damage*BLOCKADE_DAMAGE_SCALE*(boss.maxShield?1.22:1)*(boss.fireScale??1),side:'enemy',kind:slow?'siegePlasma':'disruptor',life:6,source:'campaignBoss'});
  }
 }
 boss.phase='recovery';boss.remaining=(hard?2.8:3.35)*(boss.maxShield?0.82:1)*(boss.recoveryScale??1);
 tone(boss.attack==='cannon'?'turretShell':'enemyPlasma');
}
function updateBlockade(dt){
 const gate=state.gate;if(!gate||gateLocked()||!Number.isFinite(gate.fire))return;
 gate.fieldDroppedAt??=state.time;
 if(gateY()<-60)return;
 if(gate.boss){updateCampaignBoss(gate,dt);return;}
 const rules=blockadeRules(),d=difficultyRules();
 if(!gate.active){gate.active=true;gate.secondaryFire??=rules.heavyStart??0;state.notice={text:'BLOCKADE EXPOSED / WEAPONS ONLINE',until:state.time+2};tone('enemyCharge');}
 gate.muzzleFlash=Math.max(0,(gate.muzzleFlash||0)-dt);gate.fire-=dt;
 if(gate.fire<=0){
  const ports=gate.nextPort?[gate.nextPort]:[210,590];
  const rounds=rules.fan.length*ports.length;
  // Defer a complete volley instead of exceeding the projectile cap or clipping its pattern.
  if(enemyShotRoom(rounds)){
   const aimX=Math.max(48,Math.min(W-48,state.player.x+(state.player.vx||0)*rules.lead));
   const bias=aggressiveMode()?((gate.volleys||0)%2?0.045:-0.045):0;
   for(const port of ports){
    const x=port*W/800,y=gateY()+60,angle=Math.atan2(PY-y,aimX-x),speed=rules.speed*d.projectile;
    for(const offset of rules.fan)state.shots.push({x,y,vx:Math.cos(angle+offset+bias)*speed,vy:Math.sin(angle+offset+bias)*speed,r:5,damage:rules.damage*d.damage*BLOCKADE_DAMAGE_SCALE,side:'enemy',kind:'disruptor',life:6,source:'blockade'});
   }
   gate.lastVolleyPort=gate.nextPort;
   if(gate.nextPort)gate.nextPort=gate.nextPort===210?590:210;
   gate.volleys=(gate.volleys||0)+1;gate.muzzleFlash=0.14;gate.fire=rules.interval*(gate.overdrive?0.8:1);tone('enemyBolt');
  }else gate.fire=0.2;
 }
 if(!rules.heavyInterval)return;
 if(gate.heavyCharge){
  gate.heavyCharge.remaining=Math.max(0,gate.heavyCharge.remaining-dt);
  if(gate.heavyCharge.remaining===0&&enemyShotRoom(rules.heavyFan.length)){
   const x=W/2,y=gateY()+58,angle=Math.atan2(gate.heavyCharge.aimY-y,gate.heavyCharge.aimX-x),speed=rules.heavySpeed*d.projectile;
   for(const offset of rules.heavyFan)state.shots.push({x,y,vx:Math.cos(angle+offset)*speed,vy:Math.sin(angle+offset)*speed,r:9,damage:rules.heavyDamage*d.damage*BLOCKADE_DAMAGE_SCALE,side:'enemy',kind:'siegePlasma',life:8,source:'blockade'});
   gate.heavyCharge=null;gate.secondaryFire=rules.heavyInterval;tone('enemyPlasma');
  }
 }else{
  gate.secondaryFire-=dt;
  if(gate.secondaryFire<=0){gate.heavyCharge={remaining:rules.charge,duration:rules.charge,aimX:Math.max(48,Math.min(W-48,state.player.x+(state.player.vx||0)*rules.lead)),aimY:PY};tone('enemyCharge');}
 }
}
function planAmbush(){
 const q=state.difficulty==='q',hard=state.difficulty==='hard',early=state.next<6,mid=state.next<12;
 const delay=q?(early?28:mid?22:14):hard?(early?32:mid?26:20):state.difficulty==='easy'?52:38;
 const wavesLeft=q?(early?2:mid?3:5):hard?(early?1:mid?2:4):early||state.difficulty==='easy'?1:2;
 return{at:state.time+delay+Math.random()*4,groups:ambushGroups(early?10:mid?12:16,state.next),nextGroup:0,wavesLeft,done:false};
}
function hitGate(amount,x,y){
 const gate=state.gate;
 if(!gate)return;
 if(gateLocked()){gate.fieldHit={x,time:state.time};burst(x,y,'#a9d9e5',4);if(state.time>=state.impactSoundAt){tone('enemyShield');state.impactSoundAt=state.time+0.1;}return;}
 if(gate.active&&gate.boss?.phase==='charge'){
  const boss=gate.boss;
  if(boss.shield===undefined||boss.shield>0){
   gate.fieldHit={x,time:state.time};burst(x,y,'#82c7ef',3);
   if(boss.shield===undefined)return;
   const absorbed=Math.min(amount,boss.shield);
   boss.shield-=absorbed;amount-=absorbed;boss.lastShieldHit=state.time;
   if(amount<=0)return;
  }
 }
 const absorbed=Math.min(gate.armor??0,amount*BLOCKADE_ARMOR_RATE);
 gate.hp=Math.max(0,gate.hp-(amount-absorbed)*(gate.boss?.phase==='recovery'?1.25:1));gate.flash=0.18;burst(x,y,'#a9d9e5',4);
 if(gate.hp>0&&gate.hp<=gate.maxHp*0.4)gate.overdrive=true;
 if(state.time>=state.impactSoundAt){tone('barrierHit');state.impactSoundAt=state.time+0.055;}
 if(gate.hp===0)breachBlockade(gate);
}
function breachBlockade(gate){
 const {sector,at}=gate,y=gateY();
 const wayfarerDelivered=gate.fleetDefense&&Number.isFinite(gate.fleetLaneUntil);
 burst(W/2,y,'#efc79b',28);tone('breach');
 for(const shot of state.shots)if(shot.side==='enemy')shot.life=0;
 state.notice={text:gate.fleetDefense?'COMMAND FLEET DEFEATED / QUARANTINE GATE OPEN':'BLOCKADE BREACHED / HOSTILE PROJECTILES DISPERSED',until:state.time+3};
 dropShieldPickup({x:W/2,y,amount:25});state.gate=null;state.horde=null;if(state.escortAlly)state.escortAlly.leaving=true;
 if(!wayfarerDelivered)state.wayfarer=null;
 if(state.journey){
  state.journey=null;placeRepairStation(sector,at);recordMissionBreach(sector);
  state.pendingRefit=state.next%2===0;state.quietUntil=state.time+(aggressiveMode()?1.5:3);
 }
 if(wayfarerDelivered&&!showStory('davis-exit',true)&&state.wayfarer)startWayfarerDeparture();
}
function projectileOverlaps(shot,x,y,radius){
 const dx=shot.x-x,dy=shot.y-y;
 if(shot.halfGrid){const gap=Math.max(0,Math.abs(dx)-shot.halfGrid);return gap*gap+dy*dy<radius*radius;}
 return dx*dx+dy*dy<radius*radius;
}
function burst(x,y,color,n=15){for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,v=30+Math.random()*140;state.particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:0.4+Math.random()*0.5,color});}}
function dropShieldPickup(pickup){
 if(!shieldsOnline())return false;
 if(state.arcade&&state.pickups.filter(p=>p.kind!=='hull'&&!p.used&&p.y<=H+30).length>=ARCADE_SHIELD_PICKUP_CAP[state.difficulty])return false;
 state.pickups.push(pickup);
 return true;
}
function dropShieldSalvage(enemy){
 if(['scout','swarm','sphere','fighter','dreadnought'].includes(enemy.type)||Math.random()>=(state.arcade?ARCADE_SHIELD_DROP_CHANCE:SHIELD_DROP_CHANCE)[state.difficulty])return;
 dropShieldPickup({x:enemy.x,y:enemy.y,amount:enemy.type==='cruiser'||enemy.type==='cube'?55:25});
}
function dropHullSalvage(enemy){
 if(state.player.hull<=0||(state.repairDrops??0)>=2)return;
 const eligible=['cruiser','bomber','gunship','corvette','turret','cube'].includes(enemy.type)||Object.hasOwn(ELITE_SHIPS,enemy.type)||Object.hasOwn(VETERAN_SHIPS,enemy.type);
 if(!eligible||Math.random()>=(enemy.type==='cube'?0.5:0.06))return;
 state.repairDrops=(state.repairDrops??0)+1;
 state.pickups.push({x:enemy.x,y:enemy.y,kind:'hull',amount:enemy.type==='cube'?20:15});
}
function damage(target,n,hitX=target.x,hitY=target===state.player?PY-45:target.y+30,weapon,continuing=false,cubeDamage){
 if(n<=0)return;
 if(target.riftKind==='bastion'&&target.openUntil>state.time)n*=1.4;
 if(target.riftKind==='shade'&&target.cloakUntil>state.time)n*=.55;
 if(target.bellHull==='listener'&&state.enemies.some(e=>e.bellHull==='anchor'&&e.hull>0)){target.flash=.12;return;}
 if(target===state.player){if(state.time-(target.lastDamageAt??-Infinity)<difficultyRules().hitGrace)return;target.lastDamageAt=state.time;n*=target.damageFactor;
 if(state.arcade?.armor>state.time)n*=.35;
 if(weapon==='shieldBreaker')n+=Math.min(n*0.35,Math.max(0,target.shield-n));}
 if(weapon&&(target.type==='adapter'||(target.type==='cube'&&target.sector>=12))&&(target.shield+target.secondaryShield)>0){
  if(target.adaptation?.weapon!==weapon)target.adaptation={weapon,hits:0};
  if(!continuing)target.adaptation.hits=Math.min(4,target.adaptation.hits+1);
  if(target.adaptation.hits>=3)n*=target.type==='cube'?0.78:0.74;
 }
 if(target.bulwark>0)n*=1-ANVIL_BULWARK_REDUCTION;
 if(cubeDamage&&target.type==='cube'){
  // One Overload can strip most of a fresh cube's shields. Earlier damage still counts.
  const shieldCapacity=target.maxShield+(target.maxSecondaryShield||0);
  const dealt=cubeDamage.get(target)??0;
  n=Math.min(n,Math.max(0,shieldCapacity*OVERLOAD_CUBE_SHIELD_SHARE-dealt));
  if(n<=0)return;
  cubeDamage.set(target,dealt+n);
 }
 const beforeHull=target.hull;
 const outer=Math.min(target.shield,n);target.shield-=outer;const inner=Math.min(target.secondaryShield||0,n-outer);if(target.secondaryShield!==undefined)target.secondaryShield-=inner;
 const absorbed=outer+inner;
 if(absorbed>0&&target.shield<=0&&!target.secondaryShield&&target.attackAim){
  finishAttackRun(target);
  target.fire=Math.max(target.fire,1.35);
 }
 target.hull=Math.max(0,target.hull-(n-absorbed)*(1-(target.armor??0)));target.flash=0.3;
 if(target===state.player&&target.hull<WAYFARER_RESCUE_MIN_HULL&&wayfarerRescuePending())target.hull=Math.min(beforeHull,WAYFARER_RESCUE_MIN_HULL);
 if(target===state.player&&target.hull<beforeHull)state.sectorHullDamaged=true;
 if(weapon&&n>0&&state.next===3&&target!==state.player)target.nebulaRevealUntil=state.time+NEBULA_HIT_REVEAL_TIME;
 if(absorbed>0){target.impacts??=[];target.impacts.push({angle:Math.atan2(hitY-(target===state.player?PY:target.y),hitX-target.x),life:0.55,layer:outer>0?'primary':'secondary'});target.impacts=target.impacts.slice(-6);}
 if(target===state.player){target.lastHit=state.time;tone(target.hull<beforeHull?'playerHull':'hit');}else if(n>0){target.lastShieldHit=state.time;target.shieldRecharging=false;if(target.shield<=0)target.shieldGeneratorOffline=true;if(!continuing&&state.time>=state.impactSoundAt){tone(absorbed>0?'enemyShield':'enemyHull');state.impactSoundAt=state.time+0.055;}}}
const PHOTON_BLAST_RADIUS=105,QUANTUM_BLAST_RADIUS=180;
function detonateTorpedo(shot,target){
 tone('torpedoImpact');
 const radius=shot.quantum?QUANTUM_BLAST_RADIUS:PHOTON_BLAST_RADIUS+state.player.photonSplashBonus;
 const splash=shot.quantum?0.70:0.45;
 // The struck ship takes the full hit once. Nearby targets catch the blast.
 for(const enemy of state.enemies){
  if(enemy===target||enemy.hull<=0||enemy.arrival>state.time||crossesWayfarerBarrier(target.y,enemy.y))continue;
  const distance=Math.hypot(enemy.x-target.x,enemy.y-target.y);
  if(distance<radius)damage(enemy,shot.damage*splash*(1-distance/radius),target.x,target.y,'torpedo',false,shot.cubeDamage);
 }
 state.traces??=[];
 const duration=shot.quantum?0.42:0.28;
 state.traces.push({kind:shot.quantum?'quantumBlast':'photonBlast',x:target.x,y:target.y,radius,life:duration,duration});
}
function tickImpacts(target,dt){
 if(target.impacts?.length)target.impacts=target.impacts.filter(impact=>(impact.life-=dt)>0);
}
const CHARGED_VOLLEYS={
 pike:{offsets:[-0.1,0,0.1],muzzle:36,centerSpeed:480,flankSpeed:315,radius:6,kind:'railBolt',life:4,windup:1.12,hardWindup:0.86,sound:'turretShell'},
 mortar:{offsets:[0],muzzle:38,centerSpeed:175,radius:13,kind:'siegePlasma',life:5,windup:1.28,hardWindup:1.04,sound:'enemyPlasma',splitAfter:0.82},
 warden:{offsets:[-0.14,0.14],ports:[-16,16],muzzle:31,centerSpeed:258,radius:7,kind:'disruptor',life:5,windup:1.2,hardWindup:0.95,sound:'enemyBolt',support:true},
 specter:{offsets:[-0.35,0.35],ports:[-22,22],muzzle:26,centerSpeed:265,radius:8,kind:'plasma',life:4,windup:1.12,hardWindup:0.88,sound:'enemyPhaser',curve:0.48},
 adapter:{offsets:[-0.28,0,0.28],muzzle:40,centerSpeed:148,flankSpeed:195,radius:10,kind:'borgPlasma',life:6,windup:1.27,hardWindup:0.98,sound:'borgPlasma'},
 cutlass:{offsets:[-0.065,0.065],ports:[-10,10],muzzle:24,centerSpeed:310,radius:5,kind:'disruptor',life:5,windup:0.87,hardWindup:0.68,sound:'enemyBolt'},
 buckler:{offsets:[0],muzzle:29,centerSpeed:228,radius:9,kind:'disruptor',life:5,windup:1,hardWindup:0.8,sound:'turretShell',shieldPressure:true},
 javelin:{offsets:[0],muzzle:31,centerSpeed:165,radius:6,kind:'railBolt',life:4,windup:1,hardWindup:0.82,sound:'turretShell',accel:355},
 viper:{offsets:[-0.2,0.2],ports:[-13,13],muzzle:21,centerSpeed:235,radius:6,kind:'plasma',life:4,windup:0.95,hardWindup:0.79,sound:'enemyPlasma',tracking:1.05},
 skirmisher:{offsets:[-0.34,-0.17,0,0.17,0.34],muzzle:24,centerSpeed:335,flankSpeed:270,radius:5,kind:'phaser',life:5,windup:0.75,hardWindup:0.57,sound:'enemyPhaser'},
 gunship:{offsets:[-0.052,0.052],ports:[-15,15],muzzle:30,centerSpeed:365,radius:7,kind:'railBolt',life:4,windup:0.9,hardWindup:0.7,sound:'turretShell'},
 corvette:{offsets:[-0.31,0,0.31],muzzle:26,centerSpeed:155,flankSpeed:185,radius:12,kind:'plasma',life:8,windup:1.05,hardWindup:0.82,sound:'enemyPlasma'},
 turret:{offsets:[0,-0.23,0.23],flankDamage:0.65,muzzle:31,centerSpeed:220,radius:10,kind:'disruptor',life:6,windup:1.15,hardWindup:0.9,sound:'turretShell'}
};
const EXECUTIONER_WEAPONS=[
 {port:-13,spacing:0.22,speed:420,radius:6,kind:'railBolt',sound:'turretShell'},
 {port:13,spacing:0.095,speed:345,radius:6,kind:'disruptor',sound:'enemyBolt'},
 {port:0,spacing:0.27,speed:225,radius:11,kind:'siegePlasma',sound:'enemyPlasma'}
];
const WAYFARER_WARP_TIME=1.35,WAYFARER_DEPARTURE_TIME=1.1,WAYFARER_BARRIER_TIME=10;
const WAYFARER_HIT_RADIUS=36;
const WAYFARER_RESCUE_HULL=0.2,WAYFARER_RESCUE_MIN_HULL=1;
// Wayfarer weapons: paired phasers every few seconds plus a steady pair of disruptor bolts.
const WAYFARER_PHASER_DAMAGE=20,WAYFARER_PHASER_COOLDOWN=4.5,WAYFARER_BOLT_DAMAGE=6,WAYFARER_BOLT_INTERVAL=1;
// Before the Wayfarer has delivered its repairs, Bajork cannot destroy the USS Reckoning.
function wayfarerRescuePending(){
 const ally=state.wayfarer;
 return Boolean(ally&&!ally.delivered&&state.gate?.fleetDefense&&state.enemies.some(e=>e.type==='bajork'&&e.hull>0));
}
const WAYFARER_BARRIER_Y=H*2/3,FLEET_LINE_CLEARANCE=42;
const WAYFARER_FORMATION_Y=WAYFARER_BARRIER_Y+104;
function fleetLowerApproach(){
 return state.gate?.fleetDefense&&state.time<(state.gate.fleetLaneUntil??Infinity);
}
function wayfarerBarrier(){
 const barrier=state.wayfarer?.barrier;
 return barrier&&state.time<barrier.until?barrier:null;
}
function crossesWayfarerBarrier(y1,y2,radius=0){
 const barrier=wayfarerBarrier();
 return barrier&&Math.min(y1,y2)-radius<=barrier.y&&Math.max(y1,y2)+radius>=barrier.y;
}
function markWayfarerBarrierHit(x){
 const barrier=wayfarerBarrier();
 if(barrier){barrier.hitAt=state.time;barrier.hitX=x;}
}
function activateWayfarerBarrier(ally){
 const barrier=ally.barrier={y:WAYFARER_BARRIER_Y,until:state.time+WAYFARER_BARRIER_TIME};
 if(state.gate?.fleetDefense)state.gate.fleetLaneUntil=barrier.until;
 // The Wayfarer opens fire at once; its shots pass through its own forcefield.
 ally.nextFire=ally.nextPhasers=state.time;
 for(const enemy of state.enemies)enemy.y=Math.min(enemy.y,barrier.y-enemy.r-6);
 // The field pushes hostile fire out of the space it is securing.
 for(const shot of state.shots)if(shot.side==='enemy'&&shot.y>=barrier.y)shot.life=0;
}
function captureBajorkCheckpoint(ally){
 const index=state.next-1;
 const fleet=state.enemies.filter(e=>e.hull>0&&Number.isInteger(e.bajorkSlot)).map(e=>({
  slot:e.bajorkSlot,x:e.x,y:e.y,hull:e.hull,shield:e.shield,secondaryShield:e.secondaryShield
 }));
 const bajork={playerY:PY,allyX:ally.x,fleet};
 if(validBajorkCheckpoint(index,bajork)){
  state.checkpoint={...sectorCheckpoint(index),distance:state.distance,bajork};
 }
}
function restoreBajorkCheckpoint(checkpoint){
 const {index,bajork}=checkpoint,route=encounters[index],formation=route.waves.at(-1).ships;
 state.next=index+1;state.hadEnemies=true;
 state.journey={index,nextWave:route.waves.length,inCombat:true};state.gate=createBlockade(state.next,route.end);
 state.sectorStarted=state.time;state.nextCrossfireAt=state.time+2.5;
 PY=Math.max(WAYFARER_BARRIER_Y+FLEET_LINE_CLEARANCE,Math.min(H-130,bajork.playerY));
 for(const saved of bajork.fleet){
  const [type,x]=formation[saved.slot];
  const enemy=deployPatrolShip({type,x,delay:0,backup:false});
  enemy.bajorkSlot=saved.slot;enemy.commandEscort=type==='corvette';enemy.x=saved.x;enemy.y=saved.y;
  enemy.hull=Math.min(enemy.hp,saved.hull);enemy.shield=Math.min(enemy.maxShield,saved.shield);
  enemy.secondaryShield=Math.min(enemy.maxSecondaryShield,saved.secondaryShield);
  enemy.shieldGeneratorOffline=enemy.shield===0;
 }
 const ally=state.wayfarer={launchedAt:state.time,
  warpProgress:1,delivered:true,x:bajork.allyX,y:WAYFARER_FORMATION_Y,secondPhaserAt:Infinity};
 activateWayfarerBarrier(ally);
 state.notice={text:'WAYFARER / FORCEFIELD ONLINE',until:state.time+3};
}
function hitWayfarer(shot){
 const ally=state.wayfarer;
 if(ally?.launchedAt==null||!ally.delivered||Math.hypot(shot.x-ally.x,shot.y-ally.y)>=WAYFARER_HIT_RADIUS+shot.r)return;
 shot.life=0;
 ally.scorch=Math.min(1,(ally.scorch??0)+0.22);
 ally.impacts??=[];
 ally.impacts.push({angle:Math.atan2(shot.y-ally.y,shot.x-ally.x),life:0.55});
 if(ally.impacts.length>6)ally.impacts.shift();
 burst(shot.x,shot.y,ally.scorch<0.6?'#80e7ff':'#ffb46d',7);
 if(state.time>=(ally.nextImpactSound??0)){tone(ally.scorch<0.6?'enemyShield':'enemyHull');ally.nextImpactSound=state.time+0.12;}
}
function updateWayfarerWarp(dt){
 const ally=state.wayfarer;
 ally.warpElapsed=Math.min(WAYFARER_WARP_TIME,ally.warpElapsed+dt);
 ally.warpProgress=ally.warpElapsed/WAYFARER_WARP_TIME;
 ally.y=H+55-(H+55-WAYFARER_FORMATION_Y)*Math.sin(ally.warpProgress*Math.PI/2);
 if(ally.warpProgress===1&&!showStory('davis-arrival',true))deployWayfarerSupport();
}
function deployWayfarerSupport(){
 const ally=state.wayfarer,p=state.player;
 p.hull=p.maxHull;p.shield=p.maxShield;ally.delivered=true;state.mode='playing';
 activateWayfarerBarrier(ally);
 if(state.gate?.fleetDefense)captureBajorkCheckpoint(ally);
 state.traces??=[];
 state.traces.push({kind:'shieldLink',x:ally.x,y:ally.y,endX:p.x,endY:PY,life:0.9});
 state.notice={text:'WAYFARER / FULL REPAIRS / HULL AND SHIELDS RESTORED',until:state.time+3};
 tone('refitInstall');hud();
}
function startWayfarerDeparture(){
 state.mode='departure';state.wayfarer.warpElapsed=0;clearFlightInput();
}
function updateWayfarerDeparture(dt){
 const ally=state.wayfarer;
 ally.warpElapsed=Math.min(WAYFARER_DEPARTURE_TIME,ally.warpElapsed+dt);
 const progress=ally.warpElapsed/WAYFARER_DEPARTURE_TIME;
 ally.warpProgress=1-progress;
 ally.y=WAYFARER_FORMATION_Y-(WAYFARER_FORMATION_Y+85)*progress**2;
 if(progress===1){state.wayfarer=null;state.mode='playing';}
}
function updateWayfarer(dt=0){
 const ally=state.wayfarer,p=state.player;
 if(!ally||p.hull<=0)return;
 if(ally.launchedAt===null){
  const flagshipAlive=state.enemies.some(e=>e.type==='bajork'&&e.hull>0);
  if(!flagshipAlive||p.hull>p.maxHull*WAYFARER_RESCUE_HULL)return;
  ally.launchedAt=state.time;
  ally.x=p.x<W/2?W-130:130;
  ally.secondPhaserAt=Infinity;
  ally.warpElapsed=0;ally.warpProgress=0;ally.y=H+55;
  state.mode='rescue';clearFlightInput();p.torpedoQueued=0;
  syncAmbushSiren();
  return;
 }
 if(ally.impacts?.length)tickImpacts(ally,dt);
 if(state.time<Math.min(ally.nextFire,ally.nextPhasers,ally.secondPhaserAt))return;
 const nearby=state.enemies.filter(e=>e.hull>0&&e.arrival<=state.time&&e.y>40&&e.y<ally.y-35);
 // Clear the escorts and other ships first; the Executioner is targeted only when it is alone.
 const closest=list=>list.sort((a,b)=>Math.hypot(a.x-ally.x,a.y-ally.y)-Math.hypot(b.x-ally.x,b.y-ally.y))[0];
 const target=closest(nearby.filter(e=>e.commandEscort))??closest(nearby.filter(e=>e.type!=='bajork'))??nearby[0];
 if(!target)return;
 const second=state.time>=ally.secondPhaserAt;
 if(second||state.time>=ally.nextPhasers){
  damage(target,WAYFARER_PHASER_DAMAGE,target.x,target.y,'phaser');
  state.traces??=[];
  state.traces.push({kind:'targetPhaser',x:ally.x+(second?12:-12),y:ally.y-29,endX:target.x,endY:target.y,damage:WAYFARER_PHASER_DAMAGE,side:'player',life:0.18,duration:0.18});
  ally.secondPhaserAt=second?Infinity:state.time+TARGET_SHOT_GAP;
  if(!second)ally.nextPhasers=state.time+WAYFARER_PHASER_COOLDOWN;
  tone('targetBeam');
 }
 if(state.time>=ally.nextFire){
  for(const port of [-14,14]){
   const x=ally.x+port,y=ally.y-31,angle=Math.atan2(target.y-y,target.x-x),speed=420;
   state.shots.push({x,y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,r:4,damage:WAYFARER_BOLT_DAMAGE,side:'player',kind:'disruptor',source:'wayfarer',life:2.3});
  }
  ally.nextFire=state.time+WAYFARER_BOLT_INTERVAL;
 }
}
function updateCommanderVolley(enemy,dt){
 const charge=enemy.volleyCharge;
 charge.remaining=Math.max(0,charge.remaining-dt);
 const offsets=aggressiveMode()?[-2,-1,0,1,2]:[-1,0,1];
 if(charge.remaining>0||!enemyShotRoom(offsets.length))return;
 const weapon=EXECUTIONER_WEAPONS[charge.pulse],x=enemy.x+weapon.port,y=enemy.y+53;
 const aim=Math.atan2(charge.aimY-y,charge.aimX-x);
 const speed=weapon.speed*difficultyRules().projectile;
 const ally=state.wayfarer;
 for(const offset of offsets){
  const angle=weapon.kind==='disruptor'&&offset===1&&ally?.delivered&&ally.y<H&&!wayfarerBarrier()?
   Math.atan2(ally.y-y,ally.x-x):aim+offset*weapon.spacing;
  state.shots.push({x,y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,r:weapon.radius,
   damage:enemy.damage*(offset===0?1:0.78),side:'enemy',kind:weapon.kind,life:6,source:enemy.type});
 }
 tone(weapon.sound);
 if(charge.pulse===EXECUTIONER_WEAPONS.length-1){
  enemy.fire=enemy.interval;
  enemy.volleyCharge=null;
  return;
 }
 if(charge.pulse===0&&aggressiveMode()){
  for(const escort of state.enemies){
   if(escort.commandEscort&&!escort.volleyCharge)escort.fire=Math.min(escort.fire,escort.base<W/2?0.25:0.68);
  }
 }
 charge.pulse++;
 charge.remaining=aggressiveMode()?0.32:0.42;
}
function updateChargedVolley(enemy,dt){
 const charge=enemy.volleyCharge,weapon=CHARGED_VOLLEYS[enemy.type];
 charge.remaining=Math.max(0,charge.remaining-dt);
 if(charge.remaining>0||!enemyShotRoom(weapon.offsets.length))return;

 const y=enemy.y+weapon.muzzle,aim=Math.atan2(charge.aimY-y,charge.aimX-enemy.x);
 const speedMultiplier=difficultyRules().projectile;
 for(const [index,offset] of weapon.offsets.entries()){
  const x=enemy.x+(enemy.imperialDestroyer?(weapon.ports?.[index]??(index%2?-20:20))*1.65:weapon.ports?.[index]??0);
  const speed=(offset===0?weapon.centerSpeed:weapon.flankSpeed??weapon.centerSpeed)*speedMultiplier,angle=aim+offset;
  const shot={x,y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,r:weapon.radius,damage:enemy.damage*(offset===0?1:weapon.flankDamage??1),side:'enemy',kind:weapon.kind,life:weapon.life,source:enemy.type};
  if(weapon.splitAfter)shot.splitAt=state.time+weapon.splitAfter;
  if(weapon.curve)shot.curve=-Math.sign(offset)*weapon.curve;
  if(weapon.tracking)shot.trackingUntil=state.time+weapon.tracking;
  if(weapon.accel)shot.accel=weapon.accel;
  if(weapon.shieldPressure)shot.shieldPressure=true;
  state.shots.push(shot);
 }
 if(weapon.support)restoreAllyShield(enemy);
 enemy.volleyCharge=null;
 enemy.fire=enemy.interval;
 if(SECONDARY_BATTERIES[enemy.type])enemy.secondaryFire=Math.max(enemy.secondaryFire??0,0.7);
 tone(weapon.sound);
}
const SECONDARY_BATTERIES={gunship:{interval:0.6,windup:0.25,initialDelay:0.9,speed:255},cruiser:{interval:1.7,windup:0.65,speed:260}};
const ARCADE_CUBE_BATTERY={interval:3.2,windup:0.45,initialDelay:1.6,speed:300,spacing:0.13,pulsePorts:[-36,0,36],damageScale:0.2,maxDamage:4,source:'borgBattery'};
const DEATH_STAR_BATTERY={interval:2.3,windup:.55,initialDelay:1.2,speed:320,spacing:.13,pulsePorts:[-90,-45,0,45,90],damageScale:.30,maxDamage:10,source:'imperialBattery'};
function updateSecondaryBattery(enemy,dt){
 const battery=enemy.imperialDeathStar?DEATH_STAR_BATTERY:state.arcade&&enemy.type==='cube'?ARCADE_CUBE_BATTERY:SECONDARY_BATTERIES[enemy.type];
 if(!battery)return;
 const shotsPerPulse=battery.pulsePorts?1:2;
 if(enemy.hull<=0){enemy.secondaryCharge=null;return;}
 if(enemy.arrival>state.time||enemy.y<45||enemy.volleyCharge||enemy.crossfire)return;
 if(!enemy.secondaryCharge&&enemy.fire<=0)return;
 if(enemy.secondaryCharge){
  const charge=enemy.secondaryCharge;charge.remaining=Math.max(0,charge.remaining-dt);
  if(charge.remaining>0||!enemyShotRoom(shotsPerPulse))return;
  const speed=battery.speed*difficultyRules().projectile;
  const damage=Math.min(battery.maxDamage??7,enemy.damage*(battery.damageScale??0.35));
  const ports=battery.pulsePorts?[battery.pulsePorts[battery.pulsePorts.length-charge.pulsesLeft]]:[-24,24];
  for(const dx of ports){
   const x=enemy.x+dx*(enemy.imperialDestroyer?1.7:1),y=enemy.y+(enemy.imperialDeathStar?enemy.r*.60:enemy.imperialDestroyer?-10:18),angle=Math.atan2(charge.aimY-y,charge.aimX-x);
   state.shots.push({x,y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,r:4,damage,side:'enemy',kind:'disruptor',source:battery.source??'lightBattery',life:5});
  }
  if(--charge.pulsesLeft>0){charge.remaining=battery.spacing;return;}
  enemy.secondaryCharge=null;enemy.secondaryFire=battery.interval;enemy.fire=Math.max(enemy.fire,0.45);tone('enemyBolt');return;
 }
 enemy.secondaryFire=Math.max(0,(enemy.secondaryFire??battery.initialDelay??2.8)-dt);
 const charging=state.enemies.filter(e=>e.hull>0&&e.secondaryCharge).length;
 if(enemy.secondaryFire>0||state.attackBudget<1||charging>=(aggressiveMode()?2:1)||!enemyShotRoom(shotsPerPulse))return;
 state.attackBudget--;enemy.secondaryCharge={remaining:battery.windup,duration:battery.windup,aimX:state.player.x,aimY:PY,pulsesLeft:battery.pulsePorts?.length??1};
}
function restoreAllyShield(warden){
 let recipient=null,range=215;
 for(const ally of state.enemies){
  if(ally===warden||ally.hull<=0||ally.arrival>state.time||ally.y<20||ally.shield>ally.maxShield*0.85)continue;
  if(state.gate&&ally.y<gateY()+20)continue;
  const distance=Math.hypot(ally.x-warden.x,ally.y-warden.y);
  if(distance<range){recipient=ally;range=distance;}
 }
 if(!recipient)return;
 recipient.shield=Math.min(recipient.maxShield,recipient.shield+Math.min(36,recipient.maxShield*0.19));
 state.traces??=[];
 state.traces.push({kind:'shieldLink',x:warden.x,y:warden.y,endX:recipient.x,endY:recipient.y,life:0.43});
}
function steerEnemyShot(shot,dt){
 if(!shot.curve&&!shot.accel&&!(shot.trackingUntil>state.time))return;
 let angle=Math.atan2(shot.vy,shot.vx);
 if(shot.curve)angle+=shot.curve*dt;
 if(shot.trackingUntil>state.time&&shot.y<PY-65){
  const desired=Math.atan2(PY-shot.y,state.player.x-shot.x),delta=Math.atan2(Math.sin(desired-angle),Math.cos(desired-angle));
  angle+=Math.max(-0.55*dt,Math.min(0.55*dt,delta));
 }
 const speed=Math.min(510,Math.hypot(shot.vx,shot.vy)+(shot.accel??0)*dt);
 shot.vx=Math.cos(angle)*speed;shot.vy=Math.sin(angle)*speed;
}
function splitMortar(shot){
 if(!shot.splitAt||state.time<shot.splitAt||!enemyShotRoom(3))return false;
 shot.life=0;
 const angle=Math.atan2(shot.vy,shot.vx),speed=240*difficultyRules().projectile;
 for(const offset of [-0.52,-0.21,0.21,0.52]){
  state.shots.push({x:shot.x,y:shot.y,vx:Math.cos(angle+offset)*speed,vy:Math.sin(angle+offset)*speed,r:6,
   damage:shot.damage*0.54,kind:'railBolt',side:'enemy',source:'mortar',life:3.25});
 }
 burst(shot.x,shot.y,'#ffc173',12);
 tone('enemyPlasma');
 return true;
}
function enemyVolley(e,aim){
 if(e.type==='bajork'){
  const duration=aggressiveMode()?0.88:1.12;
  const aimX=Math.max(48,Math.min(W-48,state.player.x+(aggressiveMode()?(state.player.vx||0)*0.28:0)));
  e.volleyCharge={remaining:duration,pulse:0,aimX,aimY:PY};
  tone('enemyCharge');
  return;
 }
 const chargedWeapon=CHARGED_VOLLEYS[e.type];
 if(chargedWeapon){
  const duration=aggressiveMode()?chargedWeapon.hardWindup:chargedWeapon.windup;
  e.volleyCharge={remaining:duration,duration,aimX:state.player.x,aimY:PY};
  tone('enemyCharge');
  return;
 }
 const aimX=aim?.x??state.player.x,aimY=aim?.y??PY,source=aim?.source;
 const aimOriginY=e.y+(source==='crossfire'?20:0);
 const ports=e.imperialDeathStar?[-105,-52,52,105]:e.type==='cube'?(e.sector>=12?[-72,-38,38,72]:[-55,55]):[];
 const offsets=e.type==='dreadnought'?[-0.18,0,0.18]:
  e.type==='cruiser'?(source==='crossfire'?[-0.23,0,0.23]:[-0.4,-0.2,0,0.2,0.4]):
  e.type==='raider'?(source==='crossfire'?[-0.055,0.055]:[-0.11,0,0.11]):
  e.type==='bomber'?(e.sector>=6?[-0.23,0,0.23]:[0]):
  source!=='crossfire'&&(e.type==='scout'||e.sector>=6)?[-0.09,0.09]:[0];
 const required=ports.length||(e.type==='lancer'?0:offsets.length);
 if(!enemyShotRoom(required))return false;
 if(e.type==='lancer'||e.type==='cube'){
  const chargingOwners=new Set(state.beams.filter(b=>b.owner.hull>0).map(b=>b.owner));if(!chargingOwners.has(e)&&chargingOwners.size>=(aggressiveMode()?2:1))return;
  const lead=state.difficulty==='q'?0.55:state.difficulty==='easy'?0.25:state.difficulty==='hard'?0.45:0.35;
  const aim=Math.max(120,Math.min(W-120,state.player.x+(state.player.vx||0)*lead));
  if(e.imperialDeathStar){
   if(state.beams.some(b=>b.owner===e&&!b.fired))return false;
   const {offset,originY}=starfighterMode.superlaserMount(e.spriteLength);
   state.beams.push({x:e.x+offset,y:e.y+originY,offset,originY,fan:0,aimX:aim,aimY:PY,age:0,charge:difficultyRules().beamCharge+.65,damage:e.damage,fired:false,owner:e,superlaser:true});
  }else for(let i=0;i<3;i++){
   const fan=(i-1)*95,offset=(i-1)*(e.type==='cube'?40:6),originY=20;
   state.beams.push({x:e.x+offset,y:e.y+originY,offset,originY,fan,aimX:aim+fan,aimY:PY,age:0,charge:difficultyRules().beamCharge+(e.type==='cube'?.35:0)+i*.18,damage:e.damage,fired:false,owner:e});
  }
  if(e.type==='cube'){for(const dx of ports){const x=e.x+dx,y=e.y+(e.imperialDeathStar?e.r*.78:90),a=Math.atan2(PY-y,state.player.x-x),speed=(e.imperialDeathStar?125:85)*difficultyRules().projectile;state.shots.push({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,r:10,damage:e.damage*0.65,side:'enemy',kind:'borgPlasma',launcher:e.type,life:10});}tone('borgPlasma');}
  tone('enemyCharge');return;
 }
 if(e.type==='bomber'){const a=Math.atan2(aimY-aimOriginY,aimX-e.x),speed=120*difficultyRules().projectile;for(const offset of offsets)state.shots.push({x:e.x,y:e.y+20,vx:Math.cos(a+offset)*speed,vy:Math.sin(a+offset)*speed,r:9,damage:e.damage*(offset===0?1:0.65),side:'enemy',kind:'plasma',life:7,source,launcher:e.type});tone('enemyPlasma');return true;}
 tone('enemyBolt');
 const a=Math.atan2(aimY-aimOriginY,aimX-e.x),speed=(e.type==='fighter'?210:e.type==='scout'?175:e.type==='raider'?245:e.type==='cruiser'?200:155)*difficultyRules().projectile;
 for(const [index,offset] of offsets.entries()){
  const lightFlank=source!=='crossfire'&&offsets.length>1&&(index===0||index===offsets.length-1);
  state.shots.push({x:e.x+(e.imperialDestroyer?(index-(offsets.length-1)/2)*20:0),y:e.y+(e.imperialDestroyer?5:20),vx:Math.cos(a+offset)*speed,vy:Math.sin(a+offset)*speed,
   r:e.type==='cruiser'?7:5,damage:e.damage*(lightFlank?0.68:1),side:'enemy',kind:'disruptor',life:6,source,launcher:e.type});
 }
 return true;
}
const CROSSFIRE_GUNNERS=new Set(['scout','raider','cruiser','bomber','swarm','sphere']);
function updateCrossfire(){
 if(state.arcade?.rift)return;
 if(!aggressiveMode()||(!state.journey?.inCombat&&!state.arcade))return;
 if(state.crossfire.length){
  state.crossfire=state.crossfire.filter(enemy=>{
   const order=enemy.crossfire;
   const expired=enemy.hull<=0||state.time>order.at+0.85;
   const fired=!expired&&state.time>=order.at&&state.attackBudget>=1&&enemyVolley(enemy,order);
   if(!expired&&!fired)return true;
   if(fired){state.attackBudget--;enemy.fire=enemy.interval;if(patrolRoles[enemy.type])finishAttackRun(enemy);}
   enemy.crossfire=null;
   return false;
  });
  return;
 }
 if(state.time<state.nextCrossfireAt)return;

 const gunners=state.enemies.filter(e=>!e.paper&&CROSSFIRE_GUNNERS.has(e.type)&&e.hull>0&&e.arrival<=state.time&&e.y>45&&e.fire<=0.7&&!e.secondaryCharge);
 gunners.sort((left,right)=>left.x-right.x);
 const left=gunners[0],right=gunners.at(-1);
 if(!left||right.x-left.x<210)return;

 const q=state.difficulty==='q';
 const wing=q||state.next>=13?gunners[Math.floor(gunners.length/2)]:null;
 const attackers=wing&&wing!==left&&wing!==right?[left,right,wing]:[left,right];
 const targetX=state.player.x+(state.player.vx||0)*(q?0.32:0.2);
 const windup=q?0.58:0.76,gap=q?0.27:0.38;
 for(const [slot,enemy]of attackers.entries()){
  const lane=[48,-48,0][slot];
  enemy.attackAim=null;
  enemy.crossfire={at:state.time+windup+gap*slot,x:Math.max(48,Math.min(W-48,targetX+lane)),y:PY,source:'crossfire'};
 }
 state.crossfire=attackers;
 state.nextCrossfireAt=state.time+(q?5.5:7)-(state.next>=13?0.65:0);
 tone('enemyCharge');
}
function switchPrimary(){
 if(state.mode!=='playing'||state.station?.docking||rebuildStage()<4)return;
 if(state.arcade){
  if(state.arcade.ship==='reckoning'){state.arcade.pulse=!state.arcade.pulse;hud();}
  return;
 }
 state.player.forwardPhaser=!state.player.forwardPhaser;
 hud();
}
ui.switchPrimary.addEventListener?.('click',()=>{
 switchPrimary();
 canvas.focus({preventScroll:true});
});
function forwardPhaserSelected(){return rebuildStage()>=4&&state.player.forwardPhaser===true;}
const FORWARD_CHARGE=0.1,FORWARD_BOW=58,FORWARD_DURATION=0.6,FORWARD_CYCLE=1.25;
const FORWARD_ARC=8*Math.PI/180,FORWARD_TURN_RATE=24*Math.PI/180;
// Six pulses per discharge. Scale the 80-point total with the player's refits.
const FORWARD_PULSES=[8,10,12,14,16,20];
function startForwardBeam(start, fireState=state){
 fireState.forwardBeam={start:start+FORWARD_CHARGE,lastTime:state.time,angle:0,pulse:0,ramp:0,hitShips:new Set()};
}
function steerForwardPhaser(beam,x,y,dt){
 const ship=beam.ship;
 if(ship&&ship.hull>0&&state.enemies.includes(ship)&&ship.y<y&&dt>0){
  // A short estimate of angular motion compensates for steering lag.
  const bearing=Math.atan2(ship.x-x,y-ship.y);
  const speed=(bearing-beam.bearing)/dt;
  beam.bearing=bearing;
  const aim=Math.max(-FORWARD_ARC,Math.min(FORWARD_ARC,bearing+speed*0.04));
  const step=FORWARD_TURN_RATE*dt;
  beam.angle+=Math.max(-step,Math.min(step,aim-beam.angle));
 }
}
function updateForwardBeam(fireState=state){
 const beam=fireState.forwardBeam;
 if(!beam)return;
 const age=state.time-beam.start;
 if(state.player.hull<=0){
  if(beam.trace)beam.trace.life=0;
  fireState.forwardBeam=null;
  return;
 }
 if(age < -1e-8)return;
 if(!beam.trace){
  beam.trace={kind:'targetPhaser',side:'player',damage:16,duration:FORWARD_DURATION,forward:true};
  state.traces??=[];
  state.traces.push(beam.trace);
  tone('phaserForward');
 }
 const dt=state.time-beam.lastTime;
 beam.lastTime=state.time;
 steerForwardPhaser(beam,state.player.x,PY-FORWARD_BOW,dt);
 const ray=tracePhaserRay(beam.angle,'forward');
 const contact=ray.target??ray.obstacle;
 if(contact!==beam.contact){
  beam.contact=contact;
  beam.ramp=0;
 }
 if(!beam.ship&&ray.target){
  beam.ship=ray.target;
  beam.bearing=Math.atan2(ray.target.x-ray.x,ray.y-ray.target.y);
 }
 const trace=beam.trace;
 trace.x=ray.x;trace.y=ray.y;trace.endX=ray.endX;trace.endY=ray.endY;
 trace.life=Math.min(FORWARD_DURATION,Math.max(0,(FORWARD_DURATION-age)*4));
 while(beam.pulse<FORWARD_PULSES.length&&age+1e-8>=beam.pulse*FORWARD_DURATION/FORWARD_PULSES.length){
  beam.pulse++;
  if(!contact)continue;
  const amount=FORWARD_PULSES[beam.ramp++]*state.player.phaserDamage/5;
  trace.damage=amount*4;
  applyPhaserHit(ray,amount,beam,fireState.cubeDamage);
  if(contact.hull<=0||contact.hp<=0)break;
 }
 if(age+1e-8>=FORWARD_DURATION)fireState.forwardBeam=null;
}
function updatePrimary(firing){
 updateForwardBeam();
 if(!forwardPhaserSelected())return updateDisruptor(firing);
 // Finish any burst already fired. Both primaries share the same firing cycle.
 if(state.disruptorBurst)updateDisruptor(false);
 const p=state.player;
 if(!firing||state.disruptorBurst||state.time+1e-8<p.disruptorReadyAt)return;
 const start=state.time-p.disruptorReadyAt<=0.04?p.disruptorReadyAt:state.time;
 p.disruptorReadyAt=start+FORWARD_CYCLE;
 startForwardBeam(start);
}
function updateDisruptor(firing){
 if(!disruptorOnline()){state.disruptorBurst=null;return;}
 const p=state.player,time=state.time,size=disruptorBurstSize();
 if(firing&&!state.disruptorBurst&&time+1e-8>=p.disruptorReadyAt){
  // Carry small frame overshoots forward so holding Space doesn't drift off cadence.
  const startAt=time-p.disruptorReadyAt<=0.04?p.disruptorReadyAt:time;
  p.disruptorReadyAt=startAt+disruptorCycle(size);
  state.disruptorBurst={nextAt:startAt,remaining:size};
 }
 const burst=state.disruptorBurst;
 if(!burst)return;
 while(burst.remaining>0&&time+1e-8>=burst.nextAt){
  state.shots.push({x:p.x,y:PY-35,vx:0,vy:-780,r:5,damage:p.phaserDamage*DISRUPTOR_DAMAGE_SCALE,side:'player',kind:'disruptor',life:1.1});
  p.disruptorFlash=DISRUPTOR_FLASH_TIME;
  burst.remaining--;
  burst.nextAt+=DISRUPTOR_SHOT_SPACING;
  tone('playerDisruptor');
 }
 if(!burst.remaining)state.disruptorBurst=null;
}
function torpedo(){
 const p=state.player;
 if(!weaponUnlocked('torpedo')||p.torpedoAmmo===0||p.torpedoDelay>0)return false;
 if(p.torpedoAmmo===torpedoCapacity())p.torpedoRecharge=p.torpedoReload;
 p.torpedoAmmo--;
 p.torpedoDelay=TORPEDO_FIRE_DELAY;
 p.torpedoQueued=Math.max(0,p.torpedoQueued-1);
 launchPhoton();
 tone('torpedo');
 return true;
}
function launchPhoton(angle=0,cubeDamage){
 const p=state.player;
 state.shots.push({x:p.x,y:PY-30,vx:Math.sin(angle)*420,vy:-Math.cos(angle)*420,r:8,damage:p.torpedoDamage,side:'player',kind:'torpedo',life:2.5,cubeDamage});
}
function launchQuantum(angle=0,cubeDamage){
 const p=state.player;
 state.shots.push({x:p.x,y:PY-32,vx:Math.sin(angle)*470,vy:-Math.cos(angle)*470,r:9,damage:150+p.torpedoDamage-65,side:'player',kind:'torpedo',quantum:true,life:2.5,cubeDamage});
 tone('quantum');
}
function reloadTorpedoes(p,dt){
 p.torpedoDelay=Math.max(0,p.torpedoDelay-dt);
 if(p.torpedoAmmo===torpedoCapacity())return;
 p.torpedoRecharge-=dt;
 while(p.torpedoRecharge<=0&&p.torpedoAmmo<torpedoCapacity()){
  p.torpedoAmmo++;
  p.torpedoRecharge+=p.torpedoReload;
 }
 if(p.torpedoAmmo===torpedoCapacity())p.torpedoRecharge=0;
}
function beginDeath(){state.mode='dying';state.targetSalvo=null;state.deathTimer=0;clearFlightInput();state.ultimate=null;state.disruptorBurst=null;state.shots=[];state.beams=[];state.traces=[];state.forwardBeam=null;ui.overlay.hidden=true;burst(state.player.x,PY,'#ffbf79',100);burst(state.player.x,PY,'#cddce2',35);tone('explosion');}
function showDefeat(){
 state.mode='lost';
 if(state.bell){bellLine.defeat();return;}
 if(state.arcade){arcadeMode.defeat();return;}
 const checkpoint=state.checkpoint;
 const message=checkpoint?.midpoint?'Continue from the sector halfway point with a repaired ship.':checkpoint?.bajork?'Continue from the Wayfarer’s arrival with a repaired ship.':state.playtest==='bajork'?'Retry the Bajork encounter with a repaired ship.':state.playtest?'Retry the current playtest with a repaired ship.':checkpoint?`Continue from the beginning of sector ${checkpoint.index+1} with a repaired ship and your earlier upgrades. Current-sector kills and pickups will reset.`:'Continue with a fresh ship or restart the mission.';
 overlay('Signal lost','Mission failed',state.failureReason??message,'Restart mission');
 ui.continue.textContent=checkpoint?.midpoint?`Continue / Sector ${checkpoint.index+1} halfway`:checkpoint?.bajork?'Continue / Wayfarer arrival':state.playtest==='bajork'?'Retry Bajork encounter':state.playtest?'Retry playtest':checkpoint?`Continue / Sector ${checkpoint.index+1}`:'Continue';
 ui.continue.hidden=false;hud();
}
function specialWeapon(id){
 const p=state.player,field={target:'targetCooldown',spread:'spreadCooldown',quantum:'quantumCooldown',lance:'lanceCooldown',barrage:'barrageCooldown'}[id];
 if(!field||(id==='barrage'&&state.barrage)||!weaponUnlocked(id)||(p[field]||0)>0)return false;
 if(id==='quantum'&&state.time-(p.quantumFiredAt??-Infinity)<QUANTUM_GAP)return false;
 if(id==='target'){
  if(!fireTargetPhaser(45+p.phaserDamage*3))return false;
  p[field]=TARGET_RECHARGE;
 }
 if(id==='spread'){firePiercingSpread();p[field]=SPREAD_RECHARGE;}
 if(id==='quantum'){launchQuantum();p[field]=(p[field]||0)+QUANTUM_RECHARGE;p.quantumFiredAt=state.time;}
 if(id==='lance'){fireHeavyLance();p[field]=LANCE_RECHARGE;}
 if(id==='barrage')startBarrage();
 return true;
}
function firePiercingSpread(cubeDamage){
 const p=state.player;
 for(const angle of SPREAD_ANGLES)state.shots.push({x:p.x,y:PY-34,vx:Math.sin(angle)*760,vy:-Math.cos(angle)*760,r:SPREAD_RADIUS,damage:p.phaserDamage*SPREAD_DAMAGE,side:'player',kind:'phaser',pierce:true,struck:[],life:1.5,cubeDamage});
 tone('spread');
}
function fireHeavyLance(){
 const p=state.player;
 const endY=state.gate?gateY():0;
 const hitDamage=180+p.phaserDamage*4;
 for(const e of state.enemies)if(e.arrival<=state.time&&e.y>=endY&&Math.abs(e.x-p.x)<e.r+28)damage(e,hitDamage,e.x,e.y,'phaser');
 if(state.gate)hitGate(hitDamage,p.x,endY);
 state.traces??=[];state.traces.push({kind:'lance',side:'player',damage:hitDamage,x:p.x,y:PY-35,endX:p.x,endY,life:0.23,duration:0.23});
 tone('lance');
}
const SPREAD_RECHARGE=15,QUANTUM_RECHARGE=8,LANCE_RECHARGE=10;
const BARRAGE_RECHARGE=20,BARRAGE_SWEEPS=3,BARRAGE_LANES=11;
const BARRAGE_SWEEP_GAP=0.23,BARRAGE_BEAM_GAP=0.02;
function startBarrage(fireState=state){
 fireState.barrage={start:state.time,next:state.time,fired:0};
 updateBarrage(fireState);
}
function updateBarrage(fireState=state){
 const barrage=fireState.barrage;
 if(!barrage)return;
 while(state.time+1e-8>=barrage.next){
  const lane=barrage.fired%BARRAGE_LANES;
  if(lane===0)tone('barrage');
  // Three sweeps retain the damage budget of the original four fans.
  firePhaserRay((lane-5)*0.13,(8+state.player.phaserDamage)*4/BARRAGE_SWEEPS,true,fireState.cubeDamage);
  if(++barrage.fired===BARRAGE_SWEEPS*BARRAGE_LANES){
   fireState.barrage=null;
   if(fireState===state)state.player.barrageCooldown=BARRAGE_RECHARGE;
   return;
  }
  barrage.next=barrage.start+Math.floor(barrage.fired/BARRAGE_LANES)*BARRAGE_SWEEP_GAP+
   (barrage.fired%BARRAGE_LANES)*BARRAGE_BEAM_GAP;
 }
}
function fireTargetPhaser(hitDamage,fireState=state,targetCount=3){
 const p=state.player;
 const blockadeY=state.gate?gateY():null;
 const front=Math.max(20,blockadeY===null?20:blockadeY+15);
 const visible=state.enemies.filter(e=>e.hull>0&&e.arrival<=state.time&&e.y>front&&e.y<H);
 const targets=[...new Set(visible)].sort((a,b)=>Math.hypot(a.x-p.x,a.y-PY)-Math.hypot(b.x-p.x,b.y-PY)).slice(0,targetCount);
 const exposedGate=blockadeY!==null&&blockadeY>=0&&blockadeY<PY&&!gateLocked();
 if(!targets.length&&!exposedGate)return false;
 state.traces??=[];
 if(targets.length){
  fireState.targetSalvo={targets,hitDamage,nextAt:state.time};
  updateTargetPhaser(fireState);
 }else{
  hitGate(hitDamage,W/2,blockadeY);
  state.traces.push({kind:'targetPhaser',x:p.x,y:PY-35,endX:W/2,endY:blockadeY,damage:hitDamage,side:'player',life:ARRAY_BEAM_DURATION,duration:ARRAY_BEAM_DURATION});
  tone('phaserArray');
 }
 return true;
}
const TARGET_SHOT_GAP=0.24;
const ARRAY_BEAM_DURATION=0.34;
const ARRAY_SHOT_GAP=ARRAY_BEAM_DURATION+0.06;
function updateTargetPhaser(fireState=state){
 const salvo=fireState.targetSalvo;if(!salvo)return;
 if(state.player.hull<=0){fireState.targetSalvo=null;return;}
 if(state.time+1e-9<salvo.nextAt)return;
 const front=Math.max(20,state.gate?gateY()+15:20);
 let target;
 while(salvo.targets.length){
  const candidate=salvo.targets.shift();
  if(state.enemies.includes(candidate)&&candidate.hull>0&&candidate.arrival<=state.time&&candidate.y>front&&candidate.y<H){target=candidate;break;}
 }
 if(target){
  damage(target,salvo.hitDamage,target.x,target.y,'phaser',false,fireState.cubeDamage);
  state.traces??=[];
  state.traces.push({kind:'targetPhaser',x:state.player.x,y:PY-35,endX:target.x,endY:target.y,lockTarget:target,firedAt:state.time,damage:salvo.hitDamage,side:'player',life:ARRAY_BEAM_DURATION,duration:ARRAY_BEAM_DURATION});
  tone('phaserArray');
 }
 if(salvo.targets.length)salvo.nextAt+=ARRAY_SHOT_GAP;else fireState.targetSalvo=null;
}
function startUltimate(){
 const p=state.player;
 if(state.mode!=='playing'||!weaponUnlocked('overload')||state.ultimate||p.ultimateCharge<ULTIMATE_CHARGE_TIME)return;
 p.ultimateCharge=0;
 state.ultimate={fired:0,beam:0,nextAt:state.time+ULTIMATE_WINDUP,cubeDamage:new WeakMap()};
 tone('ultimateCharge');
}
function updateUltimate(dt){
 const p=state.player,ultimate=state.ultimate;
 if(!ultimate){
  if(weaponUnlocked('overload')&&p.ultimateCharge<ULTIMATE_CHARGE_TIME&&
    (state.gate?.active||state.enemies.some(e=>e.hull>0&&e.arrival<=state.time&&e.y>0))){
   p.ultimateCharge=Math.min(ULTIMATE_CHARGE_TIME,p.ultimateCharge+dt);
  }
  return;
 }
 updateForwardBeam(ultimate);
 updateTargetPhaser(ultimate);
 updateBarrage(ultimate);
 if(ultimate.beam===OVERLOAD_BEAM_ANGLES.length){
  if(!ultimate.forwardBeam&&!ultimate.targetSalvo&&!ultimate.barrage)state.ultimate=null;
  return;
 }
 if(state.time+1e-8<ultimate.nextAt)return;
 if(ultimate.beam===0){
  // Give each volley its full timing even when a frame arrives late.
  ultimate.nextAt=state.time;
  if(ultimate.fired===0)fireOverloadTorpedoFan(ultimate.cubeDamage);
  fireOverloadArsenal(ultimate);
  fireOverloadSalvo(ultimate.cubeDamage);
  ultimate.fired++;
 }
 // Stagger the extra Array shot until the first pass reaches its center beam.
 if(ultimate.fired===1&&ultimate.beam===2)fireTargetPhaser(45+p.phaserDamage*3,{cubeDamage:ultimate.cubeDamage},1);
 fireOverloadBeam(OVERLOAD_BEAM_ANGLES[ultimate.beam],ultimate.cubeDamage);
 ultimate.beam++;
 if(ultimate.beam<OVERLOAD_BEAM_ANGLES.length){
  ultimate.nextAt+=OVERLOAD_BEAM_INTERVAL;
 }else if(ultimate.fired<ULTIMATE_SALVOS){
  ultimate.beam=0;
  ultimate.nextAt+=ULTIMATE_SALVO_GAP-OVERLOAD_BEAM_INTERVAL*(OVERLOAD_BEAM_ANGLES.length-1);
 }
}
function fireOverloadTorpedoFan(cubeDamage){
 for(const angle of [-0.35,-0.175,0,0.175,0.35])launchPhoton(angle,cubeDamage);
 launchQuantum(0,cubeDamage);
}
function fireOverloadArsenal(ultimate){
 startForwardBeam(state.time,ultimate);
 fireTargetPhaser(45+state.player.phaserDamage*3,ultimate);
 startBarrage(ultimate);
 firePiercingSpread(ultimate.cubeDamage);
}
function fireOverloadSalvo(cubeDamage){
 const p=state.player;
 for(const angle of [-0.18,0,0.18]){
  state.shots.push({x:p.x+12,y:PY-34,vx:Math.sin(angle)*730,vy:-Math.cos(angle)*730,r:5,
   damage:p.phaserDamage*DISRUPTOR_DAMAGE_SCALE,side:'player',kind:'disruptor',life:1.1,cubeDamage});
 }
 for(let i=-3;i<=3;i++){
  const angle=i*0.18;
  state.shots.push({x:p.x,y:PY-34,vx:Math.sin(angle)*730,vy:-Math.cos(angle)*730,r:4,
   damage:4+p.phaserDamage,side:'player',kind:'phaser',life:1.3,cubeDamage});
 }
 p.disruptorFlash=DISRUPTOR_FLASH_TIME;
 burst(p.x,PY-35,'#ffe9b3',14);
 tone('ultimateSalvo');
}
function fireOverloadBeam(angle,cubeDamage){
 firePhaserRay(angle,6+state.player.phaserDamage,false,cubeDamage);
 tone('ultimateBeam');
}
function tracePhaserRay(angle,mode,origin){
 const barrage=mode==='barrage',forward=mode==='forward';
 let hitRockTarget=null;
 const x=origin?.x??state.player.x,y=origin?.y??(PY-(forward?FORWARD_BOW:barrage?34:35)),dx=Math.sin(angle),dy=-Math.cos(angle);
 const edge=dx<0?-x/dx:dx>0?(W-x)/dx:Infinity;
 let reach=Math.min(edge,-y/dy,barrage?730*1.3:Infinity),target=null,blocker=null;
 if(state.gate){
  const line=gateY()+(barrage?14:0);
  const distance=(line-y)/dy,contactX=x+dx*distance;
  if(line>=0&&distance>0&&distance<reach&&contactX>0.05*W&&contactX<0.95*W){
   reach=distance;blocker='gate';
  }
 }
 const wreck=(barrage||forward)?state.journey?.wreck:null;
 if(wreck?.hp>0){
  const distance=(wreckY(wreck)+WRECK_HALF_HEIGHT+4-y)/dy;
  if(distance>0&&distance<reach&&wreckInLane(wreck,x+dx*distance)){
   reach=distance;blocker='wreck';
  }
 }
 for(const rock of state.rocks??[]){
  if(rock.hp<=0)continue;
  const offsetX=rock.x-x,offsetY=rock.y-y,along=offsetX*dx+offsetY*dy,across=offsetX*dy-offsetY*dx;
  if(along<=0||Math.abs(across)>=rock.r)continue;
  const contact=Math.max(0,along-Math.sqrt(rock.r**2-across**2));
  if(contact<reach){reach=contact;blocker='rock';hitRockTarget=rock;}
 }
 for(const enemy of state.enemies){
  if(enemy.hull<=0||enemy.arrival>state.time||enemy.y<=(barrage?-enemy.r:20))continue;
  const offsetX=enemy.x-x,offsetY=enemy.y-y,radius=enemy.r+(barrage?4:0);
  const along=offsetX*dx+offsetY*dy,across=offsetX*dy-offsetY*dx;
  if(along<=0||Math.abs(across)>=radius)continue;
  const contact=Math.max(0,along-Math.sqrt(radius**2-across**2));
  if(contact<reach){target=enemy;reach=contact;}
 }
 const endX=x+dx*reach,endY=y+dy*reach;
 const obstacle=blocker==='rock'?hitRockTarget:blocker==='gate'?state.gate:blocker==='wreck'?wreck:null;
 return {x,y,endX,endY,target,blocker,obstacle};
}
function applyPhaserHit(ray,hitDamage,beam,cubeDamage){
 const {target,blocker,obstacle,endX,endY}=ray;
 if(target){
  const continuing=beam?.hitShips.has(target);
  damage(target,hitDamage,endX,endY,'phaser',continuing,cubeDamage);
  beam?.hitShips.add(target);
 }else if(blocker==='gate')hitGate(hitDamage,endX,gateY());
 else if(blocker==='wreck')damageWreckfield(obstacle,endX,wreckY(obstacle),hitDamage);
 else if(beam&&blocker==='rock')damageRock(obstacle,hitDamage);
}
function firePhaserRay(angle,hitDamage,barrage=false,cubeDamage){
 const ray=tracePhaserRay(angle,barrage?'barrage':'overload');
 applyPhaserHit(ray,hitDamage,undefined,cubeDamage);
 const {x,y,endX,endY}=ray;
 const duration=barrage?0.055:0.095;
 state.traces??=[];
 state.traces.push({kind:'targetPhaser',x,y,endX,endY,damage:hitDamage,side:'player',life:duration,duration,barrage});
}
// Regular patrols commit their aim before firing. Special attacks use their own timers.
const patrolRoles={
 scout:  {windup:0.48},
 fighter:{line:270,speed:205,windup:0.42},
 raider: {line:296,speed:115,windup:0.60},
 cruiser:{line:174,windup:0.72},
 bomber: {line:236,speed:82, windup:0.88},
 lancer: {line:176,speed:95, windup:0}
};
// Keep slots stable through casualties and delayed arrivals. Never snap into place.
function assignScoutWing(ships,sector,wave){
 const scouts=ships.filter(e=>e.type==='scout').sort((a,b)=>a.base-b.base);
 if(scouts.length<2)return;
 const opening=sector===1&&wave===1;
 const span=Math.min(330,110*(scouts.length-1));
 const cruiser=!opening&&ships.find(e=>e.type==='cruiser');
 const center=Math.max(span+100,Math.min(W-span-100,cruiser?cruiser.base:(scouts[0].base+scouts.at(-1).base)/2));
 scouts.forEach((e,i)=>{
  const slot=2*i/(scouts.length-1)-1;
  e.wing={slot,index:i,count:scouts.length,span,center,opening,start:state.time,pattern:(sector+wave-2)%3};
  if(cruiser)e.wing.cruiser=cruiser;
  if(opening){e.x=center+slot*110;e.fire=3.4+Math.abs(slot)*0.6+i*0.14;}
  else e.fire+=Math.abs(slot)*0.42+i*0.14;
 });
}
function scatterPicket(){
 const survivors=state.enemies.filter(e=>e.wing?.opening&&e.hull>0).sort((a,b)=>a.x-b.x);
 state.crossfire=state.crossfire.filter(e=>!e.wing?.opening);
 state.nextCrossfireAt=state.time+4;
 survivors.forEach((e,i)=>{
  e.wing.defensive=true;e.wing.flank=survivors.length===1?Math.sign(e.x-W/2)||1:i===0?-1:1;
  e.crossfire=null;e.attackAim=null;e.fire=Math.max(e.fire,2.5+i*0.5);
  e.interval*=1.25;e.breakUntil=state.time+1.25;e.fallbackY=110;
 });
}
function scoutPosition(wing){
 const {slot,span,center,opening,start,pattern}=wing;
 const age=state.time-start;
 if(wing.defensive){
  const offset=wing.flank*(305+58*Math.sin(age*1.55+wing.flank));
  return {x:center+offset,y:153+38*Math.cos(age*1.4+wing.flank)};
 }

 const sweep=opening?22*Math.sin(age*1.1):72*Math.sin(age*0.91)+24*Math.sin(age*1.63);
 const rise=(opening?16:29)*Math.sin(age*1.34);
 if(opening){
  // An outward sweep leaves a readable lead scout during the unarmed opening.
  const spread=Math.min(1,age/4);
  const width=110+(span-110)*spread*spread*(3-2*spread);
  return {x:center+sweep+slot*(width-24*Math.sin(age*1.5)),y:252-72*Math.abs(slot)+rise};
 }

 // Blend the ships' offsets through wedge, diagonal and pincer formations.
 const cycle=age/4+pattern;
 const phase=Math.floor(cycle)%3;
 const progress=cycle-Math.floor(cycle);
 const blend=progress*progress*(3-2*progress);
 const depths=[38-98*Math.abs(slot),slot*64,68*Math.abs(slot)-36];
 const widths=[1,0.83,0.68+0.19*Math.cos(age*1.8)];
 const next=(phase+1)%3;
 const width=widths[phase]+(widths[next]-widths[phase])*blend;
 const depth=depths[phase]+(depths[next]-depths[phase])*blend;
 return {x:center+sweep+span*slot*width,y:218+rise+depth};
}
function moveScout(e,dt,guard){
 const age=state.time-e.arrival;
 const position=e.wing?scoutPosition(e.wing):{
  x:e.base+spread()*(91*Math.sin(age*1.53)+18*Math.sin(age*2.7)),
  y:211+44*Math.sin(age*1.21)
 };
 const wing=e.wing;
 const aerobatics=wing&&!wing.opening;
 if(aerobatics){
  const cruiser=wing.cruiser;
  if(cruiser?.hull>0&&cruiser.y>65){
   position.x+=0.72*(cruiser.x-wing.center);
   // Leave room around the large hull for the escorts to pass.
   const clearance=Math.max(0,1-Math.abs(position.x-cruiser.x)/125);
   position.y=Math.max(position.y,cruiser.y+(cruiser.r+e.r+16)*clearance);
  }
  const bank=e.base<W/2?1:-1;
  const entry=Math.min(1,age/2.5);
  // Bend across the approach before joining the moving formation.
  position.x+=bank*118*Math.sin(Math.PI*entry)**2;

  // Assign each dive a turn so the wing keeps a readable shape.
  const elapsed=state.time-wing.start-3.8;
  const turn=Math.floor(elapsed/2.4);
  const duration=elapsed-turn*2.4;
  if(elapsed>=0&&age>=2.5&&turn%wing.count===wing.index&&duration<2.2){
   const progress=duration/2.2;
   const arc=Math.sin(Math.PI*progress)**2;
   const drift=wing.pattern===1?Math.sin(2*Math.PI*progress):1-2*progress;
   position.x+=bank*arc*(68+127*drift);
   position.y=Math.min(366,position.y+124*arc);
  }
 }
 const follow=1-Math.exp(-5*dt);
 const dx=(position.x-e.x)*follow,dy=(position.y-e.y)*follow;
 e.x+=Math.max(-205*dt,Math.min(205*dt,dx));
 const descent=aerobatics&&e.y>=65?205:e.speed;
 e.y=Math.max(guard,e.y+Math.max(-200*dt,Math.min(descent*dt,dy)));
}
// A looping wander added to each patrol ship's flight line, so none of them parks.
// It eases in after arrival. Large ships roam less.
// Horizontal sway grows with the screen so ships use a wide field; it is 1 at the base width.
function spread(){return Math.max(1,W/BASE_W);}
function roam(e,at=state.time){
 const age=at-e.arrival,ease=e.speed>0?Math.max(0,Math.min(1,(age-0.8)/1.6)):0;
 // Fighters share one path so their formation holds.
 const phase=e.type==='fighter'?0:(e.base*0.013+e.r*0.07)%(Math.PI*2),large=e.r>50;
 return {
  x:ease*(large?90:165)*spread()*(0.75*Math.sin(age*1.15+phase)+0.25*Math.sin(age*2.6+phase*3)),
  y:ease*(large?35:80)*Math.sin(age*1.7+phase*2)
 };
}
function moveAttackRun(e,dt,advance,forward){
 const role=patrolRoles[e.type],now=state.time;
 const side=e.base<W/2?1:-1,pass=e.passes||0;
 const retreat=now<(e.breakUntil??0);
 const guard=state.gate?gateY()+e.r+55:-Infinity;
 if(e.type==='scout'){moveScout(e,dt,guard);return;}
 if(e.type==='cruiser'){
  // A wide, slow pass continues as the guns charge and fire.
  const lane=Math.max(160,Math.min(W-160,e.base));
  const targetX=lane+150*spread()*Math.sin((now-e.arrival)*0.6);
  e.x+=Math.max(-80*spread()*dt,Math.min(80*spread()*dt,(targetX-e.x)*(1-Math.exp(-4*dt))));
  e.y=Math.max(guard,e.y+Math.max(-35*dt,Math.min((e.speed+(forward?45:0))*dt,role.line+roam(e).y-e.y)));
  return;
 }
 const hold=e.attackAim||e.crossfire||e.secondaryCharge||
  (e.type==='lancer'&&state.beams.some(b=>b.owner===e&&!b.fired));
 if(hold){
  if(e.attackAim)e.x+=(roam(e).x-roam(e,now-dt).x)*0.6;
  e.y=Math.max(guard,e.y);return;
 }
 let x=e.base,y=role.line;
 switch(e.type){
  case 'fighter':
   // The outer wing trails the center on each pass.
   x+=(W/2-e.base)*(retreat?-0.25:0.45);
   y+=retreat?-130:-Math.abs(e.base-W/2)*0.18;
   break;
  case 'raider':
   // Bracket the player instead of following every correction.
   x=retreat?e.base:0.32*e.base+0.68*(state.player.x-side*120);
   if(retreat)y-=88;
   break;
  case 'bomber':
   x+=side*(pass%2?128:-34)*spread();
   if(retreat)y-=100;
   break;
  case 'lancer':
   x+=side*(pass%2?170:0)*spread();
   break;
 }
 if(retreat&&e.type!=='lancer')y=Math.min(y,e.fallbackY);
 const wander=roam(e);x+=wander.x;y+=wander.y;
 const step=Math.max(role.speed,150)*dt;
 e.x+=Math.max(-step*spread(),Math.min(step*spread(),x-e.x));
 const runSpeed=pass?Math.max(e.speed,role.speed):e.speed;
 const climb=(runSpeed+(forward?45:0))*dt+(state.gate?advance:0);
 e.y=Math.max(guard,e.y+Math.max(-step,Math.min(climb,y-e.y)));
}
function finishAttackRun(e){
 e.attackAim=null;
 e.passes=(e.passes||0)+1;
 e.fallbackY=Math.max(65,e.y-58);
 e.breakUntil=state.time+Math.min(e.interval*0.44,e.type==='bomber'?1.45:0.95);
}
function patrolSalvoGap(){return aggressiveMode()?0.26:0.45;}
function preparePatrolAttack(e){
 const role=patrolRoles[e.type];
 if(!role?.windup||e.attackAim||e.secondaryCharge||e.y<65||e.fire>role.windup||state.time<(e.breakUntil??0))return;
 if(e.type==='scout'&&e.y<110)return;
 // A shared firing gap keeps a formation from releasing all its shots at once.
 const at=Math.max(state.time+role.windup,state.nextSalvoAt??0);
 if(at>state.time+role.windup+0.25)return;
 e.attackAim={x:state.player.x,y:PY,at,start:state.time};
 state.nextSalvoAt=at+patrolSalvoGap();
}
function paintPatrolCharge(e){
 const aim=e.attackAim;
 if(!aim)return;
 const progress=Math.min(1,(state.time-aim.start)/(aim.at-aim.start));
 const color=typeof hostileStyle==='function'?hostileStyle({launcher:e.type})[1]:'#ff537f';
 ctx.save();ctx.translate(e.x,e.y+20);
 ctx.globalAlpha=0.35+0.65*progress;
 ctx.shadowColor=color;ctx.shadowBlur=12;ctx.fillStyle=color;
 ctx.beginPath();ctx.arc(0,0,2+progress*5,0,2*Math.PI);ctx.fill();
 ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(0,0,1+progress*2,0,2*Math.PI);ctx.fill();ctx.restore();
}
function movePatrolShip(e,dt){
 const age=state.time-e.arrival,side=e.base<W/2?1:-1;
 let targetY;
 if(e.type==='gunship'){
  // Strafe between passes, then hold the lane while the cannons charge.
  if(!e.volleyCharge)e.x+=Math.max(-110*spread()*dt,Math.min(110*spread()*dt,e.base+side*110*spread()*Math.sin(age*0.72)-e.x));
  targetY=213;
 }else{
  const phase=age*0.74;
  e.x=e.base+side*132*spread()*Math.sin(phase);
  targetY=245-70*Math.cos(phase);
 }
 const wander=roam(e);
 e.x+=(wander.x-roam(e,state.time-dt).x)*(e.volleyCharge?0.4:1);targetY+=wander.y;
 if(state.gate)targetY=Math.max(targetY,gateY()+e.r+55);
 e.y+=Math.max(-e.speed*dt,Math.min(e.speed*dt,targetY-e.y));
}
function placeRepairStation(sector,gateDistance){
 if(REPAIR_STATION_SECTORS.has(sector))state.station={x:W/2,at:gateDistance-155,used:false,docking:null};
}
function stationY(station){return BASE_PY+state.distance-station.at;}
function safeStation(){
 const station=state.station;
 return station&&(!state.journey||station.beforeBajork)&&!state.gate&&!battleActive()?station:null;
}
function withinDockRange(station){
 return Math.hypot(state.player.x-station.x,PY-(stationY(station)+DOCK_BAY_OFFSET))<=DOCK_RANGE;
}
function requestDock(){
 const station=safeStation();
 if(state.mode!=='playing'||!station||station.used||station.docking||!withinDockRange(station))return false;
 const p=state.player,berthY=stationY(station)+DOCK_BAY_OFFSET;
 const fullRepairTime=station.beforeBajork?4:FULL_STATION_REPAIR_TIME;
 const repairTime=fullRepairTime*Math.max(
  (p.maxHull-p.hull)/p.maxHull,
  (p.maxShield-p.shield)/p.maxShield
 );
 station.docking={elapsed:0,x:p.x,y:PY,approachY:Math.min(H-64,berthY+112),repairTime,fullRepairTime,startHull:p.hull,startShield:p.shield};
 clearFlightInput();
 p.vx=0;
 return true;
}
function updateDocking(station,dt){
 const docking=station.docking,p=state.player,berthY=stationY(station)+DOCK_BAY_OFFSET;
 docking.elapsed+=dt;
 const alignTime=DOCK_APPROACH_TIME*0.43;
 if(docking.elapsed<alignTime){
  const t=docking.elapsed/alignTime;
  p.x=docking.x+(station.x-docking.x)*t;
  PY=docking.y+(docking.approachY-docking.y)*t;
  return;
 }
 p.x=station.x;
 if(docking.elapsed<DOCK_APPROACH_TIME){
  const t=(docking.elapsed-alignTime)/(DOCK_APPROACH_TIME-alignTime);
  PY=docking.approachY+(berthY-docking.approachY)*t;
  return;
 }
 const serviceTime=docking.elapsed-DOCK_APPROACH_TIME;
 const restoredFraction=serviceTime/docking.fullRepairTime;
 const complete=serviceTime>=docking.repairTime;
 p.hull=complete?p.maxHull:Math.min(p.maxHull,docking.startHull+p.maxHull*restoredFraction);
 p.shield=complete?p.maxShield:Math.min(p.maxShield,docking.startShield+p.maxShield*restoredFraction);
 const exit=Math.max(0,Math.min(1,(serviceTime-docking.repairTime)/DOCK_EXIT_TIME));
 PY=berthY+(docking.approachY-berthY)*exit;
 if(exit<1)return;
 station.docking=null;station.used=true;clearFlightInput();
 state.notice={text:'REPAIRS COMPLETE / HULL AND SHIELDS RESTORED',until:state.time+4};
 tone('refitInstall');
}
function stationPrompt(station){
 const docking=station.docking;
 if(docking){
  if(docking.elapsed<DOCK_APPROACH_TIME)return 'DOCKING / ALIGNING WITH BAY';
  const remaining=docking.repairTime-(docking.elapsed-DOCK_APPROACH_TIME);
  return remaining>0?`RESTORING HULL AND SHIELDS / ${remaining.toFixed(1)}s`:'REPAIRS COMPLETE / LEAVING BAY';
 }
 if(station.beforeBajork){
  if(state.player.hull>=state.player.maxHull&&state.player.shield>=state.player.maxShield)return 'READY FOR BAJORK / HOLD W TO ADVANCE';
  return withinDockRange(station)?'PRESS C TO DOCK BEFORE BAJORK':'APPROACH THE REPAIR STATION / CENTER ON THE BAY';
 }
 return withinDockRange(station)?'PRESS C TO RESTORE HULL AND SHIELDS':'DOCK AT NEARBY STATION AHEAD';
}
function update(dt,syncHud=true){
 if(ui.quitDialog?.open===true)return;
 if(state.dogfight){dogfightMode.update(dt,syncHud);return;}
 if(state.mode==='cutscene'){updateBajorkEntrance(dt);return;}
 if(state.mode==='rescue'){updateWayfarerWarp(dt);return;}
 if(state.mode==='departure'){updateWayfarerDeparture(dt);return;}
 if(state.mode==='dying'){state.deathTimer+=dt;for(const v of state.particles){v.x+=v.vx*dt;v.y+=v.vy*dt;v.life-=dt;}state.particles=state.particles.filter(v=>v.life>0);if(state.deathTimer>=1.4)showDefeat();return;}
 if(state.mode!=='playing')return;state.time+=dt;const p=state.player;
 const station=safeStation();
 if(station?.docking){state.engineGlow=0;updateDocking(station,dt);if(syncHud)hud();return;}
 const retreat=flightHeld('KeyS')||flightHeld('ArrowDown'),forward=(flightHeld('KeyW')||flightHeld('ArrowUp'))&&!retreat,left=flightHeld('KeyA')||flightHeld('ArrowLeft'),right=flightHeld('KeyD')||flightHeld('ArrowRight');
 const arena=state.gate&&gateY()>=BLOCKADE_ARENA_Y-0.01;
 const barrier=wayfarerBarrier();
 const defensiveLine=barrier?.y??(fleetLowerApproach()?WAYFARER_BARRIER_Y:0);
 const previousY=PY,flightScale=state.arcade?.speedScale??1;
 const flightTop=Math.max(arena?200:360,defensiveLine?defensiveLine+FLEET_LINE_CLEARANCE:0),flightBottom=state.counterattack?.phase==='defend'?H-245:arena?H-90:H-130;
 if(retreat)PY=Math.min(Math.max(PY,flightBottom),PY+210*flightScale*dt);else if(forward)PY=Math.max(Math.min(PY,flightTop),PY-210*flightScale*dt);
 if(state.gate)PY=Math.max(PY,gateY()+gateStandOff());
 const edge=state.arcade&&state.arcade.theme!=='starfighter'
  ?arcadeMode.sideClearance(state.arcade.ship,typeof retroGraphics==='function'&&retroGraphics()):48;
 const previousX=p.x;p.x=Math.max(edge,Math.min(W-edge,p.x+((right?1:0)-(left?1:0))*280*flightScale*dt));if(dt>0){
  const smoothing=Math.exp(-dt*10);
  p.vx=(p.vx||0)*smoothing+(p.x-previousX)/dt*(1-smoothing);
 }
 const transiting=!state.journey&&!state.hadEnemies&&!state.gate&&state.enemies.length===0&&state.next>0;
 const cruising=state.journey&&!state.gate&&!state.enemies.some(e=>e.hull>0),patrol=nextPatrol();
 const needsPreBattleRepairs=station?.beforeBajork&&!station.used&&(p.hull<p.maxHull||p.shield<p.maxShield);
 const speed=state.bell||state.arcade||battleActive()?0:needsPreBattleRepairs?340:transiting?(station&&!station.used?340:1400):cruising?650:170;
 const limit=state.gate?Math.min(ROUTE,state.gate.at-BASE_PY+BLOCKADE_ARENA_Y,state.gate.at-BASE_PY+PY-gateStandOff()):patrol?patrol.at:state.next<encounters.length?encounters[state.next].at:ROUTE;
 const before=state.distance,wreck=state.journey?.wreck;
 let routeLimit=limit;
 if(needsPreBattleRepairs){
  // Hold at the bay so holding W cannot carry a damaged ship straight into the ambush.
  routeLimit=Math.min(routeLimit,station.at+PY-BASE_PY-DOCK_BAY_OFFSET);
 }
 if(wreck&&wreckInLane(wreck,p.x)&&wreckY(wreck)<PY+WRECK_HALF_HEIGHT){
  PY=Math.max(PY,wreckY(wreck)+WRECK_HALF_HEIGHT+30);
  routeLimit=Math.min(routeLimit,wreck.at-BASE_PY+PY-WRECK_HALF_HEIGHT-30);
 }
 state.distance=Math.max(before,Math.min(routeLimit,before+(forward?speed*dt:0)));
 const advance=state.distance-before;
 // Use actual travel so blocked controls do not light the engines.
 if(dt>0){
  const thrust=state.counterattack?.phase==='retreat'?1:Math.min(1,Math.hypot((p.x-previousX)/280,(PY-previousY)/210,advance/340)/dt);
  const glow=state.engineGlow??0;
  state.engineGlow=glow+(thrust-glow)*(1-Math.exp(-dt*(thrust>glow?18:9)));
 }
 // The sky eases toward the ship's position so it never lurches when flight speed changes.
 state.view=state.view===undefined||Math.abs(state.distance-state.view)>3000?state.distance:state.view+(state.distance-state.view)*Math.min(1,dt*2.5);
 if(state.gate)state.gate.flash=Math.max(0,state.gate.flash-dt);
 for(const field of['disruptorFlash','flash','targetCooldown','spreadCooldown','quantumCooldown','lanceCooldown','barrageCooldown'])p[field]=Math.max(0,(p[field]||0)-dt);tickImpacts(p,dt);
 reloadTorpedoes(p,dt);
 updateTargetPhaser();
 // Only recharge the part of this simulation step beyond the damage delay.
 const rechargeTime=Math.min(dt,Math.max(0,state.time-p.lastHit-SHIELD_DELAY));
 p.shield=Math.min(p.maxShield,p.shield+p.recharge*rechargeTime);
 if(state.arcade)arcadeMode.tickWeapons(dt);
 else{
 updatePrimary(flightHeld('Space'));if(flightHeld('KeyE')||p.torpedoQueued)torpedo();
 for(const[key,id]of[['KeyQ','spread'],['KeyF','quantum'],['KeyX','lance']])if(flightHeld(key))specialWeapon(id);
 updateBarrage();
 if(!state.bell)updateJourney();
 }
 updateRebuild();
 if(state.mode!=='playing')return;
 if(!state.bell)announceWeapons();updateScenery(dt);updateEscortAlly(dt);
 if(state.mode!=='playing')return;
 updateBlockade(dt);
 if(state.mode==='story')return;
 updateUltimate(dt);
 if(state.hadEnemies&&!state.enemies.some(e=>e.hull>0&&e.arrival<=state.time)){const pending=state.enemies.filter(e=>e.hull>0);if(pending.length){const earliest=Math.min(...pending.map(e=>e.arrival));for(const e of pending)e.arrival=Math.max(state.time,e.arrival-Math.max(0,earliest-state.time-0.6));}}
 if(state.distance>=state.supply){
  const large=Math.floor(state.supply/2300)%3===0;
  dropShieldPickup({x:120+state.supply*0.37%560,y:-40,amount:large?55:25});
  // Keep the supply schedule moving even when an opening pickup is skipped.
  state.supply+=2300;
 }
 state.attackBudget=Math.min(state.arcade?.theme==='starfighter'?3:2,(state.attackBudget??1)+dt*difficultyRules().attackRate*(state.arcade?.theme==='starfighter'?1.30:1));
 for(const e of state.enemies){
  if(e.hull<=0||state.time<e.arrival)continue;
  if(e.riftKind){riftwatch.move(e,dt);continue;}
  if(e.bellHull){bellLine.move(e,dt);e.flash=Math.max(0,e.flash-dt);tickImpacts(e,dt);continue;}
  if(state.arcade?.held===e){ /* Position locked. Weapons and shields still update below. */ }
  else if(state.counterattack?.phase==='retreat'){
   const targetY=Math.max(80,PY-185-(e.base%110)),targetX=.72*e.base+.28*p.x;
   e.y+=Math.max(-65*dt,Math.min(e.speed*dt,targetY-e.y));
   e.x+=Math.max(-95*dt,Math.min(95*dt,targetX-e.x));
  }
  else if(e.type==='dreadnought')e.y=Math.min(e.formationY,e.y+e.speed*dt);
  else if(Object.hasOwn(HAZARD_SHIPS,e.type))moveHazard(e,dt);
  else if(e.type==='turret'){
   const mountY=e.base<W/2?170:208;
   e.y=Math.min(mountY,e.y+e.speed*dt);
  }else if(patrolRoles[e.type]){
   moveAttackRun(e,dt,advance,forward);
  }else if(e.type==='gunship'||e.type==='corvette'){
   movePatrolShip(e,dt);
  }else{
   const guardLine=state.gate?gateY()+e.r+55:-Infinity,cruiseY=e.imperialDeathStar?e.r+42:e.type==='cube'?150:e.type==='swarm'||e.type==='sphere'?155+(Math.floor(e.base)%4)*40:230;
   const wander=e.type==='bajork'||Object.hasOwn(MINIBOSSES,e.type)?{x:0,y:0}:roam(e),lineY=cruiseY+wander.y;
   // Final defenders stay on the player's side of the anchored forcefield.
   e.y=Math.max(guardLine,Math.min(Math.max(lineY,guardLine),e.y+(e.speed+(forward?45:0))*dt+(state.gate?advance:0)));
   if(e.type==='swarm'||e.type==='sphere')e.x=e.base+Math.sin(state.time*(e.type==='swarm'?2.2:1.35)+e.base)*(e.type==='swarm'?155:105);
   else if(e.type==='skirmisher'){
    const edge=e.base<W/2?0.12*W:0.88*W;
    const sweep=(1-Math.cos((state.time-e.arrival)*0.9))/2;
    e.x=edge+(W-2*edge)*sweep;
   }
   else if(!e.volleyCharge||!e.weave){
    const target=e.base+Math.sin(e.weave?(state.time-e.arrival)*0.85:state.time*0.35+e.base)*(e.weave??28)+wander.x;
    // Ease across, so resuming after a volley never jumps.
    e.x+=Math.max(-260*dt,Math.min(260*dt,target-e.x));
   }
  }
  if(Object.hasOwn(MINIBOSSES,e.type))updateMiniBoss(e,dt);
  if(barrier)e.y=Math.min(e.y,barrier.y-e.r-6);
  e.x=Math.max(e.r+15,Math.min(W-e.r-15,e.x));e.flash=Math.max(0,e.flash-dt);tickImpacts(e,dt);e.fire-=dt;updateEnemyShield(e,dt);
 }
 // Resolve the active beam again at final enemy positions, matching the rendered frame.
 if(state.arcade)arcadeMode.resolveHeavyBeam();
 updateCrossfire();
 const enemyCount=state.enemies.length,cursor=(state.attackCursor||0)%Math.max(1,enemyCount);
 for(let index=0;index<enemyCount;index++){
  const e=state.enemies[(cursor+index)%enemyCount];
  if(e.riftKind||e.bellHull||e.hull<=0||state.time<e.arrival||e.crossfire)continue;
  if(!e.attackAim)updateSecondaryBattery(e,dt);
  preparePatrolAttack(e);
  if(e.volleyCharge){
   if(e.type==='bajork')updateCommanderVolley(e,dt);
   else updateChargedVolley(e,dt);
  }
  else if(!e.secondaryCharge&&e.fire<=0&&e.y>20&&state.attackBudget>=1){
   if(patrolRoles[e.type]?.windup){
    if(!e.attackAim||state.time<e.attackAim.at||state.time<(state.salvoReadyAt??0))continue;
    if(!enemyVolley(e,e.attackAim))continue;
    state.salvoReadyAt=state.time+patrolSalvoGap();
    finishAttackRun(e);
   }else{
    enemyVolley(e);
    if(e.type==='lancer'&&state.beams.some(b=>b.owner===e&&!b.fired))finishAttackRun(e);
   }
   state.attackBudget--;e.fire=e.interval;
  }
 }
 state.attackCursor=(cursor+1)%Math.max(1,enemyCount);
 if(state.arcade?.boltBoss)arcadeMode.tickBossBolt(dt>0?(PY-previousY)/dt:0);
 updateWayfarer(dt);
 if(state.mode==='rescue')return;
 for(const s of state.shots){if(s.life<=0)continue;if(s.side==='enemy')steerEnemyShot(s,dt);const oldY=s.y;s.x+=s.vx*dt;s.y+=s.vy*dt;s.life-=dt;
  if(s.side==='enemy'&&crossesWayfarerBarrier(oldY,s.y,s.r)){s.life=0;markWayfarerBarrierHit(s.x);continue;}
  if(hitWreckfield(s,oldY)||hitRock(s,oldY)){s.life=0;continue;}
  if(state.gate&&s.x>40*W/800&&s.x<760*W/800&&Math.min(oldY,s.y)-s.r<=gateY()+14&&Math.max(oldY,s.y)+s.r>=gateY()-14){s.life=0;if(s.side==='player'){
   hitGate(s.damage,s.x,gateY());
   if(s.kind==='torpedo')tone('torpedoImpact');
  }continue;}
  if(s.side==='enemy'){if(state.bell&&bellLine.convoyHit(s,oldY))continue;if(splitMortar(s))continue;if(projectileOverlaps(s,p.x,PY,30+s.r)){damage(p,Math.min(s.damage,difficultyRules().maxHit),s.x,s.y,s.shieldPressure?'shieldBreaker':undefined);s.life=0;burst(s.x,s.y,p.shield>0?'#79dfff':'#ffb067',6);}else if(!counterattackStationHit(s,oldY))hitWayfarer(s);}else{for(const e of state.enemies){if(state.time>=e.arrival&&e.hull>0&&!s.struck?.includes(e)&&projectileOverlaps(s,e.x,e.y,e.r+s.r)){damage(e,s.damage,s.x,s.y,s.kind,false,s.cubeDamage);if(s.kind==='torpedo')detonateTorpedo(s,e);if(!s.pierce)s.life=0;burst(s.x,s.y,typeof weaponVisual==='function'?weaponVisual(s).color:s.quantum?'#9cddff':s.kind==='torpedo'?'#ff664b':'#ff9b42',s.kind==='torpedo'?25:5);if(s.pierce){s.struck.push(e);continue;}break;}}}}
 for(const beam of state.beams){beam.age+=dt;if(beam.owner.hull<=0&&!beam.fired){beam.age=99;continue;}
  const lock=state.difficulty==='q'?0.35:state.difficulty==='easy'?0.55:state.difficulty==='hard'?0.4:0.45;
  if(!beam.fired&&beam.age<beam.charge-lock){const lead=state.difficulty==='q'?0.55:state.difficulty==='easy'?0.25:state.difficulty==='hard'?0.45:0.35,target=Math.max(120,Math.min(W-120,p.x+(p.vx||0)*lead))+(beam.fan||0);beam.aimX+=(target-beam.aimX)*(1-Math.exp(-dt*(aggressiveMode()?5:3)));beam.aimY=PY;beam.x=beam.owner.x+(beam.offset||0);beam.y=beam.owner.y+(beam.originY??20);}
  // The dish keeps moving even after the aim point locks. The damage ray and art share this mount.
  if(beam.superlaser&&!beam.fired){beam.x=beam.owner.x+beam.offset;beam.y=beam.owner.y+beam.originY;}
  if(!beam.fired&&beam.age>=beam.charge){
   beam.fired=true;
   // Start the reload after the last beam and give the bridge a brief reprieve.
   if(beam.owner.type==='lancer'){
    beam.owner.fire=beam.owner.interval;
    state.salvoReadyAt=state.time+0.6;
   }
   tone(beam.owner.type==='cube'?'borgBeam':'enemyBeam');
   const slope=(beam.aimX-beam.x)/Math.max(1,(beam.aimY??PY)-beam.y);
   if(crossesWayfarerBarrier(beam.y,PY)){
    beam.blockedY=wayfarerBarrier().y;
    beam.blockedX=beam.x+slope*(beam.blockedY-beam.y);
    markWayfarerBarrierHit(beam.blockedX);
   }else{
    const hitX=beam.x+slope*(PY-beam.y);
    if((!state.gate||beam.y>=gateY())&&Math.abs(p.x-hitX)<(beam.owner.imperialDeathStar?45:35))damage(p,Math.min(beam.damage,difficultyRules().maxHit*(beam.owner.imperialDeathStar?1.35:1)),beam.x,beam.y);
   }
  }
 }
 state.beams=state.beams.filter(b=>b.age<b.charge+(b.superlaser?.45:.22));
 state.shots=state.shots.filter(s=>s.life>0&&s.y>-70&&s.y<H+70&&s.x>-70&&s.x<W+70);
 state.enemies=state.enemies.filter(e=>{if(e.hull>0)return true;if(e.gone)return false;if(e.riftKind)riftwatch.killed(e);if(e.bellHull&&state.arcade?.bellRun)bellArcade.killed(e);if(e.wing?.opening&&!e.wing.defensive)scatterPicket();if(e.name==='FEZ GAZAR')transmit('defeat-gazar','PATROL COMMANDER FEZ GAZAR','Then log it as something else. Bajork holds the next lane, USS Reckoning, and he does not file reports.');if(e.type==='courier')courierCaught();if(e.type==='mine'){burst(e.x,e.y,'#ff6a3d',14);return false;}if(e.type==='cube'){state.respawnsSuppressed=true;state.notice={text:state.arcade?.theme==='starfighter'?'DEATH STAR DESTROYED / REINFORCEMENTS CUT OFF':'COMMAND CUBE DESTROYED / REINFORCEMENTS CUT OFF',until:state.time+5};}if(Object.hasOwn(MINIBOSSES,e.type))miniBossDefeated(e);state.kills++;burst(e.x,e.y,'#ffb25d',35);tone('explosion');dropHullSalvage(e);dropShieldSalvage(e);return false;});
 if(state.playtest==='obsidian'&&state.enemies.length===0){
  state.mode='won';clearFlightInput();state.shots=[];
  overlay('Obsidian Armada','Fifteen down','Engineering reports that the enemy lances were most effective at lighting up the viewscreen.','Begin patrol');
  return;
 }
 if(state.arcade)arcadeMode.update(dt);
 if(state.respawnsSuppressed&&!state.arcade)state.enemies=state.enemies.filter(e=>e.ambusher||e.arrival<=state.time);
 updateCounterattack(dt);
 if(state.mode!=='playing')return;
 reinforce();
 updateHorde();
 if(state.gate&&!gateLocked())state.gate.fieldDroppedAt??=state.time;
 if(!state.counterattack&&state.journey?.inCombat&&state.enemies.length===0&&!ambushDeploying()&&nextPatrol()){
  state.journey.inCombat=false;state.shots=state.shots.filter(s=>s.side!=='enemy');state.beams=[];state.quietUntil=state.time+0.4;
  if(state.next===4&&nextPatrol().final){
   state.station={x:W/2,at:nextPatrol().at-340,used:false,docking:null,beforeBajork:true};
   state.horde=null;
   state.notice={text:'REPAIR STATION AHEAD / SERVICE BEFORE BAJORK',until:state.time+4};
  }else state.notice={text:'AREA SECURED / HOLD W TO ADVANCE',until:state.time+4};
 }
 const sectorCleared=state.hadEnemies&&state.enemies.length===0&&!ambushDeploying()&&!nextPatrol();
 if(sectorCleared){state.hadEnemies=false;if(state.journey)state.journey.inCombat=false;state.quietUntil=state.time+(aggressiveMode()?1.5:3);state.shots=[];state.beams=[];if(state.checkpoint&&!state.sectorHullDamaged&&p.hull>0&&p.hull>=state.checkpoint.player.hull){p.shield=Math.min(p.maxShield,p.shield+15);state.notice={text:'CLEAN FIGHT / NO HULL DAMAGE / +15 SHIELDS',until:state.time+3};tone('pickup');}}
 if(sectorCleared&&state.gate?.fleetDefense&&p.hull>0){
  breachBlockade(state.gate);
  if(state.mode!=='playing')return;
 }
 for(const item of state.pickups){item.y+=advance+dt*24;if(p.hull>0&&Math.hypot(item.x-p.x,item.y-PY)<46){
  if(item.kind==='hull'){const recovered=Math.min(item.amount,p.maxHull-p.hull);p.hull+=recovered;state.notice={text:`HULL REPAIR / +${Math.ceil(recovered)} STRUCTURAL INTEGRITY`,until:state.time+2.5};}
  else{
   const limit=shieldLimit();
   // Keep shield packs on the field until they can actually restore charge.
   // This also respects the temporary capacity during the opening repair sequence.
   if(p.shield>=limit)continue;
   p.shield=Math.min(limit,p.shield+(item.amount??25));
  }
  item.used=true;burst(p.x,PY,item.kind==='hull'?'#ffc174':'#71efff',22);tone('pickup');
 }}
 state.pickups=state.pickups.filter(i=>!i.used&&i.y<H+30);
 for(const v of state.particles){v.x+=v.vx*dt;v.y+=v.vy*dt;v.life-=dt;}state.particles=state.particles.filter(v=>v.life>0);
 state.traces=(state.traces||[]).filter(trace=>{
  if(trace.forward)return trace.life>0&&state.forwardBeam?.trace===trace;
  trace.life=trace.lockTarget?trace.duration-(state.time-trace.firedAt):trace.life-dt;
  return trace.life>0;
 });
 for(const trace of state.traces){
  if(!trace.lockTarget)continue;
  trace.x=state.player.x;
  trace.y=PY-35;
  if(trace.lockTarget.hull>0){
   trace.endX=trace.lockTarget.x;
   trace.endY=trace.lockTarget.y;
  }
 }
 if(state.bell&&p.hull>0){bellLine.advance(dt);syncAmbushSiren();updateAlarm();if(syncHud||state.mode!=='playing')hud();return;}
 if(p.hull<=0){beginDeath();}else if(state.pendingRefit&&state.enemies.length===0){state.pendingRefit=false;offerUpgrades();}else if(!state.gate&&!state.journey&&state.distance>=ROUTE&&state.enemies.length===0&&state.next===encounters.length){if(showStory('extract'))return;state.mode='won';clearFlightInput();overlay('Extraction complete','Patrol survived',`${state.kills} hostiles destroyed. Structural integrity: ${Math.ceil(p.hull)} / ${p.maxHull}. Refits installed: ${state.upgrades.length}.`,'Fly again');}syncAmbushSiren();updateAlarm();if(syncHud||state.mode!=='playing')hud();
}
const gameModeSelector=document.getElementById('gameMode');
ui.difficulty.addEventListener?.('change',updateArcadeMenuScore);
gameModeSelector.onchange=()=>{
 if(ui.gameShell.dataset)ui.gameShell.dataset.menuTheme=gameModeSelector.value||'campaign';
 const arcade=['arcade','rift','bell-arcade','starfighter'].includes(gameModeSelector.value),dogfight=gameModeSelector.value==='dogfight';
 if(typeof dogfightMode!=='undefined')dogfightMode.closePicker();
 showHowToPlay();
 ui.start.hidden=false;
 ui.start.textContent=dogfight||arcade?'Choose ship':'Begin patrol';
 showCampaignSlots();
 if(state.mode!=='briefing')return;
 if(gameModeSelector.value==='bell-arcade'){ui.label.hidden=false;ui.label.textContent='STARSHIP PATROL ARCADE 2.0';ui.title.textContent='The Bell Circuit';ui.message.textContent='Fly the Bell Line campaign’s six fields in an endless patrol. Recover lost signals, chain kills, and break the Glasswright and Listener formations. Choose any of five Federation ships. Beat your personal record.';return;}
 if(gameModeSelector.value==='rift'){ui.label.hidden=false;ui.label.textContent='STAR TREK ARCADE 2.0';ui.title.textContent='Riftwatch';ui.message.textContent='Fly your favorite Federation ship into a repeating frontier gauntlet. Rescue escape pods between attack runs, build a score chain, and face a cloaked warbird and a Borg interdictor.';return;}
 if(gameModeSelector.value==='bell'){ui.label.hidden=false;ui.label.textContent='A SECOND STARSHIP PATROL CAMPAIGN';ui.title.textContent='The Bell Line';ui.message.textContent='Six operations aboard the Reckoning. A distress signal is repeating across an abandoned relay chain. It has your voice.';return;}
 const campaign=!(arcade||dogfight);
 ui.label.hidden=true;
 ui.label.textContent='';
 ui.title.textContent=campaign?'The Halcyon Veil':dogfight?'Battle Arena':gameModeSelector.value==='starfighter'?'Star Wars Arcade':'Arcade';
 ui.message.textContent=dogfight
  ?'Pick a Federation ship and duel enemy vessels in open space. Fly with the mouse, fire Q, W, E and R weapons, and manage heavy shields.'
  :arcade
  ?(gameModeSelector.value==='starfighter'?'Choose a Rebel ship and survive Imperial attack waves. Laser cannons, ion weapons and proton torpedoes are at your command.':'Choose a loadout and survive escalating waves. Clear waves to earn points and recover hull and shields.')
  :'The USS Reckoning emerges from the Halcyon Veil crippled and outnumbered. Rebuild your ship, battle the Drazhi Directorate across 24 sectors, and free six civilian convoys before a mysterious force takes control of the corridor.';
};
const shieldRings=document.querySelector?.('.shield-rings');
function updateShieldRings(player){
 if(!shieldRings)return;
 const charge=shieldsOnline()?Math.max(0,Math.min(1,player.shield/player.maxShield)):0;
 shieldRings.classList.toggle('critical',charge>0&&charge*100<LOW_SHIELD);
 const rings=shieldRings.children;
 for(let i=0;i<rings.length;i++){
  const fill=Math.max(0,Math.min(1,charge*rings.length-i));
  const opacity=(0.08+0.72*fill).toFixed(3);
  if(rings[i].style.opacity!==opacity)rings[i].style.opacity=opacity;
 }
}
// Keep the same settings controls (and their listeners/values) in both screens.
function syncScreen(){
 const menu=state.mode==='briefing',screen=menu?'menu':'game';
 if(ui.gameShell.dataset)ui.gameShell.dataset.screen=screen;
 const menuPanels=document.getElementById('menuSettingsPanels');
 const settings=document.getElementById('missionSettingsPanel'),audioPanel=document.getElementById('audioSettingsPanel');
 if(!menuPanels?.append||!settings?.parentElement||!audioPanel?.parentElement)return;
 if(menu){
  if(settings.parentElement!==menuPanels)menuPanels.append(settings,audioPanel);
 }else if(settings.parentElement===menuPanels){
  document.getElementById('missionSettingsSlot').before(settings);
  document.getElementById('audioSettingsSlot').before(audioPanel);
  document.getElementById('menuSettings').open=false;
 }
}
// A portrait is optional: weapons and integrity always take priority.
let shipRenderObserver=null,shipRenderId=null,shipRenderWeaponPanel=null,shipRenderTheme=null;
function fitShipRender(){
 const panel=document.getElementById('shipRenderPanel');
 if(!panel?.parentElement)return;
 const hide=()=>{panel.hidden=true;};
 if(state.mode==='briefing'||state.dogfight||window.innerWidth<=1080||(state.arcade?.theme==='starfighter'&&!starfighterMode.url(state.arcade.ship)))return hide();
 const image=document.getElementById('shipRenderImage');
 if(!image.complete||!image.naturalWidth)return hide();
 const side=panel.parentElement,rect=side.getBoundingClientRect();
 const boxes=[...side.querySelectorAll('.panel')].filter(node=>node.getClientRects().length);
 const viewport=document.querySelector('.viewport');
 if(!boxes.length||!rect.width||!viewport)return hide();
 const lastBottom=Math.max(...boxes.map(node=>node.getBoundingClientRect().bottom));
 const bottom=Math.min(rect.top+window.innerHeight-82,window.innerHeight-12,viewport.getBoundingClientRect().bottom);
 const space=Math.floor(bottom-lastBottom-side.scrollTop-10);
 const height=Math.min(space,Math.round(rect.width*9/16)+23,190);
 if(height<95)return hide();
 if(panel.style.height!==height+'px')panel.style.height=height+'px';
 panel.hidden=false;
}
function syncShipRender(){
 const panel=document.getElementById('shipRenderPanel');
 if(!panel?.parentElement)return;
 const id=state.mode==='briefing'||state.dogfight?null:state.arcade?.ship??'reckoning';
 const weapons=document.getElementById('arcadePanels')?.firstElementChild;
 const theme=state.arcade?.theme??null;
 if(id===shipRenderId&&weapons===shipRenderWeaponPanel&&theme===shipRenderTheme)return;
 shipRenderId=id;shipRenderWeaponPanel=weapons;shipRenderTheme=theme;
 shipRenderObserver?.disconnect();
 panel.hidden=true;
 if(!id||(theme==='starfighter'&&!starfighterMode.url(id)))return;
 const image=document.getElementById('shipRenderImage');
 image.onload=fitShipRender;image.onerror=fitShipRender;
 image.src=theme==='starfighter'?starfighterMode.url(id):dogfightMode.portraitUrl(id);
 document.getElementById('shipRenderCaption').textContent=theme==='starfighter'?starfighterMode.ships[id].name:dogfightMode.SHIPS[id].name;
 if(typeof ResizeObserver==='function'){
  shipRenderObserver??=new ResizeObserver(fitShipRender);
  for(const node of panel.parentElement.querySelectorAll('.panel'))shipRenderObserver.observe(node);
  const viewport=document.querySelector('.viewport');
  if(viewport)shipRenderObserver.observe(viewport);
 }
 requestAnimationFrame(fitShipRender);
}
window.addEventListener('resize',fitShipRender);
function hud(){const p=state.player;
 syncScreen();const mast=document.getElementById('campaignMasthead'),mastText=state.bell?'THE BELL LINE':state.arcade?.bellRun?'THE BELL CIRCUIT':'Halcyon Veil';if(mast&&mast.textContent!==mastText)mast.textContent=mastText;
 if(ui.gameShell.dataset){ui.gameShell.dataset.mode=state.dogfight?'dogfight':state.bell?'bell':state.arcade?'arcade':'';ui.gameShell.dataset.arcadeTheme=state.arcade?.theme??'';}
 const shipName=document.querySelector?.('.ship-name');if(shipName&&!state.dogfight)shipName.textContent=state.arcade?(state.arcade.theme==='starfighter'?starfighterMode.ships[state.arcade.ship].name:dogfightMode.SHIPS[state.arcade.ship].name):'USS Reckoning';
 ui.gameShell.classList?.toggle('opening-emergency',Boolean(state.mode==='playing'&&state.rebuild&&state.rebuild.stage<3));
 if(state.dogfight){syncShipRender();ui.gameShell.dataset&&(ui.gameShell.dataset.boot='3');dogfightMode.hud();if(typeof mobileControls!=='undefined')mobileControls.sync();return;}
 document.getElementById('campaignRouteReadouts').hidden=Boolean(state.arcade);
 const boot=leavingVeil()&&state.mode==='playing'?Math.min(3,Math.floor(state.time/0.68)):3;
 if(ui.gameShell.dataset&&ui.gameShell.dataset.boot!==String(boot))ui.gameShell.dataset.boot=String(boot);
 ui.gameShell.classList?.toggle('restored',Boolean(retrofitVisible()&&disruptorOnline()));
 updateShieldRings(p);
 const shieldStatus=shieldStatusText(),statusRow=document.getElementById('shieldStatusRow');
 if(statusRow){statusRow.hidden=!shieldStatus;if(shieldStatus){const label=document.getElementById('shieldStatus');label.textContent=shieldStatus;label.className=p.shield<=0?'critical shields-down':'';}}
ui.shield.max=p.maxShield;ui.hull.max=p.maxHull;ui.shield.value=p.shield;ui.hull.value=p.hull;ui.shieldText.textContent=`${Math.ceil(p.shield)} / ${p.maxShield}`;ui.hullText.textContent=`${Math.ceil(p.hull)} / ${p.maxHull}`;ui.distance.value=state.distance;ui.distanceText.textContent=`${Math.floor(state.distance/ROUTE*100)}%`;ui.kills.textContent=state.kills;
 const mission=missionStatus();missionUI.missionGoal.textContent=mission.opened===6?'All convoys clear':mission.goal;missionUI.missionTarget.textContent=state.gate?.boss?`${state.gate.boss.name}: ${state.gate.boss.role}`:`Target: ${mission.target}`;missionUI.missionProgress.textContent=`${mission.opened}/6 civilian routes opened`;
 missionUI.commsSpeaker.textContent=state.comms?.speaker??'FLEET OPS';missionUI.commsMessage.textContent=state.comms?.text??mission.objective;
 const forward=forwardPhaserSelected();
 const unidentified=state.mode==='briefing'||rebuildStage()===0;
 ui.primaryLabel.textContent=unidentified?'OFFLINE':forward?'Forward phaser':'Disruptor';
 if(forward){
  const beam=state.forwardBeam;
  ui.primaryMode.textContent=beam&&state.time<beam.start?'Charging':beam?.ramp?'Contact '+beam.ramp+'/6':'Tracking beam';
 }else ui.primaryMode.textContent=disruptorOnline()?(disruptorBurstSize()===1?'Single bolt':disruptorBurstSize()+'-bolt burst'):'Integrating';
 ui.primaryLabel.className=unidentified?'offline':!disruptorOnline()?'integrating':forward?'beam':'bolts';
 ui.switchPrimary.hidden=rebuildStage()<4||state.mode==='briefing';
 ui.switchPrimary.disabled=state.mode!=='playing'||Boolean(state.station?.docking);
 ui.switchTarget.textContent=forward?'Switch to disruptor':'Switch to phaser';
 const primaryRecovery=forward?FORWARD_CYCLE:DISRUPTOR_RECOVERY;
 const disruptorCooldown=Math.min(primaryRecovery,Math.max(0,p.disruptorReadyAt-state.time));
 ui.disruptorCharge.max=primaryRecovery;
 const wiring=state.rebuild?.stage===1&&state.rebuild.t0!=null;
 const completion=wiring?Math.min(1,(state.time-state.rebuild.t0)/REBUILD_BOLT_AFTER):0;
 ui.disruptorCharge.value=wiring?completion*primaryRecovery:unidentified||!disruptorOnline()?0:state.disruptorBurst?0:primaryRecovery-disruptorCooldown;
 ui.disruptorChargeText.textContent=wiring?Math.floor(completion*100)+'%':unidentified||!disruptorOnline()?'OFFLINE':state.disruptorBurst?'FIRING':disruptorCooldown>1e-8?
  `${(Math.ceil(disruptorCooldown*100)/100).toFixed(2)}s`:'READY';
 const reloading=p.torpedoAmmo<torpedoCapacity();
 ui.torpedo.max=torpedoCapacity();
 ui.torpedo.value=reloading?p.torpedoAmmo+1-p.torpedoRecharge/p.torpedoReload:p.torpedoAmmo;
 const reloadText=reloading?` · ${(Math.ceil(p.torpedoRecharge*10)/10).toFixed(1)}s`:'';
 ui.torpedoText.textContent=`${p.torpedoAmmo}/${torpedoCapacity()}${reloadText}`;
 const targetCooldown=p.targetCooldown||0;
 for(const element of weaponReadouts){
  const id=element.dataset.weapon;
  let visible=weaponUnlocked(id);
  if(id==='primarySwitch')visible=rebuildStage()>=4&&state.mode!=='briefing';
  if(id==='specials')visible=['target','barrage','spread','overload'].some(weaponUnlocked);
  const display=visible?'':'none';
  if(element.style.display!==display)element.style.display=display;
 }
 ui.targetCharge.max=TARGET_RECHARGE;
 ui.targetCharge.value=TARGET_RECHARGE-targetCooldown;
 ui.targetChargeText.textContent=targetCooldown>0?`${(Math.ceil(targetCooldown*10)/10).toFixed(1)}s`:'READY';
 const barrageCooldown=p.barrageCooldown||0;
 ui.barrageCharge.max=BARRAGE_RECHARGE;
 ui.barrageCharge.value=state.barrage?0:BARRAGE_RECHARGE-barrageCooldown;
 ui.barrageChargeText.textContent=state.barrage?`SWEEP ${Math.ceil(state.barrage.fired/BARRAGE_LANES)}/${BARRAGE_SWEEPS}`:barrageCooldown>0?
  `${(Math.ceil(barrageCooldown*10)/10).toFixed(1)}s`:'READY';
 for(const[meter,text,cooldown,full]of[[ui.spreadCharge,ui.spreadChargeText,p.spreadCooldown||0,SPREAD_RECHARGE],[ui.lanceCharge,ui.lanceChargeText,p.lanceCooldown||0,LANCE_RECHARGE]]){
  meter.max=full;meter.value=full-cooldown;
  text.textContent=cooldown>0?`${(Math.ceil(cooldown*10)/10).toFixed(1)}s`:'READY';
 }
 const quantumOwed=p.quantumCooldown||0,quantumFull=QUANTUM_RECHARGE;
 ui.quantumCharge.max=quantumFull;ui.quantumCharge.value=quantumFull-quantumOwed;
 ui.quantumChargeText.textContent=quantumOwed>0?`${(Math.ceil(quantumOwed*10)/10).toFixed(1)}s`:'READY';
 ui.ultimateCharge.max=ULTIMATE_CHARGE_TIME;
 ui.ultimateCharge.value=p.ultimateCharge;
 ui.ultimateChargeText.textContent=state.ultimate?
  (state.ultimate.fired?`SALVO ${state.ultimate.fired}/${ULTIMATE_SALVOS}`:'WINDUP'):
  p.ultimateCharge>=ULTIMATE_CHARGE_TIME?'READY':`${Math.floor(p.ultimateCharge/ULTIMATE_CHARGE_TIME*100)}%`;
 const recovery=state.time-p.lastHit<SHIELD_DELAY?`Recharge in ${Math.ceil(SHIELD_DELAY-state.time+p.lastHit)}s. Avoid incoming fire.`:`Shields recharging at ${p.recharge.toFixed(1)}/sec.`;
 ui.status.textContent=state.mode==='briefing'?'Awaiting departure.':state.mode==='lost'?'Structural integrity lost.':state.mode==='upgrade'?(state.moduleRefit?'Sector secured. Choose one module.':'Sector secured. Choose one refit.'):state.station?.docking?'Docking service in progress.':!shieldsOnline()?'Hull exposed. Shield emitters offline.':lowShields()?`Shields below 25%. ${recovery}`:p.shield>=p.maxShield?'Shields at full strength.':recovery;
 ui.distance.max=ROUTE;ui.sector.textContent=`${Math.max(1,state.next)} / ${encounters.length}`;
 const sectorRoute=encounters[Math.max(0,state.next-1)],sectorProgress=Math.max(0,Math.min(1,(state.distance-sectorRoute.at)/SECTOR_LENGTH));ui.sectorProgress.max=100;ui.sectorProgress.value=sectorProgress*100;ui.sectorDistance.textContent=`${Math.floor(sectorProgress*100)}%`;
 const counts={};for(const id of state.upgrades)counts[id]=(counts[id]||0)+1;
 const rewardSector=Math.min(encounters.length,state.journey||state.gate?Math.ceil(Math.max(1,state.next)/2)*2:(Math.floor(state.next/2)+1)*2);
 ui.build.textContent=(state.upgrades.length?Object.entries(counts).map(([id,n])=>`${upgrades[id].name} x${n}`).join(' | '):'No refits installed.')+` / Next ${rewardSector%REFIT_INTERVAL===0?'refit':'module'} after sector ${rewardSector}.`;
 ui.difficulty.disabled=!['briefing','lost','won'].includes(state.mode);
 const incoming=reinforcementCountdown();
 ui.threat.textContent=`${difficultyRules().name} / `+(areaSecured()&&state.station?.beforeBajork&&!state.station.used?'BAJORK AHEAD.':areaSecured()?'AREA SECURED / HOLD W OR UP TO ADVANCE.':incoming!==null?`Enemies are calling for reinforcements. Destroy them before the distress call goes out (${Math.ceil(incoming)}s).`:state.mode==='upgrade'?(state.moduleRefit?'Choose 1 module.':'Choose 1 refit.'):state.gate?.fleetDefense?'Command fleet engaged.':state.gate?'End-of-sector blockade. Destroy it to continue.':state.journey?(battleActive()?'BATTLEFIELD LOCKED / Maneuver and clear all hostiles.':'Hold W to cruise to the next patrol.'):'Hold W for fast transit.');
 if(state.journey)ui.threat.textContent+=` / Patrol ${state.journey.nextWave}/${encounters[state.journey.index].waves.length} / Sector route ${Math.floor(sectorProgress*100)}%.`;
 if(state.horde&&!state.horde.done&&state.horde.nextGroup>0)ui.threat.textContent+=` / Ambush: ${ambushShipsRemaining(state.horde)} more ships incoming.`;
 else if(state.horde&&!state.horde.done)ui.threat.textContent+=` / Ambush in ${Math.ceil(Math.max(0,state.horde.at-state.time))}s (${state.horde.wavesLeft} blitzes left).`;
 if(state.gate?.fleetDefense){
  const commander=state.enemies.find(e=>e.type==='bajork'&&e.hull>0);
  ui.threat.textContent+=commander?' / The Executioner':' / Flagship defeated. Clear the remaining ships to open the gate.';
 }else if(state.gate&&gateLocked())ui.threat.textContent+=' / Blockade shield locked until all defenders are destroyed.';
 const barrier=wayfarerBarrier();
 if(barrier)ui.threat.textContent+=` / Wayfarer forcefield ${(barrier.until-state.time).toFixed(1)}s. Enemy fire blocked. Your weapons pass through.`;
 if(state.gate?.boss&&state.gate.active){
  const boss=state.gate.boss;
  ui.threat.textContent+=boss.phase==='recovery'?' / Boss shield down. Fire now.':` / ${boss.name} charging ${boss.attack}.`;
  if(boss.maxShield)ui.threat.textContent+=` Shield ${Math.ceil(boss.shield)}/${boss.maxShield}.`;
 }
 if(state.gate&&!state.gate.fleetDefense&&!gateLocked()){ui.threat.textContent+=` / Blockade hull ${Math.ceil(100*state.gate.hp/state.gate.maxHp)}%.`;if(state.gate.armor)ui.threat.textContent+=' Armor reduces light hits.';if(state.gate.overdrive)ui.threat.textContent+=' Turrets in overdrive.';if(state.gate.heavyCharge)ui.threat.textContent+=state.gate.heavyCharge.remaining>0?` / Siege plasma in ${state.gate.heavyCharge.remaining.toFixed(1)}s - keep moving!`:' / Siege plasma charged - keep moving!';}
 if(state.counterattack)ui.threat.textContent=counterattackStatus();
 const station=safeStation();
 if(station&&!station.used&&state.mode==='playing')ui.threat.textContent+=` / ${stationPrompt(station)}`;
 const waiting=state.enemies.filter(e=>e.arrival>state.time);if(waiting.length&&!state.gate?.fleetDefense)ui.threat.textContent+=` / Enemy wing in ${Math.ceil(Math.min(...waiting.map(e=>e.arrival))-state.time)}s.`;
 ui.status.className=lowShields()?'small critical':'small';ui.shield.className=lowShields()?'critical':'';
 if(state.bell)bellLine.hud();
 if(state.arcade)arcadeMode.updateHud();
 syncShipRender();
 if(typeof mobileControls!=='undefined')mobileControls.sync();
}
function ellipse(x,y,rx,ry,fill,stroke){ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.stroke();}}
function metal(light,dark){const gradient=ctx.createLinearGradient(-40,-35,40,45);gradient.addColorStop(0,light);gradient.addColorStop(0.45,'#8da3b6');gradient.addColorStop(1,dark);return gradient;}
function shieldEffect(type,strength,flash,impacts,engines){
 if(type==='player'){
  if(typeof paintPropulsion==='function')paintPropulsion(ctx,leavingVeil()?Math.max(state.engineGlow??0,0.72)*(Math.sin(state.time*29)+Math.cos(state.time*17)>0.5?0.15:1):(state.engineGlow??0),state.player.vx??0,state.time,engines);
  if(state.forwardBeam&&typeof paintSaucerCharge==='function')paintSaucerCharge(ctx,state.forwardBeam,state.time);
  if(typeof paintShieldPhase==='function'){
   paintShieldPhase(ctx,impacts,strength);
   return;
  }
 }
 const advanced=ELITE_SHIPS[type]??VETERAN_SHIPS[type];
 const r=advanced?advanced.r+9:type==='player'?55:type==='cube'?115:type==='sphere'?30:type==='bajork'?99:type==='cruiser'?72:type==='raider'?51:type==='turret'?43:type==='fighter'?23:type==='gunship'?45:type==='corvette'?48:37;
 if(typeof paintShield==='function'){paintShield(ctx,r,type==='player'?0:strength,impacts,state.time);return;}
 if(type!=='player'&&strength>0){ctx.save();ctx.globalAlpha=(0.08+strength*0.16)*(strength<0.25?0.6+0.4*Math.sin(state.time*27):1);ellipse(0,0,r,r*1.15,null,'#7adaff');ctx.restore();}
 for(const impact of impacts){
  if(impact.layer==='secondary')continue;
  const age=0.55-impact.life,alpha=impact.life/0.55;
  ctx.save();ctx.scale(1,1.15);ctx.shadowColor='#6bbfff';ctx.shadowBlur=18;ctx.lineWidth=2+alpha*3;
  for(let ring=0;ring<3;ring++){ctx.globalAlpha=alpha*(1-ring*0.23)*(0.8+0.2*Math.sin(age*90+ring));ctx.strokeStyle=ring===0?'#e4faff':'#6bbdff';ctx.beginPath();const spread=0.12+age*1.4+ring*0.1;ctx.arc(0,0,r+ring*3,impact.angle-spread,impact.angle+spread);ctx.stroke();}
  ctx.globalAlpha=alpha*0.28;ellipse(Math.cos(impact.angle)*r,Math.sin(impact.angle)*r,13+age*25,8+age*12,'#9bf2ff');ctx.restore();
 }
 if(flash>0&&strength===0){ctx.save();ctx.globalAlpha=flash*1.4;ellipse(0,0,r*0.6,r*0.7,'#ffad6644');ctx.restore();}
}
function paintArcadeShip(c,id,x,y,size){
 if(state.arcade?.theme==='starfighter')return starfighterMode.paint(c,id,x,y,size);
 return dogfightMode.paintFederation(c,id,x,y,-Math.PI/2,size/dogfightMode.SHIPS[id].size);
}
function ship(x,y,type,shield,flash=0,impacts=[],radius,spriteLength){ctx.save();ctx.translate(x,y);
 if(type==='player'&&state.counterattack?.phase==='retreat')ctx.rotate(Math.PI);
 const arcadeShip=type==='player'&&state.arcade?.ship;
 if(state.arcade?.theme==='starfighter'){
  const length=arcadeShip?starfighterMode.size(arcadeShip):spriteLength||(type==='cube'?220: (radius?radius*2:(ELITE_SHIPS[type]??VETERAN_SHIPS[type])?.r*2||({fighter:29,swarm:40,scout:65,raider:93,cruiser:145,corvette:96,gunship:90,sphere:60}[type]??75)));
  starfighterMode.paint(ctx,arcadeShip||type,0,0,length,!arcadeShip);
  if(arcadeShip&&typeof paintShieldPhase==='function'){ctx.scale(length/120,length/120);paintShieldPhase(ctx,impacts,shield);}
  else if(spriteLength&&typeof paintShield==='function'){ctx.save();ctx.scale(type==='cube'?1:.68,type==='cube'?.87:.92);paintShield(ctx,spriteLength*.53,shield,impacts,state.time);ctx.restore();}
  else shieldEffect(type,shield,flash,impacts);
  ctx.restore();return;
 }
 if(arcadeShip&&arcadeShip!=='reckoning'&&paintArcadeShip(ctx,arcadeShip,0,0,110*arcadeMode.shipScale(arcadeShip))){
  const scale=arcadeMode.shipScale(arcadeShip);ctx.scale(scale,scale);
  shieldEffect(type,shield,flash,impacts,arcadeMode.engineOffsets(arcadeShip));ctx.restore();return;
 }
 if(typeof paintShip==='function'&&paintShip(ctx,type)){shieldEffect(type,shield,flash,impacts);ctx.restore();return;}
 if(type==='player'){ctx.shadowColor='#50bfff';ctx.shadowBlur=12;for(const s of[-1,1]){ctx.fillStyle='#57798e';ctx.fillRect(s*29-4,-4,8,42);ctx.fillStyle=metal('#e2eff8','#3c566e');ctx.fillRect(s*36-6,4,12,48);ctx.fillStyle='#76dcff';ctx.fillRect(s*36-3,15,6,30);ellipse(s*36,7,6,8,'#ff8b71');ctx.fillStyle='#d8f8ff';ctx.fillRect(s*36-1,18,2,24);}ctx.shadowBlur=0;ellipse(0,20,12,31,metal('#e4f0f7','#405b76'),'#506b84');ctx.fillStyle='#d5e3ec';ctx.fillRect(-6,-20,12,35);ellipse(0,-19,30,23,metal('#f1f5f7','#53728b'),'#6b91aa');ellipse(0,-20,24,18,null,'#7b98ae');ellipse(0,-20,18,13,null,'#839fb4');ellipse(0,-23,8,6,'#e5eff5','#7896aa');ctx.fillStyle='#6ac8ed';ctx.fillRect(-12,-12,24,3);
  ctx.lineWidth=0.6;ctx.strokeStyle='#526d8788';for(let i=0;i<12;i++){const a=i*Math.PI/6;ctx.beginPath();ctx.moveTo(Math.cos(a)*10,-20+Math.sin(a)*7);ctx.lineTo(Math.cos(a)*26,-20+Math.sin(a)*19);ctx.stroke();}
  for(let i=-2;i<=2;i++){ctx.fillStyle=i%2?'#ffe7ad':'#d5f5ff';ctx.fillRect(i*7-1,-35,2,2);}ctx.fillStyle='#f17875';ctx.fillRect(-28,-18,3,2);ctx.fillStyle='#88ffc4';ctx.fillRect(25,-18,3,2);
 }else{const s=type==='scout'?0.8:type==='raider'?1.15:1.65;ctx.scale(s,s);ctx.fillStyle=metal(type==='cruiser'?'#c4a0aa':'#b7d0a8',type==='cruiser'?'#47374c':'#294c45');ctx.strokeStyle='#b9d4a6';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,29);const points=type==='scout'?[[-10,5],[-37,-15],[-34,-25],[-10,-12],[0,-22],[10,-12],[34,-25],[37,-15],[10,5]]:type==='cruiser'?[[-16,18],[-38,10],[-37,-25],[-18,-25],[-12,-13],[0,-28],[12,-13],[18,-25],[37,-25],[38,10],[16,18]]:[[-13,8],[-36,-2],[-40,-23],[-14,-10],[0,-25],[14,-10],[40,-23],[36,-2],[13,8]];for(const[x,y]of points)ctx.lineTo(x,y);ctx.closePath();ctx.fill();ctx.stroke();ellipse(0,9,11,17,metal('#c0cdb3','#405951'),'#526b62');ctx.fillStyle='#ec7974';ctx.shadowColor='#ff6565';ctx.shadowBlur=8;ctx.fillRect(-35,-15,5,16);ctx.fillRect(30,-15,5,16);ctx.shadowBlur=0;ellipse(0,18,5,5,'#edb37c');ctx.strokeStyle='#243c42';for(const sign of[-1,1]){ctx.beginPath();ctx.moveTo(sign*12,-7);ctx.lineTo(sign*28,-13);ctx.lineTo(sign*28,0);ctx.stroke();}if(type==='cruiser'){ctx.fillStyle='#465466';ctx.fillRect(-24,-13,9,23);ctx.fillRect(15,-13,9,23);ctx.fillStyle=eWarnColor(flash);ellipse(-20,12,4,4,ctx.fillStyle);ellipse(20,12,4,4,ctx.fillStyle);}ctx.scale(1/s,1/s);}
 shieldEffect(type,shield,flash,impacts);ctx.restore();}
function eWarnColor(flash){return flash>0?'#fff6ca':'#f4a05e';}
function paintShipMeters(x,y,width,hull,shield,secondary=null,critical=false){
 const left=x-width/2;
 ctx.fillStyle='#263448';ctx.fillRect(left,y,width,4);
 ctx.fillStyle='#efb576';ctx.fillRect(left,y,width*hull,4);
 ctx.fillStyle='#263448';ctx.fillRect(left,y-7,width,3);
 ctx.fillStyle=critical?'#ff6565':'#7bd9ff';ctx.fillRect(left,y-7,width*shield,3);
 if(secondary!==null){
  ctx.fillStyle='#2f2942';ctx.fillRect(left,y-13,width,3);
  ctx.fillStyle='#c5a4fa';ctx.fillRect(left,y-13,width*secondary,3);
 }
}
function paintPlayerMeters(player,y){
 const fraction=player.shield/player.maxShield,critical=lowShields();
 paintShipMeters(player.x,y,66,player.hull/player.maxHull,fraction,null,critical);

 ctx.save();
 ctx.fillStyle='#08111de8';ctx.fillRect(player.x-38,y-27,76,18);
 ctx.fillStyle=critical?'#ff9494':'#bfeeff';
 ctx.font='bold 14px monospace';ctx.textAlign='center';
 ctx.fillText(`${Math.ceil(player.shield)}/${player.maxShield}`,player.x,y-13);
 ctx.restore();
}
function draw(){
 ctx.setTransform?.(canvas.width/W,0,0,canvas.height/H,0,0);
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality=graphicsQuality==='low'?'low':'high';
 if(state.dogfight){dogfightMode.draw();return;}
 if(typeof paintIntegrity==='function')paintIntegrity(state.player,state.time,state.arcade?.ship);
 if(typeof paintSpace!=='function'||!paintSpace(ctx,state.bell?state.bell.elapsed*22:(state.view??state.distance)-(state.counterattack?.phase==='retreat'?(state.time-state.counterattack.start)*180:0),state.bell?1+state.bell.index*4:state.next,!state.bell)){
  ctx.fillStyle='#080e1d';
  ctx.fillRect(0,0,W,H);
  const glow=ctx.createRadialGradient(620,200,0,620,200,500);
  glow.addColorStop(0,'#18365188');glow.addColorStop(1,'#18365100');
  ctx.fillStyle=glow;ctx.fillRect(0,0,W,H);
 }
 if(state.bell)bellLine.paintField(ctx);
 if(state.arcade?.rift)riftwatch.field(ctx);
 if(state.arcade?.bellRun)bellArcade.field(ctx);
 if(state.bajorkIntro&&typeof paintBajorkEntrance==='function'){
  paintBajorkEntrance(ctx,state.bajorkIntro,state.player,PY);
  return;
 }
 if((state.mode==='rescue'||state.mode==='departure'||state.story?.current==='davis-arrival')&&typeof paintWayfarerArrival==='function'){
  for(const enemy of state.enemies){
   if(enemy.arrival<=state.time&&enemy.hull>0)ship(enemy.x,enemy.y,enemy.type,enemy.shield/enemy.maxShield);
  }
  ship(state.player.x,PY,'player',state.player.shield/state.player.maxShield);
  paintWayfarer(ctx,state.wayfarer,state.time);
  paintWayfarerArrival(ctx,state.wayfarer.warpProgress);
  return;
 }
 if(state.mode==='dying'&&typeof paintPlayerExplosion==='function')paintPlayerExplosion(ctx,state.player.x,PY,state.deathTimer);
 const wreck=state.journey?.wreck;
 if(wreck?.hp>0&&typeof paintWreckfield==='function')
  paintWreckfield(ctx,WRECK_LEFT,WRECK_RIGHT,wreckY(wreck),wreck.hp/wreck.maxHp);
 if(state.gate&&typeof paintGate==='function'){
  paintGate(ctx,state.gate,gateY(),state.time,gateLocked());
  if(state.gate.boss&&state.gate.active&&typeof paintCampaignBoss==='function')paintCampaignBoss(ctx,state.gate,gateY(),PY);
 }
 const station=safeStation();
 if(station&&typeof paintRepairStation==='function'){
  const y=stationY(station);
  paintRepairStation(ctx,station.x,y,state.time,Boolean(station.docking));
  if(state.mode==='playing'&&!station.used){
   ctx.save();ctx.textAlign='center';ctx.font='bold 15px monospace';
   ctx.fillStyle='#a7fae8';ctx.globalAlpha=0.72+0.24*Math.sin(state.time*8);
   ctx.fillText(stationPrompt(station),W/2,178);
   ctx.restore();
  }
 }
 if(typeof paintBeam==='function'){
  for(const beam of state.beams){
   if(!beam.superlaser&&(!state.gate?.fleetDefense||beam.fired))paintBeam(ctx,beam,PY);
  }
 }
 if(typeof paintConvoyPassage==='function')paintConvoyPassage(ctx,state.convoyPassage,state.time);
 if(state.wayfarer?.launchedAt!=null&&state.mode!=='dying'&&typeof paintWayfarer==='function')paintWayfarer(ctx,state.wayfarer,state.time);
 const barrier=wayfarerBarrier();
 if(barrier&&typeof paintWayfarerBarrier==='function')paintWayfarerBarrier(ctx,barrier,state.time);
 for(const trace of state.traces||[]){
  if(trace.kind==='shieldLink'){
   ctx.save();ctx.globalAlpha=Math.min(1,trace.life*3);ctx.strokeStyle='#69f2d7';ctx.lineWidth=2;
   ctx.beginPath();ctx.moveTo(trace.x,trace.y);ctx.lineTo(trace.endX,trace.endY);ctx.stroke();ctx.restore();continue;
  }
  if(trace.kind==='photonBlast'||trace.kind==='quantumBlast'){
   const fade=trace.life/trace.duration;
   ctx.globalAlpha=fade*0.8;
   const radius=trace.radius*(1-fade);
   ellipse(trace.x,trace.y,radius,radius,null,trace.kind==='quantumBlast'?'#92dcff':'#ff7955');
   ctx.globalAlpha=1;
   continue;
  }
  const targetPhaser=trace.kind==='targetPhaser';
  if((targetPhaser||trace.kind==='lance')&&typeof paintTargetPhaser==='function'){paintTargetPhaser(ctx,trace);continue;}
  ctx.save();
  ctx.globalCompositeOperation='screen';ctx.globalAlpha=Math.min(1,trace.life/(trace.duration??0.23));
  ctx.strokeStyle=targetPhaser?'#ffa33c':'#edb567';ctx.shadowColor=targetPhaser?'#ff681f':'#ffc27c';
  ctx.shadowBlur=targetPhaser?6:15;ctx.lineWidth=targetPhaser?2.8:7;
  ctx.beginPath();ctx.moveTo(trace.x,trace.y);ctx.lineTo(trace.endX??trace.x,trace.endY);ctx.stroke();
  ctx.strokeStyle='#fffdf7';ctx.lineWidth=targetPhaser?1.35:1.5;ctx.stroke();ctx.restore();
 }
 const starDistance=(state.view??state.distance)-(state.counterattack?.phase==='retreat'?(state.time-state.counterattack.start)*180:0);
 ctx.fillStyle='#c3e2ff';
 for(const s of stars){
  ctx.globalAlpha=0.4+s.d*0.6;
  ctx.fillRect(s.x,(s.y+starDistance*s.d)%H,s.r,s.r);
 }
 ctx.globalAlpha=1;
 // Batch the fixed navigation ticks into one stroke.
 ctx.strokeStyle='#8ca4b633';ctx.lineWidth=1;ctx.beginPath();
 for(let y=90;y<H;y+=80){
  ctx.moveTo(18,y);ctx.lineTo(24,y);ctx.moveTo(W-24,y);ctx.lineTo(W-18,y);
 }
 ctx.stroke();
 if(state.distance>ROUTE-700){const y=PY-(ROUTE-state.distance);ctx.strokeStyle='#7be9c9';ctx.lineWidth=2;ctx.strokeRect(100,y-25,600,50);ctx.fillStyle='#9decd9';ctx.font='13px monospace';ctx.fillText(state.enemies.length||state.next<encounters.length?'EXTRACTION / CLEAR REMAINING SECTORS':'EXTRACTION BEACON',120,y+5);}
 for(const item of state.pickups){
  if(item.kind==='hull'){
   ctx.save();ctx.translate(item.x,item.y);ctx.shadowColor='#ffb65b';ctx.shadowBlur=16;ctx.fillStyle='#4a2917';ctx.strokeStyle='#ffd197';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,-20);ctx.lineTo(20,0);ctx.lineTo(0,20);ctx.lineTo(-20,0);ctx.closePath();ctx.fill();ctx.stroke();ctx.textAlign='center';ctx.fillStyle='#ffe3b0';ctx.font='bold 15px monospace';ctx.fillText('H',0,5);ctx.font='10px monospace';ctx.fillText(`HULL +${item.amount}`,0,36);ctx.restore();continue;
  }
  if(typeof paintShieldPickup==='function'&&paintShieldPickup(ctx,item))continue;
  const large=item.amount===55,r=large?20:13;ctx.save();ctx.translate(item.x,item.y);ctx.shadowColor=large?'#78ffe0':'#55dfff';ctx.shadowBlur=15;ctx.fillStyle='#163c58';ctx.strokeStyle=large?'#93ffdf':'#7fecff';ctx.lineWidth=2;ctx.fillRect(-r,-r,r*2,r*2);ctx.strokeRect(-r,-r,r*2,r*2);if(large)ctx.strokeRect(-r+4,-r+4,r*2-8,r*2-8);ctx.fillStyle=large?'#93ffdf':'#9eefff';ctx.fillRect(-3,-9,6,18);ctx.fillRect(-9,-3,18,6);ctx.font='10px monospace';ctx.fillText(`+${item.amount??25}`, -10,r+15);ctx.restore();
 }
 paintRocks();paintNebula();paintEscortAlly();paintCounterattack();paintWeaponHint();
 for(const e of state.enemies){if(e.arrival>state.time)continue;
  const shield=e.shield/e.maxShield;
  if(!e.riftKind&&hiddenByNebula(e)){
   ctx.save();ctx.globalAlpha=state.next===3?0.65:0.1;
   ship(e.x,e.y,e.type,0,0,[],e.r,e.spriteLength);ctx.restore();continue;
  }
  if(e.riftKind)riftwatch.renderEnemy(ctx,e);else if(e.bellHull)bellLine.paintEnemy(ctx,e);else ship(e.x,e.y,e.type,shield,e.flash,e.impacts,e.r,e.spriteLength);
  paintPatrolCharge(e);
  if(e.phase==='lock'&&!state.gate?.fleetDefense){ctx.save();ctx.strokeStyle='#ff5555aa';ctx.lineWidth=3;ctx.setLineDash([12,10]);ctx.beginPath();ctx.moveTo(e.x,e.y);ctx.lineTo(e.x+(e.aimX-e.x)*2,e.y+(e.aimY-e.y)*2);ctx.stroke();ctx.restore();}
  if(e.healFlash>0){ctx.save();ctx.strokeStyle='#7dffb0';ctx.lineWidth=2;for(const ally of e.healing){if(ally.hull<=0)continue;ctx.beginPath();ctx.moveTo(e.x,e.y);ctx.lineTo(ally.x,ally.y);ctx.stroke();}ctx.restore();}
  const mini=MINIBOSSES[e.type];
  if(mini){
   ctx.save();ctx.textAlign='center';ctx.font='bold 14px sans-serif';ctx.fillStyle=mini.glow;ctx.fillText(mini.name,e.x,e.y+e.r+34);
   ctx.strokeStyle=mini.glow;
   if(e.bulwark>0){ctx.lineWidth=6;ctx.beginPath();ctx.arc(e.x,e.y,e.r+16,0.1*Math.PI,0.9*Math.PI);ctx.stroke();}
   if(e.aiming>0){ctx.lineWidth=2;ctx.beginPath();ctx.arc(e.x,e.y,e.r+10+e.aiming*40,0,Math.PI*2);ctx.stroke();}
   ctx.restore();
  }
  if(e.shieldRecharging&&typeof paintEnemyRecharge==='function')paintEnemyRecharge(ctx,e,state.time);
  if(e.secondaryShield>0&&typeof paintSecondaryShield==='function'){ctx.save();ctx.translate(e.x,e.y);if(e.imperialDestroyer)ctx.scale(.7,1);paintSecondaryShield(ctx,e.spriteLength?e.spriteLength*.56:e.r+7,e.secondaryShield/e.maxSecondaryShield,e.impacts);ctx.restore();}
  const secondary=e.maxSecondaryShield>0?e.secondaryShield/e.maxSecondaryShield:null;
  paintShipMeters(e.x,e.y-(e.spriteLength?e.spriteLength/2:e.r)-20,e.imperialDeathStar?200:e.imperialDestroyer?105:e.type==='bajork'?140:e.type==='fighter'?30:50,e.hull/e.hp,shield,secondary);
  if(e.type==='bajork'&&e.volleyCharge&&typeof paintCommanderCharge==='function')paintCommanderCharge(ctx,e);
  if(e.name){
   ctx.save();ctx.textAlign='center';ctx.font='bold 11px monospace';
   const adapted=e.adaptation?.hits>=3&&(e.shield+e.secondaryShield)>0;
   ctx.fillStyle=adapted?'#9dff92':Object.hasOwn(ELITE_SHIPS,e.type)?'#ffd29e':'#d4e4ee';
   ctx.fillText(adapted?`${e.name} / ADAPTED`:e.name,e.x,e.y-(e.spriteLength?e.spriteLength/2:e.r)-34);
   ctx.restore();
  }
 }
 if(typeof paintBeam==='function')for(const beam of state.beams)if(beam.superlaser)paintBeam(ctx,beam,PY);
 if(state.arcade?.bossBolt)arcadeMode.paintBossBoltTell(ctx);
 for(const s of state.shots){if(s.halfGrid){riftwatch.paintGrid(ctx,s);continue;}if(s.kind==='arcadeBossBolt'){arcadeMode.paintBossBolt(ctx,s);continue;}if(state.arcade?.theme==='starfighter'&&s.side==='enemy'){starfighterMode.paintShot(ctx,s);continue;}if(typeof paintWeapon==='function'){paintWeapon(ctx,s,state.time);continue;}ctx.save();ctx.shadowBlur=12;ctx.shadowColor=ctx.fillStyle=s.side==='enemy'?'#b5f07c':s.kind==='torpedo'?'#ffb066':s.kind==='disruptor'?'#a6ffc7':'#86dfff';if(s.kind==='phaser')ctx.fillRect(s.x-1.5,s.y-13,3,24);else{ellipse(s.x,s.y,s.r,s.r,ctx.fillStyle);if(s.kind==='torpedo'){ctx.fillStyle='#fff1cc';ctx.fillRect(s.x-2,s.y-9,4,18);ctx.fillRect(s.x-9,s.y-2,18,4);}}ctx.restore();}
 if(state.player.hull>0){
  if(state.rebuild&&typeof paintOpeningDamage==='function')paintOpeningDamage(ctx,state.player.x,PY,state.time,state.rebuild.stage);
  ship(state.player.x,PY,'player',state.player.shield/state.player.maxShield,state.player.flash,state.player.impacts);
  if(state.arcade){arcadeMode.paint(ctx);if(state.arcade.rift)riftwatch.paint(ctx);}
  else if(typeof paintMuzzle==='function')paintMuzzle(ctx,state.player,PY);
  if(leavingVeil()&&typeof paintVeilExit==='function')paintVeilExit(ctx,state.player.x,PY,state.time);
  paintPlayerMeters(state.player,PY-(state.arcade?.theme==='starfighter'?Math.max(60,starfighterMode.size(state.arcade.ship)/2+12):67*(state.arcade?arcadeMode.shipScale(state.arcade.ship):1)));
  if(state.ultimate){
   ctx.save();ctx.textAlign='center';ctx.fillStyle='#ffe6a3';ctx.font='bold 12px monospace';
   ctx.fillText(state.ultimate.fired?`OVERLOAD ${state.ultimate.fired}/${ULTIMATE_SALVOS}`:'OVERLOAD WINDUP',state.player.x,PY+80);
   ctx.restore();
  }
  if(lowShields()){
   const pulse=0.5+0.5*Math.sin(state.time*7);ctx.save();ctx.shadowColor='#ff3535';ctx.shadowBlur=12+12*pulse;
   for(const dx of[-22,22])ellipse(state.player.x+dx,PY-18,3.5,3.5,`rgba(255,55,55,${0.35+0.65*pulse})`);
   ctx.globalAlpha=0.18+0.32*pulse;ctx.strokeStyle='#ff4545';ctx.lineWidth=5;ctx.strokeRect(3,3,W-6,H-6);ctx.globalAlpha=0.65+0.35*pulse;ctx.fillStyle='#ff8585';ctx.font='bold 14px monospace';ctx.fillText(state.player.shield<=0?'Shields down':'Shields low',24,H-24);ctx.restore();
  }
 }
 for(const p of state.particles){if(typeof paintParticle==='function'){paintParticle(ctx,p);continue;}ctx.globalAlpha=Math.min(1,p.life*2);ctx.fillStyle=p.color;ctx.fillRect(p.x,p.y,3,3);}ctx.globalAlpha=1;ctx.fillStyle='#849bb7';ctx.font='11px monospace';
 if(state.bell){bellLine.paintHud(ctx);return;}
 if(state.arcade?.bellRun){bellArcade.paintHud(ctx);return;}
 const shownSector=Math.max(1,Math.min(state.journey||state.gate||state.mode==='upgrade'?state.next:state.next+1,encounters.length));
 ctx.fillText(state.arcade?`${state.arcade.theme==='starfighter'?'STAR WARS ARCADE':state.arcade.rift?'RIFTWATCH':'ARCADE'} / WAVE ${state.arcade.wave}`:`${difficultyRules().name.toUpperCase()} / SECTOR ${shownSector} OF ${encounters.length}`,24,28);ctx.fillText(state.enemies.length?'HOSTILES ACTIVE':state.gate?'BLOCKADE ONLINE':state.arcade?'NEXT WAVE AHEAD':state.journey?'NEXT PATROL AHEAD':'FORWARD VECTOR',W-155,28);
 if(state.journey&&!state.gate){const route=encounters[state.journey.index],progress=Math.max(0,Math.min(1,(state.distance-route.at)/SECTOR_LENGTH));ctx.fillStyle='#a5c4cf';ctx.fillText(`ROUTE ${Math.floor(progress*100)}% / PATROL ${state.journey.nextWave}/${route.waves.length}`,24,74);ctx.fillStyle='#293d49';ctx.fillRect(24,82,175,3);ctx.fillStyle='#a5d2e8';ctx.fillRect(24,82,175*progress,3);}
 const countdown=reinforcementCountdown();if(countdown!==null&&countdown<=5){ctx.fillStyle='#ffbb76';ctx.font='bold 14px monospace';ctx.fillText(`DISTRESS CALL IN ${Math.ceil(countdown)}s / DESTROY THE CALLING SHIPS`,230,64);}
 const ambush=ambushWarning();
 if(!ambush&&areaSecured()&&state.mode==='playing'&&(!station?.beforeBajork||station.used)){
  ctx.save();ctx.textAlign='center';ctx.fillStyle='#0b2028e8';ctx.fillRect(W/2-230,108,460,74);ctx.strokeStyle='#91cbb8';ctx.strokeRect(W/2-230,108,460,74);ctx.fillStyle='#b8ead3';ctx.font='bold 17px monospace';ctx.fillText('AREA SECURED',W/2,137);ctx.font='13px monospace';ctx.fillText('HOLD W / UP TO ADVANCE',W/2,164);
  ctx.globalAlpha=0.65+Math.sin(state.time*3)*0.2;ctx.strokeStyle='#b8ead3';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(W/2-17,218);ctx.lineTo(W/2,201);ctx.lineTo(W/2+17,218);ctx.stroke();ctx.restore();
 }
 if(ambush&&typeof paintAmbushWarning==='function')
  paintAmbushWarning(ctx,Math.max(0,ambush.at-state.time),ambushShipsRemaining(ambush),AMBUSH_WARNING_TIME);
 if(state.crossfire.some(e=>e.hull>0)){
  ctx.save();ctx.font='bold 13px monospace';ctx.textAlign='center';ctx.fillStyle='#ffbc8d';
  ctx.fillText('CROSSFIRE INCOMING',W/2,101);ctx.restore();
 }
 if(state.notice&&state.time<state.notice.until){ctx.save();ctx.font='11px monospace';ctx.textAlign='center';ctx.fillStyle='#b2e8db';ctx.fillText(state.notice.text,W/2,H-53);ctx.restore();}
 if(state.arcade){
  ctx.save();ctx.textAlign='right';ctx.fillStyle='#c0d7dc';ctx.font='bold 13px monospace';
  const run=state.arcade;
  ctx.fillText(`SCORE ${run.score.toLocaleString()}`+(run.theme!=='starfighter'?' / '+arcadeMode.rankAt(run.score).name.toUpperCase():''),W-24,53);
  if(run.theme!=='starfighter'&&run.promotion&&state.time<run.promotion.until){
   ctx.textAlign='center';ctx.font='bold 17px monospace';ctx.fillStyle='#ffd27d';
   ctx.fillText('PROMOTION / '+run.promotion.name.toUpperCase(),W/2,H-80);
  }
  ctx.restore();
 }else{
  const mission=missionStatus();ctx.save();ctx.textAlign='right';ctx.fillStyle='#c0d7dc';ctx.font='bold 13px monospace';ctx.fillText(mission.opened===6?'ALL CONVOYS CLEAR / REACH EXTRACTION':`${mission.goal.toUpperCase()} / ${mission.opened}/6 ROUTES OPEN`,W-24,53);ctx.font='11px monospace';ctx.fillStyle='#c7a883';ctx.fillText(`TARGET: ${mission.target.toUpperCase()}`,W-24,73);ctx.restore();
 }
 if(retrofitVisible()&&state.comms&&typeof paintRetrofit==='function')paintRetrofit(ctx,state.rebuild,state.time,PY,state.comms.text);
 else {
  if(typeof paintOpeningStatus==='function'&&state.mode==='playing')paintOpeningStatus(ctx,state.rebuild,state.rebuildCue,state.time,Boolean(state.journey));
  if(typeof paintTransmission==='function')paintTransmission(ctx,state.comms,state.time);
 }
}
const FRAME_RATES={standard:60,auto:120},HUD_INTERVAL=1000/15;
const FRAME_RATE_KEY='starship-patrol.frame-rate';
let frameRateMode='standard';
try{
 const savedMode=window.localStorage.getItem(FRAME_RATE_KEY);
 if(Object.hasOwn(FRAME_RATES,savedMode))frameRateMode=savedMode;
}catch{}
let framePending=false,previousFrame=null,nextFrameAt=0,nextHudAt=0;
let timingStartedAt=0,lastDisplayTick=null,displayTicks=0;

function setGraphicsQuality(mode){
 if(!Object.hasOwn(GRAPHICS_SCALE,mode))return false;
 graphicsQuality=mode;ui.graphicsQuality.value=mode;resizeRenderBuffer();
 try{window.localStorage.setItem(GRAPHICS_QUALITY_KEY,mode);}catch{}
 requestGameFrame();return true;
}
ui.graphicsQuality.value=graphicsQuality;
ui.graphicsQuality.onchange=()=>{setGraphicsQuality(ui.graphicsQuality.value);ui.graphicsQuality.blur();};
ui.frameRate.value=frameRateMode;
ui.frameRateText.hidden=frameRateMode!=='auto';
ui.frameRate.onchange=()=>{
 const mode=ui.frameRate.value;
 if(!Object.hasOwn(FRAME_RATES,mode))return;
 frameRateMode=mode;nextFrameAt=previousFrame??0;lastDisplayTick=null;
 ui.frameRateText.hidden=mode!=='auto';
 ui.frameRateText.textContent='Measures browser timing during play.';
 try{window.localStorage.setItem(FRAME_RATE_KEY,mode);}catch{}
 ui.frameRate.blur();
};
function observeDisplayTiming(t){
 if(frameRateMode!=='auto')return;
 if(previousFrame===null||lastDisplayTick===null||t-lastDisplayTick>150){
  timingStartedAt=t;displayTicks=0;
 }else{
  displayTicks++;
  const elapsed=t-timingStartedAt;
  if(elapsed>=750){
   const hz=Math.round(displayTicks*1000/elapsed);
   ui.frameRateText.textContent=`Browser timing ~${hz} Hz`;
   timingStartedAt=t;displayTicks=0;
  }
 }
 lastDisplayTick=t;
}
function requestGameFrame(){
 if(framePending||document.hidden)return;
 framePending=true;
 requestAnimationFrame(frame);
}
function frame(t){
 framePending=false;
 if(document.hidden)return;
 // Before mobile.js loads the browser exposes the #mobileControls element by name.
 if(typeof mobileControls!=='undefined'&&state.mode!=='playing')mobileControls.sync?.();
 if(state.mode!=='playing'&&state.mode!=='dying'&&state.mode!=='cutscene'&&state.mode!=='rescue'&&state.mode!=='departure'){
  if(state.mode!=='story'&&state.mode!=='paused')dialoguePlayer?.stop();
  previousFrame=null;
  draw();
  return;
 }

 observeDisplayTiming(t);
 const frameInterval=1000/FRAME_RATES[frameRateMode];
 if(previousFrame===null){
  nextFrameAt=t;
  nextHudAt=t;
 }
 if(t+0.5>=nextFrameAt){
  const dt=previousFrame===null?0:Math.min((t-previousFrame)/1000,0.04);
  const syncHud=t>=nextHudAt;
  previousFrame=t;
  nextFrameAt=(t-nextFrameAt>=frameInterval?t:nextFrameAt)+frameInterval;
  if(syncHud)nextHudAt=t+HUD_INTERVAL;
  update(dt,syncHud);
  draw();
 }
 if(state.mode==='playing'||state.mode==='dying'||state.mode==='cutscene'||state.mode==='rescue'||state.mode==='departure')requestGameFrame();
 else previousFrame=null;
}
if(typeof shipAtlas!=='undefined'){
 for(const art of [shipAtlas,drazhiArt,flagshipArt,damageAtlas,executionerArt,wayfarerArt,davisArt,blockadeWardenArt,borgAtlas,blockadeArt,skirmisherArt,turretArt,deepSpaceArt,veilSkyArt,squadronArt,eliteArt,veteranArt,repairStationArt,wreckSalvageArt]){
  art?.addEventListener('load',requestGameFrame);
 }
}
requestGameFrame();

// Quit to the main menu, after asking.
const mainMenu={label:'',title:'The Halcyon Veil',message:ui.message.textContent,button:ui.start.textContent};
if(state.mode==='briefing')gameModeSelector.onchange();
ui.quitDialog=document.getElementById('quitDialog');
ui.menuButton=document.getElementById('menuButton');
let resumeAfterDialog=false;
function quitToMenu(){
 if(state.bell)bellLine.stopVoice();
 dialoguePlayer?.stop();clearFlightInput();
 if(typeof dogfightMode!=='undefined')dogfightMode.releaseControls();
 PY=BASE_PY;previousFrame=null;
 state=fresh(ui.difficulty.value);
 syncAmbushSiren();
 const portrait=document.getElementById('storyPortrait');
 if(portrait)portrait.hidden=true;
 overlay(mainMenu.label,mainMenu.title,mainMenu.message,mainMenu.button);
 activeSaveSlot=1;showCampaignSlots();
 document.getElementById('gameMode').onchange?.();
 hud();requestGameFrame();
}
function askToQuit(){
 ui.menuButton.blur?.();
 // Nothing to lose on the menu itself, including the Dogfight ship picker.
 if(state.mode==='briefing'){quitToMenu();return;}
 resumeAfterDialog=state.mode==='playing';
 if(resumeAfterDialog)pause();
 ui.quitDialog.returnValue='';
 ui.quitDialog.showModal?.();if(state.bell)bellLine.syncVoice();
}
function quitAnswered(){
 if(state.bell)bellLine.syncVoice();
 if(ui.quitDialog.returnValue==='quit')quitToMenu();
 else if(resumeAfterDialog&&state.mode==='paused')pause();
 else requestGameFrame();
 resumeAfterDialog=false;
}
if(ui.menuButton)ui.menuButton.onclick=askToQuit;
ui.quitDialog?.addEventListener?.('close',quitAnswered);
