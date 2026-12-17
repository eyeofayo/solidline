#!/usr/bin/env node
/**
 * Writes a solidline figure, in a chosen state, as OBJ files: one file per top-level piece (each cabinet, the book and its
 * stand, a binder ...) and one file with the whole scene. Every part is an OBJ group named by its id, so a viewer can pick
 * parts apart; every piece is an object of its own in the scene file.
 *
 *   node export.mjs <figure.js> --data <file.json>#<name> [--extra more.json] [--steps steps.json] [--out dir]
 *                   [--unit-mm 6] [--stage 1400x720] [--only a,b] [--kernel kernel.js]
 *
 * The figure is built in a real browser, exactly as check.mjs builds it (the kit's own solids, no re-drawing), then put
 * into a state with the same gesture steps check.mjs plays (click, back, home, key, update, drag + release, wait, call).
 * Parts that are hidden in that state are left out; a part cut by another (a drawer at its cabinet's face) is written as
 * cut. Only solids are written: the lines a figure draws on a face (marks) are not geometry.
 *
 * Which parts form a piece: the figure's mount() may return pieces(): { name: [part, ...] }. Without it, parts are grouped
 * by the text of their id before the first dot.
 *
 * Units and axes: the world of the kit is x right, y toward the viewer, z up, in the figure's own units (--unit-mm says how
 * many millimetres one unit is: 6 for the cabinet and the lab, where a drawer is 22 units, about 13 cm). Files are in
 * metres and Y-up (x, z, y), the way three.js, glTF and most viewers read them, with the front of the scene on +Z. Faces are
 * convex polygons wound counter-clockwise seen from outside, with one normal per face (flat shading), so OBJLoader reads
 * them as they are. manifest.json lists every file, its parts, counts and size.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const here = dirname(fileURLToPath(import.meta.url));
const { values: opt, positionals } = parseArgs({ allowPositionals: true, options: { data: { type: 'string' }, extra: { type: 'string' }, steps: { type: 'string' }, out: { type: 'string' }, only: { type: 'string' }, kernel: { type: 'string' }, stage: { type: 'string' }, 'unit-mm': { type: 'string' } } });
const KERNEL = opt.kernel || join(here, 'hairline-kernel.js');
const CACHE = process.env.HAIRLINE_LOOK_CACHE || join(process.env.LOCALAPPDATA || join(process.env.HOME || '.', '.cache'), 'hairline-look');
const UNIT = Number(opt['unit-mm'] || 6) / 1000;

const pageFor = (source, data, stage) => {
  const K = readFileSync(KERNEL, 'utf8'), SO = readFileSync(join(here, 'solid.js'), 'utf8'), ME = readFileSync(join(here, 'mesh.js'), 'utf8');
  const script = `const S=SolidKit(HL);const mount=new Function('HL','S',${JSON.stringify(source)}+'\\nreturn mount;')(HL,S);window.__fig=mount({HL,S,host:h,data:${JSON.stringify(data)},on:{read:()=>{},pick:()=>{},change:()=>{}}});`;
  return `<!doctype html><html data-theme="light"><meta charset=utf-8><style>:root{--background-color:#fff;--text-color:#111;--text-muted:#888;--border-color:#ccc;--border-light:#eee;--primary-color:#44f;--success-color:#2a5;--warning-color:#c70;--error-color:#d33}body{margin:0}</style><div id=stagebox style="width:${stage[0]}px;height:${stage[1]}px"><div id=h></div></div><script>${K}\n${SO}\n${ME}\nconst h=document.getElementById('h');${script}</script>`;
};

const PROBES = `
window.__box = () => { const r = document.getElementById('h').getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height, vw: window.__fig.scene().w, vh: window.__fig.scene().h }; };
window.__empty = () => { const b = window.__box(), sc = window.__fig.scene(); for (let k = 0; k < 40; k++) for (const y of [14, sc.h - 14]) { const sx = 14 + k * 20; if (!sc.pick(sx, y)) return { x: b.l + sx / sc.w * b.w, y: b.t + y / sc.h * b.h }; } return { x: b.l + 10, y: b.t + 10 }; };
window.__where = (m) => { const b = window.__box(); const t = window.__fig.targets().find((x) => Object.keys(m).every((k) => x[k] === m[k])); return t ? { x: b.l + t.x / b.vw * b.w, y: b.t + t.y / b.vh * b.h } : null; };
window.__extract = () => {
  const fig = window.__fig, sc = fig.scene();
  const mul = (a, b) => { const o = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return o; };
  const app = (R, p) => [R[0] * p[0] + R[1] * p[1] + R[2] * p[2], R[3] * p[0] + R[4] * p[1] + R[5] * p[2], R[6] * p[0] + R[7] * p[1] + R[8] * p[2]];
  sc.cull = false; sc.render(performance.now());
  const grouped = fig.pieces ? fig.pieces() : null, owner = new Map();
  if (grouped) for (const name in grouped) for (const p of grouped[name]) owner.set(p, name);
  const pieces = {}, skipped = [];
  for (const p of sc.parts) {
    if (p.kind !== 'solid' || !p.show || !p.vis) continue;
    let hidden = false;
    for (let q = p.node; q; q = q.parent) if (q.hid) hidden = true;
    if (hidden) continue;
    const g = p.cur || p.geom;
    if (!g || !g.faces.length) { skipped.push(p.id); continue; }
    const M = p.node.mat(), R = mul(M.R, p.R), t0 = app(M.R, p.pos), t = [t0[0] + M.t[0], t0[1] + M.t[1], t0[2] + M.t[2]];
    const v = [];
    for (let i = 0; i < g.n; i++) { const w = app(R, [g.v[i * 3], g.v[i * 3 + 1], g.v[i * 3 + 2]]); v.push(w[0] + t[0], w[1] + t[1], w[2] + t[2]); }
    const nrm = [];
    for (let i = 0; i < g.faces.length; i++) nrm.push(app(R, [g.fn[i * 3], g.fn[i * 3 + 1], g.fn[i * 3 + 2]]));
    const name = owner.get(p) || (String(p.id || 'part').split('.')[0] || 'part');
    (pieces[name] = pieces[name] || []).push({ id: p.id || 'part', v, faces: g.faces.map((f) => Array.from(f)), nrm });
  }
  sc.cull = true; sc.render(performance.now());
  return { pieces, skipped };
};
`;

// ---- OBJ writing: world (x, y toward the viewer, z up) -> file (x, z, -?): x, z, y in metres, Y-up
const clean = (s) => String(s).replace(/[^\w.-]+/g, '_');
const f6 = (n) => (Math.abs(n) < 5e-7 ? 0 : +n.toFixed(6));
function partFaces(part) {
  const V = [];
  for (let i = 0; i < part.v.length; i += 3) V.push([part.v[i] * UNIT, part.v[i + 2] * UNIT, part.v[i + 1] * UNIT]);
  const cen = V.reduce((a, p) => [a[0] + p[0] / V.length, a[1] + p[1] / V.length, a[2] + p[2] / V.length], [0, 0, 0]);
  const used = new Map(), vs = [], faces = [];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  part.faces.forEach((f, fi) => {
    if (f.length < 3) return;
    const pts = f.map((i) => V[i]);
    let c = [0, 0, 0];
    for (const p of pts) c = [c[0] + p[0] / pts.length, c[1] + p[1] / pts.length, c[2] + p[2] / pts.length];
    // the outward normal: the kit's own (turned into file axes), else from the centre of the part
    let n = [part.nrm[fi][0], part.nrm[fi][2], part.nrm[fi][1]];
    if (Math.hypot(...n) < 1e-9) { n = sub(c, cen); }
    const len = Math.hypot(...n);
    if (len < 1e-12) return;
    n = [n[0] / len, n[1] / len, n[2] / len];
    // order the corners around the face's middle, counter-clockwise seen from outside
    const ref = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let u = cross(ref, n); const ul = Math.hypot(...u); u = [u[0] / ul, u[1] / ul, u[2] / ul];
    const w = cross(n, u);
    const order = f.map((idx, k) => { const d = sub(pts[k], c); return { idx, a: Math.atan2(dot(d, w), dot(d, u)) }; }).sort((p, q) => p.a - q.a);
    // drop repeated corners
    const ring = order.filter((p, k) => k === 0 || p.idx !== order[k - 1].idx);
    if (ring.length < 3) return;
    let area = 0;
    for (let k = 1; k + 1 < ring.length; k++) { const a = sub(V[ring[k].idx], V[ring[0].idx]), b = sub(V[ring[k + 1].idx], V[ring[0].idx]); area += Math.hypot(...cross(a, b)) / 2; }
    if (area < 1e-12) return;
    for (const p of ring) if (!used.has(p.idx)) { used.set(p.idx, vs.length); vs.push(V[p.idx]); }
    faces.push({ ring: ring.map((p) => used.get(p.idx)), n });
  });
  return { vs, faces };
}
function writeObj(file, label, groups, note) {
  const lines = [`# solidline export · ${label}`, `# units: metres (1 unit = ${UNIT * 1000} mm) · axes: Y up, front of the scene on +Z`, `# ${note}`];
  let vOff = 0, nOff = 0, nv = 0, nf = 0;
  const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9], names = [];
  for (const grp of groups) {
    if (grp.object) lines.push(`o ${clean(grp.object)}`);
    for (const part of grp.parts) {
      const { vs, faces } = partFaces(part);
      if (!faces.length) continue;
      lines.push(`g ${clean(part.id)}`);
      for (const p of vs) { lines.push(`v ${f6(p[0])} ${f6(p[1])} ${f6(p[2])}`); for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]); } }
      const ns = new Map(), nl = [];
      for (const f of faces) { const key = f.n.map((x) => f6(x)).join(' '); if (!ns.has(key)) { ns.set(key, nl.length); nl.push(key); } f.ni = ns.get(key); }
      for (const key of nl) lines.push(`vn ${key}`);
      for (const f of faces) {
        for (let k = 1; k + 1 < f.ring.length; k++) lines.push(`f ${[0, k, k + 1].map((q) => `${vOff + f.ring[q] + 1}//${nOff + f.ni + 1}`).join(' ')}`);
        nf += f.ring.length - 2;
      }
      vOff += vs.length; nOff += nl.length; nv += vs.length; names.push(part.id);
    }
  }
  writeFileSync(file, lines.join('\n') + '\n');
  return { file: basename(file), parts: names, vertices: nv, triangles: nf, size_m: nv ? max.map((m, k) => +(m - min[k]).toFixed(3)) : [0, 0, 0], min_m: min.map((x) => +x.toFixed(3)), max_m: max.map((x) => +x.toFixed(3)) };
}

async function main() {
  const req = createRequire(join(CACHE, 'x.cjs'));
  let chromium;
  try { chromium = req('playwright-core').chromium; } catch { console.error(`export: playwright-core not found in ${CACHE}; run: npm install playwright-core --prefix "${CACHE}"`); process.exit(2); }
  const figPath = positionals[0] && resolve(positionals[0]);
  if (!figPath) { console.error('usage: node export.mjs <figure.js> --data file.json#name [--steps steps.json] [--out dir]'); process.exit(2); }
  let data = null;
  if (opt.data) { const [f, name] = opt.data.split('#'); const j = JSON.parse(readFileSync(resolve(f), 'utf8')); data = name ? j[name] : j; }
  if (opt.extra) data = { ...data, ...JSON.parse(readFileSync(resolve(opt.extra), 'utf8')) };
  const steps = opt.steps ? JSON.parse(readFileSync(resolve(opt.steps), 'utf8')) : [];
  const stage = (opt.stage || '1400x720').split('x').map(Number);
  const out = resolve(opt.out || join(dirname(figPath), 'export'));
  mkdirSync(out, { recursive: true });
  const html = join(out, '_page.html');
  writeFileSync(html, pageFor(readFileSync(figPath, 'utf8'), data, stage));

  const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
  const page = await browser.newPage({ viewport: { width: stage[0] + 40, height: stage[1] + 80 } });
  const faults = [];
  page.on('pageerror', (e) => faults.push(`page error: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') faults.push(`console: ${m.text()}`); });
  await page.goto('file:///' + html.replace(/\\/g, '/'));
  await page.addScriptTag({ content: PROBES });
  await page.waitForTimeout(1200);
  let mouse = null;
  for (const s of steps) {
    if (s.wait) await page.waitForTimeout(s.wait);
    if (s.click) { const w = await page.evaluate((m) => window.__where(m), s.click); if (!w) { faults.push(`click target not found: ${JSON.stringify(s.click)}`); continue; } await page.mouse.move(w.x, w.y); await page.waitForTimeout(80); await page.mouse.down(); await page.mouse.up(); await page.waitForTimeout(100); }
    if (s.key) await page.keyboard.press(s.key);
    if (s.home || s.back) { const e = await page.evaluate(() => window.__empty()); await page.mouse.move(e.x, e.y); if (s.home) await page.mouse.dblclick(e.x, e.y); else { await page.mouse.down(); await page.mouse.up(); } await page.waitForTimeout(120); }
    if (s.update) await page.evaluate((u) => window.__fig.update(u), s.update);
    if (s.call) await page.evaluate((n) => window.__fig[n] && window.__fig[n](), s.call);
    if (s.drag) {
      const a = await page.evaluate((m) => window.__where(m), s.drag.from), z = await page.evaluate((m) => window.__where(m), s.drag.to);
      if (!a || !z) { faults.push(`drag target not found: ${JSON.stringify(s.drag)}`); continue; }
      await page.mouse.move(a.x, a.y); await page.mouse.down();
      for (let i = 1; i <= 20; i++) await page.mouse.move(a.x + (z.x - a.x) * i / 20, a.y + (z.y - a.y) * i / 20);
      mouse = z; await page.waitForTimeout(s.pause || 400);
    }
    if (s.release) { await page.mouse.up(); mouse = null; }
  }
  await page.waitForTimeout(400);
  const got = await page.evaluate(() => window.__extract());
  await browser.close();

  const only = opt.only ? new Set(opt.only.split(',')) : null;
  const names = Object.keys(got.pieces).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).filter((n) => !only || only.has(n));
  const manifest = { source: basename(figPath), data: data && data.model, unit_mm: UNIT * 1000, axes: 'Y up, front of the scene on +Z, metres', pieces: {}, scene: null };
  for (const name of names) manifest.pieces[name] = writeObj(join(out, `${clean(name)}.obj`), name, [{ object: name, parts: got.pieces[name] }], `piece ${name}`);
  manifest.scene = writeObj(join(out, 'scene.obj'), 'whole scene', names.map((name) => ({ object: name, parts: got.pieces[name] })), 'all pieces, one object each');
  writeFileSync(join(out, 'manifest.json'), JSON.stringify(manifest, null, 2));
  console.log(`${names.length} pieces, ${manifest.scene.parts.length} parts, ${manifest.scene.triangles} triangles · scene ${manifest.scene.size_m.join(' x ')} m`);
  for (const n of names) console.log(`  ${n}: ${manifest.pieces[n].parts.length} parts, ${manifest.pieces[n].triangles} triangles`);
  for (const f of faults) console.log('FAULT:', f);
  console.log(`files in ${out}`);
  process.exit(faults.length ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(2); });
