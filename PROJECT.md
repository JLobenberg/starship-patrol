# Starship Patrol Handoff

## Current state

- Standalone browser game. index.html loads game.js, graphics.js, sound.js, and local assets.
- 1000x950 logical arena: wider view, smaller apparent sprites, bounded up/down maneuvering with W/S or arrows. W advances map progress; S never reverses map distance.
- 24 story sectors, six full refits, and six minor module selections. Each sector spans 8,000 route units with 6 patrol groups in sector 1, 7 in sectors 2–5, and 8 from sector 6. Every mode uses the same planned patrol formations. Later route patrols field five or six ships. W cruises at 650 between patrols, 170 in combat; stopping remains player-controlled. Local route meter and on-screen patrol progress.
- Ten enemy classes, including the Skirmisher introduced in The Veil; Borg cubes with sphere escorts at sectors 6/12/18/24. Layered shields, predictive sequential fan beams, reinforcements, and tiered repeated ambushes.
- The Veil (sectors 1–4) has four- or five-ship route patrols with varied formations. Skirmishers cross the field and telegraph a five-bolt phaser fan. The player ship carries floating shield and hull meters with a numeric shield count.
- Sector 9 introduces orbital defense turrets in route patrols. Some late patrols contain two. Painted nebula textures are cached and graded by region.
- Easy has lighter enemy hulls and shields. Hard and Q coordinate telegraphed crossfire between ships on opposite sides of the field.
- Cubes now use a 225-unit sprite and 85-unit collision radius, launch slow plasma alongside beams, and suppress reinforcements and queued escorts when destroyed. Active enemies remain; suppression resets at next entry.
- Painted blockade is absent at entry and created only with the final patrol, initially off-screen at the fixed sector endpoint. It no longer follows camera travel. Defenders stay in front of its forcefield. Field drops after all remaining enemies, including queued arrivals, are defeated; turrets wait for exposure and visible firing ports. Breaching is required to advance. Refits now occur after the breach, not after an intermediate fight or the final defender kill.
- Reinforced blockades: more than double the previous hull across all modes, 6/10/14/18-bolt turret volleys with a 25% damage reduction from the previous tuning pass, and turret overdrive at 40% hull. The forcefield phases continuously, ripples on impact, and collapses when exposed. Charged siege plasma on Hard/Q and Medium sector 6 onward; visible emitter/countdown, locked aim, projectile-cap protection, and 300/180-unit stand-off during defenders/exposed phases. Breach cancels the attack.
- Opening (something from nothing): the ship starts with shields and all weapons offline (game.js: updateRebuild, REBUILD_* constants, state.rebuild). Sector 1 cards: Drazhi picket hail before the first patrol (three scouts at 25% damage; patrol 2 is two scouts and a Raider, which is Patrol Commander Fez Gazar: a hail card plays just before it arrives and the Raider carries his name tag and a defeat line plays when it dies; Bajork's sector 1 intro line moved to patrol 4), salvaged disruptor announced at 7s and operational at 15s into that fight (single bolt, 0.45s cycle), shields at 25% at 25% of the sector (a hard ceiling of 25% until fully restored), hull plating +40 after patrol 2, 3s into patrol 3 an engineering comms line (enemy has noticed us and is sending more units) plus a two-bolt disruptor burst with the shield cap unchanged, then during patrol 4: full burst at +10s, full shields at +25s, and photon torpedoes 8s into patrol 5. Telemetry shows Shields INOPERABLE / PARTIALLY OPERABLE until restored. Retrying sector 1 replays the sequence. Later weapons follow WEAPON_SCHEDULE (R in sector 2 patrol 2, V6, Q8, G10, F12, X15).
- Space fires a five-shot disruptor burst every 0.72 seconds when held. R fires an independent phaser beam.
- Optional weapon refit choices: Q spread from sector 4, F quantum from 8, and X lance from 16. V is available at launch and recharges 10s after three sweeping instant-beam fans. Declined unlocks remain available. Controls appear only after a weapon is selected.
- Ambushes run on an independent sector timer. Reinforcements require surviving patrol ships. An exposed blockade stays exposed when an ambush arrives.
- Explosion before defeat; Continue from sector checkpoint versus full Restart. The pause menu can save a sector checkpoint to browser storage. The briefing screen can load it after a reload.
- Music slider, independent music/engine toggles, personal-use Suno A/B looping playlist, synthesized weapon-specific sounds. MUSIC_NOTICE.md records permissions and origins.
- More space-console-like menus, clean-fight shield bonus, projectile-clearing breach shockwave.

- The evacuation corridor plot advances through text cards at region boundaries and at five named blockade bosses. Sector 2 includes a breakable wreck lane and an open flight route. Story and module data use backward-compatible checkpoint fields.

- Bajork fight (sector 4): the Wayfarer warps in when Enterprise hull drops to 20%. Until it arrives, hits cannot reduce hull below 1, so the Enterprise cannot be destroyed before the rescue. On arrival the Wayfarer fully restores hull and shields. Bajork base hull is 1200 (was 1500); his shields scale from hull, so both are 20% lower.

- Wayfarer forcefield: blocks enemy ships and enemy fire, but all player weapons (shots, torpedoes, V sweeps, R target-lock, X lance) pass through it. The Wayfarer fires from the moment it arrives, including during the forcefield: paired 20-damage phasers every 4.5s and paired 6-damage bolts every 1s (was 14 / 5s and 4 / 1.15s). It targets the closest escort, then the closest other ship, and the Executioner only when nothing else is left.

- Mini-bosses (MINIBOSSES in game.js) replace patrol 5 of sectors 2 (Captain "Magpie" Quill, launches drones), 3 (Commander Ilsa "The Needle" Vex, jumps lanes then fires a fan) and 6 (Marshal Brakka "Old Anvil" Tull, bulwark cuts damage 80% then vents a fan with a gap). Each has a dialogue card and SVG portrait; killing one gives +30 hull and +40 shields. All three have playtest shortcuts.
- Hazard ships (HAZARD_SHIPS, hazardsForWave): Minelayer from sector 2, Ramship from sector 3, Mender from sector 5, rotating through sectors 7-24. Supply runners in sectors 1, 2, 5 and some later ones drop +25 hull / +40 shields if stopped. New art is assets/sprite-*.svg.

- Weapon tuning: Q spread pulses deal phaserDamage*2.4 (was *0.8), X lance deals 180+phaserDamage*4 (was 90+), R target-lock recharges in 4s (was 6s). Not yet playtested.

- Sector conditions (SECTOR_CONDITIONS): asteroid fields in sectors 2, 5, 11, 17, 23 (rocks stop shots from both sides; player fire can break them) and nebulas in 3, 7, 15, 19 (distant enemies are faint). Route patrols only.
- Bajork returns from sector 13 patrol 4 as an ally with his own dialogue card, firing beside the Enterprise until the blockade patrol.

- Sector 1 opening ramp (OPENING_RAMP): patrols 1-3 have 3, 5 and 7 ships with no backups, reinforcements or ambush; backups begin at patrol 4 and the fighter squadron is patrol 5.

- Story arc: Bajork (1-4); the Borg seed learning from telemetry, Tull and Sable (5-8); the cube and Quill's lost flock (9-12); Venn (13-16); Rook's mutiny and Sable assimilated (17-20, a boss at 20); the Echo and the Halcyon Core (21-24), with Bajork joining at half Core health.
- Mini-bosses also at sectors 10 (Hollow Flock), 18 (Iron Rook) and 22 (The Echo). Sable, Venn and the Core have portraits and mid-fight lines (BOSS_TAUNTS).

- Weapons come online automatically (WEAPON_SCHEDULE): disruptors only at launch, torpedoes sector 1 patrol 5 (8s in), R sector 2 patrol 2, V (phaser fan) sector 6, Q (seven piercing pulses) sector 8, Overload sector 10, F sector 12, X sector 15. Refits offer no weapons, and no phaser upgrade before phasers exist. Locked weapons are hidden from the HUD and controls list.

## Verification

Run check.cjs for logic and browser-check.cjs for real browser input, asset, audio, menu, and checkpoint integration. balance-audit.cjs prints nominal damage budgets. Human playtesting remains necessary for balance and audio taste. Older portable ZIPs do not automatically contain current edits.

Campaign verification: 130 logic checks include all 24 sectors and every planned formation across four difficulties. Chrome integration verified late patrol parity and coordinated Q fire. Current scripted results and their limits are recorded in BALANCE.md.

## Future, not implemented

- Create a tense boss-fight track with Suno. Start the cue after each boss’s dialogue closes and combat begins.

- Possible weapon controls: a primary weapon switch and photon/quantum loadouts.

- Diablo-style alternate/main mode with free exploration, loot, builds, elites, and bosses.
- Mouse-directed player beam phasers.
- Jerminator hosting, only when requested.
- Optional licensed sound recordings or generated effects; connected Free plans do not offer SFX generation.
