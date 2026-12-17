# Cabinet: how a page mounts it (as Mollama does)

A language model as a room of card-catalogue cabinets. Drawer = block (12 to a cabinet: 36 blocks make 3 cabinets, 64 make 6). Each drawer holds two folders: attention (thin) and feed-forward (thick), thickness the real share of the block's numbers (attention per block = 2·width² + 2·width·(width/heads·kv), feed-forward = 3·width·ffn). A folder holds its files (query, key, value, out | gate, up, down) sized by parameter count (area proportional). A model with `experts` has one slim folder per expert and the `used` ones are taller and bright. A card box on top of the first cabinet is the word table, an out-tray on the last is the next-word guess. On the shelf stands a blank drawer.

Gestures: click a cabinet (it eases forward, others dim), a drawer (slides out), a folder (lifts, its files fan), a file (grid shows). A click on empty space steps one level back, Esc too; double click on empty space returns the camera. Drag empty space (or anything but the blank drawer) to turn the room. Drag the blank drawer into a cabinet: neighbours slide apart and a new layer appears (a cabinet is added when one overflows).

Floors drawn exaggerated, written down: a folder is never thinner than 2.4 units (a model whose attention is under about 7% of a block, like gpt-oss, shows a thicker attention folder than the true share); experts are drawn slim, not to scale with each other beyond their count.

## Files to serve

Copy to the web app's public folder (the Training Lab already serves `/training/*.js` this way):

```
web/public/figures/solid.js      <- kit/solid.js
web/public/figures/mesh.js       <- kit/mesh.js          (only a page that draws a mesh needs it)
web/public/figures/cabinet.js    <- examples/cabinet/figure.js
```

The Hairline kernel is the one the Devices page already loads (`kitFile('kernel.js')`). Nothing else is needed: the kit injects its own style (`data-solid-style`), written only in the app's CSS variables.

## Mounting (the same way Pooling evaluates the kernel)

```jsx
const sources = new Map();
const source = (path) => {
    if (!sources.has(path)) sources.set(path, fetch(path).then((r) => r.text()));
    return sources.get(path);
};
let kit = null;
const loadKit = (HL) => (kit ||= source('/figures/solid.js').then((code) => new Function(`${code}\nreturn SolidKit;`)()(HL)));

const SolidFigure = ({ src, data, notes, onPick, onRead, onChange }) => {
    const host = useRef(null);
    const figure = useRef(null);
    useEffect(() => {
        let live = true;
        loadHairline().then((HL) => Promise.all([HL, loadKit(HL), source(src)])).then(([HL, S, code]) => {
            if (!live) return;
            const mount = new Function('HL', 'S', `${code}\nreturn mount;`)(HL, S);
            figure.current = mount({ HL, S, host: host.current, data: { ...data, notes }, on: { pick: onPick, read: onRead, change: onChange } });
        });
        return () => { live = false; figure.current?.destroy(); figure.current = null; };
    }, [src]);
    useEffect(() => { figure.current?.update({ ...data, notes }); }, [data, notes]);
    return <div ref={host} />;
};
```

`loadHairline` is the Devices page's. The host is a bare `div` of the width the page wants (the figure sizes its own height from an aspect ratio and re-frames itself below 520 px wide); give it a wrapper `Container` with `width="100%"` and put the read-out `Typography` and the card beside it, outside the figure.

## data

A model shape, as in `LAB_MODELS`:

```js
{ model, params, blocks, width, ffn, heads, kv, ctx, vocab?, experts?, used? }
```

`vocab` makes the word table say its size; without it the size is what is left of `params` after the blocks. `update(sameShape)` changes nothing; `update(newShape)` rebuilds the room; `update({ notes })` only clips or removes tags.

`notes: [{ block: 14, part: 'attention' | 'ffn' | 'all' }]` clips a small primary-colour tag on that drawer (visible at overview) and, when the drawer is open, on that folder (training adapters). The originals never move.

## on

```js
on.read(text)    // one line for the read-out: rest, hover and selection ("Block 14 of 36 · attention 41.9 M · feed-forward 151.0 M")
on.pick(payload) // null when nothing is chosen
on.change({ added, blocks })   // after a blank drawer was dropped in
```

`payload` is `{ kind, model, ... }`:

| kind | also holds |
| --- | --- |
| `cabinet` | `index`, `blocks: [first, last]` |
| `drawer` | `block`, `of`, `added`, `attention`, `feedForward`, `share`, `experts?`, `used?` |
| `folder` | `block`, `part: 'attention' \| 'ffn'`, `params`, `expert?`, `used?` |
| `file` | `block`, `part`, `name` (query, key, value, out, gate, up, down), `rows`, `cols`, `params`, `expert?` |
| `words` | `params`, `vocab?`, `width` |
| `guess` | |

The page can draw an example colour patch for a `file` from `rows` and `cols`; the figure draws a small grid on the picked file itself.

## Checking it

```
node ../../kit/check.mjs figure.js --data models.json#qwen3:8b --steps steps.json
node ... --data models.json#gpt-oss:20b --steps steps-moe.json     (experts: the folder to click is further back)
```

`models.json` holds qwen3:8b (36 blocks), qwen3.5:27b (64), gpt-oss:20b (experts) and llama3.2:3b (28). Pictures go to `D:\projects\model-trial\solidline-tests\shots\`.
