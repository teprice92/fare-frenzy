// The sound bank: which slots there are, and the clip for each. A recorded clip if assets/audio/index.json lists one, else the stand-in from synth.js, else silence.
// Clips are MP3s written as base64 text by tools/build-audio.mjs, because repo snapshots carry text only. docs/AUDIO-ASSETS.md lists what to record.
import { RECIPES, render, seamless } from './synth.js';

export const DIR = 'assets/audio/';
export const PERSONAS = ['hurried', 'performer', 'observer', 'daredevil', 'regular'], MOMENTS = ['pickup', 'thrilled', 'scared', 'delivery', 'tip', 'timeout'];
/** Content gives riders a persona; without one the fare class decides. */
const BY_TIER = { red: 'hurried', orange: 'performer', yellow: 'observer', 'light-green': 'daredevil', green: 'regular' };
/** What the cabbie at the wheel says, as content calls it (`driver.voice`) and as it is in a slot name. */
export const CUES = { pickup: 'pickup', nearMiss: 'near-miss', shiftEnd: 'shift-end' };
export const driverSlot = (id, cue, take = 0) => `driver-${id}-${CUES[cue]}${take ? `-${take + 1}` : ''}`;
export const personaOf = (who) => (PERSONAS.includes(who?.persona) ? who.persona : BY_TIER[who?.tier] || 'regular');
export const mapSlot = (id) => String(id ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** Cities without music or street noise of their own yet play the nearest thing there is. */
export const BORROWED = { sanfrancisco: 'kitebay' };

/** Loops get their join baked in, in seconds of crossfade. Music is joined while it plays (music.js). */
const JOIN = [[/^engine-/, 0.12], [/^(tyre|boost|wind)/, 0.3], [/^ambience-/, 1.5]];
const joinOf = (slot) => JOIN.find(([re]) => re.test(slot))?.[1] || 0;
export const FIXED = Object.keys(RECIPES);
/** Is this a name the game would ever ask for? `-2` to `-9` are extra takes of the same slot, picked at random. */
export function known(slot) {
  const s = slot.replace(/-[2-9]$/, ''); if (FIXED.includes(slot) || (FIXED.includes(s) && !joinOf(s))) return true;
  if (/^(music|ambience)-[a-z0-9]+$/.test(slot) || /^driver-[a-z][a-z0-9]*(-[a-z0-9]+)*?-(pickup|near-miss|shift-end)$/.test(s)) return true; const v = /^voice-([a-z0-9]+(?:-[a-z0-9]+)*?)-(pickup|thrilled|scared|delivery|tip|timeout)(-[a-z0-9]+)?$/.exec(s); return !!v;
}

/** Leading and trailing silence, such as the padding MP3 encoders add, would be a hole in a loop. */
export function trimmed(channels, floor = 0.0008) {
  const n = channels[0].length, loud = (i) => channels.some((d) => Math.abs(d[i]) > floor); let a = 0, b = n; while (a < n && !loud(a)) a++; while (b > a && !loud(b - 1)) b--; return b - a < n / 4 ? channels : channels.map((d) => d.subarray(a, b));
}
async function bytes(text) {
  const t = text.replace(/\s+/g, ''); if (!/^[A-Za-z0-9+/]+=*$/.test(t)) throw new Error('not base64');
  return (await fetch(`data:audio/mpeg;base64,${t}`)).arrayBuffer();     // the browser decodes this off the main thread, so a big track arriving mid-drive doesn't cost a frame
}

export class Bank {
  /** @param recorded false plays only the stand-ins (?sounds=synth) */
  constructor({ recorded = true } = {}) { this.ctx = null; this.items = new Map(); this.clips = {}; this.queue = Promise.resolve(); this.index = recorded ? this.readIndex() : Promise.resolve(); }
  async readIndex() {
    try { const r = await fetch(`${DIR}index.json`); if (!r.ok) throw new Error(r.status); const j = await r.json(); for (const [slot, c] of Object.entries(j.clips || {})) if (typeof c?.file === 'string' && !/[/\\]/.test(c.file)) this.clips[slot] = c; }
    catch (e) { console.info(`[fare-frenzy] no recorded sounds (${e.message}), using the stand-ins`); }
  }
  /** The recorded takes of a slot. */
  takes(slot) { return [slot, ...[2, 3, 4, 5, 6, 7, 8, 9].map((n) => `${slot}-${n}`)].filter((s) => this.clips[s]); }
  has(slot) { return !!this.clips[slot]; }
  /** `music` or `ambience` for a city: its own, or while nobody has recorded that, the one it borrows. Ask once the index is in. */
  cityClip(kind, id) { const own = `${kind}-${id}`, other = `${kind}-${BORROWED[id]}`; return !this.clips[own] && Object.hasOwn(BORROWED, id) && this.clips[other] ? other : own; }
  /** Resolves to { buffer, clip } or null. Never rejects. */
  get(slot) {
    if (!this.items.has(slot)) { const it = { done: null }; it.promise = this.load(slot).catch((e) => { console.warn(`[fare-frenzy] sound ${slot} not usable: ${e.message}`); return this.standIn(slot); }).then((r) => (it.done = r)); this.items.set(slot, it); }
    return this.items.get(slot).promise;
  }
  /** What can play this instant, or null; asks for it if nobody has yet. */
  peek(slot) { const it = this.items.get(slot); if (!it) this.get(slot); return it?.done || null; }
  forget(slot) { this.items.delete(slot); }
  /** Put a decoded clip in a slot by hand, to try it before shipping it. */
  fill(slot, buffer) { this.clips[slot] = { file: '(dropped)' }; this.items.set(slot, { done: null, promise: null }); const it = this.items.get(slot); it.done = this.finish(slot, buffer, this.clips[slot]); it.promise = Promise.resolve(it.done); }

  async load(slot) {
    await this.index; const clip = this.clips[slot]; if (!clip) return this.standIn(slot);
    const r = await fetch(DIR + clip.file); if (!r.ok) throw new Error(`${r.status} for ${clip.file}`);
    return this.finish(slot, await this.ctx.decodeAudioData(await bytes(await r.text())), clip);
  }
  finish(slot, buffer, clip) { const join = joinOf(slot); if (!join) return { buffer, clip }; const list = seamless(trimmed(Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i))), buffer.sampleRate, join); return { buffer: this.pack(list, buffer.sampleRate), clip }; }
  pack(list, rate) { const b = this.ctx.createBuffer(list.length, list[0].length, rate); list.forEach((d, i) => b.copyToChannel(d, i)); return b; }
  /** One at a time with a breath between, so working them out never holds up a frame for long. */
  standIn(slot) {
    const name = RECIPES[slot] ? slot : slot.startsWith('ambience-') ? 'ambience-city' : null; if (!name) return null;
    const job = this.queue.then(() => new Promise((ok) => setTimeout(ok, 12))).then(() => { const { rate, channels } = render(name, this.ctx.sampleRate); return { buffer: this.pack(channels, rate), clip: null }; }); this.queue = job.catch(() => {}); return job;
  }
}
