# CINDERMAZE — the Ember Gate

A first-person 3D maze that fights back. Archers hold the long halls, fire grates breathe
in the floor, blades swing across the narrow ways, and a spike bed pumps beside the last
turning. Reach the lit arch.

Controls: **WASD** move · **mouse drag** look · **ESC** pause.

Every run is generated from a seed: the maze is a recursive-backtracker grid with a braid
pass so there are loops, and the hazards, torches and the gate are placed on that grid.
No external art is used — figures, stone, flames and the gate are built from geometry and
canvas textures at load time.

## Layout

- `game/index.html`, `game/style.css` — shell, HUD and overlay
- `game/src/maze.js` — grid, perfect-maze carving, braid pass, cell queries
- `game/src/world.js` — floor, walls, torches, the Ember Gate
- `game/src/hazards.js` — floor spikes, fire grates, swinging blades
- `game/src/archer.js` — robed archer that draws before it looses
- `game/src/player.js` — the runner, walk cycle and hurt flash
- `game/src/figure.js` — the lathed humanoid rig used for the player and the archers
- `game/src/hud.js` — the wall map that fills in as you walk
- `game/src/main.js` — one scene, one loop, `?shot=<name>` for screenshots
- `main.ts` — builds `dossier.json` and copies `screenshots/`

## Run it

```sh
npm install          # three
node serve.ts        # http://127.0.0.1:8080
```

Screenshots are taken from real moments of a real run, not mocked:
`index.html?shot=title|map|archer|fire|win&seed=7`.

License: MIT (see `LICENSE`).
