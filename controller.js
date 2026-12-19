'use strict';
// Xbox / standard Gamepad mapping. Input is kept separate from keyboard and touch.
const controllerSupport=(()=>{
 const bindings={7:'Space',5:'KeyE',6:'KeyF',4:'KeyX',2:'KeyR',3:'KeyQ',1:'KeyV',0:'KeyG',11:'KeyT',10:'KeyC'};
 const arenaBindings={7:'Space',5:'KeyQ',6:'KeyW',4:'KeyE',2:'KeyR'};
 const arrows=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
 let previous=[],device=null,lastState=null,lastMode=null;
 let engagedArena=false;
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
 function menuNodes(){
  const selector=ui.quitDialog?.open?'#quitDialog button':'#overlay button:not([disabled]), #overlay select:not([disabled]), #overlay summary';
  return [...document.querySelectorAll?.(selector)??[]]
   .filter(node=>!node.hidden&&node.getClientRects?.().length);
 }
 function menuNavigation(edge){
  if(![0,9,12,13,14,15].some(edge))return;
  if(edge(9)&&state.mode==='paused'){pause();return;}
  if(edge(0)&&state.mode==='story'){dismissStory();return;}
  const nodes=menuNodes();if(!nodes.length)return;
  let focus=document.activeElement,index=nodes.indexOf(focus);
  if(index<0){index=nodes.indexOf(ui.start);if(index<0)index=0;focus=nodes[index];}
  if(edge(12)||edge(13)||edge(14)||edge(15)){
   if(focus.tagName==='SELECT'&&(edge(14)||edge(15))){
    focus.selectedIndex=Math.max(0,Math.min(focus.options.length-1,focus.selectedIndex+(edge(15)?1:-1)));
    focus.dispatchEvent(new Event('change',{bubbles:true}));return;
   }
   const delta=edge(12)||edge(14)?-1:1;nodes[(index+delta+nodes.length)%nodes.length].focus();return;
  }
  if(edge(0)||edge(9)){
   if(focus.tagName==='SELECT'){nodes[(index+1)%nodes.length].focus();return;}
   focus.click?.();
  }
 }
 function step(pad){
  if(!pad||pad.connected===false||pad.mapping!=='standard'){
   clear();previous=[];device=null;status('No standard controller detected · press any button to connect');return;
  }
  if(device!==pad.index){clear();previous=pad.buttons.map((_,i)=>pressed(pad,i));device=pad.index;}
  status('Controller connected · Xbox layout');
  const now=pad.buttons.map((_,i)=>pressed(pad,i)),edge=i=>now[i]&&!previous[i];
  if(lastState!==state||lastMode!==state.mode){clear();lastState=state;lastMode=state.mode;}
  if(document.hidden){clear();previous=now;return;}
  if(ui.quitDialog?.open||state.mode!=='playing'){
   clear();menuNavigation(edge);previous=now;return;
  }
  if(edge(9)){clear();pause();previous=now;return;}
  if(state.station?.docking){clear();previous=now;return;}
  const [x,y]=vector(pad.axes?.[0],pad.axes?.[1]);
  const [ax,ay]=vector(pad.axes?.[2],pad.axes?.[3]);
  const mapping=state.dogfight?arenaBindings:bindings;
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
  for(const [index,code] of Object.entries(mapping)){
   if(!now[index])controllerKeys.delete(code);
   else if(edge(index))handleKeyDown({code,repeat:false,preventDefault(){}},controllerKeys);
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
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();});
  window.addEventListener('gamepaddisconnected',e=>{if(e.gamepad.index===device){clear();device=null;previous=[];}});
 }
 return {step,vector,clear};
})();
