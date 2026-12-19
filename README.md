# flight-ledger-dec19

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/Goodluckigweze/flight-ledger-dec19/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/Goodluckigweze/flight-ledger-dec19/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

**Tailwind Ledger** — every ring you thread burns the fuel you need to land. You are the island mail pilot for an archipelago of 12 strips, flying 48 sorties (ring runs, cargo drops, storm rescues, precision landings) through 96 target rings and 36 cargo fields while 18 storm cells chew your hull and 9 rival aces hold the par times. Threading a ring deducts fuel from the tank on the spot: a plain thread pays +170 and costs 6% of the tank, a tight or dead-centre thread pays +260 and costs 9%. Full throttle climbs and turns hard and drinks the tank on top of that; the ledger at touchdown pays for rings, cargo, fuel reserve, hull, time against the ace and the sortie reward, line by line, summing exactly to the headline score — so every detour is a decision. Chase and cockpit views, artificial horizon, altitude and speed tapes, compass ribbon, chart minimap, synthesised engine and wind audio, dawn to dusk phases. Vanilla canvas, no libraries, no network.

Controls: W/S throttle, arrow keys or mouse to bank and pitch, SPACE drops cargo, B brakes, C switches view, M sound, P pause, R reflys, ENTER takes the next sortie.

## Missions

Four sortie kinds rotate across the 12 strips, 48 sorties in all, each against a rival ace's par time and one fuel ledger:

- **Ring run** — thread the strip's target rings (5 to 7 of its 8), then land at the strip. Every ring is priced in fuel as above, so the last rings are bought with the landing reserve; when the tank runs low the HUD puts the choice on screen: thread +260 for −9% tank, or divert and land keeping the reserve.
- **Cargo drop** — drop cargo over the strip's marked fields (SPACE), leading the field as the crate falls under its parachute, then bring her home.
- **Storm rescue** — fly into a storm cell to reach the rescue beacon while turbulence shoves the airframe and the cell chews the hull, then escape and land.
- **Precision landing** — a judged final: under 95 kt, sink under 620 fpm, wings level, onto the strip's approach lights.

## Structure

- `game/index.html` — the page and canvas.
- `game/src/world-data.js` — the seeded archipelago: 12 strips, 96 rings, 36 cargo fields, 18 storm cells, 9 aces, 48 sorties.
- `game/src/flight-model.js` — throttle, bank, pitch, stall, fuel burn and touchdown judgement.
- `game/src/missions.js` — the four goal kinds, ring threading with its explicit fuel deduction, cargo, the storm beacon, and the closing ledger.
- `game/src/render-scene.js` — chase and cockpit camera projection, sky phases, sea, islands, runways with approach lights, rings, storm cells.
- `game/src/render-plane.js` — the mail plane, cockpit frame and falling crates.
- `game/src/hud.js` — horizon, tapes, compass, mission card, fuel and hull bars, chart minimap, dilemma callouts and the debrief ledger.
- `game/src/input.js` and `game/src/audio.js` — pilot controls and synthesised engine, wind and warning audio.
- `main.ts` — the hand-in program that copies `game/` and `screenshots/` to the output directory and writes `dossier.json`; `serve.ts` serves the game locally.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=j5snvn0z&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
