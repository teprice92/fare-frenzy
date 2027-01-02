// v0.5: the career adds up across shifts, survives a bad save, and opens paints without closing anything else.
import test from 'node:test'
import assert from 'node:assert/strict'
import * as real from '../src/content/index.js'
import { Career, SAVE_KEY, STATS, clean, loadProgression, newTally, tallyUp } from '../src/engine/career.js'
import { loadMaps } from '../src/engine/content.js'
import { progression as builtIn } from '../src/engine/defaults.js'
import { careerLine, licenseStrip, missing, paintRow, results } from '../src/engine/licenseView.js'
import { Bot } from '../src/engine/bot.js'
import { Sim } from '../src/engine/sim.js'

const quiet = async (f) => { const warn = console.warn, said = []; console.warn = (m) => said.push(m); try { return [await f(), said] } finally { console.warn = warn } }
const shelf = (start) => { const m = new Map(start === undefined ? [] : [[SAVE_KEY, start]]); return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) } }
const content = await loadProgression(), saved = (s) => JSON.parse(s.m.get(SAVE_KEY))
const at = (rank, more) => JSON.stringify({ ...Object.fromEntries(STATS.map((s) => [s, rank[s]])), ...more })

test('ranks and paints come from the content', () => { assert.equal(content.builtIn, false); assert.equal(content.ranks, real.licenseRanks); assert.equal(content.paints, real.cabColors) })

test('missing or broken ladder content falls back whole, and the maps still load', async () => {
  const { licenseRanks: r, cabColors: p, resultsCopy: c } = real, bare = { ...real, validateProgression: undefined }
  for (const bad of [{}, { ...bare, licenseRanks: undefined }, { ...bare, licenseRanks: [] }, { ...bare, licenseRanks: [r[1], r[0]] }, { ...bare, licenseRanks: [r[0], { ...r[1], shifts: 'two' }] }, { ...bare, licenseRanks: [r[0], r[0]] },
    { ...bare, cabColors: [{ ...p[0], color: 'red' }] }, { ...bare, cabColors: [{ ...p[0], rankId: 'nobody' }] }, { ...bare, cabColors: p.slice(1) }, { ...bare, resultsCopy: { ...c, maxRank: undefined } }, { ...real, validateProgression() { throw new Error('no') } }]) {
    const [got, said] = await quiet(() => loadProgression(async () => bad)); assert.equal(got.builtIn, true); assert.equal(got.ranks, builtIn.ranks); assert.equal(said.length, 1)
  }
  const [none, said] = await quiet(() => loadProgression(null)); assert.equal(none.builtIn, true); assert.equal(said.length, 0)
  const [maps] = await quiet(() => loadMaps(async () => ({ ...real, licenseRanks: [], cabColors: null }))); assert.deepEqual(maps.map((m) => m.id), ['florence', 'kiteBay', 'lasVegas', 'tokyo', 'sanFrancisco'])
  assert.equal((await loadProgression(async () => ({ licenseRanks: builtIn.ranks, cabColors: builtIn.paints, resultsCopy: builtIn.copy }))).builtIn, false)   // the built-in set passes its own check
})

test('a rank needs every minimum, exactly met; one short of any is not enough', () => {
  for (const prog of [content, builtIn]) for (const [i, rank] of prog.ranks.entries()) {
    assert.equal(new Career(prog, shelf(at(rank))).rank, rank)
    if (i) for (const s of STATS) assert.equal(new Career(prog, shelf(at(rank, { [s]: rank[s] - 1 }))).rank, prog.ranks[i - 1], `${rank.id} without ${s}`)
  }
})

test('shifts add up, survive a reload, and the report says what changed', () => {
  const box = shelf(), a = new Career(content, box); assert.equal(a.rank, content.ranks[0])
  const one = a.record({ earningsCents: 48225, deliveries: 3 })
  assert.equal(one.promoted, true); assert.equal(one.rank, content.ranks[1]); assert.deepEqual(one.paints, [content.paints[1]]); assert.equal(one.newBest, false)
  assert.deepEqual(one.progress.map((p) => [p.stat, p.had, p.have]), [['shifts', 0, 1], ['earningsCents', 0, 48225], ['deliveries', 0, 3]])
  assert.ok(one.line.includes(one.next.name)); assert.ok(!one.line.includes('{'))
  const b = new Career(content, box), two = b.record({ earningsCents: 0, deliveries: 0 })
  assert.equal(two.promoted, false); assert.deepEqual(two.paints, []); assert.equal(two.bestCents, 48225); assert.equal(b.stats.shifts, 2); assert.equal(b.stats.earningsCents, 48225)
  assert.equal(b.record({ earningsCents: 50000, deliveries: 1 }).newBest, true); assert.equal(saved(box).bestShiftCents, 50000)
})

test('a jump over several ranks opens every paint on the way; the top rank has nothing left to chase', () => {
  const c = new Career(content, shelf(JSON.stringify({ shifts: 50 }))), r = c.record({ earningsCents: 9e6, deliveries: 99 })
  assert.equal(r.rank, content.ranks.at(-1)); assert.deepEqual(r.paints, content.paints.slice(1)); assert.equal(r.next, null); assert.deepEqual(r.progress, []); assert.equal(r.line, content.copy.maxRank)
  assert.match(licenseStrip(c), /Top license/)
})

test('the near-miss line is kept for when one more shift could do it', () => {
  const next = content.ranks[3], from = (s, e, d) => new Career(content, shelf(JSON.stringify({ shifts: s, earningsCents: e, deliveries: d }))).record({ earningsCents: 0, deliveries: 0 })
  assert.equal(from(2, next.earningsCents, next.deliveries).near, true); assert.equal(from(1, next.earningsCents, next.deliveries).near, false); assert.equal(from(9, next.earningsCents / 2, next.deliveries).near, false)
})

test('missing, corrupt or odd saves never break the game', async () => {
  for (const bad of ['', '{', 'null', '7', '"x"', '[]', '[1,2]', '{"shifts":"9"}', '{"shifts":-3,"earningsCents":1.5,"deliveries":null}', '{"paint":{"id":"aqua"}}', '{"shifts":1e999}', '{"__proto__":{"shifts":99}}']) {
    const box = shelf(bad), [c] = await quiet(() => new Career(content, box)); assert.equal(c.rank, content.ranks[0], bad); assert.equal(c.paint, content.paints[0])
    c.record({ earningsCents: 100, deliveries: 1 }); assert.equal(saved(box).shifts, 1, bad)
  }
  assert.deepEqual(clean({ shifts: 4, earningsCents: 'lots', deliveries: 6 }), { shifts: 4, earningsCents: 0, deliveries: 6, bestShiftCents: 0, paint: null })
  const box = shelf('{oops'); await quiet(() => new Career(content, box)); assert.equal(box.m.get(`${SAVE_KEY}-broken`), '{oops')
})

test('blocked or full storage keeps the career for the session', () => {
  const no = () => { throw new Error('denied') }
  for (const box of [null, { getItem: no, setItem: no, removeItem: no }, { ...shelf(), setItem: no }]) {
    const c = new Career(content, box); c.record({ earningsCents: 30000, deliveries: 2 }); c.record({ earningsCents: 30000, deliveries: 2 }); assert.equal(c.stats.shifts, 2); assert.equal(c.stored, false); assert.equal(c.rank, content.ranks[2])
    assert.equal(c.setPaint(content.paints[1]), true); assert.equal(c.paint, content.paints[1])
  }
})

test('two tabs add up instead of overwriting each other; a test run reads the save and never writes it', () => {
  const box = shelf(), a = new Career(content, box), b = new Career(content, box); a.record({ earningsCents: 100, deliveries: 1 }); b.record({ earningsCents: 200, deliveries: 1 }); a.record({ earningsCents: 300, deliveries: 1 })
  assert.equal(saved(box).shifts, 3); assert.equal(saved(box).earningsCents, 600)
  const before = box.m.get(SAVE_KEY), t = new Career(content, box, { readOnly: true }); assert.equal(t.stats.shifts, 3); t.record({ earningsCents: 9e6, deliveries: 9 }); assert.equal(t.stats.shifts, 4); assert.equal(box.m.get(SAVE_KEY), before)
})

test('only opened paints go on the cab, and a choice that no longer fits shows the first paint without being lost', () => {
  const box = shelf(at(content.ranks[2])), c = new Career(content, box)
  assert.deepEqual(content.paints.filter((p) => c.unlocked(p)), content.paints.slice(0, 3)); assert.equal(c.setPaint(content.paints[5]), false); assert.equal(c.paint, content.paints[0])
  const seen = []; for (let i = 0; i < 3; i++) { c.cyclePaint(1); seen.push(c.paint) } assert.deepEqual(seen, [content.paints[1], content.paints[2], content.paints[0]]); c.cyclePaint(-1); assert.equal(c.paint, content.paints[2])
  for (const paint of ['gone', content.paints[5].id]) { const box = shelf(at(content.ranks[2], { paint })), k = new Career(content, box); assert.equal(k.paint, content.paints[0]); k.record({ earningsCents: 1, deliveries: 0 }); assert.equal(saved(box).paint, paint) }
})

test('a real shift: the breakdown adds up to the total, on both maps', async () => {
  for (const map of await loadMaps()) {
    const sim = new Sim(map, { seed: 11 }), bot = new Bot(sim), tally = newTally(); let over = null
    for (let i = 0; i < 60 * 600 && !over; i++) for (const e of sim.step(bot.read())) { if (e.type === 'delivered') tallyUp(tally, e); if (e.type === 'over') over = e }
    const { total, delivered } = sim.shift; assert.ok(over && delivered > 0, map.id); assert.equal(tally.fares + tally.tips + tally.time, total); assert.equal(Object.values(tally.ratings).reduce((a, b) => a + b), delivered)
    const c = new Career(content, shelf()), report = c.record({ earningsCents: total, deliveries: delivered }); assert.ok(report.promoted, 'the first finished shift with a fare earns the first license')
    const html = results({ shift: sim.shift, tally, report, grade: over.license, unfinished: over.unfinished, saved: true }); assert.ok(html.includes(report.rank.rankUp)); assert.ok(!/undefined|NaN|\{rank\}/.test(html)); assert.ok(!html.includes('Not saved'))
  }
})

test('the words: what is missing, never a rounded-up "done", and no markup from content', () => {
  const [, , , next] = content.ranks, c = new Career(content, shelf(JSON.stringify({ shifts: next.shifts - 1, earningsCents: next.earningsCents - 40, deliveries: next.deliveries - 1 })))
  assert.equal(missing(c), '1 shift, $1, 1 fare')
  const r = c.record({ earningsCents: 0, deliveries: 1 }), html = results({ shift: { total: 0, delivered: 0, lost: 0, bestCombo: 0 }, tally: newTally(), report: r, grade: 'No License', saved: false })
  assert.ok(html.includes('$1,199 / $1,200')); assert.ok(html.includes('Not saved')); assert.ok(html.includes('<b>None</b>'))
  assert.match(paintRow(c, content.paints[0]), /ON THE CAB/); assert.match(paintRow(c, content.paints[1]), /PAINT IT/); assert.match(paintRow(c, content.paints[5]), /LOCKED/); assert.match(careerLine(c), /^4 shifts/)
  assert.ok(!paintRow({ rankOf: () => next, unlocked: () => true }, { ...content.paints[0], name: '<img>' }).includes('<img>'))
})
