// Headline landmarks as data: how much ground each kind takes, what of it is solid, its icon and colour. No Three.js.
// A map asks for one with `destination.landmark: '<kind>'` (docs/CONTENT.md). To add a kind: a row here, and a builder of the same name in landmarkView.js.
//
// Local frame: x to the right and z towards the crossing, metres, origin in the middle of the footprint. `at` is how far the footprint starts from the
// middle of the crossing along x and z; the drop-off zone lies in the corner before it. `solids` are [x0, x1, z0, z1, height] and `pools` [x0, x1, z0, z1].
const ring = (half, h, n, power = 1) => Array.from({ length: n }, (_, k) => { const r = half * (1 - k / n) ** power; return [-r, r, -r, r, (h * (k + 1)) / n]; });
const legs = (r, s, h, z = 0) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => [a * r - s, a * r + s, z + b * r - s, z + b * r + s, h]);

export const KINDS = {
  // Las Vegas
  needle: { size: [54, 46], tall: 152, color: '#ff48ce', solids: [[-26, 26, -22, -2, 13], [-7, 7, 2, 16, 118]], icon: 'M11 2h2v5l3 2v3h-3v10h-2V12H8V9l3-2z' },
  parisTower: { size: [72, 60], tall: 108, color: '#ffc069', solids: [[-35, 35, -30, -10, 15], ...legs(12.5, 2.6, 16, 11)], icon: 'M11 2h2l1 8 5 12h-4a3 3 0 0 0-6 0H5l5-12zM9 12h6v2H9z' },
  fountainLake: { size: [100, 62], tall: 48, color: '#4fd8ff', solids: [[-46, 46, -31, -12, 46]], pools: [[-46, 46, -6, 26]], icon: 'M11 9h2v9h-2zM12 2c3 0 4 3 4 6h-2c0-3-1-4-2-4s-2 1-2 4H8c0-3 1-6 4-6zM3 9c3 0 5 3 5 7H6c0-3-1-5-3-5zM21 9c-3 0-5 3-5 7h2c0-3 1-5 3-5zM2 19h20v3H2z' },
  pyramid: { size: [84, 84], tall: 60, color: '#ffd166', solids: ring(41, 58, 8), icon: 'M12 3 23 21H1zM12 8l-5 10h5z' },
  vegasWheel: { size: [76, 22], tall: 92, color: '#c77dff', solids: [[-37, 37, -9, 9, 1.6]], icon: 'M12 2a8 8 0 0 1 4 15l3 5h-3l-2-4h-4l-2 4H5l3-5a8 8 0 0 1 4-15zm0 3a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm0 3a2 2 0 1 1 0 4 2 2 0 0 1 0-4z' },
  castle: { size: [86, 62], tall: 52, color: '#7aa2ff', solids: [[-34, 34, -30, 2, 22], ...[-36, 36].map((x) => [x - 6, x + 6, 2, 14, 36]), ...[-12, 12].map((x) => [x - 5, x + 5, 8, 18, 30])], icon: 'M2 22V8h3v2h2V8h3v2h4V8h3v2h2V8h3v14h-7v-5a3 3 0 0 0-6 0v5zM5 2l3 4H2zM19 2l3 4h-6z' },
  volcano: { size: [76, 68], tall: 36, color: '#ff7a3c', solids: ring(32, 30, 6, 0.8), icon: 'M9 10h6l7 12H2zM11 8V3h2v5zM7 8 5 4l2-1 2 4zM17 8l2-4-2-1-2 4z' },
  welcomeSign: { size: [34, 12], tall: 30, color: '#ff5d5d', solids: [[-11, -9, -1, 1, 26], [9, 11, -1, 1, 26]], icon: 'M12 1l1.6 3.4L17 5l-2.500 2.400L15 11l-3-1.600L9 11l.5-3.600L7 5l3.400-.6zM3 12h18v6H3zM6 18h2v4H6zM16 18h2v4h-2z' },
  // Tokyo
  redTower: { size: [44, 44], tall: 150, color: '#ff6a4a', solids: [...legs(17, 2.4, 18), [-8, 8, -8, 8, 11]], icon: 'M11 1h2v5l1 2v3l5 11h-3l-1.500-4h-5L8 22H5l5-11V8l1-2zm.500 12-1 3h3l-1-3z' },
  skySpire: { size: [48, 48], tall: 205, color: '#8fd8ff', solids: [[-22, 22, -22, 22, 14], [-9, 9, -9, 9, 150]], icon: 'M11.500 1h1v4l1.500 1v3l-1 1 1.500 12h-5L11 10l-1-1V6l1.500-1zM4 20h4v2H4zM16 20h4v2h-4z' },
  scramble: { size: [62, 44], tall: 58, color: '#33e6ff', solids: [[-30, 30, -21, 21, 46]], icon: 'M3 3h18v11H3zm2 2v7h14V5zM5 17l3-1 3 6H8zM11 16h3l1 6h-3zM17 16l3 1-1 5h-3z' },
  temple: { size: [74, 78], tall: 56, color: '#ff8a5a', solids: [[-34, -14, -36, -16, 44], [-4, 34, -36, -10, 14], [-11, -8, 26, 34, 13], [8, 11, 26, 34, 13]], icon: 'M2 5c6 2 14 2 20 0v3h-2v2h-3v12h-3V10h-4v12H7V10H4V8H2z' },
  robot: { size: [40, 34], tall: 40, color: '#ff5cc0', solids: [[-14, 14, -10, 10, 3], [-9, 9, -5, 5, 34]], icon: 'M11 1h2v3h5v7H6V4h5zM8 6v2h3V6zm5 0v2h3V6zM3 12h18v6h-3v-3h-2v7h-3v-4h-2v4H8v-7H6v3H3z' },
  bayWheel: { size: [70, 22], tall: 88, color: '#7dffd0', solids: [[-34, 34, -9, 9, 1.6]], icon: 'M12 2a8 8 0 0 1 4 15l3 5h-3l-2-4h-4l-2 4H5l3-5a8 8 0 0 1 4-15zm0 3a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm0 3a2 2 0 1 1 0 4 2 2 0 0 1 0-4z' },
  station: { size: [98, 34], tall: 54, color: '#ffb36b', solids: [[-48, 48, -15, 9, 17], [-7, 7, -8, 12, 44]], icon: 'M12 1l5 5v5h5v11h-7v-5h-6v5H2V11h5V6zm0 5a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z' },
  // Florence
  courthouse: { size: [48, 46], tall: 46, color: '#c8643f', solids: [[-22, 22, -21, 15, 18]], icon: 'M11 1h2v2l3 3v4h6v3H2v-3h6V6l3-3zM4 14h3v6H4zM10.500 14h3v6h-3zM17 14h3v6h-3zM2 20h20v2H2z' },
  waterTower: { size: [22, 22], tall: 40, color: '#17a9ad', solids: [...legs(7.5, 0.7, 24), [-1.2, 1.2, -1.2, 1.2, 24]], icon: 'M12 1l7 4v7H5V5zM6 13h2l-1 9H5zM16 13h2l1 9h-2zM11 13h2v9h-2zM7 17h10v1.500H7z' },
  missionChurch: { size: [44, 58], tall: 38, color: '#e8b36a', solids: [[-17, 17, -28, 18, 18], [-20, -11, 14, 23, 28], [11, 20, 14, 23, 28]], icon: 'M11 1h2v2h2v2h-2v3l4 4v10h-3v-4a2 2 0 0 0-4 0v4H7V12l4-4V5H9V3h2zM3 11h3v11H3zM18 11h3v11h-3z' },
  grainSilo: { size: [56, 36], tall: 48, color: '#b9c3c9', solids: [[-26, 10, -8, 8, 32], [10, 22, -9, 9, 44]], icon: 'M3 9a3.500 3.500 0 0 1 7 0v13H3zM10 9a3.500 3.500 0 0 1 6 0v13h-6zM17 4h5v18h-5z' },
  mineHeadframe: { size: [54, 44], tall: 44, color: '#d9803f', solids: [[-24, -4, -19, -3, 11], ...legs(7, 0.9, 30, 4).map(([a, b, c, d, h]) => [a + 10, b + 10, c, d, h])], icon: 'M8 4a4 4 0 0 1 8 0l5 18h-3l-1.500-5h-9L6 22H3zm4-1.500a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3zM9.500 9l-1.200 5h7.400L14.500 9z' },
  desertWindmill: { size: [44, 36], tall: 40, color: '#e2574c', solids: [[-20, -6, -8, 6, 9], ...legs(4.2, 0.6, 26).map(([a, b, c, d, h]) => [a + 10, b + 10, c, d, h])], icon: 'M12 1a6 6 0 0 1 1.500 11.800L16 22h-2.500L12 15l-1.500 7H8l2.500-9.200A6 6 0 0 1 12 1zm0 4.500a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3z' },
  cactusGate: { size: [54, 44], tall: 30, color: '#4f9d5b', solids: [[-19, -15, 14, 18, 24], [15, 19, 14, 18, 24]], icon: 'M10 3a2 2 0 0 1 4 0v11h2V9a1.500 1.500 0 0 1 3 0v8h-5v5h-4v-7H5V7a1.500 1.500 0 0 1 3 0v5h2z' },
  // Kite Bay
  lighthouse: { size: [15, 15], at: [39, 39], tall: 50, color: '#ff5a4e', solids: [[-5, 5, -5, 5, 44]], icon: 'M9 5l3-4 3 4v3h-1l2 14H8l2-14H9zM1 4l6 2v2L1 9zM23 4l-6 2v2l6 1z' },
  pierWheel: { size: [60, 14], at: [40, 42], tall: 64, color: '#ff8fc4', solids: [[-28, 28, -6, 6, 1.6]], icon: 'M12 2a8 8 0 0 1 4 14l1 3h5v3H2v-3h5l1-3a8 8 0 0 1 4-14zm0 3a5 5 0 1 0 0 10 5 5 0 0 0 0-10z' },
  marinaCrane: { size: [30, 74], at: [24, 40], tall: 56, color: '#ffb52e', solids: [...[-9, 9].flatMap((x) => [-9, 9].map((z) => [x - 1.2, x + 1.2, z - 1.2, z + 1.2, 34])), [-12, 12, -35, -23, 8], [-12, 12, 23, 31, 5.4]], icon: 'M4 2h3l14 5v2h-3v5h-3V8L8 6v14h3v2H2v-2h2zM14 15h6v4h-6z' },
  cliffArch: { size: [74, 34], at: [42, 20], tall: 34, color: '#e0a06a', solids: [[-36, -21, -14, 14, 26], [22, 36, -14, 14, 26]], icon: 'M1 22V9l5-6 9 1 7 6v12h-5v-6c0-3-2-5-5-5s-5 2-5 5v6z' },
  boardwalkArch: { size: [54, 18], at: [40, 20], tall: 30, color: '#ff9f43', solids: [[-25, -20, -3, 3, 20], [20, 25, -3, 3, 20]], icon: 'M2 22V12a10 10 0 0 1 20 0v10h-4V12a6 6 0 0 0-12 0v10zM11 9h2v4h-2zM8 11l1.500-1 1.500 3zM16 11l-1.500-1-1.500 3z' },
  aquariumDome: { size: [60, 54], tall: 34, color: '#3cc6d8', solids: [[-24, 24, -26, 14, 13], [-15, 15, -18, 10, 24]], icon: 'M2 15a10 10 0 0 1 20 0v7H2zm5 1c2-3 6-3 8 0l3-2v4l-3-2c-2 3-6 3-8 0z' },
  sewingNeedle: { size: [30, 30], tall: 136, color: '#d96bff', solids: [[-13, 13, -13, 13, 9], [-3, 3, -3, 3, 122]], icon: 'M12 1c2 0 2.500 2 2.500 5L13 22h-2L9.500 6c0-3 .5-5 2.500-5zm0 2.500c-.7 0-.8 1-.8 2.500s.1 2.500.8 2.500.8-1 .8-2.500-.1-2.500-.8-2.500zM15 5c5 0 7 3 4 6s-4 4 1 5v2c-8-1-6-5-3-8 1.500-1.500 0-3-2-3z' },
};
export const isKind = (kind) => typeof kind === 'string' && Object.hasOwn(KINDS, kind);

/** A star, for a kind this build does not know. */
const STAR = 'M12 2l3 7 7 .6-5.400 4.700L18.300 22 12 18l-6.300 4 1.700-7.700L2 9.600 9 9z';
export const iconOf = (kind) => (isKind(kind) ? KINDS[kind].icon : STAR);
export const colorOf = (kind) => (isKind(kind) ? KINDS[kind].color : '#ffcc19');

/** Quarter turns: 0 faces +z, 1 +x, 2 -z, 3 -x. The same sums as rotation.y = turn * PI / 2. */
export const turned = (turn, x, z) => (turn === 1 ? [z, -x] : turn === 2 ? [-x, -z] : turn === 3 ? [-z, x] : [x, z]);
/** A local box [x0, x1, z0, z1] round (cx, cz) as a box in the world. */
export function placed(turn, cx, cz, [a, b, c, d]) { const [p, q] = turned(turn, a, c), [r, s] = turned(turn, b, d); return [cx + Math.min(p, r), cx + Math.max(p, r), cz + Math.min(q, s), cz + Math.max(q, s)]; }

/** Where destination `d` puts its landmark, given the crossing `node` it belongs to and the last column and row. */
export function siteOf(d, node, lastX, lastZ) {
  const kind = KINDS[d.landmark], [w, l] = kind.size, [ox, oz] = kind.at || [26, 39], [sx, sz] = d.corner || [node.i === lastX ? -1 : 1, node.j === 0 ? 1 : -1], turn = d.turn ?? (sz < 0 ? 0 : 2), [W, L] = turn % 2 ? [l, w] : [w, l];
  const a = d.x + sx * ox, b = d.z + sz * oz, x = a + (sx * W) / 2, z = b + (sz * L) / 2;
  return { kind: d.landmark, name: d.name, id: d.id, turn, sx, sz, x, z, x0: x - W / 2, x1: x + W / 2, z0: z - L / 2, z1: z + L / 2, node, drop: d.drop || { x: d.x, z: d.z }, i: node.i - (sx < 0 ? 1 : 0), j: node.j - (sz < 0 ? 1 : 0) };
}
