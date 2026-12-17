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
 const rows=[];
 for(const difficulty of ['easy','medium','hard','q'])for(const sector of [1,12,24]){
  state=fresh(difficulty);state.next=sector;spawn('raider',300,sector);spawn('cruiser',550,sector);
  const [raider,cruiser]=state.enemies;
  rows.push({difficulty,sector,raiderTotalHP:+(raider.hp+raider.maxShield).toFixed(1),raiderVolleyDamage:+(2*raider.damage).toFixed(1),raiderDPS:+(2*raider.damage/raider.interval).toFixed(2),cruiserTotalHP:+(cruiser.hp+cruiser.maxShield+cruiser.maxSecondaryShield).toFixed(1),cruiserIdealSeconds:+((cruiser.hp+cruiser.maxShield+cruiser.maxSecondaryShield)/(5*5*DISRUPTOR_DAMAGE_SCALE/DISRUPTOR_CYCLE+65/3)).toFixed(2)});
 }
 rows;
}`, sandbox);
console.table(result);
console.log('Player: 100 shields + 100 hull; disruptor bursts 48.91 nominal DPS. Torpedoes 21.67 nominal sustained DPS, 70.58 combined.');
console.log('No-hit shield recovery: 7s delay + 50s empty-to-full. From 24 to 25 shields: 7.5s after last hit.');
console.log('Ideal cruiser time assumes perfect hits, steady-state cooldowns, no travel time, no upgrades. Actual combat takes longer and varies with aim.');
