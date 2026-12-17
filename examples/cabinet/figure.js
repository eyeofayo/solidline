/**
 * Cabinet: a language model as a room of card-catalogue cabinets. One drawer per block (12 to a cabinet), two folders in each:
 * attention (thin) and feed-forward (thick), their thickness the real share of the block's numbers; their files (query, key,
 * value, out | gate, up, down) sized by real parameter counts. Experts are slim folders, the ones used lit. A card box on top
 * of the first cabinet is the word table, an out-tray on the last is the next-word guess.
 *
 * Gestures: click a cabinet, a drawer, a folder, a file (each click goes one level in; empty space steps back); drag empty
 * space to turn the room; drag the blank drawer from its shelf into a cabinet to add a layer.
 * mount({ HL, S, host, data, on }) -> { update(data), destroy() }; data is a model shape, plus optional notes.
 */
function mount({ HL, S, host, data, on = {} }) {
  const bag = HL.disposer();
  const emit = (name, ...a) => on[name] && on[name](...a);
  const clock = () => performance.now();
  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };

  // ---- the model, in real numbers
  const fmt = (n) => (n >= 1e9 ? (n / 1e9).toFixed(1) + ' B' : n >= 1e6 ? (n / 1e6).toFixed(1) + ' M' : n >= 1e3 ? (n / 1e3).toFixed(0) + ' K' : String(Math.round(n)));
  const shapeOf = (D) => {
    const w = D.width, hd = w / D.heads, kvd = hd * D.kv, E = D.experts || 0;
    const attn = [['query', w, w], ['key', kvd, w], ['value', kvd, w], ['out', w, w]].map(([name, rows, cols]) => ({ name, rows, cols, params: rows * cols }));
    const ffn = [['gate', D.ffn, w], ['up', D.ffn, w], ['down', w, D.ffn]].map(([name, rows, cols]) => ({ name, rows, cols, params: rows * cols }));
    const A = attn.reduce((s, f) => s + f.params, 0), Fe = ffn.reduce((s, f) => s + f.params, 0), F = E ? E * Fe : Fe;
    const emb = D.vocab ? D.vocab * w : Math.max(0, D.params - D.blocks * (A + F));
    return { attn, ffn, A, F, Fe, E, used: Math.min(D.used || 0, E), share: A / (A + F), emb, max: Math.max(...attn.map((f) => f.params), ...ffn.map((f) => f.params)) };
  };

  // ---- the cabinet, in world units (about a millimetre and a half)
  const COLS = 3, ROWS = 4, PER = COLS * ROWS;
  const DW = 22, DH = 17, GAP = 0.8, OW = DW + 2 * GAP, OH = DH + 2 * GAP, MUL = 1.6, SHF = 1.6, SIDE = 2.4, EDGE = 1.8;
  const CW = COLS * OW + (COLS - 1) * MUL + 2 * SIDE, BH = ROWS * OH + (ROWS - 1) * SHF + 2 * EDGE;
  const FH = 1.8, PLH = 5, BD = 50, TT = 2.4, FRONT = 2.2, TL = 44, OUT = 41.5, FWD = 18, PITCH = CW + 18;
  const BZ0 = FH + PLH, BZ1 = BZ0 + BH, TZ = BZ1 + TT;
  const FW = 17, LEAF = 0.5, SPINE = 2.4, FLOOR = 2.4, MAXFOLD = 34;
  const cellX = (c) => SIDE + c * (OW + MUL) + GAP;
  const cellZ = (r) => BZ1 - EDGE - (r + 1) * OH - r * SHF + GAP;

  // ---- geometry shared by every drawer
  const G = {
    front: S.box(0, 0, 0, DW, FRONT, DH, { r: 1, b: 0.5 }),
    frontLite: S.box(0, 0, 0, DW, FRONT, DH, { r: 1, b: 0.5 }),
    holder: S.box(DW / 2 - 6.4, FRONT, DH - 6.8, DW / 2 + 6.4, FRONT + 0.7, DH - 2, { r: 0.7, b: 0.2 }),
    knob: S.lathe([[0, 0], [2.1, 0], [2.1, 0.5], [1.3, 1.5], [0, 1.9]], { n: 14 }),
    floor: S.box(2.1, -TL + 0.9, 1.6, DW - 2.1, 0, FLOOR, { b: 0.2 }),
    wallL: S.box(1.2, -TL + 0.9, 1.6, 2.1, 0, 14, { b: 0.2 }),
    wallR: S.box(DW - 2.1, -TL + 0.9, 1.6, DW - 1.2, 0, 14, { b: 0.2 }),
    wallB: S.box(1.2, -TL, 1.6, DW - 1.2, -TL + 0.9, 14, { r: 0.3, b: 0.2 }),
    runL: S.box(0.4, -TL + 2, 5.5, 1.2, -2, 7.2, { b: 0.15 }),
    runR: S.box(DW - 1.2, -TL + 2, 5.5, DW - 0.4, -2, 7.2, { b: 0.15 }),
  };
  const cardMarks = (g) => {
    const cx = DW / 2, z0 = DH - 6.8, z1 = DH - 2;
    S.mark(g, '+y', [[cx - 5.5, z0 + 0.9], [cx + 5.5, z0 + 0.9], [cx + 5.5, z1 - 0.9], [cx - 5.5, z1 - 0.9]], { closed: true });
    S.mark(g, '+y', [[cx - 4, z0 + 2.4], [cx + 3, z0 + 2.4]]);
    S.mark(g, '+y', [[cx - 4, z0 + 3.4], [cx + 1, z0 + 3.4]]);
    return g;
  };
  cardMarks(G.holder);
  {
    const g = G.frontLite;
    S.mark(g, '+y', [[DW / 2 - 6.4, DH - 6.8], [DW / 2 + 6.4, DH - 6.8], [DW / 2 + 6.4, DH - 2], [DW / 2 - 6.4, DH - 2]], { closed: true });
    S.mark(g, '+y', [[DW / 2 - 5.5, DH - 5.9], [DW / 2 + 5.5, DH - 5.9], [DW / 2 + 5.5, DH - 2.9], [DW / 2 - 5.5, DH - 2.9]], { closed: true });
    const ring = Array.from({ length: 14 }, (_, i) => [DW / 2 + 2 * Math.cos(i / 14 * 6.2832), 5 + 2 * Math.sin(i / 14 * 6.2832)]);
    S.mark(g, '+y', ring, { closed: true });
  }

  // ---- state
  let D, M, sc, root, floor = null, cabs = [], list = [], notes = [], shelf = null, blank = null, words = null, tray = null;
  let floorN = 0, endsOn = 0, st = { cab: -1, drawer: null, folder: null, file: -1 }, hovered = null, preview = null, added = 0, serial = 0, home = null;
  const MAX_ADD = 6;
  const roomOf = (i) => `${i}`;

  const own = (p, m) => { p.m = m; return p; };
  const add = (node, geom, id, m, o = {}) => own(sc.add(node, geom, { id, ...o }), { cab: -1, drawer: null, folder: null, file: -1, role: 'frame', ...m });

  // ---- cabinets
  function cabinetCount(extra = 0) { return Math.max(1, Math.ceil((list.length + extra) / PER)); }
  function buildCabinet(i) {
    const node = sc.node(root, { pos: [i * PITCH, 0, 0] });
    const cab = { i, node, parts: [], full: list.length <= 36 || i === st.cab };
    const A = (geom, id, o) => cab.parts.push(add(node, geom, `cab${i}.${id}`, { cab: i }, o));
    A(S.box(0, 0, BZ0, CW, BD, BZ1, { r: 1.2, b: 0.5 }), 'body');
    const body = cab.parts[0];
    A(S.box(-1.4, -1, BZ1, CW + 1.4, BD + FRONT + 0.2, TZ, { r: 2, b: 0.8 }), 'top');
    A(S.box(3, 3, FH, CW - 3, BD - 3, BZ0, { r: 1, b: 0.3 }), 'plinth');
    for (const [x, y] of [[6, 6], [CW - 6, 6], [6, BD - 6], [CW - 6, BD - 6]]) A(S.cyl(x, y, 2.3, 0, FH, { n: 12, b: 0.3 }), 'foot');
    const front = body.geom;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const x0 = SIDE + c * (OW + MUL), z0 = BZ1 - EDGE - (r + 1) * OH - r * SHF;
      S.mark(front, '+y', [[x0, z0], [x0 + OW, z0], [x0 + OW, z0 + OH], [x0, z0 + OH]], { closed: true });
    }
    S.mark(cab.parts[0].geom, '+y', [[3.5, BZ0 + 0.6], [CW - 3.5, BZ0 + 0.6]], { tone: 'mid' });
    const bodyHit = sc.hit(node, [-1.4, -1, 0], [CW + 1.4, BD + FRONT + 2.4, TZ], { kind: 'cabinet', i, main: body, low: true, at: [CW / 2, BD + FRONT, BZ0 + BH * 0.5] });
    cab.hit = bodyHit;
    cabs[i] = cab;
    return cab;
  }
  const ensureCabinets = (extra = 0) => {
    const n = cabinetCount(extra);
    for (let i = cabs.length; i < n; i++) {
      const cab = buildCabinet(i);
      cab.node.set('x', i * PITCH + 70);
      cab.node.go('x', i * PITCH, clock(), { dur: 800 });
      tonesNow();
    }
    if (n > floorN) { floorN = n; buildFloor(n); }
    layoutExtras();
  };
  function trimCabinets() {
    const n = cabinetCount();
    while (cabs.length > n && !list.some((d) => d.cab === cabs[cabs.length - 1])) { const c = cabs.pop(); sc.drop(c.node); }
    if (floorN > n) { floorN = n; buildFloor(n); }
    layoutExtras();
  }

  // ---- drawers
  function buildDrawer(d, cab, r, c) {
    const node = sc.node(cab.node, { pos: [cellX(c), BD, cellZ(r)] });
    d.node = node; d.cab = cab;
    d.clip = { N: [0, 1, 0], get d() { return d.cab.node.cur.y + BD; } };
    d.parts = [];
    d.front = own(sc.add(node, G.front, { id: `${d.id}.front` }), { cab: cab.i, drawer: d, role: 'front' });
    d.parts.push(d.front);
    d.hit = sc.hit(node, [-0.5, -0.5, -0.5], [DW + 0.5, FRONT + 3.2, DH + 0.5], { kind: 'drawer', d, main: d.front, at: [DW / 2, FRONT, DH / 2] });
    d.tray = sc.hit(node, [0.5, -TL, 0.5], [DW - 0.5, -0.5, 14], { kind: 'drawer', d, main: d.front, low: true, skip: true, at: [DW / 2, -TL / 2, 8] });
    d.full = undefined;
    setFace(d);
  }
  function setFace(d) {
    const full = d.cab.full;
    if (d.full === full) return;
    d.full = full;
    for (const p of d.face || []) { sc.remove(p); d.parts.splice(d.parts.indexOf(p), 1); }
    d.face = [];
    d.front.geom = full ? G.front : G.frontLite;
    if (full) {
      const m = { cab: d.cab.i, drawer: d, role: 'front' };
      const h = own(sc.add(d.node, G.holder, { id: `${d.id}.holder` }), m);
      const k = own(sc.add(d.node, G.knob, { id: `${d.id}.knob`, pos: [DW / 2, FRONT, 5], R: S.frameZ([0, 1, 0]) }), m);
      if (d.added) { h.setTone('pri', true); k.setTone('pri', true); }
      d.face.push(h, k);
      d.parts.push(h, k);
    }
    if (d.note) setDrawerNote(d);
  }
  function placeDrawers(animate) {
    const now = clock();
    list.forEach((d, idx) => {
      const slot = idx + (preview !== null && idx >= preview ? 1 : 0);
      const ci = Math.floor(slot / PER), r = Math.floor((slot % PER) / COLS), c = slot % COLS;
      const cab = cabs[ci];
      if (!d.node) buildDrawer(d, cab, r, c);
      const n = d.node;
      if (d.cab !== cab) {
        const from = d.cab, wx = from.node.cur.x + n.cur.x, wy = from.node.cur.y + n.cur.y;
        d.cab = cab;
        n.parent = cab.node;
        n.set('x', wx - cab.node.cur.x); n.set('y', wy - cab.node.cur.y);
        n.go('y', BD + 7, now, { dur: 330 });
        later(() => { if (d.cab === cab) n.go('y', BD + (st.drawer === d ? OUT : 0), clock(), { dur: 400 }); }, 320);
        for (const p of [...d.parts, ...(d.inner || [])]) p.m.cab = cab.i;
        setFace(d);
      }
      if (animate) { n.go('x', cellX(c), now, { dur: 700 }); n.go('z', cellZ(r), now, { dur: 700 }); } else { n.set('x', cellX(c)); n.set('z', cellZ(r)); }
      d.slot = slot;
    });
  }

  function openDrawer(d, open) {
    const now = clock();
    d.node.go('y', BD + (open ? OUT : 0), now, { dur: 800 });
    if (open && !d.inner) buildInterior(d);
    if (!open) later(() => { if (st.drawer !== d) dropInterior(d); }, 1000);
  }

  // ---- inside a drawer: tray, folders, files
  function buildInterior(d) {
    const node = d.node, inner = (d.inner = []);
    const m = (extra) => ({ cab: d.cab.i, drawer: d, role: 'tray', ...extra });
    const T = (geom, id, extra = {}) => { const p = own(sc.add(node, geom, { id: `${d.id}.${id}`, clip: d.clip }), m(extra)); inner.push(p); return p; };
    for (const k of ['floor', 'wallL', 'wallR', 'wallB', 'runL', 'runR']) T(G[k], k);
    d.folders = [];
    const y1 = -1.4;
    const thick = (share, floor_) => Math.max(floor_, MAXFOLD * share);
    const tA = thick(M.share, 2.4);
    const folderParts = [];
    const mkFolder = (key, kind, y0, y1_, files, label) => {
      const f = { key, kind, node: sc.node(node, {}), files: [], parts: [], label, y0, y1: y1_ };
      const FN = f.node;
      const P = (geom, id, extra = {}) => { const p = own(sc.add(FN, geom, { id: `${d.id}.${key}.${id}`, clip: d.clip, free: true }), m({ role: 'folder', folder: key, ...extra })); inner.push(p); f.parts.push(p); return p; };
      const fx0 = (DW - FW) / 2, fx1 = fx0 + FW, t = y1_ - y0;
      const backH = 12.5, frontH = 8.8, topZ = SPINE + backH;
      P(S.box(fx0, y0, FLOOR, fx1, y1_, SPINE, { b: 0.15 }), 'spine');
      f.main = P(S.box(fx0, y0, SPINE, fx1, y0 + LEAF, topZ, { r: 0.4, b: 0.2 }), 'back');
      P(S.box(fx0, y1_ - LEAF, SPINE, fx1, y1_, SPINE + frontH, { r: 0.4, b: 0.2 }), 'front');
      const tabX = kind === 'attention' ? fx0 + 1.5 : fx1 - 6.7;
      P(S.box(tabX, y0, topZ, tabX + 5.2, y0 + LEAF, topZ + 2.2, { r: 0.5, b: 0.15 }), 'tab');
      const gap = t - 2 * LEAF - 0.3, n = files.length;
      files.forEach((fl, j) => {
        const r = Math.sqrt(fl.params / M.max), wf = Math.max(3.6, (FW - 2) * r), hf = Math.max(3.4, 10.4 * r);
        const yj = y0 + LEAF + 0.15 + (j + 1) * gap / (n + 1);
        const fnode = sc.node(FN, { pos: [(DW) / 2, yj, SPINE], pivot: [0, 0, 0] });
        const geom = S.box(-wf / 2, 0, 0, wf / 2, 0.18, hf, { r: 0.4, b: 0.1 });
        const gridded = S.box(-wf / 2, 0, 0, wf / 2, 0.18, hf, { r: 0.4, b: 0.1 });
        const cells = Math.round(3 + 4 * r);
        for (let q = 1; q < cells; q++) {
          S.mark(gridded, '+y', [[-wf / 2 + 0.8 + (wf - 1.6) * q / cells, 0.8], [-wf / 2 + 0.8 + (wf - 1.6) * q / cells, hf - 0.8]]);
          S.mark(gridded, '+y', [[-wf / 2 + 0.8, 0.8 + (hf - 1.6) * q / cells], [wf / 2 - 0.8, 0.8 + (hf - 1.6) * q / cells]]);
        }
        S.mark(gridded, '+y', [[-wf / 2 + 0.8, 0.8], [wf / 2 - 0.8, 0.8], [wf / 2 - 0.8, hf - 0.8], [-wf / 2 + 0.8, hf - 0.8]], { closed: true });
        const p = own(sc.add(fnode, geom, { id: `${d.id}.${key}.${fl.name}`, free: true }), m({ role: 'file', folder: key, file: j }));
        inner.push(p);
        const file = { j, node: fnode, part: p, plain: geom, gridded, data: fl, hf, wf, yj };
        file.hit = sc.hit(fnode, [-wf / 2 - 0.3, -0.5, 0], [wf / 2 + 0.3, 0.9, hf + 0.4], { kind: 'file', d, f, file, main: p, at: [0, 0.1, hf - 1] });
        file.hit.on = false;
        f.files.push(file);
      });
      const hd = { kind: 'folder', d, f, main: f.main };
      f.hit = sc.hit(FN, [fx0, y0 - 0.2, SPINE], [fx1, y1_ + 0.2, topZ + 0.3], { ...hd, at: [fx0 + 3, y0 + 0.25, topZ - 0.5] });
      sc.hit(FN, [tabX, y0 - 0.2, topZ], [tabX + 5.2, y0 + LEAF + 0.2, topZ + 2.4], { ...hd, skip: true });
      d.folders.push(f);
      return f;
    };
    if (M.E) {
      const used0 = (e) => e < M.used;
      const total = MAXFOLD * (1 - M.share), pitch = Math.min(total / M.E, 1.6), th = Math.min(1.2, Math.max(0.3, pitch * 0.72));
      let y = y1;
      const attn = mkFolder('attention', 'attention', y - tA, y, M.attn, 'attention');
      y = y - tA - 0.5;
      for (let e = 0; e < M.E; e++) {
        const used = e < M.used, hgt = 11 + (e % 3) + (used0(e) ? 1.8 : 0);
        const FN = sc.node(node, {});
        const key = `expert${e}`;
        const fx0 = (DW - FW) / 2, y0 = y - th;
        const p = own(sc.add(FN, S.box(fx0, y0, FLOOR, fx0 + FW, y, FLOOR + hgt, { r: 0.4, b: 0.15 }), { id: `${d.id}.${key}`, clip: d.clip, free: true }), m({ role: 'folder', folder: key, used }));
        inner.push(p);
        const f = { key, kind: 'expert', e, used, node: FN, files: [], parts: [p], main: p, label: `expert ${e + 1}`, y0, y1: y, top: FLOOR + hgt };
        const mkFile = (fl, j) => {
          const r = Math.sqrt(fl.params / M.max), wf = Math.max(3.6, (FW - 2) * r), hf = Math.max(3.4, 10.4 * r);
          const fnode = sc.node(FN, { pos: [DW / 2, y0 + 0.02 + j * 0.3, FLOOR + 0.2] });
          const zclip = { N: [0, 0, 1], get d() { return d.cab.node.cur.z + d.node.cur.z + FN.cur.z + f.top; } };
          const geom = S.box(-wf / 2, 0, 0, wf / 2, 0.18, hf, { r: 0.4, b: 0.1 });
          const pp = own(sc.add(fnode, geom, { id: `${d.id}.${key}.${fl.name}`, clip: zclip, free: true }), m({ role: 'file', folder: key, file: j }));
          inner.push(pp);
          const file = { j, node: fnode, part: pp, plain: geom, gridded: geom, data: fl, hf, wf, yj: y0 };
          file.hit = sc.hit(fnode, [-wf / 2 - 0.3, -0.5, 0], [wf / 2 + 0.3, 0.9, hf + 0.4], { kind: 'file', d, f, file, main: pp, at: [0, 0.1, hf - 1] });
          file.hit.on = false;
          f.files.push(file);
        };
        M.ffn.forEach(mkFile);
        f.hit = sc.hit(FN, [fx0, y0 - 0.2, FLOOR], [fx0 + FW, y + 0.2, FLOOR + hgt + 0.3], { kind: 'folder', d, f, main: p, at: [DW / 2, y0 + th / 2, FLOOR + hgt - 0.5] });
        d.folders.push(f);
        y = y0 - (pitch - th);
      }
    } else {
      const attn = mkFolder('attention', 'attention', y1 - tA, y1, M.attn, 'attention');
      const tF = Math.max(2.4, MAXFOLD * (1 - M.share));
      mkFolder('ffn', 'ffn', y1 - tA - 0.6 - tF, y1 - tA - 0.6, M.ffn, 'feed-forward');
    }
    if (d.note) setFolderNotes(d);
    tonesNow();
  }
  function dropInterior(d) {
    if (!d.inner) return;
    for (const p of d.inner) sc.remove(p);
    const gone = new Set((d.folders || []).flatMap((f) => [f.node, ...f.files.map((x) => x.node)]));
    sc.hits = sc.hits.filter((h) => !gone.has(h.node));
    sc.nodes = sc.nodes.filter((n) => !gone.has(n));
    d.inner = null; d.folders = null;
  }

  // ---- notes: small coloured tags clipped on drawers and folders (training adapters); originals never move
  function setNotes(list2) {
    notes = (list2 || []).filter(Boolean);
    for (const d of list) { d.note = null; }
    for (const nn of notes) {
      const idx = (nn.block ?? 1) - 1;
      const d = list[idx];
      if (!d) continue;
      d.note = d.note || { parts: new Set(), tags: [] };
      d.note.parts.add(nn.part || 'all');
    }
    for (const d of list) { if (d.node) setDrawerNote(d); if (d.inner) setFolderNotes(d); }
  }
  function setDrawerNote(d) {
    for (const t of d.tags || []) { sc.remove(t); d.parts.splice(d.parts.indexOf(t), 1); }
    d.tags = [];
    if (!d.note) return;
    const g = S.box(DW - 4.4, FRONT, DH - 4.2, DW - 1, FRONT + 0.5, DH - 0.7, { r: 0.6, b: 0.15 });
    const t = own(sc.add(d.node, g, { id: `${d.id}.tag`, tone: 'pri' }), { cab: d.cab.i, drawer: d, role: 'front' });
    d.tags.push(t); d.parts.push(t);
  }
  function setFolderNotes(d) {
    for (const t of d.ftags || []) { sc.remove(t); d.inner.splice(d.inner.indexOf(t), 1); }
    d.ftags = [];
    if (!d.note || !d.folders) return;
    for (const f of d.folders) {
      const on_ = d.note.parts.has('all') || d.note.parts.has(f.kind === 'expert' ? 'ffn' : f.kind);
      if (!on_ || f.kind === 'expert') continue;
      const fx1 = (DW + FW) / 2, topZ = SPINE + 12.5, y0 = f.y0;
      const plate = S.box(fx1 - 7, y0 - 0.4, topZ - 4.2, fx1 - 1.4, y0, topZ + 1.2, { r: 0.6, b: 0.15 });
      const bar = S.box(fx1 - 7, y0 - 0.4, topZ, fx1 - 1.4, y0 + LEAF + 0.3, topZ + 0.5, { b: 0.1 });
      for (const [g, id] of [[plate, 'tag'], [bar, 'clip']]) {
        const p = own(sc.add(f.node, g, { id: `${d.id}.${f.key}.${id}`, tone: 'pri', clip: d.clip }), { cab: d.cab.i, drawer: d, role: 'folder', folder: f.key });
        d.inner.push(p); d.ftags.push(p); f.parts.push(p);
      }
    }
  }

  // ---- the word table and the next-word guess, one on each end cabinet
  function buildEnds() {
    for (const p of [...(words ? words.parts : []), ...(tray ? tray.parts : [])]) sc.remove(p);
    for (const g of [words, tray]) if (g) { sc.hits = sc.hits.filter((h) => h.node !== g.node); sc.nodes = sc.nodes.filter((n) => n !== g.node); }
    const last = cabs[cabs.length - 1];
    endsOn = last.i;
    words = { parts: [], node: sc.node(cabs[0].node, {}) };
    const W = (geom, id, o) => { const p = add(words.node, geom, `words.${id}`, { cab: 0, role: 'words' }, o); words.parts.push(p); return p; };
    const bx0 = 10, bx1 = 40, by0 = 12, by1 = 33;
    words.main = W(S.box(bx0, by0, TZ, bx1, by1, TZ + 0.9, { r: 0.6, b: 0.2 }), 'floor');
    W(S.box(bx0, by0, TZ + 0.9, bx1, by0 + 1, TZ + 7.4, { r: 0.5, b: 0.2 }), 'back');
    W(S.box(bx0, by1 - 1, TZ + 0.9, bx1, by1, TZ + 4.4, { r: 0.5, b: 0.2 }), 'front');
    W(S.box(bx0, by0 + 1, TZ + 0.9, bx0 + 1, by1 - 1, TZ + 7.4, { b: 0.2 }), 'left');
    W(S.box(bx1 - 1, by0 + 1, TZ + 0.9, bx1, by1 - 1, TZ + 7.4, { b: 0.2 }), 'right');
    for (let i = 0; i < 9; i++) {
      const y = by0 + 2.4 + i * 1.8;
      W(S.box(bx0 + 1.4, y, TZ + 0.9, bx1 - 1.4, y + 0.4, TZ + 5 + (i % 3) * 0.9, { r: 0.4, b: 0.1 }), `card${i}`);
    }
    words.hit = sc.hit(words.node, [bx0, by0, TZ], [bx1, by1, TZ + 8.5], { kind: 'words', main: words.main });
    tray = { parts: [], node: sc.node(last.node, {}) };
    const Tt = (geom, id, o) => { const p = add(tray.node, geom, `guess.${id}`, { cab: last.i, role: 'guess' }, o); tray.parts.push(p); return p; };
    const tx0 = 10, tx1 = 42, ty0 = 12, ty1 = 34;
    tray.main = Tt(S.box(tx0, ty0, TZ, tx1, ty1, TZ + 0.9, { r: 1, b: 0.2 }), 'floor');
    Tt(S.box(tx0, ty0, TZ + 0.9, tx1, ty0 + 0.9, TZ + 5, { r: 0.5, b: 0.2 }), 'back');
    Tt(S.box(tx0, ty0 + 0.9, TZ + 0.9, tx0 + 0.9, ty1, TZ + 5, { r: 0.5, b: 0.2 }), 'left');
    Tt(S.box(tx1 - 0.9, ty0 + 0.9, TZ + 0.9, tx1, ty1, TZ + 5, { r: 0.5, b: 0.2 }), 'right');
    for (let i = 0; i < 4; i++) Tt(S.box(tx0 + 2 + (i % 2) * 1.2, ty0 + 2.2 + i * 0.9, TZ + 0.9 + i * 0.32, tx1 - 2 - ((i + 1) % 2) * 1.2, ty1 - 1.2, TZ + 1.2 + i * 0.32, { r: 0.4, b: 0.08 }), `sheet${i}`);
    tray.hit = sc.hit(tray.node, [tx0, ty0, TZ], [tx1, ty1, TZ + 5.5], { kind: 'guess', main: tray.main });
  }

  // ---- the shelf and its blank drawer
  function buildShelf() {
    if (shelf) { for (const p of shelf.parts) sc.remove(p); sc.hits = sc.hits.filter((h) => h.node !== shelf.node && h.node.parent !== shelf.node); sc.nodes = sc.nodes.filter((n) => n !== shelf.node && n.parent !== shelf.node); }
    const n = cabinetCount(), x0 = (n - 1) * PITCH + CW + 16;
    shelf = { parts: [], node: sc.node(root, { pos: [x0, 0, 0] }), x0 };
    const Sh = (geom, id, o) => { const p = add(shelf.node, geom, `shelf.${id}`, { cab: -1, role: 'shelf' }, o); shelf.parts.push(p); return p; };
    Sh(S.box(0, 4, FH, 36, 48, 28, { r: 1.5, b: 0.6 }), 'stand');
    Sh(S.box(-1.5, 2.5, 28, 37.5, 49.5, 30.4, { r: 2, b: 0.8 }), 'top');
    for (const [x, y] of [[5, 9], [31, 9], [5, 43], [31, 43]]) Sh(S.cyl(x, y, 2.3, 0, FH, { n: 12, b: 0.3 }), 'foot');
    S.mark(shelf.parts[0].geom, '+y', [[3, 20], [33, 20], [33, 26], [3, 26]], { closed: true });
    buildBlank();
  }
  function buildBlank() {
    if (blank) { for (const p of blank.parts) sc.remove(p); sc.hits = sc.hits.filter((h) => h !== blank.hit); sc.nodes = sc.nodes.filter((nn) => nn !== blank.node); blank = null; }
    if (added >= MAX_ADD) return;
    const node = sc.node(shelf.node, { pos: [7, 47, 30.4] });
    blank = { node, parts: [], rest: [7, 47, 30.4] };
    const m = { cab: -1, role: 'blank' };
    const B = (geom, id, o) => { const p = own(sc.add(node, geom, { id: `blank.${id}`, free: true, ...o }), m); blank.parts.push(p); return p; };
    blank.main = B(G.front, 'front');
    B(G.holder, 'holder', { tone: 'pri' });
    B(G.knob, 'knob', { pos: [DW / 2, FRONT, 5], R: S.frameZ([0, 1, 0]), tone: 'pri' });
    for (const k of ['floor', 'wallL', 'wallR', 'wallB']) B(G[k], k);
    blank.hit = sc.hit(node, [-0.5, -TL, -0.5], [DW + 0.5, FRONT + 3.2, DH + 0.5], { kind: 'blank', drag: true, main: blank.main, at: [DW / 2, FRONT, DH / 2] });
  }

  // ---- camera framing for each level of the selection
  const boxPts = (x0, y0, z0, x1, y1, z1, dx = 0, dy = 0, dz = 0) => [x0, x1].flatMap((x) => [y0, y1].flatMap((y) => [z0, z1].map((z) => [x + dx, y + dy, z + dz])));
  function framePts() {
    const n = cabinetCount();
    if (st.cab < 0) return [...boxPts(-6, -2, 0, (n - 1) * PITCH + CW + 8, BD + 6, TZ + 8), ...boxPts(shelf.node.tgt.x, 2, 0, shelf.node.tgt.x + 38, 50, 44)];
    const cab = cabs[st.cab], cx = cab.node.tgt.x, cy = FWD;
    if (!st.drawer) return boxPts(-2, -2, 0, CW + 2, BD + 4, TZ + 9, cx, cy, 0);
    const d = st.drawer, dx = cx + d.node.tgt.x, dz = d.node.tgt.z, yf = BD + cy + OUT;
    if (!st.folder) return boxPts(dx - 3, yf - 38, dz - 2, dx + DW + 3, yf + FRONT + 4, dz + DH + 14);
    const f = st.folder, yc = yf + (f.y0 + f.y1) / 2, top = f.kind === 'expert' ? 12 + 14 + f.top + 2 + 10.4 : 14 + 13.4 + SPINE + 10.4 + 6;
    return boxPts(dx + 1, yc - 11, dz + 1, dx + DW - 1, yc + 11, dz + top + 4).concat(boxPts(dx, yf, dz, dx + DW, yf + FRONT + 3, dz + DH));
  }
  function refit(delay = 0, snap = false) {
    sc.fit(framePts(), clock(), { margin: st.cab < 0 ? 0.92 : 0.84, dur: snap ? 1 : 800, delay, max: 5.2 });
  }

  // ---- selection
  const tonesNow = () => {
    for (const p of sc.parts) {
      const m = p.m;
      if (!m) continue;
      let dim = false;
      if (st.cab >= 0 && m.cab >= 0 && m.cab !== st.cab) dim = true;
      else if (st.drawer && m.cab === st.cab) {
        if (m.drawer && m.drawer !== st.drawer) dim = true;
        else if (!m.drawer && ['frame', 'words', 'guess'].includes(m.role)) dim = true;
      }
      if (st.folder && m.drawer === st.drawer) {
        if (m.folder && m.folder !== st.folder.key) dim = true;
        if (st.file >= 0 && m.folder === st.folder.key && m.file >= 0 && m.file !== st.file) dim = true;
      }
      const hot = hovered && hovered.data.main === p;
      const sel = st.file >= 0 && st.folder.files[st.file].part === p;
      const rest = !hovered && st.cab < 0 && words && p === words.main;
      p.setTone('dim', dim && !hot);
      p.setTone('hi', !!(hot || sel || rest || (m.used && !dim)));
    }
  };

  const readOf = (data) => {
    switch (data.kind) {
      case 'cabinet': { const c = cabs[data.i]; const a = data.i * PER + 1, b = Math.min(list.length, (data.i + 1) * PER); return `Cabinet ${data.i + 1} · blocks ${a}–${b}`; }
      case 'drawer': return `Block ${list.indexOf(data.d) + 1} of ${list.length}${data.d.added ? ' · new, it learns' : ''} · attention ${fmt(M.A)} · feed-forward ${fmt(M.F)}${M.E ? ` in ${M.E} experts` : ''}`;
      case 'folder': return data.f.kind === 'attention' ? `Attention · ${fmt(M.A)} numbers · ${(M.share * 100).toFixed(0)}% of the block` : data.f.kind === 'ffn' ? `Feed-forward · ${fmt(M.Fe)} numbers · ${(100 - M.share * 100).toFixed(0)}% of the block` : `Expert ${data.f.e + 1} of ${M.E} · ${fmt(M.Fe)} numbers${data.f.used ? ' · used for this word' : ''}`;
      case 'file': return `${data.file.data.name} · ${data.file.data.rows.toLocaleString('en-US')} × ${data.file.data.cols.toLocaleString('en-US')} · ${fmt(data.file.data.params)} numbers`;
      case 'words': return `Word table${D.vocab ? ` · ${D.vocab.toLocaleString('en-US')} words` : ''} · ${fmt(M.emb)} numbers`;
      case 'guess': return 'Next-word guess';
      case 'blank': return 'Blank drawer · drag it into a cabinet to add a layer';
    }
    return '';
  };
  const restRead = () => `${D.model} · ${fmt(D.params)} numbers · ${list.length} blocks in ${cabinetCount()} ${cabinetCount() > 1 ? 'cabinets' : 'cabinet'}${added ? ` · ${added} new` : ''}`;
  const payloadOf = (data) => {
    const base = { kind: data.kind, model: D.model };
    switch (data.kind) {
      case 'cabinet': return { ...base, index: data.i, blocks: [data.i * PER + 1, Math.min(list.length, (data.i + 1) * PER)] };
      case 'drawer': return { ...base, block: list.indexOf(data.d) + 1, of: list.length, added: !!data.d.added, attention: M.A, feedForward: M.F, experts: M.E || undefined, used: M.used || undefined, share: M.share };
      case 'folder': return { ...base, block: list.indexOf(data.d) + 1, part: data.f.kind === 'expert' ? 'ffn' : data.f.kind, expert: data.f.e, params: data.f.kind === 'attention' ? M.A : M.Fe, used: data.f.used };
      case 'file': return { ...base, block: list.indexOf(data.d) + 1, part: data.f.kind === 'expert' ? 'ffn' : data.f.kind, expert: data.f.e, name: data.file.data.name, rows: data.file.data.rows, cols: data.file.data.cols, params: data.file.data.params };
      case 'words': return { ...base, params: M.emb, vocab: D.vocab, width: D.width };
      case 'guess': return { ...base };
    }
    return base;
  };

  function folderState(f, open, now) {
    const lift = f.kind === 'expert' ? 12 + 14 : 14, n = f.files.length;
    f.node.go('z', open ? lift : 0, now, { dur: 750 });
    f.files.forEach((fl, j) => {
      const spread = (j - (n - 1) / 2);
      const rise = f.kind === 'expert' ? (f.top - FLOOR + 1.6) : 13.4;
      fl.node.go('z', (f.kind === 'expert' ? FLOOR + 0.2 : SPINE) + (open ? rise : 0), now, { delay: open ? 260 + Math.abs(j - (n - 1) / 2) * 60 : 0, dur: 750 });
      fl.node.go('tilt', open ? -spread * 0.23 : 0, now, { delay: open ? 420 + Math.abs(spread) * 60 : 0, dur: 750 });
      fl.node.go('x', DW / 2 + (open ? spread * 1.6 : 0), now, { delay: open ? 420 : 0, dur: 750 });
      fl.hit.on = open;
    });
  }
  function selectFile(j) {
    st.file = j;
    st.folder.files.forEach((fl, k) => { fl.part.geom = k === j ? fl.gridded : fl.plain; fl.node.go('z', (st.folder.kind === 'expert' ? FLOOR + 0.2 : SPINE) + (st.folder.kind === 'expert' ? st.folder.top - FLOOR + 1.6 : 13.4) + (k === j ? 1.6 : 0), clock(), { dur: 500 }); });
  }
  function clearFile() {
    if (st.file < 0) return;
    const f = st.folder;
    f.files.forEach((fl) => { fl.part.geom = fl.plain; fl.node.go('z', (f.kind === 'expert' ? FLOOR + 0.2 : SPINE) + (f.kind === 'expert' ? f.top - FLOOR + 1.6 : 13.4), clock(), { dur: 500 }); });
    st.file = -1;
  }
  function setFolder(f) {
    const now = clock();
    if (st.folder && st.folder !== f) { clearFile(); folderState(st.folder, false, now); }
    st.folder = f;
    if (f) folderState(f, true, now);
  }
  function setDrawer(d) {
    const now = clock();
    if (st.drawer && st.drawer !== d) { if (st.folder) setFolder(null); openDrawer(st.drawer, false); }
    st.drawer = d;
    if (d) openDrawer(d, true);
  }
  function setCab(i) {
    const now = clock();
    if (st.cab >= 0 && st.cab !== i) { if (st.drawer) { setFolder(null); setDrawer(null); } cabs[st.cab].node.go('y', 0, now, { dur: 800 }); setLite(); }
    st.cab = i;
    if (i >= 0) cabs[i].node.go('y', FWD, now, { dur: 800 });
    setLite();
  }
  function setLite() {
    const heavy = list.length > 36;
    for (const c of cabs) {
      const full = !heavy || c.i === st.cab;
      if (c.full !== full) { c.full = full; for (const d of list) if (d.cab === c) setFace(d); }
    }
  }

  function announce(data) {
    const now = clock();
    if (!data) { emit('pick', null); emit('read', restRead()); return; }
    emit('pick', payloadOf(data));
    emit('read', readOf(data));
  }
  function choose(data) {
    if (data.kind === 'cabinet') {
      if (st.cab === data.i) { if (st.drawer) { setFolder(null); setDrawer(null); } } else setCab(data.i);
    } else if (data.kind === 'drawer') {
      setCab(data.d.cab.i);
      if (st.drawer === data.d) { if (st.folder) setFolder(null); else setDrawer(null); } else setDrawer(data.d);
    } else if (data.kind === 'folder') {
      setCab(data.d.cab.i); if (st.drawer !== data.d) setDrawer(data.d);
      if (st.folder === data.f) { clearFile(); setFolder(null); } else setFolder(data.f);
    } else if (data.kind === 'file') {
      if (st.file === data.file.j) clearFile(); else selectFile(data.file.j);
    } else if (data.kind === 'words' || data.kind === 'guess') {
      const i = data.kind === 'words' ? 0 : cabs.length - 1;
      if (st.cab !== i) { setFolder(null); setDrawer(null); setCab(i); }
      refit();
      tonesNow(); announce(data); return;
    }
    refit(); tonesNow();
    const cur = st.file >= 0 ? { kind: 'file', d: st.drawer, f: st.folder, file: st.folder.files[st.file] } : st.folder ? { kind: 'folder', d: st.drawer, f: st.folder } : st.drawer ? { kind: 'drawer', d: st.drawer } : st.cab >= 0 ? { kind: 'cabinet', i: st.cab } : null;
    announce(cur);
  }
  function back() {
    if (st.file >= 0) clearFile();
    else if (st.folder) setFolder(null);
    else if (st.drawer) setDrawer(null);
    else if (st.cab >= 0) setCab(-1);
    else return;
    refit(); tonesNow();
    const cur = st.folder ? { kind: 'folder', d: st.drawer, f: st.folder } : st.drawer ? { kind: 'drawer', d: st.drawer } : st.cab >= 0 ? { kind: 'cabinet', i: st.cab } : null;
    announce(cur);
  }

  // ---- which hits answer at each level
  const filter = (h) => {
    const k = h.data.kind;
    if (k === 'file') return st.folder === h.data.f && h.on;
    if (k === 'folder') return st.drawer === h.data.d;
    if (k === 'drawer') return st.cab >= 0 && h.data.d.cab.i === st.cab;
    return true;
  };

  // ---- the blank drawer, dragged
  let dragWas = null;
  const drag = {
    start(h) { dragWas = blank.node.cur.y; hovered = null; tonesNow(); },
    move(h, p) {
      const w = sc.rayPlane(p[0], p[1], 'y', BD + 14);
      blank.node.parent = root;
      blank.node.set('x', w[0] - DW / 2); blank.node.set('y', BD + 14); blank.node.set('z', w[2] - DH / 2);
      let best = null, bd = 1e9;
      const total = list.length + 1;
      for (let s = 0; s < total && s < cabs.length * PER; s++) {
        const ci = Math.floor(s / PER), r = Math.floor((s % PER) / COLS), c = s % COLS, cab = cabs[ci];
        const q = sc.project([cab.node.cur.x + cellX(c) + DW / 2, cab.node.cur.y + BD, cellZ(r) + DH / 2]);
        const dd = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (dd < bd) { bd = dd; best = s; }
      }
      const reach = sc.camNow().S * 15;
      const target = bd < reach ? Math.min(best, list.length) : null;
      if (target !== preview) { preview = target; ensureCabinets(preview === null ? 0 : 1); placeDrawers(true); if (preview === null) trimCabinets(); }
    },
    end(h, p, cancel) {
      if (preview !== null && !cancel) commitBlank(preview);
      else returnBlank();
      preview = null; placeDrawers(true); trimCabinets(); tonesNow();
    },
  };
  function returnBlank() {
    const n = blank.node, now = clock();
    n.parent = shelf.node;
    const w = shelf.node.cur.x;
    n.set('x', n.cur.x - w); n.set('y', n.cur.y); n.set('z', n.cur.z);
    n.go('x', blank.rest[0], now); n.go('y', blank.rest[1], now); n.go('z', blank.rest[2], now);
  }
  function commitBlank(at) {
    const now = clock();
    const w = [blank.node.cur.x, blank.node.cur.y, blank.node.cur.z];
    added++;
    const d = { id: `d${serial++}`, added: true, cab: null };
    list.splice(at, 0, d);
    ensureCabinets();
    placeDrawers(true);
    const cab = d.cab;
    d.node.set('x', w[0] - cab.node.cur.x); d.node.set('y', w[1] - cab.node.cur.y); d.node.set('z', w[2]);
    d.node.go('y', BD, now, { dur: 700 });
    placeDrawers(true);
    buildBlank();
    if (endsOn !== cabs.length - 1) buildEnds();
    emit('change', { added, blocks: list.length });
    emit('read', restRead());
    refit();
  }
  function layoutExtras() {
    const n = cabs.length;
    if (shelf && Math.abs(shelf.node.tgt.x - ((n - 1) * PITCH + CW + 16)) > 1) shelf.node.go('x', (n - 1) * PITCH + CW + 16, clock());
    if (st.cab < 0) refit();
  }

  function buildFloor(n) {
    if (floor) sc.remove(floor);
    const x1 = (n - 1) * PITCH + CW + 76;
    floor = add(root, S.box(-18, -16, -1.4, x1, BD + 34, 0, { r: 6, b: 0.5 }), 'floor', { cab: -1, role: 'floor' }, { bg: true });
    S.mark(floor.geom, '+z', [[-12, -10], [x1 - 6, -10], [x1 - 6, BD + 28], [-12, BD + 28]], { closed: true });
  }

  // ---- build and tear down
  function build() {
    M = shapeOf(D);
    sc = S.scene(host, { w: size()[0], h: size()[1], az: 22, el: 28, scale: 1.3, label: `${D.model} drawn as filing cabinets` });
    root = sc.node(null);
    list = Array.from({ length: D.blocks }, (_, i) => ({ id: `d${serial++}`, added: false, cab: null }));
    added = 0; preview = null; st = { cab: -1, drawer: null, folder: null, file: -1 };
    const n = cabinetCount();
    buildFloor(n); floorN = n;
    for (let i = 0; i < n; i++) buildCabinet(i);
    placeDrawers(false);
    buildEnds(); buildShelf();
    setNotes(notes);
    layoutShelfNow();
    refit(0, true);
    sc.render(clock());
    input = S.input(host, sc, { filter, hover, click, drag, home: () => { sc.look({ az: 22, el: 28 }, clock()); refit(); }, key: (e) => { if (e.key === 'Escape') back(); }, orbited: () => refit() });
    emit('read', restRead());
    tonesNow();
  }
  let input = null;
  const layoutShelfNow = () => { shelf.node.set('x', (cabs.length - 1) * PITCH + CW + 16); };
  function hover(h) {
    hovered = h;
    tonesNow();
    emit('read', h ? readOf(h.data) : (st.cab < 0 ? restRead() : currentRead()));
  }
  const currentRead = () => (st.file >= 0 ? readOf({ kind: 'file', file: st.folder.files[st.file] }) : st.folder ? readOf({ kind: 'folder', d: st.drawer, f: st.folder }) : st.drawer ? readOf({ kind: 'drawer', d: st.drawer }) : st.cab >= 0 ? readOf({ kind: 'cabinet', i: st.cab }) : restRead());
  function click(h) {
    if (!h) { back(); return; }
    if (h.data.kind === 'blank') return;
    choose(h.data);
  }
  function teardown() {
    for (const t of timers) clearTimeout(t);
    timers.clear();
    input = null;
    sc.destroy();
    cabs = []; list = []; shelf = blank = words = tray = floor = null;
  }
  const same = (a, b) => ['model', 'params', 'blocks', 'width', 'ffn', 'heads', 'kv', 'ctx', 'experts', 'used', 'vocab'].every((k) => a[k] === b[k]);

  D = data; notes = Array.isArray(data.notes) ? data.notes : [];
  const size = () => (host.clientWidth && host.clientWidth < 520 ? [420, 400] : [640, 360]);
  const ro = new ResizeObserver(() => { if (!sc) return; const [w, h] = size(); if (w !== sc.w) { sc.resize(w, h); refit(0, true); } });
  ro.observe(host);
  build();

  return {
    update(next) {
      if (next.notes !== undefined) { notes = next.notes || []; setNotes(notes); tonesNow(); sc.wake(); }
      const merged = { ...D, ...next };
      if (!same(D, merged)) { D = merged; teardown(); build(); }
    },
    destroy() { ro.disconnect(); for (const t of timers) clearTimeout(t); timers.clear(); teardown(); },
    scene: () => sc,
    targets() {
      const out = [];
      for (const h of sc.hits) {
        if (!h.on || h.data.skip || !filter(h)) continue;
        const k = h.data.kind, c = sc.hitCenter(h);
        out.push({ kind: k, index: k === 'cabinet' ? h.data.i : k === 'drawer' ? list.indexOf(h.data.d) : k === 'folder' ? h.data.d.folders.indexOf(h.data.f) : k === 'file' ? h.data.file.j : 0, x: c[0], y: c[1] });
      }
      return out;
    },
  };
}
