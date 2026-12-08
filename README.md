# Senja Cup

An original 5-a-side street soccer game for the make.fun bounty
**best-soccer-game-20261207-1600** ("Make the best soccer game").

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/tulankganteng/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/tulankganteng/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

## The game

Dusk settles over the cage pitch and the floodlights buzz on. Senja FC
(red) meets Ombak FC (blue) in a 3-minute street cup: five a side, walls
all round so the ball never leaves play, and a crowd that erupts every
time the ball crosses the line.

- **A complete match** — a striped pitch with marked boxes and arcs, two
  goals with nets, two teams of five, a ball, a scoreboard and a clock,
  and a match that ends: full time at 0:00, or golden goal when drawn.
- **Depth, not chasing** — pass to the open teammate (Space or click),
  shoot when the goal is open (X), sprint on stamina (Shift). Teammates
  find space, defenders press and cover, and the goalkeeper guards the
  line and dives at danger. Stamina drains on the sprint and comes back
  when you jog, so shaping a move beats chasing the ball.
- **Feel** — passes travel, hard shots rise off the grass with a shadow
  that stays behind, and the crowd jumps and cheers on every goal.
- **Original** — its own teams, names, art and sounds, drawn and
  synthesised in code. No commercial game's names, characters or music.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static server — `node serve.ts` opens it at http://localhost:8080). No
build step, no network requests, no downloads.

- **Move:** WASD or arrow keys. You steer the Senja player nearest the
  ball (gold ring); control follows the play.
- **Pass:** Space passes to the best-placed teammate; click passes
  toward the mouse.
- **Shoot:** X shoots at the Ombak goal; clicking inside the goal mouth
  shoots there.
- **Sprint:** hold Shift — it drains stamina, shown as the gold ring.
- **Enter** kicks off or plays again. **M** mutes the sounds.
- Sounds are tiny WebAudio syntheses generated in code — no audio files.

## Files

- `game/index.html` — the page; `game/src/` holds one file per job:
  `main.js` (boot and loop), `world.js` (match phases, clock, goals),
  `ai.js` (carrier, support, defending, goalkeeper), `physics.js`
  (ball, dribbling, tackling, cage walls), `render.js` (pitch, crowd,
  players, ball, scoreboard), `input.js` (keyboard and mouse),
  `audio.js` (synthesised sounds), `config.js` (every number that
  shapes the match), `random.js` (seeded random), `shots.js`
  (deterministic screenshot scenes).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/`
  to `/output` and writes `/output/dossier.json`.
- `screenshots/` — 4 real renders of the game's own code: title,
  mid-match play, a goal celebration, and full time.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
