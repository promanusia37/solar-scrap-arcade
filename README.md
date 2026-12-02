# solar-scrap-arcade

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/promanusia37/solar-scrap-arcade/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/promanusia37/solar-scrap-arcade/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

SOLAR SCRAP is a neon arcade salvage shooter: pilot the skiff Kestrel through the debris field of a dying star, blast asteroids and drone sentries, grab sun-shards, chain combos, and survive the Flare Guardian that arrives every fifth wave.

## Run it

```sh
node serve.ts
```

`serve.ts` serves `game/` on http://localhost:8080 — open it in desktop Chrome and play. No build step, no network requests: every file the game loads lives under `game/`.

## How to play

- **WASD / arrows** — fly the skiff
- **Mouse** — aim; **hold click** — fire
- **SPACE** — dash (brief invulnerability, short cooldown)
- **P** — pause; **M** — mute

Collect sun-shards (+25 each) to build a combo up to x8 — kills and pickups feed it, taking a hit resets it. Graze an enemy bullet for a +10 near-miss bonus: the scoring system pays for risk. Drifters split into fast shards when destroyed, weavers sine in and shoot, gunners keep their distance and fire spreads, and every 5th wave the Flare Guardian arrives with a radial bullet storm and a health bar. Shields and extra lives drop rarely — grab them.

You have 3 lives. Wave clear pays a bonus of 250 × wave. Game over shows your final score, the wave you reached, and your best.

<sub>Entered on [make.fun](https://make.fun/?ref=4zjfgdng&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
