'use strict';
// Repeatable pilot using actual game code and inputs: no stat overrides or scripted kills.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict'),root=path.join(__dirname,'..');
const elements=new Map(),storage=new Map(),stub=()=>{},grad=()=>({addColorStop:stub});
const ctx=new Proxy({},{get:(_,k)=>k.startsWith('create')?grad:stub});
const elem=id=>{if(!elements.has(id))elements.set(id,{getContext:()=>ctx,focus:stub,blur:stub,addEventListener:stub,querySelectorAll:()=>[],dataset:{},style:{},classList:{toggle:stub},max:100});return elements.get(id)};
const sandbox={console,HTMLElement:class{},requestAnimationFrame:stub,document:{getElementById:id=>id==='dogfightShips'?null:elem(id),querySelectorAll:()=>[],addEventListener:stub},window:{localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},addEventListener:stub}};
vm.createContext(sandbox);for(const name of ['dogfight','starfighter','arcade','bell-line','game'])vm.runInContext(fs.readFileSync(path.join(root,name+'.js'),'utf8'),sandbox,{filename:name+'.js'});
const run=code=>vm.runInContext(code,sandbox);
run("soundOn=false;musicOn=false; document.getElementById('gameMode').value='bell';gameModeSelector.onchange();document.getElementById('slotDifficulty2').value='medium';document.getElementById('slotPlay2').onclick();");
assert.equal(run('state.mode'),'story');assert.equal(run('state.bell.slot'),2);
const seen=new Set;
for(let i=0;i<6;i++){
    assert.equal(run('state.bell.index'),i);run('dismissStory()');
    const log=run(`(()=>{const t=state.time,k=state.kills,types=new Set();let low=state.player.hull;
      for(let f=0;f<60*360&&state.mode==='playing';f++){
        const p=state.player,b=state.bell,en=state.enemies.filter(e=>e.hull>0&&e.y>15&&e.arrival<=state.time);
        en.forEach(e=>types.add(e.bellHull));const a=en.filter(e=>e.bellHull!=='listener'||!en.some(s=>s.bellHull==='anchor')).sort((a,b)=>Math.abs(p.x-a.x)-Math.abs(p.x-b.x))[0];
        const m=b.marker,tx=m?.x??a?.x??W*.5,ty=m?.y??510;
        keys.clear();keys.add('Space');
        if(tx>p.x+4)keys.add('KeyD');else if(tx<p.x-4)keys.add('KeyA');
        if(ty>PY+4)keys.add('KeyS');else if(ty<PY-4)keys.add('KeyW');
        if(a&&Math.abs(p.x-a.x)<a.r+20){keys.add('KeyE');if(f%50===0){for(const id of ['target','spread','quantum','lance','barrage'])specialWeapon(id);}}
        low=Math.min(low,p.hull);update(1/60,false);
      }keys.clear();return {state:state.mode,sec:Math.round(state.time-t),kills:state.kills-k,i:state.bell.index,card:state.bell.card,hullFloor:low,types:[...types]};})()`);console.log('Operation '+(i+1),JSON.stringify(log));log.types.forEach(t=>seen.add(t));assert.equal(log.state,'story');}
assert.equal(seen.size,7);assert.equal(run('state.bell.card'),'end');run('dismissStory()');assert.equal(run('state.mode'),'won');
assert.ok(JSON.parse(storage.get('starship-patrol.bell-line.v1.slot.2')).won);assert.equal(storage.size,1);
console.log('PASS all six operations completed by a medium pilot using flight controls, weapons and proximity; seventh hull, both bosses, isolated flight log and ending verified.');
