// The drivable world as pure data: ground height, solid boxes, ramps, kerbs and the road graph. No Three.js.
import { planPlaza } from './plaza.js';
import { layFeatures } from './features.js';
import { isKind, KINDS, placed, siteOf } from './landmarkKinds.js';
import { landmarkOf, themeOf, THEMES } from './look.js';
import { clamp, lerp, rng } from './util.js';

const CELL = 40;
export const STEP_UP = 0.9;       // the car climbs anything lower than this
const WALK = 5;                   // sidewalk width
const SEA = { sea: true, water: 5 };         // off the end of a pier
const DIRS = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };

/** Turns the content grid (columnHeights + rowHeights, and `hills[row][column]` on top if it has any) into road lists and crossing heights. */
function layout(grid) {
  const road = (_, i) => ({ at: grid.origin + i * grid.spacing, width: grid.width });
  return { X: grid.columnHeights.map(road), Z: grid.rowHeights.map(road), H: grid.rowHeights.map((r, j) => grid.columnHeights.map((c, i) => c + r + (grid.hills?.[j]?.[i] ?? 0))) };
}

export class City {
  constructor(def) {
    this.def = def; Object.assign(this, layout(def.grid)); this.lanes = def.grid.lanes ?? 4;
    const m = 40, last = (l) => l[l.length - 1];
    this.bounds = { x0: this.X[0].at - this.X[0].width / 2 - m, x1: last(this.X).at + last(this.X).width / 2 + m, z0: this.Z[0].at - this.Z[0].width / 2 - m, z1: last(this.Z).at + last(this.Z).width / 2 + m };
    this.theme = themeOf(def); this.sea = !!THEMES[this.theme].sea; this.heights = THEMES[this.theme].heights;
    this.boxes = []; this.ramps = []; this.trees = []; this.parked = []; this.hash = new Map();
    this.shortcuts = def.shortcuts || []; this.avenues = def.avenues || []; this.tracks = def.tracks || [];
    // Everything that runs across the blocks: shortcuts, and avenues piece by piece. Buildings keep out of all of it.
    this.cuts = [...this.shortcuts, ...this.avenues.flatMap((a) => a.points.slice(1).map((to, k) => ({ from: a.points[k], to, width: a.width })))];
    this.rand = rng(def.seed ?? 1977);
    Object.assign(this, { pits: [], slabs: [], spans: [], jumps: [], posts: [], works: [], beds: [], annexes: [], owned: new Map() });
    this.buildGraph(); this.strip = THEMES[this.theme].boulevard ? this.findStrip(def.destinations || []) : -1; this.resorts = []; this.motels = []; this.alleys = [];
    this.heroes = this.placeHeroes(def.destinations || []); layFeatures(this, def.features || []);
    this.landmarks = THEMES[this.theme].landmarks ? this.placeLandmarks(def.destinations || [], THEMES[this.theme].landmarks) : [];
    this.rail = this.theme === 'tokyo' ? this.layRail() : null;
    for (const r of def.ramps || []) this.roadRamp(r);
    for (let j = 0; j < this.Z.length - 1; j++) for (let i = 0; i < this.X.length - 1; i++) this.block(i, j);
    this.plazas = this.heroes.map((h) => planPlaza(this, h)); for (const p of this.plazas) for (const { x, z, yaw } of p.cars) this.parked.push({ x, z, yaw });
  }

  // ---- ground ----
  locate(roads, v) {
    for (let i = 0; i < roads.length - 1; i++) {
      const a = roads[i].at + roads[i].width / 2, b = roads[i + 1].at - roads[i + 1].width / 2;
      if (v <= a) return [i, 0];
      if (v < b) return [i, (v - a) / (b - a)];
    }
    return [roads.length - 2, 1];
  }
  /** Bare ground. Flat over each crossing, an even slope between them. */
  height(x, z) {
    // Same sums as locate(), without its little arrays: this runs thousands of times a second.
    const { X, Z, H } = this; let i = 0, j = 0, s = 1, t = 1;
    for (; i < X.length - 1; i++) { const a = X[i].at + X[i].width / 2, b = X[i + 1].at - X[i + 1].width / 2; if (x <= a) { s = 0; break; } if (x < b) { s = (x - a) / (b - a); break; } } if (i > X.length - 2) i = X.length - 2;
    for (; j < Z.length - 1; j++) { const a = Z[j].at + Z[j].width / 2, b = Z[j + 1].at - Z[j + 1].width / 2; if (z <= a) { t = 0; break; } if (z < b) { t = (z - a) / (b - a); break; } } if (j > Z.length - 2) j = Z.length - 2;
    return lerp(lerp(H[j][i], H[j][i + 1], s), lerp(H[j + 1][i], H[j + 1][i + 1], s), t);
  }
  rampHeight(r, x, z) {
    const t = r.dx ? (r.dx > 0 ? x - r.x0 : r.x1 - x) / (r.x1 - r.x0) : (r.dz > 0 ? z - r.z0 : r.z1 - z) / (r.z1 - r.z0);
    return Math.max(this.height(x, z), lerp(r.y0, r.y1, clamp(t, 0, 1)));
  }
  /** Top of a solid at a point: a slope, the edge of a pit (level with the ground beside it), or a flat roof. */
  topOf(o, x, z) { return o.ramp ? this.rampHeight(o, x, z) : o.level ? this.height(x, z) : o.y1; }
  /** The pit, pool or sea at a point, or null. */
  pitAt(x, z) {
    for (const p of this.pits) if (x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) return p;
    const B = this.bounds; return this.annexes.length && (x > B.x1 || x < B.x0 || z > B.z1 || z < B.z0) ? SEA : null;
  }
  /** How far a pit's floor lies below the ground there: all the way down, or less along the slope that leads out. */
  drop(p, x, z) {
    if (p.sea) return 9; const { exit } = p; if (!exit) return p.deep; const [v, a, b] = exit.axis === 'x' ? [x, p.x0, p.x1] : [z, p.z0, p.z1];
    return p.deep * clamp((exit.at === 'both' ? Math.min(v - a, b - v) : b - v) / exit.len, 0, 1);
  }
  /** Ground, or the bottom of whatever hole is in it. */
  floor(x, z) { const h = this.height(x, z); if (!this.pits.length && !this.annexes.length) return h; const p = this.pitAt(x, z); return p ? h - this.drop(p, x, z) : h; }
  /** What a car at height y would rest on: ground, a ramp, or a roof it is already above. */
  support(x, z, y) {
    let h = this.floor(x, z);
    for (const o of this.near(x, z)) {
      if (x < o.x0 || x > o.x1 || z < o.z0 || z > o.z1) continue;
      const top = this.topOf(o, x, z);
      if (top <= y + STEP_UP && top > h) h = top;
    }
    return h;
  }

  // ---- solids ----
  near(x, z) { return this.hash.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) || []; }
  addSolid(o) {
    for (let a = Math.floor((o.x0 - 3) / CELL); a <= Math.floor((o.x1 + 3) / CELL); a++) for (let b = Math.floor((o.z0 - 3) / CELL); b <= Math.floor((o.z1 + 3) / CELL); b++) {
      const k = `${a},${b}`; if (!this.hash.has(k)) this.hash.set(k, []); this.hash.get(k).push(o);
    }
    return o;
  }
  /** Box on the ground (or from `under` metres up, for bridges). */
  addBox(x0, x1, z0, z1, h, kind, tone = 0, under = 0) {
    const c = [this.height(x0, z0), this.height(x1, z0), this.height(x0, z1), this.height(x1, z1)], hi = Math.max(...c);
    const o = this.addSolid({ x0, x1, z0, z1, y0: under ? hi + under : Math.min(...c) - 1, y1: hi + h, kind, tone, floating: !!under });
    this.boxes.push(o); return o;
  }
  addRamp({ x, z, dir, width = 8, length = 12, height = 2.6, top }) {
    const [dx, dz] = DIRS[dir], hx = (dx ? length : width) / 2, hz = (dz ? length : width) / 2;
    const y0 = this.height(x - dx * hx, z - dz * hz);
    const o = this.addSolid({ ramp: true, dx, dz, x0: x - hx, x1: x + hx, z0: z - hz, z1: z + hz, y0, y1: top ?? this.height(x + dx * hx, z + dz * hz) + height });
    this.ramps.push(o); return o;
  }

  // ---- parts for features.js ----
  /** A slope over a rectangle, climbing along dx,dz from y0 to y1. `base`: what it stands on, if not the ground. */
  addSlope(r, dx, dz, y0, y1, base) { const o = this.addSolid({ ramp: true, dx, dz, ...r, y0, y1, base }); this.ramps.push(o); return o; }
  /** A flat top at height y. `under`: it is only that thick, with room below; `deep`: it reaches that far down instead of to the ground. */
  addSlab(r, y, look, { tone = 0.5, under = 0, deep = 0 } = {}) {
    const low = Math.min(this.height(r.x0, r.z0), this.height(r.x1, r.z0), this.height(r.x0, r.z1), this.height(r.x1, r.z1)), o = { ...r, y0: under ? y - under : deep ? y - deep : low - 1, y1: y, kind: 'slab', look, tone, floating: !!under };
    if (look === 'roof') { o.kind = 'building'; this.boxes.push(o); } else this.slabs.push(o); return this.addSolid(o);
  }
  /** A flat crossing over a pit, level with its banks. */
  addSpan(x0, x1, z0, z1) { const h = this.height((x0 + x1) / 2, (z0 + z1) / 2), o = this.addSolid({ x0, x1, z0, z1, y0: h - 0.8, y1: h, level: true, kind: 'span' }); this.spans.push(o); return o; }
  addPost(x, z, r, h) { const y = this.height(x, z), o = this.addSolid({ x0: x - r, x1: x + r, z0: z - r, z1: z + r, y0: y - 1, y1: y + h, kind: 'post' }); this.posts.push(o); return o; }
  /** A hole in the ground with sheer sides, except where `exit` leads out. `water`: how far down its surface lies. */
  addPit(p) {
    const T = 2.4, { x0, x1, z0, z1, exit } = p, open = (axis, end) => exit && exit.axis === axis && (exit.at === 'both' || end === 'hi');
    const bank = (a, b, c, d) => { const h = [this.height(a, c), this.height(b, c), this.height(a, d), this.height(b, d)]; this.addSolid({ x0: a, x1: b, z0: c, z1: d, y0: Math.min(...h) - p.deep - 1, y1: Math.max(...h), level: true, kind: 'bank' }); };
    if (!open('x', 'lo')) bank(x0 - T, x0, z0 - T, z1 + T); if (!open('x', 'hi')) bank(x1, x1 + T, z0 - T, z1 + T); if (!open('z', 'lo')) bank(x0 - T, x1 + T, z0 - T, z0); if (!open('z', 'hi')) bank(x0 - T, x1 + T, z1, z1 + T);
    this.pits.push(p); return p;
  }
  own(i, j, kind) { const k = `${i},${j}`; if (!this.owned.has(k)) this.owned.set(k, { kind, keep: [] }); return this.owned.get(k); }
  /** Is this spot on a feature or a landmark's own ground, off the grid of blocks as well? For keeping street furniture out of the way. */
  busy(x, z, gap = 2) { const hit = (o) => x > o.x0 - gap && x < o.x1 + gap && z > o.z0 - gap && z < o.z1 + gap; return this.pits.some(hit) || this.slabs.some(hit) || this.heroes.some((h) => hit(h) || Math.hypot(h.drop.x - x, h.drop.z - z) < 13 + gap) || this.near(x, z).some((o) => o.ramp && hit(o)); }

  /** No room here for a lamp, a tree or a bench. */
  taken(x, z) { return this.blocksShortcut(x - 1, x + 1, z - 1, z + 1) || this.busy(x, z); }

  /** The landmarks that fares are for. Each has a block to itself, or stands on the shore outside the last street. */
  placeHeroes(destinations) {
    const out = [], nx = this.X.length - 1, nz = this.Z.length - 1;
    for (const d of destinations) {
      const node = isKind(d.landmark) && this.nodes.find((n) => n.x === d.x && n.z === d.z); if (!node) continue;
      const h = siteOf(d, node, nx, nz), { solids, pools = [], tall } = KINDS[h.kind]; h.tall = tall;
      h.y = Math.max(this.height(h.x0, h.z0), this.height(h.x1, h.z0), this.height(h.x0, h.z1), this.height(h.x1, h.z1)); h.low = Math.min(this.height(h.x0, h.z0), this.height(h.x1, h.z0), this.height(h.x0, h.z1), this.height(h.x1, h.z1));
      for (const s of solids) { const [x0, x1, z0, z1] = placed(h.turn, h.x, h.z, s), o = this.addSolid({ x0, x1, z0, z1, y0: h.low - 1, y1: h.y + s[4], kind: 'landmark', tone: 0, floating: false }); this.boxes.push(o); }
      for (const s of pools) { const [x0, x1, z0, z1] = placed(h.turn, h.x, h.z, s); this.addPit({ x0, x1, z0, z1, deep: 3.4, water: 0.7, look: 'pool' }); }
      if (h.i >= 0 && h.j >= 0 && h.i < nx && h.j < nz) { const b = this.blockRect(h.i, h.j), g = 9; this.own(h.i, h.j, 'hero').keep.push({ x0: h.sx > 0 ? b.x0 : h.x0 - g, x1: h.sx > 0 ? h.x1 + g : b.x1, z0: h.sz > 0 ? b.z0 : h.z0 - g, z1: h.sz > 0 ? h.z1 + g : b.z1 }); }
      out.push(h);
    }
    return out;
  }
  /** The rest of a landmark's or a feature's block: buildings along whatever edges are free, uneven and with gaps, and trees behind them. */
  fillOwned({ kind, keep }, { x0, x1, z0, z1 }, i, tree) {
    const R = this.rand, main = this.theme === 'tokyo' && (i === this.strip - 1 || i === this.strip), [lo, hi, D] = { coast: [9, 34, 22], bay: [8, 20, 18], desert: [5.4, 11, 18], neon: [8, 26, 22], tokyo: main ? [24, 50, 20] : [14, 46, 20] }[this.theme], gap = this.theme === 'tokyo' ? 0.5 : 7;
    const free = (a, b, c, e, g = 3) => !this.blocksShortcut(a, b, c, e) && !keep.some((k) => a < k.x1 + g && b > k.x0 - g && c < k.z1 + g && e > k.z0 - g), put = (a, b, c, e) => { const h = R.range(lo, hi), tone = R(); if (R() < (main ? 1 : 0.88) && free(a, b, c, e)) this.addBox(a, b, c, e, h, 'building', tone); };
    const run = (a, b, use) => { for (let s = a; s < b - 12;) { const w = Math.min(b - s, R.range(13, 26)); use(s, s + w); s += w + gap; } };
    for (const [c, e] of [[z0, z0 + D], [z1 - D, z1]]) run(x0, x1, (a, b) => put(a, b, c, e)); for (const [a, b] of [[x0, x0 + D], [x1 - D, x1]]) run(z0 + D + 6, z1 - D - 6, (c, e) => put(a, b, c, e));
    for (let k = 0; k < (kind === 'hero' ? 46 : 26); k++) { const x = R.range(x0 + 3, x1 - 3), z = R.range(z0 + 3, z1 - 3); if (free(x - 1, x + 1, z - 1, z + 1, 1) && !this.near(x, z).some((o) => x > o.x0 - 2 && x < o.x1 + 2 && z > o.z0 - 2 && z < o.z1 + 2)) tree(x, z); }
  }

  /** Content ramp: starts at x,z and climbs along dx,dz. */
  roadRamp(r) {
    const dir = Object.keys(DIRS).find((k) => DIRS[k][0] === r.dx && DIRS[k][1] === r.dz);
    this.addRamp({ x: r.x + r.dx * r.length / 2, z: r.z + r.dz * r.length / 2, dir, width: r.width, length: r.length, height: r.rise }); this.jumps.push({ x: r.x, z: r.z, dx: r.dx, dz: r.dz, width: r.width, y: this.height(r.x, r.z), road: true });
    for (const e of this.edges) if (Math.abs((e.from.x + e.to.x) / 2 - r.x) <= Math.abs(e.to.x - e.from.x) / 2 && Math.abs((e.from.z + e.to.z) / 2 - r.z) <= Math.abs(e.to.z - e.from.z) / 2) e.ramp = true;
  }
  /** Does this box reach into a shortcut corridor? */
  blocksShortcut(x0, x1, z0, z1) {
    return this.cuts.some((s) => {
      const len = Math.hypot(s.to.x - s.from.x, s.to.z - s.from.z), ux = (s.to.x - s.from.x) / len, uz = (s.to.z - s.from.z) / len;
      const d = [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].map(([x, z]) => (x - s.from.x) * -uz + (z - s.from.z) * ux), t = [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].map(([x, z]) => (x - s.from.x) * ux + (z - s.from.z) * uz);
      const w = s.width / 2 + 1.5;
      return Math.min(...d) < w && Math.max(...d) > -w && Math.max(...t) > 0 && Math.min(...t) < len;
    });
  }
  /** A building, cut into quarters where a shortcut runs through its lot. */
  addBuilding(x0, x1, z0, z1, h) {
    if (!this.blocksShortcut(x0, x1, z0, z1)) return this.addBox(x0, x1, z0, z1, h, 'building', this.rand());
    if (x1 - x0 < 12) return null;
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    this.addBuilding(x0, mx, z0, mz, h); this.addBuilding(mx, x1, z0, mz, h * 0.9); this.addBuilding(x0, mx, mz, z1, h * 0.8); this.addBuilding(mx, x1, mz, z1, h);
    return null;
  }

  /** The edge of the world for a circle: the shore, or the sides of the water round a pier once it is out there. */
  edgeAt(p, r) {
    const B = this.bounds; if (!this.annexes.length || (p.x > B.x0 + r && p.x < B.x1 - r && p.z > B.z0 + r && p.z < B.z1 - r)) return B;
    for (const a of this.annexes) if (a.side === 'n') { if (p.z < a.z1 && p.x > a.x0 - 2 && p.x < a.x1 + 2) { if (p.z < B.z0 - r) return a; if (p.x > a.x0 + r && p.x < a.x1 - r) return { ...B, z0: a.z0 }; } } else if (p.x > a.x0 && p.z > a.z0 - 2 && p.z < a.z1 + 2) { if (p.x > B.x1 + r) return a; if (p.z > a.z0 + r && p.z < a.z1 - r) return { ...B, x1: a.x1 }; }
    return B;
  }
  /** Push a circle out of every solid. Calls hit(nx, nz) once per contact. */
  collide(p, r, y, tall, hit) {
    const B = this.edgeAt(p, r);
    if (p.x < B.x0 + r) { p.x = B.x0 + r; hit(1, 0); } else if (p.x > B.x1 - r) { p.x = B.x1 - r; hit(-1, 0); }
    if (p.z < B.z0 + r) { p.z = B.z0 + r; hit(0, 1); } else if (p.z > B.z1 - r) { p.z = B.z1 - r; hit(0, -1); }
    for (const o of this.near(p.x, p.z)) {
      const cx = clamp(p.x, o.x0, o.x1), cz = clamp(p.z, o.z0, o.z1), dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      const top = this.topOf(o, cx, cz);
      if (top <= y + STEP_UP || (o.floating && y + tall < o.y0)) continue;
      if (d2 > 1e-6) {
        const d = Math.sqrt(d2), nx = dx / d, nz = dz / d;
        p.x = cx + nx * r; p.z = cz + nz * r; hit(nx, nz);
      } else {                                            // centre inside: leave by the nearest face
        const s = [[p.x - o.x0, -1, 0], [o.x1 - p.x, 1, 0], [p.z - o.z0, 0, -1], [o.z1 - p.z, 0, 1]].sort((a, b) => a[0] - b[0])[0];
        p.x += s[1] * (s[0] + r); p.z += s[2] * (s[0] + r); hit(s[1], s[2]);
      }
    }
  }
  /** Share of the line a to b that is clear of buildings, for the camera. */
  clear(ax, ay, az, bx, by, bz) {
    const n = 12;
    for (let i = 1; i <= n; i++) {
      const t = i / n, x = lerp(ax, bx, t), y = lerp(ay, by, t), z = lerp(az, bz, t);
      for (const o of this.near(x, z)) if (!o.ramp && x > o.x0 - 0.5 && x < o.x1 + 0.5 && z > o.z0 - 0.5 && z < o.z1 + 0.5 && y > o.y0 && y < o.y1 + 0.4) return (i - 1) / n;
    }
    return 1;
  }

  /** Which sides of a box stand on a sidewalk: [west, east, north, south], 1 or 0. For drawing shop fronts only. */
  faces(o) {
    if (o.quiet) return [0, 0, 0, 0];                     // somebody's home
    const on = (v, side, roads) => (o.kind === 'building' && !o.floating && !this.boxes.some((b) => b !== o && b.x0 < o.x0 && b.x1 > o.x1 && b.z0 < o.z0 && b.z1 > o.z1) && roads.some((r) => Math.abs(r.at + side * (r.width / 2 + WALK) - v) < 0.6) ? 1 : 0);
    return [on(o.x0, 1, this.X), on(o.x1, -1, this.X), on(o.z0, 1, this.Z), on(o.z1, -1, this.Z)];
  }

  // ---- block fill ----
  blockRect(i, j) {
    return { x0: this.X[i].at + this.X[i].width / 2, x1: this.X[i + 1].at - this.X[i + 1].width / 2, z0: this.Z[j].at + this.Z[j].width / 2, z1: this.Z[j + 1].at - this.Z[j + 1].width / 2 };
  }
  /** Block use, from content `city.blocks[row][column]` if given, else picked from the slope and the distance to downtown. */
  blockKind(i, j) {
    const own = this.owned.get(`${i},${j}`); if (own) return own.kind;
    const set = this.def.blocks?.[j]?.[i]; if (set) return set;
    if (this.theme === 'desert') return this.desertKind(i, j);
    if (this.theme === 'neon') return this.neonKind(i, j);
    if (this.theme === 'tokyo') return this.tokyoKind(i, j);
    const R = this.rand, c = [this.H[j][i], this.H[j][i + 1], this.H[j + 1][i], this.H[j + 1][i + 1]], drop = Math.max(...c) - Math.min(...c);
    const b = this.blockRect(i, j), cut = this.blocksShortcut(b.x0, b.x1, b.z0, b.z1), r = R();
    if (cut) return 'mid';
    if (drop <= 9 && r < 0.6) return 'deck';
    if (r < 0.13) return 'park';
    if (r < 0.21) return 'plaza';
    if (r < 0.28) return 'lot';
    if (r < 0.34) return 'passage';
    const nx = this.X.length - 1, nz = this.Z.length - 1, d = Math.hypot((i + 0.5) / nx - 0.5, (j + 0.5) / nz - 0.45);
    return d < 0.24 ? 'tower' : d < 0.42 ? 'mid' : R() < 0.5 ? 'mid' : 'low';
  }
  block(i, j) {
    const b = this.blockRect(i, j), R = this.rand, kind = this.blockKind(i, j);
    const x0 = b.x0 + WALK, x1 = b.x1 - WALK, z0 = b.z0 + WALK, z1 = b.z1 - WALK, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
    const tree = (x, z) => this.trees.push({ x, z, s: R.range(0.9, 1.5) });
    (this.kinds ||= []).push({ i, j, kind });
    if (this.owned.has(`${i},${j}`)) { this.fillOwned(this.owned.get(`${i},${j}`), { x0, x1, z0, z1 }, i, tree); return; }
    const tall = this.heights[kind];
    for (const l of this.landmarks) if (l.i === i && l.j === j) { const d = l.kind === 'shrine' ? l.z1 - l.z0 : 0, a = l.sz < 0 ? 0.02 : 0.42; if (d) this.addBox(l.x0 + 2, l.x1 - 2, l.z0 + d * a, l.z0 + d * (a + 0.56), l.h, 'landmark'); else this.addBox(l.x0, l.x1, l.z0, l.z1, l.h, 'landmark'); }   // a shrine's forecourt stays open
    if (this.theme === 'tokyo' && this.tokyoBlock(kind, i, j, { x0, x1, z0, z1, mx, mz }, R, tree)) return;
    if (this.theme === 'neon' && this.neonBlock(kind, i, { x0, x1, z0, z1, mx, mz, w, d }, R, tree)) return;
    if (!this.sea && this.desertBlock(kind, { x0, x1, z0, z1, mx, mz, w, d }, R, tree)) return;
    if (tall) {                                           // lots with drivable alleys between
      const n = kind === 'tower' ? 3 : 4, gap = 9, lw = (w - gap * (n - 1)) / n, ld = (d - gap * (n - 1)) / n;
      for (let a = 0; a < n; a++) for (let c = 0; c < n; c++) {
        const bx = x0 + a * (lw + gap), bz = z0 + c * (ld + gap), h = R.range(...tall);
        this.addBuilding(bx, bx + lw, bz, bz + ld, h);
        if (h > 40 && R() < 0.7) { const o = [bx + lw * 0.22, bx + lw * 0.78, bz + ld * 0.22, bz + ld * 0.78], tone = R(); if (!this.blocksShortcut(...o)) this.addBox(...o, h * 1.25, 'building', tone); }
      }
    } else if (kind === 'rows') {                         // narrow houses shoulder to shoulder, each at the height of its own bit of hill, and gardens behind
      const D = 15, GAP = 6, put = (a, b, c, e, front) => { const h = R.range(8, 13), tone = R(), home = R() < 0.82; if (this.blocksShortcut(a, b, c, e)) return; const o = this.addBox(a, b, c, e, h, 'building', tone); if (home) Object.assign(o, { quiet: true, row: front }); };
      const split = (a, b, use) => { const n = Math.round((b - a) / 9.6), s = (b - a) / n; for (let k = 0; k < n; k++) use(a + k * s, a + (k + 1) * s - 0.15); };
      for (const [a, b] of [[x0, mx - GAP], [mx + GAP, x1]]) split(a, b, (s, e) => { put(s, e, z0, z0 + D, 'n'); put(s, e, z1 - D, z1, 's'); });
      for (const [a, b] of [[z0 + D + 1, mz - GAP], [mz + GAP, z1 - D - 1]]) split(a, b, (s, e) => { put(x0, x0 + D, s, e, 'w'); put(x1 - D, x1, s, e, 'e'); });
      for (let k = 0; k < 22; k++) { const x = R.range(x0 + D + 4, x1 - D - 4), z = R.range(z0 + D + 4, z1 - D - 4); if (Math.abs(x - mx) > 8 && Math.abs(z - mz) > 8 && !this.blocksShortcut(x - 1, x + 1, z - 1, z + 1)) tree(x, z); }
    } else if (kind === 'park') {
      for (let k = 0; k < 46; k++) { const x = R.range(x0, x1), z = R.range(z0, z1); if (Math.abs(x - mx) > 10 && Math.abs(z - mz) > 10) tree(x, z); }
      this.addRamp({ x: mx, z: mz, dir: R.pick(['n', 's', 'e', 'w']), width: 10, length: 14, height: 3 });
    } else if (kind === 'plaza') {
      this.addBox(mx - 5, mx + 5, mz - 5, mz + 5, 14, 'monument', R());
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const cx = mx + sx * w * 0.36, cz = mz + sz * d * 0.36;
        this.addBox(cx - 16, cx + 16, cz - 16, cz + 16, R.range(6, 14), 'building', R());
        for (const o of [18, 26]) { tree(mx + sx * o, mz + sz * 12); tree(mx + sx * 12, mz + sz * o); }
      }
    } else if (kind === 'deck') {                         // roof parking: a ramp up, and a launch off the far side
      const deck = this.addBox(x0 + 44, x1 - 24, z0 + 14, z1 - 14, 5, 'deck', R()), e = x1 - 24;
      this.addRamp({ x: x0 + 24, z: mz, dir: 'e', width: 14, length: 40, top: deck.y1 });
      this.ramps.push(this.addSolid({ ramp: true, dx: 1, dz: 0, x0: e - 12, x1: e, z0: mz - 6, z1: mz + 6, y0: deck.y1, y1: deck.y1 + 2.2 }));
      for (const s of [-1, 1]) for (let k = 0; k < 9; k++) if (R() < 0.75) this.parked.push({ x: x0 + 54 + k * 7, z: mz + s * (d / 2 - 19), yaw: s > 0 ? 0 : Math.PI, y: deck.y1 });
    } else if (kind === 'passage') {                      // mall with a drive-through under bridges
      this.addBox(x0, x1, z0, mz - 9, 13, 'building', 0.9); this.addBox(x0, x1, mz + 9, z1, 13, 'building', 0.9);
      for (const f of [0.25, 0.75]) this.addBox(x0 + w * f - 10, x0 + w * f + 10, mz - 9, mz + 9, 13, 'bridge', 0.5, 7);
    } else if (kind === 'lot') {
      for (let k = 1; k < Math.floor(w / 5) - 1; k++) for (const s of [-0.36, -0.12, 0.12, 0.36]) if (R() < (this.theme === 'desert' ? 0.2 : 0.6)) this.parked.push({ x: x0 + 2 + k * 5, z: mz + s * d, yaw: s > 0 ? 0 : Math.PI });
      this.addBox(x0, x0 + 12, z0, z0 + 12, 6, 'building', R());
    }
  }

  // ---- desert blocks: low, open in the middle, homes and fields further out ----
  /** The corner of a block beside each destination that has a landmark. Kept clear of everything else. */
  placeLandmarks(destinations, kinds) {
    const out = [], o = this.X[0].width / 2 + WALK, S = { water: [9, 9, 3], mission: [20, 26, 9], court: [24, 24, 11], windmill: [16, 12, 6], diner: [22, 12, 4.4], wheel: [74, 18, 1.6], chapel: [15, 22, 7], fountain: [44, 44, 0.7], shrine: [30, 40, 7], mast: [30, 30, 9], arcade: [34, 26, 27] };
    for (const d of destinations) {
      if (isKind(d.landmark)) continue; const kind = landmarkOf(d), node = this.nodes.find((n) => n.x === d.x && n.z === d.z); if (!kind || !node || !kinds.includes(kind)) continue;
      const sx = node.i === this.X.length - 1 ? -1 : 1, sz = node.j === 0 ? 1 : -1, [w, l, h] = S[kind], a = d.x + sx * (o + 3), b = d.z + sz * (o + 3);
      const r = { kind, i: node.i - (sx < 0 ? 1 : 0), j: node.j - (sz < 0 ? 1 : 0), x0: Math.min(a, a + sx * w), x1: Math.max(a, a + sx * w), z0: Math.min(b, b + sz * l), z1: Math.max(b, b + sz * l), sx, sz, h };
      if (!this.blocksShortcut(r.x0, r.x1, r.z0, r.z1) && !this.owned.has(`${r.i},${r.j}`)) out.push(r);
    }
    return out;
  }
  desertKind(i, j) {
    const R = this.rand, r = R(), nx = this.X.length - 1, nz = this.Z.length - 1, d = Math.hypot((i + 0.5) / nx - 0.5, (j + 0.5) / nz - 0.5), b = this.blockRect(i, j), H = this.H, c = [H[j][i], H[j][i + 1], H[j + 1][i], H[j + 1][i + 1]];
    if (this.blocksShortcut(b.x0, b.x1, b.z0, b.z1) || this.landmarks.some((l) => l.i === i && l.j === j)) return d < 0.36 ? (r < 0.5 ? 'mid' : 'low') : r < 0.35 ? 'low' : 'homes';
    if (r < 0.09 && Math.max(...c) - Math.min(...c) <= 9) return 'deck';
    if (d < 0.2) return r < 0.2 ? 'plaza' : r < 0.6 ? 'tower' : 'mid';
    if (d < 0.36) return r < 0.2 ? 'park' : r < 0.28 ? 'lot' : r < 0.6 ? 'mid' : 'low';
    return r < 0.22 ? 'park' : r < 0.34 ? 'low' : r < 0.55 ? 'farm' : 'homes';
  }
  /** @returns true if it filled the block */
  desertBlock(kind, { x0, x1, z0, z1, mx, mz, w, d }, R, tree) {
    const free = (a, b, c, e, gap = 4) => !this.blocksShortcut(a, b, c, e) && !this.landmarks.some((l) => a < l.x1 + gap && b > l.x0 - gap && c < l.z1 + gap && e > l.z0 - gap);
    if (this.heights[kind]) {                             // shops round the edge, alleys between them, an open yard behind
      const n = kind === 'tower' ? 5 : 6, gap = 9, lw = (w - gap * (n - 1)) / n, ld = (d - gap * (n - 1)) / n;
      for (let a = 0; a < n; a++) for (let c = 0; c < n; c++) {
        const h = R.range(...this.heights[kind]), tone = R(), edge = a === 0 || c === 0 || a === n - 1 || c === n - 1, bx = x0 + a * (lw + gap), bz = z0 + c * (ld + gap);
        if (edge && free(bx, bx + lw, bz, bz + ld)) this.addBox(bx, bx + lw, bz, bz + ld, h, 'building', tone); else if (!edge && free(bx, bx + lw, bz, bz + ld)) { if (tone < 0.75) tree(bx + lw * tone, bz + ld * (0.2 + tone * 0.8)); if (tone > 0.45) tree(bx + lw * (1.2 - tone), bz + ld * (1.3 - tone)); }
      }
      return true;
    }
    if (kind === 'homes') {                               // set back from the street, a yard each
      const n = 5, s = w / n, t = d / n;
      for (let a = 0; a < n; a++) for (let c = 0; c < n; c++) {
        const hw = R.range(6, 8), hd = R.range(4.5, 6), tone = R(), turn = R() < 0.5, [p, q] = turn ? [hd, hw] : [hw, hd], cx = x0 + (a + 0.5) * s + R.range(-2, 2), cz = z0 + (c + 0.5) * t + R.range(-2, 2), yard = R();
        if ((a === 2 && c === 2) || !free(cx - p, cx + p, cz - q, cz + q)) continue;
        this.addBox(cx - p, cx + p, cz - q, cz + q, 3.3, 'home', tone); if (yard < 0.5) tree(cx + p + 3.5, cz + q + 3); if (yard > 0.92) this.parked.push({ x: cx - p - 3, z: cz, yaw: yard > 0.96 ? 0 : Math.PI });
      }
      return true;
    }
    if (kind === 'farm') {                                // open rows to drive across, and a barn
      const bx = R() < 0.5 ? x0 + 26 : x1 - 26, bz = R() < 0.5 ? z0 + 24 : z1 - 24, tone = R(); if (free(bx - 8, bx + 8, bz - 11, bz + 11)) this.addBox(bx - 8, bx + 8, bz - 11, bz + 11, 6.5, 'barn', tone);
      return true;
    }
    if (kind === 'park') {                                // left as it was found
      for (let k = 0; k < 34; k++) { const x = R.range(x0, x1), z = R.range(z0, z1); if ((Math.abs(x - mx) > 11 || Math.abs(z - mz) > 11) && free(x - 1, x + 1, z - 1, z + 1)) tree(x, z); }
      this.addRamp({ x: mx, z: mz, dir: R.pick(['n', 's', 'e', 'w']), width: 10, length: 14, height: 3 }); return true;
    }
    return false;
  }

  // ---- neon blocks: one boulevard of resorts, ordinary night-time blocks behind it ----
  /** The boulevard: the inner north-south road with the most destinations on it, nearest the middle if several have as many. */
  findStrip(destinations) {
    const mid = (this.X.length - 1) / 2; let best = -1, most = -1;
    this.X.forEach((r, i) => { if (i === 0 || i === this.X.length - 1) return; const n = destinations.filter((d) => d.x === r.at).length - Math.abs(i - mid) / 100; if (n > most) { most = n; best = i; } });
    return best;
  }
  neonKind(i, j) {
    const r = this.rand(), nx = this.X.length - 1, nz = this.Z.length - 1, d = Math.hypot((i + 0.5) / nx - 0.5, ((j + 0.5) / nz - 0.5) * 0.7), b = this.blockRect(i, j), own = this.landmarks.filter((l) => l.i === i && l.j === j), H = this.H, c = [H[j][i], H[j][i + 1], H[j + 1][i], H[j + 1][i + 1]];
    if (this.blocksShortcut(b.x0, b.x1, b.z0, b.z1)) return d < 0.3 ? 'mid' : 'low';
    if (own.some((l) => l.kind === 'wheel' || l.kind === 'fountain')) return 'garden';
    if (!own.length && (i === this.strip - 1 || i === this.strip)) return 'resort';
    if (own.length) return 'low';
    if (r < 0.12 && Math.max(...c) - Math.min(...c) <= 9) return 'deck';
    if (d < 0.28) return r < 0.5 ? 'tower' : r < 0.9 ? 'mid' : 'lot';
    return r < 0.34 ? 'mid' : r < 0.56 ? 'motel' : r < 0.74 ? 'low' : r < 0.8 ? 'lot' : r < 0.88 ? 'park' : 'homes';
  }
  /** @returns true if it filled the block. Resorts and motels also leave a record of their parts for neon.js to light. */
  neonBlock(kind, i, { x0, x1, z0, z1, mx, mz, w, d }, R, tree) {
    if (kind === 'garden') {                              // open ground round a wheel or a fountain
      for (let k = 0; k < 40; k++) { const x = R.range(x0, x1), z = R.range(z0, z1); if (!this.landmarks.some((l) => x > l.x0 - 5 && x < l.x1 + 5 && z > l.z0 - 5 && z < l.z1 + 5)) tree(x, z); }
      return true;
    }
    if (kind === 'motel') {                               // two floors round a parking court, open to the south
      const h = 6.4, t = 13, m = 12, r = { x: mx, z: z1 - 6, tone: R(), wings: [] }, put = (a, b, c, e) => r.wings.push(this.addBox(a, b, c, e, h, 'motel', r.tone));
      put(x0 + m, x1 - m, z0 + m, z0 + m + t); put(x0 + m, x0 + m + t, z0 + m + t, z1 - 34); put(x1 - m - t, x1 - m, z0 + m + t, z1 - 34);
      for (let k = 0; k < 18; k++) if (R() < 0.45) this.parked.push({ x: x0 + 34 + k * 5, z: z0 + m + t + 6, yaw: Math.PI }); for (let k = 0; k < 5; k++) tree(mx + (k - 2) * 9, mz + R.range(-4, 4));
      this.motels.push(r); return true;
    }
    if (kind !== 'resort') return false;
    // u runs from the boulevard's sidewalk into the block. Forecourt, then a low casino hall, then towers, then a yard and shops on the street behind.
    const west = i < this.strip, box = (u0, u1, a, b, h, k, tone, under) => { const p = west ? x1 - u0 : x0 + u0, q = west ? x1 - u1 : x0 + u1; return this.addBox(Math.min(p, q), Math.max(p, q), z0 + a, z0 + b, h, k, tone, under); };
    const tone = R(), style = Math.floor(R() * 4), tall = R.range(58, 96), hall = R.range(11, 15), flip = R() < 0.5, at = (a, b) => (flip ? [d - b, d - a] : [a, b]), towers = [], up = (u0, u1, a, b, h) => towers.push(box(u0, u1, ...at(a, b), h, 'hotel', tone));
    const r = { west, tone, style, front: west ? x1 - 30 : x0 + 30, hall: box(30, 80, 10, d - 10, hall, 'hall', tone), towers, canopy: box(9, 30, d / 2 - 19, d / 2 + 19, 6.6, 'canopy', tone, 5.4), sign: { x: west ? x1 - 6 : x0 + 6, z: flip ? z0 + 22 : z1 - 22 }, z: mz };
    if (style === 0) up(56, 78, 22, d - 22, tall); else if (style === 1) { up(48, 78, 20, 52, tall * 1.12); up(48, 78, d - 52, d - 20, tall * 0.9); }
    else if (style === 2) { up(52, 74, 16, 56, tall * 1.15); up(58, 80, 56, 98, tall * 0.88); up(64, 86, 98, d - 16, tall * 0.62); } else { up(58, 78, 18, d - 18, tall * 0.8); up(42, 94, d / 2 - 13, d / 2 + 13, tall * 1.1); }
    box(0, 17, ...at(0, 34), R.range(6, 9), 'building', R()); for (let k = 0; k < 4; k++) box(w - 22, w, 3 + k * 38, 35 + k * 38, R.range(6, 15), 'building', R());
    this.addSolid(Object.assign(r.sign, { x0: r.sign.x - 1.1, x1: r.sign.x + 1.1, z0: r.sign.z - 2.6, z1: r.sign.z + 2.6, y0: this.height(r.sign.x, r.sign.z) - 1, y1: this.height(r.sign.x, r.sign.z) + 24, kind: 'pylon' }));
    const yard = west ? x0 + 36 : x1 - 36; for (let k = 0; k < 24; k++) if (R() < 0.55) this.parked.push({ x: yard, z: z0 + 14 + k * 5.4, yaw: west ? Math.PI / 2 : -Math.PI / 2 }); for (let k = 0; k < 6; k++) tree(west ? x1 - 23 : x0 + 23, z0 + 8 + k * 9 + (k > 2 ? d - 61 : 0));
    this.resorts.push(r); return true;
  }

  // ---- tokyo blocks: narrow buildings shoulder to shoulder round the edge, lanes through the middle ----
  /** An elevated railway over the middle of one column of blocks, clear of every crossing, stop and shortcut.
   * @returns {{i, x, half, legs}} or null if no column will do. Only its legs are solid; the deck is well above any jump. */
  layRail() {
    const n = this.X.length - 1, free = (i) => i >= 0 && i < n && ![...this.owned.keys()].some((k) => +k.split(',')[0] === i) && !this.shortcuts.some((s) => { const m = (this.X[i].at + this.X[i + 1].at) / 2; return (s.from.x - m) * (s.to.x - m) < 0; });
    const i = [this.strip + 1, this.strip - 2, this.strip + 2, this.strip - 3].find(free); if (i === undefined) return null;
    const x = (this.X[i].at + this.X[i + 1].at) / 2, legs = [], half = 5;
    for (let j = 0; j < this.Z.length - 1; j++) {
      const b = this.blockRect(i, j), L = b.z1 - b.z0; if (L < 40) return null;
      for (let k = 0; k < 7; k++) for (const s of [-1, 1]) legs.push([x + s * (half + 0.6), b.z0 + 8 + ((L - 16) * k) / 6]);
    }
    for (const [a, c] of legs) { const y = this.height(a, c); this.addSolid({ x0: a - 0.6, x1: a + 0.6, z0: c - 0.6, z1: c + 0.6, y0: y - 1, y1: y + 9, kind: 'leg' }); }
    return { i, x, half, legs };
  }
  tokyoKind(i, j) {
    const r = this.rand(), nx = this.X.length - 1, nz = this.Z.length - 1, south = (j + 0.5) / nz, d = Math.hypot((i + 0.5) / nx - 0.5, ((j + 0.5) / nz - 0.5) * 0.7), b = this.blockRect(i, j), own = this.landmarks.filter((l) => l.i === i && l.j === j), H = this.H, c = [H[j][i], H[j][i + 1], H[j + 1][i], H[j + 1][i + 1]];
    if (own.some((l) => l.kind === 'shrine' || l.kind === 'mast')) return 'garden';
    const main = south < 0.62 ? 'denki' : 'ginza'; if (i === this.strip - 1 || i === this.strip) return main;
    if (this.rail?.i === i) return r < 0.3 ? 'tower' : r < 0.6 ? main : 'mid';
    if (this.blocksShortcut(b.x0, b.x1, b.z0, b.z1)) return 'mid';
    if (r < 0.1 && !own.length && Math.max(...c) - Math.min(...c) <= 9) return 'deck';
    if (d < 0.32) return r < 0.42 ? 'tower' : r < 0.76 ? main : 'yokocho';
    return r < 0.52 ? 'mid' : r < 0.7 ? 'yokocho' : r < 0.86 ? 'tower' : r < 0.95 ? 'garden' : 'lot';
  }
  /** @returns true if it filled the block. Lanes to hang lanterns over are left in `alleys`. */
  tokyoBlock(kind, i, j, { x0, x1, z0, z1, mx, mz }, R, tree) {
    const free = (a, b, c, e, gap = 4) => !this.blocksShortcut(a, b, c, e) && !this.landmarks.some((l) => a < l.x1 + gap && b > l.x0 - gap && c < l.z1 + gap && e > l.z0 - gap);
    const put = (a, b, c, e, h, tone) => (free(a, b, c, e) ? this.addBox(a, b, c, e, h, 'building', tone) : null), rail = this.rail?.i === i, ALLEY = rail ? 8 : 5.5;
    /** Uneven widths from a to b. `use(from, to)` gets each. */
    const split = (a, b, [lo, hi], use) => { for (let s = a; s < b - 1;) { let w = R.range(lo, hi); if (b - s - w < lo) w = b - s; use(s, s + w); s += w + 0.4; } };
    if (kind === 'garden') {
      for (let k = 0; k < 60; k++) { const x = R.range(x0, x1), z = R.range(z0, z1), s = R(); if (Math.abs(x - mx) > 7 && Math.abs(z - mz) > 7 && free(x - 1, x + 1, z - 1, z + 1)) this.trees.push({ x, z, s: 0.9 + s * 0.6, blossom: s < 0.4 }); }
      return true;
    }
    if (kind === 'yokocho') {                             // two-storey bars in rows, a lane of lanterns between each pair
      const rows = 6, lane = 8.5, D = (z1 - z0 - lane * (rows - 1)) / rows;
      for (let k = 0; k < rows; k++) {
        const c = z0 + k * (D + lane);
        for (const [a, b] of [[x0, mx - 5], [mx + 5, x1]]) split(a, b, [9, 16], (s, e) => { const o = put(s, e, c, c + D, R.range(5.4, 9.5), R()); if (o) o.fronts = [s === x0 ? 1 : 0, e > x1 - 0.1 ? 1 : 0, 1, 1]; });
        if (k < rows - 1) this.alleys.push({ x0, x1, z0: c + D, z1: c + D + lane });
      }
      return true;
    }
    const plan = { denki: { w: [11, 21], h: [20, 50], d: 20, in: [28, 58] }, ginza: { w: [22, 38], h: [26, 46], d: 24, in: [30, 52] }, mid: { w: [12, 22], h: [12, 32], d: 18, in: [14, 38] }, tower: { w: [26, 42], h: [30, 58], d: 24, in: [74, 126] } }[kind]; if (!plan) return false;
    const { d: D } = plan, tall = () => R.range(...plan.h);
    for (const [c, e] of [[z0, z0 + D], [z1 - D, z1]]) for (const [a, b] of [[x0, mx - ALLEY], [mx + ALLEY, x1]]) split(a, b, plan.w, (s, t) => put(s, t, c, e, tall(), R()));
    for (const [a, b] of [[x0, x0 + D], [x1 - D, x1]]) for (const [c, e] of [[z0 + D + 0.4, mz - 5.5], [mz + 5.5, z1 - D - 0.4]]) split(c, e, plan.w, (s, t) => put(a, b, s, t, tall(), R()));
    const g = 9, hx = (x1 - x0) / 2 - D - g, hz = (z1 - z0) / 2 - D - g;   // four more in the yard, with a lane all round and a cross through the middle
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const a = mx + sx * ALLEY, b = mx + sx * hx, c = mz + sz * 5.5, e = mz + sz * hz, h = R.range(...plan.in), tone = R(), o = [Math.min(a, b), Math.max(a, b), Math.min(c, e), Math.max(c, e)];
      if (put(...o, h, tone) && h > 70) this.addBox(o[0] + 6, o[1] - 6, o[2] + 6, o[3] - 6, h * 1.14, 'building', tone);
    }
    return true;
  }

  // ---- roads ----
  buildGraph() {
    const nx = this.X.length, nz = this.Z.length;
    this.nodes = [];
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) this.nodes.push({ id: j * nx + i, i, j, x: this.X[i].at, z: this.Z[j].at, y: this.H[j][i], links: [] });
    const link = (a, b, width) => { const len = Math.hypot(a.x - b.x, a.z - b.z); a.links.push({ to: b, len, width }); b.links.push({ to: a, len, width }); };
    for (const n of this.nodes) {
      if (n.i < nx - 1) link(n, this.nodes[n.id + 1], this.Z[n.j].width);
      if (n.j < nz - 1) link(n, this.nodes[n.id + nx], this.X[n.i].width);
    }
    this.edges = this.nodes.flatMap((n) => n.links.map((l) => ({ from: n, to: l.to, len: l.len, width: l.width })));
  }

  /** Crossings to pass through between two points, by shortest road distance. */
  route(ax, az, bx, bz) {
    const ends = (x, z) => {                              // the crossings either side of the point on its road
      let best = null;
      for (const e of this.edges) {
        const vx = (e.to.x - e.from.x) / e.len, vz = (e.to.z - e.from.z) / e.len, t = clamp((x - e.from.x) * vx + (z - e.from.z) * vz, 0, e.len);
        const d = Math.hypot(e.from.x + vx * t - x, e.from.z + vz * t - z);
        if (!best || d < best.d - 1e-6) best = { d, e, t };
      }
      return best;
    };
    const A = ends(ax, az), B = ends(bx, bz), same = new Set([A.e.from.id, A.e.to.id]);
    if (same.has(B.e.from.id) && same.has(B.e.to.id)) return { nodes: [], length: Math.hypot(ax - bx, az - bz) };
    const dist = new Map([[A.e.from.id, A.t], [A.e.to.id, A.e.len - A.t]]), prev = new Map(), done = new Set();
    for (;;) {
      let u = -1, ud = Infinity;
      for (const [id, d] of dist) if (!done.has(id) && d < ud) { u = id; ud = d; }
      if (u < 0) break;
      done.add(u);
      for (const l of this.nodes[u].links) { const nd = ud + l.len; if (nd < (dist.get(l.to.id) ?? Infinity)) { dist.set(l.to.id, nd); prev.set(l.to.id, u); } }
    }
    const d1 = (dist.get(B.e.from.id) ?? Infinity) + B.t, d2 = (dist.get(B.e.to.id) ?? Infinity) + B.e.len - B.t;
    const nodes = [];
    for (let id = d1 < d2 ? B.e.from.id : B.e.to.id; id !== undefined; id = prev.get(id)) nodes.unshift(this.nodes[id]);
    return { nodes, length: Math.min(d1, d2) };
  }
}
