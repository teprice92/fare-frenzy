// Everything that dresses the streets: signals, lamps, trees, awnings, shop signs, cornices, roof kit.
// Looks only. None of it is solid, so the cab drives through poles and trunks instead of being stopped by them.
import * as THREE from 'three';
import { PLANTS, TIMBER } from './desert.js';
import { box, merge, Quads, tint } from './geo.js';
import { hash, THEMES } from './look.js';
import { tubesOf } from './neon.js';
import { TREES } from './tokyo.js';

const C = (h) => new THREE.Color(h), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const place = (mesh, i, x, y, z, yaw = 0, s = 1, sy = s) => mesh.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromAxisAngle(UP, yaw), S.set(s, sy, s)));
const cone = (a, b, h, x, y, z, color, n = 7) => tint(new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z), color);
const leaf = (r, x, y, z, color, n = 0) => tint(new THREE.IcosahedronGeometry(r, n).scale(1, 0.85, 1).translate(x, y, z), color);

function palm() {
  const fronds = [0, 1, 2, 3, 4, 5, 6].flatMap((k) => { const a = k / 7 * Math.PI * 2; return [0, 1].map((n) => tint(new THREE.BoxGeometry(0.62 - n * 0.2, 0.06, 1.7).rotateX(0.05 + n * 0.75).translate(0, 7.55 - n * 0.55, 0.85 + n * 1.35).rotateY(a), n ? '#5aa548' : '#4c953f')); });
  return merge([cone(0.17, 0.3, 7.6, 0, 3.8, 0, '#a98a62', 7), leaf(0.4, 0, 7.4, 0, '#8a6a3c'), ...fronds]);
}

/** Made-up trades and slogans: no real brands. */
const SHOPS = ['NOODLE BAR', 'BOOK NOOK', 'LAUNDROMAT', 'FRESH FISH', 'KITE SHOP', 'DONUTS', 'BARBER', 'OLD RECORDS', 'REPAIRS', 'FLOWERS', 'HARDWARE', 'HOT SLICES', 'COFFEE', 'TAILOR', 'JOKE SHOP', 'PHARMACY', 'DELI', 'BAKERY', 'BICYCLES', 'PET SUPPLY'];
const ADS = [['LATE AGAIN?', 'TAKE A CAB'], ['HOLD ON', 'TO YOUR HAT'], ['EAT MORE', 'NOODLES']];
const BAY_SHOPS = ['SOURDOUGH', 'BOOK NOOK', 'LAUNDROMAT', 'CRAB SHACK', 'KITE SHOP', 'DIM SUM', 'BARBER', 'OLD RECORDS', 'BIKE REPAIRS', 'FLOWERS', 'HARDWARE', 'HOT SLICES', 'COFFEE', 'TAILOR', 'JOKE SHOP', 'PHARMACY', 'BURRITOS', 'BAKERY', 'BRAKE PADS', 'POSTERS'];
const BAY_ADS = [['LATE AGAIN?', 'TAKE A CAB'], ['BRAKES?', 'CHECKED TODAY'], ['IT IS ALL', 'UPHILL']];
const DESERT_SHOPS = ['FEED & SEED', 'SADDLERY', 'COLD DRINKS', 'TAMALES', 'TURQUOISE', 'BOOTS & HATS', 'BARBER', 'OLD RECORDS', 'REPAIRS', 'CACTUS JELLY', 'HARDWARE', 'DRY GOODS', 'COFFEE', 'POTTERY', 'ICE HOUSE', 'PHARMACY', 'ANTIQUES', 'BAKERY', 'ASSAY OFFICE', 'ROCK SHOP'];
const DESERT_ADS = [['LATE AGAIN?', 'TAKE A CAB'], ['HOLD ON', 'TO YOUR HAT'], ['BUT IT IS', 'A DRY HEAT']];

const NEON_SHOPS = ['NOODLE BAR', 'WIG SHOP', 'LAUNDROMAT', 'PAWN', 'MAGIC SUPPLY', 'DONUTS', 'BARBER', 'OLD RECORDS', 'TATTOO', 'FLOWERS', 'TUXEDOS', 'HOT SLICES', 'COFFEE', 'TAILOR', 'JOKE SHOP', 'PHARMACY', 'KARAOKE', 'SEQUINS', 'ARCADE', 'SOUVENIRS'];
const NEON_ADS = [['LATE AGAIN?', 'TAKE A CAB'], ['HOLD ON', 'TO YOUR HAT'], ['OPEN', 'ALL NITE']];

const TOKYO_SHOPS = ['RAMEN', 'ARCADE', 'RADIO PARTS', 'CAMERAS', 'UMBRELLAS', 'KARAOKE', 'COMICS', 'OLD RECORDS', 'CURRY', 'FLOWERS', 'WATCHES', 'TEA HOUSE', 'COFFEE', 'TAILOR', 'TOY ROBOTS', 'PHARMACY', 'NOODLES', 'BAKERY', 'RETRO GAMES', 'PAPER GOODS'];
const TOKYO_ADS = [['LATE AGAIN?', 'TAKE A CAB'], ['MIND THE', 'PUDDLES'], ['LAST TRAIN', 'GONE?']];

export class Street {
  /** @param light the LightMap of a night map, else nothing */
  constructor(city, visual, light) {
    this.city = city; this.v = visual; this.group = new THREE.Group(); this.half = city.X[0].width / 2; this.desert = city.theme === 'desert'; this.night = !!THEMES[city.theme].night; this.dense = city.theme === 'tokyo'; this.light = light; this.open = this.desert || this.night; this.patch = this.open ? 300 : 400; this.far = []; this.names = this.dense ? TOKYO_SHOPS : this.desert ? DESERT_SHOPS : this.night ? NEON_SHOPS : city.theme === 'bay' ? BAY_SHOPS : SHOPS;
    this.lit = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); this.flat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    if (this.night) { light.light(this.lit, 7, false); light.light(this.flat); }
    this.trim(); this.shops(); this.furniture(); this.signals();
  }
  /** Copies of one shape, split into patches of the map so what is out of view costs nothing. */
  many(geo, list, material = this.flat, shadow = true) {
    const near = new Map(), { patch } = this; for (const a of list) { const k = `${Math.floor(a[0] / patch)},${Math.floor(a[2] / patch)}`; if (!near.has(k)) near.set(k, []); near.get(k).push(a); }
    for (const l of near.values()) { const m = new THREE.InstancedMesh(geo, material, l.length); l.forEach((a, i) => place(m, i, ...a)); m.castShadow = shadow; m.computeBoundingSphere(); this.group.add(m); if (this.open) { geo.boundingSphere || geo.computeBoundingSphere(); this.far.push({ m, reach: Math.min(900, 250 + geo.boundingSphere.radius * 160) + m.boundingSphere.radius }); } }
  }

  /** Cornices, and tanks, vents and stair heads on the taller roofs. */
  trim() {
    const { city } = this, rims = [], kit = [[], [], []], plain = city.boxes.filter((o) => (o.kind === 'building' || o.kind === 'hotel') && !o.floating);
    for (const o of plain) {
      rims.push(o); const w = o.x1 - o.x0, d = o.z1 - o.z0, capped = plain.some((b) => b !== o && b.x0 > o.x0 && b.x1 < o.x1 && b.z0 > o.z0 && b.z1 < o.z1); if (o.y1 - o.y0 < 16 || capped) continue;
      for (let k = 0; k < 3; k++) { const r = hash(o.x0 + o.z0 * 7, k); if (r < [0.3, 0.7, 0.45][k]) kit[k].push([o.x0 + w * (0.22 + 0.56 * hash(o.x0, k + 9)), o.y1, o.z0 + d * (0.22 + 0.56 * hash(o.z0, k + 5)), Math.floor(r * 8) * Math.PI / 2]); }
    }
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), rims.length), walls = this.v.buildingPalette.map(C), c = new THREE.Color(), white = C('#ffffff');
    rims.forEach((o, i) => { m.setMatrixAt(i, M.makeScale(o.x1 - o.x0 + 0.7, 0.75, o.z1 - o.z0 + 0.7).setPosition((o.x0 + o.x1) / 2, o.y1 - 0.4, (o.z0 + o.z1) / 2)); m.setColorAt(i, c.copy(walls[Math.floor(o.tone * walls.length * 0.999)]).lerp(white, 0.4)); });
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.group.add(m);
    const legs = [-1, 1].flatMap((x) => [-1, 1].map((z) => box(0.2, 2, 0.2, x * 1.1, 1, z * 1.1, '#4a4038')));
    this.many(merge([...legs, cone(1.7, 1.7, 3, 0, 3.5, 0, '#8a5f3f', 10), cone(0.1, 1.9, 1.1, 0, 5.5, 0, '#5a4636', 10)]), kit[0]);
    this.many(merge([box(3.2, 1.5, 2.2, 0, 0.75, 0, '#b9bec4'), cone(0.8, 0.8, 0.3, 0, 1.6, 0, '#5d636c', 10), box(1, 0.8, 1, 2.6, 0.4, 0, '#9aa0a8')]), kit[1]);
    this.many(merge([box(3.4, 2.6, 3.4, 0, 1.3, 0, '#c8bda9'), box(1.1, 2, 0.1, 0, 1, 1.72, '#4d5562'), cone(0.07, 0.07, 6, 1.2, 5, 1.2, '#666c75', 5)]), kit[2]);
  }

  /** Lettering for shop fronts, blade signs and billboards, all in one texture. */
  lettering() {
    const W = 1024, H = 2048, cv = document.createElement('canvas'), g = cv.getContext('2d'), v = this.v; cv.width = W; cv.height = H; g.textAlign = 'center'; g.textBaseline = 'middle';
    const write = (text, x, y, max, size) => { do g.font = `800 ${size -= 2}px "Barlow Condensed", "Arial Narrow", Impact, sans-serif`; while (g.measureText(text).width > max); g.fillText(text, x, y); };
    g.fillStyle = '#fff'; this.names.forEach((t, k) => write(t, 256 + (k % 2) * 512, 48 + Math.floor(k / 2) * 96, 480, 92));
    const ads = [...(this.dense ? TOKYO_ADS : this.desert ? DESERT_ADS : this.night ? NEON_ADS : this.city.theme === 'bay' ? BAY_ADS : ADS), ...(this.city.def.destinations || []).slice(0, 5).map((d) => { const w = d.name.split(' '), last = w.pop(); return [w.join(' ') || 'VISIT', last]; })].slice(0, 8);
    ads.forEach(([a, b], k) => {
      const x = (k % 2) * 512, y = 1024 + Math.floor(k / 2) * 256, back = v.signPalette[k % v.signPalette.length]; g.fillStyle = back; g.fillRect(x, y, 512, 256);
      g.save(); g.beginPath(); g.rect(x, y, 512, 256); g.clip(); g.globalAlpha = 0.22; g.fillStyle = '#fff'; g.beginPath(); if (k % 3 === 0) g.arc(x + 400, y + 70, 150, 0, 7); else if (k % 3 === 1) { g.moveTo(x, y + 256); g.lineTo(x + 300, y); g.lineTo(x + 420, y); g.lineTo(x + 120, y + 256); } else g.rect(x, y + 170, 512, 86); g.fill(); g.restore();
      g.fillStyle = '#fff'; write(a.toUpperCase(), x + 256, y + 82, 460, 100); g.fillStyle = C(back).getHSL({}).l > 0.5 ? '#16181f' : '#ffe9a8'; write(b.toUpperCase(), x + 256, y + 178, 460, 112);
      g.strokeStyle = '#16181f'; g.lineWidth = 10; g.strokeRect(x + 5, y + 5, 502, 246);
    });
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; this.adCount = ads.length;
    return { t, shop: (k) => [(k % 2) * 0.5, 1 - (Math.floor(k / 2) + 1) * 96 / H, 0.5, 96 / H], ad: (k) => [(k % 2) * 0.5, 1 - (1024 + (Math.floor(k / 2) + 1) * 256) / H, 0.5, 256 / H] };
  }
  shops() {
    const { city, v } = this, text = this.lettering(), cloth = new Quads(), solid = [], glow = this.night ? tubesOf(v).map((c) => c.multiplyScalar(1.7)) : null, pos = [], uv = [], col = [], signs = v.signPalette.map(C), white = C('#fff6e4');
    const paint = (tone) => (tone.isColor ? tone.toArray() : [tone, tone, tone]), neon = (k) => (glow ? glow[Math.floor(k * 997) % glow.length] : 1);
    const card = (a, b, c, d, [u, w, uw, wh], tone) => { for (const [p, x, y] of [[a, 0, 0], [b, 1, 0], [c, 1, 1], [a, 0, 0], [c, 1, 1], [d, 0, 1]]) { pos.push(...p); uv.push(u + x * uw, w + y * wh); col.push(...paint(tone)); } };
    // Old West frontage: a plank porch on posts the length of the building, and most have a false front with the name on it.
    const wood = TIMBER.map(C), posts = [], porch = (o, at, len, r, name) => {
      const n = Math.max(3, Math.round(len / 1.6)), bays = Math.max(2, Math.round(len / 4.6));
      for (let k = 0; k < n; k++) { const a = (k / n) * len, c = ((k + 1) / n) * len, t = wood[(k + Math.floor(r(2) * 4)) % 4]; cloth.add(at(a, 0.05, 3.5), at(a, 2.9, 2.95), at(c, 2.9, 2.95), at(c, 0.05, 3.5), t); cloth.add(at(a, 2.9, 2.95), at(a, 2.9, 2.72), at(c, 2.9, 2.72), at(c, 2.9, 2.95), t); }
      for (let b = 0; b <= bays; b++) posts.push(at(0.15 + (b / bays) * (len - 0.3), 2.75, 0));
      const w = Math.min(len * 0.62, 10), mid = len / 2, tall = o.y1 - o.y0;
      if (r(3) > 0.7 || tall > 14) { card(at(mid - w / 2, 0.07, 3.55), at(mid + w / 2, 0.07, 3.55), at(mid + w / 2, 0.07, 4.45), at(mid - w / 2, 0.07, 4.45), name, 1); return; }
      const W = len * (0.62 + r(4) * 0.3), y = o.y1, up = 1.3 + r(5) * 0.7, tone = signs[Math.floor(r(6) * signs.length)], slab = (width, h0, h1) => { const p = at(mid - width / 2, 0, h0, y), q = at(mid + width / 2, 0.24, h1, y); solid.push(box(Math.abs(q[0] - p[0]), h1 - h0, Math.abs(q[2] - p[2]), (p[0] + q[0]) / 2, y + (h0 + h1) / 2, (p[2] + q[2]) / 2, `#${tone.getHexString()}`)); };
      slab(W, -1, up); slab(W * 0.5, up, up + 0.7); const s = Math.min(W * 0.86, 11); card(at(mid - s / 2, 0.27, -0.55, y), at(mid + s / 2, 0.27, -0.55, y), at(mid + s / 2, 0.27, up - 0.1, y), at(mid - s / 2, 0.27, up - 0.1, y), name, 1);
    };
    let boards = 0; const plain = city.boxes.filter((o) => o.kind === 'building' && !o.floating);
    for (const o of plain) city.faces(o).forEach((on, f) => {
      if (!on) return;
      const alongZ = f < 2, len = alongZ ? o.z1 - o.z0 : o.x1 - o.x0, out = f % 2 ? 1 : -1, wall = [o.x0, o.x1, o.z0, o.z1][f], r = (k) => hash(`${Math.round(o.x0)},${Math.round(o.z0)},${f}`, k), dir = alongZ ? (out > 0 ? -1 : 1) : out;
      // s runs left to right for someone on the sidewalk, e outwards from the wall, h up from the ground there.
      const at = (s, e, h, level) => { const a = alongZ ? (dir > 0 ? o.z0 + s : o.z1 - s) : dir > 0 ? o.x0 + s : o.x1 - s, x = alongZ ? wall + out * e : a, z = alongZ ? a : wall + out * e; return [x, (level ?? city.height(alongZ ? wall : a, alongZ ? a : wall)) + h, z]; };
      const w = Math.min(len * 0.62, 8.4), mid = len / 2, name = Math.floor(r(1) * SHOPS.length);
      if (this.desert) porch(o, at, len, r, text.shop(name)); else card(at(mid - w / 2, 0.07, 3.3), at(mid + w / 2, 0.07, 3.3), at(mid + w / 2, 0.07, 4.25), at(mid - w / 2, 0.07, 4.25), text.shop(name), neon(r(1)));
      if (this.dense) { for (let s = 2.6; s < len; s += 5.2) { const p = at(s, 0.6, 0), q = at(s, 3, 0); this.light.mirror.add(p[0], p[2], 2.6, SHOPLIGHT, 0.7); this.light.add(q[0], q[2], 7, SHOPLIGHT, 0.35); } } else if (glow) this.light.add(...((p) => [p[0], p[2]])(at(mid, 5, 0)), Math.min(22, 9 + len * 0.5), neon(r(1)), 0.3);
      const bays = Math.max(1, Math.round(len / 5.2)), tone = signs[Math.floor(r(2) * signs.length)];
      for (let b = 0; b < bays; b++) {
        if (this.desert || r(10 + b) > 0.62) continue; const s0 = (b + 0.08) / bays * len, s1 = (b + 0.92) / bays * len, n = 6;
        for (let k = 0; k < n; k++) { const a = s0 + (s1 - s0) * k / n, c = s0 + (s1 - s0) * (k + 1) / n, t = k % 2 ? white : tone; cloth.add(at(a, 0.05, 3.2), at(a, 1.5, 2.72), at(c, 1.5, 2.72), at(c, 0.05, 3.2), t); cloth.add(at(a, 1.5, 2.72), at(a, 1.5, 2.45), at(c, 1.5, 2.45), at(c, 1.5, 2.72), t); }
      }
      // A tall sign standing out from the wall, read from the road.
      if (!this.dense && o.y1 - o.y0 > 13 && r(3) < 0.4) {
        const s = r(4) < 0.5 ? 1.2 : len - 1.2, c = [at(s, 1, 0), at(s, 1, 6.6)][1], k = Math.floor(r(5) * SHOPS.length), back = v.signPalette[Math.floor(r(6) * v.signPalette.length)], [u, y, uw, h] = text.shop(k);
        solid.push(box(alongZ ? 1.3 : 0.28, 7, alongZ ? 0.28 : 1.3, c[0], c[1] + 2.4, c[2], back));
        for (const side of [-1, 1]) { const e = side * 0.16, p = (q, up) => (alongZ ? [c[0] + q, c[1] + 2.4 + up, c[2] + e] : [c[0] + e, c[1] + 2.4 + up, c[2] + q]), g = side * (alongZ ? 1 : -1) * 0.5; const corners = [[p(-g, 3.3), u, y + h * 0], [p(-g, -3.3), u + uw, y], [p(g, -3.3), u + uw, y + h], [p(g, 3.3), u, y + h]]; for (const n of [0, 1, 2, 0, 2, 3]) { pos.push(...corners[n][0]); uv.push(corners[n][1], corners[n][2]); col.push(...paint(neon(r(5)))); } }
      }
      if (boards < 40 && o.y1 - o.y0 > 14 && o.y1 - o.y0 < 32 && len > 14 && r(7) < 0.3) {       // billboard on the roof
        boards++; const y = o.y1, c = at(mid, -1.4, 0, y), W = Math.min(len * 0.8, 13), hgt = W / 2, a = (s, up, e = -1.2) => at(mid + s, e, up, y);
        for (const s of [-W * 0.35, W * 0.35]) { const p = a(s, 0, -1.5); solid.push(box(0.25, hgt + 1.2, 0.25, p[0], p[1] + hgt / 2 + 0.6, p[2], '#3d424c')); }
        solid.push(box(alongZ ? 0.24 : W + 0.4, hgt + 0.4, alongZ ? W + 0.4 : 0.24, c[0], y + 1.2 + hgt / 2, c[2], '#2a2e36')); card(a(-W / 2, 1.2), a(W / 2, 1.2), a(W / 2, 1.2 + hgt), a(-W / 2, 1.2 + hgt), text.ad(Math.floor(r(8) * this.adCount)), 1);
      }
    });
    if (posts.length) this.many(box(0.2, 2.9, 0.2, 0, 1.45, 0, TIMBER[3]), posts, this.flat, false);
    if (!pos.length) return;
    const a = cloth.mesh(this.lit); a.castShadow = true; this.group.add(a); if (solid.length) { const m = new THREE.Mesh(merge(solid), this.night ? this.light.light(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), 9, false) : this.flat); m.castShadow = true; this.group.add(m); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, glow ? new THREE.MeshBasicMaterial({ map: text.t, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }) : new THREE.MeshLambertMaterial({ map: text.t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, emissive: '#ffffff', emissiveMap: text.t, emissiveIntensity: 0.18 })); m.renderOrder = 1; this.group.add(m);
  }

  furniture() {
    if (this.desert) { this.scrub(); return; } if (this.dense) { this.avenues(); return; } if (this.night) { this.boulevard(); return; }
    const { city } = this, lamps = [], small = [[], [], []], trees = [], palms = [], put = (l, x, z, yaw, s) => { if (!city.taken(x, z)) l.push([x, city.height(x, z), z, yaw, s]); };
    for (const t of city.trees) trees.push([t.x, city.height(t.x, t.z), t.z, t.x, t.s]);
    for (let j = 0; j < city.Z.length - 1; j++) for (let i = 0; i < city.X.length - 1; i++) {
      const b = city.blockRect(i, j), e = 1.1, sides = [[b.x0, b.z0 + e, 1, 0, 0], [b.x0, b.z1 - e, 1, 0, Math.PI], [b.x0 + e, b.z0, 0, 1, Math.PI / 2], [b.x1 - e, b.z0, 0, 1, -Math.PI / 2]], L = b.x1 - b.x0;
      sides.forEach(([x, z, dx, dz, yaw], k) => { for (let n = 0; n < 8; n++) { const s = L * (n + 0.7) / 8.4, px = x + dx * s, pz = z + dz * s, r = hash(`${i},${j},${k}`, n); if (n % 3 === 1) put(lamps, px, pz, yaw, 1); else if (r < 0.62) put(trees, px, pz, r * 40, 0.72 + r * 0.5); else put(small[Math.floor(r * 997) % 3], px, pz, yaw, 1); } });
    }
    const B = city.bounds, edge = (x, z, k) => { if (hash(`${Math.round(x)},${Math.round(z)}`, k) < 0.7) put(palms, x, z, x * 1.7 + z, 0.85 + hash(x, 3) * 0.5); };
    for (let x = B.x0 + 14; x < B.x1 - 10; x += 21) { edge(x, B.z0 + 11, 1); edge(x, B.z1 - 11, 2); } for (let z = B.z0 + 30; z < B.z1 - 20; z += 21) { edge(B.x0 + 11, z, 3); edge(B.x1 - 11, z, 4); }
    this.lampPosts(lamps);
    this.many(merge([cone(0.14, 0.24, 2.8, 0, 1.4, 0, '#7a5a3c', 6), leaf(1.7, 0, 4.1, 0, '#4f9a45', 1), leaf(1.25, 0.9, 3.5, 0.5, '#5fae4c'), leaf(1.2, -0.8, 3.7, -0.5, '#458c40'), leaf(1.1, 0.1, 5.2, -0.1, '#74c05a')]), trees);
    this.many(palm(), palms); this.fittings(small);
  }
  lampPosts(lamps) {
    this.many(merge([cone(0.09, 0.14, 6.6, 0, 3.3, 0, '#39404c', 6), cone(0.24, 0.3, 0.5, 0, 0.25, 0, '#39404c', 6), box(0.12, 0.12, 2.1, 0, 6.55, -0.95, '#39404c'), box(0.36, 0.14, 0.8, 0, 6.5, -1.9, '#565e6b')]), lamps);
    this.many(tint(new THREE.BoxGeometry(0.28, 0.05, 0.66).translate(0, 6.41, -1.9), '#fff2cf'), lamps, new THREE.MeshBasicMaterial({ color: this.night ? C('#ffd9a0').multiplyScalar(2.6) : '#fff2cf' }), false);
  }
  /** Night in the city of signs: palms in two ranks down the boulevard, lit from below; lamps on every block, and the light they throw. */
  boulevard() {
    const { city, light } = this, lamps = [], small = [[], [], []], palms = [], low = [], tones = tubesOf(this.v), warm = C('#ffb870'), put = (l, x, z, yaw, s) => { if (city.taken(x, z)) return false; l.push([x, city.height(x, z), z, yaw, s]); return true; }, tree = (x, z, r, s) => put(r < 0.55 ? palms : low, x, z, r * 40, r < 0.55 ? s : 1.2);
    city.trees.forEach((t, k) => tree(t.x, t.z, hash('t', k), 0.7 + t.s * 0.2));
    for (let j = 0; j < city.Z.length - 1; j++) for (let i = 0; i < city.X.length - 1; i++) {
      const b = city.blockRect(i, j), e = 1.1, L = b.x1 - b.x0;
      [[b.x0, b.z0 + e, 1, 0, 0], [b.x0, b.z1 - e, 1, 0, Math.PI], [b.x0 + e, b.z0, 0, 1, Math.PI / 2], [b.x1 - e, b.z0, 0, 1, -Math.PI / 2]].forEach(([x, z, dx, dz, yaw], k) => {
        const grand = (k === 2 && i === city.strip) || (k === 3 && i === city.strip - 1), N = grand ? 12 : 8;
        for (let n = 0; n < N; n++) {
          const s = L * (n + 0.7) / (N + 0.4), px = x + dx * s, pz = z + dz * s, r = hash(`${i},${j},${k}`, n);
          if (n % 3 === 1) { if (put(lamps, px, pz, yaw, 1)) light.add(px - Math.sin(yaw) * 3.6, pz - Math.cos(yaw) * 3.6, 19, warm, 1.9); }
          else if (grand) { if (!city.resorts.some((o) => Math.abs(o.sign.x - px) < 12 && Math.abs(o.sign.z - pz) < 26) && put(palms, px, pz, r * 40, 1.05 + r * 0.35)) light.add(px, pz, 5.5, tones[(n + j) % tones.length], 0.8); }
          else if (r < 0.24) put(palms, px, pz, r * 40, 0.8 + r); else if (r < 0.6) put(small[Math.floor(r * 997) % 3], px, pz, yaw, 1);
        }
      });
    }
    this.lampPosts(lamps); this.fittings(small); this.many(palm(), palms); this.many(PLANTS.agave(), low, this.flat, false);
  }
  /** A rainy city: closer lamps in a cooler white, small trees with lights down the boulevard, blossom in the gardens. */
  avenues() {
    const { city, light } = this, lamps = [], small = [[], [], []], trees = [], blossom = [], tones = tubesOf(this.v), cool = C('#ffd9ae'), put = (l, x, z, yaw, s) => { if (city.taken(x, z)) return false; l.push([x, city.height(x, z), z, yaw, s]); return true; };
    city.trees.forEach((t, k) => put(t.blossom ? blossom : trees, t.x, t.z, k * 2.3, t.s * 1.15));
    for (let j = 0; j < city.Z.length - 1; j++) for (let i = 0; i < city.X.length - 1; i++) {
      const b = city.blockRect(i, j), e = 1.1, L = b.x1 - b.x0;
      [[b.x0, b.z0 + e, 1, 0, 0], [b.x0, b.z1 - e, 1, 0, Math.PI], [b.x0 + e, b.z0, 0, 1, Math.PI / 2], [b.x1 - e, b.z0, 0, 1, -Math.PI / 2]].forEach(([x, z, dx, dz, yaw], k) => {
        const grand = (k === 2 && i === city.strip) || (k === 3 && i === city.strip - 1), N = grand ? 13 : 8;
        for (let n = 0; n < N; n++) {
          const s = L * (n + 0.7) / (N + 0.4), px = x + dx * s, pz = z + dz * s, r = hash(`${i},${j},${k}`, n);
          if (n % 3 === 1) { if (put(lamps, px, pz, yaw, 1)) { light.add(px - Math.sin(yaw) * 3, pz - Math.cos(yaw) * 3, 12, cool, 0.9); light.mirror.add(px - Math.sin(yaw) * 1.9, pz - Math.cos(yaw) * 1.9, 2, cool, 2.2); } }
          else if (grand && n % 3 === 0) { if (put(trees, px, pz, r * 40, 0.85 + r * 0.2)) light.add(px, pz, 4.5, tones[(n + j) % tones.length], 0.6); }
          else if (r < 0.3) put(small[r < 0.1 ? 1 : 2], px, pz, yaw, 1);
        }
      });
    }
    this.lampPosts(lamps); this.fittings(small); this.many(TREES.street(), trees); if (blossom.length) this.many(TREES.blossom(), blossom);
  }
  /** Hydrants, bins, benches. */
  fittings(small) {
    this.many(merge([cone(0.17, 0.2, 0.62, 0, 0.31, 0, '#d8392e', 8), cone(0.06, 0.19, 0.2, 0, 0.72, 0, '#d8392e', 8), box(0.56, 0.14, 0.14, 0, 0.45, 0, '#f0d9a0')]), small[0]);
    this.many(merge([cone(0.33, 0.27, 0.95, 0, 0.48, 0, '#2f5d50', 8), cone(0.36, 0.36, 0.08, 0, 0.98, 0, '#23443b', 8)]), small[1]);
    this.many(merge([box(1.9, 0.08, 0.5, 0, 0.5, 0, '#9a6a42'), box(1.9, 0.45, 0.07, 0, 0.82, -0.24, '#9a6a42'), box(0.08, 0.5, 0.46, -0.75, 0.25, 0, '#39404c'), box(0.08, 0.5, 0.46, 0.75, 0.25, 0, '#39404c')]), small[2]);
  }
  /** The desert's version: fewer trees and more sky. */
  scrub() {
    const { city } = this, lamps = [], small = [[], [], []], plants = { saguaro: [], mesquite: [], brush: [], agave: [] }, put = (l, x, z, yaw, s) => { if (!city.taken(x, z)) l.push([x, city.height(x, z), z, yaw, s]); };
    for (const t of city.trees) { const r = hash(`${Math.round(t.x * 3)},${Math.round(t.z * 3)}`); put(plants[r < 0.3 ? 'saguaro' : r < 0.55 ? 'mesquite' : r < 0.85 ? 'brush' : 'agave'], t.x, t.z, r * 70, t.s); }
    for (let j = 0; j < city.Z.length - 1; j++) for (let i = 0; i < city.X.length - 1; i++) {
      const b = city.blockRect(i, j), e = 1.1, L = b.x1 - b.x0;
      [[b.x0, b.z0 + e, 1, 0, 0], [b.x0, b.z1 - e, 1, 0, Math.PI], [b.x0 + e, b.z0, 0, 1, Math.PI / 2], [b.x1 - e, b.z0, 0, 1, -Math.PI / 2]].forEach(([x, z, dx, dz, yaw], k) => { for (let n = 0; n < 8; n++) { const s = L * (n + 0.7) / 8.4, px = x + dx * s, pz = z + dz * s, r = hash(`${i},${j},${k}`, n); if (n % 3 === 1) put(lamps, px, pz, yaw, 1); else if (r < 0.16) put(plants.mesquite, px, pz, r * 40, 0.9); else if (r < 0.3) put(plants.agave, px, pz, r * 40, 1.1); else if (r < 0.62) put(small[Math.floor(r * 997) % 3], px, pz, yaw, 1); } });
    }
    this.lampPosts(lamps); this.fittings(small); for (const k in plants) this.many(PLANTS[k](), plants[k]);
  }

  /** Lights at every crossing. They show what the traffic already obeys (traffic.js `green`). */
  signals() {
    const { city, half } = this; this.heads = []; const posts = [];
    for (const e of city.edges) {
      const n = e.to, dx = (n.x - e.from.x) / e.len, dz = (n.z - e.from.z) / e.len, x = n.x + dx * (half + 1.2) - dz * (half + 1.2), z = n.z + dz * (half + 1.2) + dx * (half + 1.2), y = city.height(x, z), yaw = Math.atan2(dx, dz) + Math.PI;
      if (city.heroes.some((h) => Math.hypot(h.drop.x - x, h.drop.z - z) < 9)) continue;          // no mast in the middle of a landmark's drop-off
      posts.push([x, y, z, yaw]); this.heads.push({ node: n, alongX: Math.abs(dx) > 0.5, x, y, z, yaw, state: -1 });
    }
    // Faces the oncoming cars (+z after turning); the arm reaches left over their lanes.
    const K = '#2b2f38', HEADS = [-5.2, -13.2]; this.many(merge([cone(0.12, 0.17, 6.2, 0, 3.1, 0, K, 6), box(13.6, 0.16, 0.16, -6.8, 6.1, 0, K), ...HEADS.map((x) => box(0.72, 1.9, 0.34, x, 5.9, 0.1, '#e0a51c')), ...HEADS.map((x) => box(0.58, 1.76, 0.1, x, 5.9, 0.27, '#14161b'))]), posts);
    const lens = merge(HEADS.map((x) => tint(new THREE.CircleGeometry(0.25, 10).translate(x, 5.9, 0.34), '#ffffff')));
    this.lamps = new THREE.InstancedMesh(lens, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), this.heads.length); this.lamps.frustumCulled = false; this.heads.forEach((h, i) => { place(this.lamps, i, h.x, h.y, h.z, h.yaw); this.lamps.setColorAt(i, RED); }); this.group.add(this.lamps);
  }
  update(sim) {
    // The desert is mostly small things in open view: skip those too far off to make out.
    const { car } = sim; for (const { m, reach } of this.far) { const c = m.boundingSphere.center; m.visible = Math.hypot(c.x - car.x, c.z - car.z) < reach; }
    const t = sim.traffic; let dirty = false;
    this.heads.forEach((h, i) => {
      const k = t.time / 8 + h.node.id * 0.37, own = (Math.floor(k) % 2 === 0) === h.alongX, state = t.green(h.node, h.alongX) ? 2 : own ? 1 : 0; if (state === h.state) return;
      h.state = state; dirty = true; place(this.lamps, i, h.x, h.y + (1 - state) * 0.58, h.z, h.yaw); this.lamps.setColorAt(i, [RED, AMBER, GREEN][state]);
    });
    if (dirty) { this.lamps.instanceMatrix.needsUpdate = true; this.lamps.instanceColor.needsUpdate = true; }
  }
}
// Brighter than white, so they glow with bloom on.
const SHOPLIGHT = C('#ffd9ae'), RED = C('#ff2a1c').multiplyScalar(2), AMBER = C('#ffb01c').multiplyScalar(1.8), GREEN = C('#1cff7a').multiplyScalar(1.6);
