# Texas Belles Home Run Derby

A 3D home run derby for the Texas Belles. Pick a hitter, step up to the plate, and see how many you can
put over the fence before 10 outs. Runs in any modern browser on a phone, tablet, laptop or TV.
Plain static site: no build step, no server code, no tracking.

## Play

- **Locally:** open `index.html` in a browser, or serve the folder with `python3 -m http.server 8000`.
- **Hosted:** deploy the repo root to any static host (Netlify: no build command, publish directory `.`).

## How it works

- **10 outs per round.** Anything that is not a home run is an out. Taking a ball outside the zone is free.
- **Timing:** tap/click/press when the mint ring closes on the ball. Early pulls the ball, late pushes it.
- **Aim (All-Star and Legend):** move the white circle onto the ball. Slightly under it lifts the ball.
- **Fire:** 3 homers in a row doubles points, 6 in a row triples them.
- **Ring the bell:** hit the big bell over the scoreboard for a bonus.
- Best scores are saved per hitter and difficulty in that browser only.

| | Swing | Aim | Pause |
|---|---|---|---|
| Touch | tap (tap where the ball is) | tap position | pause button |
| Mouse | click | move the mouse | Esc or P |
| Keyboard | Space or Enter | arrow keys / WASD | Esc or P |
| Controller | any face button, bumper or trigger | left stick | Start |

M toggles sound. The PA announcer uses the browser's built-in speech, so the voice varies by device.

## Editing the roster

Everything about the players lives in [`js/data.js`](js/data.js): names, numbers, positions, batting side,
hair, skin tone, uniform, bat colour. The jersey back shows `last` when it is a full name, otherwise `first`.

## Code map

| File | Role |
|---|---|
| `js/data.js` | Roster, difficulty settings, saved records |
| `js/avatar.js` | 3D player builder and animation (batting swing, windmill pitch, menu pose) |
| `js/stadium.js` | Field, fence, crowd, scoreboard and bell, lights, sky, particles |
| `js/game.js` | Pitching, swing timing and aim, ball flight, scoring, cameras |
| `js/ui.js`, `js/main.js` | Menus and HUD; boot, input and main loop |
| `js/audio.js` | Synthesised sound effects and PA voice |
| `js/logos.js` | Team logos embedded as data URLs (generated from `assets/`) |

three.js (MIT) is vendored in `vendor/`.
