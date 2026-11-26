# Skyline Isles — Coral Run

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/chepster4/skyline-isles-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/chepster4/skyline-isles-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

A complete 3D flight game for the [Make the best flight game](https://make.fun/bounty/best-flight-game-20261126-0057) bounty on make.fun. It runs offline in a desktop browser from static files — no network request, no build step.

## The game

You fly the **Kestrel-9**, a little island-hopper, over the **Blue Coral Isles** (*Kepulauan Karang Biru*): three procedural islands in a lagoon, with beaches, palm groves, mountains, drifting clouds and a sea you can ditch in. The sortie is the **Coral Run**: thread all 5 glowing rings around the lagoon, then bring her home and land gently on **runway 09** at Karang Airfield before the fuel runs out.

- **Chase and cockpit cameras** (C toggles) — the cockpit hides the prop and puts you over the nose, with a lit instrument panel: attitude ball, airspeed and altitude dials, compass tape.
- **HUD**: altitude (ft), airspeed (kt), heading, vertical speed, throttle and fuel bars, mission, rings, time and score.
- **Flight model**: throttle and speed, pitch and bank, rudder, lift and stall — too slow and she sinks; too hard a landing and she breaks.
- **Fuel and damage**: fuel burns with throttle (empty means gliding home), hard touchdowns and terrain impacts end the run with a reason.
- **Missions with different goals**: rings in any order, then a scored landing (soft, slow and centred scores best).
- **Controls**: W/S throttle, arrow keys pitch and bank, A/D rudder, drag the mouse to look around, wheel to zoom, C camera, M sound, P pause, R restart.
- **Sound**: fully synthesised WebAudio — engine hum follows the throttle, wind follows the speed, chimes for rings, thuds for landings. No audio files.

## How to run

Serve `game/` with any static server and open it in desktop Chrome:

```sh
python3 -m http.server --directory game 8123
# open http://localhost:8123/
```

Or with Node (from the repository root):

```sh
node --run serve 2>/dev/null || npx --yes serve game
```

Screenshot poses (real gameplay states, autopilot holding the course) are
available as `?shot=chase`, `?shot=cockpit`, `?shot=rings` and `?shot=landing`.

## How to hand it in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to `/output` and writes `/output/dossier.json` with the vendored make.fun
library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` — page, HUD and overlays
- `game/src/main.js` — renderer, cameras, loop, state machine
- `game/src/world.js` — procedural islands, sea, sky, runway, clouds
- `game/src/aircraft.js` — the Kestrel-9 (built from primitives) and the flight model
- `game/src/missions.js` — the ring course, landing score
- `game/src/hud.js` — HUD readouts and the lit instrument panel
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesised WebAudio sounds
- `game/src/shots.js` — screenshot poses (real gameplay states)
- `game/vendor/three.min.js` — Three.js r186 (MIT, vendored)
- `screenshots/` — 4 real renders of the game (cover first)

## License

MIT — see [LICENSE](LICENSE).
