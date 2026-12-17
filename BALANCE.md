# Playtest Build: Difficulty Audit

The effective rules are computed by difficultyRules() in game.js. This document records the tuning pass; it does not certify human balance or a successful Q full clear.

## Evidence and limits

With independent sector ambushes, both Q seeds cleared sector 1. Seed 7 finished with 6 hull after six continues. Seed 29 finished with 43 hull on the first attempt. Before ambushes moved to the sector clock, both seeds cleared the alternating-port opener with 33 hull on their first attempt and stopped at the sector 2 blockade in the no-continue probe.

After the shared-formation pass, both scripted Easy seeds cleared all 24 sectors with 944 kills and no continues. Both Medium seeds reached the sector 6 blockade in the no-continue run. A four-sector retry sample cleared on Easy and Medium. Hard reached the sector 2 blockade and Q reached the sector 1 blockade before using the bot's retry budget. Human balance remains unvalidated.

Seeded scripted probes use the same movement, targeting, weapons, damage, and retry functions as gameplay. The agent aligns weapons, attempts horizontal dodges, backs away, and can wait for shields after breaching. It has limited tactics and cannot represent human play.

Before the recent blockade tuning, long-journey probes (seeds 7 / 29) completed all 24 sectors on Easy/Medium without continues. Easy took 2,111 simulated seconds and 650 kills for each seed; Medium took 2,411 / 2,430 seconds and 653 kills. These timings are for the scripted agent, not promised human completion times.

In a three-sector retry sample, Hard cleared with four continues for both seeds. Q stopped in sector 3, patrol 3, after exhausting 20 continues. Hard/Q full campaign balance is unvalidated. The longer journeys significantly increase attrition, and the scripted agent's limited tactics are not proof that Q is impossible or well-balanced for expert humans. Earlier short-sector results do not validate the new campaign.

Run `node playtest-bot.cjs` for full probes, or `node playtest-bot.cjs hard q --sectors=3 --continue` for a shorter retry sample. These are comparisons, not asserted win-rate targets. `balance-audit.cjs` prints starting-weapon damage budgets, including both enemy shield layers.

## Long sector journeys

Each sector spans 8,000 route units. Sector 1 has 6 patrol groups, sectors 2–5 have 7, and sectors 6–24 have 8. Most route patrols contain five to eight ships. Dedicated fighter squadrons field ten ships. Mixed wings pair eight fighters with a gunship, a corvette, and one or two light escorts. Final formations field seven to ten defenders. Planned ships, entry lanes, and arrival order are shared by every difficulty. Reinforcements and blitzes can add more, subject to population and projectile caps.

The next group is gated by both route distance and clearance of the current group. W advances at 170 units/sec during combat and 650 between patrols; route thresholds cap large movement steps so groups cannot be skipped. Planned clear-route gaps are at most 2.2s while holding W, plus a .4s clearance lull. Standing still does not spawn distance-gated patrols. Hostile projectiles clear between patrols; player upgrades and damage persist. Reinforcement schedules reset for each new patrol. Ambush schedules start at sector entry and keep running through patrol clearances until the blockade is breached.

Only the final group creates a blockade, fixed at the sector endpoint and initially 850 units ahead, fully off-screen. Final defenders stay on its player-facing side as the camera approaches. The final group must be defeated before the field drops; the blockade must then be breached before the next sector or a scheduled refit. Borg milestones remain at the ends of sectors 6/12/18/24. Sector-entry checkpoints restart the whole journey, not the current patrol. The pause menu can save the sector-entry checkpoint in browser storage.

## Current mode differences

| Metric | Easy | Medium | Hard | Q |
| --- | --- | --- | --- | --- |
| Starting enemy hull / shield multiplier | .76 / .70 | 1 / 1 | 1.15 / 1.15 | 1.30 / 1.30 |
| Enemy damage multiplier | .8 | .95 | 1.08 | 1.18 |
| Fire interval multiplier | 1.15 | 1.05 | .95 | .85 |
| Projectile speed multiplier | .9 | 1 | 1.08 | 1.15 |
| Enemy population cap, queued included | 18 | 18 | 18 | 18 |
| Hostile projectile cap | 26 | 40 | 54 | 64 |
| Shared attack credits/sec | 1 | 1.6 | 2.2 | 2.8 |
| Max single incoming hit | 18 | 24 | 32 | 40 |
| Player hit grace | .25s | .20s | .18s | .16s |
| Beam charge | 1.6s | 1.3s | 1.1s | .9s |
| Final nontracking aim window | .55s | .45s | .40s | .35s |

Attack credits have a two-credit burst ceiling and rotate enemy priority. Charging beam packs are limited to one attacker on Easy/Medium, two on Hard/Q. Normal fire still uses per-class cooldowns. On Hard and Q, ready gunners on opposite sides can aim at adjacent lanes and fire in succession after a visible warning. Q can add a third shot at the middle lane. Coordinated shots share the attack and projectile budgets. Gate turrets are a separate phase: they cannot fire while sector enemies remain.

Enemy ships have 25% more base hull. Primary and secondary shield capacity received two successive 25% increases, for 56.25% above the original base capacity. Sector scaling uses r=(sector-1)*.25. Hull/shield growth per r: .07/.08, .10/.12, .12/.14, .15/.18. Damage/cadence growth: .04/.015, .065/.025, .085/.035, .10/.045. Hull, shields, and damage grow linearly; cadence divides interval by 1+r*growth. Q cubes get an additional .8 hull factor to avoid a disproportionate stacked-shield boss wall, while retaining greater combined durability and pressure than Hard.

## Reinforcements and blitzes

First arrival / interval / ships per wave, by campaign act:

| Mode | Sectors 1-5 | Sectors 6-11 | Sectors 12-24 | Max waves per patrol |
| --- | --- | --- | --- | --- |
| Easy | 35s / 30s / 3 | 35s / 30s / 4 | 35s / 30s / 5 | 2 |
| Medium | 32s / 25s / 3 | 28s / 22s / 4 | 25s / 20s / 5 | 3 |
| Hard | 32s / 24s / 3 | 26s / 20s / 4 | 18s / 15s / 5 | 4 |
| Q | 28s / 20s / 3 | 22s / 16s / 4 | 12s / 10s / 5 | 5 |

Reinforcement ships have 80% normal hull/shields and 85% normal damage. Ambush escorts have 55% normal hull, 50% shields, and 75% damage. The lead ship has its normal stats.

The first ambush in each sector fields 13, 15, or 19 escorts by campaign act, plus a gunship, bomber, or cruiser respectively. Every ambush adds two eight-fighter squadrons at normal fighter stats. Follow-up ambushes field 8–26 escorts, depending on difficulty and sector, and bring one leader of the same class. Easy schedules one ambush per sector. Medium schedules one or two. Hard and Q schedule earlier and more frequent ambushes. A red border and siren start five seconds before arrival and end when the first ship enters.

At the 22-ship cap, arrivals wait. Patrols and ambushes add about 10% more ships, and fractional reinforcement increases accumulate across waves. An ambush that starts with limited room queues the remainder until slots open. Fighter squadrons wait for eight slots so each group enters together. Clearing the patrol cancels its reinforcements. Destroying a command cube cancels future reinforcements and queued escorts, leaving already-active ships to finish. Independent ambushes can still arrive, even after the field drops. Suppression resets at the next sector.

## Ship, weapons, and recovery

100 hull / 100 shields initially. Shield regeneration: 7s delay then 2/sec; every accepted hit restarts delay. Hit grace prevents overlapping projectiles from deleting both pools in one frame. Attack damage ceilings apply at collision/beam impact, not to arbitrary database/test damage helpers.

Primary and secondary enemy shields absorb overflow in order, then hull. Cubes always have both. Cruiser inner-shield unlocks are sectors 12/8/4/2; bombers 18/14/10/8. Inner capacity fractions are .5/.65/.8/.85. Violet meters distinguish the inner shield.

Starting nominal disruptor/photon DPS is 62.50 + 21.67 assuming perfect sustained hits. The photon launcher holds three rounds, allows a 0.2-second follow-up shot, and reloads each spent round in 3 seconds at base. R adds an instantaneous nearest-visible-enemy shot for 45 + 3 times the phaser damage stat, with a 6s cooldown. No target means no cooldown cost. It never bypasses shields.

Each scheduled refit includes routine service: +15 hull repair, +20 shield recovery, and a 0.9-damage boost per disruptor bolt plus stronger phasers, plus the chosen upgrade. Refits occur after breaching every fourth sector. This keeps baseline progression viable when the reward is a new weapon rather than a damage stat. Clearing all sector patrols and final defenders without hull damage awards up to 15 shields, not a bonus after every patrol. Hull repair choices remain valuable for larger recovery/capacity gains.

Optional unlocks remain Q spread (5s), F quantum (8s), and X lance (10s), offered from sectors 4/8/16 in order. V is standard equipment with a 10-second recharge after the last beam. Barrage performs three sweeps of 11 instant beams over 0.66 seconds. Each beam deals four thirds of (8 plus the phaser damage stat), preserving the combined damage of the original four fans.

## Gates, death, and validation

On Q, sector 1 alternates turret ports. The first volley comes after 1 second, with a 1.25-second repeat interval (1 second in overdrive). Each volley still fires its full seven-bolt fan. The next port lights up before firing. Later Q blockades use the two-port timings below.

The painted blockade is encountered only at the route's end, behind the final enemy formation. Its forcefield blocks all damage until every defender, including queued defenders, is destroyed; both weapon clocks are frozen during that phase. The field ripples on impact and collapses when the defenders are cleared. Turret attacks begin once the firing ports enter view. Hull is 105% of (base + growth × sector), rounded to the nearest whole point. Armor absorbs 8% of damage per hit, capped at 2.

| Blockade metric | Easy | Medium | Hard | Q |
| --- | --- | --- | --- | --- |
| Hull base / growth per sector | 460 / 20 | 750 / 34 | 1080 / 44 | 1420 / 60 |
| Sector 1 / sector 24 hull | 504 / 987 | 823 / 1644 | 1180 / 2243 | 1554 / 3003 |
| First turret volley after exposure | 1.2s | .95s | .82s | .72s |
| Repeat turret interval | 2.25s | 1.55s | 1.15s | .88s |
| Bolts per volley, both ports combined | 6 | 10 | 14 | 18 |
| Raw bolt damage | 7 | 9 | 11 | 13 |
| Heavy plasma unlock sector | None | 6 | 1 | 1 |
| Heavy charge warning | None | 1.2s | 1.05s | .95s |
| Heavy rounds / raw damage each | None | 3 / 18 | 3 / 22 | 5 / 26 |
| Heavy rest between charges | None | 5.2s | 3.9s | 3.2s |

Blockade bolt and plasma damage receive a 0.75 multiplier in addition to the mode damage multiplier. The mode projectile multiplier still sets speed. Turret overdrive at 40% hull reduces the repeat interval by 20%. Heavy first-charge delays after exposure are 3.6s / 2.7s / 2.2s on Medium / Hard / Q, before the charge warning. Turrets lead horizontal movement; Hard/Q alternate fan offsets. Heavy plasma snapshots aim when charging, rather than tracking through release. A glowing central emitter, sound cue, and HUD countdown announce the shot. Projectile caps defer full volleys instead of exceeding limits. Stand-off is 300 units while defenders remain, then 180 for the exposed blockade. Breach cancels charging, clears hostile shots, and drops shields.

Destruction plays a 1.4s explosion, then Mission Failed. Continue restores the sector-entry checkpoint, full repair, earlier upgrades/unlocks, and reset weapon cooldowns, while rolling back current-sector gains. Use the pause menu to save a checkpoint across browser sessions.

Automated tests cover the safety constraints and full progression flow. Human validation should focus on Q boss fights, simultaneous beam fans, gate-phase deaths, repair pick pressure, and whether large blitzes remain readable. Do not tune solely to force this limited scripted agent to win.
