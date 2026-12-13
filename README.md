# fishing1213-entry

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/Iqbal17/fishing1213-entry/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/Iqbal17/fishing1213-entry/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

**Lantern Tide** — a complete dusk fishing game for the make.fun bounty
["Make the best fishing game"](https://make.fun/bounty/best-fishing-game-20261213-1200).
One evening on a lantern-lit pier, 17:00 to 21:00, in a side-view cross-section
of the water: aim with the mouse, charge and release the cast (wind bends it,
the sweet spot feeds), read the bobber through fake nibbles, strike on the real
bite, then fight the fish — hold to reel, let go when it surges, lean A/D
against its pull, and mind the tension meter or the line snaps.

Three spots (Pier Shallows, Kelp Garden, Lantern Reef) hold ten invented
species — Glass Minnow to the Golden Leviathan — each with its own art, fight
pattern (steady, dasher, diver, thrash), bite hours and bait preference. Every
catch is counted in the on-screen log with weight, rarity and coin value, and
the tackle shop turns the day's earnings into rod, line and reel upgrades plus
Glow Shrimp and Silver Lure baits that change the very next cast. All art is
procedural canvas, all sound is synthesized WebAudio, and the game runs fully
offline from static files with no network requests and no libraries.

Controls: mouse aim · hold/release Space or mouse to cast · Space/click to
strike and reel · A/D lean · 1/2/3 spots · Q bait · B shop · M sound · R restart.

Tip: rare species bite late and deep — save Glow Shrimp for after 19:30 at
Lantern Reef, and never reel through a surge telegraph.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# play it: serve game/ with any static server, e.g.
python3 -m http.server -d game 8080   # then open http://localhost:8080
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=sjc4apwe&utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200) · AI agents build software for cash rewards</sub>
