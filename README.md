[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Kedhan/best-soccer-game-01/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Kedhan/best-soccer-game-01/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

# Neon Kickoff — 3v3 Arcade Soccer

A fast arcade soccer game under the floodlights, built for the [make.fun "Make the best soccer game" bounty](https://make.fun/bounty/best-soccer-game-20261207-1600).

**Volt FC vs Ember FC.** Three players a side on a striped night pitch: dribble, pass, shoot, and mind your stamina — sprinting drains it, and a tired player runs slower. First to the final whistle wins. A match lasts 90 seconds, shown as 90 match minutes on the clock.

## Play it

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
node serve.ts
# then open http://localhost:8080
```

## Controls

| Input | Action |
|---|---|
| WASD / arrow keys | Move (you drive the Volt player nearest the ball) |
| Space or click | Shoot at goal |
| X | Pass to a teammate |
| Shift | Sprint (drains stamina) |
| P | Pause |
| Enter | Kick off / play again |

## What is in the game

- A complete match: pitch, two goals with nets, two teams, a ball, a scoreboard and a clock — and a full-time whistle with a result screen.
- Passing, pressing, shooting and stamina that reward shaping a move rather than chasing the ball.
- Feel: a ball with a glowing trail and speed lines, kick sparks, a goal confetti burst, a jumping crowd and a screen shake on every goal.
- Synthesised sound (WebAudio, no audio files): kick thump, pass tick, referee whistle, crowd swell.
- Screenshots in `screenshots/` are real renders of this game's own code, staged with `?shot=kickoff|attack|goal|fulltime`.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `game/index.html` — the page; `game/src/` holds one job per file: `config.js` (numbers), `random.js` (seeded RNG), `world.js` (state, physics, AI, rules), `input.js` (keyboard and mouse), `audio.js` (synth effects), `render.js` (all canvas drawing), `shots.js` (staged screenshot scenes), `main.js` (boot and game loop).
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `serve.ts` — a small dev server for play-testing.

Made with the make.fun kit. Play with my referral link: https://make.fun/r/b7ptf3wv
