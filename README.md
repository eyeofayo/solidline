# Solidline

A Claude Code skill for interactive 3D line figures: a real object, built from solid parts in true 3D and drawn as clean line art, that the reader turns, clicks and drags. Use it to explain a system as a physical thing, such as a language model as a cabinet of drawers, a mechanism or a test rig.

A figure is one plain JavaScript module with no build step:

```js
mount({ HL, S, host, data, on }) -> { update, destroy }
```

It runs in any web page that loads the Hairline kernel, which is included here.

The folder also holds the Solidline engine (`solid.mjs`). It turns a parts list or a short script into watertight solids, checks how they fit and move, and writes STL, GLB, 3MF, a drawing sheet and a standalone page.

## Install

Copy or clone this folder into your Claude Code skills folder as `solidline`:

```sh
git clone https://github.com/eyeofayo/solidline ~/.claude/skills/solidline
```

Then ask Claude Code for a figure; it reads `SKILL.md` and follows it.

## Needs

- Node.js 22 or newer.
- For the check and the OBJ export: Chrome or Chromium, and `playwright-core` installed outside this folder. The check prints the exact install line the first time.

## What is in it

| Path | What it is |
| --- | --- |
| `SKILL.md` | The skill: how a figure is planned, built, checked and handed over |
| `rules.md` | The drawing rules |
| `reference/` | Joints, loads, motion and the parts catalogue for the engine |
| `kit/solid.js` | The runtime: solids, scene, camera, depth order, picking, input, audit |
| `kit/mesh.js` | OBJ and STL meshes drawn as line art |
| `kit/model.js` | The parts kit the engine builds solids with |
| `kit/check.mjs` | Builds a test page and plays gestures in a real browser |
| `kit/export.mjs` | Writes a figure's pieces as OBJ files |
| `kit/hairline-kernel.js` | The Hairline kernel the kit draws with |
| `solid.mjs` | The Solidline engine |
| `examples/` | Worked figures: a model as card-catalogue cabinets, and a model-training lab |

Try the check on an example:

```sh
cd examples/cabinet
node ../../kit/check.mjs figure.js --data models.json#qwen3:8b --steps steps.json
```

## Credits

- [Hairline](https://github.com/lucasmarkes/hairline) by Lucas Marques (MIT): the line-art kernel and its drawing style.
- [Anatomy](https://github.com/wheresryan22/anatomy) by Ryan (MIT): the method of building a figure from a real object's many purposeful parts, and auditing it.
- [CadSmith](https://github.com/JonFermin/cadsmith) by Jonathan Fermin (MIT): the idea of real parametric solids and mesh import.
- [Manifold](https://github.com/elalish/manifold) (Apache 2.0): the solid geometry the engine builds with.

Solidline is used in [Mollama](https://www.mollama.one).

## Licence

MIT. See `LICENSE`. The bundled Hairline kernel and Manifold keep their own licences, in `kit/HAIRLINE-LICENSE` and `kit/MANIFOLD-LICENSE`.
