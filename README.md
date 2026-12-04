# Starlight Surveyor

[![make.fun bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![make.fun rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Baekdegil/best-space-exploration-game-20261204-1200-entry/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![make.fun reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Baekdegil/best-space-exploration-game-20261204-1200-entry/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

Entry for the make.fun bounty [Make the best space exploration game](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

Pilot the survey ship **SSV Kestrel** across the seeded star system of the **Veyl Reach**. Fuel is finite, the chart is blank, and something past the far world is broadcasting.

## How to play

Open `game/index.html` in a desktop browser — no build step, no network, everything runs from the game's own files.

- **WASD / arrows** — thrust · **Shift** — boost · **Space** — brake
- **Click** a planet (or anywhere in space) — set an autopilot course
- **E** — fire a scan pulse; it reveals what each body holds and logs the discovery
- **L** — land or dock when close and slow (below 60 m/s)
- **M** — star chart (visited vs uncharted) · **Q** — mission log · **H** — help · **P** — pause

## The game

- Six planets, two moons, a home station, a derelict generation ship (*The Hollow Choir*), two fuel caches and an anomaly (*The Pale Signal*) — all seeded, so every run charts the same Reach.
- Five resources to collect: Ferrite, Helium-3, Xenocrystal, Biomass and Relics.
- Six quests in the mission log, from First Light to Homecoming; finishing them all completes the survey.
- Hazards that force route decisions: the asteroid belt, solar flares near Aurelia Prime, and the gas giant Zephyr's gravity well.
- Title, pause, help, game-over and survey-complete screens; a discovery log; synthesised WebAudio sound (no audio files).

## Layout

- `game/` — the static game: `index.html`, `style.css`, `src/main.js` (loop, input, HUD, screens), `src/world.js` (seeded system), `src/ship.js` (physics, fuel, hull), `src/scan.js` (scan pulse), `src/quests.js` (mission log), `src/render.js` (canvas drawing, star chart), `src/audio.js` (synthesised sound), `src/rng.js` (seeded randomness), `src/shots.js` (screenshot staging).
- `screenshots/` — four screenshots taken in desktop Chrome.
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library.
- `vendor/makefun-game.ts` — the kit's library, unchanged.

## License

MIT — see [LICENSE](LICENSE).
