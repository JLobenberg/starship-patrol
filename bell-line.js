'use strict';
// Campaign 2.0: the main engine remains responsible for helm, aim, collisions,
// weapons, health, pickups and input. Only this director owns Bell Line progression.
const bellLine=(()=>{
 const BASE='assets/bell-line/',KEY='starship-patrol.bell-line.v1.slot.',clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const missions=[
  {name:'A Call in Our Voice',site:'BELL THREE',color:'#f5bb76',chart:'bell-three',kind:'recover',who:'Lt. Iona Vale · Signals',line:'Bell Three is transmitting our own distress call. Captain, we haven’t sent one.',brief:'The unmanned listening post went quiet nine years ago. Break its picket. Then fly into the orange flight recorder before anyone else claims it.',goal:'Break the picket; retrieve its recorder.',orders:'Clear the contact group. Fly to the marked recorder.',waves:[['kite','kite'],['needle','kite','needle'],['loom','kite','kite','needle'],['needle','loom','needle','kite']]},
  {name:'Lantern Run',site:'KELP SHOAL',color:'#c4a5fc',chart:'lantern-run',kind:'escort',who:'Neri Senn · Freighter Kestrel',line:'We heard the beacon. So did every ship in this lane. Get us out of here.',brief:'Two freighters answered the same false call. Cover their five engine burns. Incoming siege bolts turn amber when aimed at the convoy. Cross their path to take the hit, or destroy the shooter.',goal:'Protect the freighters through five ignition burns.',orders:'Destroy amber wingmen or intercept their marked shots.',waves:[['needle','kite'],['loom','kite','kite'],['needle','needle','kite'],['loom','needle','loom'],['needle','kite','needle','kite']]},
  {name:'The Dead Frequency',site:'TIDEGLASS ARRAY',color:'#87e1cf',chart:'dead-frequency',kind:'scan',who:'Chief Daro · Survey',line:'There’s a breath between repetitions. That’s not an echo. Someone inside the network is trying to talk.',brief:'Three drifting hydrophones can separate the voice from the interference. Stay inside each turquoise lock circle until the trace holds. A broken lock keeps its progress.',goal:'Tune three hydrophones at flight altitude.',orders:'Follow the diamond. Hold inside its ring for a clean reading.',waves:[['loom','kite','needle'],['needle','kite','loom'],['loom','needle','needle','kite']]},
  {name:'A Knife Under Glass',site:'RED SHIFT YARD',color:'#ff9f80',chart:'knife-yard',kind:'duel',who:'Lt. Iona Vale · Signals',line:'The ship under that mirror doesn’t move when it projects a second hull. Watch for its exhaust.',brief:'The Glasswright stole the route keys. Its decoy flickers; only the solid keel with engine exhaust can be hit. A narrow targeting rail locks before the beam of bolts crosses.',goal:'Disable the Glasswright and secure the route keys.',orders:'Evade the committed rail. Attack the solid ship.',waves:[['kite','needle','loom'],['needle','loom','kite','kite'],['glasswright']]},
  {name:'Names, Not Numbers',site:'PELAGIC ARCHIVE',color:'#93c7ff',chart:'archive',kind:'evac',who:'Neri Senn · Rescue control',line:'It catalogued the voices by hull number. That’s my sister on channel nine. Keep recording. I know the others, too.',brief:'Cut apart the archive’s spool tenders, then retrieve the three crew capsules they release. Fly into each orange ring. Avoid the tender’s timed amber mine rings. The recorder contains a route back to the source.',goal:'Break the spool tenders and recover three crew capsules.',orders:'Destroy the tenders; intercept the orange capsules.',waves:[['spool','loom','kite'],['spool','needle','kite','kite'],['spool','loom','needle','loom']]},
  {name:'The Last Listener',site:'NULL MERIDIAN',color:'#ffba8b',chart:'the-listener',kind:'final',who:'The Listener · Repeated signal',line:'Patrol signature accepted. Return to the signal.',brief:'This is the transmitter. Its two side antennas feed power into the central dish. Shoot the anchors first, then the exposed core. Fly through the gap in its spreading fan of bolts.',goal:'Cut both anchors, then silence the Listener.',orders:'Break both side anchors to expose the core.',waves:[['loom','needle','kite'],['anchor','spool','loom','needle'],['listener','anchor','anchor']]}
 ];

 const HULLS={
  kite:{name:'Spindle kite',hp:58,r:23,pace:3.45,c:'#8de8e1',role:'WEAVER'},
  needle:{name:'Pilgrim needle',hp:88,r:28,pace:4.05,c:'#ffb971',role:'RAIL SNIPER'},
  loom:{name:'Comb weaver',hp:125,r:35,pace:4.8,c:'#bf9df1',role:'FAN LAYER'},
  spool:{name:'Spool tender',hp:270,r:36,pace:5.3,c:'#a6d7f4',role:'ARCHIVE TENDER'},
  glasswright:{name:'Glasswright',hp:1550,r:53,pace:4.5,c:'#ff997d',role:'MIRROR FRIGATE'},
  anchor:{name:'Power anchor',hp:290,r:32,pace:4.4,c:'#ffa66a',role:'ANCHOR'},
  listener:{name:'The Listener',hp:1950,r:70,pace:4.5,c:'#ffe6a1',role:'SIGNAL CORE'}
 };
 const cache=new Map();
 function sprite(name){if(cache.has(name))return cache.get(name);if(typeof Image==='undefined')return null;const img=new Image();img.src=BASE+name+'.svg';cache.set(name,img);return img;}
 function read(slot){try{const x=JSON.parse(window.localStorage.getItem(KEY+slot));return x?.v===1&&Number.isInteger(x.i)&&x.i>=0&&x.i<missions.length&&Object.hasOwn(difficulties,x.d)?x:null;}catch{return null;}}
 function write(){const b=state.bell;try{window.localStorage.setItem(KEY+b.slot,JSON.stringify({v:1,i:b.index,d:state.difficulty,cleared:b.won?6:b.cleared,won:b.won===true}));return true;}catch{b.noSave=true;return false;}}
 function slots(){const panel=document.getElementById('campaignSlots');panel.hidden=false;ui.start.hidden=true;ui.load.hidden=true;
  for(const n of [1,2,3]){const x=read(n),q=id=>document.getElementById(id+n),d=q('slotDifficulty'),play=q('slotPlay'),del=q('slotDelete'),where=q('slotCheckpoint');
   q('slotProgress').textContent=x?(x.won?'Tour complete':('Operation '+(x.i+1)+' / 6'))+' · '+difficulties[x.d].name:'Empty flight log';
   where.hidden=!x;where.textContent=x?missions[x.i].name:'';d.hidden=!!x;del.hidden=!x;
   if(!x&&!Object.hasOwn(difficulties,d.value))d.value='medium';
   play.textContent=x?(x.won?'Replay finale':'Resume operation'):'Launch tour';
   play.onclick=()=>start(n,x?.i??0,x?.d??d.value);del.onclick=()=>{if(window.confirm('Clear only the Bell Line flight log in slot '+n+'?')){try{window.localStorage.removeItem(KEY+n);slots();}catch{showSaveStatus('Flight log could not be removed.');}}};
  }
 }
 let speech=null;
 const syncVoice=()=>{if(!speech)return;if(document.hidden||ui.quitDialog?.open)speech.pause();else if(soundOn&&state.mode==='story'&&speech.paused)speech.play().catch(()=>{});};
 const voiceFiles={0:'ops',1:'pilot',5:'listener',end:'home'};
 function stopVoice(){if(speech){speech.onended=null;speech.pause();speech=null;}}
 function voice(key){stopVoice();if(!soundOn||!voiceFiles[key]||typeof Audio==='undefined')return;
  const a=new Audio(BASE+'voice/'+voiceFiles[key]+'.mp3');speech=a;a.volume=.8;a.onended=()=>{if(speech===a)speech=null;};a.play().catch(()=>{if(speech===a)speech=null;});
 }
 // Short diegetic, non-musical audio signatures. No perpetual source nodes.
 function sfx(id){if(!soundOn||!audio||audio.state==='closed')return;
  const patch={ping:[1120,530,.13,'sine',.05],lock:[225,76,.18,'sawtooth',.035],lift:[260,740,.26,'sine',.042],cut:[115,37,.29,'triangle',.09],beat:[145,63,.12,'triangle',.065],echo:[740,360,.085,'sine',.035]}[id];
  if(!patch)return;const [hi,lo,len,type,vol]=patch,now=audio.currentTime,o=audio.createOscillator(),g=audio.createGain();
  o.type=type;o.frequency.setValueAtTime(hi,now);o.frequency.exponentialRampToValueAtTime(lo,now+len);
  g.gain.setValueAtTime(.0001,now);g.gain.exponentialRampToValueAtTime(vol,now+.009);g.gain.exponentialRampToValueAtTime(.0001,now+len);o.connect(g);g.connect(audio.destination);
  o.onended=()=>{o.disconnect();g.disconnect();};o.start(now);o.stop(now+len+.01);
 }
 function start(slot=1,index=0,d='medium'){stopVoice();dialoguePlayer?.stop();configureBattlefield();enableAudio();PY=BASE_PY;
  state=fresh(d);state.bell={slot,index,cleared:index,won:Boolean(read(slot)?.won)};state.story={seen:new Set()};state.supply=Infinity;
  setup(index);
 }
 function setup(i){const b=state.bell;b.index=i;b.cleared=i;b.wave=0;b.next=1.0;b.elapsed=0;b.cool=0;b.points=0;b.hold=0;b.cargo=120;b.burns=0;b.pulse=0;b.mines=[];b.serial=0;b.phase='action';b.marker=null;b.caps=[];b.messages=[];b.found=0;b.clearAt=null;b.failed=null;
  state.mode='playing';state.next=0;state.distance=0;state.view=0;state.enemies=[];state.shots=[];state.pickups=[];state.beams=[];state.traces=[];state.particles=[];state.notice=null;state.comms=null;state.ultimate=null;state.barrage=null;state.forwardBeam=null;state.targetSalvo=null;state.disruptorBurst=null;state.hadEnemies=false;
  const p=state.player;p.x=W*.5;PY=BASE_PY;p.maxHull=100+10*i;p.maxShield=95+6*i;p.shield=p.maxShield;p.hull=p.maxHull;p.phaserDamage=5+.65*i;p.torpedoDamage=65+3*i;p.recharge=3.5;p.torpedoAmmo=3;p.torpedoQueued=0;p.lastHit=state.time-10;p.impacts=[];p.disruptorReadyAt=0;p.flash=0;p.lastDamageAt=-Infinity;
  for(const k of ['targetCooldown','spreadCooldown','barrageCooldown','quantumCooldown','lanceCooldown','torpedoDelay'])p[k]=0;
  state.unlocks=['torpedo','target',...(i>=2?['spread']:[]),...(i>=3?['barrage']:[]),...(i>=4?['quantum']:[]),...(i>=5?['lance']:[])];
  state.player.ultimateCharge=0;write();brief(false);
 }
 function brief(ending){const b=state.bell,m=missions[b.index];b.card=ending?'end':'intro';state.mode='story';clearFlightInput();previousFrame=null;
  overlay(ending?'INCOMING / CIVILIAN CHANNEL':('OPERATION '+String(b.index+1).padStart(2,'0')+' / '+m.site),ending?'An open channel':m.name,ending?'NERI SENN: “Bell Line is dark. I can hear the ships again. All of them.”\n\nFor nine years the chain repeated the last thing it heard. The record you brought home contains forty-one voices. This time, someone answers each one.':m.who+'\n“'+m.line+'”\n\n'+m.brief,ending?'Close flight log':'Take the conn');
  if(!ending&&b.index>=2)ui.message.textContent+='\n\nNEW SYSTEM  /  '+['Piercing spread','Phaser fan','Quantum torpedoes','Heavy phaser lance'][b.index-2];
  const portrait=document.getElementById('storyPortrait');portrait.hidden=false;portrait.alt=m.site+' · sector illustration';portrait.src=BASE+m.chart+(iArt(b.index)?'.webp':'.svg');
  ui.overlay.className='overlay story bell-story';ui.storySkip.hidden=true;ui.start.focus();hud();voice(ending?'end':b.index);requestGameFrame();
 }
 function iArt(i){return [0,1,5].includes(i);}
 function dismiss(){const b=state.bell;stopVoice();document.getElementById('storyPortrait').hidden=true;ui.storySkip.hidden=true;
  if(b.card==='end'){b.won=true;write();state.mode='won';overlay('FLIGHT LOG / CLOSED','The Bell Line is silent','All six operations complete. The Kestrel has the registry. The Reckoning is bringing its people home.','Return to main menu');hud();return;}
  b.card=null;state.mode='playing';ui.overlay.hidden=true;clearFlightInput();canvas.focus({preventScroll:true});previousFrame=null;hud();requestGameFrame();sfx('ping');
 }
 function defeat(){const b=state.bell;stopVoice();overlay('BELL LINE / SIGNAL LOST',b.failed?'Convoy scatter':'Reckoning disabled',b.failed||'Your flight log is intact. Return at full strength to the start of this operation.','Return to main menu');ui.continue.textContent='Retry '+missions[b.index].name;ui.continue.hidden=false;hud();}
 function announce(s,n=3){state.notice={text:s,until:state.time+n};}
 function enemy(type,x,ord,count){const h=HULLS[type],b=state.bell??state.arcade?.bellRun,scale={easy:.77,medium:1,hard:1.24,q:1.5}[state.difficulty],k=b.serial++;
  const arcade=state.arcade?.bellRun, lap=arcade?.lap??0;
  // Arcade operates at its own HP/recovery curve; campaign stats are unchanged.
  const arcadeHp={kite:30,needle:53,loom:80,spool:148,glasswright:630,anchor:118,listener:820};
  let hp=Math.round((arcade?arcadeHp[type]*(1+Math.min(2,lap*.20)):h.hp)*scale),shield=Math.round((type==='anchor'?22:type==='glasswright'?58:type==='listener'?65:8)*scale*(arcade?1+Math.min(1,lap*.14):1));
  const e={bellHull:type,type:'bell-'+type,x,base:x,y:-95,r:h.r,hp,hull:hp,shield,maxShield:shield||1,secondaryShield:0,maxSecondaryShield:0,flash:0,impacts:[],arrival:state.time+ord*.36,
   bellSlot:k,homeY:type==='listener'?155:type==='anchor'?215:117+((k*67)%185),bellAt:2.25+ord*.53,age:0,travel:k%2?-1:1,wind:null,fire:Infinity,damage:8,interval:h.pace,speed:120};
  state.enemies.push(e);sprite(type);return e;
 }
 function sendWave(){const b=state.bell,m=missions[b.index],group=m.waves[b.wave++];if(!group)return;
  group.forEach((type,j)=>{let x=W*(j+1)/(group.length+1);if(group.includes('listener'))x=W*[.5,.27,.73][j];enemy(type,x,j,group.length);});sfx('echo');
 }
 function convoyPos(){const b=state.bell;return{x:W*(.5+.21*Math.sin(b.elapsed*.095)),y:590};}
 function convoyHit(s,y0){const b=state.bell;if(!s.bellCargo||missions[b.index].kind!=='escort'||s.life<=0)return false;const q=convoyPos();
  // Real collision order: a player positioned between the shooter and convoy absorbs the bolt.
  if(projectileOverlaps(s,state.player.x,PY,30+s.r))return false;
  if(Math.abs(s.x-q.x)<45&&y0<=q.y+20&&s.y>=q.y-20){b.cargo=Math.max(0,b.cargo-s.damage*1.3);s.life=0;burst(q.x,q.y,'#ffc57b',7);return true;}return false;
 }
 function bolt(e,angle,speed,damage,cargo=false){if(!enemyShotRoom(1))return;
  const lap=state.arcade?.bellRun?.lap??0; speed*=1+Math.min(.30,lap*.035); damage*=1+Math.min(.40,lap*.04);
  state.shots.push({side:'enemy',kind:'enemyBolt',bellTint:cargo?'#ffb464':HULLS[e.bellHull].c,x:e.x,y:e.y+e.r*.53,vx:Math.sin(angle)*speed,vy:Math.cos(angle)*speed,r:e.bellHull==='listener'?7:5,damage:damage*({easy:.8,medium:1,hard:1.23,q:1.48}[state.difficulty]),life:6.4,bellCargo:cargo});
 }
 const aim=(x,y,e)=>Math.atan2(x-e.x,y-e.y);
 function move(e,dt){const b=state.bell??state.arcade?.bellRun,type=e.bellHull;if(!dt)return;e.age+=dt;
  const step=(a,to,k)=>a+clamp(to-a,-k*dt,k*dt);
  const boss=type==='listener'||type==='anchor',lo=type==='glasswright'&&e.hull<e.hp*.5;
  let tx=e.base,ty=e.homeY;
  if(type==='kite'){tx+=Math.sin(e.age*1.05+e.bellSlot)*110;ty+=Math.sin(e.age*.9)*45;}
  if(type==='needle'){if(!e.wind)tx+=Math.sin(e.age*.48+e.bellSlot)*55;}
  if(type==='loom'||type==='spool'){tx+=Math.sin(e.age*.6+e.bellSlot)*65;ty+=Math.sin(e.age*.77)*24;}
  if(type==='glasswright'){tx=W*(.5+(lo?.32:.25)*Math.sin(e.age*.59));ty=170+Math.sin(e.age*.53)*48;}
  if(type==='anchor'){ty+=Math.sin(e.age*.8+e.bellSlot)*13;}
  if(e.wind&&['needle','glasswright'].includes(type))tx=e.x;
  if(!state.arcade?.bellRun||state.arcade.held!==e){e.x=clamp(step(e.x,tx,type==='glasswright'?260:145),e.r+18,W-e.r-18);e.y=step(e.y,ty,e.y<0?220:boss?110:165);}
  if(e.y<65)return;
  if(type==='glasswright'&&lo&&!e.mirrorBreak){e.mirrorBreak=true;announce('GLASSWRIGHT   /   MIRROR SPLIT',2);enemy('kite',W*.18,0,2);enemy('kite',W*.82,1,2);sfx('echo');}
  if(type==='listener'&&e.hull<e.hp*.48&&!e.echoBreak){e.echoBreak=true;announce('CORE SURGE   /   TWO TENDERS INBOUND',2);enemy('spool',W*.2,0,2);enemy('spool',W*.8,1,2);sfx('cut');}
  if(e.wind){e.wind.left-=dt;if(e.wind.left>0)return;
   const w=e.wind;e.wind=null;e.bellAt=HULLS[type].pace*({easy:1.18,medium:1,hard:.90,q:.78}[state.difficulty])*(lo?.77:1);
   if(type==='kite'){bolt(e,w.a,295,9);}
   else if(type==='needle'||type==='glasswright'){for(const spread of type==='needle'?[-.029,.029]:[-.09,-.045,0,.045,.09])bolt(e,w.a+spread,440,12,w.cargo);sfx('lock');}
   else if(type==='loom'||type==='spool'){if(type==='spool')mine(e);for(const spread of [-.60,-.36,0,.36,.60])bolt(e,w.a+spread,228,8);}
   else if(type==='anchor'){for(const spread of [-.11,.11])bolt(e,w.a+spread,260,10);}
   else if(type==='listener'){const open=w.a;for(let j=-5;j<=5;j++)if(Math.abs(j*.14-open)>.15)bolt(e,j*.14,245,13);sfx('cut');}
   return;
  }
  e.bellAt-=dt;if(e.bellAt>0)return;const cargo=type==='needle'&&Boolean(state.bell)&&missions[b.index].kind==='escort',target=cargo?convoyPos():{x:state.player.x,y:PY};
  let a=aim(target.x,target.y,e);if(type==='listener')a=clamp(a+(e.echoBreak?.32*Math.sin(e.age*.9):0),-.49,.49);const wind=type==='glasswright'?1.12:type==='needle'?.94:type==='listener'?1.48:.48;
  e.wind={a,cargo,left:wind,time:wind};if(type==='needle'||type==='listener')sfx('echo');
 }
 function marker(x,y,kind){return{x:W*x,y,kind};}
 function reached(m){return Boolean(m&&Math.hypot(state.player.x-m.x,PY-m.y)<64);}
 function atSea(){return state.enemies.some(e=>e.hull>0);}
 function complete(){const b=state.bell;if(b.clearAt!=null)return;b.clearAt=state.time+2.15;b.phase='clear';state.shots=state.shots.filter(s=>s.side!=='enemy');state.beams=[];sfx('lift');announce('OPERATION COMPLETE   /   CHANNEL SECURED',2.1);}
 function mine(e){const b=state.bell??state.arcade?.bellRun;if(b.mines.length>=3)return;const dx=e.travel*(57+22*Math.sin(e.age));b.mines.push({x:clamp(state.player.x+dx,65,W-65),y:clamp(PY+17*Math.cos(e.age),350,H-95),life:2.2});}
 function advance(dt){const b=state.bell,m=missions[b.index];if(b.phase==='clear'){if(state.time>=b.clearAt){if(b.index===5){b.won=true;b.cleared=6;write();brief(true);}else setup(b.index+1);}return;}
  b.elapsed+=dt;b.cool+=dt;
  for(const z of b.mines){z.life-=dt;if(z.life<=0){burst(z.x,z.y,'#efb977',16);if(Math.hypot(state.player.x-z.x,PY-z.y)<72)damage(state.player,17,z.x,z.y);sfx('beat');}}
  b.mines=b.mines.filter(z=>z.life>0);b.pulse=Math.max(0,b.pulse-dt);
  if(b.index===1){b.burns=Math.min(5,Math.floor(b.elapsed/12));if(b.cargo<=0){b.failed='Both freighters have broken formation. Keep amber rounds off their engines.';state.player.hull=0;return;}
   if(b.wave<m.waves.length&&b.elapsed>=[1,13,25,37,49][b.wave])sendWave();
   if(b.burns===5&&!atSea())complete();return;}
  if(b.index===2){if(!b.marker){const coords=[[.24,445],[.74,612],[.48,733]];if(b.points<3){b.marker=marker(...coords[b.points],'scan');b.marker.baseX=b.marker.x;b.marker.baseY=b.marker.y;b.hold=0;sendWave();}}
   if(b.marker){b.marker.x=b.marker.baseX+12*Math.sin(b.elapsed*.32);b.marker.y=b.marker.baseY+9*Math.cos(b.elapsed*.4);}
   if(reached(b.marker)){b.hold+=dt;if(b.hold>=4.8){b.points++;b.marker=null;sfx('ping');announce('HYDROPHONE '+b.points+' / 3   •   TRACE RESOLVED',1.4);}}
   if(b.points===3)complete();return;}
  if(b.index===4&&b.wave>0&&b.found<b.wave&&!state.enemies.some(e=>e.bellHull==='spool'&&e.hull>0)&&!b.marker){
   b.marker=marker([.3,.72,.49][b.found],[475,676,540][b.found],'capsule');announce('CREW CAPSULE RELEASED   /   FLY INTO ORANGE RING',3);}
  if(b.marker&&reached(b.marker)){sfx('lift');b.marker=null;b.found++;if(b.index===0){complete();return;}announce('LIFE SIGN CONFIRMED   /   '+b.found+' OF 3',1.8);}
  if(!atSea()&&state.time>=b.next){if(b.wave<m.waves.length){if(b.index!==4||b.found>=b.wave){sendWave();b.next=state.time+2.35;}}
   else if(b.index===0&&!b.marker){b.marker=marker(.57,465,'recorder');announce('PICKET CLEAR   /   RECOVER THE RECORDER',3);}
   else if(b.index!==0&&(b.index!==4||b.found===3))complete();}
 }
 function stat(){
  const b=state.bell,i=b.index,alive=state.enemies.filter(e=>e.hull>0).length,w=missions[i].waves.length;
  if(b.phase==='clear')return{n:1,text:'Operation complete · channel secured'};
  if(i===0)return{n:(b.wave+(b.marker?.6:0))/(w+1),text:b.marker?'RECORDER LOCATED · approach the orange ring':'Picket '+Math.min(w,Math.max(1,b.wave))+' / '+w+' · '+alive+' contacts'};
  if(i===1)return{n:Math.min(.99,b.elapsed/62),text:'Engine burns '+b.burns+' / 5 · convoy hull '+Math.ceil(100*b.cargo/120)+'%'};
  if(i===2)return{n:(b.points+(b.marker?Math.min(1,b.hold/4.8):0))/3,text:'Hydrophones '+b.points+' / 3'+(b.marker?' · lock '+Math.min(100,Math.floor(100*b.hold/4.8))+'%':'')};
  if(i===4)return{n:b.found/3,text:'Crew capsules '+b.found+' / 3'+(b.marker?' · awaiting pickup':'')};
  const boss=state.enemies.find(e=>['listener','glasswright'].includes(e.bellHull)),anchors=state.enemies.filter(e=>e.bellHull==='anchor'&&e.hull>0).length;
  return{n:boss?.55+.43*(1-boss.hull/boss.hp):b.wave*.17,text:boss?(anchors?'CORE SHIELDED · '+anchors+' power anchor'+(anchors>1?'s':''):HULLS[boss.bellHull].name.toUpperCase()+' · '+Math.ceil(boss.hull/boss.hp*100)+'% hull'):('Contacts '+alive+' · squadron '+Math.min(b.wave+1,w)+' / '+w)};
 }
 function paintReadouts(){const b=state.bell,m=missions[b.index],s=stat(),pct=Math.round(s.n*100),total=(b.index+s.n)/missions.length;
  ui.distance.value=ui.distance.max*total;ui.distanceText.textContent=Math.floor(100*total)+'% · BELL LINE';
  ui.sector.textContent='OP '+String(b.index+1).padStart(2,'0')+' / 06';ui.sectorDistance.textContent=pct+'%';ui.sectorProgress.max=100;ui.sectorProgress.value=pct;ui.threat.textContent=s.text;
  ui.build.textContent=b.noSave?'Storage unavailable · progress lasts this session':'Flight log '+b.slot+' · mission-start autosave';
  missionUI.missionGoal.textContent=m.name;missionUI.missionTarget.textContent=m.goal;missionUI.missionProgress.textContent=s.text;
  missionUI.commsSpeaker.textContent=m.who;missionUI.commsMessage.textContent=m.orders;
 }
 function drawAsset(c,n,x,y,w,h){const img=sprite(n);if(!img?.complete||!img.naturalWidth)return false;c.drawImage(img,x-w/2,y-h/2,w,h);return true;}
 function stroke(c,color,width,draw){c.strokeStyle=color;c.lineWidth=width;c.beginPath();draw();c.stroke();}
 function paintField(c){const b=state.bell,m=missions[b.index],t=b.elapsed;c.save();
  // A large, low-contrast landscape behind the play area, never on top of projectiles.
  const img=sprite('field-'+b.index);if(img?.complete&&img.naturalWidth){c.globalAlpha=.74;c.drawImage(img,0,0,W,H);c.globalAlpha=1;}
  for(const z of b.mines){c.save();c.translate(z.x,z.y);c.setLineDash([6,6]);stroke(c,'#ffac68',2,()=>c.arc(0,0,72,0,Math.PI*2));c.setLineDash([]);stroke(c,'#ffd799',3,()=>c.arc(0,0,10+62*(1-z.life/2.2),0,Math.PI*2));c.restore();}
  if(b.index===1){const q=convoyPos();c.save();c.translate(q.x,q.y);
   drawAsset(c,'freighter',-23,0,65,83);drawAsset(c,'freighter',29,17,54,68);
   c.fillStyle='#071923';c.fillRect(-42,61,84,5);c.fillStyle=b.cargo>55?'#80d1b7':'#ffb37b';c.fillRect(-42,61,84*clamp(b.cargo/120,0,1),5);c.font='bold 11px monospace';c.textAlign='center';c.fillStyle='#c9ffe6';c.fillText('KESTREL GROUP',0,80);c.restore();}
  if(b.marker){const q=b.marker,scan=q.kind==='scan',col=scan?'#7be4d4':'#ffc17b',r=54+3*Math.sin(t*2.2);
   c.save();c.translate(q.x,q.y);c.fillStyle=scan?'#104c523d':'#72532b39';c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fill();c.setLineDash([12,8]);
   stroke(c,col,2,()=>c.arc(0,0,r,0,Math.PI*2));c.setLineDash([]);c.rotate(.12*Math.sin(t));
   drawAsset(c,scan?'hydrophone':'capsule',0,0,47,52);c.rotate(-.12*Math.sin(t));
   if(scan)stroke(c,'#fff5bd',5,()=>c.arc(0,0,r-5,-Math.PI/2,-Math.PI/2+2*Math.PI*clamp(b.hold/4.8,0,1)));
   c.fillStyle=col;c.textAlign='center';c.font='bold 13px monospace';c.fillText(scan?'HOLD TO TUNE':q.kind==='recorder'?'FLIGHT RECORDER':'CREW CAPSULE',0,-67);c.restore();}
  if(b.index===5){const boss=state.enemies.find(e=>e.bellHull==='listener');if(boss)for(const a of state.enemies.filter(e=>e.bellHull==='anchor'&&e.hull>0)){c.setLineDash([7,7]);c.lineDashOffset=-t*30;stroke(c,'#f4b16a99',3,()=>{c.moveTo(a.x,a.y);c.lineTo(boss.x,boss.y);});}c.setLineDash([]);}
  c.restore();
 }
 function paintEnemy(c,e){const type=e.bellHull,d=e.r*2.6,h=HULLS[type];c.save();
  if(type==='glasswright'){c.globalAlpha=.22+.1*Math.sin(e.age*11);drawAsset(c,type,W-e.x,e.y+18,d,d);c.globalAlpha=1;}
  if(e.wind){const w=e.wind,progress=1-w.left/w.time;c.save();c.translate(e.x,e.y);c.rotate(-w.a);
   if(['needle','glasswright'].includes(type)){c.setLineDash([6,12]);stroke(c,(w.cargo?'#ffbb6b':'#ff987a')+(progress>.72?'d9':'7a'),progress>.72?3:1.4,()=>{c.moveTo(0,e.r);c.lineTo(0,H);});}
   else if(type==='listener'){stroke(c,'#ffe7ae88',3,()=>c.arc(0,0,e.r+15,Math.PI*.34,Math.PI*.66));
    // In the score-attack mode, preview the exact safe opening in the fan.
    if(state.arcade?.bellRun){c.rotate(w.a);c.setLineDash([6,12]);for(let j=-5;j<=5;j++){const safe=Math.abs(j*.14-w.a)<=.15;c.strokeStyle=safe?'#90eed6a0':'#ffd89445';c.lineWidth=safe?2.4:1;c.beginPath();c.moveTo(Math.sin(j*.14)*e.r,Math.cos(j*.14)*e.r);c.lineTo(Math.sin(j*.14)*H,Math.cos(j*.14)*H);c.stroke();}c.setLineDash([]);}
   }
   c.restore();}
  if(!drawAsset(c,type,e.x,e.y,d,d)){c.fillStyle=h.c;c.beginPath();c.moveTo(e.x-e.r,e.y-e.r/2);c.lineTo(e.x,e.y+e.r);c.lineTo(e.x+e.r,e.y-e.r/2);c.closePath();c.fill();}
  if(e.flash>.05){c.globalAlpha=Math.min(.7,e.flash*2);stroke(c,'#ffffff',3,()=>c.arc(e.x,e.y,e.r+3,0,Math.PI*2));}
  if(type==='listener'||type==='glasswright'){c.font='bold 13px monospace';c.textAlign='center';c.fillStyle='#ffe3bc';c.fillText(h.name.toUpperCase(),e.x,e.y-e.r-35);}
  c.restore();
 }
 function paintHud(c){const b=state.bell,m=missions[b.index],s=stat();c.save();
  const narrow=W<760,h=52,w=Math.min(W-60,narrow?430:550),x=(W-w)/2,y=16;
  c.fillStyle='#091623ed';c.fillRect(x,y,w,h);c.fillStyle=m.color;c.fillRect(x,y,4,h);
  c.fillStyle='#a1b7ca';c.font='bold 11px monospace';c.textAlign='left';c.fillText('BELL LINE    /    OP '+String(b.index+1).padStart(2,'0')+' OF 06     /     '+m.site,x+15,y+17);
  c.fillStyle='#e7f3f5';c.font='bold 15px monospace';c.fillText(s.text,x+15,y+38,w-30);c.fillStyle='#355367';c.fillRect(x+4,y+h-3,w-4,3);c.fillStyle=m.color;c.fillRect(x+4,y+h-3,(w-4)*clamp(s.n,0,1),3);
  if(b.elapsed<6.3&&state.mode==='playing'){c.textAlign='center';c.font='bold 16px sans-serif';c.fillStyle='#071725eb';c.fillRect(W*.15,H-120,W*.7,39);c.fillStyle='#e8f4f1';c.fillText(m.orders,W/2,H-95,W*.65);}
  if(state.notice&&state.time<state.notice.until){c.textAlign='center';c.font='bold 13px monospace';c.fillStyle='#e7e7bc';c.fillText(state.notice.text,W/2,H-45,W-50);}
  c.restore();
 }
 return{missions,start,slots,dismiss,defeat,move,advance,hud:paintReadouts,paintField,paintEnemy,paintHud,stopVoice,syncVoice,convoyHit,enemy,sfx,drawAsset};
})();
