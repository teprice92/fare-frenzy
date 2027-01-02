// Things to jump off, over, up and into: `city.features` in the content, turned into ramps, roofs, decks and pits. Pure data, no Three.js; featureView.js draws it.
// Each builder gets a frame along the way you drive it: u metres from the road edge into the block, v metres to one side of the middle.
const WAYS = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };

class Frame {
  constructor(city, b, dir) { Object.assign(this, { city, b, dir }); const [dx, dz] = this.way = WAYS[dir]; this.L = dx ? b.x1 - b.x0 : b.z1 - b.z0; this.from = dx ? (dx > 0 ? b.x0 : b.x1) : dz > 0 ? b.z0 : b.z1; this.mid = dx ? (b.z0 + b.z1) / 2 : (b.x0 + b.x1) / 2; }
  at(u, v = 0) { const [dx, dz] = this.way; return dx ? [this.from + dx * u, this.mid + v] : [this.mid + v, this.from + dz * u]; }
  rect(u0, u1, v0, v1) { const [a, c] = this.at(u0, v0), [b, d] = this.at(u1, v1); return { x0: Math.min(a, b), x1: Math.max(a, b), z0: Math.min(c, d), z1: Math.max(c, d) }; }
  ground(u, v = 0) { return this.city.height(...this.at(u, v)); }
  /** Highest ground under a stretch. */
  top(u0, u1, v0 = 0, v1 = 0) { let h = -Infinity; for (let k = 0; k <= 8; k++) for (const v of [v0, v1]) h = Math.max(h, this.ground(u0 + ((u1 - u0) * k) / 8, v)); return h; }
  /** A slope from y0 at u0 to y1 at u1; it may climb either way. `base` is what it stands on, if not the ground. */
  slope(u0, u1, v0, v1, y0, y1, base) { const [dx, dz] = this.way, up = y1 >= y0 ? 1 : -1; return this.city.addSlope(this.rect(u0, u1, v0, v1), dx * up, dz * up, Math.min(y0, y1), Math.max(y0, y1), base); }
  /** The same across the frame, from v0 to v1. */
  cross(u0, u1, v0, v1, y0, y1) { const [dx, dz] = this.way, up = y1 >= y0 === v1 >= v0 ? 1 : -1; return this.city.addSlope(this.rect(u0, u1, v0, v1), dx ? 0 : up, dz ? 0 : up, Math.min(y0, y1), Math.max(y0, y1)); }
  /** Say where a jump is, so that it gets its chevrons, cones and banner. `v` and `width` are the lane it uses. */
  sign(u, v, width, name) { const [x, z] = this.at(u, v), [dx, dz] = this.way; this.city.jumps.push({ x, z, dx, dz, width, name, y: this.city.height(x, z) }); }
}

const BUILD = {
  /** A building site: a kicker over a deep pit. Too slow and you are in it; a ramp at its side leads out. */
  site(F, f, keep) {
    const g = F.ground(40), pit = F.rect(58, 82, -22, 36), [dx] = F.way;
    F.slope(40, 56, -6, 6, g, F.ground(56) + 3.4); F.sign(40, 0, 12, f.name);
    const hole = F.city.addPit({ ...pit, deep: 6, exit: { axis: dx ? 'z' : 'x', at: 'hi', len: 20 }, look: 'earth' });
    keep.push(F.rect(0, F.L, -15, 15), F.rect(50, 92, -40, 44)); F.city.works.push({ kind: 'site', x: F.at(70, -33)[0], z: F.at(70, -33)[1], pit: hole });
    const [x, z] = F.at(70, -33); F.city.addPost(x, z, 1.4, 40);
  },
  /** Three roofs in a row with gaps between them. */
  rooftops(F, f, keep) {
    const roof = (u0, u1, h, tone) => { const y = F.top(u0, u1, -12, 12) + h; F.city.addSlab(F.rect(u0, u1, -12, 12), y, 'roof', { tone }); return y; };
    const a = roof(42, 68, 6, 0.3), b = roof(82, 108, 5.4, 0.6), c = roof(126, 142, 4.6, 0.85);
    F.slope(12, 42, -6, 6, F.ground(12), a); F.sign(12, 0, 12, f.name); F.slope(59, 68, -7, 7, a, a + 1.6, a); F.slope(99, 108, -7, 7, b, b + 1.8, b); F.slope(142, 165, -7, 7, c, F.ground(165));
    keep.push(F.rect(0, F.L, -17, 17));
  },
  /** Round and up the outside of a parking garage, across the roof, and off the edge. */
  corkscrew(F, f, keep) {
    const M = F.L / 2, r = 22, R = 35, g = F.top(M - R, M + R, -R, R), y = (n) => g + 4 * n, slab = (a, b, c, d, n) => F.city.addSlab(F.rect(M + a, M + b, c, d), y(n), 'garage', { tone: 0.5 });
    F.slope(M - r, M + r, r, R, F.ground(M - r, 28), y(1)); slab(r, R, r, R, 1); F.cross(M + r, M + R, r, -r, y(1), y(2)); slab(r, R, -R, -r, 2);
    F.slope(M - r, M + r, -R, -r, y(3), y(2)); slab(-R, -r, -R, 0, 3); slab(-r, r, -r, r, 3); F.slope(M + 6, M + r, -7, 7, y(3), y(3) + 2.8, y(3));
    F.sign(M - r, 28.5, 13, f.name); keep.push(F.rect(M - R - 14, M + R + 4, -R - 5, R + 5), F.rect(M + R, F.L, -16, 16), F.rect(0, M, 14, R + 8));
  },
  /** Up and over the next street. With `gap`, the middle of the bridge is missing. */
  flyover(F, f, keep) {
    const w = 6, y = Math.max(F.top(144, 224, -w, w), F.ground(F.L / 2)) + 7.6, deck = (a, b) => F.city.addSlab(F.rect(a, b, -w, w), y, 'deck', { under: 1.3 }), post = (u) => { for (const v of [-w + 0.8, w - 0.8]) { const [x, z] = F.at(u, v); F.city.addPost(x, z, 0.6, y - 1.3 - F.ground(u, v)); } };
    F.slope(84, 144, -w, w, F.ground(84), y); F.sign(84, 0, 12, f.name); F.slope(224, 284, -w, w, y, F.ground(284));
    if (f.gap) { deck(144, 173); deck(195, 224); F.slope(163, 173, -w, w, y, y + 1.5, y); } else deck(144, 224);
    for (const u of [150, 161, 207, 218]) post(u); keep.push(F.rect(0, F.L, -13, 13));
  },
  /** Water down the middle of a row of blocks, with the streets for bridges. A kicker over it in every block, and one flat crossing. */
  canal(F, f, keep, b, n) {
    const [x0, x1] = [b.x0, b.x1], z = (b.z0 + b.z1) / 2, half = f.half || 8; F.city.addPit({ x0, x1, z0: z - half, z1: z + half, deep: 5, water: 1.5, look: 'stone' });
    const J = new Frame(F.city, b, n % 2 ? 'n' : 's'), u = J.L / 2 - half - 18; J.slope(u, u + 16, -5, 5, J.ground(u), J.ground(u + 16) + 2.7); J.sign(u, 0, 10, f.name); for (const [a, c] of [[27, 37], [0, 5], [x1 - x0 - 5, x1 - x0]]) F.city.addSpan(x0 + a, x0 + c, z - half - 0.5, z + half + 0.5);
    keep.push(J.rect(0, J.L, -13, 13), { x0, x1, z0: z - half - 7, z1: z + half + 7 }, { x0: x0 + 24, x1: x0 + 40, z0: b.z0, z1: b.z1 });
  },
  /** A dry river bed: the same, but you can drive along it and out at either end. */
  wash(F, f, keep, b, n) {
    const z = (b.z0 + b.z1) / 2, half = 10; F.city.addPit({ x0: b.x0 + 6, x1: b.x1 - 6, z0: z - half, z1: z + half, deep: 4, exit: { axis: 'x', at: 'both', len: 26 }, look: 'sand' });
    const J = new Frame(F.city, b, n % 2 ? 'n' : 's'), u = J.L / 2 - half - 18; J.slope(u, u + 16, -5, 5, J.ground(u), J.ground(u + 16) + 2.9); J.sign(u, 0, 10, f.name);
    keep.push(J.rect(0, J.L, -13, 13), { x0: b.x0, x1: b.x1, z0: z - half - 7, z1: z + half + 7 });
  },
};

/** A lip on a crossing in the hills, over the lanes that go the way of `dir`. The tyres hold any street, so this is what makes a crest throw the cab.
 * `edge: 'out'`: the last metres before the street falls away. `'in'`: it carries the climb on a little past where the street goes flat.
 * From behind it is lower than a kerb the cab climbs (STEP_UP), and the street's traffic in that direction stays away, so there is room to land. */
export const LIP = { out: [8, 0.8], in: [16, 0.85] };
function crest(city, f) {
  const n = city.nodes.find((o) => o.i === f.at[0] && o.j === f.at[1]), half = city.X[0].width / 2, F = new Frame(city, { x0: n.x - half, x1: n.x + half, z0: n.z - half, z1: n.z + half }, f.dir), [dx, dz] = F.way, right = dx || -dz, v = [right * 0.8, right * (half - 0.8)].sort((a, b) => a - b), [len, up] = LIP[f.edge];
  const u = f.edge === 'out' ? F.L - len : -len; F.slope(u, u + len, ...v, F.ground(u), n.y + up); F.sign(u, (v[0] + v[1]) / 2, v[1] - v[0], f.name);
  Object.assign(city.jumps.at(-1), { hill: f.edge, gate: { u: f.edge === 'out' ? len + 1.6 : -3, v: -half / 2, half: half + 1.5 } });
  for (const e of city.edges) if (f.edge === 'out' ? e.from === n && Math.sign(e.to.x - n.x) === dx && Math.sign(e.to.z - n.z) === dz : e.to === n && Math.sign(n.x - e.from.x) === dx && Math.sign(n.z - e.from.z) === dz) e.ramp = e.shut = true;
}

/** The great bridge, north from the shore at `column`: an approach with a kicker at the top of the lanes out, a deck under two towers, and a headland to turn round on. */
function bridge(city, f) {
  const B = city.bounds, x = city.X[f.column].at, W = 10, F = new Frame(city, { x0: x - W, x1: x + W, z0: B.z0 - 400, z1: B.z0 + 34 }, 'n'), g = city.height(x, B.z0), y = g + 14, land = g + 5, END = 330, plain = (o) => Object.assign(o, { plain: true });
  city.annexes.push({ side: 'n', x0: x - 62, x1: x + 62, z0: B.z0 - 400, z1: B.z0 + 4 });
  plain(F.slope(0, 78, -W, W, g, y)); F.slope(62, 78, 0.6, W - 1, g + (14 * 62) / 78, y + 1.9, y - 2); F.sign(0, 5, 9, f.name);
  city.addSlab(F.rect(78, 270, -W, W), y, 'bridge', { under: 1.8 }); plain(F.slope(270, END, -W, W, y, land)); city.addSlab(F.rect(END, 432, -58, 58), land, 'headland', { deep: 12 });
  // Parapets, in short pieces so that they follow the slopes.
  const h = (u) => (u < 78 ? g + (14 * u) / 78 : u < 270 ? y : y + ((land - y) * (u - 270)) / (END - 270)), rails = [], wall = (u0, u1, v0, v1, top) => rails.push(city.addSolid({ ...F.rect(u0, u1, v0, v1), y0: top - 3, y1: top, kind: 'rail' }));
  for (let u = 30; u < END; u += 6) for (const s of [-1, 1]) wall(u, u + 6, s * W, s * (W + 0.6), Math.max(h(u), h(u + 6)) + 1.25);
  for (const s of [-1, 1]) { wall(END, 432, s * 58, s * 58.6, land + 1.25); wall(END, END + 0.6, s * W, s * 58, land + 1.25); } wall(431.4, 432, -58, 58, land + 1.25);
  for (const s of [-1, 1]) wall(33.4, 34, s * W, s * 62, g + 1.25);      // and along the shore either side, where the sea is open
  city.works.push({ kind: 'bridge', F, x, W, y, g, land, END, h, rails, towers: [112, 240] });
}

/** A street folded into a hillside. Seven legs of brick between six beds of hedge, and, for anyone in a hurry, a ramp through the middle of every bed. `dir` is downhill, and the block must fall that way only. */
export const ZIG = { start: 14, leg: 11, bed: 10, side: 53, open: 13, cut: 5.5 };
function lombard(F, f, keep) {
  const { start, leg, bed, side, open, cut } = ZIG, { city } = F, N = 6, hedge = (u0, u1, v0, v1, up = 1.1) => { const r = F.rect(u0, u1, v0, v1), g = [F.ground(u0, v0), F.ground(u1, v0), F.ground(u0, v1), F.ground(u1, v1)]; city.beds.push(city.addSolid({ ...r, y0: Math.min(...g) - 1, y1: Math.max(...g) + up, kind: 'hedge' })); };
  for (let k = 0; k < N; k++) {
    const u = start + leg + k * (leg + bed), flip = k % 2 ? 1 : -1, a = side * flip, b = -(side - open) * flip;     // the bed grows from one side and leaves the turn open at the other
    hedge(u, u + bed, Math.min(a, flip * cut), Math.max(a, flip * cut)); hedge(u, u + bed, Math.min(b, -flip * cut), Math.max(b, -flip * cut));
    F.slope(u, u + bed, -cut, cut, F.ground(u), F.ground(u) + 0.35); if (k === 0) F.sign(u, 0, cut * 2, f.name);
  }
  const end = start + leg + N * (leg + bed); for (let u = start; u < end - 1; u += 9) for (const s of [-1, 1]) hedge(u, Math.min(end, u + 9), s > 0 ? side : -side - 1.6, s > 0 ? side + 1.6 : -side);
  // Houses either side, each on its own step.
  for (let u = 8; u < F.L - 18; u += 13) for (const s of [-1, 1]) { const r = F.rect(u, u + 12.6, s > 0 ? side + 5 : -side - 21, s > 0 ? side + 21 : -side - 5), tone = city.rand(); Object.assign(city.addBox(r.x0, r.x1, r.z0, r.z1, 7 + tone * 4, 'building', city.rand()), { quiet: true, row: F.way[0] ? (s > 0 ? 'n' : 's') : s > 0 ? 'w' : 'e' }); }
  keep.push(F.rect(0, F.L, -84, 84)); city.works.push({ kind: 'lombard', F, N, end });
}
BUILD.lombard = lombard;
/** Features that stand on the shore or a crossing rather than in a block. */
const SITES = { pier, bridge, crest };

/** Out to sea from the east shore beside the last crossing: a raised boardwalk down to a pier, a kicker at its end, and a barge to land on, with a kicker home. */
function pier(city, f) {
  const B = city.bounds, z = f.z ?? 772, x = B.x1, g = city.height(x, z), w = 12, F = new Frame(city, { x0: x - 14, x1: x + 200, z0: z - w, z1: z + w }, 'e');
  city.annexes.push({ x0: x - 4, x1: x + 196, z0: z - 34, z1: z + 34 });
  city.addSlab(F.rect(0, 126, -w, w), g + 0.25, 'wood', { deep: 1.2 }); F.slope(106, 126, -w, -1, g + 0.25, g + 3.5, g - 1); F.sign(106, -6.5, 11, f.name);
  city.addSlab(F.rect(152, 200, -w, w), g, 'barge', { deep: 4 }); F.slope(152, 170, 1, w, g + 3.3, g, g - 1);
  const S = new Frame(city, { x0: x - 32, x1: x - 6, z0: z - 156, z1: z - w }, 's'), y = S.top(50, 90) + 3.6; S.slope(20, 50, -5, 5, S.ground(20), y); city.addSlab(S.rect(50, 96, -5, 5), y, 'wood'); S.slope(96, 122, -5, 5, y, S.ground(122)); S.sign(20, 0, 10, 'BOARDWALK');
  city.works.push({ kind: 'pier', x0: x - 14, x1: x + 112, z0: z - w, z1: z + w, y: g });
}

/** Build every feature of the map and claim its blocks: `city.owned` holds, per block, what must stay clear when the rest of it is filled in. */
export function layFeatures(city, list) {
  for (const f of list) {
    if (Object.hasOwn(SITES, f.kind)) { SITES[f.kind](city, f); continue; }
    if (!Object.hasOwn(BUILD, f.kind)) continue;
    const blocks = f.blocks || [f.block], own = blocks.map(([i, j]) => city.own(i, j, 'works'));
    if (f.kind === 'flyover') {
      const rects = blocks.map(([i, j]) => city.blockRect(i, j)), b = { x0: Math.min(...rects.map((r) => r.x0)), x1: Math.max(...rects.map((r) => r.x1)), z0: Math.min(...rects.map((r) => r.z0)), z1: Math.max(...rects.map((r) => r.z1)) }, keep = [];
      BUILD.flyover(new Frame(city, b, f.dir), f, keep); for (const o of own) o.keep.push(...keep);
    } else blocks.forEach(([i, j], n) => { const b = city.blockRect(i, j); BUILD[f.kind](new Frame(city, b, f.dir || 'e'), f, own[n].keep, b, n); });
  }
}
