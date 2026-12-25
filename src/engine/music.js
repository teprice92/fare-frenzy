// One track at a time. Changing it crosses over; at its end a track runs into its own beginning.
const CROSS = 1.6, JOIN = 2.2;
export class Music {
  constructor(bank, out) { this.bank = bank; this.out = out; this.slot = null; this.live = []; }
  /** @param slot such as music-tokyo, or null for silence. Asking again for what is playing does nothing. */
  async play(slot) {
    if (slot === this.slot) return; const was = this.slot; this.slot = slot; await this.bank.index; if (this.slot !== slot) return;
    const got = slot && this.bank.has(slot) ? await this.bank.get(slot) : null; if (this.slot !== slot) return;      // the player moved on while it loaded
    this.fade(CROSS); if (was && was !== slot) this.bank.forget(was);                                                  // a decoded track is about 20 MB a minute: keep one
    if (got) this.start(got, this.bank.ctx.currentTime + 0.05, was ? CROSS : 0.4);
  }
  start(got, at, rise) {
    const { ctx } = this.bank, src = ctx.createBufferSource(), g = ctx.createGain(), { buffer, clip } = got, [a, b] = Array.isArray(clip?.loop) ? clip.loop : []; src.buffer = buffer; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(clip?.gain ?? 1, at + rise); src.connect(g).connect(this.out);
    const exact = Number.isFinite(a) && b > a + 1 && b <= buffer.duration + 0.01; if (exact) Object.assign(src, { loop: true, loopStart: a, loopEnd: b });                   // cut on the beat: loop it to the sample
    src.start(at); const t = { src, g, got, end: exact ? Infinity : at + buffer.duration }; this.live.push(t); src.onended = () => { g.disconnect(); this.live = this.live.filter((o) => o !== t); };
  }
  fade(s) { const now = this.bank.ctx.currentTime; for (const t of this.live) { t.end = Infinity; t.g.gain.cancelScheduledValues(now); t.g.gain.setTargetAtTime(0, now, s / 4); t.src.stop(now + s * 1.5); } }
  update() {
    const now = this.bank.ctx.currentTime, t = this.live.at(-1); if (!t || t.end - now > JOIN + 0.3) return; const at = Math.max(now + 0.02, t.end - JOIN);
    t.g.gain.setTargetAtTime(0, at, JOIN / 3); t.end = Infinity; this.start(t.got, at, 0.25);
  }
}
