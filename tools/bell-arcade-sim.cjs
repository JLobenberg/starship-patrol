'use strict';
// Repeatable score-attack pilot using actual inputs, no HP or scripted kill overrides.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict'),root=path.join(__dirname,'..');
const elements=new Map(),storage=new Map(),stub=()=>{},grad=()=>({addColorStop:stub});
const ctx=new Proxy({},{get:(_,k)=>k.startsWith('create')?grad:stub});
const elem=id=>{if(!elements.has(id))elements.set(id,{getContext:()=>ctx,focus:stub,blur:stub,addEventListener:stub,querySelectorAll:()=>[],dataset:{},style:{},classList:{toggle:stub},max:100});return elements.get(id)};
const sandbox={console,HTMLElement:class{},requestAnimationFrame:stub,document:{getElementById:id=>id==='dogfightShips'?null:elem(id),querySelectorAll:()=>[],addEventListener:stub},window:{localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},addEventListener:stub}};
vm.createContext(sandbox);for(const name of ['dogfight','starfighter','arcade','bell-line','bell-arcade','game'])vm.runInContext(fs.readFileSync(path.join(root,name+'.js'),'utf8'),sandbox,{filename:name+'.js'});
const run=code=>vm.runInContext(code,sandbox);
run("soundOn=false;musicOn=false;ui.difficulty.value='medium';arcadeMode.start('reckoning','bell-arcade');");
const report=run(`(()=>{const seen=new Set(),events=new Set(),waves=[];let low=999,caps=0,last=0;
 for(let frame=0;frame<60*700&&state.mode==='playing'&&state.arcade.wave<8;frame++){
  const a=state.arcade,f=a.bellRun,p=state.player,t=state.time;
  for(const e of state.enemies){seen.add(e.bellHull);if(e.wind)events.add(e.bellHull);};
  keys.clear();keys.add('Space');
  let foes=state.enemies.filter(e=>e.hull>0&&e.y>0&&e.arrival<=t).sort((a,b)=>Math.abs(a.x-p.x)-Math.abs(b.x-p.x));
  const target=foes.find(e=>e.bellHull==='anchor')||foes[0];
  const pod=f.capsules.find(k=>!target||Math.abs(k.y-PY)<100&&Math.abs(k.x-p.x)<190);
  const tx=pod?.x??target?.x??W/2;
  const ty=pod?.y??Math.max(400,(target?.y??150)+175);
  if(tx>p.x+3)keys.add('ArrowRight');if(tx<p.x-3)keys.add('ArrowLeft');
  if(ty>PY+4)keys.add('ArrowDown');if(ty<PY-4)keys.add('ArrowUp');
  if(target){keys.add('KeyE');if(frame%9===0)for(const key of ['F','R','V','G'])arcadeMode.shoot(key);}
  update(1/60,false);low=Math.min(low,p.hull);caps=Math.max(caps,state.shots.length);
  if(a.wave!==last){waves.push([a.wave,Math.round(t),Math.round(p.hull)]);last=a.wave;}
 }keys.clear();hud();draw();const a=state.arcade;return {waves,types:[...seen],attacks:[...events],rescues:a.bellRun.recovered,chain:a.bellRun.peak,score:a.score,wave:a.wave,low,caps,mode:state.mode};})()`);console.log('Combat pilot:',JSON.stringify(report));
assert.ok(report.wave>=7);assert.equal(report.types.length,7);assert.ok(report.rescues>0);assert.ok(report.chain>1);
assert.ok(Number(storage.get('starship-patrol.bell-arcade-best.medium.reckoning'))>0);assert.equal(storage.size,1);
const lock=run(`(()=>{const a=state.arcade;a.wave=5;state.enemies=[];state.shots=[];a.nextWaveAt=state.time;
 state.horde=null;arcadeMode.update();const boss=state.enemies.find(e=>e.bellHull==='listener'),anchors=state.enemies.filter(e=>e.bellHull==='anchor');
 const before=boss.hull,beforeShield=boss.shield;
 damage(boss,9999);const locked=boss.hull===before&&boss.shield===beforeShield;
 anchors.forEach(e=>e.hull=0);damage(boss,90);
 const needle=state.enemies.find(e=>e.bellHull==='needle');needle.y=160;needle.bellAt=0;
 bellLine.move(needle,.016);const aim=needle.wind.a;state.player.x=W-50;bellLine.move(needle,.2);
 const frozen=needle.wind.a===aim;bellLine.move(needle,1);draw();
 return {locked,opened:boss.hull<before,frozen,bolts:state.shots.filter(s=>s.bellTint).length};})()`);assert.ok(lock.locked&&lock.opened&&lock.frozen&&lock.bolts>=2,JSON.stringify(lock));
run("arcadeMode.start('reckoning','arcade')");assert.equal(run('state.arcade.bellRun'),undefined);
console.log('PASS: six-zone loop, all seven enemy hulls, both bosses, recovery, chain, independent records, anchor lock, committed rails, and classic mode isolation.');
