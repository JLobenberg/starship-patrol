const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const elements = new Map();
const context2d = new Proxy({}, { get: (_, key) => ['createRadialGradient','createLinearGradient'].includes(key) ? () => ({ addColorStop() {} }) : () => {} });
const sandbox = {
  console,
  document: {
    getElementById(id) {
      if(id==='dogfightShips')return null;
      if (!elements.has(id)) elements.set(id, { getContext: () => context2d, blur() {}, focus() {} });
      return elements.get(id);
    },
    querySelectorAll(selector){
      if(selector!=='[data-weapon]')return [];
      return [...fs.readFileSync(`${__dirname}/index.html`,'utf8').matchAll(/<[^>]+data-weapon="([^"]+)"[^>]*>/g)].map(([tag,weapon])=>{
        const id=tag.match(/ id="([^"]+)"/)?.[1];
        return Object.assign(id?this.getElementById(id):{},{style:{},dataset:{weapon}});
      });
    },
    addEventListener() {},
  },
  window: { addEventListener() {} },
  HTMLElement: class {},
  requestAnimationFrame() {},
};
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(`${__dirname}/dogfight.js`, 'utf8'), sandbox);
vm.runInContext(fs.readFileSync(`${__dirname}/starfighter.js`, 'utf8'), sandbox);
vm.runInContext(fs.readFileSync(`${__dirname}/arcade.js`, 'utf8'), sandbox);
vm.runInContext(fs.readFileSync(`${__dirname}/game.js`, 'utf8'), sandbox);
vm.runInContext(`function reachFinalDefenders(){
 while(nextPatrol()){
  state.enemies.forEach(e=>e.hull=0);update(0);
  while(state.counterattack){
   if(state.mode==='story')dismissStory();
   if(state.counterattack.phase==='retreat')state.time+=8;else state.time+=3;
   state.enemies.forEach(e=>e.hull=0);update(0);
  }
  const wave=nextPatrol();if(!wave)break;
  state.distance=wave.at;state.time=Math.max(state.time,state.quietUntil);update(0);
 }
 if(state.mode==='cutscene')update(BAJORK_ENTRANCE_TIME);
 if(state.mode==='story'&&state.story.current==='bajork')dismissStory();
}`,sandbox);
function check(name, code) {
  vm.runInContext('PY=BASE_PY;keys.clear();',sandbox);
  try {assert.equal(vm.runInContext(`{ ${code} }`, sandbox), true, name);console.log(`PASS ${name}`);}
  catch(error){console.error(`FAIL ${name}: ${error.message}`);process.exitCode=1;}
}
check('Arcade clears waves, scores points and saves its best separately from Campaign', `
 const storage=new Map([[SAVE_KEY,'campaign checkpoint']]);
 const prior=window.localStorage;
 try{
  window.localStorage={getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)};
  document.getElementById('gameMode').value='arcade';ui.difficulty.value='medium';arcadeMode.start('reckoning');
  const fleet=state.enemies.length;
  const opened=state.arcade.wave===1&&state.enemies.filter(e=>!e.paper).length===3&&fleet===7&&!state.journey&&
   state.arcade.ship==="reckoning"&&state.unlocks.length===0;
  state.player.hull=50;state.player.shield=40;
  for(const enemy of state.enemies)enemy.hull=0;
  update(0);
  const repaired=state.player.hull===75&&state.player.shield===100&&state.arcade.score===500+100*fleet;
  pause();savePatrol();const checkpointPreserved=storage.get(SAVE_KEY)==='campaign checkpoint'&&ui.save.hidden;
  const pausedAt=state.time;update(5);const frozen=state.time===pausedAt;
  pause();update(3);const next=state.arcade.wave===2&&state.enemies.length>0;
  state.player.hull=0;update(0);update(1.4);
  opened&&repaired&&checkpointPreserved&&frozen&&next&&state.mode==='lost'&&
   storage.get('starship-patrol.arcade-best.medium.reckoning')===String(500+100*fleet)&&arcadeMode.bestScore('medium','resolute')===0
 }finally{window.localStorage=prior;document.getElementById('gameMode').value='campaign';}
`);
check('shields absorb hits and overflow reaches hull', `state=fresh(); damage(state.player,125); state.player.shield===0 && state.player.hull===75`);
check('shields wait seven seconds, then recover at two per second', `state=fresh();state.mode='playing';damage(state.player,50);update(6.9);const before=state.player.shield;update(0.2);before===50 && Math.abs(state.player.shield-50.2)<0.001`);
check('a new hit restarts the recharge delay', `state=fresh();state.mode='playing';damage(state.player,20);update(6);damage(state.player,10);update(2);state.player.shield===70`);
check('low shield warning clears at exactly 25 percent', `state=fresh();state.player.shield=24.99;const active=lowShields();state.player.shield=25;active && !lowShields()`);
check('alarm repeats, pauses, and clears after pickup', `state=fresh();state.mode='playing';state.player.shield=10;state.player.lastHit=0;update(0);const first=state.alarmAt;update(0.5);const noSpam=state.alarmAt===first;update(1.1);const repeat=state.alarmAt>first;state.mode='paused';const frozen=state.alarmAt;update(2);const paused=state.alarmAt===frozen;state.mode='playing';state.pickups.push({x:400,y:595,amount:25});update(0);noSpam && repeat && paused && state.alarmAt===0 && !lowShields()`);
check('critical ship lights and warning rendering execute', `state=fresh();state.mode='playing';state.player.shield=20;hud();draw();ui.shield.className==='critical' && ui.status.textContent.includes('Shields below 25%')`);
check('muting prevents alarm audio creation', `const savedAudio=audio;const savedSound=soundOn;let audioCreated=false;audio={createOscillator(){audioCreated=true;}};soundOn=false;tone('alarm');audio=savedAudio;soundOn=savedSound;!audioCreated`);
check('standing still does not advance route', `state=fresh();state.mode='playing';keys.clear();update(1);state.distance===0`);
check('forward input advances route', `keys.add('KeyW');update(1);keys.clear();state.distance===170`);
check('paused simulation does not advance', `state.mode='paused';keys.add('KeyW');const old=state.time;update(1);keys.clear();state.time===old && state.distance===170`);
check('disruptor bolts deal damage on collision', `state=fresh();state.mode='playing';spawn('scout',400);const enemy=state.enemies[0];enemy.y=230;const initial=enemy.shield;state.shots.push({x:enemy.x,y:enemy.y,vx:0,vy:0,r:5,damage:9,side:'player',kind:'disruptor',life:1});update(0);Math.abs(enemy.shield-(initial-9))<0.001`);
check('shield pickups cap at 100 and do not heal hull', `state=fresh();state.mode='playing';state.player.shield=90;state.player.hull=45;state.pickups.push({x:400,y:595});update(0);state.player.shield===100 && state.player.hull===45 && state.pickups.length===0`);
check('holding E fires all three torpedoes in succession before the launcher reloads', `
 state=fresh();state.unlocks=['torpedo','target','overload','barrage'];state.mode='playing';keys.add('KeyE');update(0);
 const first=state.shots.length===1&&state.player.torpedoAmmo===2;
 update(0.01);const spaced=state.shots.length===1;
 update(TORPEDO_FIRE_DELAY);const second=state.shots.length===2&&state.player.torpedoAmmo===1;
 update(TORPEDO_FIRE_DELAY);keys.clear();
 first&&spaced&&second&&state.shots.length===3&&state.player.torpedoAmmo===0&&state.player.torpedoRecharge>2.5
`);
check('enemy projectile damages player', `state=fresh();state.mode='playing';state.shots.push({x:400,y:595,vx:0,vy:0,r:5,damage:15,side:'enemy',life:1});update(0);state.player.shield===85 && state.shots.length===0`);
check('destroyed enemies counted once', `state=fresh();state.mode='playing';spawn('scout',300);state.enemies[0].hull=0;update(0);update(0);state.kills===1 && state.enemies.length===0`);
check('forward cannot spawn every encounter at once', `state=fresh();state.mode='playing';state.distance=ROUTE;update(0);state.mode==='playing' && state.next===1 && state.journey.nextWave===1 && state.enemies.length===patrolDeployment(encounters[0].waves[0]).length`);
check('normal clearance continues without an upgrade', `state.enemies.forEach(e=>e.hull=0);update(0);state.mode==='playing'&&state.offers.length===0&&state.next===1`);
check('every fourth breached sector offers exactly three choices', `state=fresh();state.mode='playing';state.next=3;state.distance=encounters[3].at;update(0);reachFinalDefenders();state.enemies.forEach(e=>e.hull=0);update(0);const time=state.time;const paused=state.mode==='upgrade' && state.offers.length===3 && new Set(state.offers).size===3;update(5);paused&&state.time===time`);
check('choosing a refit follows a breach and gives a three-second lull', `chooseUpgrade(0);const until=state.quietUntil,then=state.time;state.distance=encounters[4].at;update(2.9);const quiet=state.enemies.length===0&&!state.gate;update(0.11);quiet && Math.abs(until-then-3)<0.001 && state.next===5 && state.enemies.length===patrolDeployment(encounters[4].waves[0]).length`);
check('all 24 sectors require every patrol and offer six modules and six full refits', `
 state=fresh();state.mode='playing';let correct=true;
 for(let i=0;i<encounters.length;i++){state.distance=encounters[i].at;state.time=state.quietUntil;update(0);reachFinalDefenders();state.enemies.forEach(e=>e.hull=0);update(0);if(i!==3){correct=correct&&!!state.gate&&state.mode==='playing';hitGate(99999,400,gateY());update(0);}correct=correct&&((i+1)%2===0?state.mode==='upgrade':state.mode==='playing');if(state.mode==='upgrade')chooseUpgrade(1);}
 state.distance=ROUTE;state.time=state.quietUntil;update(0);
 correct && state.next===24 && state.kills===encounters.reduce((n,e,i)=>n+e.waves.reduce((sum,w,j)=>{const mini=!w.final&&Object.values(MINIBOSSES).some(m=>m.sector===i+1&&m.wave===j+1);if(i+1===COUNTERATTACK_SECTOR&&j+1===COUNTERATTACK_PATROL){const r=COUNTERATTACK_RULES[state.difficulty];return sum+r.pursuers*3+r.waves.reduce((n,x)=>n+x,0);}return sum+(mini?3:patrolDeployment(w).length+(w.final?0:hazardsForWave(i+1,j+1).length));},0),0) && state.upgrades.length===12 && state.mode==='won'
`);
check('story cards freeze the simulation and are skipped on future attempts after dismissal', `
 state=fresh();state.mode='playing';state.story={seen:new Set()};state.distance=encounters[0].at;update(0);
 const active=state.mode==='story'&&state.story.current==='entry-1'&&!ui.storySkip.hidden;
 const time=state.time,deadline=state.horde.at;update(30);
 const frozen=state.time===time&&state.enemies.length===0&&state.horde.at===deadline;
 ui.storySkip.onclick();update(0);
 active&&frozen&&state.mode==='playing'&&state.enemies.length>0&&state.story.seen.has('entry-1')&&!showStory('entry-1')
`);
check('the sector 2 wreck can be bypassed or broken for a shield cache', `
 const crosses=shortcut=>{
  state=fresh();state.mode='playing';state.next=2;state.supply=Infinity;
  state.journey={index:1,nextWave:2,inCombat:false,wreck:createWreckfield()};
  const wreck=state.journey.wreck;
  state.distance=wreck.at-264;PY=BASE_PY-210;
  state.player.x=shortcut?420:820;keys.add('KeyW');update(0.1);keys.clear();
  if(!shortcut)return state.distance>wreck.at-264&&wreck.hp===wreck.maxHp;
  const blocked=state.distance===wreck.at-264;
  const hit=hitWreckfield({x:420,y:wreckY(wreck)-70,r:5,side:'player',damage:150},wreckY(wreck)+60);
  const cache=state.pickups.length===1&&state.pickups[0].kind==='wreckShield'&&state.pickups[0].amount===25;keys.add('KeyW');update(0.1);keys.clear();
  return blocked&&hit&&wreck.hp===0&&cache&&state.distance>wreck.at-264;
 };
 const pass=crosses(false)&&crosses(true);PY=BASE_PY;pass
`);
check('The Executioner carries four times its original hull and shields and sustains fire', `
 let valid=true;
 for(const difficulty of ['easy','medium','hard','q']){
  const wave=encounters[3].waves.at(-1);
  state=fresh(difficulty);state.mode='playing';state.story={seen:new Set()};state.next=4;
  state.journey={index:3,nextWave:encounters[3].waves.length-1};state.distance=wave.at;
  updateJourney();
  const ship=state.enemies[0],startingY=ship.y,combatTime=state.time;
  valid=valid&&state.mode==='cutscene'&&state.enemies.length===1&&ship.type==='bajork';
  update(BAJORK_ENTRANCE_TIME/2);
  valid=valid&&state.mode==='cutscene'&&ship.y>startingY&&state.time===combatTime&&state.shots.length===0;
  update(BAJORK_ENTRANCE_TIME/2);
  const portrait=document.getElementById('storyPortrait');
  valid=valid&&state.mode==='story'&&!portrait.hidden&&portrait.src.endsWith('captain-bajork.jpg')&&
   state.gate.fleetDefense&&state.enemies.length===1;
  if(difficulty==='q')ui.storySkip.onclick();else ui.start.onclick();
  const escorts=state.enemies.filter(e=>e.commandEscort);
  valid=valid&&portrait.hidden&&escorts.length===2&&escorts[0].arrival>state.time&&escorts[1].arrival>escorts[0].arrival;
  const d=difficultyRules(),rank=0.75,originalBaseHull=300*ENEMY_DURABILITY_MULTIPLIER;
  const originalHull=originalBaseHull*d.hull*(1+rank*d.hullGrowth);
  const originalShield=originalBaseHull*0.45*1.25*ENEMY_SHIELD_MULTIPLIER*d.shield*(1+rank*d.shieldGrowth)*4;
  valid=valid&&Math.abs(ship.hp-originalHull*4)<1e-8&&Math.abs(ship.maxShield-originalShield*4)<1e-8;
  ship.y=230;enemyVolley(ship);damage(ship,20);
  valid=valid&&ship.hull===ship.hp&&ship.shield===ship.maxShield-20;
  for(let burst=0;burst<3;burst++)updateCommanderVolley(ship,ship.volleyCharge.remaining);
  const shield=ship.shield;
  damage(ship,100);valid=valid&&!ship.volleyCharge&&ship.fire<1.1&&ship.shield===shield-100&&ship.hull===ship.hp&&
   [...new Set(state.shots.map(s=>s.kind))].join(',')==='railBolt,disruptor,siegePlasma';
  damage(ship,ship.shield+100);valid=valid&&ship.shield===0&&ship.hull<ship.hp;
  const gate=state.gate;hitGate(gate.hp*2,W/2,gateY());
  valid=valid&&state.gate===gate&&gate.hp===gate.maxHp;
  state.enemies.forEach(e=>e.hull=0);state.hadEnemies=true;update(0);
  valid=valid&&!state.gate&&!state.journey&&state.mode==='upgrade'&&missionStatus().opened===1;
 }
 valid
`);
check('standard blockade wardens give a different portrait hail at every gate without pausing play', `
 const hails=new Set();
 let valid=true;
 for(const [index,route] of encounters.entries()){
  const sector=index+1,wave=route.waves.at(-1);
  state=fresh();state.mode='playing';state.next=sector;state.distance=wave.at;
  state.journey={index,nextWave:route.waves.length-1};updateJourney();
  if(sector===4||state.gate.boss){valid=valid&&state.comms?.portrait!=='warden';continue;}
  const hail=state.comms;
  valid=valid&&state.mode==='playing'&&hail?.portrait==='warden'&&hail.speaker.endsWith(String(sector).padStart(2,'0'))&&
   typeof hail.text==='string'&&!hails.has(hail.text);
  hails.add(hail.text);
 }
 valid&&hails.size===encounters.length-1-Object.keys(CAMPAIGN_BOSSES).length
`);
check('later story encounters have different firing patterns and the finale changes phases', `
 let valid=true;
 for(const [sector,expected] of [[8,'sweep'],[12,'pulse'],[16,'crossfire'],[24,'sweep']]){
  state=fresh('hard');state.mode='playing';state.next=sector;state.distance=500;
  state.gate=createBlockade(sector,800);const gate=state.gate;
  updateBlockade(0);valid=valid&&gate.boss.attack===expected&&Object.hasOwn(storyCards,gate.boss.card);
  updateBlockade(1.25);valid=valid&&gate.boss.phase==='recovery'&&state.shots.length>0;
  if(sector===24){
   gate.hp=gate.maxHp/2;updateBlockade(gate.boss.remaining);
   valid=valid&&gate.boss.attack==='pulse';
   updateBlockade(gate.boss.remaining);gate.hp=gate.maxHp/4;
   updateBlockade(gate.boss.remaining);valid=valid&&gate.boss.attack==='crossfire';
  }
 }
 valid&&Object.hasOwn(storyCards,'extract')
`);
check('Wayfarer arrives at 20% hull, blocks death until then, fully repairs, fires paired weapons during its forcefield, and survives incoming hits', `
 state=fresh('hard');state.mode='playing';state.next=4;
 spawn('bajork',500,4);spawn('corvette',720,4);
 const [flagship,escort]=state.enemies;escort.y=230;escort.commandEscort=true;
 const shield=flagship.shield;
 state.wayfarer={launchedAt:null,delivered:false};
 state.gate={fleetDefense:true};
 state.player.shield=0;state.player.hull=21;state.time=8;updateWayfarer();
 const waiting=state.wayfarer.launchedAt===null;
 state.player.lastDamageAt=-99;damage(state.player,999);
 const protectedHull=state.player.hull===1;
 state.time=9;updateWayfarer();
 const arrival=protectedHull&&state.mode==='rescue'&&state.player.hull===1;
 update(WAYFARER_WARP_TIME);
 const ally=state.wayfarer,barrier=wayfarerBarrier();
 const delivered=state.player.shield===state.player.maxShield&&state.player.hull===state.player.maxHull&&ally.delivered&&!wayfarerRescuePending()&&barrier.until-state.time===10&&
  state.traces.some(trace=>trace.kind==='shieldLink')&&escort.shield===escort.maxShield;
 const duringField=wayfarerBarrier()!==null;updateWayfarer();
 const first=state.time,bolts=state.shots.filter(shot=>shot.source==='wayfarer');
 const pairedBolts=bolts.length===2&&bolts.every(shot=>shot.damage===WAYFARER_BOLT_DAMAGE&&shot.vy<0)&&bolts[0].x!==bolts[1].x;
 let shotsAbsorbed=true;
 for(let hits=0;hits<12;hits++){
  const shot={x:ally.x,y:ally.y,r:5,life:2};hitWayfarer(shot);shotsAbsorbed=shotsAbsorbed&&shot.life===0;
 }
 const damaged=shotsAbsorbed&&state.wayfarer===ally&&ally.impacts.length===6&&ally.scorch===1;
 state.player.shield=70;state.time=first+TARGET_SHOT_GAP+0.001;updateWayfarer();
 const beam=WAYFARER_PHASER_DAMAGE,near=(a,b)=>Math.abs(a-b)<1e-9;
 const pairedBeams=duringField&&near(escort.shield,escort.maxShield-2*beam);
 state.time=first+WAYFARER_PHASER_COOLDOWN-0.1;updateWayfarer();const cooling=near(escort.shield,escort.maxShield-2*beam);
 state.time=first+WAYFARER_PHASER_COOLDOWN;updateWayfarer();
 const repeat=near(escort.shield,escort.maxShield-3*beam)&&state.player.shield===70&&flagship.shield===shield;
 state.time=barrier.until+30;updateWayfarer();
 waiting&&arrival&&delivered&&pairedBolts&&damaged&&pairedBeams&&cooling&&repeat&&state.wayfarer===ally
`);
check('each mini-boss replaces its patrol, shows its card, fights with its trick and pays out repairs', `
 let valid=true;
 for(const [type,m] of Object.entries(MINIBOSSES)){
  state=fresh('medium');state.mode='playing';state.story={seen:new Set()};state.next=m.sector;state.time=5;
  const route=encounters[m.sector-1];state.distance=route.waves[m.wave-1].at;
  state.journey={index:m.sector-1,nextWave:m.wave-1,inCombat:false};updateJourney();
  const boss=state.enemies.find(e=>e.type===type);
  valid=valid&&state.enemies.length===3&&state.mode==='story'&&state.story.current==='mini-'+type;
  dismissStory();boss.y=230;boss.ability=0;updateMiniBoss(boss,0.01);
  if(type==='magpie')valid=valid&&state.enemies.filter(e=>e.drone).length===2;
  if(type==='needle'){updateMiniBoss(boss,NEEDLE_AIM_TIME);valid=valid&&state.shots.filter(s=>s.source==='needle').length===5;}
  if(type==='anvil'){const shield=boss.shield;damage(boss,100);valid=valid&&Math.abs(shield-boss.shield-20)<1e-6;updateMiniBoss(boss,ANVIL_BULWARK_TIME);valid=valid&&state.shots.filter(s=>s.source==='anvil').length===8;}
  state.player.hull=50;miniBossDefeated(boss);valid=valid&&state.player.hull===80;
 }
 valid
`);
check('new hazard ships lay mines, ram, repair allies and escape', `
 state=fresh('medium');state.mode='playing';state.next=8;state.time=5;state.player.x=500;
 for(const type of['minelayer','ram','mender','courier','raider'])spawn(type,500,8);
 const [layer,ram,mender,courier,ally]=state.enemies;for(const e of state.enemies){e.y=200;e.arrival=0;}
 layer.ability=0;moveHazard(layer,0.01);const laid=state.enemies.some(e=>e.type==='mine');
 ram.timer=0;moveHazard(ram,0.01);const locked=ram.phase==='lock';moveHazard(ram,1);moveHazard(ram,0.1);
 ally.hull=ally.hp/2;mender.ability=0;moveHazard(mender,0.01);const healed=ally.hull>ally.hp/2;
 courier.x=W-61;courier.direction=1;moveHazard(courier,0.5);
 laid&&locked&&ram.phase==='dash'&&healed&&courier.gone===true&&courier.hull===0
`);
check('asteroids stop both sides, nebulas hide distant ships, and Bajork returns to fight alongside', `
 state=fresh('medium');state.mode='playing';state.next=2;state.time=5;startCondition();
 const rock=state.rocks[0],shot=side=>({side,x:rock.x,y:rock.y,r:4,damage:10});
 const stops=hitRock(shot('enemy'),rock.y+20)&&rock.hp===ROCK_HULL&&hitRock(shot('player'),rock.y+20)&&rock.hp===ROCK_HULL-10;
 state.next=3;startCondition();state.haze=1;state.player.x=100;
 const hides=state.rocks.every(r=>r.leaving)&&hiddenByNebula({x:700,y:100})&&!hiddenByNebula({x:120,y:PY-100});
 state=fresh('medium');state.mode='playing';state.story={seen:new Set()};state.next=13;state.time=5;
 state.journey={index:12,nextWave:BAJORK_RETURN.wave,inCombat:true};updateEscortAlly(0.01);
 const greets=state.story.current==='bajork-return';dismissStory();
 spawn('scout',400,13);state.enemies[0].y=200;state.enemies[0].arrival=0;state.escortAlly.fire=0;state.escortAlly.y=H-200;updateEscortAlly(0.01);
 const fires=state.shots.filter(s=>s.source==='bajork-ally').length===2;
 endCondition();state.mode='playing';state.journey=null;for(let i=0;i<200;i++)updateEscortAlly(0.05);
 stops&&hides&&greets&&fires&&!state.escortAlly&&!state.condition
`);
check('sector 1 opens gently with no backups, reinforcements or early ambush, then ramps up', `
 state=fresh('medium');const sizes=encounters[0].waves.slice(0,5).map(w=>patrolDeployment(w).length);
 state.mode='playing';state.distance=encounters[0].at;update(0);const count=state.enemies.length;
 state.time=200;state.sectorStarted=0;state.horde.at=1;updateHorde();
 JSON.stringify(sizes)==='[3,3,7,10,17]'&&count===3&&reinforcementCountdown()===null&&state.enemies.length===3&&state.horde.at===212
`);
check('later villains have portraits, sector 20 has a boss and allies join the finale', `
 let valid=['sable','venn','core','sable-return','core-allies'].every(id=>Boolean(storyCards[id]?.[3]))&&CAMPAIGN_BOSSES[20].card==='sable-return';
 state=fresh('medium');state.mode='playing';state.story={seen:new Set()};state.next=24;state.distance=500;state.time=5;
 state.gate=createBlockade(24,800);updateBlockade(0);dismissStory();updateBlockade(0);
 state.gate.hp=state.gate.maxHp*0.4;updateBlockade(0.01);
 valid=valid&&state.story.current==='core-allies'&&Boolean(state.escortAlly);dismissStory();
 state.enemies=[];state.escortAlly.fire=0;state.escortAlly.y=H-200;updateEscortAlly(0.01);
 valid=valid&&state.shots.some(s=>s.source==='bajork-ally');
 const before=state.gate.hp;state.gate.boss.phase='recovery';
 for(let i=0;i<60;i++){state.player.hull=100;state.player.shield=100;state.escortAlly.fire=9;update(0.05);if(state.mode!=='playing')break;}
 valid&&(!state.gate||state.gate.hp<before)
`);
check('Rook leaves a gap in each salvo and the Echo mirrors the Enterprise', `
 state=fresh('medium');state.mode='playing';state.time=5;state.next=18;
 spawn('rook',500,18);const rook=state.enemies[0];rook.y=200;rook.ability=0;updateMiniBoss(rook,0.01);
 const salvo=state.shots.filter(s=>s.source==='rook').length;
 state.enemies=[];spawn('echo',500,22);const echo=state.enemies[0];echo.y=200;state.player.x=200;echo.ability=9;
 for(let i=0;i<60;i++)updateMiniBoss(echo,0.05);
 salvo>=10&&salvo<=11&&Math.abs(echo.x-(W-200))<1
`);
check('asteroids drift in, stay broken between patrols and drift out', `
 state=fresh('medium');state.mode='playing';state.next=2;startCondition();
 const offscreen=state.rocks.every(r=>r.y<r.restY-500);
 for(let i=0;i<100;i++)updateScenery(0.05);
 const arrived=state.rocks.every(r=>r.y===r.restY);
 state.rocks[0].hp=0;startCondition();const kept=state.rocks.length===5&&state.rocks[0].hp===0;
 endCondition();updateScenery(0.05);const still=state.rocks.length===5;
 for(let i=0;i<100;i++)updateScenery(0.05);
 offscreen&&arrived&&kept&&still&&state.rocks.length===0
`);
check('Q spread pulses pass through a line of ships, hitting each once', `
 state=fresh();state.mode='playing';state.unlocks=['spread'];state.time=5;state.player.x=500;
 spawn('cruiser',500);spawn('cruiser',500);const[near,far]=state.enemies;
 for(const e of state.enemies){e.arrival=0;e.x=e.base=500;e.speed=0;e.fire=99;}near.y=360;far.y=230;
 specialWeapon('spread');const count=state.shots.length,total=e=>e.hull+e.shield,a=total(near),b=total(far),shot=state.shots[3];
 for(let i=0;i<40;i++){near.x=far.x=500;near.y=360;far.y=230;update(0.016);}
 count===7&&shot.struck.length===2&&new Set(shot.struck).size===2&&total(near)<a&&total(far)<b
`);
check('a new weapon pauses for its briefing and prompts until it is fired', `
 state=fresh();state.mode='playing';state.story={seen:new Set()};state.next=1;state.journey={index:0,nextWave:4};state.time=5;
 grantWeapons();announceWeapons();const waiting=state.mode==='playing';
 state.time=5+WEAPON_INTRO_DELAY;announceWeapons();const briefed=state.story.current==='weapon-torpedo';dismissStory();
 announceWeapons();const prompting=state.weaponHint?.key==='E';torpedo();announceWeapons();
 waiting&&briefed&&prompting&&state.weaponHint===null
`);
check('music keeps playing, quieter, under character pop-ups', `
 const priorAudio=audio;audio={};const calls=[],previous=recordedMusic,was=[soundOn,musicOn,musicVolume];soundOn=true;musicOn=true;musicVolume=0.4;
 recordedMusic={failed:false,player:{},update(on,critical,volume){calls.push([on,volume]);},pause(){calls.push('pause');}};
 state=fresh();state.mode='playing';state.story={seen:new Set()};showStory('entry-1');tickMusic();
 const kept=!calls.includes('pause')&&calls.at(-1)[0]===true&&Math.abs(calls.at(-1)[1]-0.4*POPUP_MUSIC_LEVEL)<1e-9;
 dismissStory();tickMusic();const restored=calls.at(-1)[1]===0.4;
 audio=priorAudio;recordedMusic=previous;[soundOn,musicOn,musicVolume]=was;kept&&restored
`);
check('Wayfarer forcefield blocks enemy fire and ships while player weapons pass through until it expires', `
 state=fresh('hard');state.mode='playing';state.next=4;state.time=10;
 spawn('raider',500,4);const enemy=state.enemies[0];enemy.y=402;
 PY=450;state.player.x=500;
 const barrier={y:400,until:12};
 state.wayfarer={launchedAt:1,delivered:true,barrier,nextFire:12,nextPhasers:12,secondPhaserAt:Infinity};
 const createShot=(side,y,vy)=>({side,x:500,y,vx:0,vy,r:4,damage:30,kind:'disruptor',life:2});
 state.shots=[createShot('enemy',392,200),createShot('player',408,-200)];
 keys.add('KeyW');update(0.05);keys.clear();
 const enemyBlocked=!state.shots.some(s=>s.side==='enemy'&&s.life>0)&&barrier.hitX===500&&state.player.shield===100&&
  enemy.y<=barrier.y-enemy.r&&(PY===barrier.y+42);
 const shotThrough=state.shots.some(s=>s.side==='player'&&s.life>0&&s.y<barrier.y);
 const health=()=>enemy.shield+enemy.secondaryShield+enemy.hull;
 let before=health();
 const lockFired=fireTargetPhaser(100)===true&&health()<before;
 before=health();
 firePhaserRay(0,100,true);
 const rayThrough=state.traces.at(-1).endY<barrier.y&&health()<before;
 state.time=12;
 enemyBlocked&&shotThrough&&lockFired&&rayThrough&&wayfarerBarrier()===null
`);
check('critical hull triggers the warp, then Davis’s hailing screen holds the field until dismissal', `
 state=fresh('q');state.mode='playing';state.next=4;state.story={seen:new Set()};
 spawn('bajork',500,4);
 state.wayfarer={launchedAt:null,delivered:false};
 state.player.shield=0;state.player.hull=21;state.time=15;updateWayfarer();
 const waiting=state.wayfarer.launchedAt===null;
 state.player.hull=20;updateWayfarer();update(WAYFARER_WARP_TIME/2);
 const inbound=state.mode==='rescue'&&state.wayfarer.warpProgress===0.5&&state.time===15&&wayfarerBarrier()===null;
 update(WAYFARER_WARP_TIME/2);update(12);
 const hail=state.mode==='story'&&state.story.current==='davis-arrival'&&
  state.wayfarer.warpProgress===1&&state.time===15&&wayfarerBarrier()===null&&state.player.hull===20;
 ui.storySkip.onclick();
 waiting&&inbound&&hail&&state.mode==='playing'&&state.wayfarer.delivered&&wayfarerBarrier()?.until===25&&state.player.shield===state.player.maxShield&&state.player.hull===state.player.maxHull
`);
check('enemy stats increase each sector', `state=fresh();spawn('scout',200,1);spawn('scout',200,2);spawn('scout',200,12);const [early,middle,late]=state.enemies;middle.hp>early.hp && middle.maxShield>early.maxShield && middle.damage>early.damage && middle.interval<early.interval && late.hp>middle.hp`);
check('shield capacity, recharge, and pickups respect upgrades', `state=fresh();state.mode='playing';upgrades.lattice.apply(state.player);upgrades.capacitor.apply(state.player);state.player.shield=124;state.pickups.push({x:400,y:595,amount:55});update(0);state.player.maxShield===125 && state.player.shield===125 && state.player.recharge===2.6 && ui.shield.max===125`);
check('low-shield warning uses percentage of upgraded shields', `state=fresh();state.player.maxShield=200;state.player.shield=49;const low=lowShields();state.player.shield=50;low && !lowShields()`);
check('weapon upgrades change projectile damage and reload', `state=fresh();state.unlocks=['torpedo','target','overload','barrage'];upgrades.phaser.apply(state.player);upgrades.torpedo.apply(state.player);updateDisruptor(true);torpedo();Math.abs(state.shots[0].damage-10.8)<0.001 && state.shots[1].damage===85 && state.player.torpedoRecharge===2.85`);
check('hull upgrade repairs and armor reduces damage', `state=fresh();state.player.hull=40;upgrades.plating.apply(state.player);upgrades.armor.apply(state.player);damage(state.player,50);state.player.maxHull===125 && state.player.hull===100 && state.player.shield===54`);
check('double clicks cannot install multiple refits', `state=fresh();state.next=1;offerUpgrades();const picked=chooseUpgrade(0);const duplicate=chooseUpgrade(1);picked && !duplicate && state.upgrades.length===1`);
check('refit clears hostile shots and preserves uncollected pickups', `state=fresh();state.shots.push({side:'enemy'});state.pickups.push({x:250,y:300,amount:25});offerUpgrades();state.shots.length===0 && state.pickups.length===1`);
check('fresh run clears all upgrades and restores base stats', `state=fresh();state.upgrades.push('lattice');upgrades.lattice.apply(state.player);state=fresh();state.upgrades.length===0 && state.player.maxShield===100 && state.player.phaserDamage===5`);
check('small and large pickups restore distinct amounts', `state=fresh();state.mode='playing';state.player.shield=0;state.player.lastHit=0;state.pickups.push({x:400,y:595,amount:25});update(0);const small=state.player.shield;state.pickups.push({x:400,y:595,amount:55});update(0);small===25 && state.player.shield===80`);
check('enemy types have different volley patterns', `state=fresh();spawn('scout',200);spawn('raider',400);spawn('cruiser',600);state.enemies.forEach(enemyVolley);state.shots.length===10&&state.shots[0].vx!==state.shots[1].vx&&state.shots.slice(5).length===5`);
check('shield impact arcs expire and stop accumulating', `state=fresh();damage(state.player,10,420,580);const localized=state.player.impacts.length===1;tickImpacts(state.player,0.56);localized && state.player.impacts.length===0`);
check('eligible enemy shield drops decrease on higher difficulty and preserve class values', `
 const random=Math.random;
 try{
  let valid=true;
  for(const [mode,chance] of [['easy',0.9],['medium',0.75],['hard',0.6],['q',0.45]]){
   state=fresh(mode);state.mode='playing';
   Math.random=()=>chance-0.001;
   for(const type of ['raider','cruiser','scout'])spawn(type,250);
   state.enemies.forEach(e=>e.hull=0);update(0);
   const amounts=state.pickups.filter(p=>p.kind!=='hull').map(p=>p.amount).join(',');
   Math.random=()=>chance;dropShieldSalvage({type:'raider',x:250,y:0});
   valid=valid&&amounts==='25,55'&&state.pickups.filter(p=>p.kind!=='hull').length===2;
  }
  valid
 }finally{Math.random=random;}
`);
check('hull pack drop rates are halved for cruisers and cubes', `
 state=fresh();const random=Math.random;
 const cruiser={type:'cruiser',x:300,y:300},cube={type:'cube',x:500,y:300};
 try{
  Math.random=()=>0.06;dropHullSalvage(cruiser);
  Math.random=()=>0.5;dropHullSalvage(cube);
  const missed=state.pickups.length===0;
  Math.random=()=>0.059;dropHullSalvage(cruiser);
  Math.random=()=>0.499;dropHullSalvage(cube);
  missed&&state.pickups.map(drop=>drop.amount).join(',')==='15,20'
 }finally{Math.random=random;}
`);
check('repair stations appear after a scheduled breach and only dock outside combat', `
 state=fresh();state.mode='playing';state.next=2;state.journey={index:1,nextWave:7,inCombat:false};
 state.gate=createBlockade(2,encounters[1].end);const x=W/2,y=BASE_PY;
 state.player.x=x;state.player.hull=50;state.player.shield=45;
 hitGate(99999,x,gateY());const station=state.station;
 state.distance=station.at-DOCK_BAY_OFFSET;PY=y;
 spawn('scout',650);const unsafe=!safeStation()&&!requestDock();state.enemies=[];
 state.player.x=50;const tooFar=!requestDock();state.player.x=x;
 handleKeyDown({code:'KeyC',preventDefault(){}});
 const docked=station.docking?.repairTime===5.5&&state.player.hull===50&&state.player.shield===45;
 const distance=state.distance;
 update(DOCK_APPROACH_TIME/2);const aligning=state.player.hull===50&&state.player.shield===45&&station.docking;
 update(DOCK_APPROACH_TIME/2+2.5);
 const half=state.player.hull===75&&state.player.shield===70&&PY===stationY(station)+DOCK_BAY_OFFSET&&state.player.x===station.x;
 update(2.5);const repaired=state.player.hull===100&&state.player.shield===95&&station.docking;
 update(0.5+DOCK_EXIT_TIME+0.01);
 unsafe&&tooFar&&docked&&aligning&&half&&repaired&&state.player.shield===100&&
 state.distance===distance&&station.used&&!requestDock()
`);
check('a station restores depleted upgraded shields even when the hull is full', `
 state=fresh();state.mode='playing';state.player.maxShield=125;state.player.shield=0;
 placeRepairStation(2,1200);const station=state.station;
 state.distance=station.at-DOCK_BAY_OFFSET;PY=BASE_PY;
 const docked=requestDock()&&station.docking.repairTime===10;
 update(DOCK_APPROACH_TIME+5);
 const halfway=state.player.shield===62.5&&state.player.hull===100;
 update(5+DOCK_EXIT_TIME+0.01);
 docked&&halfway&&station.used&&state.player.shield===125
`);
check('new ship and impact effects render', `state=fresh();state.mode='playing';spawn('scout',200);spawn('raider',400);spawn('cruiser',600);state.enemies.forEach(e=>damage(e,5));damage(state.player,5);state.pickups.push({x:200,y:300,amount:25},{x:600,y:300,amount:55});draw();true`);
check('zero hull plays an explosion before the defeat menu', `state=fresh();state.mode='playing';damage(state.player,200);update(0);const animating=state.mode==='dying'&&ui.overlay.hidden;update(1.39);const delayed=state.mode==='dying';update(0.02);animating&&delayed&&state.mode==='lost'&&!ui.overlay.hidden`);
check('rendering executes without exceptions', `draw();true`);
check('difficulty tiers order all enemy stats and projectile speeds', `let ordered=true;for(const type of ['scout','raider','cruiser']){const snapshots=[];for(const level of ['easy','medium','hard']){state=fresh(level);spawn(type,400,6);const e=state.enemies[0];enemyVolley(e);snapshots.push({hp:e.hp,shield:e.maxShield,damage:e.damage,interval:e.interval,speed:Math.hypot(state.shots[0].vx,state.shots[0].vy)});}for(let i=1;i<3;i++){const a=snapshots[i-1],b=snapshots[i];ordered=ordered&&b.hp>a.hp&&b.shield>a.shield&&b.damage>a.damage&&b.interval<a.interval&&b.speed>a.speed;}}ordered`);
check('every enemy class grows on every sector of every difficulty', `let growing=true;for(const level of ['easy','medium','hard'])for(const type of ['scout','raider','cruiser']){state=fresh(level);let last;for(let sector=1;sector<=12;sector++){spawn(type,400,sector);const e=state.enemies.at(-1);if(last)growing=growing&&e.hp>last.hp&&e.maxShield>last.maxShield&&e.damage>last.damage&&e.interval<last.interval;last=e;}}growing`);
check('reinforcement timing and counts scale across all modes', `let correct=true;for(const level of ['easy','medium','hard']){state=fresh(level);state.mode='playing';state.next=1;state.distance=encounters[1].at;update(0);state.horde=null;const d=difficultyRules(),base=state.enemies.length;state.time=d.reinforceAfter-0.01;update(0);correct=correct&&state.reinforcements===0;state.time=d.reinforceAfter;update(0);correct=correct&&state.reinforcements===1&&state.enemies.length===base+d.reinforceSize;}correct`);
check('reinforcement growth accumulates and still obeys wave and fleet caps', `
 state=fresh('hard');state.mode='playing';state.hadEnemies=true;spawn('scout',500);
 const d=difficultyRules(),sizes=[];
 for(let i=0;i<d.reinforceLimit;i++){
  state.time=d.reinforceAfter+i*d.reinforceEvery;
  const before=state.enemies.length;reinforce();sizes.push(state.enemies.length-before);
 }
 const count=state.enemies.length;state.time+=90;reinforce();
 sizes.join(',')==='3,4,3,3'&&state.reinforcements===d.reinforceLimit&&state.enemies.length===count&&count<=ENEMY_POPULATION_CAP
`);
check('paused time cannot trigger reinforcements', `state=fresh('hard');state.mode='playing';state.distance=500;update(0);state.time=44;state.mode='paused';update(60);state.time===44&&state.reinforcements===0`);
check('last enemy killed at deadline prevents reinforcements', `state=fresh('hard');state.mode='playing';state.distance=500;update(0);state.horde=null;state.time=difficultyRules().reinforceAfter;state.enemies.forEach(e=>e.hull=0);update(0);state.mode==='playing'&&state.enemies.length===0&&state.reinforcements===0`);
check('sector reinforcement clock resets after gate breach', `state=fresh('hard');state.mode='playing';state.distance=500;update(0);reachFinalDefenders();state.enemies.forEach(e=>e.hull=0);update(0);hitGate(99999,400,gateY());state.distance=encounters[1].at;state.time=state.quietUntil;update(0);state.next===2&&state.reinforcements===0&&reinforcementCountdown()===difficultyRules().reinforceAfter`);
check('torpedo reload has a floor and armor never amplifies damage', `state=fresh();for(let i=0;i<20;i++){upgrades.torpedo.apply(state.player);upgrades.armor.apply(state.player);}state.player.torpedoReload===1.5&&state.player.damageFactor>0&&state.player.damageFactor<1`);
check('death takes precedence over upgrade reward', `state=fresh();state.mode='playing';state.distance=500;update(0);state.enemies.forEach(e=>e.hull=0);state.player.hull=0;update(0);state.mode==='dying'&&state.offers.length===0`);
check('pending wings accelerate after active enemies are defeated', `state=fresh();state.mode='playing';state.distance=500;update(0);reachFinalDefenders();state.enemies.filter(e=>e.arrival<=state.time).forEach(e=>e.hull=0);update(0);update(0);const final=encounters[0].waves.at(-1);const pending=state.enemies.length===final.ships.length-final.opening&&state.mode==='playing'&&state.next===1;update(0.7);pending&&state.enemies.some(e=>e.y>-80)`);
check('all ten enemy classes scale over all 24 sectors', `let valid=true;for(const level of ['easy','medium','hard'])for(const type of ['scout','raider','cruiser','lancer','bomber','swarm','skirmisher','turret','cube','sphere']){state=fresh(level);let last;for(let sector=1;sector<=24;sector++){spawn(type,400,sector);const e=state.enemies.at(-1);valid=valid&&Number.isFinite(e.hp)&&e.interval>0;if(last)valid=valid&&e.hp>last.hp&&e.damage>last.damage;last=e;}}valid`);
check('Borg milestones each include a cube and three sphere escorts', `encounters.filter((_,i)=>(i+1)%6===0).map(encounter=>encounter.waves.at(-1).ships).every(ships=>ships.some(([type])=>type==='cube')&&ships.filter(([type])=>type==='sphere').length===3)`);
check('cube fires a sequential fan of three beams', `state=fresh();spawn('cube',400);enemyVolley(state.enemies[0]);state.beams.length===3&&state.beams.every(b=>b.owner.type==='cube')&&state.beams[0].charge<state.beams[1].charge&&state.beams[1].charge<state.beams[2].charge`);
check('charged beam fan can be dodged', `state=fresh();state.mode='playing';spawn('lancer',300);state.enemies[0].y=180;enemyVolley(state.enemies[0]);state.player.x=650;update(1.7);state.player.shield===100&&state.beams.every(b=>b.fired)`);
check('charged beam deals damage only once', `state=fresh();state.mode='playing';spawn('lancer',300);state.enemies[0].y=180;enemyVolley(state.enemies[0]);update(1.5);const hit=state.player.shield;update(0.05);hit<100&&state.player.shield===hit`);
check('destroying a beam attacker interrupts its charge', `state=fresh();state.mode='playing';spawn('lancer',300);enemyVolley(state.enemies[0]);state.enemies[0].hull=0;update(1.2);state.player.shield===100&&state.beams.length===0`);
check('bomber fires a slow plasma torpedo', `state=fresh();spawn('bomber',400);enemyVolley(state.enemies[0]);state.shots.length===1&&state.shots[0].kind==='plasma'&&Math.hypot(state.shots[0].vx,state.shots[0].vy)<150`);
check('Hard hordes are large and population capped', `state=fresh('hard');state.mode='playing';state.hadEnemies=true;state.next=2;spawn('scout',300);state.horde=planAmbush();state.horde.at=0;updateHorde();const count=state.enemies.length;updateHorde();count===17&&state.enemies.length===count&&ambushShipsRemaining(state.horde)===14`);
check('gate blocks forward travel until destroyed', `state=fresh();state.mode='playing';state.gate={at:300,hp:50,maxHp:50,flash:0,sector:1};keys.add('KeyW');update(0.1);keys.clear();const blocked=PY>=gateY()+89.9;hitGate(50,400,gateY());blocked&&state.gate===null`);
check('weapons damage blockades and cannot tunnel through them', `state=fresh();state.mode='playing';state.gate={at:150,hp:100,maxHp:100,flash:0,sector:1};state.shots.push({x:400,y:500,vx:0,vy:-780,r:3,damage:20,side:'player',kind:'phaser',life:1});update(0.1);state.gate.hp===80&&state.shots.length===0`);
check('enemy impact sounds distinguish shields and hull', `state=fresh();spawn('scout',300);const original=tone,events=[];tone=kind=>events.push(kind);damage(state.enemies[0],2);state.time+=0.1;state.enemies[0].shield=0;damage(state.enemies[0],2);tone=original;events[0]==='enemyShield'&&events[1]==='enemyHull'`);
check('pause freezes beam charges and gate effects', `state=fresh();state.mode='paused';spawn('lancer',300);enemyVolley(state.enemies[0]);update(10);state.beams[0].age===0`);
check('damage drains primary, secondary, then hull in order', `state=fresh();spawn('cube',400);const e=state.enemies[0];e.shield=50;e.secondaryShield=30;e.hull=100;damage(e,60);const first=e.shield===0&&e.secondaryShield===20&&e.hull===100;damage(e,30);first&&e.secondaryShield===0&&e.hull===90`);
check('layered cruiser shields unlock earlier on harder modes', `let valid=true;for(const [level,threshold]of[['easy',12],['medium',8],['hard',4]]){state=fresh(level);spawn('cruiser',300,threshold-1);spawn('cruiser',500,threshold);valid=valid&&state.enemies[0].maxSecondaryShield===0&&state.enemies[1].maxSecondaryShield>0;}valid`);
check('predictive beam aim leads moving players more on Hard', `const aims=[];for(const level of['easy','medium','hard']){state=fresh(level);state.player.vx=280;spawn('lancer',300);enemyVolley(state.enemies[0]);aims.push(state.beams[1].aimX);}aims[0]>400&&aims[1]>aims[0]&&aims[2]>aims[1]`);
check('beam aim locks before firing', `state=fresh();state.mode='playing';spawn('lancer',300);enemyVolley(state.enemies[0]);state.beams.forEach(b=>b.age=b.charge-0.1);const aim=state.beams[1].aimX;state.player.x=650;update(0.02);state.beams[1].aimX===aim`);
check('armed blockade appears only with the final patrol at the route end', `state=fresh();state.mode='playing';state.distance=500;update(0);const absent=!state.gate;reachFinalDefenders();absent&&!!state.gate&&state.gate.at===encounters[0].end&&gateY()<150&&state.gate.fire>0`);
check('blockade turrets fire only after the forcefield drops', `state=fresh();state.mode='playing';state.distance=500;update(0);reachFinalDefenders();state.distance=state.gate.at-500;state.gate.fire=0.01;update(0.02);const waiting=state.gate.fire===0.01;state.enemies.forEach(e=>e.hull=0);update(0);update(0.02);waiting&&state.shots.length===blockadeRules().fan.length*2&&state.shots.every(s=>s.side==='enemy')`);
check('blockade forcefield prevents early breach then lowers', `state=fresh();state.mode='playing';state.distance=500;update(0);reachFinalDefenders();const hp=state.gate.hp;hitGate(99999,400,gateY());const protectedGate=state.gate.hp===hp;state.enemies.forEach(e=>e.hull=0);update(0);hitGate(99999,400,gateY());protectedGate&&state.gate===null&&!state.hadEnemies&&state.next===1`);
check('continue restores sector checkpoint and rolls back current gains', `state=fresh('hard');state.mode='playing';state.next=4;state.distance=encounters[4].at;state.kills=12;upgrades.lattice.apply(state.player);state.upgrades.push('lattice');update(0);state.kills=16;state.upgrades.push('phaser');state.player.phaserDamage=6;state.player.hull=0;update(0);update(1.4);const failed=state.mode==='lost'&&!ui.continue.hidden;const original=enableAudio;enableAudio=()=>{};const resumed=continueSector();enableAudio=original;failed&&resumed&&state.mode==='playing'&&state.next===4&&state.kills===12&&state.upgrades.length===1&&state.player.hull===100&&state.player.shield===125&&state.player.phaserDamage===5&&state.player.torpedoAmmo===3&&state.enemies.length===0`);
check('continue cannot be used during active combat', `state=fresh();state.mode='playing';!continueSector()`);
check('music slider updates only music level', `state=fresh();const before=musicVolume;ui.musicVolume.value='60';ui.musicVolume.oninput();const changed=musicVolume===0.6&&ui.musicLevel.textContent==='60%';ui.musicVolume.value=String(before*100);ui.musicVolume.oninput();changed`);
check('Q mode is more severe than Hard', `state=fresh('q');const q=difficultyRules();state=fresh('hard');const h=difficultyRules();q.hull>h.hull&&q.damage>h.damage&&q.reinforceAfter<h.reinforceAfter&&q.reinforceSize===h.reinforceSize&&q.beamCharge<h.beamCharge`);
check('Q blitzes are frequent and respect the shared population cap', `state=fresh('q');state.mode='playing';state.next=12;state.hadEnemies=true;spawn('scout',400);state.horde=planAmbush();const scheduled=state.horde.wavesLeft===5&&ambushShipsRemaining(state.horde)===36;state.time=state.horde.at;updateHorde();scheduled&&state.enemies.length<=ENEMY_POPULATION_CAP&&!state.horde.done&&state.horde.wavesLeft===5`);
check('weapons unlock at their scheduled sector and patrol', `
 state=fresh();state.mode='playing';
 const bare=!state.unlocks?.length&&!specialWeapon('target')&&!specialWeapon('barrage')&&!torpedo()&&state.player.torpedoAmmo===TORPEDO_CAPACITY;
 state.next=1;state.journey={index:0,nextWave:3};grantWeapons();
 const beforeTorpedoes=!weaponUnlocked('torpedo');
 state.journey.nextWave=4;grantWeapons();
 const torpedoes=state.unlocks.join()==='torpedo';

 state=fresh();state.mode='playing';state.next=1;state.distance=encounters[1].at;
 updateJourney();
 const patrol1=state.journey.nextWave===1&&!weaponUnlocked('target')&&!specialWeapon('target');
 state.enemies=[];state.distance=nextPatrol().at;
 updateJourney();updateJourney();
 const patrol2=state.journey.nextWave===2&&state.unlocks.join()==='torpedo,target'&&state.weaponNews.some(item=>item.id==='target'&&item.fresh);

 const have=n=>{state=fresh();state.next=n;grantWeapons();return state.unlocks?.join()??'';};
 bare&&beforeTorpedoes&&torpedoes&&patrol1&&patrol2&&
 have(4)==='torpedo,target'&&have(6)==='torpedo,target,barrage'&&
 have(10)==='torpedo,target,barrage,spread,overload'&&have(15)==='torpedo,target,barrage,spread,overload,quantum,lance'
`);
check('refits no longer offer weapons', `let ok=true;for(const n of[4,8,16]){state=fresh();state.next=n;offerUpgrades();ok=ok&&!state.offers.some(o=>o.startsWith('unlock'));}ok`);
check('V sweeps left to right three times over 0.66s, then recharges for twenty seconds', `
 state=fresh();state.unlocks=['target','barrage'];state.mode='playing';soundOn=false;PY=BASE_PY;
 const keyV={code:'KeyV',preventDefault(){}};handleKeyDown(keyV);hud();
 const first=state.traces.length===1&&state.shots.length===0&&!state.player.barrageCooldown&&
  !specialWeapon('barrage')&&ui.barrageChargeText.textContent==='SWEEP 1/3';
 let timing=true;
 for(let i=0;i<33;i++){
  state.time=Math.floor(i/11)*0.23+(i%11)*0.02;updateBarrage();
  const ray=state.traces.at(-1),angle=Math.atan2(ray.endX-ray.x,ray.y-ray.endY);
  timing=timing&&state.traces.length===i+1&&Math.abs(angle-(i%11-5)*0.13)<1e-8;
  if(i<32)timing=timing&&!state.player.barrageCooldown;
 }
 hud();
 const last=!state.barrage&&Math.abs(state.time-0.66)<1e-8&&state.player.barrageCooldown===20&&ui.barrageChargeText.textContent==='20.0s';
 update(19.99);handleKeyDown(keyV);const blocked=!state.barrage;update(0.02);
 handleKeyDown({...keyV,repeat:true});const held=!state.barrage;handleKeyDown(keyV);
 first&&timing&&last&&blocked&&held&&state.barrage?.fired===1
`);
check('V hits on contact, keeps the total damage budget, and stops at wreckage', `
 state=fresh();state.unlocks=['target','barrage'];state.mode='playing';PY=BASE_PY;state.player.x=500;
 spawn('cube',500,1);const cube=state.enemies[0];cube.y=PY-164;
 const durability=()=>cube.hull+cube.shield+cube.secondaryShield,before=durability();
 specialWeapon('barrage');const immediate=Math.abs(before-durability()-13*4/3)<1e-6;
 state.time=0.66;updateBarrage();
 const total=Math.abs(before-durability()-13*44)<1e-6;
 state=fresh();state.unlocks=['target','barrage'];state.mode='playing';state.player.x=500;
 state.journey={wreck:createWreckfield()};const wreck=state.journey.wreck;
 state.distance=wreck.at-150;
 spawn('cube',500,1);const blockedCube=state.enemies[0];blockedCube.y=200;
 firePhaserRay(0,20,true);
 immediate&&total&&wreck.hp===wreck.maxHp-20&&blockedCube.shield===blockedCube.maxShield
`);
check('Weapons Overload charges in combat and unlocks no sooner than 120 active seconds', `
 state=fresh();state.unlocks=['torpedo','target','overload','barrage'];state.mode='playing';const p=state.player;
 const key={code:'KeyG',preventDefault(){}};
 updateUltimate(120);handleKeyDown(key);const idle=p.ultimateCharge===0&&!state.ultimate;
 spawn('gunship',500);const e=state.enemies[0];e.y=200;e.arrival=1;
 updateUltimate(10);const queued=p.ultimateCharge===0;
 state.time=1;updateUltimate(119.99);handleKeyDown(key);const early=!state.ultimate;
 updateUltimate(0.02);hud();const ready=ui.ultimateChargeText.textContent==='READY';
 handleKeyDown(key);hud();idle&&queued&&early&&ready&&state.ultimate&&p.ultimateCharge===0&&ui.ultimateChargeText.textContent==='WINDUP'
`);
check('Weapons Overload fires two aimed salvos without spending normal weapon charge', `
 state=fresh();state.unlocks=['torpedo','target','overload','barrage'];state.mode='playing';PY=BASE_PY;
 spawn('cruiser',500);state.enemies[0].y=200;
 const p=state.player;p.ultimateCharge=120;
 const key={code:'KeyG',preventDefault(){}};
 handleKeyDown(key);state.time=0.34;updateUltimate(0.34);
 const winding=state.shots.length===0&&p.torpedoAmmo===3&&!p.targetCooldown;
 let timing=true;
 for(const [i,x] of [410,520].entries()){
  p.x=x;
  const started=0.35+i;
  for(let beam=0;beam<5;beam++){
   state.time=started+beam*0.11;updateUltimate(0);
   const ray=state.traces.at(-1),slope=(ray.endX-ray.x)/(ray.y-ray.endY);
   timing=timing&&state.shots.length===6+(i+1)*17&&state.shots.at(-1).x===x&&
    Math.abs(slope-Math.tan((beam-2)*0.21))<0.001;
   if(i===1&&beam<4)timing=timing&&Boolean(state.ultimate);
   state.time+=0.05;updateUltimate(0);
   timing=timing&&state.traces.filter(t=>t.barrage===false).length===i*5+beam+1;
  }
 }
 state.time=3;updateUltimate(0);
 const count=kind=>state.shots.filter(s=>s.kind===kind).length;
 winding&&timing&&!state.ultimate&&p.ultimateCharge===0&&p.torpedoAmmo===3&&!p.targetCooldown&&
 count('torpedo')===6&&count('disruptor')===6&&count('phaser')===28&&state.traces.filter(t=>t.barrage===false).length===10
`);
check('Overload beams hit the nearest ship in their lane and respect the blockade forcefield', `
 state=fresh();state.mode='playing';PY=BASE_PY;
 for(const [x,y] of [[500,320],[500,200],[650,320]]){
  spawn('gunship',x);state.enemies.at(-1).y=y;
 }
 state.player.x=500;
 const [near,far,offLane]=state.enemies;
 fireOverloadBeam(0);
 const aimed=near.shield<near.maxShield&&far.shield===far.maxShield&&offLane.shield===offLane.maxShield;
 state.hadEnemies=true;state.distance=200;state.gate=createBlockade(1,500);
 const gate=state.gate;state.enemies=[far];far.y=200;
 fireOverloadBeam(0);
 aimed&&gate.hp===gate.maxHp&&gate.fieldHit?.x===500&&far.shield===far.maxShield
`);
check('new weapon keys and cooldowns appear only after selection', `state=fresh();hud();const meter=document.getElementById('spreadCharge');const locked=meter.style.display==='none';state.unlocks=['spread'];state.player.spreadCooldown=4.5;hud();locked&&meter.style.display===''&&document.getElementById('spreadChargeText').textContent==='4.5s'&&meter.value===SPREAD_RECHARGE-4.5`);
check('a photon direct hit splashes nearby active enemies once', `
 state=fresh();state.mode='playing';
 for(const x of [500,550,620,450])spawn('fighter',x);
 const [target,near,far,pending]=state.enemies;
 for(const e of state.enemies)e.y=200;
 pending.arrival=10;
 state.shots=[{x:500,y:200,vx:0,vy:0,r:8,damage:9,side:'player',kind:'torpedo',life:1}];
 update(0);
 Math.abs(target.hull+target.shield-(target.hp+target.maxShield-9))<0.001&&near.shield<near.maxShield&&far.shield===far.maxShield&&pending.shield===pending.maxShield&&state.traces.some(t=>t.kind==='photonBlast')
`);
check('early fighters dive in formation and medium ships fire distinct charged weapons', `
 state=fresh('medium');
 const wave=encounters[0].waves[4];
 for(const [type,x] of wave.ships)spawn(type,x);
 state.time=2.1;for(const e of state.enemies)movePatrolShip(e,1);
 const [first,second]=state.enemies;
 const dive=wave.opening===10&&state.enemies.every(e=>e.type==='fighter'&&e.y>100)&&Math.abs(second.x-first.x-(second.base-first.base))<0.001;
 spawn('gunship',350);spawn('corvette',650);
 for(const e of state.enemies.slice(-2)){e.y=210;enemyVolley(e);updateChargedVolley(e,2);}
 const [left,right,front,center,back]=state.shots;
 dive&&state.shots.length===5&&left.x<right.x&&left.kind==='railBolt'&&right.kind==='railBolt'&&
 [front,center,back].every(s=>s.source==='corvette'&&s.kind==='plasma'&&s.damage>first.damage&&Math.hypot(s.vx,s.vy)<Math.hypot(left.vx,left.vy))
`);
check('breach shockwave clears hostile projectiles', `state=fresh();state.gate={at:400,hp:10,maxHp:10,sector:1};state.shots=[{side:'enemy',life:2},{side:'player',life:2}];hitGate(10,400,gateY());state.shots[0].life===0&&state.shots[1].life===2`);
check('retreat is bounded and does not reverse campaign distance', `state=fresh();state.mode='playing';state.distance=100;keys.add('KeyS');update(3);keys.clear();const retreat=PY===H-130&&state.distance===100;PY=BASE_PY;retreat`);
check('forward movement can close distance to current enemies', `state=fresh();state.mode='playing';keys.add('KeyW');update(0.5);keys.clear();const closer=PY<BASE_PY&&PY>=360;PY=BASE_PY;closer`);
check('cube fires slow plasma in addition to its laser fan', `state=fresh();spawn('cube',500);enemyVolley(state.enemies[0]);state.beams.length===3&&state.shots.length===2&&state.shots.every(s=>s.kind==='borgPlasma'&&Math.hypot(s.vx,s.vy)<110)`);
check('cube destruction cuts off escorts and reinforcements while its sector ambush remains scheduled', `
 state=fresh('hard');state.mode='playing';state.hadEnemies=true;state.next=6;
 spawn('cube',400);spawn('sphere',200);spawn('sphere',600);state.enemies[2].arrival=10;
 state.enemies[0].hull=0;state.horde={at:7,groups:ambushGroups(3,6).filter(group=>group.length===1).slice(0,4),nextGroup:0,wavesLeft:1,done:false};update(0);
 const escorts=state.respawnsSuppressed&&state.enemies.length===1&&state.enemies[0].type==='sphere'&&state.horde.at===7;
 state.time=7;update(0);update(0);
 escorts&&state.enemies.filter(enemy=>enemy.ambusher).length===4&&
 state.enemies.some(enemy=>enemy.ambusher&&enemy.arrival>state.time)&&reinforcementCountdown()===null&&state.kills===1
`);
check('reinforcement cutoff resets for the next sector', `state=fresh('hard');state.mode='playing';state.respawnsSuppressed=true;state.next=1;state.distance=encounters[1].at;update(0);!state.respawnsSuppressed&&reinforcementCountdown()===difficultyRules().reinforceAfter`);
check('target-lock beam hits closest visible enemy instantly', `state=fresh();state.unlocks=['target','barrage'];state.mode='playing';spawn('scout',400);spawn('cube',700);state.enemies[0].y=300;state.enemies[1].y=180;const target=state.enemies[0],before=target.hull+target.shield;const fired=specialWeapon('target');fired&&target.hull+target.shield<before&&state.player.targetCooldown===8&&!specialWeapon('target')`);
check('target-lock does not waste cooldown without a target', `state=fresh();state.mode='playing';!specialWeapon('target')&&!state.player.targetCooldown`);
check('rapid overlapping hits cannot delete the player at once', `state=fresh('q');damage(state.player,30);damage(state.player,30);const first=state.player.shield===70;state.time=0.17;damage(state.player,30);first&&state.player.shield===40`);
check('all four modes cap simultaneous hostile projectiles', `let safe=true;for(const mode of['easy','medium','hard','q']){state=fresh(mode);spawn('raider',400);const cap=difficultyRules().projectileCap;for(let i=0;i<100;i++)enemyVolley(state.enemies[0]);safe=safe&&state.shots.length<=cap;}safe`);
check('refit service supports survivability and baseline damage growth', `state=fresh();state.unlocks=['torpedo','target','overload','barrage'];state.next=4;state.player.hull=50;state.player.shield=20;offerUpgrades();state.offers[1]='torpedo';chooseUpgrade(1);state.player.hull===65&&state.player.shield===40&&state.player.phaserDamage===5.5`);
check('base blockade durability grows every sector and command bosses add extra armor across all four modes', `
 let valid=true;const modes=['easy','medium','hard','q'];
 for(let sector=1;sector<=24;sector++){let last=0;for(const mode of modes){state=fresh(mode);const rules=blockadeRules(sector),gate=createBlockade(sector,500);valid=valid&&gate.hp===gate.maxHp&&gate.hp===Math.round(rules.maxHp*(gate.boss?.hpScale??1))&&gate.hp>last&&rules.maxHp>blockadeRules(sector-1).maxHp;last=gate.hp;}}
 state=fresh();valid&&createBlockade(1,500).hp===823&&createBlockade(24,500).hp===1644
`);
check('locked blockade freezes both weapons even for queued enemies', `
 state=fresh('hard');state.hadEnemies=true;spawn('scout',400);state.enemies[0].arrival=100;state.gate=createBlockade(1,500);
 const gate=state.gate,fire=gate.fire,heavy=gate.secondaryFire;hitGate(99999,400,gateY());updateBlockade(20);
 gate.hp===gate.maxHp&&gate.fire===fire&&gate.secondaryFire===heavy&&!gate.active&&!gate.heavyCharge&&state.shots.length===0
`);
check('blockades keep an opening reaction window after the field drops', `
 let valid=true;for(const mode of['easy','medium','hard','q']){state=fresh(mode);state.gate=createBlockade(1,500);const rules=blockadeRules();updateBlockade(rules.firstVolley-0.01);valid=valid&&state.shots.length===0;updateBlockade(0.02);valid=valid&&state.shots.length===rules.fan.length*(mode==='q'?1:2)&&state.gate.volleys===1;}valid
`);
check('later turret pressure scales and each port aims downrange', `
 let valid=true,lastCount=0,lastInterval=10;for(const mode of['easy','medium','hard','q']){state=fresh(mode);state.gate=createBlockade(2,500);state.gate.fire=0;updateBlockade(0);valid=valid&&state.shots.length>lastCount&&state.gate.fire<lastInterval&&state.shots.every(s=>s.vy>0&&s.source==='blockade');lastCount=state.shots.length;lastInterval=state.gate.fire;}valid
`);
check('heavy plasma unlocks only on later Medium and all Hard and Q gates', `
 let valid=true;for(const[mode,sector,heavy]of[['easy',24,false],['medium',5,false],['medium',6,true],['hard',1,true],['q',1,true]]){state=fresh(mode);state.gate=createBlockade(sector,500);state.gate.fire=999;state.gate.secondaryFire=0;updateBlockade(0);valid=valid&&!!state.gate.heavyCharge===heavy&&state.shots.length===0;}valid
`);
check('siege plasma charges before firing and locks its aim', `
 state=fresh('hard');state.gate=createBlockade(1,500);state.gate.fire=999;state.gate.secondaryFire=0;updateBlockade(0);
 const charge=state.gate.heavyCharge,angle=Math.atan2(charge.aimY-gateY()-58,charge.aimX-W/2);state.player.x=850;updateBlockade(charge.duration-0.01);const warning=state.shots.length===0&&state.gate.heavyCharge.remaining>0;updateBlockade(0.02);
 warning&&!state.gate.heavyCharge&&state.shots.length===3&&state.shots.every(s=>s.kind==='siegePlasma')&&Math.abs(Math.atan2(state.shots[1].vy,state.shots[1].vx)-angle)<0.0001
`);
check('full turret volleys wait for room instead of exceeding caps', `
 state=fresh('q');state.gate=createBlockade(2,500);state.gate.fire=0;const cap=difficultyRules().projectileCap,count=blockadeRules().fan.length*2;
 state.shots=Array.from({length:cap-count+1},()=>({side:'enemy',life:5}));updateBlockade(0);const deferred=state.gate.volleys===0&&state.shots.length===cap-count+1;
 state.shots.pop();updateBlockade(0.21);deferred&&state.gate.volleys===1&&state.shots.length===cap
`);
check('charged siege plasma waits safely at the projectile cap', `
 state=fresh('q');state.gate=createBlockade(1,500);state.gate.fire=999;state.gate.heavyCharge={remaining:0,duration:1,aimX:400,aimY:PY};
 const cap=difficultyRules().projectileCap;state.shots=Array.from({length:cap},()=>({side:'enemy',life:5}));updateBlockade(0.1);const waiting=state.shots.length===cap&&state.gate.heavyCharge?.remaining===0;
 state.shots=[];updateBlockade(0);waiting&&!state.gate.heavyCharge&&state.shots.length===5
`);
check('pause freezes both blockade attack clocks and the charge', `
 state=fresh('hard');state.mode='paused';state.gate=createBlockade(1,500);state.gate.heavyCharge={remaining:0.5,duration:1,aimX:400,aimY:PY};const fire=state.gate.fire,secondary=state.gate.secondaryFire;update(20);
 state.gate.fire===fire&&state.gate.secondaryFire===secondary&&state.gate.heavyCharge.remaining===0.5
`);
check('blockade stand-off prevents point-blank firing ports', `
 state=fresh();state.mode='playing';state.gate=createBlockade(1,300);keys.add('KeyW');for(let i=0;i<120;i++)update(1/60);keys.clear();PY>=gateY()+179.99
`);
check('siege plasma is dangerous when stationary but dodgeable after warning', `
 const shields=[];for(const dodge of[false,true]){state=fresh('hard');state.mode='playing';state.distance=500;state.player.x=W/2;PY=BASE_PY;state.gate=createBlockade(1,1000);state.gate.fire=999;state.gate.secondaryFire=0;update(0);for(let frame=0;frame<270;frame++){keys.clear();if(dodge&&frame<72)keys.add('KeyD');update(1/60);}keys.clear();shields.push(state.player.shield);}shields[0]<100&&shields[1]===100
`);
check('breaching cancels a charged attack and shows shield recovery', `
 state=fresh('hard');state.gate=createBlockade(1,500);state.gate.heavyCharge={remaining:0.1,duration:1,aimX:400,aimY:PY};hitGate(99999,400,gateY());updateBlockade(10);
 state.gate===null&&state.shots.length===0&&state.pickups.length===1&&state.pickups[0].x===W/2
`);
check('HUD exposes remaining barrier hull and siege warning', `
 state=fresh('hard');state.gate=createBlockade(1,500);state.gate.hp/=2;state.gate.heavyCharge={remaining:0.6,duration:1,aimX:400,aimY:PY};hud();ui.threat.textContent.includes('Blockade hull 50%')&&ui.threat.textContent.includes('Siege plasma in 0.6s')
`);
check('all 24 sectors are long journeys with plentiful distributed patrols', `
 encounters.length===24&&encounters.every((e,i)=>e.end-e.at===8000&&e.at===500+i*8000&&e.waves.length===(i===0?6:i<5?7:8)&&e.waves.reduce((n,w)=>n+w.ships.length,0)>=19&&e.waves.every((w,j)=>w.final===(j===e.waves.length-1)&&(j===0||w.at>e.waves[j-1].at)))
`);
check('all 24 sectors have larger patrols with the same ships, lanes and arrival times in each mode', `
 let valid=true;
 for(const [index,sector]of encounters.entries())for(const [waveIndex,wave]of sector.waves.entries()){
  if(wave.gentle||(index+1===COUNTERATTACK_SECTOR&&waveIndex+1===COUNTERATTACK_PATROL))continue;
  const sizes=wave.final?[7,8,9,10]:index<5?[5,6,7,10,11]:[7,8,10,12];
  valid=valid&&sizes.includes(wave.ships.length)&&wave.ships.length<=ENEMY_POPULATION_CAP;
  if(!wave.final&&Object.values(MINIBOSSES).some(m=>m.sector===index+1&&m.wave===waveIndex+1))continue;
  const hazards=wave.final?0:hazardsForWave(index+1,waveIndex+1).length;
  for(const mode of ['easy','medium','hard','q']){
   state=fresh(mode);state.mode='playing';state.distance=wave.at;state.next=index+1;
   state.journey={index,nextWave:waveIndex,inCombat:false};updateJourney();
   if(index===3&&wave.final)update(BAJORK_ENTRANCE_TIME);
   const all=state.enemies.map(e=>[e.type,e.base,e.arrival]),ships=all.slice(0,all.length-hazards);
   const expected=wave.ships.map(([type,x],slot)=>[type,x,slot<wave.opening?0:1.5+(slot-wave.opening)*0.8]);
   if(index===3&&wave.final){
    const flagship=expected.splice(expected.findIndex(([type])=>type==='bajork'),1)[0];
    expected.forEach((ship,index)=>{ship[2]=ship[2]+0.38+index*0.17;});
    expected.unshift(flagship);
   }
   const opening=ships.slice(0,expected.length),backup=ships.slice(expected.length);
  const previous=wave.final?expected.length:Math.min(20,expected.length+Math.ceil(expected.length*(aggressiveMode()?1:0.5)));
  const total=wave.final?previous:previous+Math.round(previous*0.1);
  valid=valid&&JSON.stringify(opening)===JSON.stringify(expected)&&ships.length===total&&
   ships.length<=ENEMY_POPULATION_CAP&&backup.every(([type,,arrival])=>(type==='fighter'||type==='scout')&&arrival>=3);
  }
 }
 valid
`);
check('heavier ships receive another shield doubling before both layers are applied', `
 state=fresh('medium');
 for(const type of ['fighter','turret','cruiser'])spawn(type,500,1);
 const [fighter,turret,cruiser]=state.enemies;
 const early=state.enemies.map(e=>e.hull).join(',')==='15,117.5,262.5'&&
  Math.abs(fighter.maxShield-12*1.5625*0.45)<1e-6&&Math.abs(turret.maxShield-94*1.5625*0.45)<1e-6&&
  Math.abs(cruiser.maxShield-210*1.5625*0.45*4)<1e-6;
 state=fresh('q');spawn('cube',500,12);
 const cube=state.enemies[0],rank=11*0.25;
 early&&Math.abs(cube.hull-300*1.195*1.25*1.3*(1+rank*0.15)*0.8)<0.001&&
 Math.abs(cube.shield-300*1.195*1.5625*0.45*1.3*4*(1+rank*0.18))<0.001&&
 Math.abs(cube.secondaryShield-300*1.195*1.5625*0.45*1.3*4*(1+rank*0.18)*0.85)<0.001
`);
check('the nine new ship types join shared patrols and the Borg remain the toughest tier', `
 const all=encounters.flatMap(e=>e.waves).flatMap(w=>w.ships.map(([type])=>type));
 const early=encounters.slice(0,5).map(e=>e.waves.flatMap(w=>w.ships).filter(([type])=>Object.hasOwn(ELITE_SHIPS,type)).length);
 const latePair=encounters.slice(7).some(e=>e.waves.some(w=>w.ships.filter(([type])=>Object.hasOwn(VETERAN_SHIPS,type)).length===2));
 let strongest=true;
 for(const mode of ['easy','medium','hard','q']){
  state=fresh(mode);
  for(const type of [...eliteTypes,...veteranTypes,'cube'])spawn(type,500,12);
  const effective=e=>e.hp/(1-(e.armor??0))+e.maxShield+e.maxSecondaryShield;
  strongest=strongest&&state.enemies.slice(0,-1).every(e=>effective(e)<effective(state.enemies.at(-1)));
 }
 early.join(',')==='0,1,1,1,1'&&latePair&&[...eliteTypes,...veteranTypes].every(type=>all.includes(type))&&strongest
`);
check('elite plating acts on hull and Borg resistance resets when weapons change', `
 state=fresh();spawn('adapter',500,8);const e=state.enemies[0],before=e.shield;
 for(let i=0;i<3;i++)damage(e,10,500,100,'disruptor');
 const adapted=Math.abs(before-e.shield-27.4)<1e-6&&e.adaptation.hits===3;
 const after=e.shield;damage(e,10,500,100,'torpedo');
 const reset=Math.abs(after-e.shield-10)<1e-6&&e.adaptation.hits===1;
 e.shield=0;e.secondaryShield=0;const hull=e.hull;damage(e,100,500,100,'phaser');
 adapted&&reset&&Math.abs(hull-e.hull-81)<1e-6
`);
check('elite attacks split, curve and restore shields while respecting the projectile cap', `
 state=fresh();spawn('mortar',500);spawn('specter',750);spawn('warden',310);spawn('cutlass',330);
 for(const e of state.enemies)e.y=170;
 const [mortar,specter,warden,ally]=state.enemies;ally.shield=0;
 enemyVolley(mortar);updateChargedVolley(mortar,2);
 const shell=state.shots[0];state.time=shell.splitAt;
 state.shots.push(...Array.from({length:difficultyRules().projectileCap-1},()=>({side:'enemy',life:1})));
 const blocked=!splitMortar(shell)&&shell.life>0;
 state.shots=[shell];const split=splitMortar(shell)&&shell.life===0&&state.shots.length===5;
 enemyVolley(specter);updateChargedVolley(specter,2);
 const curve=state.shots.at(-1),before=curve.vx;steerEnemyShot(curve,0.25);
 enemyVolley(warden);updateChargedVolley(warden,2);
 blocked&&split&&curve.vx!==before&&ally.shield>0&&state.traces.some(t=>t.kind==='shieldLink')
`);
check('ten-fighter squadrons and eight-fighter mixed wings recur across the campaign', `
 const counts=encounter=>encounter.waves.filter(wave=>wave.ships.filter(([type])=>type==='fighter').length===8);
 const solo=encounters[0].waves.find(wave=>wave.ships.length===10&&wave.ships.every(([type])=>type==='fighter'));
 const mixed=counts(encounters[1]).find(wave=>wave.ships.length===11);
 const later=counts(encounters[16]).some(wave=>wave.ships.some(([type])=>type==='corvette'));
 solo?.opening===10&&mixed?.opening===9&&mixed.ships.some(([type])=>type==='gunship')&&
 mixed.ships.some(([type])=>type==='corvette')&&later&&
 ['lancer','cruiser','bomber'].every((type,i)=>encounters[i+1].waves.slice(0,-1).some(wave=>wave.ships.some(([ship])=>ship===type)))
`);
check('empty travel gaps stay short when holding forward', `
 encounters.every(e=>e.waves.every((w,i)=>i===0||(w.at-e.waves[i-1].at)/650<=2.4))
`);
check('clearing an early patrol does not finish the sector or heal hull', `
 state=fresh();state.mode='playing';state.distance=500;update(0);state.player.shield=50;state.player.hull=70;state.enemies.forEach(e=>e.hull=0);update(0);
 state.hadEnemies&&state.journey.nextWave===1&&!state.gate&&state.mode==='playing'&&state.player.hull===70&&state.player.shield===50&&nextPatrol().at>state.distance
`);
check('waiting between patrols cannot advance the journey automatically', `
 state=fresh();state.mode='playing';state.distance=500;update(0);state.enemies.forEach(e=>e.hull=0);update(0);update(20);
 state.distance===500&&state.enemies.length===0&&state.journey.nextWave===1&&!state.gate
`);
check('holding forward cruises into the next group without skipping patrols', `
 state=fresh();state.mode='playing';state.distance=500;update(0);state.enemies.forEach(e=>e.hull=0);update(0);keys.add('KeyW');update(3);keys.clear();
 state.journey.nextWave===2&&state.distance===encounters[0].waves[1].at&&state.enemies.length===patrolDeployment(encounters[0].waves[1]).length&&!state.gate&&state.next===1
`);
check('forward travel cannot skip an uncleared patrol even with a large step', `
 state=fresh();state.mode='playing';state.distance=500;update(0);keys.add('KeyW');update(20);keys.clear();
 state.distance===encounters[0].at&&state.journey.nextWave===1&&state.enemies.some(e=>e.hull>0)&&!state.gate&&state.next===1
`);
check('blockade stays absent throughout all earlier patrol encounters', `
 let valid=true;for(const mode of['easy','medium','hard','q']){state=fresh(mode);state.mode='playing';state.distance=500;update(0);while(nextPatrol()&&!nextPatrol().final){valid=valid&&!state.gate;state.enemies.forEach(e=>e.hull=0);update(0);state.distance=nextPatrol().at;state.time=state.quietUntil;update(0);}valid=valid&&!state.gate&&state.journey.nextWave===5;}valid
`);
check('end barrier is anchored in world space instead of following the player', `
 state=fresh();state.mode='playing';state.distance=500;update(0);reachFinalDefenders();const at=state.gate.at,y=gateY();keys.add('KeyW');update(0.1);
 const held=gateY()===y&&gateLocked();
 state.enemies=[];state.hadEnemies=false;state.journey.inCombat=false;
 update(0.1);keys.clear();
 held&&state.gate.at===at&&gateY()>y&&!gateLocked()
`);
check('Borg command cubes remain in final defender groups only', `
 encounters.every((e,i)=>e.waves.slice(0,-1).every(w=>w.ships.every(([type])=>type!=='cube'))&&e.waves.at(-1).ships.some(([type])=>type==='cube')===((i+1)%6===0))
`);
check('the sector progress meter and patrol readout track the journey', `
 state=fresh();state.mode='playing';state.distance=500;update(0);state.enemies.forEach(e=>e.hull=0);update(0);state.time=state.quietUntil;state.distance=2500;update(0);hud();
 ui.sectorProgress.value===25&&ui.sectorDistance.textContent==='25%'&&ui.threat.textContent.includes('Patrol 2/6')&&ui.threat.textContent.includes('Sector route 25%')
`);
check('pause freezes travel and the next patrol trigger', `
 state=fresh();state.mode='playing';state.distance=500;update(0);state.enemies.forEach(e=>e.hull=0);update(0);state.mode='paused';keys.add('KeyW');update(10);keys.clear();
 state.distance===500&&state.journey.nextWave===1&&!state.gate&&state.enemies.length===0
`);
check('continue after a mid-journey death restarts the first patrol', `
 state=fresh();state.mode='playing';state.distance=500;state.unlocks=['spread'];update(0);state.enemies.forEach(e=>e.hull=0);update(0);state.time=state.quietUntil;state.distance=nextPatrol().at;update(0);const progressed=state.journey.nextWave===2;state.player.hull=0;update(0);update(1.4);
 const original=enableAudio;enableAudio=()=>{};continueSector();enableAudio=original;update(0.6);
 progressed&&state.next===1&&state.distance===500&&state.journey.nextWave===1&&!state.gate&&weaponUnlocked('spread')&&state.player.hull===100
`);
check('the final blockade approaches from outside the visible arena', `
 state=fresh();state.mode='playing';state.distance=500;update(0);reachFinalDefenders();gateY()+125<0&&state.gate.at-state.distance===850
`);
check('final defenders stay in front of the forcefield and can be shot', `
 state=fresh();state.mode='playing';state.hadEnemies=true;state.gate=createBlockade(1,500);PY=820;state.distance=425;spawn('cube',400);update(0);const enemy=state.enemies[0],before=enemy.hull+enemy.shield+enemy.secondaryShield,gateHp=state.gate.hp;updateDisruptor(true);update(0.1);
 enemy.y>gateY()+enemy.r&&enemy.hull+enemy.shield+enemy.secondaryShield<before&&state.gate.hp===gateHp&&PY>=gateY()+300
`);
check('off-screen barrier preserves its opening warning until approached', `
 state=fresh('hard');state.gate=createBlockade(1,850);const fire=state.gate.fire;updateBlockade(10);const waiting=!state.gate.active&&state.gate.fire===fire&&state.shots.length===0;state.distance=350;updateBlockade(fire-0.01);waiting&&state.gate.active&&state.shots.length===0
`);
check('manual save survives a fresh run and restores the sector entry loadout', `
 const storage=new Map();
 window.localStorage={getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)};
 state=fresh('hard');state.mode='playing';state.next=4;state.distance=encounters[4].at;
 state.kills=22;state.upgrades=['unlockSpread'];state.unlocks=['spread'];state.player.phaserDamage=5.5;
 update(0);state.kills=25;state.player.hull=40;
 pause();ui.save.onclick();
 const saved=!ui.save.hidden&&ui.saveStatus.textContent.includes('Sector 5 checkpoint saved');
 state=fresh();
 const original=enableAudio;enableAudio=()=>{};ui.load.onclick();enableAudio=original;
 saved&&state.mode==='playing'&&state.next===4&&state.distance===encounters[4].at&&
 state.difficulty==='hard'&&state.kills===22&&state.player.hull===100&&state.player.phaserDamage===5.5&&
 state.unlocks[0]==='spread'&&state.enemies.length===0
`);
check('saving between sectors includes the newly installed refit', `
 state=fresh('medium');state.mode='playing';state.next=4;state.kills=30;
 offerUpgrades();chooseUpgrade(0);pause();ui.save.onclick();
 const saved=readSavedPatrol();
 saved.index===4&&saved.kills===30&&saved.upgrades[0]===state.upgrades[0]&&saved.player.phaserDamage===5.5
`);
check('save and resume retain the salvage module and dismissed story cards', `
 const storage=new Map();
 window.localStorage={getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)};
 state=fresh('medium');state.mode='playing';state.next=2;state.story={seen:new Set(['entry-1','entry-2'])};
 offerUpgrades();const offered=state.offers[2]==='salvageBlast';chooseUpgrade(2);pause();savePatrol();
 const save=readSavedPatrol();state=fresh();
 const original=enableAudio;enableAudio=()=>{};restoreCheckpoint(save,0);enableAudio=original;
 offered&&state.player.photonSplashBonus===8&&state.upgrades.includes('salvageBlast')&&state.story.seen.has('entry-2')&&!showStory('entry-2')
`);
check('the Bajork checkpoint restores Wayfarer’s arrival with fleet damage preserved', `
 const wave=encounters[3].waves.at(-1),storage=new Map();
 window.localStorage={getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)};
 state=fresh('hard');state.mode='playing';state.story={seen:new Set()};state.next=4;
 state.journey={index:3,nextWave:encounters[3].waves.length-1};state.distance=wave.at;
 updateJourney();update(BAJORK_ENTRANCE_TIME);dismissStory();
 const flagship=state.enemies[0],destroyed=state.enemies[1];
 damage(flagship,120);destroyed.hull=0;
 const savedShield=flagship.shield;
 state.player.hull=20;state.time=4;updateWayfarer();
 update(WAYFARER_WARP_TIME);dismissStory();
 const oldCheckpoint=state.checkpoint;
 const player=Object.fromEntries(SAVED_STATS.map(stat=>[stat,oldCheckpoint.player[stat]]));
 storage.set(SAVE_KEY,JSON.stringify({...oldCheckpoint,version:1,player}));
 const saved=readSavedPatrol();
 const stored=saved?.distance===wave.at&&saved.bajork.fleet.length===wave.ships.length-1;
 state.playtest='bajork';showDefeat();
 const original=enableAudio;enableAudio=()=>{};
 const continued=continueSector()&&state.playtest==='bajork'&&wayfarerBarrier()?.until===state.time+10;
 state=fresh();restoreCheckpoint(saved,0);enableAudio=original;
 const loaded=state.enemies.find(e=>e.type==='bajork');
 stored&&continued&&state.mode==='playing'&&state.next===4&&state.distance===wave.at&&
 state.wayfarer.delivered&&!state.bajorkIntro&&wayfarerBarrier()?.until===10&&state.player.shield===100&&
 loaded.shield===savedShield&&!state.enemies.some(e=>e.bajorkSlot===destroyed.bajorkSlot)
`);
check('Campaign saves switch from sector entrance to the exact halfway checkpoint', `
 const storage=new Map(),prior=window.localStorage;
 try{
  window.localStorage={getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)};
  const index=1,route=encounters[index],halfway=halfwayDistance(route);
  state=fresh('medium');state.mode='playing';state.story={seen:new Set()};state.next=index;state.kills=4;
  captureCheckpoint();
  state.journey={index,nextWave:route.waves.filter(wave=>wave.at<halfway).length,inCombat:false,wreck:createWreckfield()};
  state.next=index+1;state.distance=halfway-1;state.kills=12;updateJourney();pause();savePatrol();
  const before=readSavedPatrol();
  pause();state.distance=halfway;state.journey.wreck.hp=0;updateJourney();
  state.distance=halfway+1000;state.kills=30;pause();savePatrol();
  const after=readSavedPatrol();
  state=fresh();loadPatrol();
  const restored=state.mode==='playing'&&state.next===2&&state.distance===halfway&&state.kills===12&&
   !state.journey.inCombat&&state.journey.wreck.hp===0&&nextPatrol().at>=halfway;
  before.distance===route.at&&before.kills===4&&!before.midpoint&&after.distance===halfway&&after.kills===12&&restored
 }finally{window.localStorage=prior;}
`);
check('Sector 1 halfway resume keeps the ship rebuild and its relative timer', `
 state=fresh('medium');state.mode='playing';state.next=1;state.time=35;
 state.journey={index:0,nextWave:3,inCombat:false};state.distance=halfwayDistance(encounters[0]);
 state.rebuild={stage:3,t0:4,fight3:34,patched:true,twin:false};
 captureSectorMidpoint();const save=state.midSectorCheckpoint;
 restoreCheckpoint(save,0);
 state.rebuild.stage===3&&state.rebuild.t0===-31&&state.rebuild.fight3===-1&&state.player.shield===25&&state.next===1
`);
check('Davis signs off after the fleet is cleared and before the Sector 4 refit', `
 state=fresh();state.mode='playing';state.story={seen:new Set()};state.next=4;state.hadEnemies=true;
 const route=encounters[3];state.distance=route.waves.at(-1).at;
 state.gate=createBlockade(4,route.end);state.gate.fleetLaneUntil=10;
 state.wayfarer={launchedAt:0,delivered:true,y:WAYFARER_FORMATION_Y,barrier:{until:10}};
 state.journey={index:3,nextWave:route.waves.length,inCombat:true};state.time=20;
 update(0);const farewell=state.mode==='story'&&state.story.current==='davis-exit'&&
  ui.message.textContent.includes('back to our survey')&&state.pendingRefit;
 dismissStory();update(WAYFARER_DEPARTURE_TIME/2);
 const departing=state.mode==='departure'&&state.wayfarer.y<WAYFARER_FORMATION_Y;
 update(WAYFARER_DEPARTURE_TIME/2);update(0);
 farewell&&departing&&state.wayfarer===null&&state.mode==='upgrade'&&state.story.seen.has('davis-exit')
`);
check('starting any boss cancels ambushes while regular blockade ambushes stay scheduled', `
 let valid=true;
 for(const sector of [1,4,8,12,16,24]){
  const route=encounters[sector-1],wave=route.waves.at(-1);
  state=fresh('q');state.mode='playing';state.next=sector;state.distance=wave.at;
  state.journey={index:sector-1,nextWave:route.waves.length-1};
  const ambush=state.horde=planAmbush();ambush.at=state.time;
  updateJourney();
  valid=valid&&(sector===1?state.horde===ambush:state.horde===null);
 }
 valid
`);
check('older checkpoints without story or salvage fields still load', `
 const player=Object.fromEntries(SAVED_STATS.map(stat=>[stat,fresh().player[stat]]));
 const legacy={version:1,index:8,kills:99,upgrades:['unlockSpread','unlockQuantum'],unlocks:['spread','quantum'],difficulty:'hard',supply:19000,player};
 window.localStorage={getItem:()=>JSON.stringify(legacy)};
 const saved=readSavedPatrol();
 saved?.player.photonSplashBonus===0&&saved.storySeen.length===0&&saved.unlocks.join(',')==='spread,quantum'&&saved.distance===encounters[8].at
`);
check('unavailable storage and malformed saves leave the game usable', `
 window.localStorage={getItem:()=>'{broken',setItem:()=>{throw Error('unavailable');}};
 const invalid=readSavedPatrol()===null;
 state=fresh();ui.load.onclick();
 const briefing=state.mode==='briefing'&&ui.load.hidden;
 state.mode='playing';pause();ui.save.onclick();
 invalid&&briefing&&state.mode==='paused'&&ui.saveStatus.textContent.includes('could not save')
`);
check('all flight arrows and Space consume repeated keydowns while flying', `
 state=fresh();state.mode='playing';
 ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].every(code=>{
  let prevented=false;
  handleKeyDown({code,repeat:true,preventDefault(){prevented=true;}});
  return prevented&&keys.has(code);
 })
`);
check('flight keys leave native controls and briefing navigation available', `
 const slider=new HTMLElement();
 slider.closest=()=>slider;
 let prevented=0;
 state=fresh();
 const event={code:'ArrowDown',repeat:true,preventDefault(){prevented++;}};
 handleKeyDown(event);
 state.mode='playing';
 handleKeyDown({...event,target:slider});
 prevented===0&&!keys.has('ArrowDown')
`);
check('P pauses and resumes, while Escape is reserved for fullscreen exit', `
 state=fresh();state.mode='playing';document.fullscreenElement=ui.gameShell;
 const event={code:'KeyP',preventDefault(){}};
 handleKeyDown(event);
 const paused=state.mode==='paused';
 handleKeyDown({...event,repeat:true});
 handleKeyDown({...event,code:'Escape'});
 const stillPaused=state.mode==='paused';
 handleKeyDown(event);
 delete document.fullscreenElement;
 paused&&stillPaused&&state.mode==='playing'
`);
check('target-lock fires once per tap and its HUD bar recharges with game time', `
 state=fresh();state.unlocks=['target','barrage'];state.mode='playing';spawn('cube',400);const target=state.enemies[0];target.y=250;
 const press={code:'KeyR',preventDefault(){}};
 handleKeyDown(press);hud();
 const singleShot=state.traces.length===1&&ui.targetCharge.value===0&&ui.targetChargeText.textContent==='8.0s';
 pause();update(3);
 const paused=ui.targetCharge.value===0;
 pause();
 update(4);
 const half=ui.targetCharge.value===4&&ui.targetChargeText.textContent==='4.0s';
 update(4);handleKeyDown({...press,repeat:true});update(0);
 const ready=ui.targetCharge.value===8&&ui.targetChargeText.textContent==='READY'&&state.traces.length===0;
 handleKeyDown(press);
 singleShot&&paused&&half&&ready&&state.traces.length===1&&state.player.targetCooldown===8
`);
check('Phaser Array locks in distance order and follows moving targets', `
 state=fresh();state.mode='playing';state.unlocks=['target'];
 for(const distance of [400,100,300,200]){
  spawn('scout',state.player.x);
  state.enemies.at(-1).y=PY-distance;
 }
 const [far,first,third,second]=state.enemies;
 const health=enemy=>enemy.hull+enemy.shield;
 const initial=state.enemies.map(health);
 handleKeyDown({code:'KeyR',preventDefault(){}});
 second.x+=85;
 state.time+=ARRAY_SHOT_GAP;
 updateTargetPhaser();
 state.time+=ARRAY_SHOT_GAP;
 updateTargetPhaser();
 state.traces.length===3&&state.traces[0].lockTarget===first&&
 state.traces[1].endX===second.x&&state.traces[2].lockTarget===third&&
 health(far)===initial[0]&&[first,third,second].every((enemy,i)=>health(enemy)<initial[i+1])
`);
check('target-lock skips arriving and offscreen enemies', `
 state=fresh();state.unlocks=['target'];state.mode='playing';spawn('scout',400);spawn('scout',400);
 state.enemies[0].y=H+1;state.enemies[1].y=300;state.enemies[1].arrival=2;
 !specialWeapon('target')&&!state.player.targetCooldown
`);
check('target-lock can strike a visible exposed blockade after defenders are gone', `
 state=fresh();state.unlocks=['target','barrage'];state.mode='playing';state.gate=createBlockade(1,500);state.distance=350;state.hadEnemies=true;
 spawn('scout',400);state.enemies[0].y=-80;
 const initial=state.gate.hp;
 const blocked=!specialWeapon('target')&&state.gate.hp===initial;
 state.enemies=[];
 const fired=specialWeapon('target');
 blocked&&fired&&state.gate.hp===initial-58&&state.traces[0].endY===gateY()
`);
check('blockade damage phases the locked field then starts collapse on exposure', `
 state=fresh('hard');state.mode='playing';state.hadEnemies=true;state.gate=createBlockade(1,500);
 spawn('scout',400);state.enemies[0].arrival=3;
 const gate=state.gate;hitGate(60,400,gateY());update(0);
 const locked=gate.fieldHit.x===400&&gate.hp===gate.maxHp&&gate.fieldDroppedAt===undefined;
 state.enemies[0].hull=0;update(0);const collapsed=gate.fieldDroppedAt===state.time;
 update(0.2);locked&&collapsed&&gate.fieldDroppedAt<state.time
`);
check('blockade armor softens light hits and caps protection against heavy hits', `
 state=fresh();state.gate=createBlockade(1,500);const gate=state.gate;
 hitGate(10,500,gateY());const light=Math.abs(gate.maxHp-gate.hp-9.2)<0.001;
 const before=gate.hp;hitGate(65,500,gateY());hud();
 light&&before-gate.hp===63&&ui.threat.textContent.includes('Armor reduces light hits')
`);
check('blockade turrets enter overdrive at 40 percent hull', `
 state=fresh('hard');state.gate=createBlockade(1,500);const gate=state.gate,rules=blockadeRules();
 hitGate(gate.maxHp*0.59,400,gateY());const normal=!gate.overdrive;
 hitGate(gate.maxHp*0.02,400,gateY());gate.fire=0;updateBlockade(0);
 hud();normal&&gate.overdrive&&gate.fire===rules.interval*0.8&&
 state.shots.length===rules.fan.length*2&&ui.threat.textContent.includes('Turrets in overdrive')
`);
check('Veil patrols grow in size and vary their arrivals on Easy and Medium', `
 let varied=true;
 for(const mode of ['easy','medium']){
  state=fresh(mode);
  for(const encounter of encounters.slice(0,4)){
   const routePatrols=encounter.waves.slice(0,-1);
   varied=varied&&routePatrols.filter(wave=>!wave.gentle).every(wave=>[5,6,10,11].includes(wave.ships.length))&&
    routePatrols.some(wave=>wave.opening<wave.ships.length)&&
    routePatrols.some(wave=>wave.ships.some(([type])=>type==='skirmisher'));
  }
 }
 varied
`);
check('Skirmisher phaser fan telegraphs and keeps its aim when the player moves', `
 state=fresh('medium');spawn('skirmisher',200);const ship=state.enemies[0];ship.y=210;
 state.player.x=460;enemyVolley(ship);const fan=ship.volleyCharge;
 state.player.x=800;updateChargedVolley(ship,0.5);const waiting=state.shots.length===0;
 updateChargedVolley(ship,0.25);
 const center=state.shots[2],side=state.shots[0];
 waiting&&!ship.volleyCharge&&state.shots.length===5&&state.shots.every(s=>s.kind==='phaser'&&s.side==='enemy')&&
 Math.hypot(center.vx,center.vy)>Math.hypot(side.vx,side.vy)&&
 Math.abs(Math.atan2(center.vy,center.vx)-Math.atan2(PY-ship.y-24,460-ship.x))<0.001
`);
check('Skirmisher waits for room to fire a full fan, and destruction cancels it', `
 state=fresh('easy');state.mode='playing';spawn('skirmisher',200);const ship=state.enemies[0];
 const cap=difficultyRules().projectileCap;
 state.shots=Array.from({length:cap-4},()=>({side:'enemy',life:2,x:100,y:100,vx:0,vy:0,r:3}));
 enemyVolley(ship);updateChargedVolley(ship,1);const deferred=ship.volleyCharge?.remaining===0&&state.shots.length===cap-4;
 ship.hull=0;state.shots=[];update(0);deferred&&state.shots.length===0&&state.enemies.length===0
`);
check('Hard coordinates two shooters and Q can follow with a third while Easy and Medium fire independently', `
 let valid=true;
 for(const [mode,count]of [['easy',0],['medium',0],['hard',2],['q',3]]){
  state=fresh(mode);state.journey={index:0,nextWave:1,inCombat:true};state.time=5;state.nextCrossfireAt=4;state.attackBudget=2;
  for(const x of [190,500,810]){spawn('scout',x);const e=state.enemies.at(-1);e.arrival=0;e.y=200;e.fire=0;}
  updateCrossfire();
  const orders=state.crossfire.map(e=>({...e.crossfire}));
  valid=valid&&orders.length===count&&state.shots.length===0;
  if(!count)continue;
  state.player.x=930;
  for(const [i,order]of orders.entries()){
   state.time=order.at;state.attackBudget=1;updateCrossfire();const shot=state.shots.at(-1);
   valid=valid&&state.shots.length===i+1&&shot.source==='crossfire'&&
    Math.abs(Math.atan2(shot.vy,shot.vx)-Math.atan2(order.y-shot.y,order.x-shot.x))<0.001;
  }
  valid=valid&&state.crossfire.length===0;
 }
 valid
`);
check('crossfire waits at the projectile cap and a destroyed gunner cancels its shot', `
 state=fresh('hard');state.mode='playing';state.journey={index:0,nextWave:1,inCombat:true};state.nextCrossfireAt=0;state.attackBudget=2;
 for(const x of [190,810]){spawn('raider',x);const e=state.enemies.at(-1);e.y=200;e.fire=0;}
 updateCrossfire();const [first,second]=state.crossfire;
 const cap=difficultyRules().projectileCap;
 state.shots=Array.from({length:cap-1},()=>({side:'enemy',life:2}));
 state.time=first.crossfire.at;updateCrossfire();const blocked=state.shots.length===cap-1&&state.crossfire.includes(first);
 first.hull=0;state.shots.pop();state.time=second.crossfire.at;updateCrossfire();
 blocked&&state.crossfire.length===0&&state.shots.length===cap&&state.shots.slice(-2).every(shot=>shot.source==='crossfire'&&shot.x===second.x)
`);
check('three rapid E taps queue a full volley and the magazine reloads one round at a time', `
 state=fresh();state.unlocks=['torpedo','target','overload','barrage'];state.mode='playing';
 const event={code:'KeyE',preventDefault(){}};
 for(let i=0;i<4;i++){handleKeyDown(event);keys.clear();}
 const queued=state.player.torpedoQueued===2&&state.shots.length===1;
 update(TORPEDO_FIRE_DELAY);const second=state.player.torpedoQueued===1&&state.shots.length===2&&state.player.torpedoAmmo===1;
 update(TORPEDO_FIRE_DELAY);
 const spent=!state.player.torpedoQueued&&state.shots.length===3&&state.player.torpedoAmmo===0&&ui.torpedoText.textContent==='0/3 · 2.6s';
 handleKeyDown(event);keys.clear();
 const empty=!state.player.torpedoQueued&&state.shots.length===3;
 update(state.player.torpedoRecharge);const firstReload=state.player.torpedoAmmo===1&&ui.torpedoText.textContent==='1/3 · 3.0s';
 update(3);const secondReload=state.player.torpedoAmmo===2&&ui.torpedoText.textContent==='2/3 · 3.0s';
 update(3);queued&&second&&spent&&empty&&firstReload&&secondReload&&state.player.torpedoAmmo===3&&ui.torpedo.value===3&&ui.torpedoText.textContent==='3/3'
`);
check('Auto follows browser frame timing up to 120 FPS and standard caps at 60', `
 const originalDraw=draw,originalUpdate=update,originalMode=frameRateMode;
 function countFrames(mode,rate){
  frameRateMode=mode;previousFrame=null;lastDisplayTick=null;
  state=fresh();state.mode='playing';
  let frames=0,elapsed=0;
  draw=()=>{frames++;};
  update=dt=>{elapsed+=dt;};
  for(let index=0;index<=rate;index++)frame(index*1000/rate);
  return {frames,elapsed,label:ui.frameRateText.textContent};
 }
 try{
  const capped=countFrames('standard',120);
  const normal=countFrames('auto',60);
  const fast=countFrames('auto',120);
  const faster=countFrames('auto',144);
  capped.frames===61&&normal.frames===61&&fast.frames===121&&faster.frames<=121&&faster.frames>=119&&
   fast.label==='Browser timing ~120 Hz'&&Math.abs(fast.elapsed-1)<1e-9;
 }finally{draw=originalDraw;update=originalUpdate;frameRateMode=originalMode;}
`);
check('a Space tap commits five disruptor bolts without queuing another burst', `
 state=fresh();state.mode='playing';const tap={code:'Space',preventDefault(){}};
 handleKeyDown(tap);keys.clear();
 const first=state.shots.length===1;
 update(DISRUPTOR_SHOT_SPACING/2);
 const separated=state.shots.length===1;
 update(4*DISRUPTOR_SHOT_SPACING);
 const finished=state.shots.length===5&&state.shots.every(shot=>shot.kind==='disruptor'&&shot.vx===0&&shot.damage===9);
 update(DISRUPTOR_CYCLE);
 first&&separated&&finished&&!state.disruptorBurst&&state.player.disruptorReadyAt===DISRUPTOR_CYCLE
`);
check('held Space repeats at the fixed cadence and leaves the R phaser ready', `
 state=fresh();state.unlocks=['target','barrage'];state.mode='playing';keys.add('Space');
 const originalTone=tone;let launches=0;
 tone=kind=>{if(kind==='playerDisruptor')launches++;};
 try{
  update(0);update((DISRUPTOR_BURST_SIZE-1)*DISRUPTOR_SHOT_SPACING);
  const five=launches===5&&ui.targetChargeText.textContent==='READY';
  update(DISRUPTOR_RECOVERY-0.001);const waiting=launches===5;
  update(0.001);
  const repeated=launches===6&&state.player.disruptorReadyAt===2*DISRUPTOR_CYCLE;
  spawn('scout',400);state.enemies[0].y=200;
  handleKeyDown({code:'KeyR',preventDefault(){}});
  five&&waiting&&repeated&&state.traces.length===1&&state.player.targetCooldown===TARGET_RECHARGE&&state.disruptorBurst.remaining===4
 }finally{tone=originalTone;}
`);
check('disruptor HUD tracks firing, the short cooldown, and readiness', `
 state=fresh();state.mode='playing';hud();
 const ready=ui.disruptorChargeText.textContent==='READY'&&ui.disruptorCharge.value===DISRUPTOR_RECOVERY;
 updateDisruptor(true);hud();
 const firing=ui.disruptorChargeText.textContent==='FIRING'&&ui.disruptorCharge.value===0;
 update((DISRUPTOR_BURST_SIZE-1)*DISRUPTOR_SHOT_SPACING);
 const cooling=ui.disruptorChargeText.textContent==='0.42s'&&ui.disruptorCharge.value<1e-8;
 update(DISRUPTOR_RECOVERY/2);
 const half=Math.abs(ui.disruptorCharge.value-DISRUPTOR_RECOVERY/2)<1e-8;
 update(DISRUPTOR_RECOVERY/2);
 ready&&firing&&cooling&&half&&ui.disruptorChargeText.textContent==='READY'
`);
check('turrets first appear in sector 9 and later pairs occupy opposite sides within patrol limits', `
 const routeTurrets=encounters.map(({waves})=>waves.map(wave=>wave.ships.filter(([type])=>type==='turret')));
 routeTurrets.slice(0,8).every(waves=>waves.every(turrets=>turrets.length===0))&&
 routeTurrets[8][2].length===1&&encounters.every(({waves})=>waves.at(-1).ships.every(([type])=>type!=='turret'))&&
 routeTurrets.slice(16).some(waves=>waves.some(turrets=>turrets.length===2&&Math.abs(turrets[0][1]-turrets[1][1])>W/2))&&
 encounters.every(({waves})=>waves.every(wave=>wave.ships.length<=ENEMY_POPULATION_CAP))
`);
check('turrets settle in place, telegraph a heavy shot, and lock onto the original aim', `
 state=fresh('medium');state.mode='playing';spawn('turret',180,9);const e=state.enemies[0];
 update(1.9);const settled=e.x===180&&e.y===170;
 state.player.x=430;update(0.4);
 const charging=e.volleyCharge&&state.shots.length===0;
 state.player.x=850;keys.add('KeyW');update(1.2);keys.clear();
 const shell=state.shots[0];
 settled&&charging&&e.x===180&&e.y===170&&state.shots.length===3&&shell.source==='turret'&&
 Math.abs(Math.atan2(shell.vy,shell.vx)-Math.atan2(BASE_PY-201,430-180))<0.001
`);
check('paired turret windups are staggered and a destroyed turret cannot finish charging', `
 state=fresh('hard');state.mode='playing';spawn('turret',180,18);spawn('turret',820,18);
 update(2.3);const left=state.enemies[0],right=state.enemies[1],staggered=left.volleyCharge&&!right.volleyCharge;
 left.hull=0;update(1.3);
 staggered&&state.shots.every(shot=>shot.source!=='turret')&&state.enemies.length===1&&!!right.volleyCharge
`);
check('blockade turret and siege hits use the 25 percent damage reduction', `
 state=fresh('hard');state.gate=createBlockade(6,500);state.gate.fire=0;
 state.gate.heavyCharge={duration:1,remaining:0,aimX:400,aimY:PY};
 const rules=blockadeRules(),mode=difficultyRules();
 updateBlockade(0);
 const bolts=state.shots.filter(shot=>shot.source==='blockade'&&shot.kind==='disruptor');
 const plasma=state.shots.filter(shot=>shot.kind==='siegePlasma');
 bolts.length===rules.fan.length*2&&plasma.length===rules.heavyFan.length&&
 bolts.every(shot=>shot.damage===rules.damage*mode.damage*0.75)&&
 plasma.every(shot=>shot.damage===rules.heavyDamage*mode.damage*0.75)
`);
check('the first Q blockade alternates full single-port volleys and keeps the overdrive gap', `
 state=fresh('q');state.gate=createBlockade(1,500);const gate=state.gate,rules=blockadeRules();
 gate.secondaryFire=999;
 const left=gate.nextPort===210&&gate.fire===1;
 updateBlockade(1);
 const first=state.shots.length===7&&state.shots.every(shot=>shot.x===210*W/800)&&gate.nextPort===590&&gate.lastVolleyPort===210;
 state.shots=[];hitGate(gate.maxHp*0.7,W/2,gateY());
 updateBlockade(rules.interval-0.01);const gap=state.shots.length===0;
 updateBlockade(0.02);
 left&&first&&gap&&state.shots.length===7&&state.shots.every(shot=>shot.x===590*W/800)&&gate.nextPort===210&&gate.lastVolleyPort===590&&gate.overdrive&&gate.fire===1
`);
check('a capped first Q volley waits without switching the warning port', `
 state=fresh('q');state.gate=createBlockade(1,500);state.gate.fire=0;
 const cap=difficultyRules().projectileCap;
 state.shots=Array.from({length:cap-6},()=>({side:'enemy',life:5}));updateBlockade(0);
 const deferred=state.gate.nextPort===210&&state.gate.volleys===0;
 state.shots.pop();updateBlockade(0.21);
 deferred&&state.shots.length===cap&&state.gate.volleys===1&&state.gate.nextPort===590
`);
check('distress calls stop when the patrol dies and an ambush still arrives on schedule', `
 state=fresh('medium');state.mode='playing';state.next=1;state.distance=encounters[1].at;update(0);
 const ambush=state.horde,deadline=ambush.at,call=state.sectorStarted+difficultyRules().reinforceAfter;
 state.time=call-5;update(0);
 const distress=ui.threat.textContent.includes('Enemies are calling for reinforcements')&&
  ui.threat.textContent.includes('Destroy them before the distress call goes out (5s).');
 state.enemies.forEach(e=>e.hull=0);update(0);
 state.time=deadline-2;update(0);
 const clear=state.enemies.length===0&&ambush.at===deadline&&ambushWarning()===ambush&&
  reinforcementCountdown()===null&&!ui.threat.textContent.includes('distress call')&&ui.threat.textContent.includes('Ambush in 2s');
 state.time=deadline;update(0);
 const present=state.enemies.some(e=>e.ambusher&&e.type==='gunship');
 state.time+=60;update(0);
 distress&&clear&&present&&state.journey.nextWave===1&&state.reinforcements===0&&reinforcementCountdown()===null
`);
check('an ambush deploys two intact fighter squadrons, all original escorts, and one heavy leader', `
 state=fresh('q');state.mode='playing';state.next=12;
 const ambush=state.horde=planAmbush();ambush.wavesLeft=1;
 const seen=[];
 for(let i=0;i<ENEMY_POPULATION_CAP;i++)spawn('scout',400);
 state.time=ambush.at;updateHorde();const held=Boolean(ambushWarning())&&ambush.nextGroup===0;
 state.enemies.pop();state.time=ambush.at;updateHorde();
 const began=!ambushWarning()&&ambush.nextGroup===1&&state.enemies.at(-1).type==='cruiser';
 seen.push(state.enemies.at(-1));state.enemies=[];
 state.time=ambush.at;updateHorde();
 const firstCount=state.enemies.length,first=state.enemies.filter(e=>e.type==='fighter');
 seen.push(...state.enemies);state.enemies=[];
 state.time=ambush.at;updateHorde();
 const second=state.enemies.filter(e=>e.type==='fighter');seen.push(...state.enemies);
 held&&began&&firstCount<=ENEMY_POPULATION_CAP&&state.enemies.length<=ENEMY_POPULATION_CAP&&
 first.length===8&&second.length===8&&new Set(first.map(e=>e.arrival)).size===1&&new Set(second.map(e=>e.arrival)).size===1&&
 seen.length===36&&seen.every(e=>e.ambusher)&&seen.filter(e=>e.type==='cruiser').length===1&&
 seen.filter(e=>e.type==='raider'||e.type==='swarm').length===19&&ambush.done
`);
check('ambush siren follows the five-second alert and stops on pause and arrival', `
 state=fresh();state.mode='playing';state.next=1;state.horde=planAmbush();state.horde.at=9;
 const calls=[],previous=soundstage,wasSoundOn=soundOn; soundOn=true;soundstage={setAmbushSiren(value){calls.push(value);}};
 state.time=3.99;syncAmbushSiren();
 state.time=4;syncAmbushSiren();
 state.mode='paused';syncAmbushSiren();
 state.mode='playing';syncAmbushSiren();
 state.time=9;updateHorde();syncAmbushSiren();
 soundstage=previous;soundOn=wasSoundOn;
 calls.join(',')==='false,true,false,true,false'&&state.enemies.filter(e=>e.type==='gunship').length===1
`);
check('starting another patrol keeps the existing ambush schedule', `
 state=fresh('medium');state.mode='playing';state.next=1;state.distance=encounters[1].at;update(0);
 const ambush=state.horde,deadline=ambush.at;
 state.enemies.forEach(e=>e.hull=0);update(0);
 state.distance=nextPatrol().at;state.time=state.quietUntil;update(0);
 state.journey.nextWave===2&&state.horde===ambush&&state.horde.at===deadline&&reinforcementCountdown()!==null
`);
check('an exposed blockade stays open during an ambush and breaching cancels later waves', `
 state=fresh('medium');state.mode='playing';state.distance=encounters[0].at;update(0);
 reachFinalDefenders();state.enemies.forEach(e=>e.hull=0);update(0);
 const gate=state.gate;state.horde={at:state.time,groups:ambushGroups(3,1).filter(group=>group.length===1).slice(0,4),nextGroup:0,wavesLeft:2,done:false};update(0);
 const clearField=!gateLocked()&&state.enemies.length===4&&gate.fieldDroppedAt!==undefined;
 const deadline=state.horde.at;hitGate(99999,W/2,gateY());
 state.time=deadline;update(0);
 clearField&&state.gate===null&&state.horde===null&&state.enemies.length===4
`);

check('forward phaser is independent of the array and shares primary cooldown', `
 state=fresh();state.mode='playing';state.rebuild={stage:3};
 const tap=code=>handleKeyDown({code,preventDefault(){}});
 tap('KeyT');
 const locked=!forwardPhaserSelected();
 state.rebuild.stage=4;
 tap('KeyT');
 for(const x of [400,500,400])spawn('scout',x);
 const [near,aside,far]=state.enemies;
 near.y=PY-220;aside.y=PY-100;far.y=PY-400;
 const hp=e=>e.hull+e.shield;
 const before=state.enemies.map(hp);
 tap('Space');
 state.time=FORWARD_CHARGE;updatePrimary(false);
 const single=state.traces.length===1&&hp(near)<before[0]&&hp(aside)===before[1]&&hp(far)===before[2];
 tap('KeyT');tap('Space');
 const cooling=!state.shots.length;
 state.time=FORWARD_CYCLE;
 updatePrimary(true);
 locked&&single&&cooling&&state.shots.length===1&&!weaponUnlocked('target')&&!state.player.targetCooldown
`);

check('forward phaser ramps equally at 30, 60 and 120 FPS and counts as one adaptation hit', `
 [30,60,120].every(fps=>{
  state=fresh();state.mode='playing';state.player.forwardPhaser=true;
  spawn('cube',400);
  const ship=state.enemies[0];ship.y=250;ship.sector=12;ship.shield=200;
  updatePrimary(true);
  for(let frame=1;frame<=fps*0.7;frame++){
   state.time=frame/fps;updatePrimary(false);
   if(state.time<FORWARD_CHARGE&&(ship.shield!==200||state.traces?.length))return false;
   if(state.time===FORWARD_CHARGE&&(ship.shield!==192||state.traces[0].y!==PY-FORWARD_BOW))return false;
  }
  return ship.shield===120&&ship.adaptation.hits===1&&!state.forwardBeam;
 })
`);
check('forward beam follows drift, loses a sharp turn and restarts at base damage', `
 state=fresh();state.mode='playing';state.player.forwardPhaser=true;
 spawn('scout',400);const ship=state.enemies[0];ship.y=PY-435;ship.shield=100;
 updatePrimary(true);
 state.time=FORWARD_CHARGE;updatePrimary(false);
 ship.x+=12;state.time=FORWARD_CHARGE+0.1;updatePrimary(false);
 const follows=state.forwardBeam.angle>0&&ship.shield===82;
 ship.x+=250;state.time=FORWARD_CHARGE+0.2;updatePrimary(false);
 const miss=ship.shield===82&&state.forwardBeam.angle<=FORWARD_TURN_RATE*0.2;
 ship.x=400;state.time=FORWARD_CHARGE+0.3;updatePrimary(false);
 follows&&miss&&ship.shield===74
`);

check('Engineering selects the forward phaser once and respects a subsequent switch', `
 state=fresh();state.mode='playing';state.time=REBUILD_BURST_AT;
 state.rebuild={stage:3,t0:0,fight4:0};updateRebuild();hud();
 const selected=forwardPhaserSelected()&&ui.primaryLabel.textContent==='Forward phaser';
 if(state.mode==='story')dismissStory();
 switchPrimary();state.time=REBUILD_SHIELDS_AT;updateRebuild();
 selected&&!forwardPhaserSelected()&&state.rebuild.stage===5
`);
check('patrol runs commit to a target, space volleys and break off after shooting', `
 state=fresh();state.mode='playing';state.player.x=400;
 for(const x of [210,790]){spawn('raider',x);const e=state.enemies.at(-1);e.y=200;e.fire=0.5;}
 update(0);const [a,b]=state.enemies;state.player.x=600;
 const locked=a.attackAim?.x===400;
 for(let i=0;i<14;i++)update(0.05);
 const first=state.shots[1],onlyOne=state.shots.length===3&&a.breakUntil>state.time;
 const fixed=first&&Math.abs(first.x+first.vx*(PY-first.y+20)/first.vy-400)<1;
 for(let i=0;i<10;i++)update(0.05);
 locked&&onlyOne&&fixed&&b.passes===1&&a.y<200
`);
check('depleting the last shield interrupts a winding-up bomber once', `
 state=fresh();state.mode='playing';spawn('bomber',500);const e=state.enemies[0];
 e.y=180;e.fire=0.5;update(0);const armed=!!e.attackAim;
 damage(e,e.shield);const until=e.breakUntil;state.time+=0.1;damage(e,1);
 armed&&!e.attackAim&&e.fire>=1.35&&until>state.time&&e.breakUntil===until
`);
check('scout wings continuously sweep and change shape while keeping their lanes', `
 state=fresh();for(const x of [700,300,500])spawn('scout',x);
 const row=()=>state.enemies.map(e=>scoutPosition(e.wing)).sort((a,b)=>a.x-b.x);
 assignScoutWing(state.enemies,1,1);const tight=row();state.time=4;const spread=row();
 const wider=spread[2].x-spread[0].x>tight[2].x-tight[0].x;
 assignScoutWing(state.enemies,2,3);const wedge=row();
 state.time+=4;const diagonal=row();state.time+=4;const pincer=row();
 state.time-=0.001;const before=row();
 wider&&wedge[1].y>wedge[0].y&&wedge[1].y>wedge[2].y&&
 diagonal[0].y<diagonal[1].y&&diagonal[1].y<diagonal[2].y&&
 pincer[0].y>pincer[1].y&&pincer[2].y>pincer[1].y&&
 pincer.every((p,i)=>Math.hypot(p.x-before[i].x,p.y-before[i].y)<1)
`);

check('a scout keeps moving while its aim is committed', `
 state=fresh();state.mode='playing';spawn('scout',300);const e=state.enemies[0];
 e.y=200;e.fire=0;update(0);const aim=e.attackAim,x=e.x;
 update(0.2);
 !!aim&&e.attackAim===aim&&Math.abs(e.x-x)>5&&!state.shots.length
`);

check('a Lancer finishes its fan before reloading and regular salvos wait', `
 state=fresh();state.mode='playing';spawn('lancer',350);const e=state.enemies[0];
 e.y=175;enemyVolley(e);e.fire=0.8;
 for(const b of state.beams)b.age=b.charge;
 update(0.01);
 e.fire===e.interval&&state.salvoReadyAt>state.time+0.59
`);

check('opening retrofit runs in live combat and gives one restoration cue', `
 state=fresh();state.mode='playing';state.story={seen:new Set()};startRebuild();
 state.journey={index:0,nextWave:1,inCombat:true};state.next=1;spawn('scout',500);
 const original=tone,events=[];tone=k=>events.push(k);
 let valid=true;
 try{
  for(const [time,label,stage] of [[0,'OFFLINE',0],[6.99,'OFFLINE',0],[7,'Disruptor',1],[14.99,'Disruptor',1],[15,'Disruptor',2],[16,'Disruptor',2]]){
   state.time=time;updateRebuild();hud();
   valid=valid&&state.mode==='playing'&&state.rebuild.stage===stage&&ui.primaryLabel.textContent===label&&retrofitVisible()&&!ui.status.textContent.includes('Recharge');
  }
  state.time=21;valid=valid&&!retrofitVisible()&&state.comms.until<state.time;
 }finally{tone=original}
 valid&&events.filter(k=>k==='primaryOnline').length===1
`);
check('first picket loss breaks the wing and interrupts its crossfire only once', `
 state=fresh('hard');state.mode='playing';state.next=1;state.journey={index:0,nextWave:1,inCombat:true};
 for(const x of [300,500,700])spawn('scout',x);
 assignScoutWing(state.enemies,1,1);
 const [left,lead,right]=state.enemies;const interval=left.interval;
 left.crossfire={at:10};state.crossfire=[left];right.attackAim={at:10,start:0};lead.hull=0;update(0);
 const scatter=state.enemies.length===2&&!state.crossfire.length&&!left.crossfire&&!right.attackAim&&left.wing.flank===-1&&right.wing.flank===1&&left.fire>=2.5;
 right.hull=0;update(0);
 scatter&&left.interval===interval*1.25
`);

check('scout wingmates take turns diving and return to formation', `
 state=fresh();
 for(const x of [300,500,700])spawn('scout',x);
 assignScoutWing(state.enemies,2,2);
 let firstDive=0,secondDive=0,returned=false,overlap=false;
 for(let i=0;i<570;i++){
  state.time=i/60;
  for(const e of state.enemies)moveScout(e,1/60,-Infinity);
  const [first,second]=state.enemies.map(e=>e.y-scoutPosition(e.wing).y);
  if(state.time>=4&&state.time<6)firstDive=Math.max(firstDive,first);
  if(state.time>=6.4&&state.time<8.6)secondDive=Math.max(secondDive,second);
  if(state.time>6.4&&state.time<8.6&&Math.abs(first)<20)returned=true;
  if(first>60&&second>60)overlap=true;
 }
 firstDive>65&&secondDive>65&&returned&&!overlap
`);

check('damaged ships stop for a quick repair before the Bajork encounter', `
 state=fresh();state.mode='playing';state.next=4;state.story={seen:new Set()};
 const waves=encounters[3].waves,final=waves.at(-1);
 state.distance=waves.at(-2).at;state.journey={index:3,nextWave:waves.length-1,inCombat:true};
 state.player.x=W/2;state.player.hull=15;state.player.shield=0;update(0);
 const station=safeStation();
 if(!station?.beforeBajork)false;
 else{
  keys.add('KeyW');
  for(let i=0;i<360;i++)update(1/60,false);
  const held=state.mode==='playing'&&!state.gate&&state.distance<final.at&&withinDockRange(station);
  const docked=requestDock();
  update(DOCK_APPROACH_TIME+4+DOCK_EXIT_TIME+0.01,false);
  const repaired=station.used&&state.player.hull===100&&state.player.shield===100;
  keys.add('KeyW');
  for(let i=0;i<120&&state.mode==='playing';i++)update(1/60,false);
  keys.clear();
  held&&docked&&repaired&&state.mode==='cutscene'&&state.bajorkIntro.flagship.hull>0&&!state.station
 }
`);

check('Federation Arcade scales the escort through dreadnought around the original flagship', `
 const profiles=[['resolute',.60],['meridian',.80],['reckoning',1],['aurelian',1.60],['colossus',2.05]];
 profiles.every(([id,scale])=>arcadeMode.shipScale(id)===scale)
`);
check('The Arcade helm keeps painted and retro hulls inside both edges without moving other modes', `
 let ok=true;
 function checkEdges(edge){
  state.player.x=1;update(.01);ok=ok&&state.player.x===edge;
  state.player.x=W-1;update(.01);ok=ok&&state.player.x===W-edge;
 }
 for(const [id,edge] of Object.entries({resolute:48,meridian:48,reckoning:48,aurelian:57,colossus:78})){
  arcadeMode.start(id);checkEdges(edge);
 }
 ok=ok&&arcadeMode.sideClearance('reckoning',true)>=53&&arcadeMode.sideClearance('colossus',true)>=98&&arcadeMode.sideClearance('aurelian',true)>=77;
 arcadeMode.start('colossus','starfighter');checkEdges(48);
 state=fresh();state.mode='playing';checkEdges(48);
 ok
`);
check('Arcade launch tubes follow moving ships, with independent salvo sizes and no disruptors', `
 let ok=true;
 for(const [id,count] of Object.entries({resolute:2,meridian:1,reckoning:3,aurelian:2,colossus:4})){
  arcadeMode.start(id);
  const run=state.arcade,[dx,dy]=arcadeMode.fleet[id].tube.map(v=>v*arcadeMode.shipScale(id));
  handleKeyDown({code:'KeyE',preventDefault(){}});
  keys.clear();
  ok=ok&&run.rounds[0].x===state.player.x-dx&&run.rounds[0].y===PY+dy;
  state.player.x+=40;state.time=.6;arcadeMode.tickWeapons(0);
  ok=ok&&run.rounds.length===count&&run.rounds.every(s=>s.kind==='photon');
  if(count>2)ok=ok&&run.rounds[1].x===state.player.x+dx;
  switchPrimary();ok=ok&&Boolean(run.pulse)===(id==='reckoning');
  arcadeMode.shoot('Space');ok=ok&&!state.shots.some(s=>s.side==='player');
 }
 ok
`);
check('Arcade special systems honor hull limits, cooldowns and ship selection', `
 arcadeMode.start('meridian');state.enemies=[];spawn('cruiser',500);
 const e=state.enemies[0];e.y=PY-200;e.arrival=0;e.shield=50;e.secondaryShield=0;
 const hp=e.hull;arcadeMode.shoot('G');arcadeMode.shoot('R');arcadeMode.shoot('X');
 const science=e.shield===0&&e.hull===hp&&state.arcade.held===e&&!state.arcade.ready.X;
 arcadeMode.start('colossus');state.player.shield=0;arcadeMode.shoot('G');arcadeMode.shoot('G');
 const tank=state.player.shield===60&&state.arcade.ready.G===20;
 arcadeMode.start('resolute');arcadeMode.shoot('G');damage(state.player,20);
 science&&tank&&state.player.shield===68
`);
check('Federation Arcade hulls trade handling for defense without changing Battle Arena or Star Wars', `
 const expected={resolute:[80,75,.05,2.8,365],meridian:[90,115,.08,3.3,278],reckoning:[100,100,.1,2,260],aurelian:[110,100,.12,1.8,210],colossus:[140,155,.22,1.6,180]};
 let ok=true;
 for(const [id,stats] of Object.entries(expected)){
  arcadeMode.start(id);
  const p=state.player,x=p.x;
  const movement=stats[4]/260;
  keys.add('KeyD');update(.1);keys.clear();
  ok=ok&&p.maxHull===stats[0]&&p.maxShield===stats[1]&&p.armor===stats[2]&&p.recharge===stats[3]&&Math.abs(p.x-x-28*movement)<1e-8;
  arcadeMode.start(id,'starfighter');
  const sibling={...dogfightMode.SHIPS[id],...starfighterMode.ships[id]};
  ok=ok&&state.player.maxHull===sibling.hull&&state.player.maxShield===sibling.shield&&state.player.armor===sibling.armor
    &&state.player.recharge===sibling.recharge&&state.arcade.speedScale===sibling.speed/dogfightMode.SHIPS.reckoning.speed;
 }
 ok&&dogfightMode.SHIPS.aurelian.speed===225&&dogfightMode.SHIPS.colossus.shield===150
`);
check('Meridian tracks an offset target near the new engagement limit without bypassing it', `
 arcadeMode.start('meridian');state.enemies=[];spawn('cruiser',state.player.x+80);
 const e=state.enemies[0];
 Object.assign(e,{arrival:0,y:PY-465,r:32,armor:0,shield:100,secondaryShield:0,hull:100});
 arcadeMode.shoot('Space');
 const inRange=e.shield===82&&state.arcade.ready.Space===.33&&state.arcade.arrayAmmo===11;
 state.time=1;e.y=PY-490;arcadeMode.shoot('Space');
 inRange&&e.shield===82&&state.arcade.ready.Space===.33
`);
check('Federation Arcade Reckoning snapshots three distinct targets and fires each at Campaign cadence', `
 ui.difficulty.value='medium';arcadeMode.start('reckoning');state.enemies=[];
 const x=state.player.x;
 for(const dy of [235,175,295,120,75]){
  spawn('cruiser',x);const e=state.enemies.at(-1);
  Object.assign(e,{arrival:dy===75?10:0,y:PY-dy,hull:100,shield:0,secondaryShield:0,armor:0});
 }
 const losses=()=>state.enemies.map(e=>100-e.hull).join(',');
 const run=state.arcade;
 handleKeyDown({code:'KeyR',preventDefault(){}});keys.clear();
 let ok=losses()==='0,0,0,47,0'&&run.ready.R===8&&run.fx.length===1&&run.fx[0].duration===.34;
 state.time=.399;arcadeMode.tickWeapons(0);ok=ok&&losses()==='0,0,0,47,0';
 arcadeMode.shoot('R');ok=ok&&run.ready.R===8;
 state.time=.4;arcadeMode.tickWeapons(0);ok=ok&&losses()==='0,47,0,47,0'&&run.fx.length===1;
 state.time=.799;arcadeMode.tickWeapons(0);ok=ok&&losses()==='0,47,0,47,0';
 state.time=.8;arcadeMode.tickWeapons(0);ok=ok&&losses()==='47,47,0,47,0'&&!run.reckoningArray&&run.fx.length===1;
 state.time=8;arcadeMode.shoot('R');ok&&losses()==='47,47,0,94,0'&&run.ready.R===16
`);
check('Reckoning array skips invalid locks and clears pending shots on wave finish; Rebel volley is unchanged', `
 arcadeMode.start('reckoning');state.enemies=[];
 for(const dy of [120,180,240,310]){
  spawn('cruiser',state.player.x);
  Object.assign(state.enemies.at(-1),{arrival:0,y:PY-dy,hull:100,shield:0,secondaryShield:0,armor:0});
 }
 const run=state.arcade,[first,second,third,reserve]=state.enemies;
 arcadeMode.shoot('R');second.hull=0;state.time=.4;arcadeMode.tickWeapons(0);
 let ok=first.hull===53&&third.hull===53&&reserve.hull===100&&!run.reckoningArray;
 state.time=8;arcadeMode.shoot('R');ok=ok&&!!run.reckoningArray;
 state.enemies=[];arcadeMode.update();
 ok=ok&&!run.reckoningArray&&run.nextWaveAt!==null;
 arcadeMode.start('reckoning','starfighter');state.enemies=[];
 for(const dy of [120,180,240]){spawn('cruiser',state.player.x);Object.assign(state.enemies.at(-1),{arrival:0,y:PY-dy,hull:100});}
 arcadeMode.shoot('R');
 ok&&state.arcade.rounds.length===3&&!state.arcade.reckoningArray
`);

check('Arcade beam origins match port and starboard, with independent targets', `
 arcadeMode.start('reckoning');state.enemies=[];
 for(const x of [487.53,512.47]){spawn('fighter',x);Object.assign(state.enemies.at(-1),{y:300,arrival:0,r:7,shield:0,hull:100});}
 arcadeMode.shoot('Space');
 const beams=state.arcade.fx;
 beams.length===2&&beams[0].port[0]<0&&beams[1].port[0]>0&&beams[0].hit!==beams[1].hit&&state.enemies.every(e=>e.hull<100)
`);

check('Main menu keeps settings accessible and hides telemetry without resetting settings', `
 const shell=ui.gameShell,priorDataset=shell.dataset;
 shell.dataset={};
 const menu=document.getElementById('menuSettingsPanels'),settings=document.getElementById('missionSettingsPanel'),audioPanel=document.getElementById('audioSettingsPanel');
 const missionSlot=document.getElementById('missionSettingsSlot'),audioSlot=document.getElementById('audioSettingsSlot'),details=document.getElementById('menuSettings');
 const consoleDetails={};
 const difficulty=ui.difficulty.value,volume=ui.musicVolume.value;
 const parent=(node,element)=>{node.parentElement=element;};
 parent(settings,menu);parent(audioPanel,menu);
 menu.append=(...nodes)=>nodes.forEach(node=>parent(node,menu));
 missionSlot.before=node=>parent(node,consoleDetails);
 audioSlot.before=node=>parent(node,consoleDetails);
 const checkScreen=(mode,screen,holder)=>{
  state.mode=mode;syncScreen();
  return shell.dataset.screen===screen&&settings.parentElement===holder&&audioPanel.parentElement===holder;
 };
 state=fresh();
 const result=checkScreen('briefing','menu',menu)&&checkScreen('playing','game',consoleDetails)&&
  ['story','paused','upgrade','dying','lost','won'].every(mode=>checkScreen(mode,'game',consoleDetails))&&
  checkScreen('briefing','menu',menu)&&ui.difficulty.value===difficulty&&ui.musicVolume.value===volume;
 delete settings.parentElement;delete audioPanel.parentElement;delete menu.append;delete missionSlot.before;delete audioSlot.before;
 shell.dataset=priorDataset;state=fresh();result
`);

check('Full shields leave standard and wreck shield packs uncollected until needed', `
 state=fresh();state.mode='playing';
 state.pickups.push({x:state.player.x,y:PY,amount:25},{x:state.player.x,y:PY,amount:55,kind:'wreckShield'});
 update(0);const untouched=state.pickups.length===2&&state.player.shield===100;
 state.player.shield=85;state.player.lastHit=state.time;update(0);
 untouched&&state.player.shield===100&&state.pickups.length===1&&state.pickups[0].kind==='wreckShield'
`);
check('Arcade shield packs respect selected ship shield capacity', `
 ui.difficulty.value='medium';arcadeMode.start('colossus');
 state.pickups.push({x:state.player.x,y:PY,amount:55});
 update(0);const untouched=state.pickups.length===1&&state.player.shield===155;
 state.player.shield=100;state.player.lastHit=state.time;update(0);
 untouched&&state.player.shield===155&&state.pickups.length===0
`);
check('Partial campaign shields conserve packs at the current repair limit', `
 state=fresh();state.mode='playing';state.rebuild={stage:3,t0:null};
 state.player.shield=25;state.pickups.push({x:state.player.x,y:PY,amount:25});
 update(0);const remains=state.pickups.length===1&&state.player.shield===25;
 state.player.shield=10;state.player.lastHit=state.time;update(0);
 remains&&state.player.shield===25&&state.pickups.length===0
`);

check('Wide battlefield scales patrol lanes and wreck boundaries without adding enemies', `
 const original=encounters.flatMap(route=>route.waves.flatMap(wave=>wave.ships.map(([type,x])=>[type,x])));
 const oldW=W;
 (()=>{try{
  setBattlefieldWidth(1500);
  const wider=encounters.flatMap(route=>route.waves.flatMap(wave=>wave.ships.map(([type,x])=>[type,x])));
  return W===1500&&canvas.width===1500&&canvas.height===H&&wider.length===original.length&&
   wider.every(([type,x],i)=>type===original[i][0]&&Math.abs(x-original[i][1]*1.5)<.001&&x>=0&&x<=W)&&
   Math.abs(WRECK_LEFT-97.5)<.001&&Math.abs(WRECK_RIGHT-952.5)<.001;
 }finally{setBattlefieldWidth(oldW);}})()
`);
check('Arcade wide playfield retains fleet composition and permits flight to the far edge', `
 const oldW=W;
 (()=>{try{
  setBattlefieldWidth(1500);ui.difficulty.value='medium';arcadeMode.start('reckoning');
  const correct=state.enemies.length===7&&state.player.x===750;
  state.player.x=W-51;keys.add('KeyD');update(.1);keys.clear();
  return correct&&state.player.x===W-48&&state.enemies.every(e=>e.x>=0&&e.x<=W);
 }finally{setBattlefieldWidth(oldW);}})()
`);

check('Every Arcade ship moves with real WASD and arrow keydown events', `
 const directions={KeyW:[0,-1],ArrowUp:[0,-1],KeyS:[0,1],ArrowDown:[0,1],KeyA:[-1,0],ArrowLeft:[-1,0],KeyD:[1,0],ArrowRight:[1,0]};
 let valid=true;
 for(const id of Object.keys(dogfightMode.SHIPS)){
  arcadeMode.start(id);
  for(const [code,[dx,dy]] of Object.entries(directions)){
   keys.clear();state.player.x=W/2;PY=BASE_PY;
   const x=state.player.x,y=PY,shots=state.arcade.rounds.length;
   let prevented=false;
   handleKeyDown({code,repeat:false,preventDefault(){prevented=true;}});
   handleKeyDown({code,repeat:true,preventDefault(){}});
   const held=keys.has(code);
   update(.05);keys.delete(code);
   valid=valid&&prevented&&held&&Math.sign(state.player.x-x)===dx&&Math.sign(PY-y)===dy&&state.arcade.rounds.length===shots;
   const stoppedX=state.player.x,stoppedY=PY;
   update(.05);valid=valid&&state.player.x===stoppedX&&PY===stoppedY;
  }
 }
 valid
`);

check('Approved ship art maps to every picker and the optional HUD follows the mode and available space', `
 const panel=document.getElementById('shipRenderPanel'),image=document.getElementById('shipRenderImage'),caption=document.getElementById('shipRenderCaption');
 const before={...panel},oldQuery=document.querySelector,oldWidth=window.innerWidth,oldHeight=window.innerHeight;
 const viewport={getBoundingClientRect:()=>({bottom:900})};let weaponsBottom=685;
 const box={getClientRects:()=>[{}],getBoundingClientRect:()=>({bottom:weaponsBottom})};
 const side={scrollTop:0,getBoundingClientRect:()=>({width:260,top:50}),querySelectorAll:()=>[box]};
 try{
  panel.parentElement=side;panel.style={};document.querySelector=()=>viewport;
  window.innerWidth=1920;window.innerHeight=950;
  image.complete=true;image.naturalWidth=959;
  state=fresh('medium');state.mode='playing';syncShipRender();fitShipRender();
  const campaign=!panel.hidden&&caption.textContent==='USS Reckoning'&&image.src.endsWith('reckoning.webp');
  state.arcade={ship:'aurelian'};syncShipRender();fitShipRender();
  const arcade=!panel.hidden&&caption.textContent==='USS Aurelian'&&image.src.endsWith('aurelian.webp');
  weaponsBottom=880;fitShipRender();const tight=panel.hidden;
  weaponsBottom=685;fitShipRender();const expands=!panel.hidden;
  window.innerWidth=900;fitShipRender();const narrow=panel.hidden;
  window.innerWidth=1920;state.mode='briefing';syncShipRender();fitShipRender();const menu=panel.hidden;
  campaign&&arcade&&tight&&expands&&narrow&&menu&&Object.keys(dogfightMode.SHIPS).every(id=>dogfightMode.portraitUrl(id)==='assets/ship-portrait-'+id+'.webp')
 }finally{
  delete panel.parentElement;Object.assign(panel,before);
  document.querySelector=oldQuery;window.innerWidth=oldWidth;window.innerHeight=oldHeight;
  shipRenderId=null;shipRenderWeaponPanel=null;
 }
`);
check('Starfighter Arcade has its own Rebel roster and independent scores', `
 const storage=new Map(),previous=window.localStorage;
 try{
  window.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)};
  ui.difficulty.value='medium';
  arcadeMode.start('falcon','starfighter');const run=state.arcade;
  const fleet=state.enemies.length;
  const launch=run.ship==='falcon'&&run.theme==='starfighter'&&state.player.maxHull===105&&state.player.maxShield===110&&starfighterMode.ids.length===6;
  arcadeMode.shoot('Space');const laser=run.rounds.length===2&&run.rounds.every(s=>s.kind==='pulse');
  arcadeMode.shoot('E');const missile=run.rounds.filter(s=>s.kind==='concussion').length===2;
  arcadeMode.shoot('Q');const radial=run.rounds.some(s=>s.vy>0);
  state.kills=fleet;state.enemies=[];arcadeMode.update();
  const score=run.score===fleet*100+500&&arcadeMode.bestScore('medium','falcon','starfighter')===run.score&&arcadeMode.bestScore('medium',undefined,'starfighter')===run.score&&arcadeMode.bestScore('medium','reckoning')===0;
  launch&&laser&&missile&&radial&&score
 }finally{window.localStorage=previous;}
`);
check('All Rebel ships move, launch their correct primary weapons, and can hit enemies', `
 let ok=true;
 for(const id of starfighterMode.ids){
  arcadeMode.start(id,'starfighter');
  const run=state.arcade,startX=state.player.x;
  handleKeyDown({code:'ArrowRight',preventDefault(){}});update(.08,false);keys.clear();
  ok=ok&&state.player.x>startX;
  state.enemies=[];spawn('cruiser',state.player.x);const e=state.enemies[0];Object.assign(e,{arrival:0,y:PY-120,r:75,shield:100,secondaryShield:0,hull:200});
  const power=e.hull+e.shield;
  arcadeMode.shoot('Space');arcadeMode.tickWeapons(.3);
  ok=ok&&e.hull+e.shield<power&&run.theme==='starfighter';
  arcadeMode.shoot('E');arcadeMode.tickWeapons(.4);
  ok=ok&&Number.isFinite(e.hull);
 }
 ok
`);
check('Starfighter wave five substitutes a Death Star while retaining Arcade progression', `
 arcadeMode.start('reckoning','starfighter');
 const run=state.arcade;
 for(let i=1;i<5;i++){
  state.kills+=state.enemies.length;state.enemies=[];arcadeMode.update();
  state.time=run.nextWaveAt;arcadeMode.update();
 }
 run.wave===5&&state.enemies.some(e=>e.type==='cube'&&e.name==='DEATH STAR')&&state.notice.text.includes('IMPERIAL')
`);
check('Arcade boss bolt tracks and leads during its warning, then locks and flies straight in both themes', `
 const picker=dogfightMode.showShipPicker,mode=document.getElementById('gameMode'),initialMode=mode.value;
 try{
  let ok=true;
  for(const theme of ['arcade','starfighter']){
   let picked=false;mode.value=theme;
   dogfightMode.showShipPicker=(launch,options)=>{picked=options.theme===theme;launch('reckoning');};
   start();const run=state.arcade;
   ok=ok&&picked&&run.theme===theme&&run.wave===1&&!run.boltBoss;
   for(let i=1;i<5;i++){state.enemies=[];arcadeMode.update();state.time=run.nextWaveAt;arcadeMode.update();}
   const boss=run.boltBoss,p=state.player;
   ok=ok&&run.wave===5&&boss.type==='cube'&&!!boss.imperialDeathStar===(theme==='starfighter');
   state.horde=null;state.enemies=[boss];state.shots=[];state.beams=[];
   Object.assign(boss,{x:500,base:500,y:180,arrival:state.time,fire:999,secondaryFire:999,speed:0});
   Object.assign(p,{x:500,vx:0});
   const begin=state.time, y=boss.y+(boss.imperialDeathStar?boss.r*.66:49);
   arcadeMode.tickBossBolt(0);const cue=run.bossBolt;
   ok=ok&&Math.abs(cue.angle-Math.PI/2)<=.0261&&state.shots.length===0&&!cue.frozen;
   const err=cue.error;
   p.x=535;p.vx=250;state.time=begin+.5;arcadeMode.tickBossBolt(60);
   ok=ok&&cue.error===err&&Math.abs(cue.angle-(Math.atan2(PY+60*.42-y,535+250*.42-500)+err))<1e-8;
   state.time=begin+.82;arcadeMode.tickBossBolt(60);const angle=cue.angle;
   ok=ok&&cue.frozen&&state.shots.length===0;
   p.x=430;p.vx=-250;state.time=begin+1;arcadeMode.tickBossBolt(-60);
   ok=ok&&cue.angle===angle&&state.shots.length===0;
   state.time=begin+1.12;arcadeMode.tickBossBolt(-60);const shot=state.shots[0];
   ok=ok&&!run.bossBolt&&state.shots.length===1&&shot.kind==='arcadeBossBolt'&&shot.life===7
      &&shot.side==='enemy'&&Math.abs(Math.atan2(shot.vy,shot.vx)-angle)<1e-8
      &&Math.abs(Math.hypot(shot.vx,shot.vy)-(theme==='starfighter'?165:150)*difficultyRules().projectile)<1e-8;
   const vx=shot.vx,vy=shot.vy,shield=p.shield;
   for(let j=0;j<220;j++)update(1/30,false);
   ok=ok&&p.shield===shield&&p.hull===p.maxHull&&!state.shots.includes(shot)&&shot.vx===vx&&shot.vy===vy;
  }
  ok
 }finally{dogfightMode.showShipPicker=picker;mode.value=initialMode;}
`);
check('Arcade aimed bolt hits only after travel, respects enemy capacity, and never leaks into Campaign', `
 let ok=true;
 for(const theme of ['arcade','starfighter']){
  arcadeMode.start('reckoning',theme);const run=state.arcade;
  for(let w=1;w<5;w++){state.enemies=[];arcadeMode.update();state.time=run.nextWaveAt;arcadeMode.update();}
  const boss=run.boltBoss,p=state.player;
  state.horde=null;state.enemies=[boss];state.shots=[];state.beams=[];
  Object.assign(boss,{x:500,base:500,y:180,arrival:state.time,fire:99,secondaryFire:99,speed:0});
  Object.assign(p,{x:500,vx:0});
  const shield=p.shield;
  arcadeMode.tickBossBolt(0);state.time+=.83;arcadeMode.tickBossBolt(0);
  state.time=run.bossBolt.until;arcadeMode.tickBossBolt(0);
  const shot=state.shots[0];
  ok=ok&&shot.kind==='arcadeBossBolt'&&p.shield===shield;
  update(.15,false);ok=ok&&p.shield===shield&&state.shots.includes(shot);
  for(let i=0;i<100&&state.shots.includes(shot);i++)update(.03,false);
  ok=ok&&!state.shots.includes(shot)&&Math.abs(p.shield-(shield-(theme==='starfighter'?18:14)))<1e-8;
  run.bossBoltReadyAt=state.time;arcadeMode.tickBossBolt(0);
  const cap=Math.floor(difficultyRules().projectileCap*(theme==='starfighter'?1.3:1));
  state.shots=Array.from({length:cap},()=>({side:'enemy',life:1}));
  state.time=run.bossBolt.until;arcadeMode.tickBossBolt(0);
  ok=ok&&state.shots.length===cap&&!run.bossBolt&&run.bossBoltReadyAt===state.time+2;
 }
 state=fresh('medium');state.mode='playing';spawn('cube',500,12);
 const e=state.enemies[0];Object.assign(e,{y:150,fire:99,arrival:0});update(.05,false);
 ok&&!state.arcade&&state.shots.every(s=>s.kind!=='arcadeBossBolt')
`);

check('Every advertised Star Wars Arcade weapon activates through its actual keyboard control', `
 let ok=true;
 for(const id of starfighterMode.ids){
  for(const key of Object.keys(starfighterMode.ships[id].guns)){
   arcadeMode.start(id,'starfighter');const run=state.arcade;
   state.enemies=[];spawn('cruiser',state.player.x);const enemy=state.enemies[0];
   Object.assign(enemy,{arrival:0,y:PY-180,shield:150,maxShield:150,secondaryShield:0,hull:1000,hp:1000});
   state.player.shield=10;
   handleKeyDown({code:key==='Space'?key:'Key'+key,preventDefault(){}});keys.clear();
   ok=ok&&run.ready[key]>state.time;
   if(key==='G'){
    if(id==='reckoning')ok=ok&&run.overload?.fired===0;
    else if(id==='meridian')ok=ok&&enemy.shield<150;
    else if(id==='colossus')ok=ok&&state.player.shield===65;
    else ok=ok&&run.armor>state.time;
   }else if(key==='R'&&id==='meridian')ok=ok&&run.held===enemy;
   else ok=ok&&(run.rounds.length>0||run.queue.length>0);
   const cooldown=run.ready[key];arcadeMode.shoot(key);ok=ok&&run.ready[key]===cooldown;
  }
 }
 ok
`);
check('X-wing G fires two complete overload salvos, ignores ordinary weapon cooldowns and does not merely boost damage', `
 arcadeMode.start('reckoning','starfighter');const run=state.arcade;
 state.enemies=[];spawn('cruiser',state.player.x+220);Object.assign(state.enemies[0],{arrival:0,y:PY-200,hull:5000,hp:5000,shield:1000,maxShield:1000});
 for(const k of ['Space','E','F','R','V'])run.ready[k]=99;
 arcadeMode.shoot('G');
 const windup=run.overload?.fired===0&&run.ready.G===45&&!run.boost;
 state.time=.35;arcadeMode.tickWeapons(0);state.time=1.2;arcadeMode.tickWeapons(0);
 const first=run.overload.fired===1;
 const count=kind=>run.rounds.filter(s=>s.kind===kind).length;
 const firstArsenal=count('photon')===3&&count('concussion')===1&&count('pulse')===16;
 state.time=1.4;arcadeMode.tickWeapons(0);state.time=2.2;arcadeMode.tickWeapons(0);
 const second=run.overload?.fired===2&&count('photon')===6&&count('concussion')===2&&count('pulse')===32;
 state.time=2.4;arcadeMode.tickWeapons(0);
 windup&&first&&firstArsenal&&second&&!run.overload&&run.ready.E===99&&run.ready.G===45&&run.rounds.every(s=>s.cubeDamage instanceof WeakMap)
`);
check('Star Destroyers are more than 1.7 times X-wing length, heavily shielded and armored only in Star Wars Arcade', `
 arcadeMode.start('reckoning','starfighter');let run=state.arcade;
 state.enemies=[];arcadeMode.update();state.time=run.nextWaveAt;arcadeMode.update();
 const imperial=state.enemies.find(e=>e.imperialDestroyer);
 const durability=imperial&&imperial.spriteLength>=starfighterMode.size('reckoning')*1.7&&imperial.armor>=.28&&imperial.shield>=imperial.hp*.85&&imperial.r>=75&&imperial.name==='STAR DESTROYER';
 const shield=imperial.shield;damage(imperial,20);const absorbed=imperial.shield===shield-20;
 imperial.shield=imperial.secondaryShield=0;const hull=imperial.hull;damage(imperial,20);const armored=imperial.hull>hull-20&&imperial.hull<hull;
 arcadeMode.start('reckoning');run=state.arcade;state.enemies=[];arcadeMode.update();state.time=run.nextWaveAt;arcadeMode.update();
 const original=state.enemies.find(e=>e.type===imperial.type);
 durability&&absorbed&&armored&&original&&!original.imperialDestroyer&&original.r<imperial.r&&original.hp<imperial.hp
`);
check('Concussion missiles track an off-axis target; ion cannon strips shields before hull', `
 arcadeMode.start('reckoning','starfighter');state.enemies=[];spawn('cruiser',state.player.x+140);
 Object.assign(state.enemies[0],{arrival:0,y:PY-250,r:30,hull:500,shield:0,secondaryShield:0});
 arcadeMode.shoot('F');const missile=state.arcade.rounds[0];arcadeMode.tickWeapons(.1);const homing=missile.tracking&&missile.vx>0&&missile.vy<0;
 arcadeMode.start('meridian','starfighter');state.enemies=[];spawn('cruiser',state.player.x);
 const target=state.enemies[0];Object.assign(target,{arrival:0,y:PY-125,r:40,hull:500,shield:100,secondaryShield:0});
 arcadeMode.shoot('Space');arcadeMode.tickWeapons(.2);
 homing&&target.hull===500&&target.shield===69&&target.fire>=.65
`);
check('Y-wing heavy proton bomb hits harder and clears ships beyond the old blast radius without changing other bombs', `
 arcadeMode.start('meridian','starfighter');state.enemies=[];
 for(const dx of [0,110,270,345]){spawn('cruiser',state.player.x+dx);Object.assign(state.enemies.at(-1),{arrival:0,y:PY-160,r:20,armor:0,shield:0,secondaryShield:0,hull:1000,hp:1000});}
 arcadeMode.shoot('Q');const payload=state.arcade.rounds[0];arcadeMode.tickWeapons(.5);
 const [center,near,far,outside]=state.enemies;
 const blast=payload.kind==='protonBomb'&&payload.power===250&&center.hull===750&&near.hull<850&&far.hull<940&&outside.hull===1000&&state.arcade.fx.some(f=>f.ring===330);
 arcadeMode.start('aurelian','starfighter');arcadeMode.shoot('Q');const bwing=state.arcade.rounds[0];
 arcadeMode.start('meridian');arcadeMode.shoot('Q');const original=state.arcade.rounds[0];
 blast&&bwing.kind==='tricobalt'&&bwing.power===160&&original.kind==='tricobalt'&&original.power===145
`);
check('Y-wing ion cannon keeps its 18 charges and fast cooling; Meridian gets a larger, faster-recharging array', `
 arcadeMode.start('meridian','starfighter');const ion=state.arcade;
 arcadeMode.shoot('Space');const first=ion.arrayAmmo===17&&ion.arrayNext===.45;
 state.time=.46;arcadeMode.shoot('Space');const quick=ion.arrayAmmo===17&&Math.abs(ion.arrayNext-.91)<.0001;
 for(let i=0;i<40;i++){state.time+=.34;arcadeMode.shoot('Space');}
 const sustained=ion.rounds.length===42&&ion.arrayAmmo>0;
 state.time+=10;arcadeMode.shoot('Space');const cooled=ion.arrayAmmo===17;
 arcadeMode.start('meridian');const original=state.arcade;
 state.enemies=[];spawn('cruiser',state.player.x);Object.assign(state.enemies[0],{arrival:0,y:PY-180,shield:100,hull:100});
 arcadeMode.shoot('Space');const buffed=original.arrayAmmo===11&&original.arrayNext===.85;
 first&&quick&&sustained&&cooled&&buffed
`);
check('Meridian can sustain continuous adaptive phaser fire for six seconds before needing recovery', `
 arcadeMode.start('meridian');state.enemies=[];spawn('cruiser',state.player.x);
 Object.assign(state.enemies[0],{arrival:0,y:PY-180,shield:10000,hull:10000});
 const run=state.arcade;let fired=true;
 for(let i=0;i<18;i++){
  state.time=i*.34;arcadeMode.shoot('Space');
  fired=fired&&Math.abs(run.ready.Space-(state.time+.33))<1e-8;
 }
 state.time=20;arcadeMode.shoot('Space');
 fired&&run.arrayAmmo===11&&Math.abs(run.arrayNext-20.85)<1e-8
`);
check('Both Arcade modes begin gently and ramp to large fighter-heavy fleets', `
 ui.difficulty.value='medium';let ok=true;
 for(const [theme,first,firstCombat,bossCount,cap,growth] of [['arcade',7,3,19,56,3],['starfighter',10,4,26,76,4]]){
  arcadeMode.start('reckoning',theme);const run=state.arcade;state.horde=null;
  ok=ok&&state.enemies.length===first&&state.enemies.filter(e=>!e.paper).length===firstCombat;
  for(let wave=2;wave<=24;wave++){
   state.enemies=[];arcadeMode.update();state.time=run.nextWaveAt;arcadeMode.update();
   ok=ok&&run.wave===wave&&state.enemies.length===Math.min(cap,first+growth*(wave-1));
   if(wave===5)ok=ok&&state.enemies.length===bossCount&&state.enemies.filter(e=>e.type==='cube').length===1;
   if(wave>=10)ok=ok&&state.enemies.filter(e=>e.paper).length>state.enemies.length/2;
  }
  ok=ok&&state.enemies.length===cap;
 }
 ok
`);
check('Death Star has a dramatically larger hull, layered shields, armor and weapons than the original Borg boss', `
 ui.difficulty.value='medium';
 const advance=theme=>{arcadeMode.start('reckoning',theme);const run=state.arcade;for(let i=1;i<5;i++){state.enemies=[];arcadeMode.update();state.time=run.nextWaveAt;arcadeMode.update();}return state.enemies.find(e=>e.type==='cube');};
 const cube=advance('arcade'),station=advance('starfighter');
 const stats=station.imperialDeathStar&&station.spriteLength===350&&station.r>cube.r&&station.hp>=cube.hp*3.39&&station.maxShield>=cube.maxShield*2.79&&station.maxSecondaryShield>=cube.maxSecondaryShield*2.29&&station.armor===.32&&station.damage>=cube.damage*1.49&&station.interval<cube.interval;
 station.y=210;station.arrival=state.time;station.fire=99;state.shots=[];state.beams=[];enemyVolley(station);
 const superlaser=state.beams.length===1&&state.beams.every(b=>b.owner===station&&b.superlaser&&Math.abs(b.offset-60.5208)<.01&&Math.abs(b.originY+76.5625)<.01)&&state.shots.length===4;
 station.secondaryCharge={remaining:0,pulsesLeft:5,aimX:state.player.x,aimY:PY};updateSecondaryBattery(station,0);
 const battery=state.shots.some(s=>s.source==='imperialBattery'&&s.damage>4)&&station.secondaryCharge.pulsesLeft===4;
 stats&&superlaser&&battery
`);
check('Both Arcade modes repeatedly warn of and deploy exactly 30 diverse ambushers dominated by small ships', `
 let ok=true;
 const light=new Set(['fighter','swarm','scout','skirmisher','viper']);
 for(const theme of ['arcade','starfighter']){
  ui.difficulty.value='medium';arcadeMode.start('reckoning',theme);const h=state.horde;state.reinforcements=difficultyRules().reinforceLimit;
  const count=h.groups.flat().length;
  state.time=h.at-5;ok=ok&&count===30&&ambushWarning()===h&&ambushShipsRemaining(h)===30;
  state.enemies=[];
  for(let i=0;i<6;i++){state.time=h.at;arcadeMode.update();}
  const deployed=state.enemies.filter(e=>e.arcadeAmbush===1);
  ok=ok&&deployed.length===30&&deployed.filter(e=>light.has(e.type)).length===22&&new Set(deployed.map(e=>e.type)).size>=11&&deployed.every(e=>e.ambusher&&e.type!=='cube')&&state.horde.number===2&&Math.abs(state.horde.at-state.time-55)<1e-6;
  if(theme==='starfighter')ok=ok&&deployed.filter(e=>e.imperialDestroyer).length===2;
  state.enemies=[];state.time=state.horde.at;arcadeMode.update();
  ok=ok&&state.enemies.length===5&&state.enemies.every(e=>e.arcadeAmbush===2);
 }
 ok
`);
check('Ambush population limit queues squadrons, preserves every arrival and cannot prematurely clear a wave', `
 arcadeMode.start('reckoning');const run=state.arcade,h=state.horde;state.reinforcements=difficultyRules().reinforceLimit;
 for(let i=0;i<27;i++)spawn('fighter',200);
 state.time=h.at;arcadeMode.update();const blocked=h.nextGroup===0&&h.waitingForRoom&&state.enemies.length===34;
 state.enemies=[];state.time=h.at;arcadeMode.update();const first=h.nextGroup===1&&state.enemies.length===5&&!h.waitingForRoom;
 state.enemies=[];state.time=h.at-.1;arcadeMode.update();const noClear=run.cleared===0&&run.nextWaveAt===null;
 for(let i=1;i<6;i++){state.time=h.at;arcadeMode.update();}
 blocked&&first&&noClear&&state.enemies.length===25&&state.horde.number===2
`);
check('Both Arcade modes have identical reduced shield salvage chance and a difficulty-specific field cap', `
 const random=Math.random;let ok=true;
 try{
  for(const theme of ['arcade','starfighter'])for(const [difficulty,chance,cap] of [['easy',.4,4],['medium',.25,3],['hard',.18,2],['q',.12,2]]){
   ui.difficulty.value=difficulty;arcadeMode.start('reckoning',theme);
   const enemy={type:'raider',x:200,y:200};
   Math.random=()=>chance;dropShieldSalvage(enemy);ok=ok&&state.pickups.length===0;
   Math.random=()=>chance-.001;state.pickups.push({kind:'hull',x:100,y:300,amount:15});
   for(let i=0;i<10;i++)dropShieldSalvage(enemy);
   ok=ok&&state.pickups.filter(p=>p.kind!=='hull').length===cap;
   state.pickups[1].used=true;dropShieldSalvage(enemy);
   ok=ok&&state.pickups.filter(p=>p.kind!=='hull'&&!p.used).length===cap;
  }
  state=fresh('medium');Math.random=()=>.5;for(let i=0;i<10;i++)dropShieldSalvage({type:'raider',x:200,y:200});
  ok&&state.pickups.length===10
 }finally{Math.random=random;ui.difficulty.value='medium';}
`);

check('Regular Arcade wave size scales by difficulty in both modes and retains the boss cadence', `
 let ok=true;
 for(const [difficulty,trek,imperial] of [
  ['easy',[5,2,38],[7,3,52]],['medium',[7,3,56],[10,4,76]],
  ['hard',[9,4,72],[13,5,94]],['q',[11,5,88],[16,6,112]]
 ]){
  ui.difficulty.value=difficulty;
  for(const [theme,[opening,growth,cap]] of [['arcade',trek],['starfighter',imperial]]){
   arcadeMode.start('reckoning',theme);const run=state.arcade;state.horde=null;
   ok=ok&&state.enemies.length===opening;
   for(let wave=2;wave<=25;wave++){
    state.enemies=[];arcadeMode.update();state.time=run.nextWaveAt;arcadeMode.update();
    ok=ok&&state.enemies.length===Math.min(cap,opening+growth*(wave-1));
    if(wave%5===0)ok=ok&&state.enemies.filter(e=>e.type==='cube').length===1;
    if(wave>=10)ok=ok&&state.enemies.filter(e=>e.paper).length>state.enemies.length/2;
   }
   ok=ok&&state.enemies.length===cap;
  }
 }
 ui.difficulty.value='medium';ok
`);

check('Arcade distress calls scale by difficulty, overlap the ambush and reset every wave', `
 let ok=true;
 for(const theme of ['arcade','starfighter'])for(const [difficulty,size] of [['easy',3],['medium',4],['hard',5],['q',6]]){
  ui.difficulty.value=difficulty;arcadeMode.start('reckoning',theme);
  const run=state.arcade,d=difficultyRules(),h=state.horde;
  h.at=state.sectorStarted+d.reinforceAfter;
  state.time=h.at-1;arcadeMode.updateHud();
  ok=ok&&reinforcementCountdown()===1&&ui.threat.textContent.includes('Distress call in 1s')&&ambushWarning()===h;
  state.time=h.at;arcadeMode.update();
  ok=ok&&state.reinforcements===1&&state.enemies.filter(e=>e.distressReinforcement).length===size&&
   state.enemies.filter(e=>e.ambusher).length===5&&state.notice.text.includes('AMBUSH + DISTRESS');
  reinforce();ok=ok&&state.reinforcements===1&&reinforcementCountdown()===d.reinforceEvery;
  state.mode='paused';ok=ok&&reinforcementCountdown()===null;state.mode='playing';
  state.time+=d.reinforceEvery;arcadeMode.update();
  ok=ok&&state.reinforcements===2&&state.enemies.filter(e=>e.distressReinforcement).length===size*2;
  state.respawnsSuppressed=true;state.time+=100;ok=ok&&reinforcementCountdown()===null;
  state.horde=null;state.enemies=[];arcadeMode.update();state.time=run.nextWaveAt;arcadeMode.update();
  ok=ok&&state.reinforcements===0&&reinforcementCountdown()===difficultyRules().reinforceAfter;
  state.enemies=[];state.time+=difficultyRules().reinforceAfter;arcadeMode.update();
  ok=ok&&state.reinforcements===0&&reinforcementCountdown()===null;
 }
 ui.difficulty.value='medium';ok
`);

// Test the actual warning painter without replacing the simplified combat-render stub.
{
 const graphics=vm.createContext({document:sandbox.document,Image:class{addEventListener(){}}});
 vm.runInContext(fs.readFileSync(`${__dirname}/graphics.js`,'utf8'),graphics);
 try{
  const samples=[];
  for(let i=0;i<50;i++){
   const strokes=[],captions=[];
   const c=new Proxy({canvas:{width:1280,height:950},stroke(){strokes.push(this.strokeStyle)},fillText(t){captions.push(t)}},{get:(o,k)=>k in o?o[k]:(()=>{})});
   graphics.paintAmbushWarning(c,5-i/10,30,5);
   samples.push(strokes.includes('#ff4149'));
   assert(captions.includes('ENEMY AMBUSH INCOMING'));
  }
  assert.equal(samples.filter((on,i)=>on&&!samples[i-1]).length,4);
  assert.equal(samples.at(-1),false);
  console.log('PASS Shared caution triangle flashes exactly four times and keeps the caption visible');
 }catch(e){console.error('FAIL Shared caution triangle: '+e.message);process.exitCode=1;}
}

check('Aurelian transphasic torpedo retains direct shield bypass and hits nearby ships in a 260-unit blast', `
 ui.difficulty.value='medium';arcadeMode.start('aurelian');state.enemies=[];
 for(const dx of [0,110,210,265,80]){
  spawn('cruiser',state.player.x+dx);Object.assign(state.enemies.at(-1),{arrival:0,y:PY-160,r:20,armor:0,shield:0,secondaryShield:0,hull:1000,hp:1000});
 }
 const [center,near,far,outside,future]=state.enemies;center.shield=200;future.arrival=10;
 arcadeMode.shoot('Q');const payload=state.arcade.rounds[0];arcadeMode.tickWeapons(.5);
 const hit=center.hull===912&&center.shield===128&&near.hull<910&&far.hull<960&&outside.hull===1000&&future.hull===1000;
 const nearHull=near.hull;arcadeMode.tickWeapons(.5);
 payload.kind==='transphasic'&&payload.power===160&&hit&&near.hull===nearHull&&state.arcade.fx.some(f=>f.ring===260)&&dogfightMode.WEAPONS.transphasic.splash===260&&dogfightMode.WEAPONS.tricobalt.splash===240
`);

check('Arcade quantum torpedoes have stronger and wider splash than twin photons, including heavy variants', `
 let ok=true;
 function blast(ship,key){
  arcadeMode.start(ship);state.enemies=[];
  for(const dx of [0,75,150,185]){spawn('cruiser',state.player.x+dx);Object.assign(state.enemies.at(-1),{arrival:0,y:PY-160,r:35,armor:0,shield:0,secondaryShield:0,hull:1000,hp:1000});}
  arcadeMode.shoot(key);arcadeMode.tickWeapons(.5);
  return {loss:state.enemies.map(e=>1000-e.hull),rings:state.arcade.fx.filter(f=>f.ring).map(f=>f.ring)};
 }
 for(const ship of ['resolute','aurelian']){
  const photon=blast(ship,'E'),quantum=blast(ship,'F');
  ok=ok&&photon.rings.every(r=>r===105)&&photon.rings.length===2&&quantum.rings[0]===180&&quantum.loss[1]>photon.loss[1]&&quantum.loss[2]>0&&photon.loss[2]===0&&quantum.loss[3]===0&&quantum.loss[0]===(ship==='aurelian'?220:135);
 }
 ok&&dogfightMode.WEAPONS.quantum.splash===180
`);
check('Campaign quantum splash is stronger than photons without changing the direct hit or photon refits', `
 function blast(quantum){
  state=fresh();state.mode='playing';state.player.photonSplashBonus=8;
  for(const x of [300,375,450,485,350]){spawn('cruiser',x);Object.assign(state.enemies.at(-1),{arrival:0,y:200,hull:1000,hp:1000,shield:0,secondaryShield:0,armor:0});}
  const [center,near,far,outside,pending]=state.enemies;pending.arrival=10;
  const shot={damage:quantum?150:65,quantum};
  damage(center,shot.damage);detonateTorpedo(shot,center);
  return {loss:state.enemies.map(e=>1000-e.hull),trace:state.traces.at(-1)};
 }
 const p=blast(false),q=blast(true);
 p.trace.radius===113&&p.trace.kind==='photonBlast'&&q.trace.radius===180&&q.trace.kind==='quantumBlast'&&q.loss[0]===150&&q.loss[1]>2*p.loss[1]&&p.loss[2]===0&&q.loss[2]>0&&q.loss[3]===0&&q.loss[4]===0
`);

check('Type XII hits only the nearest living hull and preserves Aurelian damage, cooldown and Lance', `
 const picker=dogfightMode.showShipPicker,mode=document.getElementById('gameMode'),priorMode=mode.value;
 let picked=false;
 try{
  mode.value='arcade';
  dogfightMode.showShipPicker=(launch,options)=>{picked=options.theme==='arcade';launch('aurelian');};
  start();
 }finally{dogfightMode.showShipPicker=picker;mode.value=priorMode;}
 state.enemies=[];
 for(const [dx,dy,arrival] of [[0,350,0],[0,230,0],[0,120,0],[70,230,0],[0,230,10],[0,40,0]]){
  spawn('cruiser',state.player.x+dx);Object.assign(state.enemies.at(-1),{arrival,y:PY-dy,r:20,armor:0,shield:0,secondaryShield:0,hull:1000,hp:1000});
 }
 const [third,second,first,off,pending,behind]=state.enemies;
 arcadeMode.shoot('Space');
 const b=state.arcade.heavyBeam;
 const strokes=[],pen=new Proxy({lineTo:(...xy)=>strokes.push(xy)}, {get:(o,k)=>o[k]??(()=>{})});
 arcadeMode.paint(pen);
 const clipped=b.endX===first.x&&b.endY===first.y+first.r&&strokes.length===1&&strokes[0][0]===b.endX&&strokes[0][1]===b.endY;
 for(let i=1;i<=9;i++){state.time=i*.06;arcadeMode.tickWeapons(.06);}
 const blocked=first.hull===946&&second.hull===1000&&third.hull===1000&&off.hull===1000&&pending.hull===1000&&behind.hull===1000&&!state.arcade.heavyBeam;
 arcadeMode.shoot('Space');const cooldown=first.hull===946&&state.arcade.ready.Space===.92;
 state.time=.92;arcadeMode.shoot('Space');for(let i=1;i<=9;i++){state.time=.92+i*.06;arcadeMode.tickWeapons(.06);}
 const repeat=first.hull===892&&second.hull===1000&&third.hull===1000;
 arcadeMode.shoot('X');const lance=first.hull===647&&second.hull===755&&third.hull===755;
 arcadeMode.start('aurelian','starfighter');arcadeMode.shoot('Space');
 picked&&clipped&&blocked&&cooldown&&repeat&&lance&&state.arcade.rounds.length===2&&state.arcade.rounds.every(s=>s.kind==='pulse')
`);

check('Type XII stops at shields and reaches the rear only on the update after the blocker dies', `
 arcadeMode.start('aurelian');state.enemies=[];
 for(const dy of [350,120]){
  spawn('cruiser',state.player.x);Object.assign(state.enemies.at(-1),{arrival:0,y:PY-dy,r:20,armor:0,shield:0,secondaryShield:0,hull:100,hp:100});
 }
 const [rear,front]=state.enemies;front.shield=45;front.hull=1;
 arcadeMode.shoot('Space');const beam=state.arcade.heavyBeam;
 const absorbs=front.hull===1&&front.shield===9&&rear.hull===100;
 state.time=.12;arcadeMode.tickWeapons(.12);
 const destroyed=front.hull<=0&&rear.hull===100&&beam.endY===front.y+front.r;
 state.time=.18;arcadeMode.tickWeapons(.06);
 absorbs&&destroyed&&rear.hull===64&&beam.endY===rear.y+rear.r
`);

check('Type XII uses Campaign angular follow, range limit and fallback without off-axis snap', `
 arcadeMode.start('aurelian');state.enemies=[];
 const x=state.player.x,originY=PY-51*arcadeMode.shipScale('aurelian');
 for(const dx of [0,70]){
  spawn('cruiser',x+dx);Object.assign(state.enemies.at(-1),{arrival:0,y:originY-250,r:12,armor:0,shield:0,secondaryShield:0,hull:1000,hp:1000});
 }
 const [front,off]=state.enemies;
 arcadeMode.shoot('Space');const beam=state.arcade.heavyBeam;
 const initial=beam.angle===0&&beam.ship===front;
 front.x=x+19;state.time=.12;arcadeMode.tickWeapons(.12);
 const followed=Math.abs(beam.angle-FORWARD_TURN_RATE*.12)<1e-8&&front.hull<964&&off.hull===1000&&beam.endX>x;
 front.x=x+70;state.time=.48;arcadeMode.tickWeapons(.36);
 const limited=beam.angle<=FORWARD_ARC&&off.hull===1000&&Math.abs(beam.endY)<1e-8;
 state.time=.92;arcadeMode.shoot('Space');
 initial&&followed&&limited&&state.arcade.heavyBeam.angle===0&&!state.arcade.heavyBeam.ship&&off.hull===1000
`);

check('Type XII shares the Campaign near-side collision on the steered ray', `
 arcadeMode.start('aurelian');state.enemies=[];
 const x=state.player.x,y=PY-51*arcadeMode.shipScale('aurelian');
 spawn('cruiser',x);const lock=state.enemies.at(-1);
 Object.assign(lock,{arrival:0,y:y-300,r:20,armor:0,shield:0,secondaryShield:0,hull:1000,hp:1000});
 arcadeMode.shoot('Space');lock.x+=26;
 spawn('cruiser',x+7);const blocker=state.enemies.at(-1);
 Object.assign(blocker,{arrival:0,y:y-100,r:12,armor:0,shield:0,secondaryShield:0,hull:1000,hp:1000});
 state.time=.12;arcadeMode.tickWeapons(.12);
 const beam=state.arcade.heavyBeam;
 blocker.hull===964&&lock.hull===964&&beam.ship===lock&&Math.abs(Math.hypot(beam.endX-blocker.x,beam.endY-blocker.y)-blocker.r)<1e-7
`);

check('Three campaign slots keep independent difficulty and sector progress, preserve legacy Slot 1, and confirm deletion', `
 const prior=window.localStorage,oldConfirm=window.confirm,storage=new Map();
 try{
  window.localStorage={getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value),removeItem:key=>storage.delete(key)};
  const field=document.getElementById('gameMode');field.value='campaign';activeSaveSlot=1;
  const player=Object.fromEntries(SAVED_STATS.map(stat=>[stat,fresh().player[stat]]));
  const legacy=JSON.stringify({version:1,index:3,kills:18,upgrades:[],unlocks:['torpedo'],difficulty:'easy',supply:19000,player});
  storage.set(SAVE_KEY,legacy);state=fresh();showCampaignSlots();
  const menu=!document.getElementById('campaignSlots').hidden&&ui.start.hidden&&document.getElementById('slotProgress1').textContent==='Easy · Sector 4'&&document.getElementById('slotProgress2').textContent==='Empty';
  document.getElementById('slotDifficulty2').value='hard';document.getElementById('slotPlay2').onclick();
  const newHard=activeSaveSlot===2&&state.difficulty==='hard';
  state.mode='playing';state.next=7;state.kills=31;pause();savePatrol();
  const second=storage.get(saveSlotKey(2)),savedSecond=readSavedPatrol(2)?.index===7&&readSavedPatrol(2)?.difficulty==='hard'&&ui.saveStatus.textContent.includes('Slot 2');
  state=fresh();showCampaignSlots();document.getElementById('slotDifficulty3').value='q';selectCampaignSlot(3);
  const newQ=activeSaveSlot===3&&state.difficulty==='q';
  state.mode='playing';state.next=11;state.kills=71;pause();savePatrol();
  const savedThird=readSavedPatrol(3)?.index===11&&readSavedPatrol(3)?.difficulty==='q';
  state=fresh();showCampaignSlots();const label=document.getElementById('slotProgress2').textContent==='Hard · Sector 8';
  selectCampaignSlot(2);const resumed=state.mode==='playing'&&state.difficulty==='hard'&&state.next===7&&state.kills===31&&activeSaveSlot===2;
  state=fresh();showCampaignSlots();window.confirm=()=>false;deleteCampaignSlot(3);
  const canceled=!!readSavedPatrol(3);window.confirm=()=>true;deleteCampaignSlot(3);
  const deleted=readSavedPatrol(3)===null&&document.getElementById('slotProgress3').textContent==='Empty';
  field.value='arcade';showCampaignSlots();const hidden=document.getElementById('campaignSlots').hidden;
  field.value='campaign';showCampaignSlots();selectCampaignSlot(1);
  const oldResumed=state.mode==='playing'&&state.difficulty==='easy'&&state.next===3&&activeSaveSlot===1;
  menu&&newHard&&savedSecond&&newQ&&savedThird&&label&&resumed&&canceled&&deleted&&hidden&&oldResumed&&storage.get(SAVE_KEY)===legacy&&storage.get(saveSlotKey(2))===second
 }finally{window.localStorage=prior;window.confirm=oldConfirm;activeSaveSlot=1;document.getElementById('gameMode').value='campaign';}
`);

check('Graphics quality changes only backing resolution, preserves logical battlefield and persists the setting', `
 const prior=window.localStorage,storage=new Map(),oldW=W,oldQuality=graphicsQuality;
 try{
  window.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)};
  setGraphicsQuality('low');setBattlefieldWidth(1500);arcadeMode.start('aurelian');
  const x=state.player.x,enemy=state.enemies[0],oldX=enemy.x,oldR=enemy.r;
  const low=canvas.width===1500&&canvas.height===950;
  setGraphicsQuality('high');
  const high=canvas.width===2250&&canvas.height===1425&&canvas.logicalWidth===1500&&canvas.logicalHeight===950&&W===1500&&state.player.x===x&&enemy.x===oldX&&enemy.r===oldR&&storage.get(GRAPHICS_QUALITY_KEY)==='high';
  draw();
  setGraphicsQuality('medium');
  low&&high&&canvas.width===1500&&canvas.height===950&&state.enemies[0]===enemy
 }finally{setGraphicsQuality(oldQuality);setBattlefieldWidth(oldW);window.localStorage=prior;}
`);

{
 const calls=[];
 function imageContext(){return new Proxy({drawImage(...args){calls.push(args)},createLinearGradient(){return {addColorStop(){}}},createRadialGradient(){return {addColorStop(){}}}},{get:(o,k)=>k in o?o[k]:(()=>{})});}
 const graphics=vm.createContext({graphicsQuality:'medium',document:{getElementById:()=>({getContext:imageContext}),createElement:()=>({getContext:imageContext})},Image:class{addEventListener(){}}});
 vm.runInContext(fs.readFileSync(`${__dirname}/graphics.js`,'utf8'),graphics);
 try{
  vm.runInContext('veilSkyArt.complete=true;veilSkyArt.naturalWidth=1672;veilSkyArt.naturalHeight=941;',graphics);
  const enhanced=vm.runInContext('regionBackground(0)===veilSkyArt&&regionBackground(1)!==veilSkyArt',graphics);
  const c=imageContext();c.canvas={width:2250,height:1425,logicalWidth:1500,logicalHeight:950};
  assert(graphics.paintSpace(c,5000,1));assert(calls.some(a=>a[0]===vm.runInContext('veilSkyArt',graphics)));
  graphics.graphicsQuality='low';
  assert(enhanced&&vm.runInContext('regionBackground(0)!==veilSkyArt',graphics));
  assert.equal(graphics.viewportWidth(c),1500);assert.equal(graphics.viewportHeight(c),950);
  console.log('PASS Enhanced opening sky draws at logical size, other regions and Low keep classic skies');
 }catch(e){console.error('FAIL Enhanced opening sky: '+e.message);process.exitCode=1;}
}

check('Cartoony is a separate persisted visual preset and keeps the standard simulation resolution', `
 const oldQuality=graphicsQuality,prior=window.localStorage,storage=new Map();
 try{
  window.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)};
  arcadeMode.start('aurelian');const e=state.enemies[0],x=e.x,hull=e.hull;
  setGraphicsQuality('cartoony');draw();
  graphicsQuality==='cartoony'&&canvas.width===W&&canvas.height===H&&e.x===x&&e.hull===hull&&storage.get(GRAPHICS_QUALITY_KEY)==='cartoony'
 }finally{setGraphicsQuality(oldQuality);window.localStorage=prior;}
`);

{
 const calls=[];
 const c=new Proxy({canvas:{width:1500,height:950},drawImage(){throw Error('prototype drew texture')},createLinearGradient(){throw Error('prototype drew gradient')},createRadialGradient(){throw Error('prototype drew gradient')}},{get:(o,k)=>k in o?o[k]:(...args)=>calls.push([k,...args])});
 const graphics=vm.createContext({graphicsQuality:'cartoony',document:{getElementById:()=>({getContext:()=>c}),createElement:()=>({getContext:()=>c})},Image:class{addEventListener(){}}});
 vm.runInContext(fs.readFileSync(`${__dirname}/graphics.js`,'utf8'),graphics);
 try{
  assert(graphics.paintSpace(c,500,1));
  for(const id of ['player','reckoning','meridian','resolute','aurelian','colossus','wayfarer'])assert(graphics.paintRetroShip(c,id,120));
  for(const id of ['scout','fighter','raider','bajork','cruiser','cube','sphere','mine'])assert(graphics.paintShip(c,id));
  for(const id of ['resolute','meridian','reckoning','aurelian','colossus','falcon'])assert(graphics.paintRetroShip(c,id,120,false,'starfighter'));
  for(let i=0;i<5;i++)assert(graphics.paintRetroShip(c,'enemy-'+i,120,true,'starfighter'));
  calls.length=0;graphics.paintRetroProjectile(c,{kind:'photon',side:'player',x:0,y:0,vx:0,vy:-100,r:7,color:'#ffb85a'});
  assert(calls.some(a=>a[0]==='closePath'));
  calls.length=0;graphics.paintRetroProjectile(c,{kind:'pulse',side:'player',x:0,y:0,vx:0,vy:-100,r:5,color:'#54ffac'});
  assert(calls.some(a=>a[0]==='fillRect')&&!calls.some(a=>a[0]==='closePath'));
  assert(!graphics.enhancedGraphics());graphics.graphicsQuality='high';assert(graphics.enhancedGraphics());
  console.log('PASS Cartoony draws prototype skies, ships and distinct projectiles without textures or gradients');
 }catch(e){console.error('FAIL Cartoony prototype: '+e.message);process.exitCode=1;}
}

check('Expanded campaign story cards trigger at sector entry and retain dismissal through checkpoints', `
 let valid=true;
 for(const sector of [3,7,11,15,18,23]){
  state=fresh('medium');state.mode='playing';state.story={seen:new Set()};state.next=sector-1;state.distance=encounters[sector-1].at;state.quietUntil=0;
  updateJourney();
  const id='entry-'+sector;
  valid=valid&&state.mode==='story'&&state.story.current===id&&state.journey.nextWave===0&&state.enemies.length===0;
  dismissStory();
  valid=valid&&state.story.seen.has(id)&&!showStory(id);
  updateJourney();
  valid=valid&&state.journey.nextWave===1&&state.enemies.length>0;
 }
 valid&&storyCards['entry-3'][2].includes('Mara Sen')&&storyCards['entry-23'][2].includes('Mara Sen')
`);

check('Counterattack replaces a pre-midpoint campaign patrol, then returns to normal progression', `
 let valid=true;
 for(const difficulty of ['easy','medium','hard','q']){
  state=fresh(difficulty);state.mode='playing';state.story={seen:new Set()};state.next=COUNTERATTACK_SECTOR;
  state.journey={index:COUNTERATTACK_SECTOR-1,nextWave:COUNTERATTACK_PATROL-1,inCombat:false};
  state.distance=nextPatrol().at;state.hadEnemies=true;state.quietUntil=0;state.checkpoint=sectorCheckpoint(state.next-1);
  updateJourney();const c=state.counterattack,r=COUNTERATTACK_RULES[difficulty];
  valid=valid&&c.phase==='retreat'&&state.mode==='story'&&state.enemies.length===r.pursuers&&state.distance<halfwayDistance(encounters[state.next-1]);
  dismissStory();const distance=state.distance;
  state.enemies=[];state.time=8;updateCounterattack(0);valid=valid&&state.enemies.length===r.pursuers;
  state.enemies=[];state.time=16;updateCounterattack(0);valid=valid&&state.enemies.length===r.pursuers;
  state.time=24;updateCounterattack(0);valid=valid&&state.counterattack.phase==='defend'&&c.allies.length===2&&state.mode==='story';
  dismissStory();state.enemies=[];
  const shield=c.station.shield,shot={x:c.station.x,y:c.station.y-20,r:5,damage:10,life:1};
  valid=valid&&counterattackStationHit(shot,c.station.y-100)&&c.station.shield===shield-10&&shot.life===0;
  for(let i=0;i<r.waves.length;i++){
   updateCounterattack(0);state.time+=3;updateCounterattack(0);
   valid=valid&&c.wave===i+1&&state.enemies.length===r.waves[i];
   state.enemies=[];
  }
  updateCounterattack(0);valid=valid&&state.counterattack===null&&state.story.current==='counterattack-victory'&&state.distance===distance;
  dismissStory();update(0);valid=valid&&areaSecured()&&state.journey.nextWave===COUNTERATTACK_PATROL;
 }
 valid
`);
check('Station destruction fails the mission without deleting the campaign checkpoint', `
 state=fresh();state.mode='playing';state.next=COUNTERATTACK_SECTOR;state.journey={index:13,nextWave:3,inCombat:true};state.checkpoint=sectorCheckpoint(13);
 beginCounterattack();state.time=RETREAT_SECONDS;updateCounterattack(0);state.counterattack.station.hull=0;updateCounterattack(0);
 state.mode==='lost'&&state.checkpoint.index===13&&state.failureReason.includes('Aegis')
`);
check('Additional command boss gates have scaled armor, shields and distinct attack patterns', `
 let valid=true;
 for(const [sector,pattern] of [[7,'pulse'],[15,'crossfire'],[23,'sweep']]){
  state=fresh('hard');state.mode='playing';state.next=sector;state.distance=500;
  const gate=state.gate=createBlockade(sector,800);
  updateBlockade(0);
  valid=valid&&gate.boss.maxShield>0&&gate.maxHp>blockadeRules(sector).maxHp&&gate.boss.attack===pattern;
  updateBlockade(1.25);valid=valid&&gate.boss.phase==='recovery'&&state.shots.length>0;
 }
 valid
`);

check('Counterattack playtest shortcut opens the retreat, with existing weapons and retry support', `
 ui.difficulty.value='medium';
 const opened=startPlaytest('counterattack'),c=state.counterattack;
 const valid=opened&&state.playtest==='counterattack'&&state.story.current==='counterattack-retreat'&&c.phase==='retreat'&&weaponUnlocked('quantum')&&weaponUnlocked('overload');
 dismissStory();draw();state.time=c.start+RETREAT_SECONDS;updateCounterattack(0);
 draw();const defended=c.phase==='defend'&&state.story.current==='counterattack-station';
 dismissStory();c.station.hull=0;updateCounterattack(0);
 valid&&defended&&state.mode==='lost'&&continueSector()&&state.counterattack?.phase==='retreat'
`);

check('Shared Starship Patrol menu title and campaign-specific subtitle follow game selection', `
 const saved=gameModeSelector.value;let valid=true;
 state=fresh();
 for(const [mode,title] of [['campaign','The Halcyon Veil'],['arcade','Arcade'],['starfighter','Star Wars Arcade'],['dogfight','Battle Arena'],['campaign','The Halcyon Veil']]){
  gameModeSelector.value=mode;gameModeSelector.onchange();
  valid=valid&&ui.title.textContent===title&&ui.label.hidden&&(mode!=='campaign'||ui.message.textContent.includes('Drazhi Directorate'));
 }
 state.mode='story';overlay('Engineering','Systems restored','Testing','Continue');valid=valid&&!ui.label.hidden&&ui.title.textContent==='Systems restored';
 gameModeSelector.value=saved;state=fresh();gameModeSelector.onchange();valid
`);

check('Starfighter menu theme follows the game selection and remains separate from gameplay mode', `
 const prior=ui.gameShell.dataset,mode=gameModeSelector.value;
 ui.gameShell.dataset={};state=fresh();
 gameModeSelector.value='starfighter';gameModeSelector.onchange();syncScreen();
 const imperial=ui.gameShell.dataset.menuTheme==='starfighter'&&ui.gameShell.dataset.screen==='menu';
 state.mode='playing';syncScreen();const game=ui.gameShell.dataset.screen==='game';
 state.mode='briefing';gameModeSelector.value='campaign';gameModeSelector.onchange();syncScreen();
 const federation=ui.gameShell.dataset.menuTheme==='campaign'&&ui.gameShell.dataset.screen==='menu';
 ui.gameShell.dataset=prior;gameModeSelector.value=mode;gameModeSelector.onchange();imperial&&game&&federation
`);

check('Death Star superlaser tracks the scaled dish through aim lock and deals damage only once', `
 let valid=true;
 for(const length of [350,400]){
  state=fresh('medium');state.mode='playing';state.player.x=500;spawn('cube',500);
  const owner=state.enemies[0];Object.assign(owner,{imperialDeathStar:true,spriteLength:length,y:220,fire:99,speed:0,arrival:0,damage:50});
  enemyVolley(owner);const b=state.beams[0],mount=starfighterMode.superlaserMount(length);
  valid=valid&&state.beams.length===1&&Math.abs(b.x-owner.x-mount.offset)<1e-6&&Math.abs(b.y-owner.y-mount.originY)<1e-6;
  state.shots=[];b.age=b.charge-.2;b.aimX=state.player.x;owner.x+=20;owner.base+=20;
  update(.01);valid=valid&&b.aimX===500&&Math.abs(b.x-owner.x-mount.offset)<1e-6;
  update(.2);const shield=state.player.shield;valid=valid&&b.fired&&shield<100;
  update(.08);valid=valid&&state.player.shield===shield;
 }
 valid
`);


check('Opening briefing releases the navigation transmission only after dismissal', `
 state=fresh();state.mode='playing';state.story={seen:new Set()};startRebuild();state.rebuild.emerge=true;
 showStory('entry-1');const quiet=!state.comms;
 dismissStory();const underway=state.mode==='playing'&&state.commsSeen.has('mission-start')&&state.comms.text.includes('Hold W');
 state.time=3;quiet&&underway&&!leavingVeil()&&state.rebuild.stage===0
`);
check('Restoration cue lasts four simulation seconds and does not alter player stats', `
 state=fresh();startRebuild();state.time=8;const hull=state.player.hull;
 rebuildCue('HULL BREACHES SEALED','SALVAGE PLATING INSTALLED');
 state.rebuildCue.until===12&&state.player.hull===hull&&state.player.shield===0&&state.rebuild.stage===0
`);
{
 const players=[];
 const audioSandbox=vm.createContext({Audio:class{constructor(){this.events={};players.push(this)}addEventListener(k,f){this.events[k]=f}play(){return Promise.resolve()}pause(){}}});
 vm.runInContext(fs.readFileSync(`${__dirname}/sound.js`,'utf8'),audioSandbox);
 try{
  const list=audioSandbox.createRecordedPlaylist(['one','two','three','four']),p=players[0];
  list.update(true,false,.25,true);assert.equal(p.loop,true);p.events.ended();assert.equal(p.src,'one');
  list.update(true,false,.25,false);assert.equal(p.loop,false);p.events.ended();assert.equal(p.src,'two');
  p.events.ended();assert.equal(p.src,'three');p.events.ended();assert.equal(p.src,'four');
  list.update(true,false,.25,true);assert.equal(p.src,'one');assert.equal(list.index,0);
  console.log('PASS Menu loops only track one while gameplay rotates all recordings');
  const dialogue=audioSandbox.createDialoguePlayer(),clip=players[1];
  assert(dialogue.play('entry-1')>30);assert(clip.src.includes('entry-1-pilot.mp3'));
  clip.onerror();assert(clip.src.includes('entry-1.wav'));
  dialogue.play('bajork');assert(clip.src.includes('bajork.wav'));
  console.log('PASS Opening voice pilot preserves the original dialogue fallback and other voices');
 }catch(e){console.error('FAIL Menu playlist: '+e.message);process.exitCode=1}
}

// Touch cockpit runs against the same live game state and keyboard handlers.
{
 const listeners=new Map(), touchNodes=new Map();
 const makeNode=()=>({
  dataset:{},style:{},children:[],hidden:false,disabled:false,textContent:'',
  classList:{add(){},remove(){},toggle(){}},
  addEventListener(type,fn){(this.listeners??={})[type]=fn},
  append(...nodes){this.children.push(...nodes)},
  getBoundingClientRect(){return {left:0,top:0,width:120,height:120}},
  setPointerCapture(){},focus(){},blur(){}
 });
 const ids=['controlLayout','mobileJoystick','mobileKnob','mobileAimHelp','mobileWeapons','mobileHelp','mobileTelemetry','mobileShield','mobileHull','mobileShieldText','mobileHullText','mobileMission','mobileEvent'];
 const originalGet=sandbox.document.getElementById;
 sandbox.document.getElementById=id=>{
  if(ids.includes(id)){if(!touchNodes.has(id))touchNodes.set(id,makeNode());return touchNodes.get(id);}
  return originalGet.call(sandbox.document,id);
 };
 sandbox.document.createElement=makeNode;
 sandbox.document.querySelector=()=>null;
 sandbox.window.matchMedia=()=>({matches:true});
 const shell=sandbox.document.getElementById('gameShell');shell.dataset={};
 const testCanvas=sandbox.document.getElementById('game');testCanvas.addEventListener=()=>{};
 testCanvas.getBoundingClientRect=()=>({left:0,top:0,width:1000,height:950});
 vm.runInContext(fs.readFileSync(`${__dirname}/mobile.js`,'utf8'),sandbox);
 sandbox.mobileButton=key=>touchNodes.get('mobileWeapons').children.find(n=>n.dataset.key===key);
 sandbox.touchEvent=(pointerId,x=105,y=15)=>({pointerId,clientX:x,clientY:y,preventDefault(){}});

 check('Mobile Auto detects touch; explicit desktop toggle preserves the normal keyboard layout', `
  state=fresh();mobileControls.setPreference('auto');const automatic=mobileControls.enabled()&&ui.gameShell.dataset.touchActive==='false';
  mobileControls.setPreference('desktop');const desktop=!mobileControls.enabled();
  state.mode='playing';handleKeyDown({code:'ArrowUp',preventDefault(){}});const keyboard=keys.has('ArrowUp');
  mobileControls.setPreference('mobile');automatic&&desktop&&keyboard&&ui.gameShell.dataset.touchActive==='true'
 `);
 check('Mobile joystick and weapons support simultaneous touch, diagonal movement and cancellation', `
  state=fresh();state.mode='playing';state.unlocks=['torpedo'];mobileControls.sync();
  const main=mobileButton('Space'),torp=mobileButton('E');
  mobileControls.beginJoystick(touchEvent(1));mobileControls.pressButton(touchEvent(2),'Space',main);
  const together=touchKeys.has('ArrowUp')&&touchKeys.has('ArrowRight')&&touchKeys.has('Space');
  const oldX=state.player.x;update(.10);const moved=state.player.x>oldX&&state.distance>0;
  mobileControls.pressButton(touchEvent(3),'E',torp);const firing=touchKeys.has('KeyE');
  mobileControls.endButton(touchEvent(2));const released=!touchKeys.has('Space')&&touchKeys.has('ArrowUp')&&touchKeys.has('KeyE');
  mobileControls.endJoystick(touchEvent(1));mobileControls.endButton(touchEvent(3));
  together&&moved&&firing&&released&&touchKeys.size===0
 `);
 check('Mobile controls expose only unlocked campaign systems and refresh each Arcade loadout', `
  state=fresh();state.mode='playing';startRebuild();mobileControls.sync();
  const offline=mobileButton('Space').disabled&&mobileButton('E').hidden;
  state.rebuild.stage=4;state.unlocks=['torpedo','quantum'];mobileControls.sync();
  const unlocked=!mobileButton('Space').disabled&&!mobileButton('T').hidden&&!mobileButton('F').hidden&&mobileButton('Q').hidden;
  state=fresh();state.mode='playing';state.arcade={ship:'aurelian',theme:'arcade',ready:{},wave:1};mobileControls.sync();
  const assault=!mobileButton('X').hidden&&mobileButton('G').hidden;
  state.arcade={ship:'meridian',theme:'starfighter',ready:{},wave:1};mobileControls.sync();
  offline&&unlocked&&assault&&mobileButton('X').hidden&&!mobileButton('G').hidden&&mobileButton('Space').children[0].textContent==='Ion cannon'
 `);
 check('Mobile controls discard held input when paused, and do not reapply it on resume', `
  state=fresh();state.mode='playing';mobileControls.sync();mobileControls.beginJoystick(touchEvent(4));
  mobileControls.pressButton(touchEvent(5),'Space',mobileButton('Space'));
  state.mode='paused';mobileControls.sync();const released=touchKeys.size===0&&ui.gameShell.dataset.touchActive==='false';
  state.mode='playing';mobileControls.sync();released&&touchKeys.size===0&&ui.gameShell.dataset.touchActive==='true'
 `);
 check('Keyboard and touch can release the same controls independently', `
  state=fresh();state.mode='playing';mobileControls.sync();clearFlightInput();
  keys.add('ArrowUp');keys.add('Space');
  mobileControls.beginJoystick(touchEvent(8));mobileControls.pressButton(touchEvent(9),'Space',mobileButton('Space'));
  mobileControls.endJoystick(touchEvent(8));mobileControls.endButton(touchEvent(9));
  const keyboard=flightHeld('ArrowUp')&&flightHeld('Space')&&!touchKeys.size;
  mobileControls.pressButton(touchEvent(10),'Space',mobileButton('Space'));keys.clear();
  const touch=flightHeld('Space');mobileControls.endButton(touchEvent(10));
  keyboard&&touch&&!flightHeld('Space')
 `);
 check('Battle Arena touch steering targets the playfield and uses ship-specific weapon buttons', `
  dogfightMode.begin('reckoning');mobileControls.sync();
  const labels=mobileButton('Q').children[0].textContent==='Phaser array'&&!mobileButton('W').hidden&&mobileButton('T').hidden;
  dogfightMode.touchAim(touchEvent(6,500,350),'start');const target=state.dogfight.target;
  dogfightMode.touchAim(null,'end');
  mobileControls.pressButton(touchEvent(7),'Space',mobileButton('Space'));mobileControls.endButton(touchEvent(7));
  labels&&target&&Number.isFinite(target.x)&&Number.isFinite(target.y)
 `);
}


vm.runInContext(fs.readFileSync(`${__dirname}/controller.js`,'utf8'),sandbox);
sandbox.testPad=(axes=[0,0,0,0],down=[])=>({index:0,connected:true,mapping:'standard',axes,buttons:Array.from({length:17},(_,i)=>({pressed:down.includes(i),value:down.includes(i)?1:0}))});
check('Standard controller dead zone, diagonal flight and trigger use existing campaign input', `
 state=fresh();state.mode='playing';state.unlocks=['torpedo'];controllerSupport.step(testPad());
 controllerSupport.step(testPad([.1,.1,0,0]));const dead=controllerKeys.size===0;
 const oldX=state.player.x;
 controllerSupport.step(testPad([.8,-.8,0,0],[7,5]));const fired=controllerKeys.has('Space')&&controllerKeys.has('KeyE')&&state.shots.length>0;
 update(.10);const flew=state.player.x>oldX&&state.distance>0;
 controllerSupport.step(testPad());dead&&fired&&flew&&controllerKeys.size===0
`);
check('Controller disconnect and button releases do not cancel physical keyboard input', `
 state=fresh();state.mode='playing';keys.add('Space');controllerSupport.step(testPad());
 controllerSupport.step(testPad([1,0,0,0],[7]));const both=controllerKeys.has('Space')&&flightHeld('Space')&&keys.has('Space');
 controllerSupport.step(null);both&&keys.has('Space')&&controllerKeys.size===0
`);
check('Controller Start pauses and resumes without leaving weapons held', `
 state=fresh();state.mode='playing';controllerSupport.step(testPad());
 controllerSupport.step(testPad([0,0,0,0],[7]));controllerSupport.step(testPad([0,0,0,0],[7,9]));
 const paused=state.mode==='paused'&&controllerKeys.size===0;
 controllerSupport.step(testPad());controllerSupport.step(testPad([0,0,0,0],[9]));
 paused&&state.mode==='playing'&&controllerKeys.size===0
`);
check('Battle Arena controller uses independent analogue steering and aiming and releases on disconnect', `
 dogfightMode.begin('reckoning');controllerSupport.step(testPad());
 controllerSupport.step(testPad([1,0,0,-1],[7,5]));
 const run=state.dogfight,old=run.x;
 const controlled=run.controllerDrive[0]===1&&Math.abs(run.controllerAim+Math.PI/2)<1e-8&&controllerKeys.has('Space')&&controllerKeys.has('KeyQ');
 update(.2);const moved=run.x>old;
 controllerSupport.step(null);
 controlled&&moved&&!run.controllerDrive&&run.controllerAim===undefined&&controllerKeys.size===0
`);

check('Arcade every ship weapon fires from its displayed Xbox button and mode switches on input', `
 const originalGet=document.getElementById,originalCreate=document.createElement;
 const make=()=>({children:[],textContent:'',dataset:{},append(...nodes){this.children.push(...nodes)},replaceChildren(){this.children=[]},setAttribute(){}});
 const panels=make(),controls=make(),oldDataset=ui.gameShell.dataset;
 document.createElement=make;ui.gameShell.dataset={};
 document.getElementById=id=>id==='arcadePanels'?panels:id==='arcadeKeys'?controls:originalGet.call(document,id);
 let valid=true;
 const buttons={Space:[7,'RT / L3'],E:[5,'RB'],F:[6,'LT'],X:[4,'LB'],R:[2,'X'],Q:[3,'Y'],V:[1,'B'],G:[0,'A']};
 try{
  for(const ship of Object.keys(arcadeMode.fleet)){
   controllerSupport.step(null);arcadeMode.start(ship);controllerSupport.step(testPad());
   const run=state.arcade;
   for(const key of Object.keys(arcadeMode.fleet[ship].guns)){
    const [button,label]=buttons[key];controllerSupport.step(testPad());
    state.enemies=[];spawn('warden',state.player.x);Object.assign(state.enemies[0],{y:PY-180,arrival:0,hull:10000,shield:1000});
    state.player.shield=state.player.maxShield-20;
    controllerSupport.step(testPad([0,0,0,0],[button]));
    valid=valid&&run.ready[key]>state.time&&run.meters[key].label.textContent.endsWith('['+label+']');
    if(key!=='Space')valid=valid&&run.keyLabels[key].textContent===label;
   }
   controllerSupport.keyboardInput();valid=valid&&run.meters.Space.label.textContent.endsWith('[Space]')&&ui.gameShell.dataset.input==='keyboard';
   controllerSupport.step(testPad());controllerSupport.step(testPad([.8,0,0,0]));valid=valid&&run.meters.Space.label.textContent.endsWith('[RT / L3]');
   controllerSupport.step(null);valid=valid&&run.meters.Space.label.textContent.endsWith('[Space]');
  }
 }finally{document.getElementById=originalGet;document.createElement=originalCreate;ui.gameShell.dataset=oldDataset;}
 valid
`);
check('Arcade alternate fire aliases, R3 switching and View pause work without stuck holds', `
 controllerSupport.step(null);arcadeMode.start('reckoning');controllerSupport.step(testPad());
 controllerSupport.step(testPad([0,0,0,0],[10]));const alternate=controllerKeys.has('Space');
 controllerSupport.step(testPad([0,0,0,0],[7,10]));controllerSupport.step(testPad([0,0,0,0],[7]));const stillHeld=controllerKeys.has('Space');
 controllerSupport.step(testPad());const released=!controllerKeys.has('Space');
 controllerSupport.step(testPad([0,0,0,0],[11]));const switched=state.arcade.pulse;
 controllerSupport.step(testPad([0,0,0,0],[8]));const paused=state.mode==='paused'&&controllerKeys.size===0;
 controllerSupport.step(testPad());controllerSupport.step(testPad([0,0,0,0],[8]));const resumed=state.mode==='playing';
 controllerSupport.step(null);alternate&&stillHeld&&released&&switched&&paused&&resumed
`);

// Synthetic controller events exercise the menu focus/scroll logic independently
// from the canvas simulation, including repeat timing and native control events.
sandbox.Event=class{constructor(type,options){this.type=type;this.bubbles=options?.bubbles;}};
check('Controller menu navigation focuses, scrolls, adjusts settings, repeats and confirms', `
 const originalQuery=document.querySelectorAll,originalFocus=document.activeElement;
 const before={scrollHeight:ui.overlay.scrollHeight,clientHeight:ui.overlay.clientHeight,scrollBy:ui.overlay.scrollBy};
 let clicked=0,scroll=0,changes=0,inputs=0;
 const make=(tagName,extra={})=>({tagName,hidden:false,disabled:false,views:0,getClientRects(){return [1]},focus(){document.activeElement=this},scrollIntoView(){this.views++},click(){clicked++},...extra});
 const select=make('SELECT',{selectedIndex:0,options:[1,2,3],dispatchEvent(e){if(e.type==='change')changes++}});
 const range=make('INPUT',{type:'range',value:'25',stepUp(){this.value=String(+this.value+1)},stepDown(){this.value=String(+this.value-1)},dispatchEvent(e){if(e.type==='input')inputs++}});
 const button=make('BUTTON'),hidden=make('BUTTON',{hidden:true}),disabled=make('BUTTON',{disabled:true});
 document.querySelectorAll=selector=>selector.includes('#overlay')?[select,hidden,range,disabled,button]:[];
 ui.overlay.scrollHeight=1200;ui.overlay.clientHeight=400;ui.overlay.scrollBy=({top})=>scroll+=top;
 try{
  controllerSupport.step(null);state=fresh();document.activeElement=null;
  controllerSupport.step(testPad([0,0,0,0],[13]),1000);
  const first=document.activeElement===select&&select.views===1;
  controllerSupport.step(testPad([0,0,0,0],[15]),1020);
  const adjusted=select.selectedIndex===1&&changes===1;
  controllerSupport.step(testPad([0,1,0,0]),1040);
  const stick=document.activeElement===range&&range.views===1;
  controllerSupport.step(testPad([0,1,0,0]),1200);
  const noEarlyRepeat=document.activeElement===range;
  controllerSupport.step(testPad([0,1,0,0]),1400);
  const repeated=document.activeElement===button;
  controllerSupport.step(testPad([0,0,0,1]),1420);
  const scrolled=scroll>0&&document.activeElement===button;
  controllerSupport.step(testPad([0,0,0,0],[0]),1440);
  controllerSupport.step(testPad([0,0,0,0],[0]),1460);
  const confirmed=clicked===1;
  controllerSupport.step(testPad([0,0,0,0],[12]),1480);
  controllerSupport.step(testPad([0,0,0,0],[15]),1500);
  const volume=document.activeElement===range&&range.value==='26'&&inputs===1;
  first&&adjusted&&stick&&noEarlyRepeat&&repeated&&scrolled&&confirmed&&volume
 }finally{controllerSupport.step(null);document.querySelectorAll=originalQuery;document.activeElement=originalFocus;Object.assign(ui.overlay,before);}
`);
check('Controller modal navigation stays inside dialog and B cancels instead of resuming behind it', `
 const originalQuery=document.querySelectorAll,originalFocus=document.activeElement,dialog=ui.quitDialog;
 const saved={open:dialog.open,close:dialog.close};
 let result='',selectors=[];
 const button={tagName:'BUTTON',getClientRects:()=>[1],focus(){document.activeElement=this},scrollIntoView(){}};
 try{
  state=fresh();state.mode='paused';dialog.open=true;dialog.close=value=>{result=value;dialog.open=false};
  document.activeElement=null;document.querySelectorAll=s=>{selectors.push(s);return [button]};
  controllerSupport.step(null);controllerSupport.step(testPad([0,0,0,0],[13]),1000);
  const focused=document.activeElement===button&&selectors.every(s=>s.includes('#quitDialog')&&!s.includes('#overlay'));
  controllerSupport.step(testPad([0,0,0,0],[1]),1020);
  focused&&result==='stay'&&state.mode==='paused'
 }finally{controllerSupport.step(null);Object.assign(dialog,saved);document.querySelectorAll=originalQuery;document.activeElement=originalFocus;}
`);

check('Arcade rank milestones have exact increasing boundaries and a meaningful first promotion', `
 const ranks=arcadeMode.ranks;
 ranks[0].name==='Cadet'&&ranks[1].score===20000&&arcadeMode.rankAt(19999).name==='Cadet'&&
 ranks.slice(1).every((rank,i)=>rank.score>ranks[i].score&&arcadeMode.rankAt(rank.score-1)===ranks[i]&&arcadeMode.rankAt(rank.score)===rank&&arcadeMode.nextRank(rank.score-1)===rank)&&
 arcadeMode.rankAt(5000000).name==='Fleet Admiral'&&!arcadeMode.nextRank(5000000)
`);
check('Arcade promotion updates HUD and persists immediately without transferring rank to a new run or alternate theme', `
 const storage=new Map(),prior=window.localStorage;
 try{
  window.localStorage={getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)};
  ui.difficulty.value='medium';arcadeMode.start('reckoning');
  const run=state.arcade;run.score=19900;state.kills=1;
  arcadeMode.update();hud();
  const earned=run.score===20000&&run.promotion.name==='Ensign'&&run.promotion.until===state.time+5&&
   missionUI.missionTarget.textContent.includes('Ensign')&&missionUI.missionProgress.textContent.includes('30,000 pts to go')&&
   arcadeMode.bestScore('medium','reckoning')===20000&&arcadeMode.bestScore('medium','meridian')===0;
  const firstPromotion=run.promotion;state.time+=6;arcadeMode.update();const noRepeat=run.promotion===firstPromotion;
  arcadeMode.start('reckoning');hud();const newRun=state.arcade.score===0&&state.arcade.best===20000&&missionUI.missionTarget.textContent.includes('Cadet');
  arcadeMode.start('reckoning','starfighter');state.arcade.score=19900;state.kills=1;arcadeMode.update();hud();
  earned&&noRepeat&&newRun&&!state.arcade.promotion&&!missionUI.missionTarget.textContent.includes('Ensign')
 }finally{window.localStorage=prior;}
`);
check('Arcade wave-clear bonus can promote exactly at threshold and final results show current rank', `
 arcadeMode.start('meridian');state.arcade.score=49500;state.enemies=[];state.horde=null;
 arcadeMode.update();const promoted=state.arcade.score===50000&&state.arcade.promotion.name==='Lieutenant Junior Grade';
 state.mode='lost';arcadeMode.defeat();
 promoted&&ui.message.textContent.includes('Rank achieved: Lieutenant Junior Grade')
`);
