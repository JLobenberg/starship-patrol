'use strict';

// Battle Arena: Arcade flown in all directions. Waves, enemy hit points and
// scoring follow Arcade; you steer with the mouse and aim Q W E R at the pointer.
// Players see "Battle Arena"; the code, state and element ids still say "dogfight".
const dogfightMode = (() => {
 const WORLD_W=5600,WORLD_H=5200;
 // How many world units one canvas pixel shows. Higher shows more battlefield.
 const ZOOM=1.25;
 // Helm feel. Lower numbers make starts and stops longer and softer.
 const HELM_RESPONSE=2.4,HELM_SPOOL=7,ARRIVAL_EASE=1;

 // Star Trek weapon systems. All of them can fire in any direction.
 // type: beam (instant), bolt (flies), buff (protects your own ship).
 const WEAPONS={
  // Every ship's main gun: hold Space or the right button.
  cannon:{name:'Main gun',type:'bolt',color:'#ffc15e',cooldown:0.16,damage:9,shield:1.1,hull:1,speed:900,life:0.75,r:6,count:1,twin:14,look:'glow',size:9},
  phasers:{name:'Phaser array',type:'beam',color:'#ff9b42',cooldown:0.55,damage:57,shield:1.3,hull:0.8,range:560},
  heavyPhasers:{name:'Type XII phasers',type:'beam',color:'#ffad4d',cooldown:0.75,damage:84,shield:1.3,hull:0.8,range:620},
  phaserStrip:{name:'Phaser strip',type:'beam',color:'#ff9b42',cooldown:0.6,damage:39,shield:1.4,hull:0.7,range:420},
  lance:{name:'Phaser lance',type:'beam',color:'#ffd27a',cooldown:6,damage:260,shield:1,hull:1.2,range:950,width:16,pierce:true},
  tractor:{name:'Tractor beam',type:'beam',color:'#7fc8ff',cooldown:5,damage:18,shield:1,hull:1,range:520,slow:4},
  pulse:{name:'Pulse phasers',type:'bolt',color:'#ffa23c',cooldown:0.4,damage:9,shield:1.1,hull:1,speed:860,life:0.7,r:6,count:1,burst:4,twin:16,look:'glow',size:12},
  photon:{name:'Photon torpedoes',type:'bolt',color:'#ff664b',cooldown:0.9,damage:45,shield:0.6,hull:1.6,speed:520,life:2.2,r:9,count:2,spread:0.09},
  salvo:{name:'Photon salvo',type:'bolt',color:'#ff664b',cooldown:1.3,damage:40,shield:0.6,hull:1.6,speed:520,life:2.3,r:9,count:3,spread:0.11},
  broadside:{name:'Torpedo broadside',type:'bolt',color:'#ff664b',cooldown:2,damage:36,shield:0.6,hull:1.6,speed:480,life:2.4,r:9,count:6,spread:0.13},
  quantum:{name:'Quantum torpedo',type:'bolt',color:'#9cddff',cooldown:2.8,damage:150,shield:0.8,hull:1.5,speed:460,life:3.2,r:13,count:1,splash:180},
  transphasic:{name:'Transphasic torpedo',type:'bolt',color:'#c9a2ff',cooldown:4,damage:145,shield:1,hull:1.3,speed:430,life:3.2,r:13,count:1,bypass:0.6,splash:260,look:'glow',size:30},
  tricobalt:{name:'Tricobalt device',type:'bolt',color:'#ffd166',cooldown:4.5,damage:180,shield:1,hull:1.3,speed:300,life:3.6,r:16,count:1,splash:240,look:'glow',size:38},
  ablative:{name:'Ablative armor',type:'buff',color:'#c7d2dc',cooldown:18,seconds:5,cut:0.7},
  reinforce:{name:'Shield reinforcement',type:'buff',color:'#6cc8ff',cooldown:20,restore:0.3}
 };

 // Hit points sit around Arcade's 100 hull and 100 shields. armor is the share of
 // hull damage the plating stops. recharge is shields per second after a quiet spell.
 const SHIPS={
  resolute:{name:'USS Resolute',role:'Light escort',style:'Hit and run',hull:80,shield:80,armor:0.05,recharge:2.4,speed:350,accel:420,turn:3.8,size:104,radius:42,span:400,guns:['pulse','quantum','phaserStrip','ablative']},
  meridian:{name:'USS Meridian',role:'Medium cruiser',style:'Control the fight',hull:95,shield:105,armor:0.1,recharge:2,speed:280,accel:290,turn:2.8,size:122,radius:50,span:480,guns:['phasers','photon','tractor','tricobalt']},
  reckoning:{name:'USS Reckoning',role:'Flagship',style:'All-rounder',hull:100,shield:100,armor:0.1,recharge:2,speed:260,accel:255,turn:2.4,size:170,radius:58,span:662,guns:['phasers','photon','pulse','quantum']},
  aurelian:{name:'USS Aurelian',role:'Heavy cruiser',style:'Big guns',hull:115,shield:120,armor:0.15,recharge:1.8,speed:225,accel:210,turn:2,size:166,radius:60,span:366,guns:['heavyPhasers','salvo','quantum','transphasic']},
  colossus:{name:'USS Colossus',role:'Tank dreadnought',style:'Outlast them',hull:140,shield:150,armor:0.2,recharge:1.6,speed:175,accel:150,turn:1.45,size:184,radius:70,span:620,guns:['heavyPhasers','broadside','reinforce','lance']}
 };
 // Saucer centre and phaser-ring radius, in each ship's art units (bow is negative y).
 const SAUCERS={resolute:[-70,100],meridian:[-58,128],reckoning:[-188,92],aurelian:[-72,76],colossus:[-112,146]};
 const KEYS=['KeyQ','KeyW','KeyE','KeyR'];
 const loadout=run=>SHIPS[run.ship].guns[KEYS.indexOf(run.weapon)];

 // Enemy ships are Arcade's own. This sets how they fly and shoot in the open.
 const ENEMY_SCALE=1.35;
 const TORPEDO_SHIPS=new Set(['lancer','bomber','corvette','pike','mortar']);
 const BEAM_SHIPS=new Set(['cube','warden']);
 const breakTime=3;

 // Salvage left by destroyed ships. apply() receives the boost as a fraction.
 // A rare drop counts twice.
 const LOOT={
  phasers:{name:'Phaser arrays',effect:'phaser damage',step:15,color:'#ff9b42',
   apply:(run,part)=>{run.mods.phaser+=part;}},
  warheads:{name:'Torpedo warheads',effect:'torpedo damage',step:15,color:'#ff664b',
   apply:(run,part)=>{run.mods.torpedo+=part;}},
  capacitors:{name:'Weapon capacitors',effect:'faster recharge',step:7,color:'#d2a2ff',
   apply:(run,part)=>{run.mods.cool=Math.max(0.55,run.mods.cool*(1-part));}},
  emitters:{name:'Shield emitters',effect:'shield strength',step:10,color:'#6cc8ff',
   apply:(run,part)=>{const extra=Math.round(SHIPS[run.ship].shield*part);state.player.maxShield+=extra;state.player.shield+=extra;}},
  plating:{name:'Ablative plating',effect:'armor',step:4,color:'#c7d2dc',
   apply:(run,part)=>{run.mods.armor+=part;}},
  engines:{name:'Impulse engines',effect:'speed',step:8,color:'#6bf49d',
   apply:(run,part)=>{run.mods.speed=Math.min(1.5,run.mods.speed+part);}},
  repair:{name:'Damage control',effect:'hull repaired',step:25,color:'#ffd166',consumed:true,
   apply:(run,part)=>{const p=state.player;p.hull=Math.min(p.maxHull,p.hull+p.maxHull*part);}}
 };

 const mouse={x:750,y:712,left:false,right:false};
 const held=new Set();
 const sprites=new Map();
 const arrowArt=typeof Image==='function'?new Image():null;
 if(arrowArt){
  arrowArt.addEventListener('load',()=>{if(typeof requestGameFrame==='function')requestGameFrame();});
  arrowArt.src='assets/player-flagship.png';
 }
 let stars=null;

 const clamp=(v,low,high)=>Math.max(low,Math.min(high,v));
 const turnToward=(from,to,step)=>{
  const gap=Math.atan2(Math.sin(to-from),Math.cos(to-from));
  return from+clamp(gap,-step,step);
 };
 const releaseControls=()=>{mouse.left=false;mouse.right=false;held.clear();};

 // ---- Federation ship art, built from the painted originals ----

 function piece(c,art,[sx,sy,sw,sh],x,y,w,h,round=false,angle=0){
  c.save();c.translate(x,y);c.rotate(angle);
  if(round){c.beginPath();c.ellipse(0,0,w/2,h/2,0,0,Math.PI*2);c.clip();}
  c.shadowColor='#000c';c.shadowBlur=round?0:10;c.shadowOffsetY=round?0:5;
  c.drawImage(art,sx,sy,sw,sh,-w/2,-h/2,w,h);
  c.restore();
 }
 function light(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
 }

 function shipSprite(id){
  if(sprites.has(id))return sprites.get(id);
  if(id==='aurelian'?!arrowArt?.naturalWidth:!flagshipArt?.naturalWidth||!shipAtlas?.naturalWidth)return null;
  const sheet=document.createElement('canvas');sheet.width=500;sheet.height=680;
  const c=sheet.getContext('2d');c.translate(250,340);
  // Source rectangles in flagship-cruiser.png.
  const saucer=[124,0,638,770],nacelleL=[158,915,90,862],nacelleR=[638,915,90,862],hull=[232,740,420,475];
  // Source rectangles in the Federation cell of ship-atlas.png.
  const disc=[134,14,358,348],discNacelleL=[166,325,52,287],discNacelleR=[414,325,52,287],discHull=[212,300,204,255];
  if(id==='resolute'){
   piece(c,flagshipArt,nacelleL,-106,48,44,235);piece(c,flagshipArt,nacelleR,106,48,44,235);
   piece(c,shipAtlas,discHull,0,62,215,225);
   piece(c,shipAtlas,disc,0,-70,258,232,true);
   light(c,0,-176,26,'#ffb26bcc');
  }else if(id==='meridian'){
   piece(c,shipAtlas,discNacelleL,-138,100,58,300);piece(c,shipAtlas,discNacelleR,138,100,58,300);
   piece(c,flagshipArt,nacelleL,0,128,34,300,false,Math.PI/2);
   piece(c,shipAtlas,disc,0,-58,338,328,true);
   piece(c,shipAtlas,discHull,0,112,150,150);
   light(c,0,132,30,'#ff7a5ac0');light(c,-150,128,16,'#8fd2ffcc');light(c,150,128,16,'#8fd2ffcc');
  }else if(id==='reckoning'){
   // Mirrored as in the campaign, which keeps the red beacon to port.
   c.save();c.scale(-1,1);piece(c,flagshipArt,[0,0,885,1777],0,0,330,662);c.restore();
  }else if(id==='aurelian'){
   piece(c,arrowArt,[0,0,218,366],0,0,218,366);
  }else{
   piece(c,flagshipArt,nacelleL,-168,78,66,430);piece(c,flagshipArt,nacelleR,168,78,66,430);
   piece(c,shipAtlas,discNacelleL,-90,-10,42,250);piece(c,shipAtlas,discNacelleR,90,-10,42,250);
   piece(c,flagshipArt,hull,0,78,385,340);
   piece(c,flagshipArt,saucer,0,-112,382,388,true);
   piece(c,flagshipArt,nacelleL,0,135,62,345);
   light(c,0,-250,30,'#ff9b42cc');
  }
  sprites.set(id,sheet);
  return sheet;
 }

 function paintFederation(c,id,x,y,heading,scale=1){
  const ship=SHIPS[id];
  if(typeof retroGraphics==='function'&&retroGraphics()){c.save();c.translate(x,y);c.rotate(heading+Math.PI/2);paintRetroShip(c,id,ship.size*scale);c.restore();return true;}
  const sheet=shipSprite(id);
  c.save();c.translate(x,y);c.rotate(heading+Math.PI/2);
  const k=ship.size/ship.span*scale;
  if(sheet){if(typeof drawSharpSprite==='function')drawSharpSprite(c,sheet,-250*k,-340*k,500*k,680*k);else c.drawImage(sheet,-250*k,-340*k,500*k,680*k);}
  c.restore();
  return Boolean(sheet);
 }

 // ---- Setup ----

 function closePicker(){
  const list=document.getElementById('dogfightShips');
  if(!list)return;
  list.remove();
  const panel=document.getElementById('howToPlay');
  if(panel)document.getElementById('gameModeField').after(panel);
  return true;
 }

 function menu(){
  wire();
  dialoguePlayer?.stop();enableAudio();keys.clear();releaseControls();
  state=fresh(ui.difficulty.value);
  overlay('Battle Arena','Choose your ship.','Five ships, each with its own strengths and weapons.','');
  ui.start.hidden=true;
  showShipPicker(begin);
  hud();
 }

 function portraitUrl(id){return 'assets/ship-portrait-'+id+'.webp';}

 function showShipPicker(onSelect,{showLoadout=true,describe,theme}={}){
  const list=document.createElement('div');
  list.id='dogfightShips';
  if(theme==='starfighter')list.className='starfighter-picker';
  const roster=theme==='starfighter'?Object.fromEntries(starfighterMode.ids.map(id=>[id,{...SHIPS[id],...starfighterMode.ships[id]}])):SHIPS;
  for(const [id,ship] of Object.entries(roster)){
   const button=document.createElement('button');button.type='button';button.dataset.ship=id;
   const hasArt=theme!=='starfighter'||Boolean(starfighterMode.url(id));
   const art=document.createElement(hasArt?'img':'canvas');
   art.className='ship-card-portrait'+(theme==='starfighter'?' starfighter-card':'');art.width=960;art.height=540;art.alt='';
   if(hasArt){art.decoding='async';art.src=theme==='starfighter'?starfighterMode.url(id):portraitUrl(id);}
   else{art.width=240;art.height=135;starfighterMode.paint(art.getContext('2d'),id,120,67,104);}
   art.onerror=()=>{
    const fallback=document.createElement('canvas');fallback.width=150;fallback.height=190;
    art.replaceWith(fallback);
    const c=fallback.getContext('2d');
    const paintPreview=()=>theme==='starfighter'?starfighterMode.paint(c,id,75,95,140):paintFederation(c,id,75,95,-Math.PI/2,170/ship.size*(ship.span/660));
    if(!paintPreview()){
     for(const image of [flagshipArt,shipAtlas,arrowArt]){
      if(!image?.naturalWidth)image?.addEventListener('load',paintPreview,{once:true});
     }
    }
   };
   const name=document.createElement('strong');name.textContent=theme==='starfighter'?starfighterMode.ships[id].name:ship.name;
   const role=document.createElement('b');role.textContent=showLoadout?`${ship.role} · ${ship.style}`:ship.role;
   const stats=document.createElement('span');stats.textContent=`Speed ${ship.speed} · Shields ${ship.shield} · Hull ${ship.hull} · Armor ${Math.round(ship.armor*100)}%`;
   button.append(art,name,role,stats);
   if(!hasArt){const pending=document.createElement('span');pending.textContent='Temporary sprite';button.append(pending);}
   if(showLoadout){
    const guns=document.createElement('span');
    guns.textContent=ship.guns.map((gun,i)=>`${KEYS[i].slice(-1)} ${WEAPONS[gun].name}`).join('\n');
    guns.style.whiteSpace='pre-line';button.append(guns);
   }
   describe?.(id,button,role);
   button.onclick=()=>onSelect(id);
   list.append(button);
  }
  // Instructions sit above the ships, so they are read before launching.
  const panel=document.getElementById('howToPlay');
  if(panel)ui.message.after(panel,list);else ui.message.after(list);
 }

 function begin(id){
  const ship=SHIPS[id];
  closePicker();
  configureBattlefield();
  state=fresh(ui.difficulty.value);
  state.mode='playing';
  Object.assign(state.player,{hull:ship.hull,maxHull:ship.hull,shield:ship.shield,maxShield:ship.shield,lastHit:-10,impacts:[]});
  state.dogfight={
   ship:id,x:WORLD_W/2,y:WORLD_H*0.72,vx:0,vy:0,ax:0,ay:0,heading:-Math.PI/2,target:null,
   weapon:'KeyQ',ready:{KeyQ:0,KeyW:0,KeyE:0,KeyR:0,cannon:0},
   wave:0,cleared:0,score:0,best:bestScore(),nextWaveAt:1.2,foes:[],shots:[],beams:[],charges:[],blasts:[],loot:[],gear:{},
   mods:{phaser:1,torpedo:1,cool:1,armor:0,speed:1},destroyed:0,camX:0,camY:0
  };
  followCamera(state.dogfight);
  ui.overlay.hidden=true;
  canvas.focus({preventScroll:true});
  previousFrame=null;
  hud();requestGameFrame();
 }

 // Arcade builds the ship, so hit points, shields and damage match it exactly.
 function enemySpec(type,wave){
  spawn(type,W/2,Math.min(wave,encounters.length));
  const e=state.enemies.pop();
  const speed=100+e.speed*1.1,heavy=BEAM_SHIPS.has(type);
  const gun={every:e.interval,damage:e.damage};
  const guns=heavy?{beam:{every:e.interval,damage:e.damage},torpedo:{every:e.interval*1.6,damage:e.damage}}
   :TORPEDO_SHIPS.has(type)?{torpedo:gun}:{bolt:{...gun,burst:1}};
  return {name:e.name??type[0].toUpperCase()+type.slice(1),hull:e.hp,shield:e.maxShield+(e.maxSecondaryShield??0),
   radius:e.r*ENEMY_SCALE,speed,accel:speed*1.2,turn:clamp(80/e.r,0.7,3),range:heavy?420:TORPEDO_SHIPS.has(type)?400:300,
   recharge:e.shieldRecharge,guns};
 }

 function addFoe(run,type,angle,delay){
  const spec=enemySpec(type,run.wave);
  const x=clamp(run.x+Math.cos(angle)*1100,150,WORLD_W-150);
  let y=run.y+Math.sin(angle)*1100;
  if(y<150)y=run.y+1100;
  run.foes.push({
   type,spec,x,y:clamp(y,150,WORLD_H-150),vx:0,vy:0,arrival:state.time+delay,
   heading:Math.atan2(run.y-y,run.x-x),
   hull:spec.hull,maxHull:spec.hull,shield:spec.shield,maxShield:spec.shield,
   lastHit:-10,impacts:[],orbit:run.foes.length%2?1:-1,swapAt:state.time+5+delay,
   ready:{bolt:state.time+delay+1.5,torpedo:state.time+delay+2.5,beam:state.time+delay+3},charge:null,queued:0,queuedAt:0
  });
 }

 // Same waves as Arcade: its formations and counts, a Borg cube every fifth.
 function launchWave(run){
  run.wave++;run.nextWaveAt=null;
  const borg=run.wave%5===0;
  const formation=arcadeMode.formations[(run.wave-1)%arcadeMode.formations.length];
  const count=Math.min(11,5+Math.floor((run.wave-1)/2)),opening=Math.min(5,count);
  // They close in from all round, the first group ahead of you.
  const bearing=-Math.PI/2+(Math.random()-0.5);
  for(let slot=0;slot<count;slot++){
   let type=formation[slot%formation.length];
   if(borg)type=slot===2?'cube':slot%2===0?'sphere':type;
   const late=slot>=opening;
   const angle=bearing+(late?Math.PI:0)+((late?slot-opening:slot)-2)*0.45;
   addFoe(run,type,angle,late?5+(slot-opening)*0.9:slot*0.2);
  }
  state.notice={text:borg?`WAVE ${run.wave} / BORG ASSAULT`:`WAVE ${run.wave}`,until:state.time+2.5};
 }

 const bestKey=()=>'starship-patrol.arena-best.'+state.difficulty;
 function bestScore(){
  try{const stored=Number(window.localStorage.getItem(bestKey()));return Number.isSafeInteger(stored)&&stored>=0?stored:0;}
  catch{return 0;}
 }
 function saveBest(run){
  if(run.score<=run.best)return;
  run.best=run.score;
  try{window.localStorage.setItem(bestKey(),String(run.best));}catch{}
 }

 // ---- Loot ----

 function dropLoot(run,foe){
  const count=foe.type==='cube'?3:Math.random()<0.3?1:0;
  const kinds=Object.keys(LOOT);
  for(let i=0;i<count;i++)run.loot.push({
   kind:kinds[Math.floor(Math.random()*kinds.length)],rare:Math.random()<0.18,
   x:foe.x+(i-(count-1)/2)*70,y:foe.y
  });
 }

 function takeLoot(run,item){
  const spec=LOOT[item.kind],levels=item.rare?2:1,amount=spec.step*levels;
  spec.apply(run,amount/100);
  if(!spec.consumed)run.gear[item.kind]=(run.gear[item.kind]??0)+levels;
  state.notice={text:`${item.rare?'RARE ':''}${spec.name.toUpperCase()} / +${amount}% ${spec.effect.toUpperCase()}`,until:state.time+2.5};
  tone('pickup');
 }

 const upgradeCount=run=>Object.values(run.gear).reduce((sum,level)=>sum+level,0);

 // Salvage is drawn in once the ship is close.
 function collectLoot(run,dt){
  const reach=SHIPS[run.ship].radius+28;
  for(const item of run.loot){
   const dx=run.x-item.x,dy=run.y-item.y,distance=Math.hypot(dx,dy);
   if(distance<reach){item.taken=true;takeLoot(run,item);}
   else if(distance<230){const step=Math.min(distance,430*dt);item.x+=dx/distance*step;item.y+=dy/distance*step;}
  }
  run.loot=run.loot.filter(item=>!item.taken);
 }

 // ---- Simulation ----

 function followCamera(run){
  run.camX=clamp(run.x-W*ZOOM/2,0,WORLD_W-W*ZOOM);
  run.camY=clamp(run.y-H*ZOOM/2,0,WORLD_H-H*ZOOM);
 }

 // Ease the velocity toward a wanted one, never changing faster than the engines allow.
 function thrust(body,wantX,wantY,accel,dt){
  const dx=wantX-body.vx,dy=wantY-body.vy,gap=Math.hypot(dx,dy),step=accel*dt;
  if(gap<=step){body.vx=wantX;body.vy=wantY;}
  else{body.vx+=dx/gap*step;body.vy+=dy/gap*step;}
  move(body,dt);
 }

 function move(body,dt){
  body.x=clamp(body.x+body.vx*dt,60,WORLD_W-60);
  body.y=clamp(body.y+body.vy*dt,60,WORLD_H-60);
 }

 // Your helm follows an S-curve: thrust builds up and dies away instead of
 // switching on and off, so starts and stops are rounded.
 function steer(run,wantX,wantY,accel,dt){
  let pushX=(wantX-run.vx)*HELM_RESPONSE,pushY=(wantY-run.vy)*HELM_RESPONSE;
  const push=Math.hypot(pushX,pushY);
  if(push>accel){pushX*=accel/push;pushY*=accel/push;}
  const blend=1-Math.exp(-HELM_SPOOL*dt);
  run.ax+=(pushX-run.ax)*blend;run.ay+=(pushY-run.ay)*blend;
  run.vx+=run.ax*dt;run.vy+=run.ay*dt;
  move(run,dt);
 }

 function flyPlayer(run,dt){
  const ship=SHIPS[run.ship];
  if(run.controllerDrive){
   const [x,y]=run.controllerDrive,top=ship.speed*run.mods.speed;
   if(Math.hypot(x,y)>.02){const course=Math.atan2(y,x);run.heading=turnToward(run.heading,course,ship.turn*dt);}
   steer(run,x*top,y*top,ship.accel*run.mods.speed,dt);return;
  }
  if(mouse.left)run.target={x:run.camX+mouse.x,y:run.camY+mouse.y};
  let wantX=0,wantY=0;
  if(run.target){
   const dx=run.target.x-run.x,dy=run.target.y-run.y,distance=Math.hypot(dx,dy);
   if(distance>4){
    // Holding the button keeps full power on. A released order eases down onto the mark.
    const top=ship.speed*run.mods.speed,pull=ship.accel*run.mods.speed;
    const speed=mouse.left?Math.min(top,distance*4):Math.min(top,Math.sqrt(pull*distance),distance*ARRIVAL_EASE);
    wantX=dx/distance*speed;wantY=dy/distance*speed;
    if(distance>24){
     // The bow also swings in gently as it comes onto the new heading.
     const course=Math.atan2(dy,dx),gap=Math.abs(Math.atan2(Math.sin(course-run.heading),Math.cos(course-run.heading)));
     run.heading=turnToward(run.heading,course,Math.min(ship.turn,0.15+gap*3)*dt);
    }
   }else if(!mouse.left&&Math.hypot(run.vx,run.vy)<20)run.target=null;
  }
  steer(run,wantX,wantY,ship.accel*run.mods.speed,dt);
 }

 // Every weapon fires wherever the mouse points, whichever way the ship is heading.
 function aimAngle(run){
  return run.controllerAim??Math.atan2(run.camY+mouse.y-run.y,run.camX+mouse.x-run.x);
 }

 // World position of the saucer centre, and the ring the phaser strip runs on.
 function saucer(run){
  const ship=SHIPS[run.ship],k=ship.size/ship.span,[middle,ring]=SAUCERS[run.ship];
  return {x:run.x-Math.cos(run.heading)*middle*k,y:run.y-Math.sin(run.heading)*middle*k,r:ring*k};
 }
 function emitter(run,angle){
  const dish=saucer(run);
  return {x:dish.x+Math.cos(angle)*dish.r,y:dish.y+Math.sin(angle)*dish.r};
 }

 function discharge(run,charge){
  const weapon=WEAPONS[charge.id],angle=aimAngle(run),from=emitter(run,angle);
  let length=weapon.range;
  const struck=[];
  for(const foe of arrived(run)){
   const at=beamHit(from.x,from.y,angle,weapon.range,foe,foe.spec.radius+(weapon.width??0));
   if(at===null)continue;
   if(weapon.pierce)struck.push([foe,at]);
   else if(at<length){length=at;struck[0]=[foe,at];}
  }
  const point=at=>[from.x+Math.cos(angle)*at,from.y+Math.sin(angle)*at];
  const [endX,endY]=point(length);
  run.beams.push({side:'player',kind:'targetPhaser',angle,x:from.x,y:from.y,endX,endY,life:0.34,duration:0.34,color:weapon.color,width:weapon.width?2.4:1,plain:Boolean(weapon.slow||weapon.width)});
  for(const [foe,at] of struck){
   if(weapon.slow)foe.slowUntil=state.time+weapon.slow;
   hitFoe(run,foe,weapon.damage*run.mods.phaser,weapon,...point(at));
  }
  tone(weapon.pierce?'lance':'phaserForward');
 }

 // As in the campaign's forward phaser: light runs round both sides of the
 // array and meets where the beam will leave.
 function paintCharge(run,charge){
  const dish=saucer(run),angle=aimAngle(run);
  const travel=clamp((state.time-charge.start)/(charge.until-charge.start),0,1);
  ctx.save();ctx.globalCompositeOperation='lighter';
  for(const side of [-1,1])for(let i=8;i>=0;i--){
   const phase=travel-i*0.05;
   if(phase<0)continue;
   const a=angle+side*Math.PI*0.75*(1-phase);
   ctx.globalAlpha=1-i/9;
   light(ctx,dish.x+Math.cos(a)*dish.r,dish.y+Math.sin(a)*dish.r,i===0?9:5,'#ffb745ff');
  }
  ctx.restore();
 }

 function beamHit(x,y,angle,range,target,radius){
  const dx=target.x-x,dy=target.y-y,along=dx*Math.cos(angle)+dy*Math.sin(angle);
  const across=Math.abs(dy*Math.cos(angle)-dx*Math.sin(angle));
  return along>0&&along-radius<=range&&across<=radius?Math.max(0,along-radius*0.8):null;
 }

 function useDefense(run,weapon){
  if(weapon.restore){
   const p=state.player;
   p.shield=Math.min(p.maxShield,p.shield+p.maxShield*weapon.restore);
  }else run.armoredUntil=state.time+weapon.seconds;
  state.notice={text:weapon.name.toUpperCase(),until:state.time+2};
  tone('pickup');
 }

 function launchBolts(run,id,weapon){
  const angle=aimAngle(run),origin=emitter(run,angle);
  const rapid=id==='pulse'||id==='cannon';
  const boost=rapid?run.mods.phaser:run.mods.torpedo;
  const side=Math.round(state.time/weapon.cooldown)%2?1:-1,shift=(weapon.twin??0)*side;
  // A burst is a short string of bolts, one behind the other, from alternating emitters.
  // Otherwise the shots fan out side by side.
  const total=weapon.burst??weapon.count;
  for(let i=0;i<total;i++){
   const heading=angle+(weapon.burst?0:(i-(total-1)/2)*(weapon.spread??0));
   const lag=weapon.burst?i*38:0,offset=weapon.burst&&i%2?-shift:shift;
   run.shots.push({
    side:'player',kind:'torpedo',quantum:id==='quantum',
    x:origin.x-Math.sin(angle)*offset-Math.cos(angle)*lag,
    y:origin.y+Math.cos(angle)*offset-Math.sin(angle)*lag,
    vx:Math.cos(heading)*weapon.speed,vy:Math.sin(heading)*weapon.speed,
    damage:weapon.damage*boost,shield:weapon.shield,hull:weapon.hull,
    life:weapon.life,r:weapon.r,bypass:weapon.bypass,splash:weapon.splash,
    look:weapon.look,size:weapon.size,color:weapon.color,rapid
   });
  }
  tone(rapid?'playerDisruptor':['quantum','transphasic','tricobalt'].includes(id)?'quantum':'torpedo');
 }

 function fire(run){
  const id=loadout(run),weapon=WEAPONS[id];
  if(state.time<run.ready[run.weapon])return;
  run.ready[run.weapon]=state.time+weapon.cooldown*run.mods.cool;
  if(weapon.type==='buff')useDefense(run,weapon);
  else if(weapon.type==='bolt')launchBolts(run,id,weapon);
  // The array lights before a beam fires; the lance takes longer to build.
  else run.charges.push({id,start:state.time,until:state.time+(weapon.pierce?0.45:0.14)});
 }

 // Holding a key keeps that weapon firing as soon as it is ready. Defences
 // are left to a fresh press so they are not wasted.
 function autoFire(run){
  KEYS.forEach((code,i)=>{
   if((!held.has(code)&&!controllerKeys.has(code))||WEAPONS[SHIPS[run.ship].guns[i]].type==='buff')return;
   run.weapon=code;fire(run);
  });
  if((held.has('Space')||controllerKeys.has('Space')||mouse.right)&&state.time>=run.ready.cannon){
   run.ready.cannon=state.time+WEAPONS.cannon.cooldown*run.mods.cool;
   launchBolts(run,'cannon',WEAPONS.cannon);
  }
 }

 function strike(target,amount,shieldRate,hullRate){
  target.lastHit=state.time;
  if(target.shield>0){
   const onShield=amount*shieldRate;
   if(onShield<=target.shield){target.shield-=onShield;return false;}
   amount*=1-target.shield/onShield;target.shield=0;
  }
  target.hull=Math.max(0,target.hull-amount*hullRate);
  return true;
 }
 function addImpact(list,target,x,y){
  list.push({angle:Math.atan2(y-target.y,x-target.x),life:0.55});
  if(list.length>6)list.shift();
 }

 function hitFoe(run,foe,amount,weapon,x,y){
  // Transphasic warheads put part of their yield straight through the shields.
  const through=weapon.bypass??0;
  let breached=strike(foe,amount*(1-through),weapon.shield,weapon.hull);
  if(through){foe.hull=Math.max(0,foe.hull-amount*through*weapon.hull);breached=true;}
  addImpact(foe.impacts,foe,x,y);
  if(breached){burst(x,y,'#ffb26b',4);tone('enemyHull');}else tone('enemyShield');
  if(foe.hull<=0&&run.foes.includes(foe)){
   run.foes.splice(run.foes.indexOf(foe),1);
   run.destroyed++;state.kills++;run.score+=100+20*(run.wave-1);
   dropLoot(run,foe);
   run.blasts.push({x:foe.x,y:foe.y,age:0});
   burst(foe.x,foe.y,'#ffbf79',70);tone('torpedoImpact');
  }
 }

 // As in Arcade: a brief grace after each hit and a ceiling on any single one.
 function hitPlayer(run,amount,x,y){
  const p=state.player,rules=difficultyRules();
  if(state.time-(p.lastDamageAt??-Infinity)<rules.hitGrace)return;
  p.lastDamageAt=state.time;
  const guard=run.armoredUntil>state.time?1-WEAPONS.ablative.cut:1;
  const breached=strike(p,Math.min(amount,rules.maxHit)*guard,1,1-Math.min(0.65,SHIPS[run.ship].armor+run.mods.armor));
  addImpact(p.impacts,run,x,y);
  tone(breached?'playerHull':'hit');
  if(breached)burst(x,y,'#ff9a6a',5);
  if(p.hull<=0&&state.mode==='playing'){
   state.mode='dying';state.deathTimer=0;releaseControls();
   run.blasts.push({x:run.x,y:run.y,age:0});
   burst(run.x,run.y,'#ffbf79',120);tone('torpedoImpact');
  }
 }

 function flyFoe(run,foe,dt){
  const spec=foe.spec;
  const dx=run.x-foe.x,dy=run.y-foe.y,distance=Math.hypot(dx,dy)||1,bearing=Math.atan2(dy,dx);
  const drag=foe.slowUntil>state.time?0.35:1;
  if(state.time>foe.swapAt){foe.orbit*=-1;foe.swapAt=state.time+4+Math.random()*5;}
  // Close when far, circle at gun range, pull away when crowded.
  let course=bearing;
  if(distance<spec.range*0.55)course=bearing+Math.PI-foe.orbit*0.7;
  else if(distance<spec.range*1.15)course=bearing+foe.orbit*1.35;
  let wantX=Math.cos(course)*spec.speed,wantY=Math.sin(course)*spec.speed;
  for(const other of run.foes){
   if(other===foe)continue;
   const gapX=foe.x-other.x,gapY=foe.y-other.y,gap=Math.hypot(gapX,gapY)||1,room=spec.radius+other.spec.radius+60;
   if(gap<room){wantX+=gapX/gap*spec.speed;wantY+=gapY/gap*spec.speed;}
  }
  // Turn back from the arena edge before hitting it.
  if(foe.x<220)wantX+=spec.speed;if(foe.x>WORLD_W-220)wantX-=spec.speed;
  if(foe.y<220)wantY+=spec.speed;if(foe.y>WORLD_H-220)wantY-=spec.speed;
  thrust(foe,wantX*drag,wantY*drag,spec.accel,dt);
  const facing=Math.hypot(foe.vx,foe.vy)>20?Math.atan2(foe.vy,foe.vx):bearing;
  foe.heading=turnToward(foe.heading,distance<spec.range*1.3?bearing:facing,spec.turn*drag*dt);
  armFoe(run,foe,spec,distance,bearing);
 }

 function armFoe(run,foe,spec,distance,bearing){
  const lead=Math.atan2(run.y+run.vy*0.3-foe.y,run.x+run.vx*0.3-foe.x);
  const off=Math.abs(Math.atan2(Math.sin(bearing-foe.heading),Math.cos(bearing-foe.heading)));
  const muzzle=angle=>({x:foe.x+Math.cos(angle)*spec.radius*0.8,y:foe.y+Math.sin(angle)*spec.radius*0.8});
  const {bolt,torpedo,beam}=spec.guns;
  if(bolt&&state.time>=foe.ready.bolt&&distance<620&&off<0.7){foe.ready.bolt=state.time+bolt.every;foe.queued=bolt.burst;}
  if(bolt&&foe.queued>0&&state.time>=foe.queuedAt){
   foe.queued--;foe.queuedAt=state.time+0.13;
   const at=muzzle(foe.heading);
   run.shots.push({side:'enemy',kind:'disruptor',x:at.x,y:at.y,vx:Math.cos(lead)*430,vy:Math.sin(lead)*430,damage:bolt.damage,life:2,r:6});
   tone('enemyBolt');
  }
  if(torpedo&&state.time>=foe.ready.torpedo&&distance<760&&off<1){
   foe.ready.torpedo=state.time+torpedo.every;
   const at=muzzle(foe.heading);
   run.shots.push({side:'enemy',kind:'torpedo',x:at.x,y:at.y,vx:Math.cos(lead)*300,vy:Math.sin(lead)*300,damage:torpedo.damage,life:3.2,seek:0.9,r:10});
   tone('enemyPlasma');
  }
  if(beam&&!foe.charge&&state.time>=foe.ready.beam&&distance<600){
   foe.charge={age:0,angle:lead};tone('enemyCharge');
  }
 }

 // Beams warn first: the line follows you, locks, then fires.
 function updateCharge(run,foe,dt){
  if(!foe.charge)return;
  const charge=foe.charge,spec=foe.spec;
  charge.age+=dt;
  if(charge.age<0.6)charge.angle=Math.atan2(run.y-foe.y,run.x-foe.x);
  if(charge.age<1.05)return;
  foe.charge=null;foe.ready.beam=state.time+spec.guns.beam.every;
  const at=beamHit(foe.x,foe.y,charge.angle,680,run,SHIPS[run.ship].radius);
  const length=at??680;
  const endX=foe.x+Math.cos(charge.angle)*length,endY=foe.y+Math.sin(charge.angle)*length;
  run.beams.push({side:'enemy',x:foe.x,y:foe.y,endX,endY,life:0.3,duration:0.3});
  tone(foe.type==='cube'?'borgBeam':'enemyBeam');
  if(at!==null)hitPlayer(run,spec.guns.beam.damage,endX,endY);
 }

 function moveShots(run,dt){
  for(const s of run.shots){
   // Enemy torpedoes turn toward you. Yours fly straight.
   if(s.seek&&Math.hypot(run.x-s.x,run.y-s.y)<520){
    const speed=Math.hypot(s.vx,s.vy),angle=turnToward(Math.atan2(s.vy,s.vx),Math.atan2(run.y-s.y,run.x-s.x),s.seek*dt);
    s.vx=Math.cos(angle)*speed;s.vy=Math.sin(angle)*speed;
   }
   s.x+=s.vx*dt;s.y+=s.vy*dt;s.life-=dt;
   if(s.life<=0)continue;
   if(s.side==='enemy'){
    if(Math.hypot(s.x-run.x,s.y-run.y)<SHIPS[run.ship].radius+s.r){s.life=0;hitPlayer(run,s.damage,s.x,s.y);}
   }else{
    const foe=arrived(run).find(f=>Math.hypot(s.x-f.x,s.y-f.y)<f.spec.radius+s.r);
    if(foe){
     s.life=0;
     // Area-effect warheads also catch ships near the impact.
     const near=s.splash?arrived(run).filter(f=>f!==foe&&Math.hypot(s.x-f.x,s.y-f.y)<s.splash):[];
     hitFoe(run,foe,s.damage,s,s.x,s.y);
     for(const other of near){
      const amount=s.quantum?s.damage*.70*(1-Math.hypot(s.x-other.x,s.y-other.y)/s.splash):s.damage*.5;
      hitFoe(run,other,amount,s,other.x,other.y);
     }
     if(s.splash)run.blasts.push({x:s.x,y:s.y,age:0});
     if(!s.rapid)tone('torpedoImpact');
    }
   }
   if(state.mode!=='playing')break;
  }
  run.shots=run.shots.filter(s=>s.life>0);
 }

 const arrived=run=>run.foes.filter(foe=>state.time>=foe.arrival);

 function fade(run,dt){
  for(const v of state.particles){v.x+=v.vx*dt;v.y+=v.vy*dt;v.life-=dt;}
  state.particles=state.particles.filter(v=>v.life>0);
  for(const beam of run.beams)beam.life-=dt;
  run.beams=run.beams.filter(beam=>beam.life>0);
  for(const blast of run.blasts)blast.age+=dt;
  run.blasts=run.blasts.filter(blast=>blast.age<1.4);
  for(const body of [state.player,...run.foes]){
   for(const impact of body.impacts)impact.life-=dt;
   body.impacts=body.impacts.filter(impact=>impact.life>0);
  }
 }

 function update(dt,syncHud=true){
  const run=state.dogfight;
  if(state.mode==='dying'){
   state.time+=dt;state.deathTimer+=dt;fade(run,dt);
   if(state.deathTimer>=1.6){
    state.mode='lost';
    saveBest(run);
    overlay('Battle Arena results','Ship lost',`${SHIPS[run.ship].name} · Waves cleared ${run.cleared} · Score ${run.score.toLocaleString()} · Best ${run.best.toLocaleString()} · Upgrades ${upgradeCount(run)}`,'Fly again');
    hud();
   }
   return;
  }
  if(state.mode!=='playing')return;
  state.time+=dt;
  flyPlayer(run,dt);
  followCamera(run);
  autoFire(run);
  collectLoot(run,dt);
  for(const charge of run.charges)if(state.time>=charge.until){charge.done=true;discharge(run,charge);}
  run.charges=run.charges.filter(charge=>!charge.done);
  // A beam stays anchored to the array while the ship moves.
  for(const beam of run.beams)if(beam.side==='player')Object.assign(beam,emitter(run,beam.angle));
  const p=state.player;
  if(state.time-p.lastHit>SHIELD_DELAY)p.shield=Math.min(p.maxShield,p.shield+SHIPS[run.ship].recharge*dt);
  for(const foe of arrived(run)){
   flyFoe(run,foe,dt);
   updateCharge(run,foe,dt);
   const recharge=foe.spec.recharge;
   if(recharge&&foe.shield>0&&foe.shield<foe.maxShield)foe.shield=Math.min(foe.maxShield,foe.shield+enemyShieldRecovery(foe.maxShield,foe.lastHit,dt,recharge));
   if(state.mode!=='playing')break;
  }
  if(state.mode==='playing')moveShots(run,dt);
  fade(run,dt);
  if(state.mode==='playing'&&!run.foes.length){
   if(run.nextWaveAt===null){
    run.cleared++;run.score+=500;saveBest(run);
    run.nextWaveAt=state.time+breakTime;
    run.shots=run.shots.filter(s=>s.side==='player');
    p.hull=Math.min(p.maxHull,p.hull+8);p.shield=Math.min(p.maxShield,p.shield+18);
    state.notice={text:'WAVE CLEARED / HULL AND SHIELDS PATCHED',until:run.nextWaveAt};
   }else if(state.time>=run.nextWaveAt)launchWave(run);
  }
  if(syncHud)hud();
 }

 // ---- Drawing ----

 function paintStars(run){
  if(!stars)stars=Array.from({length:150},(_,i)=>({x:(i*397.3)%W,y:(i*911.7)%H,depth:0.25+(i%5)*0.14}));
  ctx.fillStyle='#cfe2ee';
  for(const star of stars){
   const x=((star.x-run.camX*star.depth)%W+W)%W,y=((star.y-run.camY*star.depth)%H+H)%H;
   ctx.globalAlpha=0.2+star.depth*0.6;ctx.fillRect(x,y,star.depth*2.4,star.depth*2.4);
  }
  ctx.globalAlpha=1;
 }

 function paintBars(x,y,width,body){
  const bar=(offset,value,color)=>{
   ctx.fillStyle='#0009';ctx.fillRect(x-width/2,y+offset*ZOOM,width,5*ZOOM);
   ctx.fillStyle=color;ctx.fillRect(x-width/2,y+offset*ZOOM,width*clamp(value,0,1),5*ZOOM);
  };
  bar(0,body.shield/body.maxShield,'#6cc8ff');
  bar(7,body.hull/body.maxHull,'#ffb26b');
 }

 function paintFoe(foe){
  const spec=foe.spec;
  ctx.save();ctx.translate(foe.x,foe.y);
  // Arcade art is drawn bow-down; Borg ships hold their attitude.
  if(foe.type!=='cube'&&foe.type!=='sphere')ctx.rotate(foe.heading-Math.PI/2);
  ctx.scale(ENEMY_SCALE,ENEMY_SCALE);
  ship(0,0,foe.type,0);
  ctx.restore();
  ctx.save();ctx.translate(foe.x,foe.y);
  paintShield(ctx,spec.radius*1.15,foe.shield/foe.maxShield,foe.impacts,state.time);
  ctx.restore();
  paintBars(foe.x,foe.y-spec.radius-30,Math.max(44,spec.radius*1.6),foe);
 }

 function paintLoot(run){
  for(const item of run.loot){
   const spec=LOOT[item.kind],pulse=1+Math.sin(state.time*5)*0.12,color=item.rare?'#ffd700':spec.color;
   ctx.save();ctx.translate(item.x,item.y);
   light(ctx,0,0,(item.rare?46:32)*pulse,color+'cc');
   ctx.rotate(Math.PI/4);
   ctx.fillStyle='#0b1826';ctx.strokeStyle=color;ctx.lineWidth=3;
   ctx.fillRect(-10,-10,20,20);ctx.strokeRect(-10,-10,20,20);
   ctx.rotate(-Math.PI/4);
   ctx.fillStyle=color;ctx.font='bold 17px monospace';ctx.textAlign='center';ctx.fillText(spec.name,0,42);
   ctx.restore();
  }
 }

 function paintAimWarning(foe){
  const {age,angle}=foe.charge;
  ctx.save();ctx.strokeStyle='#ff6f8f';ctx.globalAlpha=0.25+0.5*Math.min(1,age);ctx.lineWidth=1.6;ctx.setLineDash([7,9]);
  ctx.beginPath();ctx.moveTo(foe.x,foe.y);ctx.lineTo(foe.x+Math.cos(angle)*680,foe.y+Math.sin(angle)*680);ctx.stroke();
  ctx.restore();
 }

 function paintPlayer(run){
  const ship=SHIPS[run.ship],p=state.player;
  paintFederation(ctx,run.ship,run.x,run.y,run.heading);
  ctx.save();ctx.translate(run.x,run.y);
  paintShield(ctx,ship.radius*1.25,p.shield/p.maxShield,p.impacts,state.time);
  ctx.restore();
  for(const charge of run.charges)paintCharge(run,charge);
  if(run.armoredUntil>state.time){
   ctx.save();ctx.strokeStyle='#dfe8efcc';ctx.lineWidth=2.5;ctx.setLineDash([10,6]);
   ctx.beginPath();ctx.arc(run.x,run.y,ship.radius,0,Math.PI*2);ctx.stroke();
   ctx.restore();
  }
 }

 function paintOrb(s,radius,color,core,coreColor){
  ctx.save();ctx.translate(s.x,s.y);ctx.globalCompositeOperation='screen';
  light(ctx,0,0,radius,color);
  ctx.fillStyle=coreColor;ctx.beginPath();ctx.arc(0,0,core,0,Math.PI*2);ctx.fill();
  ctx.restore();
 }

 function paintShot(s){
  if(typeof retroGraphics==='function'&&retroGraphics()){paintRetroProjectile(ctx,s,s.color??(s.side==='enemy'?(s.kind==='torpedo'?'#d273ff':'#ff4967'):undefined));return;}
  if(s.side==='enemy'){
   const torpedo=s.kind==='torpedo';
   paintOrb(s,torpedo?22:11,torpedo?'#d273ffee':'#ff4967ee',torpedo?4:2.4,'#fff0f4');
  }else if(s.look==='glow')paintOrb(s,s.size,s.color,s.size*0.18,'#fff8ee');
  else paintWeapon(ctx,s,state.time);
 }

 function paintDogfightBeam(beam){
  // Phasers use the campaign's own beam art.
  if(beam.side==='player'&&!beam.plain){paintTargetPhaser(ctx,beam);return;}
  ctx.save();const retro=typeof retroGraphics==='function'&&retroGraphics();ctx.globalCompositeOperation=retro?'source-over':'screen';ctx.globalAlpha=beam.life/beam.duration;ctx.lineCap=retro?'butt':'round';
  const color=beam.color??'#bb6bff',thick=beam.width??1;
  for(const [width,stroke] of (retro?[[5,color]]:[[11,color+'55'],[5,color],[1.8,'#fffdf4']])){
   ctx.strokeStyle=stroke;ctx.lineWidth=width*thick;
   ctx.beginPath();ctx.moveTo(beam.x,beam.y);ctx.lineTo(beam.endX,beam.endY);ctx.stroke();
  }
  ctx.restore();
 }

 // Everything that lives in arena coordinates.
 function paintWorld(run){
  ctx.save();ctx.scale(1/ZOOM,1/ZOOM);ctx.translate(-run.camX,-run.camY);
  ctx.strokeStyle='#5f93ad55';ctx.lineWidth=3;ctx.setLineDash([18,14]);
  ctx.strokeRect(30,30,WORLD_W-60,WORLD_H-60);ctx.setLineDash([]);
  if(run.target&&state.mode==='playing'){
   ctx.strokeStyle='#9fe3c4aa';ctx.lineWidth=1.5;
   ctx.beginPath();ctx.arc(run.target.x,run.target.y,11,0,Math.PI*2);ctx.stroke();
  }
  paintLoot(run);
  for(const foe of arrived(run)){
   if(foe.charge)paintAimWarning(foe);
   paintFoe(foe);
  }
  if(state.player.hull>0)paintPlayer(run);
  for(const s of run.shots)paintShot(s);
  for(const beam of run.beams)paintDogfightBeam(beam);
  for(const particle of state.particles)paintParticle(ctx,particle);
  for(const blast of run.blasts)paintPlayerExplosion(ctx,blast.x,blast.y,blast.age);
  ctx.restore();
 }

 // Arrows point at enemies that are off screen.
 function paintArrows(run){
  for(const foe of arrived(run)){
   const x=(foe.x-run.camX)/ZOOM,y=(foe.y-run.camY)/ZOOM;
   if(x>0&&x<W&&y>0&&y<H)continue;
   ctx.save();ctx.translate(clamp(x,26,W-26),clamp(y,26,H-26));ctx.rotate(Math.atan2(y-H/2,x-W/2));
   ctx.fillStyle='#ff6f8f';ctx.beginPath();ctx.moveTo(14,0);ctx.lineTo(-8,-10);ctx.lineTo(-8,10);ctx.closePath();ctx.fill();
   ctx.restore();
  }
 }

 function paintWeaponBar(run){
  ctx.textAlign='center';
  KEYS.forEach((code,i)=>{
   const weapon=WEAPONS[SHIPS[run.ship].guns[i]];
   const x=W/2-376+i*190,y=H-66,chosen=run.weapon===code;
   const wait=clamp((run.ready[code]-state.time)/weapon.cooldown,0,1);
   ctx.fillStyle=chosen?'#17344add':'#07121dbb';ctx.fillRect(x,y,180,46);
   ctx.strokeStyle=chosen?weapon.color:'#35546988';ctx.lineWidth=chosen?2.5:1;ctx.strokeRect(x,y,180,46);
   ctx.fillStyle=chosen?'#fff':'#9db6c4';ctx.font='bold 13px monospace';
   ctx.fillText(`${code.slice(-1)}  ${weapon.name}`,x+90,y+22,172);
   ctx.fillStyle=weapon.color;ctx.fillRect(x+8,y+33,164*(1-(weapon.cooldown>0.5?wait:0)),5);
  });
 }

 // The whole battlefield, with your view outlined.
 function paintScanner(run){
  const mapW=150,mapH=mapW*WORLD_H/WORLD_W,mapX=W-mapW-24,mapY=40,k=mapW/WORLD_W;
  const dot=(body,size,color)=>{ctx.fillStyle=color;ctx.fillRect(mapX+body.x*k-size/2,mapY+body.y*k-size/2,size,size);};
  ctx.fillStyle='#07121dcc';ctx.fillRect(mapX,mapY,mapW,mapH);
  ctx.strokeStyle='#35546988';ctx.lineWidth=1;ctx.strokeRect(mapX,mapY,mapW,mapH);
  ctx.strokeRect(mapX+run.camX*k,mapY+run.camY*k,W*ZOOM*k,H*ZOOM*k);
  for(const foe of arrived(run))dot(foe,5,'#ff6f8f');
  for(const item of run.loot)dot(item,4,'#ffd166');
  dot(run,6,'#9fe3c4');
 }

 function paintStatusBars(){
  const p=state.player;
  ctx.textAlign='left';
  for(const [label,value,max,color,y] of [['SHIELDS',p.shield,p.maxShield,'#6cc8ff',H-100],['HULL',p.hull,p.maxHull,'#ffb26b',H-84]]){
   ctx.fillStyle='#c0d7dc';ctx.font='bold 11px monospace';ctx.fillText(label,W/2-376,y+8);
   ctx.fillStyle='#0009';ctx.fillRect(W/2-310,y,686,9);
   ctx.fillStyle=color;ctx.fillRect(W/2-310,y,686*clamp(value/max,0,1),9);
  }
 }

 // Everything fixed to the screen.
 function paintOverlay(run){
  paintArrows(run);
  ctx.save();
  ctx.font='bold 13px monospace';ctx.fillStyle='#c0d7dc';
  ctx.fillText(`BATTLE ARENA / WAVE ${Math.max(1,run.wave)}`,24,28);
  ctx.textAlign='right';ctx.fillText(`SCORE ${run.score.toLocaleString()}`,W-24,28);
  ctx.textAlign='center';
  if(state.notice&&state.notice.until>state.time){ctx.fillStyle='#ffd79a';ctx.font='bold 18px monospace';ctx.fillText(state.notice.text,W/2,76);}
  paintWeaponBar(run);
  paintScanner(run);
  ctx.textAlign='left';ctx.font='12px monospace';
  Object.entries(run.gear).forEach(([kind,level],i)=>{ctx.fillStyle=LOOT[kind].color;ctx.fillText(`${LOOT[kind].name} x${level}`,24,98+i*17);});
  paintStatusBars();
  ctx.textAlign='center';ctx.fillStyle='#9db6c4';ctx.font='bold 11px monospace';
  ctx.fillText('HOLD SPACE OR RIGHT CLICK: MAIN GUN',W/2,H-110);
  ctx.restore();
 }

 function draw(){
  const run=state.dogfight;
  ctx.clearRect(0,0,W,H);
  ctx.fillStyle='#050b15';ctx.fillRect(0,0,W,H);
  paintSpace(ctx,(WORLD_H-run.camY)*0.15,1);
  paintStars(run);
  paintWorld(run);
  paintOverlay(run);
 }

 function hud(){
  const run=state.dogfight,p=state.player;
  if(ui.gameShell.dataset){ui.gameShell.dataset.mode=run?'dogfight':'';ui.gameShell.dataset.boot='3';}
  ui.shield.max=p.maxShield;ui.hull.max=p.maxHull;ui.shield.value=p.shield;ui.hull.value=p.hull;
  ui.shieldText.textContent=`${Math.ceil(p.shield)} / ${p.maxShield}`;
  ui.hullText.textContent=`${Math.ceil(p.hull)} / ${p.maxHull}`;
  const label=document.querySelector('.ship-name');
  if(label)label.textContent=run?SHIPS[run.ship].name:'USS Reckoning';
  if(!run)return;
  missionUI.missionGoal.textContent=`Battle Arena · Wave ${Math.max(1,run.wave)}`;
  missionUI.missionTarget.textContent=SHIPS[run.ship].name;
  missionUI.missionProgress.textContent=`Score ${run.score.toLocaleString()} · Best ${Math.max(run.best,run.score).toLocaleString()}`;
  missionUI.commsSpeaker.textContent='HELM';
  missionUI.commsMessage.textContent='Clear the wave to patch hull and shields. Every fifth wave brings a Borg cube.';
  ui.build.textContent='Space Main gun · '+SHIPS[run.ship].guns.map((id,i)=>`${KEYS[i].slice(-1)} ${WEAPONS[id].name}`).join(' · ');
  ui.threat.textContent=`${run.foes.length} hostiles`;
 }

 // ---- Controls ----

 // Press or hold Q, W, E or R to fire at the pointer; hold Space for the main gun.
 function key(event,input=held){
  if(event.code!=='Space'&&!KEYS.includes(event.code))return;
  event.preventDefault();
  if(event.repeat)return;
  input.add(event.code);
  if(event.code==='Space')return;
  state.dogfight.weapon=event.code;
  fire(state.dogfight);
 }

 function track(event){
  if(state.dogfight){delete state.dogfight.controllerDrive;delete state.dogfight.controllerAim;}
  const box=canvas.getBoundingClientRect();
  const scale=Math.min(box.width/W,box.height/H);
  mouse.x=clamp((event.clientX-box.left-(box.width-W*scale)/2)/scale,0,W)*ZOOM;
  mouse.y=clamp((event.clientY-box.top-(box.height-H*scale)/2)/scale,0,H)*ZOOM;
 }
 const flying=()=>state.dogfight&&state.mode==='playing';
 function touchAim(event,phase){
  if(phase==='end'){mouse.left=false;return;}
  if(!flying()||!event)return;
  track(event);mouse.left=true;
  const run=state.dogfight;run.target={x:run.camX+mouse.x,y:run.camY+mouse.y};
 }
 function releaseKey(code){held.delete(code);}
 function controllerHelm(x,y,ax,ay,engaged){
  const run=state.dogfight;if(!run)return;
  if(!engaged){delete run.controllerDrive;delete run.controllerAim;return;}
  if(!run.controllerDrive)run.target=null;
  run.controllerDrive=[x,y];
  if(Math.hypot(ax,ay)>.02)run.controllerAim=Math.atan2(ay,ax);
  else if(run.controllerAim===undefined)run.controllerAim=run.heading;
 }
 // The canvas belongs to game.js, which loads later, so wire the mouse on first use.
 let wired=false;
 function wire(){
  if(wired)return;wired=true;
  canvas.addEventListener('mousedown',event=>{
   if(!flying())return;
   event.preventDefault();track(event);
   // Act at once: a quick click can be released before the next frame.
   const run=state.dogfight;
   if(event.button===0){mouse.left=true;run.target={x:run.camX+mouse.x,y:run.camY+mouse.y};}
   if(event.button===2)mouse.right=true;
  });
  canvas.addEventListener('contextmenu',event=>{if(state.dogfight)event.preventDefault();});
  window.addEventListener('mousemove',track);
  window.addEventListener('mouseup',event=>{
   if(event.button===0)mouse.left=false;
   if(event.button===2)mouse.right=false;
  });
  window.addEventListener('keyup',event=>held.delete(event.code));
  window.addEventListener('blur',releaseControls);

 }

 return {menu,begin,update,draw,hud,key,fire,closePicker,showShipPicker,portraitUrl,paintFederation,releaseControls,touchAim,releaseKey,controllerHelm,SHIPS,LOOT,WEAPONS};
})();
