'use strict';
// Xbox / standard Gamepad mapping. Input is kept separate from keyboard and touch.
const controllerSupport=(()=>{
 const bindings={7:'Space',5:'KeyE',6:'KeyF',4:'KeyX',2:'KeyR',3:'KeyQ',1:'KeyV',0:'KeyG',11:'KeyT',10:'KeyC'};
 // Arcade has no docking. L3 provides an alternate primary-fire button.
 const arcadeBindings={...bindings,10:'Space'};
 const buttonNames={0:'A',1:'B',2:'X',3:'Y',4:'LB',5:'RB',6:'LT',7:'RT',10:'L3',11:'R3'};
 const arenaBindings={7:'Space',5:'KeyQ',6:'KeyW',4:'KeyE',2:'KeyR'};
 const arrows=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
 let previous=[],device=null,lastState=null,lastMode=null;
 let engagedArena=false,gamepadActive=false,lastAxes=[0,0,0,0];
 let menuDirection=-1,menuRepeatAt=0,menuScrollAt=null;
 function hint(key){
  if(!gamepadActive)return key;
  const code=key==='Space'?key:'Key'+key;
  if(key==='Space')return 'RT / L3';
  return Object.entries(arcadeBindings).filter(([,value])=>value===code).map(([index])=>buttonNames[index]).join(' / ')||key;
 }
 function setInput(active){
  if(gamepadActive===active)return;
  gamepadActive=active;
  if(ui.gameShell.dataset)ui.gameShell.dataset.input=active?'gamepad':'keyboard';
  if(state.arcade)arcadeMode.refreshPrompts();
 }
 function keyboardInput(){setInput(false);}
 const pressed=(pad,i)=>Boolean(pad.buttons?.[i]?.pressed||pad.buttons?.[i]?.value>.50);
 function vector(x=0,y=0,dead=.22){
  const magnitude=Math.hypot(x,y);
  if(!Number.isFinite(magnitude)||magnitude<=dead)return [0,0];
  const scaled=Math.min(1,(magnitude-dead)/(1-dead));
  return [x/magnitude*scaled,y/magnitude*scaled];
 }
 function clear(){
  controllerKeys.clear();
  if(engagedArena&&state.dogfight)dogfightMode.controllerHelm(0,0,0,0,false);
  engagedArena=false;
 }
 function status(message){
  const element=document.getElementById('controllerStatus');
  if(element&&element.textContent!==message)element.textContent=message;
  if(ui.gameShell.dataset&&ui.gameShell.dataset.controller!==String(device!==null))ui.gameShell.dataset.controller=String(device!==null);
 }
 function resetMenuMotion(){menuDirection=-1;menuRepeatAt=0;menuScrollAt=null;}
 function menuNodes(){
  const controls='button:not([disabled]), select:not([disabled]), input[type="range"]:not([disabled]), summary';
  const gather=root=>[...document.querySelectorAll?.(controls.split(', ').map(s=>root+' '+s).join(', '))??[]];
  const nodes=ui.quitDialog?.open?gather('#quitDialog'):gather('#overlay');
  // Pause settings live in the console, rather than inside the overlay.
  if(!ui.quitDialog?.open&&state.mode==='paused')nodes.push(...gather('#missionSettingsPanel'),...gather('#audioSettingsPanel'));
  if(!ui.quitDialog?.open&&['briefing','paused','lost','won'].includes(state.mode)&&ui.menuButton)nodes.push(ui.menuButton);
  return [...new Set(nodes)].filter(node=>!node.hidden&&!node.disabled&&node.getClientRects?.().length);
 }
 function focusMenu(node){
  if(!node)return;
  node.focus?.({preventScroll:true});
  node.scrollIntoView?.({block:'nearest',inline:'nearest',behavior:'instant'});
 }
 function navigationDirection(now,x,y,time){
  let dir=-1;
  if(now[12]||now[13]||now[14]||now[15]){
   dir=now[12]?12:now[13]?13:now[14]?14:15;
  }else if(Math.max(Math.abs(x),Math.abs(y))>.30){
   dir=Math.abs(y)>=Math.abs(x)?(y<0?12:13):(x<0?14:15);
  }
  if(dir<0){menuDirection=-1;return -1;}
  if(dir!==menuDirection){menuDirection=dir;menuRepeatAt=time+350;return dir;}
  if(time>=menuRepeatAt){menuRepeatAt=time+120;return dir;}
  return -1;
 }
 function scrollMenu(y,time){
  const dt=menuScrollAt===null?16:Math.max(0,Math.min(50,time-menuScrollAt));menuScrollAt=time;
  if(Math.abs(y)<.12)return;
  const focused=document.activeElement;
  const panel=ui.quitDialog?.open?ui.quitDialog:focused?.closest?.('.console')||ui.overlay;
  const distance=y*dt*.75;
  if(panel&&panel.scrollHeight>panel.clientHeight)panel.scrollBy?.({top:distance,behavior:'instant'});
  else if(!ui.quitDialog?.open)window.scrollBy?.({top:distance,behavior:'instant'});
 }
 function menuNavigation(edge,now,x,y,scrollY,time){
  const dir=navigationDirection(now,x,y,time);
  scrollMenu(scrollY,time);
  if(!ui.quitDialog?.open&&(edge(9)||(state.arcade&&edge(8)))&&state.mode==='paused'){pause();return;}
  if(!ui.quitDialog?.open&&edge(0)&&state.mode==='story'){dismissStory();return;}
  if(edge(1)){
   if(ui.quitDialog?.open){ui.quitDialog.close?.('stay');return;}
   const details=document.activeElement?.closest?.('details[open]');
   if(details){details.open=false;focusMenu(details.querySelector('summary'));return;}
   if(state.mode==='paused'){pause();return;}
   if(state.mode==='briefing'&&document.getElementById('dogfightShips')){quitToMenu();return;}
  }
  if(dir<0&&!edge(0)&&!edge(9))return;
  const nodes=menuNodes();if(!nodes.length)return;
  const focus=document.activeElement,index=nodes.indexOf(focus);
  // First navigation selects a visible control without unexpectedly launching a game.
  if(index<0){
   const first=document.getElementById('dogfightShips')?.querySelector?.('button')||nodes[0];
   focusMenu(nodes.includes(first)?first:nodes[0]);return;
  }
  const horizontal=dir===14||dir===15,delta=dir===12||dir===14?-1:1;
  if(horizontal&&focus.tagName==='SELECT'){
   const before=focus.selectedIndex;
   focus.selectedIndex=Math.max(0,Math.min(focus.options.length-1,before+delta));
   if(before!==focus.selectedIndex)focus.dispatchEvent(new Event('change',{bubbles:true}));
   return;
  }
  if(horizontal&&focus.type==='range'){
   const before=focus.value;
   if(delta<0)focus.stepDown();else focus.stepUp();
   if(before!==focus.value){focus.dispatchEvent(new Event('input',{bubbles:true}));focus.dispatchEvent(new Event('change',{bubbles:true}));}
   return;
  }
  if(dir>=0){focusMenu(nodes[(index+delta+nodes.length)%nodes.length]);return;}
  if(edge(0)||edge(9)){
   if(focus.tagName==='SELECT'||focus.type==='range'){focusMenu(nodes[(index+1)%nodes.length]);return;}
   focus.click?.();
  }
 }
 function step(pad,time=Date.now()){
  if(!pad||pad.connected===false||pad.mapping!=='standard'){
   clear();resetMenuMotion();previous=[];lastAxes=[0,0,0,0];device=null;setInput(false);status('No standard controller detected · press any button to connect');return;
  }
  const newDevice=device!==pad.index;
  if(newDevice){clear();resetMenuMotion();previous=state.mode==='playing'&&!ui.quitDialog?.open?pad.buttons.map((_,i)=>pressed(pad,i)):[];device=pad.index;lastAxes=[0,0,0,0];}
  status('Controller connected · Xbox layout');
  const now=pad.buttons.map((_,i)=>pressed(pad,i)),edge=i=>now[i]&&!previous[i];
  if(lastState!==state||lastMode!==state.mode){clear();resetMenuMotion();lastState=state;lastMode=state.mode;}
  if(document.hidden){clear();resetMenuMotion();previous=now;return;}
  const [x,y]=vector(pad.axes?.[0],pad.axes?.[1]);
  const [ax,ay]=vector(pad.axes?.[2],pad.axes?.[3]);
  const axes=[x,y,ax,ay];
  if(now.some((down,i)=>down&&(newDevice||edge(i)))||axes.some((v,i)=>Math.abs(v)>.12&&Math.abs(v-lastAxes[i])>.12))setInput(true);
  lastAxes=axes;
  if(ui.quitDialog?.open||state.mode!=='playing'){
   clear();menuNavigation(edge,now,x,y,ay,time);previous=now;return;
  }
  resetMenuMotion();
  if(edge(9)||(state.arcade&&edge(8))){clear();pause();previous=now;return;}
  if(state.station?.docking){clear();previous=now;return;}
  const mapping=state.dogfight?arenaBindings:state.arcade?arcadeBindings:bindings;
  if(state.dogfight){
   const dx=Number(now[15])-Number(now[14]),dy=Number(now[13])-Number(now[12]);
   const [mx,my]=dx||dy?vector(dx,dy,0):[x,y];
   const activity=Boolean(mx||my||ax||ay||Object.keys(mapping).some(i=>now[i]));
   if(activity||(engagedArena&&state.dogfight.controllerDrive)){dogfightMode.controllerHelm(mx,my,ax,ay,true);engagedArena=true;}
   else engagedArena=false;
  }else{
   const desired=[y<-.12||now[12],y>.12||now[13],x<-.12||now[14],x>.12||now[15]];
   arrows.forEach((code,i)=>desired[i]?controllerKeys.add(code):controllerKeys.delete(code));
  }
  // Aggregate aliases so releasing L3 does not cancel RT and vice versa.
  for(const code of new Set(Object.values(mapping))){
   const indices=Object.keys(mapping).filter(i=>mapping[i]===code);
   if(!indices.some(i=>now[i]))controllerKeys.delete(code);
   else if(!indices.some(i=>previous[i])&&indices.some(edge))handleKeyDown({code,repeat:false,preventDefault(){}},controllerKeys);
  }
  previous=now;
 }
 function poll(){
  let pads;
  try{pads=navigator.getGamepads?.();}catch{return;}
  const list=[...pads??[]].filter(p=>p?.connected&&p.mapping==='standard');
  step(list.find(p=>p.index===device)||list[0]);
 }
 if(typeof navigator!=='undefined'&&navigator.getGamepads&&typeof setInterval==='function'){
  setInterval(poll,1000/60);
  window.addEventListener('blur',clear);
  window.addEventListener('keydown',keyboardInput,{capture:true});
  window.addEventListener('pointerdown',keyboardInput,{capture:true});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();});
  window.addEventListener('gamepaddisconnected',e=>{if(e.gamepad.index===device){clear();resetMenuMotion();device=null;previous=[];lastAxes=[0,0,0,0];setInput(false);}});
 }
 arcadeMode.setKeyHints(hint);
 return {step,vector,clear,hint,keyboardInput,isActive:()=>gamepadActive};
})();
