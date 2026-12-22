// Reproducible numerical audit. Values are damage-budget estimates, not playtest results.
const fs = require('node:fs');
const vm = require('node:vm');
const elements = new Map();
const sandbox = {
  document: {getElementById(id) {
    if (!elements.has(id)) elements.set(id, {getContext() {return {};}});
    return elements.get(id);
  }, addEventListener() {}},
  window: {addEventListener() {}}, requestAnimationFrame() {},
};
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(`${__dirname}/game.js`, 'utf8'), sandbox);
const result = vm.runInContext(`{
 const p=fresh().player;
 const primary=DISRUPTOR_BURST_SIZE*p.phaserDamage*DISRUPTOR_DAMAGE_SCALE/DISRUPTOR_CYCLE;
 const photons=p.torpedoDamage/p.torpedoReload;
 const rows=[];
 for(const difficulty of ['easy','medium','hard','q'])for(const sector of [1,12,24]){
  state=fresh(difficulty);state.next=sector;spawn('raider',300,sector);spawn('cruiser',550,sector);
  const [raider,cruiser]=state.enemies;
  rows.push({difficulty,sector,raiderTotalHP:+(raider.hp+raider.maxShield).toFixed(1),raiderVolleyDamage:+(2*raider.damage).toFixed(1),raiderDPS:+(2*raider.damage/raider.interval).toFixed(2),cruiserTotalHP:+(cruiser.hp+cruiser.maxShield+cruiser.maxSecondaryShield).toFixed(1),cruiserIdealSeconds:+((cruiser.hp+cruiser.maxShield+cruiser.maxSecondaryShield)/(primary+photons)).toFixed(2)});
 }
 ({rows,primary,photons,shield:p.maxShield,hull:p.maxHull,delay:SHIELD_DELAY,recovery:p.maxShield/p.recharge});
}`, sandbox);
console.table(result.rows);
const {primary,photons,shield,hull,delay,recovery}=result;
console.log(`Base ship after restoration: ${shield} shields + ${hull} hull. Nominal DPS: disruptor ${primary.toFixed(2)}, photons ${photons.toFixed(2)}, combined ${(primary+photons).toFixed(2)}.`);
console.log(`No-hit shield recovery: ${delay}s delay + ${recovery}s empty-to-full.`);
console.log('Ideal cruiser time assumes perfect hits, steady-state cooldowns, no travel time, no upgrades. Actual combat takes longer and varies with aim.');
