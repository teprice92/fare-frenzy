// What the cabbie at the wheel says and when: a word to whoever got in, a yell at a close call, a sign-off. Looks and sound only: it listens to events and changes none.
// Lines are content (`driver.voice`); take n of a cue is recorded as driverSlot(id, cue, n). The caption shows with or without a recording.
import { CUES, driverSlot } from './audioBank.js';

/** Seconds: how long the rider's own greeting has the screen, how late a reply may still come, and how long between two yells. */
export const TIMING = { reply: 2.7, late: 5.5, yell: 9, signOff: 1.4 };
const linesOf = (driver, cue) => { const l = driver?.voice?.[cue]; return Array.isArray(l) ? l.filter((t) => typeof t === 'string' && t.trim()).slice(0, 9) : []; };

export class Quips {
  /** @param audio needs bank.has, quip, readyDriver and talking  @param show (name, text) => caption  @param random 0..1 */
  constructor(audio, show, random = Math.random) { this.audio = audio; this.show = show; this.random = random; this.said = {}; this.driver = null; this.start(null); }
  /** A new shift, maybe with someone else driving. */
  start(driver) { this.driver = driver; this.next = null; this.yellAt = -Infinity; if (driver) this.audio.readyDriver(Object.keys(CUES).flatMap((c) => linesOf(driver, c).map((_, i) => driverSlot(driver.id, c, i)))); }
  /** One of the takes, never the same twice running. Recorded ones first, so nobody mouths a line while the other is ready. */
  pick(cue) {
    const { driver } = this, lines = linesOf(driver, cue).map((text, i) => ({ text, slot: driverSlot(driver.id, cue, i) })), heard = lines.filter((l) => this.audio.bank.has(l.slot)), from = heard.length ? heard : lines, fresh = from.filter((l) => l.slot !== this.said[cue]), pool = fresh.length ? fresh : from;
    if (!pool.length) return null; const l = pool[Math.floor(this.random() * pool.length)]; this.said[cue] = l.slot; return l;
  }
  say(l, last) { if (!l) return false; this.audio.quip(l.slot, last); this.show(this.driver.name, l.text); return true; }

  /** Someone is aboard. They have just said where to; the cabbie answers once they are done. */
  aboard(time) { this.next = { cue: 'pickup', at: time + TIMING.reply, by: time + TIMING.late }; }
  /** The ride is over, one way or another: too late to welcome anyone. */
  alone() { if (this.next?.cue === 'pickup') this.next = null; }
  /** @returns whether they yelled, in which case the rider lets them */
  near(time) { if (time < this.yellAt || this.audio.talking) return false; const did = this.say(this.pick('nearMiss')); if (did) this.yellAt = time + TIMING.yell; return did; }
  /** @returns the sign-off for the results screen, or null. It is spoken after the bell. */
  over(time) { const line = this.pick('shiftEnd'); this.next = line && { cue: 'shiftEnd', line, at: time + TIMING.signOff, by: time + TIMING.signOff + 3 }; return line && { name: this.driver.name, text: line.text }; }
  /** Every frame. */
  update(time) {
    const n = this.next; if (!n || time < n.at) return; if (time > n.by) { this.next = null; return; }
    if (n.cue === 'shiftEnd') { this.next = null; this.audio.quip(n.line.slot, true); } else if (!this.audio.talking) { this.next = null; this.say(this.pick(n.cue)); }
  }
}
