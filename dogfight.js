'use strict';

// Vector mode: free flight with the mouse, Q W E R weapons aimed at the pointer,
// heavy shields and salvage upgrades in an open arena.
// Players see "Vector"; the code, state and element ids still say "dogfight".
const dogfightMode = (() => {
 const WORLD_W=5600,WORLD_H=5200;
 // How many world units one canvas pixel shows. Higher shows more battlefield.
 const ZOOM=1.25;
 // Helm feel. Lower numbers make starts and stops longer and softer.
 const HELM_RESPONSE=2.4,HELM_SPOOL=7,ARRIVAL_EASE=1;

 // Star Trek weapon systems. All of them can fire in any direction.
 // type: beam (instant), bolt (flies), buff (protects your own ship).
 const WEAPONS={
  phasers:{name:'Phaser array',type:'beam',color:'#ff9b42',cooldown:1.1,damage:95,shield:1.3,hull:0.8,range:560},
  heavyPhasers:{name:'Type XII phasers',type:'beam',color:'#ffad4d',cooldown:1.4,damage:140,shield:1.3,hull:0.8,range:620},
  phaserStrip:{name:'Phaser strip',type:'beam',color:'#ff9b42',cooldown:1.3,damage:65,shield:1.4,hull:0.7,range:420},
  lance:{name:'Phaser lance',type:'beam',color:'#ffd27a',cooldown:10,damage:430,shield:1,hull:1.2,range:950,width:16,pierce:true},
  tractor:{name:'Tractor beam',type:'beam',color:'#7fc8ff',cooldown:8,damage:30,shield:1,hull:1,range:520,slow:4},
  pulse:{name:'Pulse phasers',type:'bolt',color:'#ffa23c',cooldown:0.55,damage:15,shield:1.1,hull:1,speed:860,life:0.7,r:6,count:1,burst:4,twin:16,look:'glow',size:12},
  photon:{name:'Photon torpedoes',type:'bolt',color:'#ff664b',cooldown:2.3,damage:75,shield:0.6,hull:1.6,speed:520,life:2.2,r:9,count:2,spread:0.09},
  salvo:{name:'Photon salvo',type:'bolt',color:'#ff664b',cooldown:3,damage:68,shield:0.6,hull:1.6,speed:520,life:2.3,r:9,count:3,spread:0.11},
  broadside:{name:'Torpedo broadside',type:'bolt',color:'#ff664b',cooldown:4.2,damage:60,shield:0.6,hull:1.6,speed:480,life:2.4,r:9,count:6,spread:0.13},
  quantum:{name:'Quantum torpedo',type:'bolt',color:'#9cddff',cooldown:6,damage:260,shield:0.8,hull:1.5,speed:460,life:3.2,r:13,count:1},
  transphasic:{name:'Transphasic torpedo',type:'bolt',color:'#c9a2ff',cooldown:9,damage:240,shield:1,hull:1.3,speed:430,life:3.2,r:13,count:1,bypass:0.6,look:'glow',size:30},
  tricobalt:{name:'Tricobalt device',type:'bolt',color:'#ffd166',cooldown:10,damage:300,shield:1,hull:1.3,speed:300,life:3.6,r:16,count:1,splash:240,look:'glow',size:38},
  ablative:{name:'Ablative armor',type:'buff',color:'#c7d2dc',cooldown:18,seconds:5,cut:0.7},
  reinforce:{name:'Shield reinforcement',type:'buff',color:'#6cc8ff',cooldown:20,restore:0.3}
 };

 // armor is the share of hull damage that the plating stops. regen is shield recharge per second.
 const SHIPS={
  resolute:{name:'USS Resolute',role:'Light escort',style:'Hit and run',hull:420,shield:580,armor:0.15,regen:0.042,speed:350,accel:420,turn:3.8,size:104,radius:42,span:400,guns:['pulse','quantum','phaserStrip','ablative']},
  meridian:{name:'USS Meridian',role:'Medium cruiser',style:'Control the fight',hull:520,shield:780,armor:0.2,regen:0.028,speed:280,accel:290,turn:2.8,size:122,radius:50,span:480,guns:['phasers','photon','tractor','tricobalt']},
  reckoning:{name:'USS Reckoning',role:'Flagship',style:'All-rounder',hull:600,shield:920,armor:0.22,regen:0.025,speed:260,accel:255,turn:2.4,size:170,radius:58,span:662,guns:['phasers','photon','pulse','quantum']},
  aurelian:{name:'USS Aurelian',role:'Heavy cruiser',style:'Big guns',hull:660,shield:1000,armor:0.28,regen:0.024,speed:225,accel:210,turn:2,size:166,radius:60,span:366,guns:['heavyPhasers','salvo','quantum','transphasic']},
  colossus:{name:'USS Colossus',role:'Tank dreadnought',style:'Outlast them',hull:900,shield:1500,armor:0.4,regen:0.022,speed:175,accel:150,turn:1.45,size:184,radius:70,span:620,guns:['heavyPhasers','broadside','reinforce','lance']}
 };
 // Saucer centre and phaser-ring radius, in each ship's art units (bow is negative y).
 const SAUCERS={resolute:[-70,100],meridian:[-58,128],reckoning:[-188,92],aurelian:[-72,76],colossus:[-112,146]};
 const KEYS=['KeyQ','KeyW','KeyE','KeyR'];
 const loadout=run=>SHIPS[run.ship].guns[KEYS.indexOf(run.weapon)];

 // size is the drawn length; base is the size paintShip draws that hull at.
 const ENEMIES={
  javelin:{name:'Javelin',look:'javelin',base:91,size:96,radius:36,hull:170,shield:260,speed:240,accel:260,turn:2.4,range:330,guns:{bolt:{every:2.2,damage:24,burst:3}}},
  gunship:{name:'Gunship',look:'gunship',base:75,size:110,radius:46,hull:300,shield:450,speed:195,accel:200,turn:1.9,range:380,guns:{bolt:{every:2,damage:26,burst:3},torpedo:{every:6,damage:110}}},
  corvette:{name:'Corvette',look:'corvette',base:85,size:116,radius:48,hull:260,shield:380,speed:225,accel:230,turn:2.1,range:420,guns:{torpedo:{every:3.8,damage:110}}},
  warden:{name:'Warden cruiser',look:'warden',base:127,size:160,radius:64,hull:520,shield:850,speed:170,accel:150,turn:1.4,range:430,guns:{beam:{every:4.2,damage:150},torpedo:{every:6,damage:140}}},
  dreadnought:{name:'Obsidian dreadnought',look:'dreadnought',base:104,size:200,radius:84,hull:800,shield:1300,speed:135,accel:110,turn:1,range:450,guns:{beam:{every:3.8,damage:180},torpedo:{every:5.5,damage:150},bolt:{every:2.4,damage:24,burst:4}}},
  cube:{name:'Borg cube',look:'cube',base:225,size:250,radius:105,hull:1600,shield:1500,speed:85,accel:60,turn:0.6,range:420,guns:{beam:{every:2.8,damage:160},torpedo:{every:4.5,damage:160}}}
 };

 const ROUNDS=[
  ['javelin'],['javelin','javelin'],['gunship'],['warden'],
  ['corvette','corvette','javelin'],['dreadnought'],['warden','gunship','javelin'],['cube']
 ];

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

 const mouse={x:750,y:712,left:false};
 const sprites=new Map();
 const arrowArt=typeof Image==='function'?new Image():null;
 if(arrowArt)arrowArt.src='assets/player-flagship.png';
 let stars=null;

 const clamp=(v,low,high)=>Math.max(low,Math.min(high,v));
 const turnToward=(from,to,step)=>{
  const gap=Math.atan2(Math.sin(to-from),Math.cos(to-from));
  return from+clamp(gap,-step,step);
 };
 const releaseControls=()=>{mouse.left=false;};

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
  if(!flagshipArt?.naturalWidth||!shipAtlas?.naturalWidth||!arrowArt?.naturalWidth)return null;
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
  const ship=SHIPS[id],sheet=shipSprite(id);
  c.save();c.translate(x,y);c.rotate(heading+Math.PI/2);
  const k=ship.size/ship.span*scale;
  if(sheet)c.drawImage(sheet,-250*k,-340*k,500*k,680*k);
  c.restore();
 }

 // ---- Setup ----

 function closePicker(){
  const list=document.getElementById('dogfightShips');
  if(!list)return;
  list.remove();
  const panel=document.getElementById('howToPlay');
  if(panel)document.getElementById('gameModeField').after(panel);
 }

 function menu(){
  wire();
  dialoguePlayer?.stop();stopMusic();enableAudio();keys.clear();releaseControls();closePicker();
  state=fresh(ui.difficulty.value);
  overlay('Vector','Choose your ship.','Five ships, each with its own strengths and weapons.','');
  ui.start.hidden=true;
  const list=document.createElement('div');
  list.id='dogfightShips';
  for(const [id,ship] of Object.entries(SHIPS)){
   const button=document.createElement('button');button.type='button';button.dataset.ship=id;
   const art=document.createElement('canvas');art.width=150;art.height=190;
   const c=art.getContext('2d');
   paintFederation(c,id,75,95,-Math.PI/2,170/ship.size*(ship.span/660));
   const name=document.createElement('strong');name.textContent=ship.name;
   const role=document.createElement('b');role.textContent=`${ship.role} · ${ship.style}`;
   const stats=document.createElement('span');stats.textContent=`Speed ${ship.speed} · Shields ${ship.shield} · Hull ${ship.hull} · Armor ${Math.round(ship.armor*100)}%`;
   const guns=document.createElement('span');guns.textContent=ship.guns.map((gun,i)=>`${KEYS[i].slice(-1)} ${WEAPONS[gun].name}`).join('\n');guns.style.whiteSpace='pre-line';
   button.append(art,name,role,stats,guns);
   button.onclick=()=>begin(id);
   list.append(button);
  }
  // Instructions sit above the ships, so they are read before launching.
  const panel=document.getElementById('howToPlay');
  if(panel)ui.message.after(panel,list);else ui.message.after(list);
  hud();
 }

 function begin(id){
  const ship=SHIPS[id];
  closePicker();
  state=fresh(ui.difficulty.value);
  state.mode='playing';
  Object.assign(state.player,{hull:ship.hull,maxHull:ship.hull,shield:ship.shield,maxShield:ship.shield,lastHit:-10,impacts:[]});
  state.dogfight={
   ship:id,x:WORLD_W/2,y:WORLD_H*0.72,vx:0,vy:0,ax:0,ay:0,heading:-Math.PI/2,target:null,
   weapon:'KeyQ',ready:{KeyQ:0,KeyW:0,KeyE:0,KeyR:0},
   round:0,nextRoundAt:1.2,foes:[],shots:[],beams:[],charges:[],blasts:[],loot:[],gear:{},
   mods:{phaser:1,torpedo:1,cool:1,armor:0,speed:1},destroyed:0,camX:0,camY:0
  };
  followCamera(state.dogfight);
  ui.overlay.hidden=true;
  canvas.focus({preventScroll:true});
  previousFrame=null;
  hud();requestGameFrame();
 }

 function launchRound(run){
  run.round++;run.nextRoundAt=null;
  const lap=Math.floor((run.round-1)/ROUNDS.length),boost=1+lap*0.3;
  const group=ROUNDS[(run.round-1)%ROUNDS.length];
  group.forEach((type,i)=>{
   const spec=ENEMIES[type];
   const angle=-Math.PI/2+(i-(group.length-1)/2)*0.7;
   const x=clamp(run.x+Math.cos(angle)*1500,150,WORLD_W-150);
   let y=run.y+Math.sin(angle)*1500;
   if(y<150)y=run.y+1500;
   run.foes.push({
    type,x,y:clamp(y,150,WORLD_H-150),vx:0,vy:0,
    heading:Math.atan2(run.y-y,run.x-x),
    hull:spec.hull*boost,maxHull:spec.hull*boost,shield:spec.shield*boost,maxShield:spec.shield*boost,
    lastHit:-10,impacts:[],orbit:i%2?1:-1,swapAt:state.time+5+i,
    ready:{bolt:state.time+2,torpedo:state.time+3.5,beam:state.time+3},charge:null,queued:0,queuedAt:0
   });
  });
  state.notice={text:`ROUND ${run.round} / ${group.map(type=>ENEMIES[type].name.toUpperCase()).join(' · ')}`,until:state.time+3};
 }

 // ---- Loot ----

 function dropLoot(run,foe){
  const count=foe.type==='cube'?3:Math.random()<0.75?1:0;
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
  return Math.atan2(run.camY+mouse.y-run.y,run.camX+mouse.x-run.x);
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
  for(const foe of run.foes){
   const at=beamHit(from.x,from.y,angle,weapon.range,foe,ENEMIES[foe.type].radius+(weapon.width??0));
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
  const boost=id==='pulse'?run.mods.phaser:run.mods.torpedo;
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
    look:weapon.look,size:weapon.size,color:weapon.color
   });
  }
  tone(id==='pulse'?'playerDisruptor':['quantum','transphasic','tricobalt'].includes(id)?'quantum':'torpedo');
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
   run.destroyed++;state.kills++;
   dropLoot(run,foe);
   run.blasts.push({x:foe.x,y:foe.y,age:0});
   burst(foe.x,foe.y,'#ffbf79',70);tone('torpedoImpact');
  }
 }

 function hitPlayer(run,amount,x,y){
  const p=state.player;
  const scale=state.difficulty==='easy'?0.65:state.difficulty==='hard'?1.25:state.difficulty==='q'?1.6:1;
  const veteran=1+Math.floor((run.round-1)/ROUNDS.length)*0.3;
  const guard=run.armoredUntil>state.time?1-WEAPONS.ablative.cut:1;
  const breached=strike(p,amount*scale*veteran*guard,1,1-Math.min(0.65,SHIPS[run.ship].armor+run.mods.armor));
  addImpact(p.impacts,run,x,y);
  tone(breached?'playerHull':'hit');
  if(breached)burst(x,y,'#ff9a6a',5);
  if(p.hull<=0&&state.mode==='playing'){
   state.mode='dying';state.deathTimer=0;releaseControls();
   run.blasts.push({x:run.x,y:run.y,age:0});
   burst(run.x,run.y,'#ffbf79',120);tone('torpedoImpact');stopMusic();
  }
 }

 function flyFoe(run,foe,dt){
  const spec=ENEMIES[foe.type];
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
   const gapX=foe.x-other.x,gapY=foe.y-other.y,gap=Math.hypot(gapX,gapY)||1,room=spec.radius+ENEMIES[other.type].radius+60;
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
   run.shots.push({side:'enemy',kind:'disruptor',x:at.x,y:at.y,vx:Math.cos(lead)*640,vy:Math.sin(lead)*640,damage:bolt.damage,life:1.5,r:6});
   tone('enemyBolt');
  }
  if(torpedo&&state.time>=foe.ready.torpedo&&distance<760&&off<1){
   foe.ready.torpedo=state.time+torpedo.every;
   const at=muzzle(foe.heading);
   run.shots.push({side:'enemy',kind:'torpedo',x:at.x,y:at.y,vx:Math.cos(lead)*330,vy:Math.sin(lead)*330,damage:torpedo.damage,life:3.2,seek:0.9,r:10});
   tone('enemyPlasma');
  }
  if(beam&&!foe.charge&&state.time>=foe.ready.beam&&distance<600){
   foe.charge={age:0,angle:lead};tone('enemyCharge');
  }
 }

 // Beams warn first: the line follows you, locks, then fires.
 function updateCharge(run,foe,dt){
  if(!foe.charge)return;
  const charge=foe.charge,spec=ENEMIES[foe.type];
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
    const foe=run.foes.find(f=>Math.hypot(s.x-f.x,s.y-f.y)<ENEMIES[f.type].radius+s.r);
    if(foe){
     s.life=0;
     // A tricobalt blast also catches ships near the one it hits.
     const near=s.splash?run.foes.filter(f=>f!==foe&&Math.hypot(s.x-f.x,s.y-f.y)<s.splash):[];
     hitFoe(run,foe,s.damage,s,s.x,s.y);
     for(const other of near)hitFoe(run,other,s.damage*0.5,s,other.x,other.y);
     if(s.splash)run.blasts.push({x:s.x,y:s.y,age:0});
     if(s.size!==12)tone('torpedoImpact');
    }
   }
   if(state.mode!=='playing')break;
  }
  run.shots=run.shots.filter(s=>s.life>0);
 }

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
    overlay('Vector results','Ship lost',`${SHIPS[run.ship].name} · Rounds won ${Math.max(0,run.round-1)} · Ships destroyed ${run.destroyed} · Upgrades ${upgradeCount(run)}`,'Fly again');
    hud();
   }
   return;
  }
  if(state.mode!=='playing')return;
  state.time+=dt;
  flyPlayer(run,dt);
  followCamera(run);
  collectLoot(run,dt);
  for(const charge of run.charges)if(state.time>=charge.until){charge.done=true;discharge(run,charge);}
  run.charges=run.charges.filter(charge=>!charge.done);
  // A beam stays anchored to the array while the ship moves.
  for(const beam of run.beams)if(beam.side==='player')Object.assign(beam,emitter(run,beam.angle));
  const p=state.player;
  if(state.time-p.lastHit>4)p.shield=Math.min(p.maxShield,p.shield+p.maxShield*SHIPS[run.ship].regen*dt);
  for(const foe of [...run.foes]){
   flyFoe(run,foe,dt);
   updateCharge(run,foe,dt);
   if(state.time-foe.lastHit>5)foe.shield=Math.min(foe.maxShield,foe.shield+foe.maxShield*0.02*dt);
   if(state.mode!=='playing')break;
  }
  if(state.mode==='playing')moveShots(run,dt);
  fade(run,dt);
  if(state.mode==='playing'&&!run.foes.length){
   if(run.nextRoundAt===null){
    run.nextRoundAt=state.time+3.5;
    run.shots=run.shots.filter(s=>s.side==='player');
    p.shield=p.maxShield;p.hull=Math.min(p.maxHull,p.hull+p.maxHull*0.3);
    state.notice={text:'ROUND WON / SHIELDS RESTORED, HULL PATCHED',until:run.nextRoundAt};
   }else if(state.time>=run.nextRoundAt)launchRound(run);
  }
  if(typeof tickMusic==='function')tickMusic();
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
  const spec=ENEMIES[foe.type];
  ctx.save();ctx.translate(foe.x,foe.y);
  // Enemy art is drawn bow-down; the cube holds its attitude.
  if(foe.type!=='cube')ctx.rotate(foe.heading-Math.PI/2);
  ctx.scale(spec.size/spec.base,spec.size/spec.base);
  paintShip(ctx,spec.look);
  ctx.restore();
  ctx.save();ctx.translate(foe.x,foe.y);
  paintShield(ctx,spec.radius*1.08,foe.shield/foe.maxShield,foe.impacts,state.time);
  ctx.restore();
  paintBars(foe.x,foe.y-spec.radius-30,spec.radius*1.6,foe);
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
  if(s.side==='enemy'){
   const torpedo=s.kind==='torpedo';
   paintOrb(s,torpedo?22:11,torpedo?'#d273ffee':'#ff4967ee',torpedo?4:2.4,'#fff0f4');
  }else if(s.look==='glow')paintOrb(s,s.size,s.color,s.size*0.18,'#fff8ee');
  else paintWeapon(ctx,s,state.time);
 }

 function paintDogfightBeam(beam){
  // Phasers use the campaign's own beam art.
  if(beam.side==='player'&&!beam.plain){paintTargetPhaser(ctx,beam);return;}
  ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=beam.life/beam.duration;ctx.lineCap='round';
  const color=beam.color??'#bb6bff',thick=beam.width??1;
  for(const [width,stroke] of [[11,color+'55'],[5,color],[1.8,'#fffdf4']]){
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
  for(const foe of run.foes){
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
  for(const foe of run.foes){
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
  for(const foe of run.foes)dot(foe,5,'#ff6f8f');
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
  ctx.fillText(`VECTOR / ROUND ${Math.max(1,run.round)}`,24,28);
  ctx.textAlign='right';ctx.fillText(`DESTROYED ${run.destroyed}`,W-24,28);
  ctx.textAlign='center';
  if(state.notice&&state.notice.until>state.time){ctx.fillStyle='#ffd79a';ctx.font='bold 18px monospace';ctx.fillText(state.notice.text,W/2,76);}
  paintWeaponBar(run);
  paintScanner(run);
  ctx.textAlign='left';ctx.font='12px monospace';
  Object.entries(run.gear).forEach(([kind,level],i)=>{ctx.fillStyle=LOOT[kind].color;ctx.fillText(`${LOOT[kind].name} x${level}`,24,98+i*17);});
  paintStatusBars();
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
  missionUI.missionGoal.textContent=`Vector · Round ${Math.max(1,run.round)}`;
  missionUI.missionTarget.textContent=SHIPS[run.ship].name;
  missionUI.missionProgress.textContent=`${run.destroyed} destroyed`;
  missionUI.commsSpeaker.textContent='HELM';
  missionUI.commsMessage.textContent='Phasers strip shields. Torpedoes break hulls. Break off to let your shields recharge.';
  ui.build.textContent=SHIPS[run.ship].guns.map((id,i)=>`${KEYS[i].slice(-1)} ${WEAPONS[id].name}`).join(' · ');
  ui.threat.textContent=`${run.foes.length} hostiles`;
 }

 // ---- Controls ----

 // Each press of Q, W, E or R fires that weapon at the mouse pointer.
 function key(event){
  if(!KEYS.includes(event.code))return;
  event.preventDefault();
  if(event.repeat)return;
  state.dogfight.weapon=event.code;
  fire(state.dogfight);
 }

 function track(event){
  const box=canvas.getBoundingClientRect();
  mouse.x=(event.clientX-box.left)*W*ZOOM/box.width;
  mouse.y=(event.clientY-box.top)*H*ZOOM/box.height;
 }
 const flying=()=>state.dogfight&&state.mode==='playing';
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
  });
  canvas.addEventListener('contextmenu',event=>{if(state.dogfight)event.preventDefault();});
  window.addEventListener('mousemove',track);
  window.addEventListener('mouseup',event=>{
   if(event.button===0)mouse.left=false;
  });
  window.addEventListener('blur',releaseControls);

 }

 return {menu,begin,update,draw,hud,key,fire,closePicker,releaseControls,SHIPS,LOOT,WEAPONS,ENEMIES,ROUNDS};
})();
