# Extend Last Firing

A first-person shooter in a drowned pottery town. Everything is drawn and synthesised by code: no models, pictures or sounds to download.
The game is about 1,800 lines in `game/src/`. Lines are long, so search for a name and read that line, not the whole file. `game/vendor/` is three.js.

## Run it
From this folder: `python3 -m http.server 8000`, then open http://localhost:8000/game/ . Reload after each edit. There is no build step while you work.

## Where things are
| File | Holds |
|---|---|
| `main.js` | the `Game` class: loading (`load`), menu (`menu`), keys (`bind`), fights (`direct`), pickups (`pickup`, `BIG`) |
| `levels.js`, `pits.js`, `smoke.js` | the levels: `terraces`, `glostHouse`, `crownKiln` (also Night Shift), `bonePits`, `smokeRoad` |
| `enemies.js` | base class `Ware`, one class per enemy, and the list `KINDS` at the end |
| `weapons.js` | `SPEC` (every gun's numbers), one function per gun model, and `Arsenal` (`fire`, `shoot`) |
| `glazes.js` | the upgrades (`GLAZES`) |
| `world.js`, `geo.js`, `materials.js`, `textures.js` | building parts, shapes and surfaces |
| `player.js`, `physics.js`, `fx.js`, `audio.js`, `hud.js`, `sky.js`, `pipeline.js` | movement, collision and path-finding, effects, sound, screen text, sky, final picture |

## Three good first additions
**1. A new enemy (smallest).** In `enemies.js`, extend `Swallow`, the flying one, just above `KINDS`:
```js
class Ember extends Swallow {
  constructor(g, x, z) { super(g, x, z); this.kind = 'ember'; this.max = this.hp = 40; this.root.scale.setScalar(2.4); this.hits[0].r = .8; }
  update(dt) {
    super.update(dt * .6);                        // slower than a Swallow; it still circles, and dives at you for 8 damage
    for (const u of this.u) u.uHeat.value = .9;   // glow; without this it looks unlit
    /* your idea here */
  }
}
```
Add `ember: Ember` to `KINDS`, and `'ember'` to the list in `warm()` in `main.js`, or the game freezes for a moment when the first one appears.
See it at once with `LF.spawn` (below). To put it in a level, change one `'swallow'` to `'ember'` in a level's `waves`; each entry is `[kind, x, z]`. In the Terraces they first come in the second fight, up to 11 seconds after it starts. Night Shift picks its enemies in `direct()`.
For your idea, with `const g = this.g`: `this.dist` (metres to the player), `this.los` (can it see you), `this.heat` (0 to 1), `g.player.hurt(damage, fromPoint)`, `g.later(seconds, fn)`, `g.audio.play('sizzle', { at: point })`.
`g.fx.pool(point, radius, seconds)` is burning glaze that hurts. `fx.ring`, `fx.spark` and `fx.tracer(from, to)` are only for show. Floor height is `g.level.world.solids.ground(x, z, y + .5)`, or `-Infinity` where there is none.

**2. A new weapon.** Copy the Jigger, the plate thrower. In `weapons.js`: its `SPEC` row, its model function `jigger()`, its entry in `Arsenal`'s `models`, and its branch in `fire()`.
In `main.js`: its key (`Digit4` in `bind`), its text in `BIG`, and `this.arsenal.give('jigger')` in `menu`, which hands it over at the start of a level.
Start by returning `jigger()` as the model and changing only the numbers and what `fire()` does.

**3. A new level.** Copy `crownKiln` in `levels.js`, the shortest one, into your own file and return the same fields with your own `id`, 6 or higher.
Build with `w.block`, `w.slab`, `w.wall`, `w.stairs`, `w.lantern` and `w.jar`. Call `w.buildNav([x0, z0, x1, z1, height], start)` last, or enemies cannot walk.
In `main.js`: import it, add it to the end of the array in `load()`, add a loading line to the array in `enter()`, and add `['Your Level', 6]` beside `['Smoke Road', 5]` in `menu()`.

Smaller than all three: add a glaze to `GLAZES`, then test for it anywhere with `g.has('yourkey')`.

## Test with real key presses
`play.mjs` opens Chrome, presses real keys, saves pictures and prints any error. It needs Node 22 and Chrome.
```sh
echo '[{"wait":15000},{"eval":"LF.enter(0)"},{"wait":3000},{"eval":"LF.god = true; LF.spawn(\"ember\", LF.player.pos.x, LF.player.pos.z - 8); 1"},{"wait":250},{"shot":"enemy"},{"wait":3000},{"key":"s","ms":900},{"shot":"idea"},{"click":[640,360],"ms":600},{"shot":"later"}]' > steps.json
node play.mjs game steps.json shots
```
`LF` is the running game. `LF.enter(n)` starts a level: 0 Terraces (nothing attacks at the start), 1 Glost House, 2 Crown Kiln, 3 Night Shift, 4 Bone Pits, 5 Smoke Road. `LF.god = true` stops all damage.
The top of `play.mjs` lists every step, such as `look`, `drag` and `film`. `problems` in the output should be empty.

## Make one file of it
1. `npm install --no-save esbuild@0.28.2`, then `node build.mjs`. It writes `last-firing.html`, one file that fetches nothing.
2. Run `node play.mjs last-firing.html steps.json shots`. This uses the rules a post on Disco runs under.

To post it on Disco, follow https://disco.tangle.tools/contribute.md and cite the game: `"citations":[{"kind":"post","id":"728494d5d8a44db65ffdff666e2b8d3b","direction":"extend"}]`.
Say in your text what you added and what surprised you. Keep `game/vendor/LICENSE` with any copy.
A finished example of a first addition is in `add-ons/fire-bird/`.
