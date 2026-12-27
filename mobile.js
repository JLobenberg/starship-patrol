'use strict';
// Touch controls share the existing simulated input paths; no separate physics.
const mobileControls=(()=>{
 const STORAGE='starship-patrol.control-layout';
 const setting=document.getElementById('controlLayout'),shell=document.getElementById('gameShell');
 const joystick=document.getElementById('mobileJoystick'),knob=document.getElementById('mobileKnob');
 const aimHelp=document.getElementById('mobileAimHelp'),weaponGrid=document.getElementById('mobileWeapons');
 const hint=document.getElementById('mobileHelp');
 const buttons=new Map(),held=new Map();
 let preference='auto',joystickId=null,aimId=null,session=null,wasActive=false;
 try{const saved=window.localStorage.getItem(STORAGE);if(['auto','mobile','desktop'].includes(saved))preference=saved;}catch{}
 const coarse=()=>window.matchMedia?.('(pointer: coarse)').matches===true;
 const enabled=()=>preference==='mobile'||(preference==='auto'&&coarse());
 const visible=()=>enabled()&&state.mode==='playing'&&!ui.quitDialog?.open;
 const active=()=>visible()&&!state.station?.docking;
 const directional=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'];
 const codeFor=key=>key==='Space'?'Space':'Key'+key;
 function setText(node,value){if(node&&node.textContent!==value)node.textContent=value;}
 function dispatch(key){
  if(!active())return;
  handleKeyDown({code:codeFor(key),repeat:false,preventDefault(){}},touchKeys);
 }
 function release(key){
  touchKeys.delete(codeFor(key));
 }
 function stopJoystick(){
  for(const code of directional)touchKeys.delete(code);
  joystickId=null;
  if(knob?.style)knob.style.transform='translate(-50%,-50%)';
 }
 function reset(){
  if(joystickId!==null)stopJoystick();
  for(const [id,key] of held){release(key);buttons.get(key)?.node.classList?.remove('pressed');}
  held.clear();
  if(aimId!==null){if(state.dogfight)dogfightMode.touchAim(null,'end');aimId=null;}
 }
 function updateJoystick(e){
  if(!active()||state.dogfight)return;
  const rect=joystick.getBoundingClientRect(),radius=Math.max(1,Math.min(rect.width,rect.height)/2);
  const dx=(e.clientX-rect.left-rect.width/2)/radius,dy=(e.clientY-rect.top-rect.height/2)/radius;
  for(const code of directional)touchKeys.delete(code);
  if(dx<-.22)touchKeys.add('ArrowLeft');if(dx>.22)touchKeys.add('ArrowRight');
  if(dy<-.22)touchKeys.add('ArrowUp');if(dy>.22)touchKeys.add('ArrowDown');
  const scale=0.55/Math.max(1,Math.hypot(dx,dy));
  knob.style.transform=`translate(-50%,-50%) translate(${dx*radius*scale}px,${dy*radius*scale}px)`;
 }
 function beginJoystick(e){
  if(!active()||state.dogfight||joystickId!==null)return;
  e.preventDefault();joystickId=e.pointerId;joystick.setPointerCapture?.(e.pointerId);updateJoystick(e);
 }
 function endJoystick(e){if(e.pointerId===joystickId)stopJoystick();}
 const campaignGuns=[
  ['Space','Primary',null,'disruptorChargeText'],['E','Photons','torpedo','torpedoText'],
  ['F','Quantum','quantum','quantumChargeText'],['X','Phaser lance','lance','lanceChargeText'],
  ['R','Phaser array','target','targetChargeText'],['Q','Piercing spread','spread','spreadChargeText'],
  ['V','Phaser fan','barrage','barrageChargeText'],['G','Overload','overload','ultimateChargeText']
 ];
 const shortStatus=v=>String(v||'').replace('READY','Ready').split(' · ')[0];
 function availableWeapons(){
  if(state.dogfight){
   const run=state.dogfight,ship=dogfightMode.SHIPS[run.ship];
   return [['Space','Main gun','Hold'],...ship.guns.map((gun,i)=>{
    const key=['Q','W','E','R'][i],left=Math.max(0,(run.ready[codeFor(key)]||0)-state.time);
    return [key,dogfightMode.WEAPONS[gun].name,left?left.toFixed(1)+'s':'Ready'];
   })];
  }
  if(state.arcade){
   const run=state.arcade,guns=(run.theme==='starfighter'?starfighterMode.ships:arcadeMode.fleet)[run.ship].guns;
   const result=Object.entries(guns).map(([key,[name]])=>{
    const label=run.meters?.[key]?.label?.textContent?.replace(/ \[.*\]$/,'')||name;
    const left=Math.max(0,(run.ready[key]||0)-state.time);
    return [key,label,shortStatus(run.meters?.[key]?.status?.textContent)||(left?left.toFixed(1)+'s':'Ready')];
   });
   if(run.ship==='reckoning')result.push(['T',run.theme==='starfighter'?'Switch lasers':'Switch primary','Mode']);
   return result;
  }
  const result=campaignGuns.filter(([,name,id])=>!id||weaponUnlocked(id)).map(([key,name,id,status])=>[
   key,key==='Space'&&disruptorOnline()?forwardPhaserSelected()?'Forward phaser':'Disruptor':name,
   key==='Space'&&!disruptorOnline()?'Offline':shortStatus(ui[status]?.textContent),key==='Space'&&!disruptorOnline()]);
  if(rebuildStage()>=4)result.push(['T','Switch primary','Mode']);
  const station=safeStation();
  if(station&&!station.used)result.push(['C','Dock',withinDockRange(station)?'Ready':'Approach']);
  return result;
 }
 function paintTelemetry(){
  const p=state.player;
  for(const [id,val,max] of [['Shield',p.shield,p.maxShield],['Hull',p.hull,p.maxHull]]){
   const meter=document.getElementById('mobile'+id);meter.max=max;meter.value=val;
   setText(document.getElementById('mobile'+id+'Text'),Math.ceil(val)+'/'+max);
  }
  if(state.bell){
   setText(document.getElementById('mobileMission'),'Bell Line · '+(state.bell.index+1)+' / 6');
   setText(document.getElementById('mobileEvent'),state.notice&&state.time<state.notice.until?state.notice.text:missionUI.missionProgress.textContent);
   return;
  }
  const run=state.arcade||state.dogfight;
  setText(document.getElementById('mobileMission'),run?'Wave '+Math.max(1,run.wave)+' · '+(run.score||0).toLocaleString()+' pts'+(['arcade','rift','bell-arcade'].includes(run.theme)?' · '+arcadeMode.rankAt(run.score).name:''):'Sector '+Math.max(1,state.next)+' / '+encounters.length);
  let status=state.notice&&state.time<state.notice.until?state.notice.text:
   state.rebuild&&state.rebuild.stage<2?'Emergency power · weapons offline':
   state.counterattack?counterattackStatus():run?(run.foes?.length??state.enemies.length)+' hostiles':state.gate?'Blockade ahead':state.journey?.inCombat?'Clear the patrol':'Push joystick up to advance';
  const comm=state.comms;
  if(comm&&state.time<comm.until&&!run)status=comm.speaker+': '+comm.text;
  if(run?.rift)status=riftwatch.sector(run)[0]+' · '+run.rift.rescued+' rescued';
  if(run?.bellRun)status=bellArcade.status(run);
  if(ambushWarning())status='ENEMY AMBUSH INCOMING';
  if(state.station?.docking)status='Docking / repair in progress';
  setText(document.getElementById('mobileEvent'),status);
 }
 function sync(){
  if(!shell?.dataset)return;
  shell.dataset.mobile=String(enabled());
  const live=active();
  shell.dataset.touchActive=String(visible());
  if(session!==state||(!live&&wasActive)){reset();session=state;}
  wasActive=live;
  if(!visible())return;
  joystick.hidden=Boolean(state.dogfight);aimHelp.hidden=!state.dogfight;
  paintTelemetry();
  const available=new Map(availableWeapons().map(spec=>[spec[0],spec]));
  for(const [key,{node,label,status}] of buttons){
   const spec=available.get(key);node.hidden=!spec;
   if(!spec)continue;
   setText(label,spec[1]);setText(status,spec[2]);
   node.disabled=!live||Boolean(spec[3]);
   node.classList?.toggle('charging',/^[0-9.]+s$/.test(spec[2]));
  }
 }
 function setPreference(value){
  if(!['auto','mobile','desktop'].includes(value))return;
  reset();preference=value;if(setting)setting.value=value;
  try{window.localStorage.setItem(STORAGE,value);}catch{}
  sync();
  if(hint)hint.hidden=!enabled();
 }
 function pressButton(e,key,node){
  if(!active()||node.disabled||held.has(e.pointerId))return;
  e.preventDefault();node.setPointerCapture?.(e.pointerId);
  held.set(e.pointerId,key);node.classList?.add('pressed');dispatch(key);
 }
 function endButton(e){
  const key=held.get(e.pointerId);if(!key)return;
  held.delete(e.pointerId);
  if(![...held.values()].includes(key)){release(key);buttons.get(key)?.node.classList?.remove('pressed');}
 }
 function init(){
  if(!setting?.addEventListener||!weaponGrid?.append)return;
  for(const key of ['Space','E','F','X','R','Q','V','G','W','T','C']){
   const node=document.createElement('button');node.type='button';node.className='mobile-weapon';node.dataset.key=key;node.hidden=true;
   const label=document.createElement('span'),status=document.createElement('small');
   node.append(label,status);weaponGrid.append(node);buttons.set(key,{node,label,status});
   node.addEventListener('pointerdown',e=>pressButton(e,key,node));
   for(const event of ['pointerup','pointercancel','lostpointercapture'])node.addEventListener(event,endButton);
   node.addEventListener('click',e=>{if(e.detail===0){dispatch(key);release(key);}});
   node.addEventListener('contextmenu',e=>e.preventDefault());
  }
  joystick.addEventListener('pointerdown',beginJoystick);
  joystick.addEventListener('pointermove',e=>{if(e.pointerId===joystickId)updateJoystick(e);});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])joystick.addEventListener(event,endJoystick);
  joystick.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('pointerdown',e=>{
   if(!active()||!state.dogfight||e.pointerType==='mouse'||aimId!==null)return;
   e.preventDefault();aimId=e.pointerId;canvas.setPointerCapture?.(e.pointerId);dogfightMode.touchAim(e,'start');
  });
  canvas.addEventListener('pointermove',e=>{if(e.pointerId===aimId&&active())dogfightMode.touchAim(e,'move');});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{
   if(e.pointerId===aimId){dogfightMode.touchAim(null,'end');aimId=null;}
  });
  setting.addEventListener('change',()=>setPreference(setting.value));
  window.addEventListener('blur',reset);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)reset();});
  window.addEventListener('resize',()=>{reset();sync();if(hint)hint.hidden=!enabled();});
  setting.value=preference;sync();if(hint)hint.hidden=!enabled();
 }
 init();
 return {enabled,sync,reset,setPreference,availableWeapons,beginJoystick,endJoystick,updateJoystick,pressButton,endButton};
})();
