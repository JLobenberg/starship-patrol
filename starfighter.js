'use strict';
// An independent, original fan-art fleet using the shared Arcade simulation.
const starfighterMode=(()=>{
 const ships={
  resolute:{name:'A-wing Interceptor',role:'Interceptor',style:'Hit and run',length:100,arc:[-18,32,15],tube:[12,-27],guns:{Space:['Twin laser cannons',.19],E:['Twin proton torpedoes',2.25],F:['Concussion missile',6],Q:['Laser scatter',6],G:['Deflector boost',19]}},
  meridian:{name:'Y-wing Starfighter',role:'Multirole fighter',style:'Shield suppression',length:110,arc:[-17,29,18],tube:[0,-30],guns:{Space:['Ion cannon',.33],E:['Proton torpedo',1.8],R:['Tractor beam',7],Q:['Heavy proton bomb',8],G:['Ion shockwave',15]}},
  reckoning:{name:'X-wing Starfighter',role:'Strike fighter',style:'All-rounder',length:120,arc:[-22,32,20],tube:[12,-34],guns:{Space:['Dual laser cannons',.18],E:['Triple proton torpedoes',3.3],F:['Concussion missile',8],R:['Targeted laser volley',8],V:['Laser barrage',14],G:['Weapons overload',45]}},
  aurelian:{name:'B-wing Heavy Assault',role:'Heavy assault',style:'Capital ship hunter',length:135,arc:[-24,36,24],tube:[15,-39],guns:{Space:['Heavy turbolasers',.62],E:['Heavy twin proton torpedoes',3.8],F:['Heavy concussion missile',9],X:['Siege turbolaser',11],Q:['Assault proton bomb',13]}},
  colossus:{name:'CR90 Corvette',role:'Corvette',style:'Wide coverage',length:150,arc:[-27,39,24],tube:[13,-42],guns:{Space:['Quad laser cannons',.33],E:['Four proton torpedoes',4],Q:['Proton torpedo fan',7],V:['Turbolaser barrage',12],G:['Deflector reinforcement',22]}},
  falcon:{name:'Millennium Falcon',role:'Modified light freighter',style:'Agile turret platform',length:125,speed:305,hull:105,shield:110,armor:.1,recharge:2.1,guns:{Space:['Twin quad laser turrets',.26],E:['Twin concussion missiles',3],Q:['360° laser scatter',7],R:['Targeted turret salvo',8],G:['Deflector boost',18]}}
 };
 const ids=Object.keys(ships);
 const enemyIndex={scout:0,fighter:0,swarm:0,skirmisher:1,raider:1,lancer:1,viper:1,cutlass:1,specter:1,sphere:2,bomber:2,pike:2,mortar:2,javelin:2,gunship:2,warden:3,corvette:3,cruiser:3,dreadnought:3,cube:4};
 const enemyNames=['TIE fighter','TIE interceptor','TIE bomber','Star Destroyer','Death Star'];
 const art={};
 const url=(id)=>id==='falcon'?null:'assets/starfighter-'+id+'.webp';
 if(typeof Image==='function')for(const id of [...ids,...enemyNames.map((_,i)=>'enemy-'+i)]){if(!url(id))continue;art[id]=new Image();art[id].src=url(id);}
 function active(){return typeof state!=='undefined'&&state.arcade?.theme==='starfighter';}
 function isDestroyer(type){return (enemyIndex[type]??3)===3;}
 function enemyName(type){return enemyNames[enemyIndex[type]??3];}
 function size(id){return ships[id]?.length??110;}
 // The source sprite is 454 x 480, with its dish hub at roughly pixel (310,135).
 // Use logical sprite length, rather than collision radius or display resolution.
 function superlaserMount(length){return {offset:(310-227)/480*length,originY:(135-240)/480*length};}

 function mount(id,bank,tube=false){
  if(tube){const tubes={resolute:[8,-35],meridian:[0,-45],reckoning:[8,-46],aurelian:[7,-43],colossus:[8,-48],falcon:[19,-45]};const [x,y]=tubes[id];return [bank*x,y];}
  if(id==='resolute')return [Math.sign(bank)*24,-25];
  if(id==='meridian')return [0,-47];
  if(id==='reckoning')return [Math.sign(bank)*42,Math.abs(bank)<.55?33:-27];
  if(id==='falcon')return [Math.sign(bank)*7,-4];
  if(id==='aurelian')return bank===0?[-8,-50]:[bank<0?-44:45,bank<0?-7:-15];
  return [Math.sign(bank)*(Math.abs(bank)>.6?24:12),Math.abs(bank)>.6?15:-24];
 }
 function paint(c,id,x,y,length,enemy=false){
  const key=enemy?'enemy-'+(enemyIndex[id]??3):id;
  if(typeof retroGraphics==='function'&&retroGraphics()){c.save();c.translate(x,y);paintRetroShip(c,key,length,enemy,'starfighter');c.restore();return true;}
  const img=art[key];c.save();c.translate(x,y);if(enemy&&(enemyIndex[id]??3)<3)c.rotate(Math.PI);
  if(img?.naturalWidth){
   const k=length/Math.max(img.naturalHeight,img.naturalWidth);
   const draw=typeof drawSharpSprite==='function'?(...args)=>drawSharpSprite(c,img,...args):(...args)=>c.drawImage(img,...args);
   draw(-img.naturalWidth*k/2,-img.naturalHeight*k/2,img.naturalWidth*k,img.naturalHeight*k);
  }else if(enemy&&key==='enemy-4'){
   c.scale(length/100,length/100);c.fillStyle='#747a82';c.strokeStyle='#d0d5dc';c.lineWidth=1.5;
   c.beginPath();c.ellipse(0,0,47,49,0,0,Math.PI*2);c.fill();c.stroke();
   c.fillStyle='#29333b';c.fillRect(-45,-2,90,5);
   c.beginPath();c.ellipse(17.3,-21.9,13,15,0,0,Math.PI*2);c.fill();c.stroke();
   c.fillStyle='#aaff9a';c.fillRect(15.3,-23.9,4,4);
  }else if(id==='falcon'&&!enemy){
   // Temporary original freighter silhouette until approved artwork is supplied.
   const r=length/2;c.scale(r/50,r/50);
   c.fillStyle='#989a9b';c.strokeStyle='#e4dcce';c.lineWidth=1.5;
   c.beginPath();c.ellipse(0,4,39,43,0,0,Math.PI*2);c.fill();c.stroke();
   c.fillStyle='#686d71';c.fillRect(-15,-40,30,34);c.strokeRect(-15,-40,30,34);
   c.fillStyle='#314958';c.fillRect(-11,-37,22,10);
   for(const x of [-31,21]){c.fillStyle='#b2b2a9';c.fillRect(x,6,10,32);c.strokeRect(x,6,10,32);c.fillStyle='#80d5ff';c.fillRect(x+1,34,8,5);}
   c.fillStyle='#c9c9bd';c.fillRect(-7,-4,14,20);c.strokeRect(-7,-4,14,20);
  }else{
   // Loading fallback uses a distinct silhouette, never a Federation sprite.
   const r=length/2;c.scale(r/50,r/50);
   c.fillStyle=enemy?'#555969':'#b6b9bf';c.strokeStyle=enemy?'#a4acba':'#f5e9ca';c.lineWidth=1.5;
   c.beginPath();c.moveTo(0,-48);c.lineTo(-13,-19);c.lineTo(-43,14);c.lineTo(-32,36);c.lineTo(-15,22);c.lineTo(-8,48);c.lineTo(8,48);c.lineTo(15,22);c.lineTo(32,36);c.lineTo(43,14);c.lineTo(13,-19);c.closePath();c.fill();c.stroke();
   c.fillStyle=enemy?'#272f3c':'#8d4637';c.fillRect(-8,-15,16,32);
   c.fillStyle='#90dfff';c.fillRect(-24,27,8,8);c.fillRect(16,27,8,8);
  }
  c.restore();return true;
 }
 function paintShot(c,s){
  if(typeof retroGraphics==='function'&&retroGraphics()){paintRetroProjectile(c,s,s.kind==='borgPlasma'?'#6effa1':s.kind==='torpedo'?'#ffb04a':'#55ff79');return;}
  c.save();c.translate(s.x,s.y);c.rotate(Math.atan2(s.vy,s.vx)+Math.PI/2);c.globalCompositeOperation='lighter';
  const color=s.kind==='borgPlasma'?'#6effa1':s.kind==='torpedo'?'#ffb04a':'#55ff79';
  c.strokeStyle=color;c.shadowColor=color;c.shadowBlur=11;c.lineCap='round';c.lineWidth=s.r>8?7:4;
  c.beginPath();c.moveTo(0,-13);c.lineTo(0,18);c.stroke();c.shadowBlur=0;c.strokeStyle='#ecfff1';c.lineWidth=1.6;c.stroke();c.restore();
 }
 return {ships,ids,url,active,paint,size,superlaserMount,mount,isDestroyer,enemyName,paintShot};
})();
