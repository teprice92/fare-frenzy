#!/usr/bin/env node
// Turns finished sound files into what the game ships: levelled MP3s written as base64 text, plus assets/audio/index.json.
//   node tools/build-audio.mjs <folder> [--out assets/audio] [--dry]
// Name each file after its slot (docs/AUDIO-ASSETS.md, docs/DRIVER-VOICES.md): engine-drive.wav, music-florence.mp3. mp3, wav, ogg, flac and m4a are read. Needs ffmpeg.
// Slots that are not in the folder are left as they are. To take one out: node tools/build-audio.mjs --remove music-florence
// Optional <folder>/clips.json: { "music-florence": { "loop": [1.85, 107.4], "gain": 0.9 } }. Loop points are seconds, on the beat.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { extname, join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { known } from '../src/engine/audioBank.js';

const args = process.argv.slice(2), opt = (k) => { const i = args.indexOf(k); return i < 0 ? null : args.splice(i, 2)[1]; }, flag = (k) => { const i = args.indexOf(k); return i >= 0 && !!args.splice(i, 1); };
const out = opt('--out') || fileURLToPath(new URL('../assets/audio/', import.meta.url)), gone = opt('--remove'), dry = flag('--dry'), dir = args[0];
const indexFile = join(out, 'index.json'), index = existsSync(indexFile) ? JSON.parse(readFileSync(indexFile, 'utf8')) : { clips: {} }, stop = (m) => { console.error(m); process.exit(1); };
const save = () => writeFileSync(indexFile, `${JSON.stringify({ clips: Object.fromEntries(Object.entries(index.clips).sort(([a], [b]) => (a < b ? -1 : 1))) }, null, 1)}\n`);

/** Loudness (LUFS), bitrate, channels and the longest file worth shipping, by kind. Short sounds are levelled by peak instead: loudness means little under half a second. */
const KIND = [[/^music-/, { lufs: -16, rate: '112k', ch: 2, most: 240 }], [/^ambience-/, { lufs: -24, rate: '80k', ch: 2, most: 40 }], [/^(voice|driver)-/, { lufs: -17, rate: '64k', ch: 1, most: 6 }], [/^(engine|tyre|boost-loop|wind)/, { lufs: -18, rate: '96k', ch: 1, most: 15 }], [/./, { peak: -1.5, rate: '80k', ch: 1, most: 5 }]];

if (gone) { if (!index.clips[gone]) stop(`${gone} is not in ${indexFile}`); rmSync(join(out, index.clips[gone].file), { force: true }); delete index.clips[gone]; save(); console.log(`removed ${gone}`); process.exit(); }
if (!dir || !existsSync(dir)) stop('usage: node tools/build-audio.mjs <folder with sound files> [--dry]');
const extra = existsSync(join(dir, 'clips.json')) ? JSON.parse(readFileSync(join(dir, 'clips.json'), 'utf8')) : {}, files = readdirSync(dir).filter((f) => /\.(mp3|wav|ogg|flac|m4a)$/i.test(f)).sort();
const wrong = files.filter((f) => !known(basename(f, extname(f)))); if (wrong.length) stop(`not slot names: ${wrong.join(', ')}\nThe names are in docs/AUDIO-ASSETS.md. Nothing was written.`);
if (!files.length) stop(`no sound files in ${dir}`);

const ff = (...a) => { try { return execFileSync('ffmpeg', ['-hide_banner', '-nostdin', ...a], { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 }); } catch (e) { stop(e.code === 'ENOENT' ? 'ffmpeg is not installed' : `ffmpeg: ${e.stderr?.toString().split('\n').slice(-4).join('\n')}`); } };
const seconds = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString()), spike = (f) => { const r = execFileSync('sh', ['-c', 'ffmpeg -hide_banner -nostdin -i "$1" -af volumedetect -f null - 2>&1', 'sh', f]).toString(); return Number(/max_volume: (-?[\d.]+) dB/.exec(r)?.[1] ?? 0); };
mkdirSync(out, { recursive: true }); let total = 0;
for (const f of files) {
  const slot = basename(f, extname(f)), src = join(dir, f), k = KIND.find(([re]) => re.test(slot))[1], len = seconds(src);
  // One-shots start on the sound: silence ahead of it would play as lag.
  const loop = /^(engine|tyre|boost-loop|wind|ambience|music)-?/.test(slot) && slot !== 'boost', lead = loop ? '' : 'silenceremove=start_periods=1:start_threshold=-45dB,', level = k.lufs ? `loudnorm=I=${k.lufs}:TP=-1.5:LRA=11` : `volume=${(k.peak - spike(src)).toFixed(2)}dB`;
  const mp3 = ff('-loglevel', 'error', '-i', src, '-vn', '-map_metadata', '-1', '-t', String(k.most), '-af', `${lead}${level}`, '-ac', String(k.ch), '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', k.rate, '-f', 'mp3', '-'), text = mp3.toString('base64'), clip = { file: `${slot}.mp3.b64.txt`, seconds: Number(Math.min(len, k.most).toFixed(2)) };
  for (const key of ['loop', 'gain']) if (extra[slot]?.[key] !== undefined) clip[key] = extra[slot][key];
  if (!dry) { writeFileSync(join(out, clip.file), text); index.clips[slot] = clip; } total += text.length;
  console.log(`${slot.padEnd(34)} ${clip.seconds.toFixed(1).padStart(6)} s ${(text.length / 1024).toFixed(0).padStart(6)} KB${len > k.most ? `  cut from ${len.toFixed(1)} s` : ''}${text.length > 4e6 ? '  LARGE: check the repo limit' : ''}`);
}
if (!dry) save(); console.log(`${files.length} clips, ${(total / 1048576).toFixed(1)} MB of text${dry ? ', nothing written' : ` in ${out}`}`);
