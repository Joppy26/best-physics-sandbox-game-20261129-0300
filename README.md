# Tumbleworks — Build, Launch, Break

![Competition badge](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)
![Rank badge](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Joppy26/best-physics-sandbox-game-20261129-0300/rank.svg)
![Reward badge](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Joppy26/best-physics-sandbox-game-20261129-0300/reward.svg)

A 2D physics sandbox game: build machines from wood planks, steel blocks,
wheels, bouncy balls, bolted beams and thrusters, then launch them across
the pit to the green flag. The engine is written from scratch (gravity,
SAT collisions, impulse friction, distance-joint beams, motor wheels), the
art is drawn in code, and the sounds are synthesized — zero network requests.

Play it: serve `game/` with any static server and open `index.html` in a
desktop browser. Click to place parts, drag placed parts to move them,
right-click to erase, R rotates, Space plays/pauses, L launches, C clears.

Entry for the [best-physics-sandbox-game-20261129-0300 competition](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
on make.fun. `main.ts` copies `game/` and `screenshots/` to the output
directory and writes `dossier.json` with `buildDossier`.
