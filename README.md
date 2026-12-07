# Texas Belles Home Run Derby

A 3D home run derby for the Texas Belles. Pick a hitter, step up to the plate, and see how many you can
put over the fence before 10 outs, pitch to your teammates, or take on the bosses. Runs in any modern browser on a phone, tablet, laptop or TV.
Plain static site: no build step, no server code, no tracking.

## Play

- **Locally:** open `index.html` in a browser, or serve the folder with `python3 -m http.server 8000`.
- **Hosted:** deploy the repo root to any static host (Netlify: no build command, publish directory `.`).

## Game modes

- **Home Run Derby:** 10 outs. Anything that is not a home run is an out. Taking a ball outside the zone is free.
- **Head to Head:** 2 to 4 players pass the phone. Everyone gets 3 outs and the same pitch sequence.
- **Pitch Mode:** be one of the four pitchers. Pick a pitch, tap a spot in the zone box, then tap again as the
  ring closes for a clean release. Mixing speeds and hitting the edges gets strikeouts. 9 outs.
- **Boss Battle:** homers knock down Coach Josh (fast heater, sky-high rainbow curve), then Teagan Kavan
  (80 mph with flames). 10 outs per boss.
- **Locker Room:** hairstyles and glasses per player, unlocked by career homers, perfect hits and beating bosses.

## Hitting

- **Timing:** tap/click/press when the mint ring closes on the ball. Early pulls the ball, late pushes it.
- **Aim (All-Star and Legend):** move the white circle onto the ball. Slightly under it lifts the ball.
- **Fire:** 3 homers in a row doubles points, 6 in a row triples them.
- **Power-ups:** every 3rd homer hands you one (Mega Bat, Magnet, Rocket Ball, Beach Ball). Tap the button, press E, or use the d-pad.
- **Signature moves:** every player has one; it is shown on her card.
- Best scores, career totals and locker choices are saved in that browser only.

| | Swing / throw | Aim | Pause |
|---|---|---|---|
| Touch | tap (tap where the ball is) | tap position | pause button |
| Mouse | click | move the mouse | Esc or P |
| Keyboard | Space or Enter | arrow keys / WASD | Esc or P |
| Controller | any face button | left stick | Start |

In Pitch Mode, keys 1-3 (or bumpers/triggers on a controller) change the pitch.
M toggles sound. The PA announcer uses the browser's built-in speech, so the voice varies by device.

## Editing the roster

Everything about the players lives in [`js/data.js`](js/data.js): names, numbers, positions, batting side,
hair, skin tone, uniform, bat colour, signature move, pitches. Bosses and the locker catalogue (with unlock
requirements) are in the same file. The jersey back shows `last` when it is a full name, otherwise `first`.

## Derby extras

- **Targets:** a homer that hits something out there scores a bonus (times the difficulty multiplier): bullseyes in the bleachers 500, upper-deck bullseyes 1,000, the scoreboard 750, either centre-field flag 2,500.
- **Heat (homers in one round):** 10 = music starts. 20 = mint fire in the sky, lightning, bigger music. 25 = "thunder bat": every hit cracks louder with an echo. 40 = the outfield burns, the ball is a fireball, wildest music.
- **Power-ups** (one every 3 homers, each lasts 3 pitches): Mega Bat, Magnet, Rocket Ball (25% farther, 75% farther on a perfect swing) and Beach Ball (a huge ball with a very forgiving timing window).

## Leaderboard

- **What it is:** a shared top-scores list for Derby (one per difficulty), Boss Battle and Pitch Mode. Open it from PICK A GAME, or see it after every game.
- **Names:** players post under 2 or 3 initials (saved on the device), shown next to the character they played. No real names, and rude combinations are refused.
- **Where scores live:** the site's own Netlify storage (Blobs), through the function at `/api/scores`. There is nothing to set up and no extra account.
- **Offline or opened from a file:** the game falls back to the best scores saved on that device.
- **Honesty note:** scores are sent by the browser, so a determined cheater can fake one. To be able to remove an entry, add an environment variable `BOARD_ADMIN_KEY` in Netlify (Site configuration, Environment variables), redeploy, then run:

```bash
curl -X POST https://YOUR-SITE.netlify.app/api/scores -H "content-type: application/json" -d '{"admin":"YOUR-KEY","remove":{"board":"rookie","tag":"ABC"}}'
```

Boards are `rookie`, `allstar`, `legend`, `boss` and `pitch`. Add `"player":"harper"` inside `remove` to take down only that character's entry.

## Graphics

- **Picture quality** has three levels, switched from the pause menu (GRAPHICS): BEST (real shadows, glow, soft background blur), GOOD (shadows and glow) and FAST (plain). A slow phone steps down by itself; picking a level by hand pins it.
- **Body style**: players use athletic proportions and detailed faces. To go back to the original big-head look, change `BD.STYLE` from `'real'` to `'toy'` near the top of `js/data.js`. Add `?toy` to the address to compare without changing anything.

## Code map

| File | Role |
|---|---|
| `js/data.js` | Roster, difficulty settings, saved records |
| `js/avatar.js` | 3D player builder and animation (batting swing, windmill pitch, menu pose) |
| `js/fx.js` | Picture pass: glow, background blur, vignette, and the quality levels |
| `js/board.js` | Online leaderboard client (initials, fetching and posting scores) |
| `netlify/` | The leaderboard function (`functions/scores.mjs`) and its rules (`lib/board.mjs`) |
| `js/stadium.js` | Field, fence, crowd, scoreboard, lights, flags, sky, particles |
| `js/game.js` | Pitching, swing timing and aim, ball flight, scoring, cameras |
| `js/ui.js`, `js/main.js` | Menus and HUD; boot, input and main loop |
| `js/audio.js` | Synthesised sound effects and PA voice |
| `js/logos.js` | Team logos embedded as data URLs (generated from `assets/`) |

three.js (MIT) is vendored in `vendor/`.
