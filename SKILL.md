---
name: solidline
description: Make interactive 3D line figures for any web page that loads the Hairline kernel (bundled here), like the cabinet and lab examples. Use when the user asks for a figure, drawing or explainer of a system as a real physical object that the reader can turn, click and drag (a language model as filing cabinets, a rig, a mechanism), or wants a CadSmith mesh (OBJ/STL) shown as a line drawing. It combines Anatomy (research the real thing, many purposeful parts, audits), Hairline (rounded solids in one stroke, theme variables only, calm springs and tweens, no words in the figure) and CadSmith (real parametric solids, mesh import). Output is one plain JavaScript module, no build step: mount({ HL, S, host, data, on }) -> { update, destroy }.
---

# solidline

You make one figure: a real object in true 3D, drawn as Hairline line art, that the drawing itself controls (orbit, click, drag). It ships as a plain module the host page evaluates with the Hairline kernel it already loaded. No bench, no frame, no buttons: the drawing is the control, and the page draws the read-out and cards from `on.pick` / `on.read`.

Everything is in this folder (written `<skill>` below):
- `rules.md`: the merged rules. Read it before step 3 and again before step 7.
- `kit/solid.js`: the runtime (`SolidKit(HL)`): solids, scene, camera, exact depth order, picking, input, audit. The comment at its top is the API index; read that, not the code.
- `kit/mesh.js`: `MeshKit(HL, S)`: OBJ/STL to line drawing.
- `kit/hairline-kernel.js`: the Hairline kernel the kit draws with (MIT, Lucas Marques; `HAIRLINE-LICENSE` beside it).
- `kit/check.mjs`: builds a test page and plays your gestures in a real browser (pictures in light and dark, audit, line ends, frame time).
- `kit/export.mjs`: writes a figure, in any state the check's gestures can reach, as OBJ files (one per piece and one for the whole scene).
- `examples/cabinet/`: the bar. A language model as card-catalogue cabinets (`figure.js`, `README.md` for how the page mounts it, `models.json`, `steps.json`).
- `examples/lab/`: a model-training lab as islands in space (book, helper cabinet, lesson tray, the model as benches of tinted glass frames, exam), the cabinet version kept in `examples/lab-cabinet/`; that fills a page as a stage: narrow limits, stages the camera glides between, things the person carries to where they are used, anchors for the page's own labels (`figure.js`, `README.md`, `models.json`, `common.json`, `steps.json`).

The Hairline kernel is `kit/hairline-kernel.js`; a page that already loads its own Hairline kernel uses that one (pass `--kernel <file>` to the check). Do not edit the kernel or the kit; a new figure is a new file, and the person who owns the page integrates it.

## 0. Size it

Say the size before any work: **Figure** (one object, 40-80 parts, one level of looking in), **Hero** (a room or a mechanism with 3 levels, 100-200 parts; the cabinet is one), **Epic** (more than one object system): do not start an Epic, propose a Hero that keeps the idea. Budget: about 70 solids always smooth, 200 on a desktop with culling and small-part marks. Plan levels of detail now: what is far is marks, what you look into is built on demand.

## 1. Truth first

Collect the real numbers and the real behaviour of what is being explained: counts, sizes, shares, thresholds. Write the model as a few pure lines at the top of the figure (`shapeOf` in the cabinet) and drive geometry and read-out from it. An exaggeration (a floor on a share) is allowed only when a part would vanish, and it is written down.

## 2. The object and its gestures

Pick a real object whose working maps one-to-one on the idea (a catalogue of drawers for layers, folders for the two halves of a block, files for the weight matrices). Say in a sentence what each click does and what each drag does. Levels: a click goes one level in (room, cabinet, drawer, folder, file), a click on empty space steps one back, drag turns the room, one drag target at most (the blank drawer). The figure must be understandable at rest with no label: if it needs one, change the object.

## 3. Parts list

Before any geometry write the parts, grouped (body, structure, mechanism, hardware, subject), at least 40 for a looked-into object, each with the part it sits on. Hardware is what makes it real: feet, plinth, handles, label holders, runners, gaps, tabs. Mark which parts are `free` (lifted, fanned), which are built on demand, which become marks at overview. Read `rules.md`.

## 4. Build geometry with the kit

`const S = SolidKit(HL)`; `const sc = S.scene(host, { w, h, az, el })`; nodes for what moves together; `sc.add(node, S.box(...) | S.prism | S.cyl | S.lathe, { id })`; marks on faces with `S.mark`; place by the helpers (`S.top`, `S.hang`, `S.sit`) or by shared constants so one number moves everything. Parts are convex; split anything else. Never overlap: emerging parts are `clip`ped at the body face. A CadSmith mesh is `MeshKit.add(sc, node, MeshKit.parse(objText, { up: 'z', scale }))`; it hides its own lines and orders with the solids. Build the whole thing at rest first, look, then add motion.

## 5. Interactions and motion

**The controls are a 3D viewer's, and every figure has them.** `S.input(host, sc, { filter, hover, click, drag, key, home, focus, focused, glide, orbiting, orbited, wheel })` works like a modelling program's viewer (Blender turns on the wheel button, a map pans on the left):

| The person | The camera |
| --- | --- |
| drags with the left button on empty space, or two fingers | pans: the target moves, the room follows the hand |
| drags with the wheel button pressed, or the right button, or Shift and the left, or one finger | turns about its target point, following the hand |
| turns the wheel, or pinches | zooms toward the point under the pointer |
| lets go while turning | the turn eases out (inertia); pressing again stops it |
| double-clicks an item | the target glides onto it (`focus: false` leaves that to the figure; `glide` is the time in ms); on empty space `home` is called |
| presses arrows, + or - with the stage focused | turns, zooms |
| presses on a hit with `drag` | moves that item, not the camera (`drag.start / move / end`) |

With no limits the camera turns all the way round, tilts from 4 to 88 degrees (the scene is drawn from above), pans freely and zooms from 0.15 to 16. **Limits are an option a figure passes in**, never the kit's own: `S.scene(host, { w, h, az, el, limits: { az: [-32, 58], el: [16, 60], zoom: [0.6, 4.5], pan: 220 } })` (degrees, zoom factor, world units the target may leave the fitted centre by). A turn or a pan slows over the last stretch and comes to rest at a limit; nothing springs back. `wheel: 'focus'` is for a figure inside a page that scrolls: the plain wheel then zooms only while the host has focus (ctrl + wheel always does).

**Set viewpoints are an option too.** `S.scene(host, { snap: [{ az, el, zoom?, target? }, ...], snapWithin: 12 })` gives a figure a handful of views. Make every one a regular three-quarter view, such as azimuth 30 or 45 degrees to either side at about 30 degrees up (35.26 at 45 is true isometric), plus a higher one where the person looks down into something; never a dead-on front or side view (the lab: 30 and 45 to each side, and a look down into an open drawer). The person still turns freely; once a turn they let go of has run out, the camera glides softly onto the nearest view if it was left within `snapWithin` degrees of one, and stays exactly where it was left otherwise. `sc.view(view, now, { dur })` glides to a view on purpose (a stage, an opened part). It is always an ease, never a jump, and a figure that passes no `snap` has plain free orbit.

**The stage is transparent; the solids are not.** The host and its svg have no fill of their own, so whatever is behind the figure shows through (a page's background pattern behind a full-page stage). Every solid is filled with the page's background colour (`--hairline-plate`) and hides what is behind it. Do not give the stage a background; a floor is a solid like any other (`bg: true`).

**The camera never moves on its own.** It moves when the hand moves it, when a set view it was left beside draws it in, and when the figure asks for a glide: `sc.look({ az, el }, now, { dur })` for the angles (`true` jumps), `sc.fit(points, now, { dur, margin, max })` for centre and scale, `sc.focus(point, now, { dur })` (with `sc.hitPoint(hit)`) to put the target on something that was picked. Do not re-fit after a turn or a zoom: what the person set stays until they change it or the figure moves to its next stage. A glide starts from where the hand left the camera. Size a stage by the host's parent (a sized box) and give the scene that box in pixels: `w`, `h` are then real pixels and `sc.resize(w, h)` follows the box. `sc.orbit`, `sc.pan`, `sc.zoomAt`, `sc.fling` and `sc.hold` are what the input calls, for a figure that needs them.

`sc.hit(node, min, max, data)` for what can be picked (target pose, `data.low` for broad volumes, `data.at` for a point the check may aim at). `S.input(host, sc, { filter, hover, click, drag, key, home, orbited })`. State changes call `node.go(prop, to, now, { delay, dur })` (tweens, staggered by distance); dimming and the one bright mark are tones: `part.setTone('dim' | 'hi' | 'pri', on)`. An item the person carries shows where it can go with a tone on the target (the lab: `pri` where it may be dropped, `ok` while it is over it) and settles back with a `go` when it is let go. Callbacks go out through `on.pick(payload|null)`, `on.read(text)`, `on.change(...)`. Return `{ update, destroy, targets }` (`targets()` lists what a click can reach right now, for the check).

## 6. Check

1. Write `steps.json` (gestures, shots, `audit`, `lines`, `frame`) beside the figure, like `examples/cabinet/steps.json`.
2. `node <skill>/kit/check.mjs <figure.js> --data <file.json>#<name> [--steps steps.json] [--scale 2] [--zoom x0,y0,x1,y1] [--only a,b]`. It needs Chrome (or Chromium) and `playwright-core` in its own folder outside the skill, `%LOCALAPPDATA%/hairline-look` on Windows or `~/.cache/hairline-look` elsewhere (`HAIRLINE_LOOK_CACHE` names another); the check prints the one install line if it is missing. Never install into the skill.
3. Fix every `FAULT` it prints: overlaps (audit), crease ends in the air, console errors, targets it cannot find. `note` lines (floating, clipped by the frame in overview, small) are for judgement.
4. Read every picture yourself, light and dark: the rest pose, each level, orbited, with notes, at 390 px wide (`phone`). Zoom to 3-4x on junctions (`--scale 3 --zoom`). Look for: a part clipped by the frame, a crease that stops, two lines where one should be, an object that reads as boxes, text-like clutter, a dim state too faint to follow, parts under 3 px that are not marks.
5. Run every data shape you were given (the examples' `models.json`: 36, 64, 28 blocks and one with experts). For a stage, pass `--stage 1400x720` (and `--extra common.json` for data shared by every shape); `{wheel, at}`, `{report}`, `{hover}` and `{call}` steps test zoom, the camera angles, hover and a method the figure returns, and a turn step past a limit shows the camera coming to rest at it. `back` and `home` click where nothing is. Read the frame time it prints while turning (`perf`); under about 14 ms average at 200 solids is the aim.
6. For a mesh: `node kit/check.mjs --mesh part.obj`.

Do not say the look is done if you did not look.

## 7. Export the pieces as OBJ (when asked)

`node <skill>/kit/export.mjs <figure.js> --data <file.json>#<name> [--extra more.json] [--steps steps.json] --out <dir> [--unit-mm 6]` builds the figure in the same browser the check uses, plays the steps (the check's gestures: click, back, home, drag + release, wait, update, call) to reach a state, and writes `<piece>.obj` for every top-level piece, `scene.obj` for everything and `manifest.json`. A figure's `mount()` may return `pieces()` (`{ name: [part, ...] }`; the lab gives each part a `piece` in its meta); without it parts are grouped by their id before the first dot. Each part is an OBJ group named by its id, each piece an object in the scene file. Files are metres (`--unit-mm` says how many millimetres one unit is; 6 for the cabinet and the lab, a drawer being about 13 cm), Y up with the front on +Z, faces counter-clockwise from outside with one normal each, so three.js's OBJLoader and most 3D viewers read them as they are. Hidden parts are left out; a drawer cut at its cabinet's face is written cut; the lines drawn on faces (marks) are not geometry. Prove one loads: `new OBJLoader().parse(text)` in Node with `three` installed.

## 7b. Real objects to print and run (the Solidline engine)

`node <skill>/solid.mjs build object.json|object.js [--plan plan.json] [--out output]` is the Solidline engine (it also runs inside Mollama): a parts form or a `P.` script becomes watertight parts on manifold-3d, checked (touching, floating, the engineering plan, joints run through their motion for collisions), and written as STL, GLB, 3MF, a drawing sheet (SVG and PDF) and a standalone `object.html`. The comment at the top of `kit/model.js` lists the form's shapes, steps, joints and plan fields.

## 8. Hand over

Leave `figure.js`, a README for the page that mounts it (copy `examples/cabinet/README.md`: the files to put under `/figures/`, the evaluate-with-kernel code, the data shape, the callbacks), and the pictures' path. Say in a line each: the object and what each gesture does, the real numbers it draws, the rules it leans on, the frame times, and what you could not verify (not run inside the app, no touch device, headless frame times). Never integrate it into the app yourself.

## What goes wrong

| If you catch yourself | Do this instead |
| --- | --- |
| drawing boxes with a label | find the real object; geometry carries identity, names go to `on.read` |
| a part that passes through another | clip it at the body's face, or move it so it sits on it; the audit must be zero |
| picking against what is drawn now | pick against the target pose (`node.go` already keeps it); broad volumes are `low` |
| a click that goes to the part you cannot see | the nearest surface wins; give the visible part a hit that is not under a taller neighbour |
| a timer or `requestAnimationFrame` | `node.go`, springs, `sc.wake()`; the kit's loop sleeps |
| setting a colour, width or opacity | a tone class (`dim`, `hi`, `pri`) or nothing; colour is the app's variable |
| 400 solids at overview | marks for small hardware, details only for the level you are in, culling is on |
| a bevel or crease inside a thin sheet | the kit clamps it; give a sheet 0.15 or more of thickness |
| moving the camera for the person | glide only between stages or onto what was picked (`sc.fit`, `sc.look`, `sc.focus`); never after a turn, a pan or a zoom |
| a second idea | cut it: one figure, one idea |
