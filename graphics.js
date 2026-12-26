'use strict';
// Logical coordinates remain independent of the main canvas backing resolution.
function viewportWidth(c){return c.canvas?.logicalWidth||c.canvas?.width||800;}
function viewportHeight(c){return c.canvas?.logicalHeight||c.canvas?.height||760;}
function enhancedGraphics(){return typeof graphicsQuality!=='undefined'&&(graphicsQuality==='medium'||graphicsQuality==='high');}
const sharpSpriteCache=new WeakMap();
// Cartoony is the original-prototype look: flat geometry, no texture sampling.
function retroGraphics(){return typeof graphicsQuality!=='undefined'&&graphicsQuality==='cartoony';}
function paintRetroShip(c,id,length,enemy=false,theme='fleet'){
 c.save();c.scale(length/100,length/100);if(enemy)c.rotate(Math.PI);
 c.lineWidth=1.6;c.strokeStyle=enemy?'#d5a9a1':'#e3edf1';
 const hull=enemy?'#8e535a':'#a7b9ca',dark=enemy?'#523940':'#647d92',light=enemy?'#ff8270':'#5edcf4';
 function poly(points,color){c.fillStyle=color;c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();c.stroke();}
 function box(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h);c.strokeRect(x,y,w,h);}
 function oval(x,y,w,h,color){c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill();c.stroke();}
 if(enemy&&id==='enemy-4'){
  c.strokeStyle='#a4adb5';oval(0,0,47,49,'#68717a');box(-45,-2,90,4,'#29323a');
  oval(-17.3,21.9,13,15,'#38444a');oval(-17.3,21.9,3,3,'#9eea8a');
 }else if(enemy&&(id==='cube'||id==='sphere')){
  c.strokeStyle='#81d68b';if(id==='cube')box(-43,-43,86,86,'#263c31');else oval(0,0,44,44,'#263c31');
  for(let i=-22;i<=22;i+=22){c.fillStyle='#66c76e';c.fillRect(i-2,-25,4,50);c.fillRect(-25,i-2,50,4);}
 }else if(theme==='starfighter'){
  if(enemy&&id==='enemy-3'){
   poly([[0,-48],[-45,44],[45,44]],'#777d8c');box(-9,12,18,20,'#414b5b');
  }else if(enemy){
   oval(0,0,14,20,dark);for(const side of [-1,1]){box(side*27-8,-32,16,64,hull);box(side*19-9,-5,18,10,dark);}
  }else if(id==='falcon'){
   oval(0,6,42,39,hull);box(-13,-47,26,35,dark);box(-31,30,62,7,light);
  }else if(id==='colossus'){
   box(-15,-49,30,86,hull);box(-34,23,68,23,dark);box(-27,37,54,8,light);
  }else{
   const broad=id==='aurelian'?44:id==='reckoning'?40:30;
   poly([[0,-49],[-12,-16],[-broad,12],[-broad,34],[-12,24],[-9,46],[9,46],[12,24],[broad,34],[broad,12],[12,-16]],hull);
   box(-7,-23,14,20,dark);for(const side of [-1,1])box(side*(broad-9)-4,21,8,19,light);
   if(id==='meridian'){for(const side of [-1,1])box(side*22-7,-27,14,70,dark);}
  }
 }else if(!enemy){
  const heavy=id==='aurelian'||id==='colossus',escort=id==='resolute';
  const width=escort?22:heavy?39:32,engine=heavy?36:escort?25:30;
  box(-8,-25,16,66,dark);box(-engine,10,engine*2,11,dark);
  for(const side of [-1,1]){
   box(side*engine-6,escort?-6:0,12,46,hull);
   box(side*engine-3,15,6,26,light);
  }
  if(id==='colossus')box(-6,24,12,25,light);
  if(id==='aurelian')poly([[0,-47],[-width,-17],[-23,10],[23,10],[width,-17]],hull);
  else oval(0,-22,width,escort?23:26,hull);
  oval(0,-23,escort?8:11,9,dark);box(-5,-28,10,3,light);
 }else if(id==='mine'||id==='turret'){
  oval(0,0,35,35,dark);box(-8,-25,16,50,hull);box(-4,-29,8,12,light);
 }else{
  const boss=['bajork','dreadnought','magpie','needle','anvil','rook','flock','echo'].includes(id);
  const small=['fighter','swarm','scout','skirmisher'].includes(id);
  const width=small?31:boss?47:40;
  const color=boss?'#ad6372':small?'#72936a':hull;
  poly([[0,-48],[-width,16],[-width,39],[-14,23],[0,37],[14,23],[width,39],[width,16]],color);
  box(-7,-14,14,27,dark);box(-4,-18,8,7,light);
  if(!small)for(const side of [-1,1])box(side*(width-9)-4,12,8,22,light);
 }
 c.restore();return true;
}
function paintRetroProjectile(c,s,color){
 const power=weaponVisual(s),hue=color??s.color??power.color;
 const torpedo=/torpedo|bomb|missile|plasma|tricobalt|photon|quantum|transphasic/i.test(s.kind??'')||s.quantum||s.splash>0;
 c.save();c.translate(s.x,s.y);c.rotate(Math.atan2(s.vx??0,-(s.vy??-1)));c.fillStyle=hue;
 if(torpedo){
  const r=Math.max(5,Math.min(15,(s.r??7)));
  c.beginPath();c.moveTo(0,-r*1.4);c.lineTo(r,0);c.lineTo(0,r*1.4);c.lineTo(-r,0);c.closePath();c.fill();
  c.fillStyle='#fff4c9';c.fillRect(-2,-2,4,4);
 }else{
  const w=Math.max(3,Math.min(8,(s.r??5)*.6)),len=s.kind==='phaser'?35:22;
  c.fillRect(-w/2,-len/2,w,len);
 }
 c.restore();
}
function paintRetroShield(c,r,strength,impacts){
 c.save();c.strokeStyle='#66cfff';c.globalAlpha=impacts?.length ? .85 : strength*.3;
 c.lineWidth=impacts?.length?3:1.5;c.beginPath();c.ellipse(0,0,r,r*1.15,0,0,Math.PI*2);c.stroke();c.restore();
}
// A small, cached unsharp mask preserves every original pixel position and alpha.
function sharpenedSprite(art){
 if(!enhancedGraphics()||!art||typeof document.createElement!=='function')return art;
 if(sharpSpriteCache.has(art))return sharpSpriteCache.get(art);
 const w=art.naturalWidth||art.width,h=art.naturalHeight||art.height;
 if(!w||!h||w*h>2000000)return art;
 try{
  const buffer=document.createElement('canvas');buffer.width=w;buffer.height=h;
  const k=buffer.getContext('2d',{willReadFrequently:true});k.drawImage(art,0,0);
  const pixels=k.getImageData(0,0,w,h),source=new Uint8ClampedArray(pixels.data),data=pixels.data,stride=w*4;
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
   const i=y*stride+x*4,alpha=source[i+3];
   if(alpha<180)continue;
   // Avoid outlining transparent edges or pulling color from another atlas cell.
   if(source[i-1]<180||source[i+7]<180||source[i-stride+3]<180||source[i+stride+3]<180)continue;
   for(let j=0;j<3;j++){
    const n=i+j,v=source[n],avg=(source[n-4]+source[n+4]+source[n-stride]+source[n+stride])/4;
    data[n]=v+(v-avg)*.48;
   }
  }
  k.putImageData(pixels,0,0);sharpSpriteCache.set(art,buffer);return buffer;
 }catch{sharpSpriteCache.set(art,art);return art;}
}
function drawSharpSprite(c,art,...args){c.drawImage(sharpenedSprite(art),...args);}
// Painted ship atlas is optional: the original geometry remains a loading fallback.
const shipAtlas=typeof Image==='function'?new Image():null;
if(shipAtlas)shipAtlas.src='assets/ship-atlas.png';
const drazhiArt=typeof Image==='function'?new Image():null;
if(drazhiArt)drazhiArt.src='assets/drazhi-fleet.png';
const flagshipArt=typeof Image==='function'?new Image():null;
if(flagshipArt)flagshipArt.src='assets/flagship-cruiser.png';
const echoArt=typeof Image==='function'?new Image():null;
if(echoArt)echoArt.src='assets/player-flagship.png';
const executionerArt=typeof Image==='function'?new Image():null;
if(executionerArt)executionerArt.src='assets/executioner.png';
const wayfarerArt=typeof Image==='function'?new Image():null;
if(wayfarerArt)wayfarerArt.src='assets/wayfarer.png';
const davisArt=typeof Image==='function'?new Image():null;
if(davisArt)davisArt.src='assets/captain-davis.jpg';
const blockadeWardenArt=typeof Image==='function'?new Image():null;
if(blockadeWardenArt)blockadeWardenArt.src='assets/blockade-warden.jpg';
const transmissionPortraits={davis:davisArt,warden:blockadeWardenArt};
for(const[key,file]of Object.entries({venn:'admiral-venn.jpg',sable:'warden-sable.jpg',sableBorg:'warden-sable-borg.jpg',echo:'echo.svg'})){
 if(typeof Image!=='function')break;
 transmissionPortraits[key]=new Image();transmissionPortraits[key].src=`assets/${file}`;
}
const borgAtlas=typeof Image==='function'?new Image():null;
if(borgAtlas)borgAtlas.src='assets/borg-atlas.png';
const blockadeArt=typeof Image==='function'?new Image():null;
if(blockadeArt)blockadeArt.src='assets/blockade.png';
const skirmisherArt=typeof Image==='function'?new Image():null;
if(skirmisherArt)skirmisherArt.src='assets/skirmisher.png';
const turretArt=typeof Image==='function'?new Image():null;
if(turretArt)turretArt.src='assets/patrol-turret.png';
const squadronArt=typeof Image==='function'?new Image():null;
if(squadronArt)squadronArt.src='assets/patrol-squadrons.png';
const squadronFrames={
 fighter:{x:30,y:29,width:152,height:161,size:39},
 gunship:{x:229,y:3,width:190,height:198,size:75},
 corvette:{x:439,y:9,width:211,height:193,size:85}
};
const eliteArt=typeof Image==='function'?new Image():null;
if(eliteArt)eliteArt.src='assets/elite-fleet.png';
const veteranArt=typeof Image==='function'?new Image():null;
if(veteranArt)veteranArt.src='assets/veteran-fleet.png';
const advancedShipFrames={
 pike:[eliteArt,58,0,133,247,126],
 mortar:[eliteArt,273,1,202,248,132],
 warden:[eliteArt,518,4,216,230,127],
 specter:[eliteArt,0,259,250,216,126],
 adapter:[eliteArt,293,257,165,215,138],
 cutlass:[veteranArt,48,3,232,278,83],
 buckler:[veteranArt,370,25,232,239,94],
 javelin:[veteranArt,95,295,143,344,91],
 viper:[veteranArt,328,342,316,227,91]
};
const repairStationArt=typeof Image==='function'?new Image():null;
if(repairStationArt)repairStationArt.src='assets/repair-station.png';
const wreckSalvageArt=typeof Image==='function'?new Image():null;
if(wreckSalvageArt)wreckSalvageArt.src='assets/wreck-salvage.png';
const wreckFrame=[4,73,811,155];
const wreckPodFrame=[346,308,127,62];
const deepSpaceArt=typeof Image==='function'?new Image():null;
const veilSkyArt=typeof Image==='function'?new Image():null;
if(veilSkyArt)veilSkyArt.src='assets/halcyon-veil.webp';
function paintShipBitmap(c,art,maxWidth,maxHeight){
 if(!art?.complete||!art.naturalWidth)return false;
 const scale=Math.min(maxWidth/art.naturalWidth,maxHeight/art.naturalHeight);
 const width=art.naturalWidth*scale,height=art.naturalHeight*scale;
 drawSharpSprite(c,art,-width/2,-height/2,width,height);
 return true;
}
// New ships are assembled from the original painted hulls, so they share the fleet's style.
// Parts: [art, source x, y, width, height]. Layers: [part, x, y, width, options], in a 200-unit box facing down.
const kitParts={
 pike:[eliteArt,58,0,133,247],mortar:[eliteArt,273,1,202,248],warden:[eliteArt,518,4,216,230],specter:[eliteArt,0,259,250,216],adapter:[eliteArt,293,257,165,215],
 cutlass:[veteranArt,48,3,232,278],buckler:[veteranArt,370,25,232,239],javelin:[veteranArt,95,295,143,344],viper:[veteranArt,328,342,316,227],
 fighter:[squadronArt,30,29,152,161],gunship:[squadronArt,229,3,190,198],corvette:[squadronArt,439,9,211,193],
 flagship:[echoArt,0,0,218,366]
};
const kitRecipes={
 magpie:{size:150,layers:[['specter',0,-10,196],['mortar',0,6,104],['buckler',-58,-22,50],['buckler',58,-22,50]],tint:['#2b3f66',0.55],lights:[['#ffd36a',0,14,9]]},
 needle:{size:136,layers:[['pike',-34,-18,42],['pike',34,-18,42],['javelin',0,4,76]],tint:['#c2306e',0.5],lights:[['#ff8fc4',0,-6,7]]},
 anvil:{size:176,layers:[['gunship',-52,-12,86],['gunship',52,-12,86],['corvette',0,-22,150],['buckler',0,26,96]],tint:['#4a6f96',0.75],lights:[['#8fd0ff',0,22,10]]},
 minelayer:{size:108,layers:[['buckler',0,-44,86],['gunship',0,10,150]],tint:['#8a6a22',0.35],lights:[['#ff6a3d',-30,-56,8],['#ff6a3d',0,-64,8],['#ff6a3d',30,-56,8]]},
 ram:{size:98,layers:[['fighter',-40,-28,76],['fighter',40,-28,76],['pike',0,2,90],['buckler',0,46,66]],tint:['#a32d1c',0.55],lights:[['#ffb35c',0,56,8]]},
 mender:{size:100,layers:[['viper',0,-34,170],['warden',0,10,116]],tint:['#1f9a72',0.4],lights:[['#9dffcf',0,10,16]]},
 courier:{size:90,layers:[['mortar',-40,-6,62],['mortar',40,-6,62],['cutlass',0,4,96]],tint:['#c99a2e',0.4],lights:[['#ffe9a8',0,-60,8]]},
 flock:{size:154,layers:[['specter',0,-10,196],['mortar',0,6,104],['adapter',-56,-20,54],['adapter',56,-20,54]],tint:['#3f7a45',0.6],lights:[['#59e08a',0,14,13],['#59e08a',-56,-20,7],['#59e08a',56,-20,7]]},
 rook:{size:172,layers:[['cutlass',-50,-8,88],['cutlass',50,-8,88],['mortar',0,2,128],['gunship',0,-52,104]],tint:['#8e2430',0.5],lights:[['#ff7b6e',0,26,10]]},
 echo:{size:128,layers:[['flagship',0,0,112,{turn:true}]],tint:['#1f8a4c',0.65],lights:[['#ff3b30',0,42,11],['#59e08a',-36,-46,9],['#59e08a',36,-46,9]]}
};
const kitCache={};
function kitShip(type){
 if(kitCache[type])return kitCache[type];
 const recipe=kitRecipes[type];
 if(typeof document==='undefined'||!recipe.layers.every(([part])=>kitParts[part][0]?.complete&&kitParts[part][0].naturalWidth))return null;
 const canvas=document.createElement('canvas');canvas.width=canvas.height=400;
 const k=canvas.getContext('2d');k.translate(200,200);k.scale(2,2);
 for(const[part,x,y,width,options]of recipe.layers){
  const[art,sx,sy,sw,sh]=kitParts[part],height=width*sh/sw;
  k.save();k.translate(x,y);if(options?.turn)k.rotate(Math.PI);
  k.shadowColor='#000000aa';k.shadowBlur=10;k.drawImage(art,sx,sy,sw,sh,-width/2,-height/2,width,height);k.restore();
 }
 // Repaint the hull colour while keeping the painted shading and panel detail.
 k.globalCompositeOperation='source-atop';
 const shaded=document.createElement('canvas');shaded.width=shaded.height=400;
 const t=shaded.getContext('2d');t.drawImage(canvas,0,0);
 t.globalCompositeOperation='color';t.globalAlpha=recipe.tint[1];t.fillStyle=recipe.tint[0];t.fillRect(0,0,400,400);
 t.globalAlpha=1;t.globalCompositeOperation='destination-in';t.drawImage(canvas,0,0);
 t.globalCompositeOperation='lighter';
 for(const[color,x,y,r]of recipe.lights){
  const cx=200+x*2,cy=200+y*2,glow=t.createRadialGradient(cx,cy,0,cx,cy,r*2);
  glow.addColorStop(0,'#ffffff');glow.addColorStop(0.3,color);glow.addColorStop(1,color+'00');
  t.fillStyle=glow;t.fillRect(cx-r*2,cy-r*2,r*4,r*4);
 }
 return kitCache[type]=shaded;
}
function paintMine(c,size){
 // A studded mine built from the heart of an adapter hull, with painted pike tips as spikes.
 const art=eliteArt;if(!art?.complete||!art.naturalWidth)return false;
 const r=size/2;
 for(let i=0;i<8;i++){c.save();c.rotate(i*Math.PI/4);drawSharpSprite(c,art,58+40,160,53,87,-r*0.14,r*0.3,r*0.28,r*0.7);c.restore();}
 c.save();c.beginPath();c.arc(0,0,r*0.56,0,Math.PI*2);c.clip();drawSharpSprite(c,art,293+25,257+50,115,115,-r*0.6,-r*0.6,r*1.2,r*1.2);c.restore();
 const glow=c.createRadialGradient(0,0,0,0,0,r*0.3);glow.addColorStop(0,'#fff2d0');glow.addColorStop(0.45,'#ff6a3d');glow.addColorStop(1,'#ff6a3d00');
 c.fillStyle=glow;c.beginPath();c.arc(0,0,r*0.3,0,Math.PI*2);c.fill();
 c.strokeStyle='#ff6a3d99';c.lineWidth=1.5;c.beginPath();c.arc(0,0,r*0.62,0,Math.PI*2);c.stroke();
 return true;
}
const shipAtlasCells={player:[0,0,110],scout:[1,0,75],raider:[0,1,100],cruiser:[1,1,145],bajork:[1,1,204],lancer:[0,1,95],bomber:[1,1,118],swarm:[1,0,56]};
const drazhiColumns={scout:0,raider:1,cruiser:2};
const drazhiSprites=new Map();
function paintDrazhi(c,type){
 const size=shipAtlasCells[type][2];
 let sprite=drazhiSprites.get(type);
 if(!sprite){
  const width=drazhiArt.naturalWidth/3;
  sprite=document.createElement('canvas');
  sprite.width=sprite.height=size*2;
  const layer=sprite.getContext('2d');
  layer.imageSmoothingQuality='high';
  layer.drawImage(drazhiArt,width*drazhiColumns[type],0,width,drazhiArt.naturalHeight,0,0,sprite.width,sprite.height);
  // Suppress translucent mist at cell edges while retaining the hull silhouette.
  layer.globalCompositeOperation='destination-in';
  layer.drawImage(sprite,0,0);
  layer.drawImage(sprite,0,0);
  drazhiSprites.set(type,sprite);
 }
 c.save();
 c.shadowColor='#000b';
 c.shadowBlur=7;
 c.shadowOffsetY=4;
 drawSharpSprite(c,sprite,-size/2,-size/2,size,size);
 c.restore();
}
function paintShip(c,type){
 if(retroGraphics()){
  const length=({player:132,bajork:204,dreadnought:112,mine:62,turret:90,cube:225,sphere:57,skirmisher:82})[type]??kitRecipes[type]?.size??advancedShipFrames[type]?.[5]??squadronFrames[type]?.size??shipAtlasCells[type]?.[2]??80;
  return paintRetroShip(c,type,length,type!=='player');
 }
 if(type==='dreadnought'){
  const hull=c.createLinearGradient(-49,0,49,0);
  hull.addColorStop(0,'#242631');hull.addColorStop(0.48,'#8d8593');hull.addColorStop(1,'#353040');
  c.fillStyle=hull;c.strokeStyle='#afa2b5';c.lineWidth=1.5;
  c.beginPath();c.moveTo(0,56);c.lineTo(-51,-16);c.lineTo(-43,-43);
  c.lineTo(-24,-30);c.lineTo(24,-30);c.lineTo(43,-43);c.lineTo(51,-16);
  c.closePath();c.fill();c.stroke();
  c.fillStyle='#39313f';c.fillRect(-11,-30,22,27);
  c.fillStyle='#e79d7d';c.fillRect(-8,-26,16,4);
  for(const side of [-1,1]){
   c.fillStyle='#c5a1e8';c.fillRect(side*33-6,-29,12,5);
   c.fillStyle='#b996a5';
   for(let row=0;row<3;row++)c.fillRect(side*(28-row*6)-2,-9+row*10,4,2);
  }
  return true;
 }
 if(Object.hasOwn(drazhiColumns,type)&&drazhiArt?.naturalWidth){
  paintDrazhi(c,type);
  return true;
 }
 if(type==='player'){
  c.save();
  // Place the red beacon on port and keep the bow below the flight meters.
  c.translate(0,13);c.scale(-1.32,1);
  const ready=paintShipBitmap(c,flagshipArt,104,144);
  c.restore();
  if(ready)return true;
 }
 if(type==='bajork'&&paintShipBitmap(c,executionerArt,214,194))return true;
 if(type==='mine'&&paintMine(c,62))return true;
 if(kitRecipes[type]||type==='mine'){
  const size=kitRecipes[type]?.size??44,built=kitRecipes[type]&&kitShip(type);
  if(built)drawSharpSprite(c,built,-size/2,-size/2,size,size);
  else{c.fillStyle='#8a93a5';c.beginPath();c.moveTo(0,size*0.4);c.lineTo(-size*0.35,-size*0.3);c.lineTo(size*0.35,-size*0.3);c.closePath();c.fill();}
  return true;
 }
 const advanced=advancedShipFrames[type];
 if(advanced){
  const [art,x,y,width,height,size]=advanced,scale=size/Math.max(width,height);
  const drawWidth=width*scale,drawHeight=height*scale;
  if(art?.complete&&art.naturalWidth)drawSharpSprite(c,art,x,y,width,height,-drawWidth/2,-drawHeight/2,drawWidth,drawHeight);
  else{
   c.fillStyle='#718093';c.beginPath();c.moveTo(0,drawHeight/2);
   c.lineTo(-drawWidth/2,-drawHeight/3);c.lineTo(drawWidth/2,-drawHeight/3);c.closePath();c.fill();
  }
  return true;
 }
 const frame=squadronFrames[type];
 if(frame){
  const {x,y,width,height,size}=frame,drawHeight=size*height/width;
  if(squadronArt?.complete&&squadronArt.naturalWidth)
   drawSharpSprite(c,squadronArt,x,y,width,height,-size/2,-drawHeight/2,size,drawHeight);
  else{
   c.fillStyle=type==='fighter'?'#dbc1a1':type==='gunship'?'#be9242':'#8668b6';
   c.beginPath();c.moveTo(0,drawHeight/2);c.lineTo(-size/2,-drawHeight/4);c.lineTo(size/2,-drawHeight/4);c.closePath();c.fill();
  }
  return true;
 }
 if(type==='skirmisher'){
  if(!skirmisherArt?.complete||!skirmisherArt.naturalWidth)return false;
  drawSharpSprite(c,skirmisherArt,-41,-41,82,82);
  return true;
 }
 if(type==='turret'){
  if(turretArt?.complete&&turretArt.naturalWidth)drawSharpSprite(c,turretArt,-45,-45,90,90);
  else{
   c.fillStyle='#685b49';c.fillRect(-35,-34,70,68);
   c.fillStyle='#252e3a';c.fillRect(-26,-26,52,52);
   c.fillStyle='#ff9b3c';c.fillRect(-8,21,16,9);
  }
  return true;
 }
 if(type==='cube'||type==='sphere'){
  const size=type==='cube'?225:57;
  if(borgAtlas&&borgAtlas.complete&&borgAtlas.naturalWidth){const sw=borgAtlas.naturalWidth/2;drawSharpSprite(c,borgAtlas,type==='cube'?0:sw,0,sw,borgAtlas.naturalHeight,-size/2,-size/2,size,size);return true;}
  c.fillStyle='#29352c';c.strokeStyle='#70ba7c';c.fillRect(-size*0.35,-size*0.35,size*0.7,size*0.7);c.strokeRect(-size*0.35,-size*0.35,size*0.7,size*0.7);return true;
 }
 if(!shipAtlas||!shipAtlas.complete||!shipAtlas.naturalWidth)return false;
 const cell=shipAtlasCells[type];
 const [column,row,size]=cell,sw=shipAtlas.naturalWidth/2,sh=shipAtlas.naturalHeight/2;
 c.save();
 // Soft silhouette gives a little depth without a black cartoon outline.
 c.shadowColor='#000b';c.shadowBlur=7;c.shadowOffsetY=4;
 drawSharpSprite(c,shipAtlas,column*sw,row*sh,sw,sh,-size/2,-size/2,size,size);
 if(type==='bajork'){
  c.shadowColor='#ffae68';c.shadowBlur=12;c.fillStyle='#ffe2bd';
  for(const port of [-13,13])c.fillRect(port-3,45,6,9);
  c.fillRect(-4,49,8,7);
 }
 if(['lancer','bomber','swarm'].includes(type)){c.shadowBlur=5;c.fillStyle=type==='lancer'?'#e9b2ff':type==='bomber'?'#ff9a7a':'#87edc4';c.fillRect(-2,size*0.26,4,8);c.strokeStyle=c.fillStyle;c.lineWidth=0.65;c.beginPath();c.moveTo(-size*0.18,3);c.lineTo(0,12);c.lineTo(size*0.18,3);c.stroke();}
 c.shadowBlur=0;c.shadowOffsetY=0;c.globalCompositeOperation='screen';
 const engine=c.createRadialGradient(0,size*0.28,0,0,size*0.28,size*0.26);
 engine.addColorStop(0,type==='player'?'#63cfff26':'#ff9c6020');engine.addColorStop(1,'#0000');
 c.fillStyle=engine;c.fillRect(-size/2,-size/2,size,size);c.restore();return true;
}
const regionArt=[];
if(deepSpaceArt){
 deepSpaceArt.addEventListener('load',()=>{regionArt.length=0;});
 deepSpaceArt.src='assets/deep-space.png';
}
// The beacon centers are 32 units either side of the saucer center.
function paintSaucerCharge(c,beam,time){
 const remaining=beam.start-time;
 if(remaining < -0.1)return;
 c.save();
 c.globalCompositeOperation='lighter';
 const travel=Math.min(1,Math.max(0,(FORWARD_CHARGE-remaining)/0.08));
 const centerY=-22;
 function spark(x,y,radius,opacity){
  const glow=c.createRadialGradient(x,y,0,x,y,radius);
  glow.addColorStop(0,'#fff9d5');glow.addColorStop(0.22,'#ffb745');glow.addColorStop(0.5,'#f7601677');glow.addColorStop(1,'#ff400000');
  c.globalAlpha=opacity;c.fillStyle=glow;
  c.fillRect(x-radius,y-radius,radius*2,radius*2);
 }
 if(remaining>0){
  for(const side of [-1,1]){
   for(let i=8;i>=0;i--){
    const phase=travel-i*0.035;
    if(phase<0)continue;
    const theta=phase*Math.PI/2;
    const x=side*32*Math.cos(theta),y=centerY-(FORWARD_BOW+centerY)*Math.sin(theta);
    spark(x,y,i===0?8:4,1-i/9);
   }
  }
 }
 if(travel===1){
  const fade=Math.min(1,1+remaining/0.1);
  spark(0,-FORWARD_BOW,14,fade);
  c.scale(1,0.16);spark(0,-FORWARD_BOW/0.16,20,fade*0.65);
 }
 c.restore();
}
// Follow the long blue nacelle strips on the cruiser.

function paintPropulsion(c,thrust,vx,time,engines){
 if(thrust<0.01)return;
 const [offsetX,offsetY]=engines??[25.3,56];
 c.save();
 c.globalCompositeOperation='lighter';
 for(const side of [-1,1]){
  c.save();
  c.translate(side*offsetX,offsetY);
  const power=thrust*(0.94+0.06*Math.sin(time*24+side));
  c.globalAlpha=power;
  c.save();
  c.scale(1,2.25);
  const halo=c.createRadialGradient(0,0,0,0,0,14);
  halo.addColorStop(0,'#449effcc');halo.addColorStop(0.45,'#1564ef68');halo.addColorStop(1,'#0439cf00');
  c.fillStyle=halo;c.fillRect(-14,-14,28,28);
  c.restore();
  const core=c.createLinearGradient(0,-15,0,17);
  core.addColorStop(0,'#77eaff00');core.addColorStop(0.24,'#b5fdff');core.addColorStop(0.8,'#61dfff');core.addColorStop(1,'#67cfff00');
  c.fillStyle=core;c.fillRect(-1.4,-15,2.8,32);
  c.translate(0,25);
  c.rotate(vx/1250);
  const length=8+21*power;
  const wake=c.createLinearGradient(0,0,0,length);
  wake.addColorStop(0,'#93edffdd');wake.addColorStop(0.28,'#359cff85');wake.addColorStop(1,'#133bff00');
  c.fillStyle=wake;c.beginPath();c.moveTo(-3,0);c.quadraticCurveTo(-5,7,0,length);c.quadraticCurveTo(5,7,3,0);c.fill();
  c.restore();
 }
 c.restore();
}
// The integrity display uses the same hull as the flight view, at a fixed 200-unit scale.
const integrityScreen=document.getElementById('integrityScreen');
const integrityContext=integrityScreen.getContext('2d');
const damageAtlas=new Image();
damageAtlas.src='assets/flagship-damage.png';
// Source centers and hot spots follow the openings in the 1536 x 1024 atlas.
const hullStages=[
 {center:263,hotspots:[]},
 {center:765,hotspots:[{x:-21,y:55,size:11},{x:-1,y:101,size:11}]},
 {center:1270,hotspots:[
  {x:-20,y:31,size:10},{x:31,y:69,size:9},{x:-27,y:69,size:8},
  {x:0,y:101,size:9},{x:35,y:145,size:9}
 ]}
];
let lastIntegrityFrame='';
function paintIntegrity(player,time,arcadeShip){
 if(!flagshipArt?.naturalWidth||!integrityScreen.offsetHeight)return;
 const fraction=Math.max(0,player.hull/player.maxHull);
 const stage=damageAtlas.naturalWidth?(fraction<0.25?3:fraction<0.5?2:fraction<0.75?1:0):0;
 const frame=stage>=2?Math.floor(time*24):0;
 const alternateShip=arcadeShip&&(arcadeShip!=='reckoning'||state.arcade?.theme==='starfighter');
 const key=stage+':'+frame+':'+(arcadeShip??'')+':'+(state.arcade?.theme??'')+':'+(typeof graphicsQuality==='undefined'?'':graphicsQuality);
 if(key===lastIntegrityFrame)return;
 const c=integrityContext;
 c.setTransform(2,0,0,2,100,0);
 c.clearRect(-50,0,100,200);
 if(retroGraphics()){c.save();c.translate(0,100);paintRetroShip(c,arcadeShip||'player',100,false,state.arcade?.theme);c.restore();lastIntegrityFrame=key;return;}
 if(alternateShip&&paintArcadeShip(c,arcadeShip,0,100,160)){
  lastIntegrityFrame=key;
  return;
 }
 if(!alternateShip)lastIntegrityFrame=key;
 c.save();
 c.scale(-1,1);
 const sprite=hullStages[stage-1];
 if(sprite){
  drawSharpSprite(c,damageAtlas,sprite.center-190,16,380,992,-50,0,100,200);
 }else{
  drawSharpSprite(c,flagshipArt,-65.75,0,131.5,200);
 }
 c.restore();
 if(!sprite)return;
 const critical=stage===3;
 for(const site of sprite.hotspots){
  const {x,y,size}=site;
  const flicker=0.8+0.13*Math.sin(time*21+x)+0.07*Math.sin(time*39+y);
  const radius=size*flicker*(critical?1.25:0.72);
  const glow=c.createRadialGradient(x,y,0,x,y,radius);
  glow.addColorStop(0,'#fff7b9');glow.addColorStop(0.18,'#ffad31');
  glow.addColorStop(0.45,'#ff4800b0');glow.addColorStop(1,'#ff230000');
  c.fillStyle=glow;c.fillRect(x-radius,y-radius,radius*2,radius*2);
  if(!critical)continue;
  const phase=(time*1.65+Math.abs(x)*0.37)%1;
  c.save();c.translate(x,y);c.rotate(Math.sign(x)*0.5);
  c.fillStyle='#ff9311cf';c.beginPath();c.moveTo(-4,1);
  c.quadraticCurveTo(-5,-4,Math.sin(time*25+x)*3,-size*flicker);
  c.quadraticCurveTo(6,-3,3,1);c.fill();
  c.fillStyle='#fff1a1';c.fillRect(-1.5,-5,3,6);
  c.globalAlpha=1-phase;c.strokeStyle='#ffdb7b';c.lineWidth=1.7;
  for(let i=-1;i<=1;i++){
   const dx=(i+Math.sin(x+i)*0.45)*phase*12,dy=-phase*(19+6*Math.cos(x+i));
   c.beginPath();c.moveTo(dx,dy);c.lineTo(dx*1.15,dy-3);c.stroke();
  }
  c.restore();
 }
}
function paintShieldPhase(c,impacts,strength){
 if(retroGraphics()){paintRetroShield(c,60,strength,impacts);return;}
 if(!impacts.length)return;
 const critical=strength<0.25;
 const color=critical?'#ff9e56':'#58caff';
 c.save();
 c.globalCompositeOperation='screen';
 for(const hit of impacts){
  const age=1-hit.life/0.55;
  const fade=(1-age)**1.6;
  // Project the strike direction onto the ship's elongated shield envelope.
  const angle=Math.atan2(45*Math.sin(hit.angle),63*Math.cos(hit.angle));
  const x=45*Math.cos(angle),y=63*Math.sin(angle);
  const radius=17+age*31;
  const flare=c.createRadialGradient(x,y,0,x,y,radius);
  flare.addColorStop(0,'#f2ffff');flare.addColorStop(0.28,color+'aa');flare.addColorStop(1,color+'00');
  c.globalAlpha=fade;c.fillStyle=flare;c.fillRect(x-radius,y-radius,radius*2,radius*2);
  for(const delay of [0,0.13]){
   const t=age-delay;
   if(t<0)continue;
   const span=0.12+1.25*(1-(1-t)**2);
   const offset=5*Math.sin(t*Math.PI*2);
   c.lineWidth=delay?1:2.2;
   c.strokeStyle=delay?color:'#e1faff';
   c.globalAlpha=fade*(delay?0.7:1);
   c.shadowBlur=9;c.shadowColor=color;
   c.beginPath();c.ellipse(0,0,45+offset,63+offset,0,angle-span,angle+span);c.stroke();
  }
  c.shadowBlur=0;
 }
 c.restore();
}
function paintShield(c,r,strength,impacts,time){
 if(retroGraphics()){paintRetroShield(c,r,strength,impacts);return;}
 c.save();c.scale(1,1.15);
 if(strength>0){
  const flicker=strength<0.25?0.55+0.25*Math.sin(time*31):1;
  const membrane=c.createRadialGradient(-r*0.25,-r*0.3,r*0.2,0,0,r);
  membrane.addColorStop(0,'#74b7dd00');membrane.addColorStop(0.8,'#3979c508');membrane.addColorStop(1,`rgba(100,195,255,${0.06*strength*flicker})`);
  c.fillStyle=membrane;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fill();
  c.globalAlpha=(0.04+0.11*strength)*flicker;c.strokeStyle='#a3dafa';c.lineWidth=0.8;c.stroke();c.globalAlpha=1;
 }
 for(const impact of impacts){
  if(impact.layer==='secondary')continue;
  const age=0.55-impact.life,alpha=impact.life/0.55,angle=impact.angle;
  c.save();c.shadowColor='#70c5ff';c.shadowBlur=18;
  for(let ring=0;ring<4;ring++){
   c.globalAlpha=alpha*(1-ring*0.19);c.strokeStyle=ring===0?'#e4f6ff':'#539aff';c.lineWidth=ring===0?2.2:0.9;
   const spread=0.08+age*1.4+ring*0.07;c.beginPath();c.arc(0,0,r+Math.sin(age*20-ring)*2,angle-spread,angle+spread);c.stroke();
  }
  // Wavering filaments travel sideways around the shield surface.
  c.lineWidth=0.7;c.strokeStyle='#b3eaff';c.globalAlpha=alpha*0.7;c.beginPath();
  for(let j=0;j<15;j++){const a=angle-0.4+j*0.055,rr=r-3+Math.sin(j*2+age*55)*3;const x=Math.cos(a)*rr,y=Math.sin(a)*rr;j?c.lineTo(x,y):c.moveTo(x,y);}c.stroke();
  const x=Math.cos(angle)*r,y=Math.sin(angle)*r,g=c.createRadialGradient(x,y,0,x,y,21+age*30);g.addColorStop(0,`rgba(215,245,255,${alpha*0.5})`);g.addColorStop(0.3,`rgba(68,163,255,${alpha*0.2})`);g.addColorStop(1,'#0000');c.fillStyle=g;c.fillRect(x-40,y-40,80,80);c.restore();
 }
 c.restore();
}
const ENEMY_WEAPON_POWER_LEVELS=[
 {scale:0.85,coreWidth:1.1,glow:0.65},
 {scale:0.97,coreWidth:1.4,glow:0.72},
 {scale:1.09,coreWidth:1.7,glow:0.79},
 {scale:1.22,coreWidth:2,glow:0.86},
 {scale:1.35,coreWidth:2.4,glow:0.93},
 {scale:1.5,coreWidth:2.9,glow:1}
];
const PLAYER_WEAPON_COLORS={phaser:'#ff9b42',photon:'#ff664b',quantum:'#9cddff',disruptor:'#6bf49d'};
// Shape and hue identify the launcher. Power changes intensity within that family.
const hostileStyles={
 scout:['dart','#ff405f'],fighter:['streak','#ff83ca'],swarm:['pulse','#ff537f'],
 raider:['fork','#e767ff'],cruiser:['capsule','#9b7aff'],bomber:['torpedo','#ff386b'],
 sphere:['ring','#42ffc4'],cube:['ring','#44ff83'],adapter:['ring','#87ff9d'],
 skirmisher:['streak','#32dfff'],gunship:['rail','#80bcff'],pike:['rail','#61e7ff'],
 javelin:['rail','#b8a1ff'],specter:['crescent','#c873ff'],viper:['torpedo','#ff63c2'],
 mortar:['cluster','#ff5288'],turret:['capsule','#ff4363'],buckler:['ring','#7b9aff'],
 cutlass:['fork','#ff55ac'],warden:['pulse','#6ce0ff'],corvette:['torpedo','#957aff'],
 lightBattery:['dart','#ff91bc'],borgBattery:['streak','#50ff8a'],needle:['dart','#d775ff'],echo:['fork','#ff62a3'],
 rook:['capsule','#ec59cf'],anvil:['torpedo','#ff456d']
};
const hostileFamilies={
 disruptor:['pulse','#ff4967'],phaser:['streak','#49dfff'],railBolt:['rail','#8fcaff'],
 plasma:['torpedo','#d273ff'],siegePlasma:['cluster','#ff4879'],borgPlasma:['ring','#4aff94']
};
function hostileStyle(shot){
 if(shot.bellTint)return [shot.bellCargo?'rail':'dart',shot.bellTint];
 if(shot.owner)return shot.owner.type==='cube'?['beam','#45ff92']:['beam','#bb6bff'];
 if(shot.kind==='railBolt'&&shot.source==='mortar')return hostileFamilies.railBolt;
 return hostileStyles[shot.launcher??shot.source]??hostileFamilies[shot.kind]??hostileFamilies.disruptor;
}
function paintHostileShot(c,s,power,time){
 const {shape,color}=power;
 const r=s.r||5;
 const length=shape==='rail'?44:shape==='streak'?33:shape==='dart'?16:r*3;
 const glow=c.createRadialGradient(0,0,0,0,0,r*2.3);
 glow.addColorStop(0,color);glow.addColorStop(0.42,color+'80');glow.addColorStop(1,color+'00');
 c.fillStyle=glow;c.fillRect(-r*2.3,-r*2.3,r*4.6,r*4.6);
 const trail=c.createLinearGradient(0,0,0,length);
 trail.addColorStop(0,color);trail.addColorStop(1,color+'00');
 c.fillStyle=trail;
 const width=shape==='rail'?2:Math.max(2,r*0.48);
 if(shape!=='ring'&&shape!=='pulse')c.fillRect(-width,0,2*width,length);
 c.fillStyle=color;c.strokeStyle=color;c.lineWidth=2;c.lineCap='round';
 c.globalAlpha=1;
 switch(shape){
  case 'dart':
   c.beginPath();c.moveTo(0,-r*1.45);c.lineTo(r,r);c.lineTo(-r,r);c.closePath();c.fill();
   break;
  case 'fork':
   for(const side of [-1,1]){
    c.fillStyle=trail;c.fillRect(side*3-1.5,0,3,length+4);
    c.fillStyle=color;c.fillRect(side*3-1.5,-r,3,r*2);
   }
   break;
  case 'streak':
  case 'rail':
   c.fillRect(-2,-r,4,length*0.55);
   if(shape==='rail')c.fillRect(-r,-1,2*r,2);
   c.fillStyle='#ecfaff';c.fillRect(-0.85,-r,1.7,length*0.42);
   return;
  case 'capsule':
   c.beginPath();c.ellipse(0,0,r*0.73,r*1.32,0,0,Math.PI*2);c.fill();
   c.fillRect(-r*0.85,r*1.6,r*1.7,2);
   break;
  case 'crescent':
   c.beginPath();c.arc(0,1,r,Math.PI*1.05,Math.PI*1.95);c.stroke();
   break;
  case 'cluster':
   for(let i=0;i<4;i++){
    const angle=time*4+i*Math.PI/2;
    c.beginPath();c.arc(Math.cos(angle)*r*0.8,Math.sin(angle)*r*0.8,r*0.26,0,Math.PI*2);c.fill();
   }
   break;
  case 'ring':
  case 'torpedo':
   c.beginPath();c.arc(0,0,r*(0.93+0.06*Math.sin(time*18)),0,Math.PI*2);c.stroke();
   if(shape==='ring'){
    c.rotate(time*3);c.strokeRect(-r*0.48,-r*0.48,r*0.96,r*0.96);
   }else{
    const flare=c.createRadialGradient(0,0,0,0,0,r*1.55);
    flare.addColorStop(0,'#ffffff');flare.addColorStop(0.28,'#ffeaff');
    flare.addColorStop(0.55,color+'da');flare.addColorStop(1,color+'00');
    c.fillStyle=flare;c.fillRect(-r*1.6,-r*1.6,r*3.2,r*3.2);
    c.save();c.scale(1.6,0.17);c.fillRect(-r*1.6,-r*1.6,r*3.2,r*3.2);
    c.restore();
   }
   break;
  default:
   c.beginPath();c.arc(0,0,r*0.84,0,Math.PI*2);c.fill();
 }
 c.fillStyle='#fffaff';c.beginPath();c.arc(0,0,Math.max(1.65,r*0.33),0,Math.PI*2);c.fill();
}
function weaponVisual(shot){
 if(shot.side==='enemy'){
  let damage=Number.isFinite(shot.damage)?Math.max(0,shot.damage):0;
  if(typeof difficultyRules==='function')damage=Math.min(damage,difficultyRules().maxHit);
  const tier=damage<10?0:damage<16?1:damage<22?2:damage<30?3:damage<40?4:5;
  const [shape,color]=hostileStyle(shot);
  return {...ENEMY_WEAPON_POWER_LEVELS[tier],shape,color};
 }
 const family=shot.quantum?'quantum':shot.kind==='torpedo'?'photon':shot.kind==='disruptor'?'disruptor':'phaser';
 const scale=shot.quantum?1.5:shot.kind==='torpedo'?1.3:shot.kind==='lance'?1.45:1;
 return{color:PLAYER_WEAPON_COLORS[family],scale,coreWidth:shot.kind==='lance'?2.9:1.8,glow:0.95};
}
function paintWeapon(c,s,time){
 if(retroGraphics()){paintRetroProjectile(c,s);return;}
 c.save();c.translate(s.x,s.y);c.rotate(Math.atan2(s.vy,s.vx)+Math.PI/2);c.globalCompositeOperation='screen';
 const playerDisruptor=s.kind==='disruptor'&&s.side==='player';
 const power=weaponVisual(s),shotColor=power.color;
 c.scale(power.scale,power.scale);c.globalAlpha=power.glow;
 if(s.side==='enemy'){
  paintHostileShot(c,s,power,time);c.restore();return;
 }
 const torpedo=s.kind==='torpedo',phaser=s.kind==='phaser';
 if(phaser){
  // Optical bloom around a fine longitudinal core, without an opaque bolt shape.
  for(const [width,alpha] of [[9,0.055],[4,0.18],[1.35,0.95]]){
   const beam=c.createLinearGradient(0,-38,0,36);
   beam.addColorStop(0,'#0000');beam.addColorStop(0.15,shotColor+'55');
   beam.addColorStop(0.5,width<2?'#fffdf4':shotColor);beam.addColorStop(0.82,shotColor+'66');beam.addColorStop(1,'#0000');
   c.globalAlpha=alpha*power.glow;
   c.strokeStyle=beam;c.lineWidth=width;c.beginPath();c.moveTo(0,-38);c.lineTo(0,36);c.stroke();
  }
 }else{
  // The wake is a translucent plume, rather than the previous solid triangle.
  const length=torpedo?55:playerDisruptor?34:28;
  for(let strand=0;strand<4;strand++){
   const trail=c.createLinearGradient(0,0,0,length);trail.addColorStop(0,shotColor+'aa');trail.addColorStop(1,'#0000');
   c.strokeStyle=trail;c.lineWidth=strand===0?3:0.7;c.beginPath();
   for(let i=0;i<9;i++){const y=i*length/8,x=Math.sin(i*0.8+strand*1.7+time*6)*i*0.12+strand*0.45-0.7;i?c.lineTo(x,y):c.moveTo(x,y);}c.stroke();
  }
  const radius=torpedo?19:11,g=c.createRadialGradient(0,0,0,0,0,radius);
  g.addColorStop(0,s.quantum?'#f1fbff':'#fff5df');g.addColorStop(0.08,s.quantum?'#d8f4ffdd':torpedo?'#ffe7bacc':playerDisruptor?'#d4ffe5ee':'#d9f2e8cc');
  g.addColorStop(0.24,shotColor+'aa');g.addColorStop(0.55,shotColor+'22');g.addColorStop(1,'#0000');
  c.fillStyle=g;c.fillRect(-radius,-radius,radius*2,radius*2);
  if(torpedo){
   c.strokeStyle='#e8c8a73b';c.lineWidth=0.65;c.beginPath();
   for(let i=0;i<=26;i++){const a=i*Math.PI*2/26,r=6.5+Math.sin(a*5+time*19)*1.1;const x=Math.cos(a)*r,y=Math.sin(a)*r*0.72;i?c.lineTo(x,y):c.moveTo(x,y);}c.stroke();
  }
 }
 c.restore();
}
function paintSecondaryShield(c,r,strength,impacts){
 c.save();c.scale(1,1.05);c.strokeStyle='#bda5f3';c.lineWidth=0.9;c.globalAlpha=0.12+strength*0.18;c.beginPath();c.ellipse(0,0,r,r,0,0,Math.PI*2);c.stroke();
 for(const impact of impacts){if(impact.layer!=='secondary')continue;c.globalAlpha=impact.life*1.4;c.shadowColor='#b397fa';c.shadowBlur=14;c.strokeStyle='#e4d5ff';c.lineWidth=2;c.beginPath();const spread=0.2+(0.55-impact.life)*2;c.arc(0,0,r,impact.angle-spread,impact.angle+spread);c.stroke();}c.restore();
}
function paintMuzzle(c,player,y){
 const intensity=Math.min(1,player.disruptorFlash*20);
 if(intensity<=0)return;
 const x=player.x,yy=y-35,radius=15;
 if(retroGraphics()){c.fillStyle=PLAYER_WEAPON_COLORS.disruptor;c.fillRect(x-3,yy-6,6,12);return;}
 c.save();c.globalCompositeOperation='screen';
 const glow=c.createRadialGradient(x,yy,0,x,yy,radius);
 const color=PLAYER_WEAPON_COLORS.disruptor;
 glow.addColorStop(0,`rgba(255,255,240,${intensity*0.85})`);
 glow.addColorStop(0.26,color+'88');
 glow.addColorStop(1,'#0000');
 c.fillStyle=glow;c.fillRect(x-radius,yy-radius,radius*2,radius*2);c.restore();
}
function paintGateField(c,gate,y,time,strength){
 const left=32,right=768;
 const depth=43*strength;
 c.save();
 c.globalCompositeOperation='screen';
 c.globalAlpha=strength;
 const glow=c.createLinearGradient(0,y-depth,0,y+depth);
 glow.addColorStop(0,'#56b9ed00');
 glow.addColorStop(0.35,'#3676d031');
 glow.addColorStop(0.5,'#6ddcff68');
 glow.addColorStop(0.65,'#8274ee31');
 glow.addColorStop(1,'#7166d600');
 c.fillStyle=glow;
 c.fillRect(left,y-depth,right-left,depth*2);

 // Woven energy fronts slide through one another while the center holds.
 for(let strand=-2;strand<=2;strand++){
  const phase=time*(strand%2?2.4:-2.4)+strand*0.9;
  c.strokeStyle=strand%2?'#b7a8ff':'#8debff';
  c.lineWidth=strand===0?2:1;
  c.globalAlpha=strength*(0.28+0.16*Math.sin(phase));
  c.beginPath();
  for(let x=left;x<=right;x+=8){
   const offset=strength*(strand*13+Math.sin(x*0.026+phase)*6+Math.sin(x*0.013-phase)*4);
   if(x===left)c.moveTo(x,y+offset);
   else c.lineTo(x,y+offset);
  }
  c.stroke();
 }

 const sweepX=left+(right-left)*(0.5+0.5*Math.sin(time*1.35));
 const sweep=c.createRadialGradient(sweepX,y,0,sweepX,y,65);
 sweep.addColorStop(0,'#bceeff55');
 sweep.addColorStop(1,'#79aaff00');
 c.globalAlpha=strength;
 c.fillStyle=sweep;
 c.fillRect(left,y-depth,right-left,depth*2);
 const impactAge=time-(gate.fieldHit?.time??-Infinity);
 if(impactAge<0.4){
  const x=gate.fieldHit.x*800/viewportWidth(c);
  const ripple=10+impactAge*185;
  c.globalAlpha=strength*(1-impactAge/0.4)*0.8;
  c.strokeStyle='#cff8ff';
  c.lineWidth=2;
  c.beginPath();
  c.ellipse(x,y,ripple,ripple*0.28,0,0,Math.PI*2);
  c.stroke();
 }
 c.restore();
}
function paintGate(c,gate,y,time,locked=false){
 c.save();
 c.scale(viewportWidth(c)/800,1);
 const visible=y+125>=0;
 if(!visible){c.restore();return;}
 const rules=blockadeRules(gate.sector),damageScale=difficultyRules().damage*BLOCKADE_DAMAGE_SCALE;
 const boltColor=weaponVisual({damage:rules.damage*damageScale,side:'enemy'}).color;
 const painted=!retroGraphics()&&blockadeArt&&blockadeArt.complete&&blockadeArt.naturalWidth;
 if(painted){drawSharpSprite(c,blockadeArt,20,y-125,760,250);if(gate.flash>0){c.globalCompositeOperation='screen';c.globalAlpha=gate.flash;drawSharpSprite(c,blockadeArt,20,y-125,760,250);c.globalAlpha=1;c.globalCompositeOperation='source-over';}}
 else{
 const metal=c.createLinearGradient(0,y-20,0,y+20);metal.addColorStop(0,'#82949e');metal.addColorStop(0.25,'#283940');metal.addColorStop(0.65,'#17252d');metal.addColorStop(1,'#64737c');
 c.fillStyle=metal;c.fillRect(35,y-14,730,28);c.fillStyle='#101820';c.fillRect(65,y-5,670,10);
 for(let x=70;x<750;x+=38){c.fillStyle=(x/38|0)%2?'#ae8750':'#596b72';c.fillRect(x,y-12,16,4);c.fillStyle='#52636b';c.fillRect(x,y+8,20,3);}
 c.shadowColor='#eca76c';c.shadowBlur=gate.flash>0?22:7;c.fillStyle=gate.flash>0?'#fff2c4':'#b07c50';c.fillRect(372,y-24,56,48);c.fillStyle='#15252e';c.fillRect(380,y-17,40,34);c.fillStyle='#f2c78a';c.fillRect(388,y-2,24,4);c.shadowBlur=0;
 }
 const fieldStrength=locked?1:Math.max(0,1-(time-(gate.fieldDroppedAt??-Infinity))/0.45);
 if(fieldStrength>0)paintGateField(c,gate,y,time,fieldStrength);
 c.strokeStyle='#879ba5';c.lineWidth=1;c.strokeRect(372,y-24,56,48);c.fillStyle='#19252c';c.fillRect(300,y-46,200,4);c.fillStyle='#e1aa73';c.fillRect(300,y-46,200*gate.hp/gate.maxHp,4);
 for(const x of[210,590]){
  c.save();
  c.fillStyle=locked?'#344a52':'#9b8061';
  c.fillRect(x-3,y+(painted?57:20),6,4);
  c.restore();
 }
 if(!locked&&gate.muzzleFlash>0){
  c.save();c.globalCompositeOperation='screen';c.globalAlpha=gate.muzzleFlash/0.14;
  for(const x of[210,590]){if(gate.lastVolleyPort&&gate.lastVolleyPort!==x)continue;const yy=y+(painted?60:22),g=c.createRadialGradient(x,yy,0,x,yy,24);g.addColorStop(0,'#fffaf5');g.addColorStop(0.2,boltColor+'aa');g.addColorStop(1,'#0000');c.fillStyle=g;c.fillRect(x-24,yy-24,48,48);}c.restore();
 }
 if(!locked&&gate.heavyCharge){
  const charge=gate.heavyCharge;
  c.fillStyle='#ffce9a';c.font='bold 11px monospace';c.textAlign='center';c.fillText(charge.remaining>0?`SIEGE PLASMA / ${charge.remaining.toFixed(1)}s`:'SIEGE PLASMA / CHARGED',400,y+108);
 }
 c.font='11px monospace';c.textAlign='center';c.fillStyle='#e1c9a9';c.fillText(`SECTOR ${String(gate.sector).padStart(2,'0')} / ARMED BLOCKADE`,400,y-61);if(!gate.boss||locked)c.fillText(locked?'FORCEFIELD ACTIVE / DESTROY DEFENDERS':gate.overdrive?'TURRET OVERDRIVE / FIRE TO BREACH':'FIELD DOWN / TURRETS ONLINE / FIRE TO BREACH',400,y+48);c.restore();
}
function paintAmbushWarning(c,remaining,size,warningTime=5){
 // Four individual red pulses, followed by a steady sign until arrival.
 const elapsed=Math.max(0,warningTime-remaining);
 const reducedMotion=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 const bright=reducedMotion||elapsed<4&&elapsed%1<.5;
 const red=bright?'#ff4149':'#ad252d';
 const center=viewportWidth(c)/2,top=112;
 c.save();
 c.translate(center,top);
 // Oversized red and black caution triangle; no full-screen strobe.
 c.lineJoin='round';
 c.beginPath();c.moveTo(0,0);c.lineTo(76,132);c.lineTo(-76,132);c.closePath();
 c.fillStyle='#080609';c.fill();
 c.strokeStyle='#080609';c.lineWidth=21;c.stroke();
 c.strokeStyle=red;c.lineWidth=10;
 c.shadowColor=red;c.shadowBlur=bright&&!reducedMotion?16:0;c.stroke();
 c.shadowBlur=0;
 // Exclamation mark, thick enough to read even on a scaled-down canvas.
 c.fillStyle=red;
 c.beginPath();c.moveTo(-9,44);c.lineTo(9,44);c.lineTo(5,91);c.lineTo(-5,91);c.closePath();c.fill();
 c.beginPath();c.arc(0,108,7,0,Math.PI*2);c.fill();
 // The caption and arrival countdown remain readable between flashes.
 const width=Math.min(440,viewportWidth(c)-24);
 c.fillStyle='#080609ed';c.fillRect(-width/2,149,width,65);
 c.strokeStyle='#ad252d';c.lineWidth=2;c.strokeRect(-width/2,149,width,65);
 c.textAlign='center';c.fillStyle='#fff2f2';c.font='bold 22px monospace';
 c.fillText('ENEMY AMBUSH INCOMING',0,175,width-12);
 c.fillStyle='#ff9a9e';c.font='bold 14px monospace';
 c.fillText(`${Math.ceil(Math.max(0,remaining))}s / ${size} HOSTILES`,0,199);
 c.restore();
}
function paintPlayerExplosion(c,x,y,age){if(retroGraphics()){c.save();c.globalAlpha=Math.max(0,1-age/1.4);c.strokeStyle='#ffad59';c.lineWidth=4;c.beginPath();c.arc(x,y,20+age*135,0,Math.PI*2);c.stroke();c.restore();return;}c.save();c.globalCompositeOperation='screen';const life=Math.max(0,1-age/1.4),radius=20+age*135,g=c.createRadialGradient(x,y,0,x,y,radius);g.addColorStop(0,`rgba(255,244,215,${life*life})`);g.addColorStop(0.15,`rgba(255,172,80,${life*0.65})`);g.addColorStop(0.5,`rgba(183,67,25,${life*0.25})`);g.addColorStop(1,'#0000');c.fillStyle=g;c.fillRect(x-radius,y-radius,radius*2,radius*2);c.globalAlpha=life*0.6;c.strokeStyle='#ffc695';c.lineWidth=2;c.beginPath();c.ellipse(x,y,radius,radius*0.45,0,0,Math.PI*2);c.stroke();c.restore();}
function paintTargetPhaser(c,trace){
 const dx=trace.endX-trace.x,dy=trace.endY-trace.y,length=Math.hypot(dx,dy);
 if(length===0)return;
 if(retroGraphics()){c.save();c.strokeStyle=weaponVisual(trace).color;c.lineWidth=4;c.globalAlpha=Math.min(1,trace.life/trace.duration*1.7);c.beginPath();c.moveTo(trace.x,trace.y);c.lineTo(trace.endX,trace.endY);c.stroke();c.restore();return;}

 c.save();
 c.translate(trace.x,trace.y);
 c.rotate(Math.atan2(dy,dx));
 c.globalCompositeOperation='screen';
 c.globalAlpha=Math.min(1,trace.life/trace.duration*1.7);

 // The light falls off across the beam, leaving a narrow, bright center.
 const power=weaponVisual(trace),radius=4*power.scale;
 const halo=c.createLinearGradient(0,-radius,0,radius);
 halo.addColorStop(0,power.color+'00');
 halo.addColorStop(0.29,power.color+'55');
 halo.addColorStop(0.5,power.color+'c4');
 halo.addColorStop(0.71,power.color+'55');
 halo.addColorStop(1,power.color+'00');
 c.fillStyle=halo;c.fillRect(0,-radius,length,radius*2);
 c.fillStyle=power.color;c.fillRect(0,-power.coreWidth,length,power.coreWidth*2);
 c.fillStyle='#fffefd';c.fillRect(0,-power.coreWidth/2,length,power.coreWidth);
 c.restore();
}
// The emitter ring, convergence point, warning and collision ray all share the measured dish origin.
function paintDeathStarSuperlaser(c,beam,playerY){
 const length=beam.owner.spriteLength??350,x=beam.x,y=beam.y,dx=beam.aimX-x,dy=(beam.aimY??playerY)-y,
  distance=Math.hypot(dx,dy)||1,ux=dx/distance,uy=dy/distance,focusX=x+ux*length*.205,focusY=y+uy*length*.205,
  endX=beam.blockedX??x+ux*1800,endY=beam.blockedY??y+uy*1800,
  progress=Math.min(1,beam.age/beam.charge),fade=beam.fired?Math.max(0,1-(beam.age-beam.charge)/.45):1,
  retro=retroGraphics();
 c.save();c.globalCompositeOperation=retro?'source-over':'screen';c.lineCap='round';
 function ray(ax,ay,bx,by,width,color,alpha){
  c.globalAlpha=alpha;c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(ax,ay);c.lineTo(bx,by);c.stroke();
 }
 if(!beam.fired){
  c.setLineDash([8,10]);ray(focusX,focusY,endX,endY,2,'#78ff9b',.15+.5*progress);c.setLineDash([]);
 }
 c.shadowColor='#52ff63';c.shadowBlur=retro?0:beam.fired?19:8*progress;
 for(let i=0;i<8;i++){
  const angle=i*Math.PI/4,ax=x+Math.cos(angle)*length*.123,ay=y+Math.sin(angle)*length*.14;
  const power=beam.fired?fade:Math.max(0,(progress-i*.045)/.7)*.66;
  ray(ax,ay,focusX,focusY,beam.fired?4.5:1+progress*2,'#68ff65',Math.min(1,power));
  if(beam.fired&&!retro)ray(ax,ay,focusX,focusY,1.5,'#ddffd1',fade*.9);
 }
 if(beam.fired){
  if(!retro)ray(focusX,focusY,endX,endY,42,'#3dff57',fade*.24);
  ray(focusX,focusY,endX,endY,retro?18:25,'#5bff71',fade);
  if(!retro)ray(focusX,focusY,endX,endY,8,'#deffd9',fade);
 }else if(progress>.5){
  c.globalAlpha=(progress-.5)*1.7;c.fillStyle='#adff9e';c.beginPath();c.arc(focusX,focusY,2+progress*7,0,Math.PI*2);c.fill();
 }
 c.restore();
}
function paintBeam(c,beam,playerY){
 if(beam.superlaser){paintDeathStarSuperlaser(c,beam,playerY);return;}

 const power=weaponVisual({...beam,side:'enemy'}),color=beam.owner?.imperialDeathStar?'#63ff8d':power.color;
 c.save();const dx=beam.aimX-beam.x,dy=(beam.aimY??playerY)-beam.y,length=Math.hypot(dx,dy)||1,endX=beam.blockedX??(beam.x+dx/length*1300),endY=beam.blockedY??(beam.y+dy/length*1300);
 if(!beam.fired){
  const progress=Math.min(1,beam.age/beam.charge);
  c.strokeStyle=color;c.globalAlpha=0.16+0.44*progress;
  c.setLineDash([6,9]);c.lineWidth=1.4;
  c.beginPath();c.moveTo(beam.x,beam.y);c.lineTo(endX,endY);c.stroke();
  c.restore();return;
 }
 if(retroGraphics()){c.strokeStyle=color;c.lineWidth=(beam.owner?.imperialDeathStar?16:4)*power.scale;c.beginPath();c.moveTo(beam.x,beam.y);c.lineTo(endX,endY);c.stroke();c.restore();return;}
 c.globalCompositeOperation='screen';c.strokeStyle=color;c.lineWidth=(beam.owner?.imperialDeathStar?16:4)*power.scale;c.shadowColor=color;c.shadowBlur=beam.owner?.imperialDeathStar?28:16;
 c.beginPath();c.moveTo(beam.x,beam.y);c.lineTo(endX,endY);c.stroke();
 c.lineWidth=beam.owner?.imperialDeathStar?5*power.scale:power.coreWidth;c.strokeStyle='#fff1ff';c.stroke();c.restore();
}
function paintParticle(c,p){
 if(retroGraphics()){c.save();c.globalAlpha=Math.min(1,p.life*2);c.fillStyle=p.color;c.fillRect(p.x,p.y,3,3);c.restore();return;}
 c.save();c.globalCompositeOperation='screen';c.globalAlpha=Math.min(0.85,p.life*1.6);c.strokeStyle=p.color;c.lineWidth=0.7;
 c.beginPath();c.moveTo(p.x,p.y);c.lineTo(p.x-p.vx*0.025,p.y-p.vy*0.025);c.stroke();
 c.fillStyle='#fff0d7';c.globalAlpha*=0.5;c.fillRect(p.x,p.y,0.9,0.9);c.restore();
}
const regionNames=['THE VEIL','ASHEN REACH','HALCYON DRIFT','THE FRACTURE','EMBER FRONT','LAST LIGHT'];
const regionColors=[['#264654','#485866'],['#514136','#66513e'],['#244853','#3c7074'],['#333951','#695c77'],['#542f29','#84533a'],['#243c53','#7a7665']];
function regionBackground(region){
 if(region===0&&enhancedGraphics()&&veilSkyArt?.complete&&veilSkyArt.naturalWidth)return veilSkyArt;
 if(regionArt[region])return regionArt[region];
 if(typeof document.createElement!=='function')return null;
 const buffer=document.createElement('canvas');buffer.width=800;buffer.height=1400;const c=buffer.getContext('2d');
 c.fillStyle='#050a11';c.fillRect(0,0,800,1400);
 if(deepSpaceArt?.complete&&deepSpaceArt.naturalWidth){
  const flipX=region%2===1,flipY=region%3===2;
  c.save();c.translate(flipX?800:0,flipY?1400:0);c.scale(flipX?-1:1,flipY?-1:1);
  c.drawImage(deepSpaceArt,0,0,800,1400);c.restore();
  c.globalCompositeOperation='screen';
  const tint=c.createLinearGradient(0,0,800,0);
  tint.addColorStop(0,regionColors[region][0]+'55');
  tint.addColorStop(0.45,'#0000');
  tint.addColorStop(0.62,'#0000');
  tint.addColorStop(1,regionColors[region][1]+'40');
  c.fillStyle=tint;c.fillRect(0,0,800,1400);
  regionArt[region]=buffer;
  return buffer;
 }
 let seed=region*743+91;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<65;i++){
  const x=random()*1100-150,y=random()*1600-100,r=90+random()*260;
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,regionColors[region][i%2]+'50');g.addColorStop(1,'#0000');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
 }
 // Fine mottling breaks the clouds into dust rather than flat gradient blobs.
 for(let i=0;i<2400;i++){c.globalAlpha=random()*0.06;c.fillStyle=i%2?'#b8c7cb':'#000';c.fillRect(random()*800,random()*1400,1+random()*3,1+random()*3);}c.globalAlpha=1;
 regionArt[region]=buffer;return buffer;
}
const planetArt=[];
let spaceVignette;
function paintPlanet(c,region,x,y,r){
 if(!planetArt[region]){
  const pad=r+28,canvas=document.createElement('canvas');
  canvas.width=canvas.height=pad*2;
  const planet=canvas.getContext('2d');
  const rim=planet.createRadialGradient(pad-r*0.35,pad-r*0.4,r*0.1,pad,pad,r);
  rim.addColorStop(0,regionColors[region][1]);
  rim.addColorStop(0.55,regionColors[region][0]);
  rim.addColorStop(1,'#030710');
  planet.shadowColor=regionColors[region][1];planet.shadowBlur=18;
  planet.beginPath();planet.arc(pad,pad,r,0,Math.PI*2);
  planet.fillStyle=rim;planet.fill();planet.shadowBlur=0;

  planet.clip();planet.globalAlpha=0.12;planet.strokeStyle='#a6bab6';planet.lineWidth=2;
  for(let i=0;i<9;i++){
   planet.beginPath();
   planet.ellipse(pad-18,pad-r+i*r/4,r*0.95,r*0.1,-0.4,0,Math.PI*2);
   planet.stroke();
  }
  planetArt[region]=canvas;
 }
 const texture=planetArt[region];
 c.drawImage(texture,x-texture.width/2,y-texture.height/2);
}
// The sky scrolls without seams: the backdrop repeats mirrored, the planet re-enters from off screen,
// and a change of region fades across instead of cutting.
const REGION_FADE_MS=3000;
let shownRegion=null,fadingRegion=null,fadeStarted=0;
// width is the field's width in the sky's 760-high units: 800 at the base size, more on a wide screen.
// The 800-wide art repeats mirrored sideways so it is never stretched.
function paintRegionSky(c,background,region,distance,width=800){
 const texture=background;
 if(background===veilSkyArt){
  // Keep the image's natural aspect ratio and mirror successive tiles vertically for a seamless scroll.
  const tile=width*background.naturalHeight/background.naturalWidth;
  const offset=(distance*.018)%(tile*2);
  for(let i=-2;i<=Math.ceil(760/tile);i++){
   const y=offset+i*tile;if(y>=760||y+tile<=0)continue;
   c.save();const mirrored=Math.abs(i)%2===1;
   c.translate(0,mirrored?y+tile:y);c.scale(1,mirrored?-1:1);
   c.drawImage(texture,0,0,width,tile);c.restore();
  }
  return;
 }
 const tile=1400,offset=(distance*0.035)%(tile*2),columns=Math.ceil(width/800);
 for(let i=0;i<3;i++){
  const y=offset-tile*2+i*tile;
  if(y>=760||y+tile<=0)continue;
  for(let column=0;column<columns;column++){
   const mirrored=column%2===1;
   c.save();
   c.translate(column*800+(mirrored?800:0),i%2?y+tile:y);
   c.scale(mirrored?-1:1,i%2?-1:1);
   c.drawImage(texture,0,0);
   c.restore();
  }
 }
 const radius=region%3===0?122:88,margin=radius+40,span=760+margin*2;
 paintPlanet(c,region,region%2?width-80:110,(140+margin+distance*0.018)%span-margin,radius);
}
function paintSpace(c,distance,sector,showLabel=true){
 if(retroGraphics()){
  const w=viewportWidth(c),h=viewportHeight(c);c.save();c.fillStyle='#080c1b';c.fillRect(0,0,w,h);
  for(let i=0;i<Math.ceil(w*h/12000);i++){const x=(i*137.73+23)%w,y=((i*247.13+distance*.13)%h+h)%h;c.fillStyle=i%5===0?'#bac9e3':'#465574';const size=i%5===0?2:1;c.fillRect(Math.floor(x),Math.floor(y),size,size);}
  c.restore();return true;
 }
 const region=Math.min(5,Math.floor(Math.max(0,sector-1)/4)),now=typeof performance==='object'?performance.now():0;
 const background=regionBackground(region);
 if(!background)return false;
 if(shownRegion!==region){
  // Only a step into the next region fades; loading or restarting elsewhere switches at once.
  fadingRegion=shownRegion!==null&&region===shownRegion+1?shownRegion:null;
  shownRegion=region;fadeStarted=now;
 }
 // One scale for both axes: a wider screen shows more sky instead of a stretched one.
 const scale=viewportHeight(c)/760,width=viewportWidth(c)/scale;
 c.save();c.scale(scale,scale);
 paintRegionSky(c,background,region,distance,width);
 if(fadingRegion!==null){
  const fade=1-(now-fadeStarted)/REGION_FADE_MS;
  if(fade>0){
   const previousBackground=regionBackground(fadingRegion);
   if(previousBackground){c.save();c.globalAlpha=fade;paintRegionSky(c,previousBackground,fadingRegion,distance,width);c.restore();}
  }
  else fadingRegion=null;
 }
 if(!spaceVignette){
  spaceVignette=document.createElement('canvas');
  spaceVignette.width=800;spaceVignette.height=760;
  const shade=spaceVignette.getContext('2d');
  const gradient=shade.createRadialGradient(400,380,190,400,380,560);
  gradient.addColorStop(0,'#0000');gradient.addColorStop(1,'#000b');
  shade.fillStyle=gradient;shade.fillRect(0,0,800,760);
 }
 c.save();if(background===veilSkyArt)c.globalAlpha=.55;c.drawImage(spaceVignette,0,0,width,760);c.restore();
 c.fillStyle='#a4b7bb';c.font='10px Georgia';if(showLabel)c.fillText(`${String(region+1).padStart(2,'0')} / ${regionNames[region]}`,24,48);
 c.restore();
 return true;
}

function paintWreckfield(c,left,right,y,fraction){
 if(y< -60||y>viewportHeight(c)+60)return;
 c.save();
 if(!retroGraphics()&&wreckSalvageArt?.complete&&wreckSalvageArt.naturalWidth){
  c.save();c.filter='brightness(1.18)';
  c.drawImage(wreckSalvageArt,...wreckFrame,left,y-32,right-left,64);
  c.restore();
 }else{
 c.fillStyle='#302832';c.strokeStyle='#a58879';c.lineWidth=2;
 c.beginPath();c.moveTo(left,y+20);c.lineTo(left+19,y-14);c.lineTo(left+112,y-23);
 c.lineTo(left+240,y-16);c.lineTo(left+350,y-26);c.lineTo(right-70,y-13);c.lineTo(right,y+10);
 c.lineTo(right-45,y+25);c.lineTo(left+130,y+19);c.closePath();c.fill();c.stroke();
 for(let x=left+37;x<right-22;x+=29){
  const offset=Math.sin(x)*9;c.fillStyle='#766064';c.fillRect(x,y+offset,12,2);
  c.fillStyle='#412e36';c.fillRect(x+9,y+offset+7,20,5);
 }
 }
 c.fillStyle='#281c25';c.fillRect(left,y-35,right-left,4);
 c.fillStyle='#efb37d';c.fillRect(left,y-35,(right-left)*fraction,4);
 c.font='bold 12px monospace';c.fillStyle='#ffcca2';c.fillText('BREAKABLE WRECKAGE / SUPPLY CACHE',left+12,y+46);
 c.fillStyle='#9be9d9';c.fillText('OPEN FLIGHT LANE  ›',right+40,y+5);c.restore();
}
function paintShieldPickup(c,item){
 if(retroGraphics()){c.save();c.translate(item.x,item.y);c.fillStyle='#164b55';c.fillRect(-17,-12,34,24);c.strokeStyle='#70f8e5';c.strokeRect(-17,-12,34,24);c.fillStyle='#70f8e5';c.fillRect(-3,-8,6,16);c.fillRect(-8,-3,16,6);c.restore();return true;}
 if(!wreckSalvageArt?.complete||!wreckSalvageArt.naturalWidth)return false;
 const amount=item.amount??25,scale=amount===55?1.25:1;
 c.save();c.translate(item.x,item.y);
 c.shadowColor='#65e4dd';c.shadowBlur=13;
 c.drawImage(wreckSalvageArt,...wreckPodFrame,-23*scale,-11*scale,46*scale,22*scale);
 c.shadowBlur=0;c.fillStyle='#b8ffef';c.textAlign='center';c.font='bold 10px monospace';
 c.fillText(`SHIELDS +${amount}`,0,25*scale);
 c.restore();
 return true;
}
function paintCampaignBoss(c,gate,y,playerY){
 const boss=gate.boss,charging=boss.phase==='charge',center=viewportWidth(c)/2;
 c.save();c.translate(center,y-8);const scale=boss.sprite==='cube'?0.67:1.22;c.scale(scale,scale);paintShip(c,boss.sprite);c.restore();
 c.save();
 c.strokeStyle=charging?'#79caf6':'#ffd18c';c.fillStyle=c.strokeStyle;c.lineWidth=3;
 for(const [index,x] of (charging?bossBatteries(boss):[center]).entries()){
  if(charging){const slow=boss.attack==='sweep'||boss.attack==='pulse'||index===1;c.strokeStyle=weaponVisual({kind:slow?'siegePlasma':'disruptor',damage:(slow?18:14)*difficultyRules().damage*BLOCKADE_DAMAGE_SCALE,side:'enemy'}).color;}
  c.beginPath();c.arc(x,y+53,charging?12:19,0,Math.PI*2);c.stroke();
  if(charging){
   c.save();c.globalAlpha=0.52;c.setLineDash([5,7]);c.lineWidth=1.5;
   c.beginPath();c.moveTo(x,y+53);c.lineTo(bossAimX(boss,x),playerY);c.stroke();c.restore();
  }
 }
 const labelY=Math.max(112,y+110);
 c.textAlign='center';c.font='bold 15px monospace';c.fillText(boss.name,center,labelY);
 c.fillStyle='#19252c';c.fillRect(center-110,labelY+8,220,5);c.fillStyle=charging?'#79caf6':'#ffd18c';c.fillRect(center-110,labelY+8,220*gate.hp/gate.maxHp,5);
 if(boss.maxShield){
  c.fillStyle='#19252c';c.fillRect(center-110,labelY+16,220,4);
  c.fillStyle='#79caf6';c.fillRect(center-110,labelY+16,charging?220*boss.shield/boss.maxShield:0,4);
 }
 c.font='12px monospace';
 c.fillText(charging?`${boss.shield===0?'SHIELDS OFFLINE':'DODGE THE LIT BATTERY'} / ${boss.remaining.toFixed(1)}s`:`EMITTER EXPOSED / FIRE NOW / ${boss.remaining.toFixed(1)}s`,center,labelY+34);
 c.restore();
}
function paintCommanderCharge(c,enemy){
 const weapon=EXECUTIONER_WEAPONS[enemy.volleyCharge.pulse];
 const x=enemy.x+weapon.port,y=enemy.y+53;
 const color=weaponVisual({kind:weapon.kind,side:'enemy',damage:enemy.damage}).color;
 const glow=c.createRadialGradient(x,y,0,x,y,15);
 glow.addColorStop(0,'#f3efff');
 glow.addColorStop(0.32,color+'b0');
 glow.addColorStop(1,color+'00');
 c.save();
 c.fillStyle=glow;
 c.fillRect(x-15,y-15,30,30);
 c.restore();
}
function paintTransmission(c,comms,time){
 if(!comms||time>=comms.until)return;
 const width=viewportWidth(c),left=40,top=viewportHeight(c)-160;
 const portrait=transmissionPortraits[comms.portrait];
 const portraitReady=portrait?.complete&&portrait.naturalWidth;
 const textX=left+(portraitReady?92:17),textWidth=width-left-18-textX;
 c.save();c.fillStyle='#071923eb';c.fillRect(left,top,width-80,84);c.fillStyle='#83cbc1';c.fillRect(left,top,3,84);
 if(portraitReady){
  c.drawImage(portrait,left+13,top+10,64,64);
  c.strokeStyle='#83cbc1';c.strokeRect(left+13,top+10,64,64);
 }
 c.font='bold 12px monospace';c.fillText(comms.speaker,textX,top+22);c.font='14px Georgia';c.fillStyle='#dce9ec';
 const words=comms.text.split(' ');let line='',row=0;
 for(const word of words){const next=line?line+' '+word:word;if(c.measureText(next).width>textWidth&&line){c.fillText(line,textX,top+47+row*19);line=word;if(++row===2)break;}else line=next;}
 if(row<2)c.fillText(line,textX,top+47+row*19);c.restore();
}
function paintConvoyPassage(c,passage,time){
 if(!passage)return;const age=time-passage.at;if(age<0||age>passage.duration)return;
 const width=viewportWidth(c),height=viewportHeight(c),progress=age/passage.duration;
 c.save();
 for(let i=0;i<3;i++){
  const x=width*(0.25+i*0.22),y=height+100-progress*(height+380)+i*60;
  c.save();c.translate(x,y);c.scale(0.48,0.48);paintShip(c,'player');c.restore();
  c.strokeStyle='#8de3d0';c.lineWidth=1;c.beginPath();c.arc(x,y,37,0,Math.PI*2);c.stroke();
 }
 c.textAlign='center';c.font='bold 14px monospace';c.fillStyle='#b8ead5';c.fillText(`CONVOY ${passage.convoy} / FRIENDLY CIVILIANS / ROUTE OPEN`,width/2,254);c.restore();
}
function paintWayfarer(c,ally,time){
 const warp=ally.warpProgress??1;
 c.save();c.translate(ally.x,ally.y);
 if(warp<1){
  const glow=Math.sin(warp*Math.PI),wake=70+300*(1-warp);
  const light=c.createLinearGradient(0,-36,0,wake);
  light.addColorStop(0,'#efffff');light.addColorStop(0.22,'#68dfff');light.addColorStop(1,'#3378ff00');
  c.globalCompositeOperation='screen';c.globalAlpha=glow;
  c.fillStyle=light;
  for(const port of [-19,19])c.fillRect(port-2,-36,4,wake+36);
  c.strokeStyle='#b5efff';c.lineWidth=2;
  c.beginPath();c.ellipse(0,0,9+68*warp,4+18*warp,0,0,Math.PI*2);c.stroke();
  c.globalCompositeOperation='source-over';c.globalAlpha=Math.min(1,warp*1.35);
 }
 if(retroGraphics())paintRetroShip(c,'wayfarer',102);
 else if(!paintShipBitmap(c,wayfarerArt,90,102)){
  c.save();c.rotate(Math.PI);paintShip(c,'corvette');c.restore();
 }
 const scorch=ally.scorch??0;
 if(scorch>0){
  const damage=c.createRadialGradient(18,18,1,18,18,21);
  damage.addColorStop(0,`rgba(25,13,14,${scorch*0.84})`);
  damage.addColorStop(0.6,`rgba(37,19,17,${scorch*0.5})`);
  damage.addColorStop(1,'#0000');
  c.fillStyle=damage;c.fillRect(-4,-4,44,44);
  c.fillStyle='#ffad6c';c.globalAlpha=scorch*(0.52+0.48*Math.sin(time*23));
  c.fillRect(17,17,4,3);c.globalAlpha=1;
 }
 if(ally.impacts?.length)paintShield(c,WAYFARER_HIT_RADIUS+5,0,ally.impacts,time);
 c.restore();
 if(warp<1)return;
 c.save();c.textAlign='center';c.font='bold 11px monospace';c.fillStyle='#99e9d6';
 c.fillText(ally.label??(ally.delivered?'WAYFARER / FRIENDLY':'WAYFARER / REPAIR SHIP'),ally.x,ally.y+50);
 c.restore();
}
function paintWayfarerArrival(c,progress){
 const width=viewportWidth(c),height=viewportHeight(c);
 c.save();
 c.fillStyle='#050912';c.fillRect(0,0,width,57);c.fillRect(0,height-56,width,56);
 c.globalAlpha=Math.min(1,progress*3);c.textAlign='center';
 c.fillStyle='#bdf5f3';c.font='bold 18px Georgia';
 c.fillText('WAYFARER',width/2,height-22);
 c.restore();
}
function paintBajorkEntrance(c,intro,player,playerY){
 const {flagship,elapsed}=intro,width=viewportWidth(c),height=viewportHeight(c);
 const progress=elapsed/BAJORK_ENTRANCE_TIME;
 c.save();
 c.translate(flagship.x,flagship.y);
 const engines=c.createLinearGradient(0,-230,0,-55);
 engines.addColorStop(0,'#a33a1300');engines.addColorStop(1,'#ff944580');
 c.fillStyle=engines;c.globalAlpha=Math.sin(progress*Math.PI)*0.8;
 for(const port of [-23,23])c.fillRect(port-7,-230,14,175);
 c.globalAlpha=1;
 ship(0,0,'bajork',flagship.shield/flagship.maxShield);
 c.restore();
 ship(player.x,playerY,'player',player.shield/player.maxShield);
 c.save();c.fillStyle='#050912';c.fillRect(0,0,width,57);c.fillRect(0,height-92,width,92);
 c.globalAlpha=Math.min(1,progress*2);c.textAlign='center';c.fillStyle='#f7dbba';
 c.font='bold 23px Georgia';c.fillText('THE EXECUTIONER',width/2,height-46);
 c.font='12px monospace';c.fillText('CAPTAIN BAJORK',width/2,height-24);
 c.restore();
}
function paintWayfarerBarrier(c,barrier,time){
 const {y,until}=barrier,width=viewportWidth(c),remaining=until-time;
 const phase=0.72+0.19*Math.sin(time*9)+0.09*Math.sin(time*19);
 c.save();
 c.globalAlpha=phase*Math.min(1,remaining*1.8);
 const haze=c.createLinearGradient(0,y-22,0,y+22);
 haze.addColorStop(0,'#47aaff00');haze.addColorStop(0.45,'#40c7ff40');
 haze.addColorStop(0.55,'#71fbff78');haze.addColorStop(1,'#47aaff00');
 c.fillStyle=haze;c.fillRect(0,y-22,width,44);
 for(const offset of [-5,0,5]){
  c.beginPath();
  for(let x=0;x<=width+12;x+=12){
   const ripple=y+offset+2.4*Math.sin(x/27-time*12+offset);
   if(x===0)c.moveTo(x,ripple);else c.lineTo(x,ripple);
  }
  c.lineWidth=offset===0?2.6:1;c.strokeStyle=offset===0?'#c6fcff':'#63baff';c.stroke();
 }
 const hitAge=time-(barrier.hitAt??-Infinity);
 if(hitAge<0.25){
  const radius=12+hitAge*180;
  const flare=c.createRadialGradient(barrier.hitX,y,0,barrier.hitX,y,radius);
  flare.addColorStop(0,`rgba(226,255,255,${1-hitAge*4})`);flare.addColorStop(1,'#63cfff00');
  c.fillStyle=flare;c.fillRect(barrier.hitX-radius,y-radius,radius*2,radius*2);
 }
 c.globalAlpha=1;c.fillStyle='#071923de';c.fillRect(width/2-113,y+14,226,25);
 c.fillStyle=remaining<2?'#ffd39a':'#c3f6ff';c.font='bold 12px monospace';c.textAlign='center';
 c.fillText(`WAYFARER FORCEFIELD / ${remaining.toFixed(1)}s`,width/2,y+31);
 c.restore();
}
function paintEnemyRecharge(c,enemy,time){
 const radius=enemy.r+13;
 c.save();c.strokeStyle='#8de8ed';c.lineWidth=1.6;c.globalAlpha=0.35+0.2*Math.sin(time*4);
 for(let i=0;i<3;i++){const angle=-time*0.8+i*Math.PI*2/3;c.beginPath();c.ellipse(enemy.x,enemy.y,radius,radius*1.12,0,angle,angle+0.7);c.stroke();}
 const x=enemy.x+32,y=enemy.y-enemy.r-26;
 c.globalAlpha=0.85;c.beginPath();c.moveTo(x-4,y+4);c.lineTo(x,y);c.lineTo(x+4,y+4);c.moveTo(x-4,y+10);c.lineTo(x,y+6);c.lineTo(x+4,y+10);c.stroke();c.restore();
}

function paintRepairStation(c,x,y,time,docking){
 if(y<-185||y>viewportHeight(c)+185)return;
 c.save();c.translate(x,y);
 if(!retroGraphics()&&repairStationArt?.complete&&repairStationArt.naturalWidth){
  drawSharpSprite(c,repairStationArt,58,0,352,326,-185,-171,370,342);
 }else{
  c.fillStyle='#a0b5bc';c.strokeStyle='#6ecdbb';c.lineWidth=3;
  c.beginPath();c.arc(0,-40,91,0,Math.PI*2);c.fill();c.stroke();
  for(const left of [-90,68])c.fillRect(left,0,22,126);
 }
 c.globalCompositeOperation='screen';
 c.fillStyle='#6bf5d5';
 c.globalAlpha=0.46+0.25*Math.sin(time*6);
 for(const dx of [-77,86])c.fillRect(dx-3,129,6,7);
 if(docking){
  c.strokeStyle='#b1ffe6';c.lineWidth=2;c.beginPath();
  c.moveTo(-73,45);c.lineTo(-73,133);c.moveTo(81,45);c.lineTo(81,133);c.stroke();
 }
 c.restore();
}

// A small, reusable cloud layer keeps the first three seconds off the asset path.
let veilMist;
function paintVeilExit(c,x,y,t){
 const w=viewportWidth(c),h=viewportHeight(c),fade=Math.max(0,1-t/3)**1.5;
 if(retroGraphics()){
  c.save();c.globalAlpha=fade*.6;c.fillStyle="#394d79";
  for(let i=0;i<24;i++)c.fillRect((i*353)%w,(i*97+t*220)%h,w*.16+(i%4)*40,5+i%5*4);
  c.restore();return;
 }
 if(!veilMist){
  veilMist=document.createElement('canvas');veilMist.width=600;veilMist.height=630;
  const g=veilMist.getContext('2d');
  let seed=37;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let i=0;i<360;i++){
   const px=rand()*600,py=rand()*630,r=15+rand()**3*134;
   const tint=['#5596cb','#6963ad','#37899d','#b6afff'][i%4];
   const cloud=g.createRadialGradient(px,py,0,px,py,r);
   cloud.addColorStop(0,tint+(r>65?'52':'29'));cloud.addColorStop(1,tint+'00');
   g.fillStyle=cloud;g.fillRect(px-r,py-r,r*2,r*2);
  }
 }
 c.save();c.globalCompositeOperation='screen';c.globalAlpha=fade*0.88;
 c.drawImage(veilMist,-w*.1-t*30,-h*.35+t*110,w*1.25,h*1.43);
 c.globalAlpha=fade*0.47;c.drawImage(veilMist,-w*.26+t*70,-h*.19+t*60,w*1.42,h*1.26);
 c.fillStyle='#b8ecff';
 for(let i=0;i<22;i++){
  c.globalAlpha=fade*(0.04+0.06*Math.sin(i)**2);
  c.fillRect((i*353)%w,(i*97+Math.floor(t*28)*41)%h,64+i*7,1.4);
 }
 c.translate(x,y);
 const tick=Math.floor(t*18);
 if(tick%9<4&&t<2.55){
  const side=tick%18<9?1:-1;
  c.globalAlpha=Math.min(1,fade*2.4);c.shadowColor='#489dff';c.shadowBlur=9;
  c.beginPath();c.moveTo(side*25,46);
  for(let i=1;i<=14;i++)c.lineTo(side*(25-i*1.55+5*Math.sin(18*i+tick)),46-i*5.3);
  c.strokeStyle='#4493ff';c.lineWidth=3;c.stroke();
  c.strokeStyle='#edfcff';c.lineWidth=1.1;c.stroke();
 }
 c.restore();
}
function paintRetrofit(c,rb,now,playerY,report){
 const elapsed=now-rb.t0,ready=rb.stage>=2,integrating=rb.stage===1;
 const hue=ready?'#78f3bd':'#8adfff';
 const pct=Math.min(100,Math.floor(100*elapsed/REBUILD_BOLT_AFTER));
 const label=ready?'DISRUPTOR ONLINE':integrating?'DISRUPTOR INTEGRATION':'EMERGENCY RETROFIT';
 c.save();c.translate((viewportWidth(c)-820)/2,playerY>696?100:786);
 c.fillStyle='#051420f2';c.fillRect(0,0,820,116);
 c.fillStyle=hue;c.fillRect(0,0,4,116);
 c.font='bold 15px monospace';c.fillText('ENGINEERING   /   USS RECKONING',24,24);
 c.font='bold 23px sans-serif';c.fillStyle=ready?hue:'#effaff';c.fillText(label,23,55);
 c.textAlign='right';c.font='bold 21px monospace';c.fillStyle=hue;
 c.fillText(ready?'HOLD SPACE TO FIRE':pct+'%',795,55);
 for(let i=0;i<50;i++){
  c.fillStyle=i*2<pct?hue:'#253948';c.fillRect(24+i*15.5,68,13,5);
 }
 c.textAlign='left';c.font='18px sans-serif';c.fillStyle='#dce9f5';c.fillText(report,24,101,772);
 c.restore();
}


// Deterministic, lightweight damage emissions diminish as engineering restores the ship.
function paintOpeningDamage(c,x,y,time,stage){
 const severity=[1,.85,.6,.38,.22,.1][stage]||0;
 if(!severity)return;
 c.save();c.translate(x,y);
 const retro=retroGraphics();
 for(let i=0;i<12;i++){
  const age=(time*(.55+i%3*.12)+i*.37)%1,side=i%2?1:-1;
  const px=side*(26+age*8)+Math.sin(time*3+i*4)*age*15,py=35+age*95;
  c.globalAlpha=severity*(1-age)*.42;
  c.fillStyle=i%3===0?'#ffb36a':'#8095ab';
  const size=retro?4:5+age*15;
  if(retro)c.fillRect(px,py,size,size);
  else{c.beginPath();c.arc(px,py,size,0,Math.PI*2);c.fill();}
  if(i%3===0&&age<.4){
   c.globalAlpha=severity*(1-age)*.8;c.strokeStyle='#ffd8a0';c.lineWidth=1.5;
   c.beginPath();c.moveTo(px,py);c.lineTo(px+side*5,py+9);c.stroke();
  }
 }
 c.restore();
}
function paintOpeningStatus(c,rb,cue,time,inCombat){
 const active=cue&&time<cue.until;
 if(!active&&(!rb||rb.stage>=2))return;
 const width=Math.min(540,viewportWidth(c)-48),left=(viewportWidth(c)-width)/2,top=102;
 const hue=active?'#78f3bd':'#ff897d';
 const label=active?cue.label:inCombat?'RED ALERT / EMERGENCY POWER':'DISTRESS SIGNAL / CONVOY ONE';
 const detail=active?cue.detail:inCombat?'SHIELDS OFFLINE · EVADE INCOMING FIRE':'SHIELDS & WEAPONS OFFLINE · HOLD W / ↑ TO ADVANCE';
 c.save();c.fillStyle='#07101bea';c.fillRect(left,top,width,57);
 c.fillStyle=hue;c.fillRect(left,top,4,57);c.textAlign='center';
 c.font='bold 15px monospace';c.fillText(label,left+width/2,top+21,width-18);
 c.fillStyle='#e1eaf0';c.font='12px monospace';c.fillText(detail,left+width/2,top+42,width-18);
 c.restore();
}
