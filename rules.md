# The rules

Hairline's ten rules, carried into 3D, plus the craft rules of Anatomy that survive a line drawing, plus the motion and control rules of an interactive figure. A figure that breaks one is not finished.

## A. One object, one idea

1. **The object is the explanation.** A real, recognisable, well-made thing you could build (a card-catalogue cabinet, a test rig, a lock), whose working is the idea. Never boxes and arrows. If the idea needs a label to be understood, it is not a concept yet.
2. **Truth first.** Every size, count and proportion that can be a real number is one: thickness is a share, a count is a count. Where the drawing must exaggerate (a floor so a thin part stays visible), say so in the read-out or the README. The read-out and the geometry come from the same model.
3. **Parts list before geometry.** At least 40 purposeful parts for a figure you look into (a drawer, a mechanism), fewer where the scale is far. Every part sits on another part: flush, tangent or rim-on-surface, never sunk in, never floating. `sc.audit()` proves it; a part that is meant to float (lifted, fanned) says `free`.
4. **Levels of detail are the same drawing.** What you see far away is a strict subset of what you see near (marks in place of small solids). Never a second, different object.

## B. The drawing

5. **Solids, not wireframes.** Every part is a convex solid filled with the ground colour and painted in true depth order, so near hides far. No dashed hidden lines, no see-through. A non-convex thing is several parts.
6. **Colour only through stroke classes.** `sil` (outline), `nf lo` (crease), `mid`, and the part tones `hi`, `dim`, `pri`, `ok`, `warn`, `err`, all mapped to the app's CSS variables (`--text-color`, `--text-muted`, `--border-color`, `--border-light`, `--background-color`, `--primary-color`, `--success-color`, `--warning-color`, `--error-color`). A figure sets no colour, fill, gradient, shadow, opacity or stroke width of its own. Light and dark both work because only variables are used.
7. **Round every edge, then draw less.** A solid is its silhouette plus one dim crease where a top meets its bevel. Bright outside, dim inside. Vertical corners of rounded boxes are never drawn. A sharp box edge is drawn only where both faces face the viewer. A mark on a face (a card slot, a panel line) is something the object really has.
8. **Every line ends on something.** Creases end at the silhouette, marks are closed loops or end on a face edge. The check reports crease ends in the air; fix them, do not move them by eye.
9. **No words in the figure.** No text, digits, icons or arrows. Geometry carries identity (size, a tab position, a notch); names go to `on.read`. Numbers are counted in things.
10. **One bright thing.** At rest one mark (`hi`) says where to look. When the pointer chooses, the bright goes to what it chose and the rest mark gives it up. What is not the subject dims (`dim`), by stroke, never by opacity.
11. **A bevel never exceeds the thinnest side.** The kit clamps it; thin sheets (0.2) still get a hairline of bevel at most.

## C. Camera and 3D

12. **Orthographic orbit camera.** Default azimuth about 22 and elevation 28 degrees; elevation limited to 8-84. A figure that fills a page may limit the turn further (`limits`: azimuth inside the front quarter, elevation about 20-56): a drag past a limit stretches and springs back, never a hard stop and never round to the back. Drag empty space turns it, on a spring (rule 14). Camera centre and scale are re-fitted to the level of the interaction (`sc.fit`), never left where the last view was.
13. **Order is exact, not guessed.** Parts are ordered by a separating plane between their oriented boxes, then a topological sort. Parts must not interpenetrate: where something emerges from a body (a drawer from a cabinet), clip it at the body's face (`part.clip`), do not let it pass through. The audit reports overlaps and cycles; both are zero.
14. **Size for the budget.** About 70 solids move smoothly anywhere; 200 on a desktop. Culling skips what is off-screen, small things become marks at overview, details of a drawer are built when it opens and dropped when it closes. Check frame time while turning (`check.mjs` prints it).

## D. Motion

15. **Two clocks.** A discrete change (which cabinet, which drawer) is a tween on the lift curve (700-800 ms, `node.go`). A continuous input (where the pointer turns the room) is a spring. Never a linear move, never a tween following the pointer.
16. **One thing moves at a time, calmly.** The changing part is salient; the rest dims. Stagger by distance from what was touched (60 ms steps). Objects keep identity: a drawer that slides is the same drawer, a folder that lifts is the same folder. No loops, no ambient animation; the figure sleeps when nothing moves and when offscreen. Reduced motion lands everything at once.
17. **Hit areas do not move.** Pick against the target pose of a part (its node's `tgt`), never against what is drawn this frame. A part that hides another (a drawer front over its folders) is picked by the ray's nearest surface, so a click goes where the eye sees. A broad volume (a cabinet body, a drawer tray) is `low`: it answers only when nothing finer is under the pointer.

## E. The drawing is the control

18. **No bench.** No frame, play button, slider, border or caption inside the figure. The drawing itself is the control: hit areas on parts, click, drag, and callbacks (`on.pick(part|null)`, `on.read(text)`, `on.change(...)`) so the page can show a read-out line and a card. A click on empty space steps one level back; a double click on empty space returns the camera.
19. **Everything the page needs is a plain value.** `mount({ HL, S, host, data, on }) -> { update(data), destroy() }`. `update` never rebuilds what did not change. `destroy` leaves the host empty and nothing running.
20. **Phone width works.** At 390 px the figure still reads and every gesture works with a finger: vertical drag scrolls the page, horizontal drag turns the room, tap picks.

## Rejected when

- two parts overlap, a part floats without being `free`, or the audit prints a cycle;
- a crease or mark line ends in the air;
- the figure sets its own colour, width, opacity or fill;
- text, digits or icons are drawn;
- two places are bright at once, or the bright sits on decoration;
- picking reads the pose on screen, or a moving part flickers its own hover;
- a part is clipped by the frame in the overview, or unreadable (under 3 px and not a mark);
- the figure has timers, its own `requestAnimationFrame`, a CSS animation, or an auto-playing loop;
- it was not looked at: every state in light and dark, at 4x on the junctions, at 390 px wide.
