# Hello, I'm a Student!

I like to make games and experiment with ideas. I am sharing my projects so others can play, learn from, and help improve them. Tips, feedback, and suggestions are always appreciated. Thank you!

# Block Shooter

A static browser arcade shooter built with plain `index.html`, `styles.css`, and `script.js` (no framework or build step). Shoot falling blocks with a momentum-lagging crosshair, chain combos, spend mid-run cash in the Field Armory, and spend permanent Dots inside a zoomable 21-node constellation Skill Tree.

## Game Modes

- **Solo Run:** Endless survival with starting lives, Field Armory upgrades, Bullet Time, persistent high score, and the post-death constellation Skill Tree.
- **Battle Royale:** 90-second race (01:30 countdown) across same-browser tabs/windows sharing a room code; highest score on the live leaderboard wins.
- **Team Mode (2+ Players):** 90-second shared arena across same-browser tabs/windows sharing a room code, displaying teammate crosshairs/names, synced block spawns and destructions, and a combined team score. (Uses BroadcastChannel, so multiplayer syncs across tabs/windows in the same browser rather than separate computers over the internet.)

## Controls

- **Left Click:** Fire at the active crosshair (and any unlocked spread reticles).
- **Right Click / Space:** Activate Bullet Time once unlocked.
- **U:** Open or close the temporary Field Armory shop mid-run.
- **Skill Tree Navigation:** Scroll wheel or + / - buttons to zoom (25%-180%), click and drag to pan, Center to reset view, and Space / Enter to start a new run.

## Special Blocks, Combos & Progression

- **Normal Blocks:** Random HSL color blocks (1 HP, 1 base point).
- **Gold Blocks ($):** Grant +$4 bonus Armory cash on top of base cash and Salvage Bounty (12% base chance before Lucky Drops).
- **Armor Blocks (2):** Take 2 hits to break and award 2 base points (12% base chance before Lucky Drops).
- **Bomb Blocks (!):** Detonate on break, clearing nearby blocks within a 260 world-unit radius and awarding their points/cash (8% base chance before Lucky Drops).
- **Combo Multiplier:** Consecutive hits build your streak and scale points up to 5x (+1x every 5 hits); missing a shot or letting a block pass the bottom resets the combo to 0.
- **Dots & Local Saving:** Every 10 total points awards 1 permanent Dot. High score, total points, Dots, player name, room code, and Skill Tree levels persist in localStorage.
- **GitHub Profile Sign-In:** Optional username lookup via the public GitHub users API to display your handle and avatar in the main menu and prefill your player name.

## Field Armory (Temporary Mid-Run Upgrades)

Resets at the start of every new run:

- **Overcharge Blast** (Max 4, starts at $8): +8px temporary impact radius per level.
- **Turbo Servo** (Max 4, starts at $8): Faster crosshair tracking speed per level.
- **Temp Split-Shot** (Max 2, starts at $14): +1 extra spread reticle per level (capped at 4 total shots with Split Chamber).
- **Field Repair** (Repeatable, starts at $12, +$4 each buy): Restores +1 life immediately.

## Constellation Skill Tree (21 Permanent Nodes)

Each upgrade increases that node's Dot cost by +1.

- **Steady Hands** (Root, Max 5, starts at 1 Dot) - Cuts reticle lag so your crosshair tracks your mouse faster.
- **Chroma Reticle** (Parent: Steady Hands, Max 1, 1 Dot) - Unlocks 7 solid crosshair colors plus animated RGB.
- **Custom Crosshair** (Parent: Chroma Reticle, Max 1, 2 Dots) - Unlocks 5 reticle styles (Classic Ring, Precision Plus, Diamond, Target X, Minimal Dot).
- **Arcade Radio** (Parent: Steady Hands, Max 1, 1 Dot) - Expands built-in chiptune tracks from 1 to 10.
- **Music Plus** (Parent: Arcade Radio, Max 1, 2 Dots) - Expands built-in tracks to 50 and unlocks custom audio file uploads (+ Own Music).
- **Heavy Rounds** (Parent: Steady Hands, Max 5, starts at 1 Dot) - Adds +6px impact radius per level.
- **Split Chamber** (Parent: Heavy Rounds, Max 3, starts at 2 Dots) - Adds extra spread reticles so one click hits multiple blocks.
- **Concussion Blast** (Parent: Heavy Rounds, Max 3, starts at 2 Dots) - Adds +11px impact radius per level.
- **Wide Formation** (Parent: Split Chamber, Max 3, starts at 3 Dots) - Spreads extra reticles wider (+12 spread per level).
- **Chain Shrapnel** (Parent: Split Chamber, Max 2, starts at 3 Dots) - Each kill blasts random extra blocks on screen (1 per level).
- **Seismic Core** (Parent: Concussion Blast, Max 2, starts at 3 Dots) - Adds +18px impact radius per level.
- **Reinforced Base** (Parent: Steady Hands, Max 5, starts at 2 Dots) - Grants +1 permanent starting life per level.
- **Emergency Shield** (Parent: Reinforced Base, Max 2, starts at 3 Dots) - Grants +2 extra starting lives per level.
- **Salvage Bounty** (Parent: Reinforced Base, Max 3, starts at 2 Dots) - Grants +$1 extra Armory cash per destroyed block.
- **War Chest** (Parent: Salvage Bounty, Max 3, starts at 3 Dots) - Start every run with +$10 Armory cash per level.
- **Lucky Drops** (Parent: Salvage Bounty, Max 4, starts at 2 Dots) - Boosts Gold, Armor, and Bomb block spawn rates.
- **Gravity Drag** (Parent: Steady Hands, Max 4, starts at 1 Dot) - Slows falling block speed (10% per level, floored at 45%).
- **Bullet Time** (Parent: Gravity Drag, Max 4, starts at 2 Dots) - Unlocks active slow-motion (Space or Right Click) with scaling duration.
- **Overclock** (Parent: Gravity Drag, Max 3, starts at 2 Dots) - Cuts Bullet Time recharge cooldown (100 frames per level, floored at 150).
- **Stasis Field** (Parent: Bullet Time, Max 2, starts at 3 Dots) - Slows blocks down even further during Bullet Time.
- **Zero-Lag Reflex** (Parent: Overclock, Max 2, starts at 3 Dots) - Removes almost all remaining crosshair drag.

## Audio & Visuals

- **Web Audio Music Engine:** Procedural kick drum, filtered noise hi-hat, sawtooth bassline, and lead synth across 6 scales, 4 drum patterns, and 5 melody rhythms, plus local audio file playback.
- **Synthesized SFX & Mute Toggle:** Separate SFX: ON/OFF toggle for shot, hit, bomb detonation, and Dot pickup sounds.
- **Particles & Feedback:** Colored square shatter bursts (capped at 140 active particles), expanding shot rings, floating cash/Dot popups, and a 10-pip Dot progress bar on the top HUD.

## Support the Game
Crosshair Block Shooter is free to play. If you want to support updates, you can leave an optional tip on Ko-fi.

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/M1H22CHVEF)
