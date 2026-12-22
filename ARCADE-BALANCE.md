# Federation Arcade: ship balance pass

Regular Arcade only. The five original weapon loadouts, enemy stats/waves, difficulty, scoring, saves and controls are unchanged. Arcade has its own flight stats instead of borrowing Battle Arena's. Star Wars Arcade and Battle Arena are unchanged.

| Ship | What it does best | Tradeoff and tuning | Hull / shield | Lateral speed | Passive shield recovery |
|---|---|---|---|---:|---:|
| Resolute | Dodge, reposition and make quick attack passes | Faster helm and quicker twin photons (2.25 → 2.05 s) and pulse scatter (6 → 5.2 s); small shield pool and lowest standing durability. Keeps ablative armor. | 80/80 → 80/75 | 377 → 393 | 2.4 → 2.8/s |
| Meridian | Track offset fighters, strip shields and reset between passes | Adaptive array damage 15 → 18 and lock acquisition 450 → 490 units. Shield capacity and recharge rise; lighter hull and armor. Magazine limits, tractor and Shield Harmonics are unchanged. | 95/105 → 90/115 | 302 → 299 | 2 → 3.3/s |
| Reckoning | Adapt on the fly: immediate beams, pulses, and an overload | Unchanged all-round baseline. Neither the fastest, most durable, nor best at sustained line piercing. | 100/100 | 280 | 2/s |
| Aurelian | Punish lined-up enemies with piercing fire and heavy ordnance | Full beam contact still deals 54 per target, including the initial impact, but cadence is .62 → .92 s (81% → 54% active time). Heavy photons and all three heavy specials have longer recoveries without losing per-hit damage or splash. Slower helm and less standing defense. | 115/120 → 110/100 | 242 → 226 | 1.8/s |
| Colossus | Absorb pressure and cover several lanes | Same quad pulses, torpedo fan and barrage, with shorter fan cooldown (7 → 6.5 s); a stronger shield reserve, hull armor and reinforcement (+55/22 s → +60/20 s). Slightly less sluggish but still the slowest. | 140/150 → 140/155 | 188 → 194 | 1.6/s |

Speed is actual horizontal world units per second; vertical travel uses the same speed multiplier. Shields still wait seven seconds without taking a hit before passive recovery. Time from empty to full without pickups or abilities is 33.8/41.8/57/62.6/103.9 s in table order. Colossus favors active reinforcement over waiting for full recharge.

## Controlled comparisons

At Medium, stationary-target fixtures used actual Arcade weapon calls, hit checks, travel and cooldowns in 60 Hz steps. An isolated early fighter was placed 95 units to the side and 240 ahead. The late test used a sector-15 cube spawned from normal enemy values and held 350 units straight ahead. All equipped offensive systems were used when ready (no manual repositioning). The cube is a common comparison target, not a timed playthrough of the actual Wave 15 formation. Shield loss and hull loss are combined; opening fighter time starts at the first input. These are mechanics checks, not a verdict on real run win rates.

| Ship | Early offset fighter (old → new) | Aligned cube damage in 12 s (old → new) |
|---|---:|---:|
| Resolute | .23 s → .23 s | 60% → 63% |
| Meridian | .67 s → .33 s | 39% → 41% |
| Reckoning | Immediate array hit → unchanged | 58% → 58% |
| Aurelian | Outside its firing line → unchanged | 83% → 61% |
| Colossus | .37 s → .37 s | 55% → 56% |

Aurelian's same-line multi-target pierce remains intact; tests also cover late-entering targets, off-axis misses, repeat timing, the unchanged lance, and Star Wars isolation. One offset scout and one stationary cube do not capture all playstyles. For a human pass, compare similar runs through Wave 5 and next through Wave 15: dodge/reposition with Resolute, pick apart off-axis groups with Meridian, switch modes with Reckoning, line up a bottleneck with Aurelian and test the Colossus under sustained fire. Log clear time, kill count by weapon, and shield/hull remaining rather than demanding equal clear times.
