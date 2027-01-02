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
  sphereArena: { size: [66, 66], tall: 58, color: '#5ce1ff', solids: [[-31, 31, -31, 31, 6], [-21, 21, -21, 21, 48], [-28, 28, -13, 13, 38], [-13, 13, -28, 28, 38]], icon: 'M12 2a9 9 0 0 1 7 14.600V19H5v-2.400A9 9 0 0 1 12 2zm0 4a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm0 2.500a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5zM3 20h18v2H3z' },
  guitarHotel: { size: [90, 46], tall: 88, color: '#ff8b3d', solids: [[-34, 34, -21, -1, 84], [-43, 43, -22, 0, 9]], icon: 'M11 1h2v7c3 0 4 2 3 4-.500 1.500 2 2 2 5.500 0 3.500-3 5.500-6 5.500s-6-2-6-5.500C6 14 8.500 13.500 8 12c-1-2 0-4 3-4zm1 14a2 2 0 1 0 0 4 2 2 0 0 0 0-4z' },
  coasterCasino: { size: [104, 62], tall: 56, color: '#ff3f5e', solids: [[-49, 49, -30, -10, 16], [-34, -18, -28, -14, 34], [20, 36, -28, -14, 40]], icon: 'M12 3a6 6 0 0 1 4.500 10H22v3H2v-3h5.500A6 6 0 0 1 12 3zm0 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM4 17h2v5H4zM11 17h2v5h-2zM18 17h2v5h-2z' },
  gondolaCanal: { size: [98, 64], tall: 60, color: '#46d6b4', solids: [[-46, 46, -31, -12, 20], [30, 42, -14, -8, 20], [22, 32, -16, -6, 48]], pools: [[-44, 44, 0, 18]], icon: 'M2 13c1 5 4 6 10 6s9-1 10-6c-2 2-5 3-10 3S4 15 2 13zM12 3h2v12h-2zM7 7a1.800 1.800 0 1 1 0 .1zM6 9h2v6H6zM2 21h20v1.500H2z' },
  // Tokyo
  redTower: { size: [44, 44], tall: 150, color: '#ff6a4a', solids: [...legs(17, 2.4, 18), [-8, 8, -8, 8, 11]], icon: 'M11 1h2v5l1 2v3l5 11h-3l-1.500-4h-5L8 22H5l5-11V8l1-2zm.500 12-1 3h3l-1-3z' },
  skySpire: { size: [48, 48], tall: 205, color: '#8fd8ff', solids: [[-22, 22, -22, 22, 14], [-9, 9, -9, 9, 150]], icon: 'M11.500 1h1v4l1.500 1v3l-1 1 1.500 12h-5L11 10l-1-1V6l1.500-1zM4 20h4v2H4zM16 20h4v2h-4z' },
  scramble: { size: [62, 44], tall: 58, color: '#33e6ff', solids: [[-30, 30, -21, 21, 46]], icon: 'M3 3h18v11H3zm2 2v7h14V5zM5 17l3-1 3 6H8zM11 16h3l1 6h-3zM17 16l3 1-1 5h-3z' },
  temple: { size: [74, 78], tall: 56, color: '#ff8a5a', solids: [[-34, -14, -36, -16, 44], [-4, 34, -36, -10, 14], [-11, -8, 26, 34, 13], [8, 11, 26, 34, 13]], icon: 'M2 5c6 2 14 2 20 0v3h-2v2h-3v12h-3V10h-4v12H7V10H4V8H2z' },
  robot: { size: [40, 34], tall: 40, color: '#ff5cc0', solids: [[-14, 14, -10, 10, 3], [-9, 9, -5, 5, 34]], icon: 'M11 1h2v3h5v7H6V4h5zM8 6v2h3V6zm5 0v2h3V6zM3 12h18v6h-3v-3h-2v7h-3v-4h-2v4H8v-7H6v3H3z' },
  bayWheel: { size: [70, 22], tall: 88, color: '#7dffd0', solids: [[-34, 34, -9, 9, 1.6]], icon: 'M12 2a8 8 0 0 1 4 15l3 5h-3l-2-4h-4l-2 4H5l3-5a8 8 0 0 1 4-15zm0 3a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm0 3a2 2 0 1 1 0 4 2 2 0 0 1 0-4z' },
  station: { size: [98, 34], tall: 54, color: '#ffb36b', solids: [[-48, 48, -15, 9, 17], [-7, 7, -8, 12, 44]], icon: 'M12 1l5 5v5h5v11h-7v-5h-6v5H2V11h5V6zm0 5a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z' },
  castleKeep: { size: [70, 66], tall: 60, color: '#9fc7ff', solids: [[-26, 26, -31, 13, 14], [-18, 18, -25, 7, 46], [-13, -7, 24, 30, 11], [7, 13, 24, 30, 11]], icon: 'M12 1l5 4-1 1.500h-1V9l5 2-1 2h-2v3l5 2-1 4H3l-1-4 5-2v-3H5l-1-2 5-2V6.500H8L7 5z' },
  fishMarket: { size: [72, 48], tall: 26, color: '#6fe0ff', solids: [[-33, 33, -22, -2, 9], [-14, -10, 14, 18, 14], [10, 14, 14, 18, 14]], icon: 'M2 12c4-6 11-7 15-1l5-4v10l-5-4c-4 6-11 5-15-1zm4-1a1 1 0 1 0 2 0 1 1 0 0 0-2 0z' },
  animeTower: { size: [44, 42], tall: 84, color: '#ff6fd0', solids: [[-19, 19, -19, 15, 50], [-13, 13, -15, 11, 72]], icon: 'M5 1l4 4h6l4-4v9a7 7 0 0 1-14 0zm3 7v2h2V8zm6 0v2h2V8zM8 18h8l2 5H6z' },
  lanternGate: { size: [58, 26], tall: 34, color: '#ff4b3a', solids: [[-19, -12, -6, 6, 22], [12, 19, -6, 6, 22]], icon: 'M1 3c7 2 15 2 22 0v4H1zM3 8h3v14H3zM18 8h3v14h-3zM12 8c3 0 4 2 4 5s-1 5-4 5-4-2-4-5 1-5 4-5z' },
  riverBridge: { size: [92, 44], tall: 30, color: '#ff5f7e', solids: [[-44, -32, -7, 7, 5], [32, 44, -7, 7, 5]], pools: [[-27, 27, -21, 21]], icon: 'M1 14C7 5 17 5 23 14v3h-3c-4-6-12-6-16 0H1zM2 19c3-1.500 4 1.500 7 0s4 1.500 7 0 4 1 6 0v2.500c-2 1-3-1-6 0s-4-1.500-7 0-4-1.500-7 0z' },
  // Florence
  courthouse: { size: [48, 46], tall: 46, color: '#c8643f', solids: [[-22, 22, -21, 15, 18]], icon: 'M11 1h2v2l3 3v4h6v3H2v-3h6V6l3-3zM4 14h3v6H4zM10.500 14h3v6h-3zM17 14h3v6h-3zM2 20h20v2H2z' },
  waterTower: { size: [22, 22], tall: 40, color: '#17a9ad', solids: [...legs(7.5, 0.7, 24), [-1.2, 1.2, -1.2, 1.2, 24]], icon: 'M12 1l7 4v7H5V5zM6 13h2l-1 9H5zM16 13h2l1 9h-2zM11 13h2v9h-2zM7 17h10v1.500H7z' },
  missionChurch: { size: [44, 58], tall: 38, color: '#e8b36a', solids: [[-17, 17, -28, 18, 18], [-20, -11, 14, 23, 28], [11, 20, 14, 23, 28]], icon: 'M11 1h2v2h2v2h-2v3l4 4v10h-3v-4a2 2 0 0 0-4 0v4H7V12l4-4V5H9V3h2zM3 11h3v11H3zM18 11h3v11h-3z' },
  grainSilo: { size: [56, 36], tall: 48, color: '#b9c3c9', solids: [[-26, 10, -8, 8, 32], [10, 22, -9, 9, 44]], icon: 'M3 9a3.500 3.500 0 0 1 7 0v13H3zM10 9a3.500 3.500 0 0 1 6 0v13h-6zM17 4h5v18h-5z' },
  mineHeadframe: { size: [54, 44], tall: 44, color: '#d9803f', solids: [[-24, -4, -19, -3, 11], ...legs(7, 0.9, 30, 4).map(([a, b, c, d, h]) => [a + 10, b + 10, c, d, h])], icon: 'M8 4a4 4 0 0 1 8 0l5 18h-3l-1.500-5h-9L6 22H3zm4-1.500a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3zM9.500 9l-1.200 5h7.400L14.500 9z' },
  desertWindmill: { size: [44, 36], tall: 40, color: '#e2574c', solids: [[-20, -6, -8, 6, 9], ...legs(4.2, 0.6, 26).map(([a, b, c, d, h]) => [a + 10, b + 10, c, d, h])], icon: 'M12 1a6 6 0 0 1 1.500 11.800L16 22h-2.500L12 15l-1.500 7H8l2.500-9.200A6 6 0 0 1 12 1zm0 4.500a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3z' },
  cactusGate: { size: [54, 44], tall: 30, color: '#4f9d5b', solids: [[-19, -15, 14, 18, 24], [15, 19, 14, 18, 24]], icon: 'M10 3a2 2 0 0 1 4 0v11h2V9a1.500 1.500 0 0 1 3 0v8h-5v5h-4v-7H5V7a1.500 1.500 0 0 1 3 0v5h2z' },
  rodeoArena: { size: [88, 66], tall: 30, color: '#d8963a', solids: [[-42, 42, -32, -21, 10], [-42, -31, -21, 20, 10], [31, 42, -21, 20, 10], [-42, -11, 20, 31, 10], [11, 42, 20, 31, 10]], icon: 'M2 3c1 4 3 5 6 5h8c3 0 5-1 6-5 2 5 0 9-5 9.500L15 21h-6l-2-8.500C2 12 0 8 2 3zm7 9v2h2v-2zm4 0v2h2v-2z' },
  railDepot: { size: [96, 48], tall: 28, color: '#a8443a', solids: [[-40, 26, -6, 8, 10], [-46, 40, -21, -14, 6], [34, 44, -4, 6, 20]], icon: 'M4 6h3V2h3v4h4V3h7v3h-1v8h2v3H2v-3h2zm12 1v3h2V7zM6 18a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4z' },
  oldJail: { size: [48, 44], tall: 30, color: '#8d9298', solids: [[-19, 19, -19, 9, 13], [-23, -14, -21, -12, 20], [14, 23, -21, -12, 20]], icon: 'M3 3h18v3H3zM4 7h2v11H4zM9 7h2v11H9zM13.500 7h2v11h-2zM18 7h2v11h-2zM3 19h18v3H3z' },
  operaHouse: { size: [48, 54], tall: 40, color: '#b0395c', solids: [[-20, 20, -25, 17, 22], [-8, 8, 6, 18, 30]], icon: 'M3 2c6 3 12 3 18 0v9c0 6-4 10-9 11-5-1-9-5-9-11zm4 6v2h4V8zm6 0v2h4V8zm-6 5c1 4 9 4 10 0-3 1.500-7 1.500-10 0z' },
  cottonGin: { size: [70, 48], tall: 30, color: '#f1ead9', solids: [[-32, 6, -21, 3, 14], [8, 20, -17, -5, 24], [22, 33, -20, 2, 7]], icon: 'M8 4a4 4 0 0 1 8 0 4 4 0 0 1 2 7 4 4 0 0 1-6 3 4 4 0 0 1-6-3 4 4 0 0 1 2-7zM11 14h2v5l5-3 1 1.600L12 23l-7-5.400L6 16l5 3z' },
  // San Francisco
  gateBridge: { size: [64, 16], at: [36, 34], tall: 46, color: '#ff6a3d', solids: [[-20, -16, -3, 3, 40], [16, 20, -3, 3, 40], [-8, 8, -5, 2, 7]], icon: 'M6 2h2v5c2 3 6 3 8 0V2h2v12h5v3h-5v5h-2v-5H8v5H6v-5H1v-3h5V9C5 11 3 12 1 12.500V11c2-.500 4-2 5-4zM8 10v4h8v-4c-2 2-6 2-8 0z' },
  fineRotunda: { size: [76, 66], tall: 46, color: '#eba66f', solids: [[-13, 13, -27, -1, 34], [-36, -18, -25, -15, 14], [18, 36, -25, -15, 14]], pools: [[-30, 30, 8, 28]], icon: 'M12 1c5 1 8 4 8.500 8H3.500C4 5 7 2 12 1zM2 10h20v2.500H2zM4 13.500h2.500V20H4zM8.500 13.500H11V20H8.500zM13 13.500h2.500V20H13zM17.500 13.500H20V20h-2.500zM2 21h20v2H2z' },
  crabWharf: { size: [70, 18], at: [34, 33], tall: 34, color: '#ff4f3a', solids: [[-31, -8, -8, 1, 8], [8, 31, -8, 1, 8], [-2, 2, -3, 1, 26]], icon: 'M12 8c4 0 7 2.500 7 6s-3 6-7 6-7-2.500-7-6 3-6 7-6zM3 2l2 3 2-3c1.500 3 0 6-2 6.500S1.500 5 3 2zM21 2l-2 3-2-3c-1.500 3 0 6 2 6.500S22.500 5 21 2zM1 13h3v2H1zM20 13h3v2h-3zM2 19l3-1.500.8 1.600-3 1.700zM22 19l-3-1.500-.8 1.600 3 1.700z' },
  prisonRock: { size: [60, 18], at: [34, 33], tall: 30, color: '#9fb7c4', solids: [[-22, 22, -8, 2, 9], [-27, -24, -6, -3, 20]], icon: 'M2 17c1-4 4-5 6-6V7h1V3h2v4h2v3h6v3c2 1 2.500 2.500 3 4zM1 19c3-1.500 4 1.500 7 0s5 1.500 8 0 4 1 7 0v2.500c-3 1-4-1-7 0s-5-1.500-8 0-4-1.500-7 0z' },
  switchbackGarden: { size: [40, 34], tall: 48, color: '#ef6fae', solids: [[-15, 15, -14, 2, 8], [-13, 13, -10, -6, 42]], icon: 'M6 2h10a4 4 0 0 1 0 8H9a1.500 1.500 0 0 0 0 3h7a4.500 4.500 0 0 1 0 9H4v-3h12a1.500 1.500 0 0 0 0-3H9a4.500 4.500 0 0 1 0-9h7a1 1 0 0 0 0-2H6z' },
  hoseTower: { size: [30, 28], tall: 76, color: '#ffe0a8', solids: [[-13, 13, -12, 10, 8], [-6, 6, -7, 5, 66]], icon: 'M8 3h8v2h-1v13h3v4H6v-4h3V5H8zM10.500 7v3h1V7zM12.500 7v3h1V7z' },
  ferryClock: { size: [76, 26], at: [24, 33], tall: 70, color: '#6fd0c0', solids: [[-36, 36, -11, 7, 14], [-5, 5, -7, 3, 58]], icon: 'M11 1h2v3l2 2v9h7v7H2v-7h7V6l2-2zm1 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM4 17v3h2v-3zm4 0v3h2v-3zm6 0v3h2v-3zm4 0v3h2v-3z' },
  jadeGate: { size: [58, 26], tall: 32, color: '#2fbf85', solids: [[-23, -18, -3, 3, 15], [-10, -6, -3, 3, 20], [6, 10, -3, 3, 20], [18, 23, -3, 3, 15]], icon: 'M5 4c5 1 9 1 14 0v3h-2v3h6v3h-2v9h-3v-9h-3v9h-2v-9h-2v9H9v-9H6v9H3v-9H1v-3h6V7H5z' },
  spirePyramid: { size: [48, 48], tall: 176, color: '#f3ecd9', solids: ring(21, 150, 7), icon: 'M11.500 0h1l1.500 9h2v5h-1.200L17 23H7l2.200-9H8V9h2z' },
  turntable: { size: [50, 46], tall: 28, color: '#c9483a', solids: [[-21, -11, -19, -9, 8], [13, 16, -17, -14, 22], [-5, 5, -5, 5, 3.4]], icon: 'M4 6h16v2h-1v7h2v3H3v-3h2V8H4zm3 2v4h3V8zm5 0v4h3V8zM5 20a7 2.500 0 0 0 14 0h-2a5 1.200 0 0 1-10 0zM11 2h2v4h-2z' },
  paintedRow: { size: [80, 26], tall: 24, color: '#ff9ac1', solids: [[-38, 38, -12, 6, 14]], icon: 'M1 10l3.500-5L8 10v12H1zM8.500 10L12 5l3.500 5v12h-7zM16 10l3.500-5 3.500 5v12h-7zM3 12v3h3v-3zM10.500 12v3h3v-3zM18 12v3h3v-3z' },
  crestLookout: { size: [34, 26], tall: 40, color: '#ffc93f', solids: [[-15, 15, -11, 3, 5], [-3, 3, -9, -3, 24]], icon: 'M1 21L14 6l3 3.500V3h6v4h-4v4l4 5v5zM5 2l4 4-1.500 1.500L4 5z' },
  // Kite Bay
  lighthouse: { size: [15, 15], at: [39, 39], tall: 50, color: '#ff5a4e', solids: [[-5, 5, -5, 5, 44]], icon: 'M9 5l3-4 3 4v3h-1l2 14H8l2-14H9zM1 4l6 2v2L1 9zM23 4l-6 2v2l6 1z' },
  pierWheel: { size: [60, 14], at: [40, 42], tall: 64, color: '#ff8fc4', solids: [[-28, 28, -6, 6, 1.6]], icon: 'M12 2a8 8 0 0 1 4 14l1 3h5v3H2v-3h5l1-3a8 8 0 0 1 4-14zm0 3a5 5 0 1 0 0 10 5 5 0 0 0 0-10z' },
  marinaCrane: { size: [30, 74], at: [24, 40], tall: 56, color: '#ffb52e', solids: [...[-9, 9].flatMap((x) => [-9, 9].map((z) => [x - 1.2, x + 1.2, z - 1.2, z + 1.2, 34])), [-12, 12, -35, -23, 8], [-12, 12, 23, 31, 5.4]], icon: 'M4 2h3l14 5v2h-3v5h-3V8L8 6v14h3v2H2v-2h2zM14 15h6v4h-6z' },
  cliffArch: { size: [74, 34], at: [42, 20], tall: 34, color: '#e0a06a', solids: [[-36, -21, -14, 14, 26], [22, 36, -14, 14, 26]], icon: 'M1 22V9l5-6 9 1 7 6v12h-5v-6c0-3-2-5-5-5s-5 2-5 5v6z' },
  boardwalkArch: { size: [54, 18], at: [40, 20], tall: 30, color: '#ff9f43', solids: [[-25, -20, -3, 3, 20], [20, 25, -3, 3, 20]], icon: 'M2 22V12a10 10 0 0 1 20 0v10h-4V12a6 6 0 0 0-12 0v10zM11 9h2v4h-2zM8 11l1.500-1 1.500 3zM16 11l-1.500-1-1.500 3z' },
  aquariumDome: { size: [60, 54], tall: 34, color: '#3cc6d8', solids: [[-24, 24, -26, 14, 13], [-15, 15, -18, 10, 24]], icon: 'M2 15a10 10 0 0 1 20 0v7H2zm5 1c2-3 6-3 8 0l3-2v4l-3-2c-2 3-6 3-8 0z' },
  sewingNeedle: { size: [30, 30], tall: 136, color: '#d96bff', solids: [[-13, 13, -13, 13, 9], [-3, 3, -3, 3, 122]], icon: 'M12 1c2 0 2.500 2 2.500 5L13 22h-2L9.500 6c0-3 .5-5 2.500-5zm0 2.500c-.7 0-.8 1-.8 2.500s.1 2.500.8 2.500.8-1 .8-2.500-.1-2.500-.8-2.500zM15 5c5 0 7 3 4 6s-4 4 1 5v2c-8-1-6-5-3-8 1.500-1.500 0-3-2-3z' },
  surfShacks: { size: [74, 18], at: [34, 33], tall: 24, color: '#ff7f6b', solids: [-29, -14.5, 0, 14.5, 29].map((x) => [x - 5, x + 5, -8, 1, 6]), icon: 'M12 1c4 4 5 8 5 12s-2 8-5 10c-3-2-5-6-5-10S8 5 12 1zm-.700 5v12h1.400V6z' },
  tidePools: { size: [32, 72], at: [22, 33], tall: 24, color: '#8a6bff', solids: [[-9, 9, -12, 6, 14], [-14, 0, 12, 24, 2.4], [2, 14, 20, 32, 1.8], [-10, 6, -34, -20, 2.4]], icon: 'M12 2a6 6 0 0 1 6 6c0 3-1 4-1 6 0 3 5 2 5 5h-3c-2 0-4-1-4.500-3.500L13 22h-2l-1.500-6.500C9 18 7 19 5 19H2c0-3 5-2 5-5 0-2-1-3-1-6a6 6 0 0 1 6-6zM9 7v2h2V7zm4 0v2h2V7z' },
  fogHorn: { size: [18, 24], at: [36, 33], tall: 34, color: '#f4c12f', solids: [[-7, 7, -10, 8, 9], [-4, 4, -8, 0, 20]], icon: 'M2 10h5L20 3v18L7 14v6H4v-6H2zM21 9c2 1 2 5 0 6z' },
  sailMarina: { size: [78, 20], at: [34, 33], tall: 42, color: '#2f9be0', solids: [[-14, 14, -7, 5, 9]], icon: 'M11 1v14H3zM13 4l8 11h-8zM2 17h20l-3 5H5z' },
  boardwalkArcade: { size: [66, 50], tall: 46, color: '#ff5fa2', solids: [[-30, 30, -23, 13, 16], [-6, 6, -14, 0, 26]], icon: 'M12 1a4 4 0 0 1 1.500 7.700V14h-3V8.700A4 4 0 0 1 12 1zM4 14h16v2l2 7H2l2-7zm11 3v2h3v-2z' },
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
