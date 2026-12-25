// v0.8: traffic that obeys lights and signals, people who move like people, and controls that answer. Runs without a browser.
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadMaps } from '../src/engine/content.js'
import { IDLE, Sim } from '../src/engine/sim.js'
import { STYLES, dressOf } from '../src/engine/traffic.js'
import * as P from '../src/engine/poses.js'
import { curve, Input, slide, trigger } from '../src/engine/input.js'

const maps = await loadMaps()

test('traffic on every map waits at red lights, signals its turns and keeps moving', () => {
  for (const m of maps) {
    const sim = new Sim(m, { seed: 5, clock: 1e9 }), seen = { stopped: 0, signal: 0, moving: 0, n: 0 }, styles = new Set()
    for (let i = 0; i < 1800; i++) {
      sim.step(IDLE); if (i % 30) continue
      for (const c of sim.traffic.movers) { if (c.hidden) continue; seen.n++; seen.stopped += c.speed < 0.3; seen.moving += c.speed > 4; seen.signal += !!c.signal; styles.add(c.style); assert.ok(Number.isFinite(c.x + c.y + c.z + c.yaw), m.id) }
    }
    assert.ok(seen.n > 100, m.id); assert.ok(seen.stopped > 0 && seen.stopped < seen.n * 0.35, `${m.id} stopped ${seen.stopped} of ${seen.n}`); assert.ok(seen.moving > seen.n * 0.5, m.id); assert.ok(seen.signal > 0, m.id); assert.ok(styles.size >= 2, m.id)
  }
})

test('cars dress the way their map says, and the same car always dresses the same', () => {
  for (const m of maps) for (let id = 0; id < 40; id++) { const a = dressOf(id, m.traffic); assert.deepEqual(a, dressOf(id, m.traffic)); assert.ok(typeof a.style === 'string' ? STYLES.includes(a.style) : a.style < STYLES.length, m.id) }
  dressOf(3)
})

test('every pose is finite, and each kind of wave lifts a hand', () => {
  const ok = (p) => { for (const j of P.JOINTS) assert.ok(Number.isFinite(p[j]) && Math.abs(p[j]) < 4, `${j} ${p[j]}`) }
  for (const style of P.WAVES) { let up = 0; for (let t = 0; t < 6; t += 0.05) { const p = P.newPose(); P.wave(p, t, style, 1); ok(p); up = Math.max(up, p.armL, p.armR, p.outL, p.outR, Math.abs(p.elbowL), Math.abs(p.elbowR)) } assert.ok(up > 1, style) }
  const r = P.newRide(), a = P.newPose(), b = P.newPose(); P.sit(a); for (let i = 0; i < 120; i++) P.feel(r, { load: 1.2, accel: -1, grounded: i % 40 > 9 }, 1 / 60)
  P.sit(b); P.react(b, r, 1); ok(b); assert.notDeepEqual(a, b, 'a hard corner shows'); P.drive(b, r, { steer: 1, slip: 0.4 }, 1); ok(b); P.run(b, 2); ok(b); P.stand(b, 2); ok(b); P.part(b, 0.4, false); ok(b)
  assert.deepEqual({ ...P.blend(P.newPose(), a, b, 0) }, { ...P.blend(P.newPose(), a, a, 0.5) })
})

test('stick and trigger shaping: a quiet middle, no jump at its edge, full lock at the rim', () => {
  assert.equal(curve(0.1), 0); assert.ok(curve(0.13) < 0.02); assert.equal(curve(1), 1); assert.equal(curve(-1), -1); assert.equal(curve(-0.5), -curve(0.5)); let last = 0; for (let v = 0; v <= 1; v += 0.01) { assert.ok(curve(v) >= last); last = curve(v) }
  assert.equal(trigger(0.04), 0); assert.equal(trigger(1), 1); assert.equal(slide(100, 130), 100); assert.equal(slide(100, 200), 142); assert.equal(slide(100, 0), 58)
})

test('pad: A starts a shift without hopping, hops while driving, and menus repeat when a direction is held', () => {
  const real = { nav: Object.getOwnPropertyDescriptor(globalThis, 'navigator'), add: globalThis.addEventListener, mm: globalThis.matchMedia, loc: globalThis.location }, taps = [], pad = { connected: true, index: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }, press = (i, v) => { pad.buttons[i] = { pressed: v > 0.1, value: v } }
  try {
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => [null, pad] } }); globalThis.addEventListener = () => {}; globalThis.matchMedia = () => ({ matches: false }); globalThis.location = { search: '' }
    const inp = new Input((k) => taps.push(k), {}), dt = 1 / 60
    press(0, 1); inp.poll(dt, false); assert.deepEqual(taps, ['ok']); inp.poll(dt, true); assert.equal(inp.read().hop, false, 'the press that started the shift is not a hop')
    press(0, 0); inp.poll(dt, true); press(0, 1); inp.poll(dt, true); assert.equal(inp.read().hop, true); assert.deepEqual(taps, ['ok'], 'A is not OK while driving'); press(0, 0)
    press(1, 1); press(7, 1); pad.axes[0] = -1; inp.poll(dt, true); const r = inp.read(); assert.deepEqual([r.handbrake, r.throttle, r.steer], [true, 1, -1]); press(1, 0); press(7, 0); pad.axes[0] = 0; inp.poll(dt, true)
    taps.length = 0; pad.axes[1] = 1; for (let i = 0; i < 45; i++) inp.poll(dt, false); assert.ok(taps.length >= 3 && taps.length <= 5 && taps.every((t) => t === 'down'), taps.join())
  } finally { Object.defineProperty(globalThis, 'navigator', real.nav); globalThis.addEventListener = real.add; globalThis.matchMedia = real.mm; globalThis.location = real.loc }
})
