import { loadProgression } from './engine/career.js';
import { loadMaps } from './engine/content.js';
import { Game } from './engine/game.js';

const boot = document.querySelector('#boot');

async function run() {
  // ?map=florence  ?mode=shift|free  ?seed=7  ?clock=120  ?cab=yellow  ?paint=aqua  ?arrow=path.glb  ?content=builtin  ?bot  ?touch  ?quality=fixed  ?sounds=synth  ?shadows=0  ?bloom=0
  const q = new URLSearchParams(location.search), num = (k) => (q.has(k) && Number.isFinite(Number(q.get(k))) ? Number(q.get(k)) : undefined);
  const font = document.fonts?.load?.('800 60px "Barlow Condensed"').catch(() => {});   // signs are drawn with it
  const from = q.get('content') === 'builtin' ? null : undefined;
  const [maps, progression] = await Promise.all([loadMaps(from), loadProgression(from), Promise.race([font, new Promise((r) => setTimeout(r, 1500))])]);
  const game = new Game(maps, progression, { map: q.get('map') || undefined, seed: num('seed'), clock: num('clock'), cab: q.get('cab') || undefined, paint: q.get('paint') || undefined, bot: q.has('bot'), shadows: q.get('shadows') !== '0', bloom: q.get('bloom') !== '0', fixedQuality: q.get('quality') === 'fixed', sounds: q.get('sounds') || undefined,
    arrow: q.has('arrow') ? { ...(/\W/.test(q.get('arrow')) ? { asset: q.get('arrow') } : { style: q.get('arrow'), asset: null }), front: q.get('arrowFront') || 'x' } : undefined, cabFront: q.get('cabFront') || undefined, cabWheels: q.get('cabWheels') !== '0' });
  window.FARE = game;                       // for tuning from the console and for tests
  game.start(); boot.remove();
  if (q.has('mode')) game.begin(q.get('mode') === 'free' ? 'free' : 'shift');
}
run().catch((e) => {
  console.error(e);
  boot.textContent = /webgl/i.test(e.message) ? 'This browser could not start WebGL. Turn on hardware acceleration, or try another browser.' : `Fare Frenzy could not start: ${e.message}`;
});
