// v0.10.1: full screen. The parts that can be checked without a browser.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Fullscreen } from '../src/engine/fullscreen.js'

const target = (more = {}) => { const on = {}; return { on, addEventListener: (t, f) => { (on[t] ||= []).push(f) }, fire: (t, e) => (on[t] || []).forEach((f) => f(e)), ...more } }
const page = (more = {}, api = {}) => {
  const doc = target(more), full = new Set(), b = { hidden: false, attrs: {}, blurred: 0, setAttribute(k, v) { this.attrs[k] = v }, querySelector: () => null, blur() { this.blurred++ }, closest: (s) => (s === '[data-fs]' ? b : null) }
  const root = target({ classList: { toggle: (c, v) => (v ? full.add(c) : full.delete(c)) }, querySelectorAll: () => [b], ...api }); return { doc, root, b, full }
}

test('full screen: the game container goes in and out, and every change is reported', () => {
  const p = page({ fullscreenEnabled: true, fullscreenElement: null }), seen = [], go = (el) => { p.doc.fullscreenElement = el; p.doc.fire('fullscreenchange'); return Promise.resolve() }
  p.root.requestFullscreen = () => go(p.root); p.doc.exitFullscreen = () => go(null)
  const f = new Fullscreen(p.root, (on) => seen.push(on), p.doc); assert.equal(p.b.hidden, false); assert.match(f.button(), /data-fs/)
  assert.equal(f.toggle(), true); assert.equal(f.on, true); assert.ok(p.full.has('full')); assert.equal(p.b.attrs['aria-label'], 'Exit full screen')
  p.root.fire('click', { target: p.b }); assert.equal(f.on, false); assert.equal(p.b.blurred, 1, 'Space must go back to being the handbrake'); assert.equal(p.b.attrs['aria-label'], 'Full screen')
  f.toggle(); go(null); assert.equal(f.on, false, 'Esc, handled by the browser'); assert.deepEqual(seen, [true, false, true, false])
})

test('full screen: nothing happens and nothing is offered where the browser lacks it or forbids it', () => {
  for (const p of [page(), page({ fullscreenEnabled: false }, { requestFullscreen: () => assert.fail('asked anyway') })]) { const f = new Fullscreen(p.root, undefined, p.doc); assert.equal(f.supported, false); assert.equal(f.toggle(), false); assert.equal(f.button(), ''); assert.equal(p.b.hidden, true) }
})

test('full screen: a refusal is swallowed, and the older Safari names work', async () => {
  for (const no of [() => Promise.reject(new Error('no gesture')), () => { throw new Error('no') }]) { const p = page({ fullscreenEnabled: true }, { requestFullscreen: no }); new Fullscreen(p.root, undefined, p.doc).toggle() }
  await new Promise((r) => setTimeout(r, 0))
  let asked = 0; const p = page({ webkitFullscreenEnabled: true }, { webkitRequestFullscreen: () => { asked++; p.doc.webkitFullscreenElement = p.root } }); p.doc.webkitExitFullscreen = () => { p.doc.webkitFullscreenElement = null }
  const f = new Fullscreen(p.root, undefined, p.doc); f.toggle(); assert.equal(asked, 1); assert.equal(f.on, true); f.toggle(); assert.equal(f.on, false)
})

test('full screen: Enter and Space on its button stay there, other keys pass', () => {
  const p = page({ fullscreenEnabled: true }, { requestFullscreen: () => {} }); new Fullscreen(p.root, undefined, p.doc)
  const stopped = (code, el = p.b) => { let s = false; p.root.fire('keydown', { code, target: el, stopPropagation: () => { s = true } }); return s }
  assert.ok(stopped('Enter')); assert.ok(stopped('Space')); assert.ok(!stopped('KeyW')); assert.ok(!stopped('Enter', { closest: () => null }))
})
