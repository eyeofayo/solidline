#!/usr/bin/env node
/**
 * The check for a solidline figure: builds a standalone page (the library's Hairline kernel, solid.js, mesh.js and the figure,
 * evaluated the way the app evaluates them), plays a script of gestures in a real browser, and writes a picture after each one
 * in light and dark. It also reports, per picture: interpenetrating and floating parts (the audit), crease lines that end in
 * the air, parts clipped by the frame, parts too small to read, and the frame time while turning.
 *
 *   node check.mjs <figure.js> --data <file.json>#<name> [--extra more.json] [--steps steps.json] [--out dir] [--only a,b] [--scale 2] [--zoom x0,y0,x1,y1 as fractions] [--kernel kernel.js] [--stage 1400x760]
 *   --stage WxH puts the figure in a sized box (a full-page stage; the figure reads the size of its parent); --extra is merged into the data
 *   node check.mjs --mesh part.obj [--out dir]          a mesh alone, turned through a few angles
 *
 * steps.json is a list of: {shot:"name", audit:true, lines:true} {click:{kind,index}} {back:true} {orbit:[dx,dy]} {look:{az,el}}
 * {drag:{from:{kind},to:{kind,index}}, pause} then {release:true} {update:{...}} {key:"Escape"} {home:true} {targets:true} {destroy:true} {wait:ms} {phone:true} {perf:true}
 * {wheel:-400, at:[fx,fy]} (zoom about a point of the stage, fractions) {report:true} (camera angles, zoom) {hover:{kind,index}} {call:"name"} (a method the figure's mount() returned) {eval:"js"} (prints what the expression gives in the page; window.__fig is the figure).
 * A figure's mount() may return targets(): [{kind,index,x,y}] in viewBox units for what answers a click right now.
 * Exit code 1 when a hard fault is found (audit overlaps, console errors, line ends), else 0.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const here = dirname(fileURLToPath(import.meta.url));
const { values: opt, positionals } = parseArgs({ allowPositionals: true, options: { data: { type: 'string' }, steps: { type: 'string' }, out: { type: 'string' }, only: { type: 'string' }, kernel: { type: 'string' }, mesh: { type: 'string' }, scale: { type: 'string' }, zoom: { type: 'string' }, stage: { type: 'string' }, extra: { type: 'string' } } });
const KERNEL = opt.kernel || join(here, 'hairline-kernel.js');
const CACHE = process.env.HAIRLINE_LOOK_CACHE || join(process.env.LOCALAPPDATA || join(process.env.HOME || '.', '.cache'), 'hairline-look');

const THEMES = `
:root{--background-color:#ffffff;--text-color:#1c1c21;--text-muted:#8a8a96;--border-color:#c8c8d0;--border-light:#e3e3e8;--primary-color:#4f46e5;--primary-accent-color:#8b85f0;--success-color:#1f9d55;--warning-color:#c27803;--error-color:#d33a3a;--font-family:system-ui,sans-serif}
:root[data-theme=dark]{--background-color:#0d0e10;--text-color:#e6e8ee;--text-muted:#6e717b;--border-color:#3a3b42;--border-light:#25262b;--primary-color:#8c86ff;--primary-accent-color:#5b55c9;--success-color:#4cc38a;--warning-color:#e0a63a;--error-color:#f0605d}
html{color-scheme:light}html[data-theme=dark]{color-scheme:dark}
body{margin:0;background:var(--background-color);color:var(--text-color);font:12px system-ui,sans-serif}
#wrap{max-width:860px;margin:0 auto;padding:12px 16px}#read{color:var(--text-muted);min-height:18px;padding:4px 0}
#wrap.stage{max-width:none}#stagebox{position:relative}
`;

const pageFor = (mode, source, data, stage) => {
  const K = readFileSync(KERNEL, 'utf8'), SO = readFileSync(join(here, 'solid.js'), 'utf8'), ME = readFileSync(join(here, 'mesh.js'), 'utf8');
  const script = mode === 'mesh'
    ? `const S=SolidKit(HL),M=MeshKit(HL,S);const sc=S.scene(h,{w:640,h:400,scale:3,az:30,el:30});const n=sc.node(null);const mesh=M.parse(${JSON.stringify(source)},{});M.add(sc,n,mesh,{id:'mesh'});sc.fit([[mesh.min[0],mesh.min[1],0],[mesh.max[0],mesh.max[1],mesh.max[2]]],performance.now(),{margin:.7,dur:1});S.input(h,sc,{});window.__fig={scene:()=>sc,targets:()=>[]};`
    : `const S=SolidKit(HL);const mount=new Function('HL','S',${JSON.stringify(source)}+'\\nreturn mount;')(HL,S);window.__picks=[];window.__fig=mount({HL,S,host:h,data:${JSON.stringify(data)},on:{read:t=>{document.getElementById('read').textContent=t},pick:p=>window.__picks.push(p),change:c=>{window.__change=c}}});`;
  return `<!doctype html><html data-theme="light"><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><style>${THEMES}</style><div id=wrap${stage ? ' class=stage' : ''}><div id=read></div>${stage ? `<div id=stagebox style="width:${stage[0]}px;height:${stage[1]}px"><div id=h></div></div>` : '<div id=h></div>'}</div><script>${K}\n${SO}\n${ME}\nconst h=document.getElementById('h');${script}</script>`;
};

const PROBES = `
window.__box = () => { const r = document.getElementById('h').getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height, vw: window.__fig.scene().w, vh: window.__fig.scene().h }; };
window.__empty = (right) => { const b = window.__box(), sc = window.__fig.scene(); for (let k = 0; k < 40; k++) for (const y of [14, sc.h - 14]) { const sx = right ? sc.w - 14 - k * 20 : 14 + k * 20; if (!sc.pick(sx, y)) return { x: b.l + sx / sc.w * b.w, y: b.t + y / sc.h * b.h }; } return { x: b.l + 10, y: b.t + 10 }; };
window.__where = (m) => { const b = window.__box(); const t = window.__fig.targets().find((x) => Object.keys(m).every((k) => x[k] === m[k])); return t ? { x: b.l + t.x / b.vw * b.w, y: b.t + t.y / b.vh * b.h, n: window.__fig.targets().length } : null; };
window.__lines = () => {
  const out = [];
  for (const g of document.querySelectorAll('#h svg g[data-part]')) {
    if (g.getAttribute('display') === 'none') continue;
    const sil = g.querySelector('path.sil, path.fo'), cr = g.querySelector('path.nf.lo');
    if (!sil || !cr) continue;
    const pts = (d) => (d.match(/M[^M]*/g) || []).map((s) => s.slice(1).split(/L/).map((p) => p.trim().split(/\\s+/).map(Number)));
    const poly = pts(sil.getAttribute('d') || '').flat();
    const near = (p) => { let best = 1e9; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy || 1; const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)); best = Math.min(best, Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)); } return best; };
    const runs = pts(cr.getAttribute('d') || '');
    const sc = window.__fig.scene().camNow().S;
    for (const run of runs) { if (run.length < 2) continue; for (const p of [run[0], run[run.length - 1]]) { const dist = near(p); if (dist > 1.4 + 0.5 * sc) out.push([g.getAttribute('data-part'), +dist.toFixed(1)]); } }
  }
  return out;
};
window.__clipped = () => {
  const sc = window.__fig.scene(), out = [];
  for (const g of document.querySelectorAll('#h svg g[data-part]')) {
    if (g.getAttribute('display') === 'none' || /floor/.test(g.getAttribute('data-part'))) continue;
    const b = g.getBBox();
    if (b.width * 1 === 0) continue;
    const part = sc.parts.find((p) => p.g === g);
    if (part && part.bg) continue;
    if (b.x < -0.5 || b.y < -0.5 || b.x + b.width > sc.w + 0.5 || b.y + b.height > sc.h + 0.5) out.push(g.getAttribute('data-part'));
  }
  return out;
};
window.__small = () => {
  const sc = window.__fig.scene(), b = window.__box(), k = b.w / sc.w;
  let n = 0, total = 0;
  for (const p of sc.parts) { if (!p.vis || !p.box || p.bg) continue; total++; if (Math.max(p.box[2] - p.box[0], p.box[3] - p.box[1]) * k < 3) n++; }
  return { small: n, total };
};
window.__raf = (ms) => new Promise((res) => { const d = []; let last = performance.now(), end = last + ms; const sc = window.__fig.scene(); sc.frames = 0; sc.msSum = 0; sc.msMax = 0; sc.prof = null; const f = (t) => { d.push(t - last); last = t; if (t < end) requestAnimationFrame(f); else { d.shift(); d.sort((a, b) => a - b); res({ frames: d.length, avg: d.reduce((a, b) => a + b, 0) / d.length, p95: d[Math.floor(d.length * 0.95)], max: d[d.length - 1], renderAvg: sc.msSum / Math.max(1, sc.frames), renderMax: sc.msMax, prof: sc.prof && { draw: sc.prof.draw / sc.prof.n, sort: sc.prof.sort / sc.prof.n, dom: sc.prof.dom / sc.prof.n } }); } }; requestAnimationFrame(f); });
`;

async function main() {
  const req = createRequire(join(CACHE, 'x.cjs'));
  let chromium;
  try { chromium = req('playwright-core').chromium; } catch { console.error(`check: playwright-core not found in ${CACHE}; run: npm install playwright-core --prefix "${CACHE}"`); process.exit(2); }
  const meshMode = !!opt.mesh;
  const figPath = positionals[0] && resolve(positionals[0]);
  if (!meshMode && !figPath) { console.error('usage: node check.mjs <figure.js> --data file.json#name [--steps steps.json]'); process.exit(2); }
  let data = null, source;
  if (meshMode) source = readFileSync(resolve(opt.mesh), 'utf8');
  else {
    source = readFileSync(figPath, 'utf8');
    if (opt.data) { const [f, name] = opt.data.split('#'); const j = JSON.parse(readFileSync(resolve(f), 'utf8')); data = name ? j[name] : j; }
    if (opt.extra) data = { ...data, ...JSON.parse(readFileSync(resolve(opt.extra), 'utf8')) };
  }
  const stepsFile = opt.steps ? resolve(opt.steps) : figPath && join(dirname(figPath), 'steps.json');
  let steps = meshMode ? [{ shot: 'rest' }, { orbit: [-120, 30] }, { wait: 900 }, { shot: 'turned' }, { orbit: [200, -40] }, { wait: 900 }, { shot: 'turned-2' }, { perf: true }] : JSON.parse(readFileSync(stepsFile, 'utf8'));
  const only = opt.only ? new Set(opt.only.split(',')) : null;
  const tag = meshMode ? basename(opt.mesh).replace(/\W+/g, '-') : `${basename(dirname(figPath))}-${(data?.model || 'figure').replace(/\W+/g, '-')}`;
  const out = resolve(opt.out || join('D:/projects/model-trial/solidline-tests/shots', tag));
  mkdirSync(out, { recursive: true });
  const html = join(out, 'page.html');
  const stage = opt.stage ? opt.stage.split('x').map(Number) : null;
  writeFileSync(html, pageFor(meshMode ? 'mesh' : 'figure', source, data, stage));

  const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
  const page = await browser.newPage({ viewport: stage ? { width: stage[0] + 40, height: stage[1] + 80 } : { width: 900, height: 700 }, deviceScaleFactor: Number(opt.scale || 1) });
  const faults = [], notes = [];
  let cur = 'load';
  const fault = (text) => { const f = faults.find((x) => x.text === text && x.at === cur); if (f) f.n++; else faults.push({ text, at: cur, n: 1 }); };
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) { fault(`console ${m.type()}: ${m.text()}`); } });
  page.on('pageerror', (e) => fault(`page error: ${e.message}`));
  await page.goto('file:///' + html.replace(/\\/g, '/'));
  await page.addScriptTag({ content: PROBES });
  await page.waitForTimeout(1200);

  const shotBoth = async (name) => {
    if (only && !only.has(name)) return;
    const el = await page.$('#wrap');
    await el.screenshot({ path: join(out, `${name}.light.png`) });
    if (opt.zoom) { const z = opt.zoom.split(',').map(Number), bb = await el.boundingBox(); await page.screenshot({ path: join(out, `${name}.zoom.png`), clip: { x: bb.x + bb.width * z[0], y: bb.y + bb.height * z[1], width: bb.width * (z[2] - z[0]), height: bb.height * (z[3] - z[1]) } }); }
    await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
    await page.waitForTimeout(380);
    await el.screenshot({ path: join(out, `${name}.dark.png`) });
    await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
    await page.waitForTimeout(380);
  };
  const empty = async (right) => page.evaluate((r) => window.__empty(r), !!right);
  const settle = async () => { await page.waitForTimeout(250); };
  let mouse = null;

  for (const s of steps) {
    cur = JSON.stringify(s).slice(0, 90);
    if (s.wait) await page.waitForTimeout(s.wait);
    if (s.click) {
      const w = await page.evaluate((m) => window.__where(m), s.click);
      if (!w) { fault(`click target not found: ${JSON.stringify(s.click)}`); continue; }
      await page.mouse.move(w.x, w.y); await page.waitForTimeout(80); await page.mouse.down(); await page.mouse.up(); await page.waitForTimeout(100);
    }
    if (s.targets) console.log('targets', JSON.stringify((await page.evaluate(() => window.__fig.targets())).map((t) => `${t.kind}${t.index}@${Math.round(t.x)},${Math.round(t.y)}`)));
    if (s.key) await page.keyboard.press(s.key);
    if (s.home) { const e = await empty(); await page.mouse.dblclick(e.x, e.y); }
    if (s.back) { const e = await empty(); await page.mouse.move(e.x, e.y); await page.mouse.down(); await page.mouse.up(); await page.waitForTimeout(120); }
    if (s.orbit) {
      const e = await empty(s.orbit[0] < 0);
      await page.mouse.move(e.x, e.y); await page.mouse.down();
      for (let i = 1; i <= 24; i++) await page.mouse.move(e.x + s.orbit[0] * i / 24, e.y + s.orbit[1] * i / 24);
      if (s.hold) await page.waitForTimeout(s.hold);
      await page.mouse.up();
    }
    if (s.look) await page.evaluate((l) => window.__fig.scene().look(l, performance.now()), s.look);
    if (s.update) await page.evaluate((u) => window.__fig.update(u), s.update);
    if (s.destroy) { const left = await page.evaluate(() => { window.__fig.destroy(); const h = document.getElementById('h'); return { children: h.children.length, attrs: h.getAttributeNames().join() }; }); console.log('after destroy: host children', left.children, '· attrs', left.attrs); if (left.children) faults.push('destroy left children in the host'); }
    if (s.drag) {
      const a = await page.evaluate((m) => window.__where(m), s.drag.from), z = await page.evaluate((m) => window.__where(m), s.drag.to);
      if (!a || !z) { fault(`drag target not found: ${JSON.stringify(s.drag)}`); continue; }
      await page.mouse.move(a.x, a.y); await page.mouse.down();
      for (let i = 1; i <= 20; i++) await page.mouse.move(a.x + (z.x - a.x) * i / 20, a.y + (z.y - a.y) * i / 20);
      mouse = z;
      await page.waitForTimeout(s.pause || 400);
    }
    if (s.release) { await page.mouse.up(); mouse = null; }
    if (s.phone) { await page.setViewportSize({ width: 390, height: 900 }); if (stage) await page.evaluate(() => { const b = document.getElementById('stagebox'); b.style.width = '100%'; b.style.height = '560px'; }); await page.waitForTimeout(900); }
    if (s.wheel) { const b = await page.evaluate(() => window.__box()), at = s.at || [0.5, 0.5]; await page.mouse.move(b.l + b.w * at[0], b.t + b.h * at[1]); await page.evaluate(() => document.getElementById('h').focus()); await page.mouse.wheel(0, s.wheel); await page.waitForTimeout(600); }
    if (s.hover) { const w = await page.evaluate((m) => window.__where(m), s.hover); if (w) await page.mouse.move(w.x, w.y); else fault(`hover target not found: ${JSON.stringify(s.hover)}`); await page.waitForTimeout(150); }
    if (s.eval) console.log('eval', JSON.stringify(await page.evaluate((code) => (0, eval)(code), s.eval)));
    if (s.call) await page.evaluate((n) => window.__fig[n] && window.__fig[n](), s.call);
    if (s.report) { const r = await page.evaluate(() => { const c = window.__fig.scene().cam; return { az: +(c.az.x * 180 / Math.PI).toFixed(1), el: +(c.el.x * 180 / Math.PI).toFixed(1), zoom: +c.zoom.x.toFixed(2) }; }); console.log('camera', JSON.stringify(r), s.report === true ? '' : s.report); }
    if (s.perf) {
      const e = await empty(); const b = await page.evaluate(() => window.__box());
      await page.mouse.move(e.x, e.y); await page.mouse.down();
      const run = page.evaluate(() => window.__raf(2500));
      for (let i = 0; i < 90; i++) { await page.mouse.move(e.x + Math.sin(i / 9) * 150 + 150, e.y + 30 + Math.cos(i / 9) * 20); await page.waitForTimeout(18); }
      const r = await run; await page.mouse.up();
      console.log(`perf while turning: ${r.frames} frames, avg ${r.avg.toFixed(1)} ms, p95 ${r.p95.toFixed(1)} ms, max ${r.max.toFixed(1)} ms; scene render avg ${r.renderAvg.toFixed(2)} ms, max ${r.renderMax.toFixed(1)} ms` + (r.prof ? ` (draw ${r.prof.draw.toFixed(1)}, order ${r.prof.sort.toFixed(1)}, dom ${r.prof.dom.toFixed(1)})` : ''));
    }
    if (s.shot) {
      await settle();
      await shotBoth(s.shot);
      const info = [];
      const st = await page.evaluate(() => { const sc = window.__fig.scene(); return { parts: sc.parts.filter((p) => p.vis).length, paths: document.querySelectorAll('#h svg path').length, cycles: sc.cycles || 0 }; });
      info.push(`${st.parts} solids, ${st.paths} paths`);
      if (s.audit) {
        const a = await page.evaluate(() => window.__fig.scene().audit());
        info.push(`audit: ${a.overlaps.length} overlaps, ${a.floating.length} floating`);
        if (a.overlaps.length) { fault(`${s.shot}: overlaps ${JSON.stringify(a.overlaps.slice(0, 8))}`); }
        if (a.floating.length) notes.push(`${s.shot}: floating ${JSON.stringify(a.floating.slice(0, 8))}`);
      }
      if (s.lines) {
        const l = await page.evaluate(() => window.__lines());
        info.push(`line ends: ${l.length}`);
        if (l.length) fault(`${s.shot}: line ends in the air ${JSON.stringify(l.slice(0, 8))}`);
      }
      const c = s.frame ? await page.evaluate(() => window.__clipped()) : [];
      if (c.length) notes.push(`${s.shot}: clipped by the frame ${JSON.stringify(c.slice(0, 6))}`);
      const sm = await page.evaluate(() => window.__small());
      info.push(`${sm.small}/${sm.total} parts under 3 px`);
      console.log(`${s.shot}: ${info.join(' · ')}`);
    }
  }
  await browser.close();
  for (const n of notes) console.log('note:', n);
  for (const f of faults) console.log('FAULT:', typeof f === 'string' ? f : `${f.text}${f.n > 1 ? ` (x${f.n})` : ''} · during ${f.at}`);
  console.log(`pictures in ${out}`);
  process.exit(faults.length ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(2); });
