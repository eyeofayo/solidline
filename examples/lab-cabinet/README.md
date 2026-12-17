# Lab: how a page mounts it (as Mollama does)

The Training Lab as one room, read left to right like an Arena plan, in one 3D scene that is the whole page. The page's cards float over it; the scene is what the person works in.

| Station | What it is | What it stands for |
| --- | --- | --- |
| Book on a stand | an open book that can be lifted off its slanted rest | the book or notes the person gives |
| Helper cabinet | a smaller cabinet (3 rows x 2) with a page slot on top, a card ledge and a recipe card in a holder; its drawers are drawn only once `helper.model` is set | the helper model, any open model, drawn small and not to scale. The recipe card carries the mark of `data.exercise`; while `data.writing` a page of the book lies in the slot and a card on the ledge |
| Lesson tray | a tray with a stack of up to 12 cards (`data.marks`, one exercise index a card), each drawn with its exercise's mark | the lessons the helper wrote; when `data.lessons` grows, one card slides from the helper's ledge onto the stack |
| The model | card-catalogue cabinets, 12 drawers each. A drawer is one layer (a transformer block); its two folders are attention and feed-forward, thickness the real share of the block; the files are the weight matrices, sized by their real parameter counts and named as in the model file (`blk.N.attn_q.weight`); experts as slim folders. The index box on the first cabinet is `token_embd.weight`, the out-tray on the last the output head | the real shape of the model being trained. A cabinet is only a group of layers, and says so |
| Adapter sheets | plates clipped on every drawer front, and on the folders of an open drawer | `data.notes = { attention: share }`: where the training put its adapter (LoRA). The model's own numbers stay |
| Desk mat | a mat in front of the cabinets, 22 + 12 x log2(context / 8192) units deep | the context length, on a log scale |
| Exam desk | a slanted board of beads, a handle that flips before / after, a report stack at each end | `exam.tests`, before and after, in percent |
| Marks | ten plain glyphs (`GLYPHS`), one for each exercise in order | which exercise a recipe card or a lesson card belongs to. There is no bookcase: the page offers the exercises as a choice at the helper |
| Drawer shelf, blueprint | a blank drawer; a sheet and a roll on the floor | adding a layer, and a model from nothing: not possible yet, they only say so |

Simplifications, each said on the page: a cabinet groups layers; the helper cabinet is a fixed small size; a card in the tray stands for several lessons once there are more than twelve; the mat follows a log scale; a folder is never thinner than 2.4 units. Everything stands in one row, low things forward, so nothing is behind anything from the set views.

## What the person does

- **Carries things.** Pressing on a thing that may be carried (the scene asks `on.accepts(what)` for the places it may go; an empty list means it cannot be picked up) moves the thing, not the camera: the book onto the helper, the lesson cards onto the model, the model onto the exam desk. While it is carried the places it can go are drawn in the primary colour and the one under it in the success colour; `on.drag` tells the page, and `on.drop({ what, on })` where it was let go. The thing then settles back.
- **Clicks** a thing to select it: `on.pick(payload | null)`, and the page opens its panel beside it. Nothing dims and the camera stays. A layer also opens (its drawer slides out; a second click, Esc or empty space steps back), a folder fans its matrices out, and a matrix can be selected in turn. `select(kind)` lets the page select the thing a stage is about.
- **Points** at anything to be told what it is: `on.hover(payload | null)`. `anchors()` gives the screen box of what is pointed at (`hov`) and of what is selected (`sel`) beside the label points, so the page can put a panel next to either.
- **Drags the handle** on the exam desk: the beads slide between before and after. `on.change({ exam })`.
- **Turns, pans and zooms** with the kit's viewer controls, inside the limits below.

## The camera

It moves on its own only in two cases, each a slow glide: `stage(name)` (2.6 s) to the part of the room a stage is about (`room`, `materials`, `lessons`, `train`, `exam`, `result`), and onto a layer that is opened. `data.inset = { l, r, t, b }` is how many pixels of the stage the page keeps free for its panels; a stage is framed in what is left, and framed again when the inset changes. Limits the figure passes to the kit: azimuth -52 to 58 degrees (the sides of the cabinets, never the back), elevation 16 to 60, zoom 0.6 to 4.5, pan half the room's length. Each is come to softly. Set views it passes (`snap`, within 9 degrees): every one a three-quarter view and never a flat front or side: (30, 30), (45, 35.26, true isometric), (-30, 30), (-45, 35.26), and a higher look down (30, 48), which an opened layer glides to. Each stage glides to one of them. The stage has no background: the page's own pattern shows round the room's floor.

## Files to serve

```
web/public/figures/solid.js     <- kit/solid.js
web/public/training/lab.js      <- examples/lab/figure.js
```

The Hairline kernel is the one the Devices page already loads. The page that mounts it is `LabScene` in `mollama/web/src/pages/ModelsPage.jsx`: it loads the kernel with `loadHairline()`, builds the kit with `new Function(\`${code}\nreturn SolidKit;\`)()(HL)`, evaluates the scene with `new Function('HL', 'S', \`${code}\nreturn mount;\`)(HL, S)` and mounts it into a bare `div` inside a fixed box that fills the window. The scene reads the size of the host's PARENT, follows it with a `ResizeObserver`, and re-frames its stage.

## data

```js
{ model, params, blocks, width, ffn, heads, kv, ctx, vocab?, experts?, used?,   // the model's shape, read from its own file
  exercises: [{ id, name, teaches, needs?, soon? }],   // ten, in the order of the marks
  exercise, writing, book,                      // the exercise the helper follows, whether it is writing now, whether a book was given
  helper: { model }, marks, lessons,            // marks: the exercise index of each card in the tray (0 to 12); lessons written
  notes: { attention: share } | null,           // adapter sheets, once the model is trained
  exam: { tests: [{ name, before, after }] },   // up to 6 beads fit
  stage, inset: { l, r, t, b } }
```

`update(sameShape)` applies everything else in place; `update(newShape)` rebuilds the room.

## on

```js
on.read(text)                 // one line, for a screen reader
on.pick(payload | null)       // kind: book, helper, tray, cabinet, drawer (layer, of, files), folder (part, files), file (tensor, rows, cols), words, guess, desk, exam, bead, blank, scratch; each with a key
on.hover(payload | null)      // any kind, the same payload
on.accepts(what)              // -> ['helper' | 'model' | 'exam']; what: book, cards, model
on.drag(info | null)          // { what, targets, over }
on.drop({ what, on })
on.change({ exam })           // 'before' | 'after'
on.frame()                    // after every frame drawn: read anchors() again
```

`anchors()` gives `[{ id, x, y, on }]` in stage pixels for the page's own labels: `book`, `helper`, `tray`, `case`, `model`, `layer`, `words`, `guess`, `mat`, `exam`, `blank`, `scratch`, and inside an open layer `attention`, `ffn`, `notes`, `drawer`. There are no words in the drawing.

## Checking it

```
node ../../kit/check.mjs figure.js --data models.json#qwen3:8b --extra common.json --stage 1400x720 --steps steps.json
```

`mount()` also returns `stage(name, snap)`, `back()`, `select(kind)`, `targets()` (each with `drag`), `pieces()`, `state()` and `flip(side)` for the check and the export. `steps.json` and `steps-moe.json` beside this file play gestures the lab no longer has (the helper reading by itself, binders fed by a click); `lab-live.json` plays the present ones.

## Export

```
node ../../kit/export.mjs figure.js --data models.json#qwen3:8b --extra common.json --out exports/qwen3-8b
```
