# Starship Patrol

## Current Playtest

Arcade uses five independent loadouts. Hold Space for the primary, E for the photon launchers and Q/F/X for equipped repeat-fire weapons. Tap R, V or G for the equipped special. Select a ship to see its recharge meters. Best scores are stored per ship and difficulty, with previous records retained in the overall best. Quantum torpedoes have a 180-unit splash radius and up to 70% of their direct-hit damage as splash (photons: 105 units, 45%). Every fifth wave brings a Borg assault. Clear a wave for a repair break.

| Ship | Space | E | Other systems |
|---|---|---|---|
| Resolute | Dual pulses | Twin | F quantum, Q scatter, G ablative armor for 4s |
| Meridian | Auto-tracking forward array (12 charges, 0.85s per charge) | Single | R tractor for 3s, Q tricobalt blast, G nearby shield drain |
| Reckoning | Dual beams, T switches to pulses | Triple salvo | F quantum, R multi-target, V fan, G boosts phasers and photons for 7s |
| Aurelian | Type XII forward beam (limited tracking, stops at the first hull) | Heavy twin | F heavy quantum, X piercing lance, Q transphasic with partial shield bypass and a wide blast radius |
| Colossus | Quad pulses | Four-shot salvo | Q six-photon fan, V sweeping barrage, G shield reinforcement |

### Arcade promotions

Cadet is the starting status. Ranks are earned from a single standard Arcade run, not cumulative points; stored personal-best scores determine the highest rank for each ship and difficulty. Promotions appear immediately during play and are recorded when earned. Starfighter and Battle Arena are unchanged.

| Rank | Score |
|---|---:|
| Ensign | 20,000 |
| Lieutenant Junior Grade | 50,000 |
| Lieutenant | 100,000 |
| Lieutenant Commander | 200,000 |
| Commander | 400,000 |
| Captain | 750,000 |
| Rear Admiral | 1,250,000 |
| Vice Admiral | 2,000,000 |
| Admiral | 3,500,000 |
| Fleet Admiral | 5,000,000 |

## Campaign

The mission now names the civilian convoy you are freeing, its next antagonist, and the number of routes opened. Bajork introduces himself during sector 1; named boss identities and exposed-emitter windows remain visible. Each fourth blockade opens a convoy route and triggers a cosmetic friendly-ship flyby, not an escort mission. Campaign saves before the sector midpoint resume at its entrance. Saves at or after the midpoint resume halfway with the earlier patrols cleared. Older checkpoints still load in Slot 1. Campaign has three independent save slots, each with its own difficulty and sector progress. Save manually from Pause; deleting a slot requires confirmation.

Six additional sector-entry briefings (3, 7, 11, 15, 18 and 23) follow civilian evacuation coordinator Mara Sen aboard the Lantern, the origins of Venn’s quarantine, the network’s deception, and Rook’s refusal to stand down. These text-only scenes use the existing Continue / Skip and checkpoint story system; recorded dialogue and combat remain unchanged.

Player weapons keep fixed TNG-era-inspired family colors: orange-red phasers (including R, Q, V and the fictional X lance), red-orange photon torpedoes, blue-white quantum torpedoes, and green disruptors. The existing mixed loadout is a gameplay choice, not a claim that the Enterprise canonically carries disruptors. Enemy shots keep their ship-specific colors and silhouettes across difficulties. Damage affects brightness, size and beam width. Dashed violet Lancer and green Borg targeting lines appear before their beams fire.

Gunships and cruisers supplement their heavier main weapons with weaker twin-pulse batteries. Snapshotted aim, recovery gaps, shared attack credits and projectile caps keep these attacks readable. Selected cruisers and Borg heavy ships also slowly recharge their outer shields after a break from taking damage. Breaking that layer disables its passive generator for the rest of the fight; inner shields and hull do not regenerate. A moving cyan shimmer and small rising chevrons indicate recovery. See BALANCE.md for exact thresholds.

Combat now locks route distance while preserving local W/S/A/D movement. Clearing the patrol and any already-deploying ambush reveals a persistent AREA SECURED / HOLD W TO ADVANCE banner. Fresh ambushes wait during traversal, retaining their remaining clock and planned ships for the next engagement. Enemy counts are unchanged. Blockades stop near the top of the arena instead of scrolling down into the player's flight area; exposed boss arenas allow broader forward/backward maneuvering without advancing the camera.

Run `node preview-server.cjs` and open `http://127.0.0.1:8765/` on this PC. The server binds only to the local machine, serves only game assets, and disables caching so refreshing loads current edits. This is not a public sharing link.

Regular patrols now deploy about 50% more ships on Easy/Medium and up to twice as many on Hard/Q, with a 20-ship cap including queued arrivals. Original formations, final defenders, bosses, and weapon attack budgets are unchanged. Added escorts are lighter fighters/scouts and arrive in staggered groups.

Amber diamond HULL pods restore 15 structural integrity, or 20 from a command cube. Eligible heavy/veteran/elite ships have a 12% drop chance; cubes guarantee a pod if capacity remains. At most two repair pods drop per sector. No passive hull regeneration, capacity increases, or resurrection. Existing blue/mint shield pods are unchanged. Hull damage still disqualifies the clean-fight bonus even if repaired.

## Windows Installer

The Windows x64 sharing build is `dist/windows/Starship-Patrol-Setup-1.0.0-x64.exe`.
Send that single file, not the development folder. It installs desktop and Start menu shortcuts and runs offline. The installer is unsigned, so Windows may show a publisher/reputation warning. No browser or development tools are required on the recipient's PC.

Desktop saves are separate from browser saves. Use the pause menu's Save sector checkpoint before quitting. The sharing build excludes the personal-use Suno MP3s and uses synthesized fallback music. See `DESKTOP_README.txt`.

To rebuild: install the pinned dependencies using pnpm, run `node node_modules/electron/install.js` if dependency scripts were disabled, then `node node_modules/electron-builder/cli.js --win nsis --x64`. `node desktop/check.cjs` checks the packaged app using Playwright, with separate smoke-test save storage. The browser version remains unchanged.

Open index.html in a desktop browser with the JavaScript files and assets folder beside it. No developer tools, account, or network connection is needed to play. The logical arena is 1000 x 950, giving a wider view and smaller apparent ship scale.

## Controls

| Control | Action |
| --- | --- |
| W / Up | Close on enemies and advance along the route |
| S / Down | Back away within the current arena |
| A D / Left Right | Strafe |
| Hold Space | Fire the selected primary weapon |
| T | Switch between disruptor bursts and a single straight-ahead phaser once full bursts come online |
| E | Photon torpedoes, restored in sector 1, 8 seconds into patrol 5. Tap twice or hold to fire both loaded rounds. |
| R during combat | Lock the three nearest visible enemies, then fire once at each in succession, 0.24s apart. No repeats; invalidated targets are skipped. With no eligible enemies, hit an exposed blockade once. The HUD shows the 8-second recharge. |
| Q | Piercing spread, online from sector 8 |
| F | Quantum torpedo, online from sector 12 |
| V | Phaser fan, online from sector 6. Tap for three wide phaser sweeps. |
| G | Weapons Overload, online from sector 10, when charged |
| X | Heavy lance, online from sector 15 |
| P / Esc | Pause or resume. In fullscreen, Esc exits fullscreen. |
| R after defeat | Restart the entire mission |
| 1 / 2 / 3 | Choose a refit |

Use **Fullscreen** in the top toolbar to expand the game and pilot console to fill the display. **P** and the toolbar pause button work in either view. Leaving fullscreen during a patrol pauses the game. The Frame rate setting in Mission Settings defaults to a 60 FPS cap. Auto follows the browser’s frame timing up to 120 FPS. The setting is saved in this browser.

Your ship can maneuver up/down in a bounded band, not fly backward through the whole campaign. Sector distance never decreases. Blockades prevent forward bypass.

## The opening: something from nothing

The USS Reckoning emerges from three seconds of fading nebula interference with shields and every weapon offline, and engineering rebuilds the ship during sector 1. The telemetry panel reads "Shields OFFLINE" until shields come up, then "PARTIALLY OPERABLE" until they are full.

1. A Drazhi picket hails the dark ship, then the first patrol arrives: three scouts. The scouts fan out, deal 25% damage on this patrol and scatter after the first loss. The second patrol is two scouts and one Raider. A hail card from Patrol Commander Fez Gazar plays just before it arrives, and the Raider carries his name tag. The third wave onward is unchanged.
2. Seven seconds into that fight, engineering announces a disruptor module salvaged from an enemy wreck.
3. At 15 seconds it is integrated but weak: one bolt every 0.45 seconds instead of a burst.
4. When the second patrol is cleared, the crew splices wreck plating onto the hull and restores 40 hull.
5. A quarter of the way through sector 1, shields come up, capped at 25% of capacity. Regeneration and shield pickups cannot push them higher until they are fully restored.
6. Three seconds into patrol 3, the first heavy wave, engineering reports that the enemy has noticed the ship and is sending more units. The disruptor becomes a two-bolt burst. Shields stay capped at 25%.
7. In the first harder fight (patrol 4), the forward phaser is selected and full disruptor bursts return after 10 seconds and full shields after 25. Photon torpedoes come back 8 seconds into the next patrol, so each recovery gets its own moment.

The opening uses layered nebula mist across the full battlefield, damage emissions that fade as the ship is repaired, emergency HUD styling, a convoy distress indicator and brief restoration confirmations. The score builds from quiet approach to combat without restarting the music. The main menu loops the first track; gameplay cycles through all four recordings. The introductory ship log pilots a newly generated spoken-word recording, normalized and compressed for the browser; the original clip remains available as a fallback. The opening retrofit runs during combat. A live meter tracks progress and the primary panel turns green when the disruptor comes online. Later repairs still have Engineering cards. If you retry sector 1 after a defeat, the sequence restarts and the cards become short comms messages. The constants are the `REBUILD_*` values near the top of game.js.

## Campaign and weapons

The Enterprise F must reopen six civilian evacuation routes through the Halcyon Veil. Bajork commands the first four quarantine gates and holds Convoy One; later commanders and the Borg controller hold the remaining routes. The objective and progress counter stay visible, and the console retains the latest transmission. Story briefings pause combat and resume with **Continue** or **Skip**. Dismissed cards are remembered through sector retries and saves. Regular blockades open with a short, illustrated warden transmission that changes by sector and plays during combat. Sector 2 offers a right-hand route past the wreck field and a breakable shortcut with a shield cache.

Major encounters are Captain Bajork in sector 4, Warden Sable in 8, the Borg Uplink in 12, Admiral Venn in 16, and the Halcyon Core in 24. The Executioner enters alone. Bajork delivers his hail, then his frigates and remaining fleet arrive after Continue or Skip. The Executioner cycles through railgun, disruptor, and siege-plasma volleys. Sustained fire breaks its shields and then wears down the armored hull. The Enterprise begins the battle in the lower third of the field. At 25% shields or below, the Wayfarer warps in during a short cutscene. After Captain Davis’s hail closes, the Wayfarer restores shields and projects a ten-second forcefield along the defensive line. Ships and fire stay on their own sides until the field drops. The Wayfarer then supports the Enterprise with twin targeted phasers and a pair of light forward guns. Incoming hits leave visible scorching on the Wayfarer while it stays operational. The Wayfarer’s arrival also creates a checkpoint that preserves damage to Bajork’s fleet. The Wayfarer stays through the fight and warps out after Davis signs off, before the Sector 4 refit. Named boss fights disable random ambushes. The main menu’s **Playtest shortcuts** can start either the encounter or Sector 4 start, using the selected difficulty without modifying a campaign save. Later bosses also telegraph their attacks and expose a counterattack window.

Medium and High graphics settings use the new original Halcyon Veil nebula in the first four sectors; later regions retain their existing color-graded skies and drifting planets. Low keeps the classic backgrounds and unmodified sprites. Medium and High sharpen cached ship textures; High also renders at 1.5x logical resolution without changing hitboxes. Retro is a deliberately early-prototype aesthetic: original flat geometric ship silhouettes, a basic scrolling starfield, simple colored projectiles and beams, and minimal combat effects. It does not change gameplay. Graphics quality is saved locally.

24 long sectors across six regions. The Veil (sectors 1–4) introduces ten-fighter squadrons and gunships in sector 1, then plasma corvettes in sector 2. Fighters sweep and dive together. Gunships stop to fire paired cannon bolts, while corvettes drift through their patrol lanes and launch slower plasma fans. Patrols mix these ships with the existing screens, flanks, columns, and pincers. Each sector is an 8,000-unit journey with 6 patrol encounters in sector 1, 7 in sectors 2–5, and 8 from sector 6 onward. Starting in sector 2, mixed wings pair eight light fighters with medium gunships and corvettes. Lancers join regular patrols in sector 2, cruisers in sector 3, and bombers in sector 4. Later sectors alternate fighter wings with other regional formations. Regular patrols add one escort early or two from sector 6, and blockade defenders bring an extra light ship. Planned formations use the same ships, positions, and arrival order on every difficulty. Clear a group and hold W to cruise to the next, with short travel gaps rather than long empty corridors. Releasing W stops route progress. A sector journey meter and on-screen patrol counter show local progress separately from the whole mission.

The blockade is not present at sector entry. Only the final patrol reveals it ahead at the route's fixed endpoint; it approaches from off-screen as you advance rather than following your ship. Its defenders stay in front of the phasing forcefield. The field ripples when hit and collapses once the last defender is destroyed. Turrets open fire once their ports enter view. Blockade hulls start at 504 on Easy, 823 on Medium, 1,180 on Hard, and 1,554 on Q, and grow each sector. Armor absorbs 8% of incoming damage, capped at 2 damage per hit, so heavier shots lose less of their punch. Blockade turrets enter overdrive at 40% hull. Turret bolts and siege plasma deal 25% less damage than in the previous blockade tuning pass. The first Q blockade fires seven bolts from one port at a time and lights the next port before firing. Hard/Q and Medium from sector 6 add heavier siege-plasma bursts with a visible charge warning and locked aim. Breaching clears hostile projectiles, drops a shield pod, and completes the sector.

Sector 14 patrol 3 now becomes a 24-second aft-firing pursuit followed by a defense of Station Aegis with two allied ships, station batteries, heavy station shields and three to four difficulty-scaled attack waves. Existing sector entrance saves replay the mission; the original halfway checkpoint remains after it. Three additional shielded command boss battles occupy existing gates 7 (The Bastion), 15 (The Harbinger) and 23 (The Custodian). Playtest shortcuts open each of the new missions independently of campaign saves. The Drazhi Directorate is the original political and military faction holding the quarantine; the recovered Borg network ultimately turns on it. New narrative cards are text-only.

Every second blockade breach grants a choice. Sectors 2, 6, 10, 14, 18, and 22 offer armor shims, stronger photon warheads, or a wider photon blast. Every fourth sector offers three full refit choices with routine service. Clearing an intermediate patrol or even the final defenders does not award the refit early. Pick one; bonuses persist for this run. Unlocked weapons and their cooldowns appear below Flight Controls.

Weapons come online automatically on a fixed schedule. Engineering announces each one with a card, and it appears in Flight Controls once it works.

| Online from | Key | Effect | Cooldown |
| --- | --- | --- | --- |
| Sector 1 (patrol 5) | E | Photon torpedoes, three-round magazine | 3s reload per round |
| Sector 2 (patrol 2) | R | Phaser Array automatically locks onto the three nearest enemies | 8s |
| Sector 6 | V | Phaser fan, three wide sweeps | 10s |
| Sector 8 | Q | Seven piercing phaser pulses | 5s |
| Sector 10 | G | Weapons Overload, charged at unlock | 80s charge |
| Sector 12 | F | 150-damage quantum torpedo with wide splash, plus photon-tuning bonuses | 8s |
| Sector 15 | X | Heavy beam that pierces aligned enemies | 10s |

The forward phaser charges along the saucer rim for 0.1 seconds, fires straight ahead and follows the first ship struck within an 8° arc either side of center, turning at up to 24° per second. Maintain contact for six increasing pulses (8, 10, 12, 14, 16, 20 base damage). Breaking contact resets the ramp. The beam lasts 0.6 seconds and cycles every 1.25 seconds.

The primary disruptor fires five quick bolts per burst once fully calibrated. Tap Space for one burst or hold Space to start a burst every 0.72 seconds. The bolts are spaced 0.075 seconds apart. The HUD shows the 0.42-second recovery after the last bolt. R fires independently. V sweeps 11 instant beams from left to right three times over 0.66 seconds. It keeps the previous firing lanes and total damage budget. The HUD tracks the current sweep and the 10-second recharge after the last beam.

Weapons Overload charges in 80 seconds of active combat. G commits five combined salvos 0.8 seconds apart after a short windup. Each salvo fires a photon torpedo, a phaser fan, disruptors, and five instant phaser beams that sweep left to right, one at a time. You can keep moving while it fires. Regular weapons pause until the last beam, and Overload uses its own charge.

The photon launcher holds three rounds with 0.2 seconds between shots. Direct hits on ships also damage nearby enemies, with damage falling off out to 105 playfield units. Rounds reload one at a time, taking 3 seconds each at base. The HUD shows rounds loaded and time to the next round.

A clean enemy fight with no hull damage awards up to 15 shields. Hull has no passive regeneration.

## Threats

The first stronger escorts appear in sector 2. Later patrols can field a pair. Cutlasses fire tight twin bolts, Bucklers put extra pressure on shields, Javelins launch accelerating rail shots, and Vipers fire briefly steering plasma.

Elites appear one at a time in a few early patrols and recur later. Pikes fire staggered-speed rail fans, Mortars split a heavy shell into four bolts, Warden Tenders restore a nearby ally’s outer shield, Specters bend paired plasma shots back across your lane, and Borg Adapters briefly resist repeated hits from the same weapon family. Elite armor reduces hull damage after shields drop. Borg cubes remain the toughest hulls. Later cubes adapt to repeated fire and Borg milestones include an Adapter escort.

Turrets debut in sector 9 and stay at fixed positions while charging heavy disruptor rounds. Skirmishers sweep the field with a five-shot phaser fan. Lancers and cubes telegraph sequential beam fans.

Cubes are larger than cruisers and also launch paired slow plasma projectiles. Their fired beams always stay green; plasma projectiles follow the enemy strength scale. Destroying a command cube cuts off its reinforcements and queued escorts. Already active escorts must still be cleared. The cutoff resets in the next sector.

Your ship displays its shield count and hull bar just above the sprite. Blue primary shields drain first, then violet secondary shields, then hull. Eligible enemy kills drop shield pickups at 90% on Easy, 75% on Medium, 60% on Hard, and 45% on Q. Hull packs drop at 6% from eligible ships and 50% from Borg cubes. Cruisers, bombers, elite ships, and Borg cubes have double shield capacity in every layer they carry. Cubes always have both layers. Cruisers gain secondary shields from sector 12/8/4/2 on Easy/Medium/Hard/Q; bombers from 18/14/10/8.

Difficulty choices: Easy, Medium, Hard, and **Q Thinks This Is Funny**. Easy ships have lighter hulls and shields. On Hard and Q, ships on opposite sides can telegraph a crossfire and fire in succession. Q can add a third follow-up shot. Reinforcement and ambush formations grow by campaign act, with earlier and more frequent waves on higher modes. Surviving patrol ships call for reinforcements. Destroy the patrol before the distress call goes out to stop its backup. Ambushes run on their own sector timer and can arrive between cleared patrols or during an exposed blockade. A flashing red border and a siren warn you five seconds before the attack. Each ambush brings a heavy lead ship, its regular escorts, and two eight-fighter squadrons. Ships enter in groups as space opens, keeping each fighter squadron together. Breaching the blockade ends future ambushes for that sector. The 22-ship population cap includes queued arrivals. Patrol backups, final defenders, reinforcements, and ambush escorts bring roughly 10% more ships, rounded to whole arrivals. Hostile projectile caps are 26/40/54/64, and all coordinated shots share the normal attack budget. See BALANCE.md for tuning details.

Every selected refit now includes routine service: repair 15 hull, restore 20 shields, and boost disruptor and phaser damage. This supports baseline progression when your chosen reward is a new weapon rather than a stat upgrade.

## Defeat and audio

Ship destruction plays a 1.4-second explosion before Mission Failed. Continue restores the current sector's entry checkpoint, full hull/shields, and prior upgrades/unlocks; it rolls back current-sector gains and resets enemies/gate. Restart Mission starts over. To keep a run after closing the tab, press P and select **Save sector checkpoint**. On the briefing screen, select **Load patrol**. Loading starts the saved sector with full hull and shields, the saved difficulty, and the refits, unlocks, and kill count recorded at sector entry. Saving between sectors records the upcoming sector. The browser stores one slot for this copy of the game. Saving again replaces that slot.

Sound is the master mute; Music and Engine have separate toggles. Music has an independent 0-100% slider. Four Suno orchestral tracks repeat in order (Veil A, Battle for the Halcyon Corridor, Veil B, The Silent Flank); they continue through play, pauses, and menus, with the volume lowered during dialogue and refits. See MUSIC_NOTICE.md for personal/non-commercial restrictions. Missing recordings fall back to local synthesis.

Phaser bolts use a sharp onset and descending spring chirps. Beams use a sustained, pitched buzz. Disruptors sound lower and rougher, with a chopped tail. The game synthesizes these effects locally and reuses the generated waveforms during combat. The imported CC0 weapon-sample trial was reverted after playtesting; no third-party weapon recordings remain in the game. See SOUND_DESIGN.md for the current design and references.

## Checks and packaging

From the project folder, run `node check.cjs`, `node browser-check.cjs`, or `node balance-audit.cjs`. Browser checks need Playwright and Edge; normal gameplay does not. They test input, audio rendering, recorded playlist looping, generated assets, and mission flow. Balance still requires human playtests.

`node playtest-bot.cjs` runs seeded campaign probes across all four difficulties, including the opening repairs. Use `node playtest-bot.cjs --sectors=1` for the opening alone. Add `hard q --continue` to test sector retries. This limited agent cannot represent all human strategies or prove final balance, especially on Q.

`package-portable.ps1` creates a ZIP containing the runtime files and artwork. Suno recordings are omitted by default; `-IncludePersonalMusic` includes them for the owner's personal copy. Rebuild after source changes. After extraction, run `node browser-check.cjs "path/to/StarshipPatrol/index.html" --smoke` to exercise all four modes without the optional soundtrack.

Visual references: [TNG-era phasers](https://memory-alpha.fandom.com/wiki/Phaser), [photon/quantum torpedo appearances](https://en.wikipedia.org/wiki/Weapons_in_Star_Trek), and [licensed Klingon disruptor artwork, page 161](https://gaming.trekcore.com/starfleetcommand3/downloads/sfc3.pdf#page=161). Colors vary across series; these are the chosen era conventions. No images, sounds or other assets were copied from those references.

Unofficial fan-inspired prototype with generated painted artwork.

Repair stations appear in safe transit after sectors 2, 6, 10, 14, 18, and 22. Approach the docking bay and press **C** to fly inside and restore hull. Repairs take 10 seconds per full hull of damage, plus docking and departure. Each station can service the ship once. Hold W to fly past a station when you want to skip repairs.

## Battle Arena mode

Pick **Battle Arena** in the game-mode selector, then choose one of five Federation ships. It is Arcade flown in all directions: the same waves, enemy hit points and scoring in a large open arena, with a Borg cube every fifth wave.

- Left click: fly to that point, speeding up and braking. Hold to keep flying toward the cursor.
- Hold Space or the right mouse button: main gun, at the pointer, in any direction.
- Press or hold Q, W, E or R to fire that weapon. Held attack weapons fire again as soon as they recharge.
- Phasers strip shields and torpedoes break hulls. Armor reduces hull damage. As in Arcade, shields recharge seven seconds after the last hit.

| Ship | Class | Q | W | E | R |
| --- | --- | --- | --- | --- | --- |
| Resolute | Light escort | Pulse phasers | Quantum torpedo | Phaser strip | Ablative armor |
| Meridian | Medium cruiser | Phaser array | Photon torpedoes | Tractor beam | Tricobalt device |
| Reckoning | Flagship | Phaser array | Photon torpedoes | Pulse phasers | Quantum torpedo |
| Aurelian | Heavy cruiser | Type XII phasers | Photon salvo | Quantum torpedo | Transphasic torpedo (area damage) |
| Colossus | Tank dreadnought | Type XII phasers | Torpedo broadside | Shield reinforcement | Phaser lance |

Destroyed ships can drop salvage. Fly close to collect it: phaser arrays, torpedo warheads, weapon capacitors, shield emitters, ablative plating, impulse engines or damage control. Gold (rare) drops count twice. Upgrades last until your ship is lost.

The code is in `dogfight.js`.

## Phone controls

Choose **Auto**, **Mobile / touch**, or **Desktop / keyboard** on the main menu. Auto selects touch controls on devices reporting a coarse pointer. In mobile mode, steer with the left virtual joystick and hold/tap the ship-specific weapon buttons on the right. Campaign weapons appear as they unlock; the Dock and Switch primary buttons appear when relevant. In Battle Arena, drag the battlefield to steer and aim, and use the weapon buttons with the other thumb. The compact HUD shows hull, shields, sector/wave and communications. Both portrait and landscape are supported; landscape provides a dedicated control strip on either side. Touch holds clear on pause, cancellation, and rotation. Desktop simulation, saves, and key bindings are unchanged.

## Windows gamepad controls

Connect a standard-mapped Xbox-compatible controller over USB or Bluetooth, then press any button in a supported desktop browser. No separate game installation is required. The main menu contains a Windows controller guide and detection status. Left stick/D-pad moves the ship; RT fires the primary weapon, RB photons, LT quantum, LB lance, X target array, Y spread, B fan, A ultimate, right-stick click switches primary, left-stick click docks in Campaign (alternate primary fire in Arcade), and Start pauses/resumes. In Arcade, View also pauses/resumes. Arcade weapon readouts and flight controls automatically show Xbox button names after controller input and switch back after keyboard/mouse/touch input or disconnect. Ship-specific weapon bindings follow the same Arcade keyboard slots. Battle Arena uses left-stick steering and right-stick aiming; RT fires the main gun and RB/LT/LB/X fire its four weapons. In menus, D-pad or left stick moves focus (hold to repeat); left/right changes dropdowns and sliders; A confirms; B closes an expanded section, backs out of ship selection, dismisses the quit confirmation, or resumes from pause; right stick scrolls; Start resumes. Selected controls are highlighted and automatically scrolled into view. Keyboard and touch inputs remain separate from gamepad inputs; disconnect clears gamepad holds.

### Campaign 2.0: The Bell Line

Select **Campaign 2.0** in the main **Game mode** selector, choose a difficulty and launch one of its three flight logs. A relay that went dark nine years ago has begun repeating the Reckoning's distress call. The crew hasn't sent it yet.

Six short, linked operations take the existing ship through a recorder recovery, convoy defense, signal triangulation, a duel with the Glasswright, a crew evacuation, and a two-anchor assault on the Listener. Pulse rails, mirror decoys, marked convoy rounds, timed mines, and a shifting gap in the core's attack have different tells. Use the regular helm and weapon controls; extra systems come online between operations. A destroyed ship or lost convoy can retry at the beginning of that operation. The original campaign and its three saved games are separate.

New assets are in `assets/bell-line/`: three illustrated keyframes, three tactical briefing plates, six sector fields, original ship/object sprites, and four prerecorded ElevenLabs voice clips. Captions stay on screen until the player advances. Briefing speech follows Sound, and advancing stops the clip. The sector effects are short, synthesized one-shots, not music. The existing soundtrack is unchanged.

Tests: `node check.cjs` (existing engine suite), `node tools/bell-line-sim.cjs` (complete Medium route, simulated helm and weapons), and `python tools/bell-line-check.py` (actual mode selector, flight, pause, six operations, save isolation and retry in headless Chromium; requires Python Playwright and Chromium, optional `CHROMIUM=/path/to/browser`). `tools/bell-line-art.py` regenerates the vector assets.

## Arcade 2.0: The Bell Circuit

Select **Arcade 2.0** and then choose any of the five Federation ships. This is the endless companion to Campaign 2.0 (The Bell Line), not a replacement for Classic Arcade or Star Trek Arcade 2.0 (Riftwatch). Six named fields reuse the campaign's original sector backgrounds, seven animated enemy hulls, weapon effects and diegetic sound signatures. There is no campaign-story gate or flight-log overwrite.

- Spindle kites weave, pilgrim needles lock their aim before firing, comb weavers throw fans, and spool tenders lay timed mines. The Glasswright projects a mirror image and deploys scouts below half health. The Listener's linked anchors must be eliminated first; its fan previews the safe opening and reinforcements arrive as the core weakens.
- Collect amber signal capsules for 650+ points and 18 shield. A kill chain builds bonus multipliers within 3.8 seconds, up to 2×; a wave cleared without losing hull awards 400 points. Every clear patches shields and hull, with larger recovery after the command waves.
- Each successive circuit adds reinforcements and increases hull, projectile speed and damage within explicit caps. All ship loadouts, keyboard, mobile, and gamepad mappings are shared with classic Arcade. High scores and ranks are isolated by ship and difficulty. The tactical panel shows wave, sector, chain, contacts, rescue count, and boss status.

Repeatable combat and isolation check: `node tools/bell-arcade-sim.cjs`. Browser verification: `python tools/bell-arcade-check.py` (requires Python Playwright and Chromium; optional `CHROMIUM=/path/to/browser`).

## Star Trek Arcade 2.0: Riftwatch

Choose **Star Trek Arcade 2.0** in Game mode, then select a Federation hull. This endless score attack uses the classic ships, mounts, movement, and keyboard/controller/touch mappings. Scores are separate per ship and difficulty; no campaign save or classic arcade record is replaced.

Six named waves form a circuit. The recon needles break formation, wisps sweep the flank, silk tenders telegraph a split fan, and shield prisms support wounded ships. The Romulan **Veil Talon** briefly cloaks after its discharge and adds extra bolts below half hull. The **Borg Interdictor** fires a horizontal cutting grid with one open column; its core takes bonus damage after each discharge. Subsequent circuits add enemies and shorten firing intervals, with bounded fleet size and projectile caps.

Fly through cyan rescue pods for **350 points** and up to **18 shield**. Link kills within **3.2 seconds**; every three linked kills raises the score multiplier by 0.5, up to 2.5×. Wave completion repairs hull and shield. Boss waves give a larger repair. The HUD tracks rescued crews, streak and progress. All ship silhouettes, tactical effects and four short FX cues for this mode are original procedural art/audio; it uses the existing player art and existing music settings.

Browser regression: `python3 tools/riftwatch-check.py` (Playwright and Chromium; set `CHROMIUM` to a browser executable if needed).
