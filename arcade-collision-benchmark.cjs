const fs=require('node:fs'),vm=require('node:vm'),cp=require('node:child_process'),assert=require('node:assert/strict'),{performance}=require('node:perf_hooks');
const prelude=fs.readFileSync('check.cjs','utf8').split("vm.runInContext(`function reachFinalDefenders")[0].replace("console,","console, performance,").replace("fs.readFileSync(`${__dirname}/arcade.js`, 'utf8')","source");
function prepare(source){
 return eval(prelude+`
  vm.runInContext(\`
   const rng=(s)=>()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
   function fixture(seed,enemyCount,roundCount,dt,theme){
    const random=rng(seed);Math.random=rng(seed^0x1234);
    ui.difficulty.value='medium';arcadeMode.start('colossus',theme);state.enemies=[];state.time=12;
    for(let i=0;i<enemyCount;i++){
     spawn('fighter',W*(.07+.86*random()),15);
     Object.assign(state.enemies.at(-1),{y:70+450*random(),arrival:0,hull:80+random()*30,shield:20,r:9+random()*26});
    }
    for(let i=0;i<roundCount;i++){
     const kinds=['pulse','pulse','photon','quantum','transphasic','concussion','ion'];
     const kind=kinds[(seed+i)%kinds.length], r=kind==='pulse'?5:10;
     const s={kind,x:W*(.055+.89*random()),y:70+480*random(),r,power:12+90*random(),vx:790*(random()-.5),vy:-980*random(),color:'#fff'};
     if(kind==='concussion'&&theme==='starfighter')s.tracking=true;
     state.arcade.rounds.push(s);
    }
    const start=performance.now();
    arcadeMode.tickWeapons(dt);
    const elapsed=performance.now()-start;
    return [elapsed,JSON.stringify([state.enemies.map(e=>[e.hull,e.shield,e.secondaryShield,e.adaptation]),state.arcade.rounds.map(s=>[s.kind,s.x,s.y,s.vx,s.vy]),state.arcade.fx,state.particles])];
   }
  \`,sandbox);
  (seed,enemyCount,roundCount,dt,theme)=>vm.runInContext(\`fixture(\${seed},\${enemyCount},\${roundCount},\${dt},\${JSON.stringify(theme)})\`,sandbox);
 `);
}
const old=prepare(cp.execFileSync('git',['show',`${process.argv[2] ?? '40cf287'}:arcade.js`],{encoding:'utf8'})), updated=prepare(fs.readFileSync('arcade.js','utf8'));
function med(a){a=[...a].sort((a,b)=>a-b);return a[(a.length-1)>>1];}
for(const [name,enemyCount,roundCount] of [['opening',7,8],['late',56,36],['ambush stress',86,60]]){
 let base=[],next=[];
 for(let i=0;i<600;i++){
  const args=[i,enemyCount,roundCount,[1/60,1/30,0,.2][i%4],i%6===5?'starfighter':'arcade'];
  let before,after;
  if(i%2){after=updated(...args);before=old(...args);}else{before=old(...args);after=updated(...args);}
  assert.equal(after[1],before[1],`${name} fixture ${i} differs`);
  if(i>=100){base.push(before[0]);next.push(after[0]);}
 }
 const b=med(base),n=med(next);
 console.log(`${name}: ${(b*1000).toFixed(1)} -> ${(n*1000).toFixed(1)} µs median projectile tick (${(100*(1-n/b)).toFixed(1)}% faster); 600 exact state matches`);
}
