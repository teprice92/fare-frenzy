// v0.8 sound: every slot has a name, a stand-in or a reason to be silent, and what ships matches the index. Runs without Web Audio.
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { execFileSync, spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Bank, FIXED, known, MOMENTS, mapSlot, PERSONAS, personaOf, trimmed } from '../src/engine/audioBank.js'
import { Audio } from '../src/engine/audio.js'
import { loadMaps } from '../src/engine/content.js'
import { RECIPES, render, seamless } from '../src/engine/synth.js'

const root = fileURLToPath(new URL('../', import.meta.url)), maps = await loadMaps()

test('every stand-in is clean sound: finite, not silent, never clipping, starting and ending quietly', () => {
  for (const slot of FIXED) {
    const { rate, channels } = render(slot, 22050); assert.ok(rate > 0)
    for (const d of channels) {
      let top = 0, sum = 0; for (const v of d) { assert.ok(Number.isFinite(v), slot); top = Math.max(top, Math.abs(v)); sum += v * v }
      assert.ok(top <= 0.901 && Math.sqrt(sum / d.length) > 0.02, `${slot} peak ${top}`); if (!RECIPES[slot].loop) assert.ok(Math.abs(d[0]) < 0.01 && Math.abs(d.at(-1)) < 0.01, `${slot} clicks`)
    }
  }
})

test('engine loops close without a jump', () => {
  for (const slot of ['engine-idle', 'engine-drive']) { const [d] = render(slot).channels; let step = 0; for (let i = 1; i < d.length; i++) step = Math.max(step, Math.abs(d[i] - d[i - 1])); assert.ok(Math.abs(d[0] - d.at(-1)) <= step * 1.05, slot) }
})

test('a loop join keeps the level and continues the wave; encoder padding is dropped first', () => {
  const rate = 8000, tone = Float32Array.from({ length: 8000 }, (_, i) => Math.sin(i * 0.1) * 0.5), [d] = seamless([tone], rate, 0.1)
  assert.equal(d.length, 7200); assert.ok(Math.abs(d[0] - tone[7200]) < 1e-6, 'starts where the end left off'); assert.equal(d[1000], tone[1000])
  const padded = new Float32Array(9000); padded.set(tone.map((v) => v + 0.01), 600); const [t] = trimmed([padded]); assert.ok(Math.abs(t.length - 8000) < 5)
  assert.equal(trimmed([new Float32Array(100)])[0].length, 100, 'pure silence is left alone')
})

test('slot names: all that the game asks for are known, typos are not', () => {
  for (const s of [...FIXED, 'crash-2', 'voice-hurried-pickup', 'voice-hurried-pickup-tokyo', 'voice-regular-scared-3', 'voice-mina-delivery', 'music-title', ...maps.flatMap((m) => [`music-${mapSlot(m.id)}`, `ambience-${mapSlot(m.id)}`])]) assert.ok(known(s), s)
  for (const s of ['engine', 'Music-Title', 'music', 'voice-hurried', 'voice-hurried-laugh', 'crash-1', 'engine-drive-2', '../x']) assert.ok(!known(s), s)
})

test('every rider on every map belongs to a persona', () => {
  for (const m of maps) for (const p of m.passengers) assert.ok(PERSONAS.includes(personaOf(p))); assert.equal(personaOf({ tier: 'red' }), 'hurried'); assert.equal(personaOf({}), 'regular'); assert.equal(personaOf({ persona: 'nobody', tier: 'green' }), 'regular')
})

test('a rider speaks in the closest clip there is', () => {
  const a = new Audio({ recorded: false }), who = { id: 'mina', persona: 'hurried' }; a.map = 'tokyo'; assert.equal(a.line(who, 'pickup'), null)
  a.bank.clips['voice-hurried-pickup'] = {}; assert.equal(a.line(who, 'pickup'), 'voice-hurried-pickup'); a.bank.clips['voice-hurried-pickup-tokyo'] = {}; assert.equal(a.line(who, 'pickup'), 'voice-hurried-pickup-tokyo')
  a.map = 'florence'; assert.equal(a.line(who, 'pickup'), 'voice-hurried-pickup'); a.bank.clips['voice-mina-pickup'] = {}; assert.equal(a.line(who, 'pickup'), 'voice-mina-pickup')
  // Without a browser there is no sound, and nothing throws.
  a.start(); a.play('crash'); a.combo(3); a.scene('tokyo', true); a.update({}, {}, true, false, 0); a.mute(); assert.equal(a.setLevel('music', 0.33), 0.3); assert.equal(a.setLevel('music', 9), 1)
})

test('without an index, or with a bad one, the stand-ins play; unsafe paths are ignored', async () => {
  const real = globalThis.fetch, info = console.info; console.info = () => {}
  try {
    globalThis.fetch = async () => { throw new Error('offline') }; let b = new Bank(); await b.index; assert.deepEqual(b.clips, {})
    globalThis.fetch = async () => ({ ok: true, json: async () => ({ clips: { crash: { file: 'crash.mp3.b64.txt' }, bump: { file: '../../x' }, tip: 7, pickup: null } }) }); b = new Bank(); await b.index; assert.deepEqual(Object.keys(b.clips), ['crash'])
  } finally { globalThis.fetch = real; console.info = info }
})

test('assets/audio holds exactly what its index lists, as base64 MP3', () => {
  const dir = join(root, 'assets/audio'), { clips } = JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8')), files = readdirSync(dir).filter((f) => f.endsWith('.b64.txt'))
  assert.deepEqual(files.sort(), Object.values(clips).map((c) => c.file).sort())
  for (const [slot, c] of Object.entries(clips)) { assert.ok(known(slot), slot); const b = Buffer.from(readFileSync(join(dir, c.file), 'utf8'), 'base64'); assert.ok(b.toString('latin1', 0, 3) === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0), `${c.file} is not an MP3`) }
})

test('the shopping list names every slot, and only real ones', () => {
  const doc = readFileSync(join(root, 'docs/AUDIO-ASSETS.md'), 'utf8'), named = new Set([...doc.matchAll(/^\| `([a-z0-9-]+)` \|/gm)].map((m) => m[1]))
  for (const s of named) assert.ok(known(s), `${s} is not a slot`)
  for (const s of [...FIXED.filter((k) => k !== 'ambience-city'), 'music-title', ...maps.flatMap((m) => [`music-${mapSlot(m.id)}`, `ambience-${mapSlot(m.id)}`]), ...PERSONAS.flatMap((p) => MOMENTS.filter((m) => m !== 'pickup').map((m) => `voice-${p}-${m}`)), ...PERSONAS.flatMap((p) => maps.map((m) => `voice-${p}-pickup-${mapSlot(m.id)}`))]) assert.ok(named.has(s), `${s} is missing from the list`)
})

test('the build tool turns files into clips and refuses names it does not know', { skip: spawnSync('ffmpeg', ['-version']).error ? 'no ffmpeg' : false }, () => {
  const src = mkdtempSync(join(tmpdir(), 'ff-src-')), out = mkdtempSync(join(tmpdir(), 'ff-out-')), tool = join(root, 'tools/build-audio.mjs'), tone = (name) => execFileSync('ffmpeg', ['-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=f=440:d=0.6', join(src, name)])
  try {
    tone('tip.wav'); writeFileSync(join(src, 'clips.json'), '{"tip":{"gain":0.5}}'); execFileSync('node', [tool, src, '--out', out]); const { clips } = JSON.parse(readFileSync(join(out, 'index.json'), 'utf8'))
    assert.deepEqual(Object.keys(clips), ['tip']); assert.equal(clips.tip.gain, 0.5); assert.match(readFileSync(join(out, clips.tip.file), 'utf8'), /^[A-Za-z0-9+/]+=*$/)
    tone('tipp.wav'); const r = spawnSync('node', [tool, src, '--out', out]); assert.equal(r.status, 1); assert.match(r.stderr.toString(), /tipp/)
    execFileSync('node', [tool, '--remove', 'tip', '--out', out]); assert.ok(!existsSync(join(out, clips.tip.file)))
  } finally { rmSync(src, { recursive: true }); rmSync(out, { recursive: true }) }
})
