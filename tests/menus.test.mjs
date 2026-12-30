// v0.11: menu rows, and an arrow that points along the ground.
import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { beside, rows } from '../src/engine/menuView.js'

const vendor = new URL('../vendor/', import.meta.url)
registerHooks({ resolve: (name, context, next) => next(name === 'three' ? new URL('three.module.js', vendor).href : name.startsWith('three/addons/') ? new URL(name.slice(6), vendor).href : name, context) })
const THREE = await import('three'), { Arrow, STYLES } = await import('../src/engine/arrow.js')

const items = [['GO', () => {}, null, { kind: 'primary', icon: 'play', sub: 'now' }], ['', () => {}, null, { group: 'MAP', html: (sel) => `<div class="maps${sel ? ' sel' : ''}"></div>` }], ['A', () => {}, null, { group: ' ', half: true }], ['B', () => {}, null, { half: true, value: 'ON' }]]

test('rows keep the numbers the keys use, one is selected, and groups open where they say', () => {
  for (let sel = 0; sel < items.length; sel++) {
    const html = rows(items, sel)
    assert.deepEqual([...html.matchAll(/data-i="(\d)"/g)].map((m) => +m[1]), [0, 2, 3])
    assert.equal(html.match(/class="[^"]*\bsel\b/g).length, 1); assert.equal((html.match(/aria-current/g) || []).length, sel === 1 ? 0 : 1)
    assert.equal(html.match(/class="group/g).length, 3); assert.equal(html.match(/<h3>/g).length, 1); assert.equal(html.match(/btn primary/g).length, 1)
  }
})
test('left and right step between buttons on one line, and nowhere else', () => {
  const tops = { 0: 0, 2: 90, 3: 90 }, root = { querySelector: (q) => { const k = q.match(/"(-?\d+)"/)[1]; return k in tops ? { getBoundingClientRect: () => ({ top: tops[k] }) } : null } }
  assert.equal(beside(2, 1, root), 3); assert.equal(beside(3, -1, root), 2); assert.equal(beside(3, 1, root), null); assert.equal(beside(2, -1, root), null); assert.equal(beside(0, -1, root), null)
})

const view = (style, bearing, { fov = 62, aspect = 16 / 9 } = {}) => {
  const cam = new THREE.PerspectiveCamera(fov, aspect, 0.3, 4500); cam.position.set(0, 3, -7); cam.lookAt(0, 1.35, 6); cam.updateMatrixWorld()
  const arrow = new Arrow({ style }); arrow.update(cam, { x: 0, z: 0 }, { x: Math.sin(bearing) * 300, z: Math.cos(bearing) * 300 }, 10, 0); arrow.group.updateMatrixWorld(true)
  const at = (x, z) => arrow.spin.localToWorld(new THREE.Vector3(x, 0, z)).project(cam)
  const box = new THREE.Box2(), v = new THREE.Vector3(); arrow.spin.updateMatrixWorld(true); arrow.spin.traverse((o) => { if (!o.isMesh) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).project(cam); box.expandByPoint(new THREE.Vector2(v.x, v.y)) } })
  return { tip: at(0, 1), tail: at(0, -1), aspect, box }
}
for (const style of Object.keys(STYLES)) test(`${style}: the tip goes the way of the target, far more across than up`, () => {
  const run = (a, o) => { const { tip, tail, aspect } = view(style, a, o); return [(tip.x - tail.x) * aspect, tip.y - tail.y] }
  // The cab faces +z, so its left is +x.
  for (const o of [{}, { fov: 82 }, { fov: 76, aspect: 390 / 844 }]) {
    const [lx, ly] = run(Math.PI / 2, o), [rx, ry] = run(-Math.PI / 2, o), [fx, fy] = run(0, o), [bx, by] = run(Math.PI, o)
    assert.ok(lx < 0 && rx > 0 && Math.abs(ly) < 0.02 && Math.abs(ry) < 0.02, 'sideways is level')
    assert.ok(fy > 0 && by < 0 && Math.abs(fx) < 0.02 && Math.abs(bx) < 0.02, 'ahead and behind are straight')
    assert.ok(fy < rx * 0.55, `ahead is drawn short, as something lying flat is: ${(fy / rx).toFixed(2)}`)
    const [sx, sy] = run(-Math.PI / 4, o); assert.ok(sx > 2 * sy && sy > 0, 'a half right turn reads as right')
  }
  for (let a = 0; a < 6; a += 0.5) { const { box } = view(style, a); assert.ok(box.min.y > 0.1 && box.max.y < 0.82, `between the road and the distance: ${box.min.y.toFixed(2)} to ${box.max.y.toFixed(2)}`)
    const tall = view(style, a, { fov: 76, aspect: 390 / 844 }).box; assert.ok(tall.min.y > 0.07 && tall.max.y < 0.32 && Math.max(-tall.min.x, tall.max.x) < 0.75, `upright phone: under the HUD, inside the edges: ${tall.min.x.toFixed(2)} ${tall.max.x.toFixed(2)}, ${tall.min.y.toFixed(3)} to ${tall.max.y.toFixed(2)}`) }
})
