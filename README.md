# Dawn Patrol — Ring Runner

An original browser flight game built for the make.fun "Make the best flight
game" free bounty. Thread ten sky-rings over Aurora Island at sunrise, then
land back on the runway. Fully offline: no network requests, all assets are
procedural code or vendored locally.

## Run

Serve the `game/` folder with any static server and open `index.html`
(ES modules require http(s), not file://):

```
python3 -m http.server 8931 --directory game
# open http://localhost:8931/
```

- `?demo=1` — autopilot attract mode (also used for screenshots)
- `?shot=1..4` — staged screenshot scenes (runway departure, lighthouse coast,
  high ridge, final approach)

## Controls

| Input | Action |
|---|---|
| W / S | throttle up / down |
| ↑ / ↓ | pitch (stick) |
| ← / → or A / D | roll |
| Q / E | rudder |
| Mouse move | gentle steering |
| Drag / wheel | orbit camera / zoom |
| G | landing gear |
| F | flaps (up → half → full) |
| B | wheel brakes |
| C | camera: chase / cockpit / wing |
| P | pause |
| R | restart |

## Gameplay systems

- Energy-based flight model: thrust, drag (gear/flaps), gravity component,
  stall with nose-drop and warning beep, banked turns, ground steering.
- Fuel burn, hull damage from hard/off-field landings, crash and ditching.
- Ten-ring course with centre-accuracy bonus, then a graded runway landing
  (greased / firm / hard) plus hull and fuel bonuses.
- HUD: airspeed, altitude, vertical speed, compass tape, artificial horizon,
  throttle/fuel/hull bars, target arrow, stall/pull-up/low-fuel warnings.
- Procedural island: heightfield terrain with vertex colours, sea, runway
  with markings and edge lights, hangars, tower, village, lighthouse, forest,
  dawn sky shader, drifting clouds.
- Synthesised WebAudio engine/wind/event sounds; wingtip vapour trails,
  ring bursts, fireball and sea-spray particles.

## Layout

```
game/index.html        entry + HUD markup
game/css/style.css
game/js/main.js        boot, input, cameras, loop, autopilot
game/js/world.js       terrain, sea, runway, buildings, sky
game/js/plane.js       the "Kestrel" aircraft model
game/js/flight.js      flight model and ground handling
game/js/mission.js     ring course and scoring
game/js/hud.js         instruments and banners
game/js/effects.js     particles
game/js/audio.js       synthesised sound
game/vendor/           three.js 0.187 (MIT, vendored for offline use)
screenshots/           rendered captures for the bounty dossier
```

## Verification done

- All JS modules pass `node --check`.
- Headless Node simulation of the real flight/mission code: takeoff roll and
  rotation, autopilot clears all 10 rings in ~81 s with fuel to spare, and a
  stabilised approach touches down "firm" on the runway.
- Screenshots: staged scenes are ready via `?shot=1..4`; capture pending a
  headless browser (see task report).

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/yuanb0821-cmyk/dawn-patrol-ring-runner/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/yuanb0821-cmyk/dawn-patrol-ring-runner/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

Entry for the make.fun bounty: https://make.fun/bounty/best-flight-game-20261219-1200
