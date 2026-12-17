# Lab: how a page mounts it (as Mollama does)

The Training Lab as islands in space, one station each, read left to right like an Arena plan, in one 3D scene that is the whole page. The page's Genies open beside the things; the scene is what the person works in.

| Island | What it is | What it stands for |
| --- | --- | --- |
| Book | an open book on a slanted stand | the book or notes the person gives |
| Helper | a small cabinet (3 rows x 2) with a page slot on top, a card ledge and a recipe card; its drawers are drawn once `helper.model` is set | the helper model, any open model, not to scale. The recipe card carries the mark of `data.exercise`; while `data.writing` a page lies in the slot and a card on the ledge |
| Tray | a tray with a stack of up to 12 cards (`data.marks`), each with its exercise's mark | the lessons; when `data.lessons` grows a card slides from the ledge onto the stack |
| The model | benches of tinted glass frames. A frame is one layer; its panes are the weight matrices at their real shape (`paneLayout`), named as in the model file (`blk.N.attn_q.weight`); each tile one number, tinted by sign (primary above zero, secondary below) and size. A lamp at the front is the token embedding table, a screen of words at the end the output head; mirrors carry the light from bench to bench | the real shape of the model being trained. Far fewer tiles than numbers, said on the page |
| Film | two thin strips on every pane the adapter reached (`notes.reached`), as thick as its rank, and a strip on each frame's top bar | the adapter (LoRA). With `notes.change` (measured from the adapter after the run, per kind and layer) each pane's strips are as wide as that layer's matrix really changed |
| Exam | a slanted board of beads, a handle that flips before / after, a report stack at each end | `exam.tests`, before and after, in percent |
| Spare frame | a blank frame on a stand | adding layers (`grow`) |

Every island drifts with the stage (`STAGE_AT`) and the person may drag any island, or anything on it, like a Flow node; where they put each one comes back as `on.change({ isles })` and is given again as `data.isles` (`{ name: [dx, dy] }`). `links()` gives the screen paths between islands, which the page draws as flow links (only the current and running steps move). `visit(name)` flies to an island, for the page's quick buttons.

## What the person does

- **Carries things.** Pressing on a thing that may be carried (`on.accepts(what)`; an empty list means it cannot be carried, and the press drags its island instead): the book onto the helper, the lesson cards onto the model, the model onto the exam. The places it can go are drawn in the primary colour; `on.drag` and `on.drop({ what, on })` tell the page.
- **Clicks** a thing to select it (`on.pick`); a frame also opens, a folder fans its panes out, a pane can be selected in turn. `select(kind)` selects the thing a stage is about.
- **Points** at anything (`on.hover`); `anchors()` gives the screen box of what is pointed at (`hov`) and selected (`sel`).
- **Drags the handle** on the exam: `on.change({ exam })`.
- **Turns, pans and zooms** with the kit's viewer controls.

The colours are the theme's only: the figure sets none. Parts not reached yet are muted (mixed into `--hairline-plate`), still told apart.

## data

```js
{ model, params, blocks, width, ffn, heads, kv, ctx, vocab?, experts?, used?,   // the model's shape, read from its own file
  exercises: [{ id, name, teaches, needs?, soon? }],   // ten, in the order of the marks
  exercise, writing, book,                      // the exercise the helper follows, whether it is writing now, whether a book was given
  helper: { model }, marks, lessons,            // marks: the exercise index of each card in the tray (0 to 12); lessons written
  notes: { attention, reached, rank, change? } | null, // the adapter, once trained; change: { query: { mean, layers: [...] }, ... }
  isles: { name: [dx, dy] },                    // where the person moved each island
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

`mount()` also returns `stage(name, snap)`, `back()`, `select(kind)`, `targets()` (each with `drag`), `pieces()`, `state()` and `flip(side)` for the check and the export. `steps.json` plays the glass Lab: the helper writing, the cards, a trained model with measured change, a frame, a folder and a pane opened, islands moved, the exam flipped, and a phone. Run it on all four shapes in `models.json`; it ends with 0 faults. `steps-moe.json` is from the cabinet version (`examples/lab-cabinet`).

## Export

```
node ../../kit/export.mjs figure.js --data models.json#qwen3:8b --extra common.json --out exports/qwen3-8b
```
