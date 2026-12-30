#!/usr/bin/env python3
"""Takes the cabs and passengers pulled from Taylor's PC and puts them in the game. docs/MODEL-ASSETS.md says which files, and what to look at afterwards.

    python3 -I tools/import-models.py <folder with .glb files> [--out assets/models] [--only cab-kei] [--dry]
    python3 -I tools/import-models.py --remove cab-kei

Needs numpy, Pillow and node; run from the repo root. SM_Cab_<Name>.glb becomes cab-<name>, SK_Pax_<Name>.glb becomes pax-<name>, SK_Driver_<Name>.glb becomes driver-<name>; anything else is skipped.
Cabs: found by itself are the wheels (cut free so they turn), the painted windows (cut open so people show), the body colour (so it can be resprayed),
the roof and the doors. People: any humanoid skeleton is reduced to upright bones with the names the game uses, so it can be posed like everyone else.
Whatever it gets wrong is put right in tools/models.json, per model, under the same names it prints. The game reads assets/models/index.json.
"""
import sys; sys.dont_write_bytecode = True
import argparse, base64, importlib.util, io, json, re, struct, subprocess, tempfile
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('build_models', HERE / 'build-models.py'); bm = importlib.util.module_from_spec(spec); spec.loader.exec_module(bm)
CAB = {'triangles': 14000, 'texture': 1024, 'quality': 70, 'front': '-x', 'length': 4.6, 'wheel': 700}
PAX = {'triangles': 4400, 'texture': 768, 'quality': 80, 'height': 1.8}
LIMIT = {'cab': 900_000, 'pax': 450_000, 'driver': 450_000}                    # characters of text per file


class Wrong(Exception): pass


# ---- reading ----
def matrix(n):
    if 'matrix' in n: return np.array(n['matrix'], 'f8').reshape(4, 4).T
    x, y, z, w = n.get('rotation', [0, 0, 0, 1]); m = np.eye(4)
    m[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * np.array(n.get('scale', [1, 1, 1]))
    m[:3, 3] = n.get('translation', [0, 0, 0]); return m


def load(path):
    """Every triangle of a GLB in one mesh, in world space (skinned ones in their own), with its picture and skeleton."""
    raw = path.read_bytes()
    if raw[:4] != b'glTF': raise Wrong('not a GLB')
    n = struct.unpack('<I', raw[12:16])[0]; doc = json.loads(raw[20:20 + n]); data = raw[28 + n:]
    packed = [e for e in doc.get('extensionsRequired', []) if re.search('draco|meshopt', e, re.I)]
    if packed: raise Wrong(f'compressed with {packed[0]}; export it without compression')

    def chunk(i): v = doc['bufferViews'][i]; return data[v.get('byteOffset', 0):][:v['byteLength']], v.get('byteStride')
    def acc(i):
        a = doc['accessors'][i]; k = {**bm.KIND, 'MAT4': 16}[a['type']]; t = np.dtype('<' + bm.TYPE[a['componentType']]); body, stride = chunk(a['bufferView']); step = stride or t.itemsize * k
        out = np.ndarray((a['count'], k), t, body, a.get('byteOffset', 0), (step, t.itemsize)).copy()
        return out / np.iinfo(out.dtype).max if a.get('normalized') else out

    nodes = doc['nodes']; up = {c: i for i, m in enumerate(nodes) for c in m.get('children', [])}
    def world(i): m = matrix(nodes[i]); return world(up[i]) @ m if i in up else m
    parts, faces, at, pictures, skin = {}, [], 0, set(), None
    for i, node in enumerate(nodes):
        if 'mesh' not in node: continue
        w = np.eye(4) if 'skin' in node else world(i); skin = node.get('skin', skin)
        for p in doc['meshes'][node['mesh']]['primitives']:
            if p.get('mode', 4) != 4: continue
            v = {k: acc(x).astype('f8') for k, x in p['attributes'].items() if k in ('POSITION', 'NORMAL', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0')}; idx = acc(p['indices']).reshape(-1, 3).astype(int) if 'indices' in p else np.arange(len(v['POSITION'])).reshape(-1, 3)
            v['POSITION'] = v['POSITION'] @ w[:3, :3].T + w[:3, 3]; turn = np.linalg.inv(w[:3, :3])
            if np.linalg.det(w[:3, :3]) < 0: idx = idx[:, ::-1]
            if 'NORMAL' in v: v['NORMAL'] = v['NORMAL'] @ turn
            else:
                f = np.cross(v['POSITION'][idx[:, 1]] - v['POSITION'][idx[:, 0]], v['POSITION'][idx[:, 2]] - v['POSITION'][idx[:, 0]]); v['NORMAL'] = np.zeros_like(v['POSITION'])
                for c in range(3): np.add.at(v['NORMAL'], idx[:, c], f)
            v.setdefault('TEXCOORD_0', np.zeros((len(v['POSITION']), 2)))
            tex = doc['materials'][p['material']].get('pbrMetallicRoughness', {}).get('baseColorTexture') if 'material' in p else None
            if tex: pictures.add(doc['textures'][tex['index']]['source'])
            for k, a in v.items(): parts.setdefault(k, []).append(a)
            faces.append(idx + at); at += len(v['POSITION'])
    if not faces: raise Wrong('no triangles in it')
    if any(len(l) != len(faces) for l in parts.values()): raise Wrong('some parts have a skeleton and some do not')
    if len(pictures) != 1: raise Wrong(f'{len(pictures)} colour pictures; it needs exactly one (untextured export?)')
    mesh = {k: np.concatenate(l) for k, l in parts.items()}; mesh['TEXCOORD_0'] %= 1.0 + 1e-9; image = Image.open(io.BytesIO(chunk(doc['images'][pictures.pop()]['bufferView'])[0])).convert('RGB'); bones = None
    if skin is not None:
        s = doc['skins'][skin]; j = s['joints']; ibm = acc(s['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1); parent = []
        for i in j:
            while i in up and up[i] not in j: i = up[i]
            parent.append(j.index(up[i]) if i in up else -1)
        bones = {'names': [nodes[i].get('name', f'joint{i}') for i in j], 'parent': parent, 'at': np.linalg.inv(ibm)[:, :3, 3]}
    return mesh, np.concatenate(faces), image, bones


# ---- fewer triangles ----
def reduce(mesh, idx, target, keep=()):
    """Same corners, fewer faces; none are lost inside the boxes in `keep`. Corners of equal position, normal and picture are joined first, or nothing could be simplified."""
    keys = [k for k in ('POSITION', 'NORMAL', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0') if k in mesh]; size = np.ptp(mesh['POSITION'], axis=0).max(); unit = {'POSITION': size * 1e-5, 'NORMAL': 0.02, 'TEXCOORD_0': 1e-5}
    _, first, back = np.unique(np.concatenate([np.round(mesh[k] / unit.get(k, 1e-3)) for k in keys], 1), axis=0, return_index=True, return_inverse=True); mesh = {k: mesh[k][first] for k in keys}; idx = back.ravel()[idx]
    if len(idx) <= target: return mesh, idx
    nrm = mesh['NORMAL'] / np.maximum(np.linalg.norm(mesh['NORMAL'], axis=1, keepdims=True), 1e-9); extra = [nrm, mesh['TEXCOORD_0']]; weights = [0.4] * 3 + [4.0] * 2
    with tempfile.TemporaryDirectory() as d:
        d = Path(d); held = np.zeros(len(nrm), bool)
        for q in keep: held |= (np.abs(mesh['POSITION'] - q['at']) <= np.array(q['size']) / 2).all(1)
        held.astype('u1').tofile(d / 'held.u8'); (d / 'job.json').write_text(json.dumps({'stride': 5, 'weights': weights, 'target': int(target)})); mesh['POSITION'].astype('<f4').tofile(d / 'positions.f32'); np.concatenate(extra, 1).astype('<f4').tofile(d / 'attributes.f32'); idx.astype('<u4').tofile(d / 'indices.u32')
        r = subprocess.run(['node', str(HERE / 'simplify.mjs'), str(d)], capture_output=True, text=True)
        if r.returncode: raise Wrong(f'simplify.mjs: {r.stderr.strip()[-300:]}')
        return mesh, np.fromfile(d / 'out.u32', '<u4').reshape(-1, 3).astype(int)


class Nearest:
    """Finds, for points on a thinned model, the nearest points of the original that face the same way. Buckets, so numpy is enough."""
    def __init__(self, P, N):
        self.size = np.ptp(P, axis=0).max() / 90; self.low = P.min(0) - 2 * self.size; self.dim = np.ceil((P.max(0) - self.low) / self.size).astype(int) + 3; key = self.key(self.cell(P)); self.order = np.argsort(key, kind='stable'); self.keys, self.P, self.N = key[self.order], P[self.order], N[self.order]
    def cell(self, P): return np.clip(((P - self.low) / self.size).astype(int), 1, self.dim - 2)
    def key(self, c): return (c[:, 0] * self.dim[1] + c[:, 1]) * self.dim[2] + c[:, 2]
    def __call__(self, P, N):
        """Number of the nearest point for each, -1 where there is none about."""
        best, who, c = np.full(len(P), np.inf), np.full(len(P), -1), self.cell(P)
        for d in np.array(np.meshgrid([-1, 0, 1], [-1, 0, 1], [-1, 0, 1])).reshape(3, -1).T:
            k = self.key(c + d); a, n = np.searchsorted(self.keys, k), None; n = np.searchsorted(self.keys, k, 'right') - a; many = np.where(n > 0)[0]
            for part in np.array_split(many, max(1, int(n.sum() // 4_000_000) + 1)):
                if not len(part): continue
                q = np.repeat(part, n[part]); j = np.arange(len(q)) - np.repeat(np.cumsum(n[part]) - n[part], n[part]) + a[q]; gap = ((self.P[j] - P[q]) ** 2).sum(1); gap[(self.N[j] * N[q]).sum(1) < 0.2] = np.inf
                least = np.minimum.reduceat(gap, np.cumsum(n[part]) - n[part]); hit = np.where(gap == np.repeat(least, n[part]))[0]; one = np.unique(q[hit], return_index=True); q1, j1, g1 = one[0], j[hit][one[1]], gap[hit][one[1]]; ok = g1 < best[q1]; best[q1[ok]], who[q1[ok]] = g1[ok], self.order[j1[ok]]
        return who


SPOTS = np.array([[1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4], [3, 3, 1], [3, 1, 3], [1, 3, 3], [10, 1, 1], [1, 10, 1], [1, 1, 10]], 'f8'); SPOTS /= SPOTS.sum(1, keepdims=True)
def mend(mesh, idx, was, faces, image, bad=16.0):
    """Thinning out joins faces across the seams of the picture, and such a face then shows a stripe of whatever lies between. Those get their place in the
    picture from the original face underneath instead. `was` and `faces` are the model before. Returns the mesh, its faces, and how many were mended."""
    tex = np.asarray(image).astype('f8'); h, w = tex.shape[:2]; look = lambda uv: tex[np.clip((uv[..., 1] * h).astype(int), 0, h - 1), np.clip((uv[..., 0] * w).astype(int), 0, w - 1)]
    P, T = was['POSITION'][faces], was['TEXCOORD_0'][faces]; c = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); area = np.linalg.norm(c, axis=1); r = np.random.default_rng(2); f = r.choice(len(faces), 300_000, p=area / area.sum()); b = r.dirichlet([1, 1, 1], len(f))
    near = Nearest((P[f] * b[..., None]).sum(1), c[f] / np.maximum(area[f][:, None], 1e-12)); ink = look((T[f] * b[..., None]).sum(1))
    Q, U = mesh['POSITION'][idx], mesh['TEXCOORD_0'][idx]; n = np.cross(Q[:, 1] - Q[:, 0], Q[:, 2] - Q[:, 0]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12); at = np.einsum('sk,fkd->fsd', SPOTS, Q)
    hit = near(at.reshape(-1, 3), np.repeat(n, len(SPOTS), 0)).reshape(len(Q), -1); known = hit >= 0; want = ink[hit]; miss = lambda uv, i: np.where(known[i], np.abs(look(uv) - want[i]).mean(-1), 0).sum(1) / np.maximum(known[i].sum(1), 1)
    err = miss(np.einsum('sk,fkd->fsd', SPOTS, U), slice(None)); todo = np.where((err > bad) & known.any(1))[0]; best, uv = err[todo].copy(), U[todo].copy()
    # The original face's own picture map, carried on to all three corners; or, if none fits, one flat colour.
    e1, e2 = P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]; d11, d12, d22 = (e1 * e1).sum(1), (e1 * e2).sum(1), (e2 * e2).sum(1); det = np.maximum(d11 * d22 - d12 * d12, 1e-30)
    for s in range(len(SPOTS)):
        g, ok = f[hit[todo, s]], known[todo, s]; v = Q[todo] - P[g][:, :1]; a1, a2 = np.einsum('fkd,fd->fk', v, e1[g]), np.einsum('fkd,fd->fk', v, e2[g]); s1, s2 = (d22[g][:, None] * a1 - d12[g][:, None] * a2) / det[g][:, None], (d11[g][:, None] * a2 - d12[g][:, None] * a1) / det[g][:, None]
        full = T[g][:, :1] + s1[..., None] * (T[g][:, 1:2] - T[g][:, :1]) + s2[..., None] * (T[g][:, 2:] - T[g][:, :1]); flat = np.repeat((T[g] * b[hit[todo, s]][..., None]).sum(1)[:, None], 3, 1)
        for to, extra in ((full, 0), (flat, 2.0)): e = miss(np.einsum('sk,fkd->fsd', SPOTS, to), todo) + extra; e[~ok | (to.min((1, 2)) < 0) | (to.max((1, 2)) > 1)] = np.inf; ok2 = e < best * 0.8; best[ok2], uv[ok2] = e[ok2], to[ok2]
    won = best < err[todo]; todo, uv = todo[won], uv[won]; corners = idx[todo].ravel(); out = {k: np.concatenate([v, v[corners]]) for k, v in mesh.items()}; out['TEXCOORD_0'][len(mesh['POSITION']):] = uv.reshape(-1, 2); idx = idx.copy(); idx[todo] = len(mesh['POSITION']) + np.arange(len(corners)).reshape(-1, 3)
    keys = list(out); _, first, back = np.unique(np.concatenate([np.round(out[k] / (2e-5 if k in ('POSITION', 'TEXCOORD_0') else 0.02)) for k in keys], 1), axis=0, return_index=True, return_inverse=True); return {k: v[first] for k, v in out.items()}, back.ravel()[idx], len(todo)


def picture(w, image, size, quality, sub=2):
    side = min(size, max(image.size)); jpg = io.BytesIO(); image.resize((side, side), Image.LANCZOS).save(jpg, 'JPEG', quality=quality, subsampling=sub, optimize=True, progressive=True)
    w.doc['images'] = [{'mimeType': 'image/jpeg', 'bufferView': w.view(jpg.getvalue())}]; w.doc['samplers'] = [{'magFilter': 9729, 'minFilter': 9987}]; w.doc['textures'] = [{'source': 0, 'sampler': 0}]; return len(jpg.getvalue())


# ---- cabs ----
AXES = {'z': (0, 2, 1, 1), '-z': (0, 2, -1, -1), 'x': (2, 0, -1, 1), '-x': (2, 0, 1, -1)}   # game x and z: which model axis, and its sign (as TURN in cabs.js)
linear = lambda c: np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
hexed = lambda c: '#%02x%02x%02x' % tuple(int(round(v)) for v in c)


def sample(mesh, idx, image, n=300_000):
    """Points spread evenly over the surface: where, which way it faces, and its colour 0..255."""
    P, T = mesh['POSITION'][idx], mesh['TEXCOORD_0'][idx]; c = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); area = np.linalg.norm(c, axis=1); r = np.random.default_rng(1); f = r.choice(len(idx), n, p=area / area.sum())
    a, b = r.random(n), r.random(n); flip = a + b > 1; a[flip], b[flip] = 1 - a[flip], 1 - b[flip]; mix = lambda t: t[f, 0] + a[:, None] * (t[f, 1] - t[f, 0]) + b[:, None] * (t[f, 2] - t[f, 0])
    tex = np.asarray(image); uv = mix(T); h, w = tex.shape[:2]; return mix(P), c[f] / np.maximum(area[f][:, None], 1e-12), tex[np.clip((uv[:, 1] * h).astype(int), 0, h - 1), np.clip((uv[:, 0] * w).astype(int), 0, w - 1)].astype('f8')


def wheels(P, N):
    """Where the tyres are: { axle, radius }, axle as [front, rear]. A tyre touches the ground, and its tread faces away from the hub at one distance all round."""
    L, wide = np.ptp(P[:, 2]), np.abs(P[:, 0]).max(); low = P[(P[:, 1] < 0.02 * L) & (np.abs(P[:, 0]) > wide * 0.45)]; out = []
    if len(low) < 40: raise Wrong('cannot find the wheels: nothing but the body touches the ground')
    for end in (1, -1):
        z = low[low[:, 2] * end > L * 0.1][:, 2]
        if len(z) < 15: raise Wrong(f'cannot find the {"front" if end > 0 else "rear"} wheels')
        best = (0, 0, 0); near = (np.abs(P[:, 0]) > wide * 0.5) & (P[:, 2] * end > 0) & (P[:, 1] < L * 0.32); p, n = P[near], N[near]
        for z0 in np.median(z) + np.linspace(-0.03, 0.03, 13) * L:
            for r in np.linspace(0.05, 0.16, 56) * L:
                dy, dz = p[:, 1] - r, p[:, 2] - z0; d = np.hypot(dy, dz); on = np.abs(d - r) < 0.03 * r; score = (np.maximum(0, (n[on, 1] * dy[on] + n[on, 2] * dz[on]) / d[on] - 0.8) / r).sum()
                if score > best[0]: best = (score, z0, r)
        out.append(best[1:])
    return {'axle': [round(o[0], 3) for o in out], 'radius': [round(o[1], 3) for o in out]}


def measure(P, N, C, own):
    """What the game needs to know, in metres: nose +z, their left +x, tyres on y = 0."""
    L, top, wide = np.ptp(P[:, 2]), P[:, 1].max(), np.abs(P[:, 0]).max(); given = own.get('wheels') or {}; fit = {'wheels': {**({} if 'axle' in given and 'radius' in given else wheels(P, N)), **given}}; za, zb = fit['wheels']['axle']; mid = (za + zb) / 2
    height = lambda x, z, dx=0.12, dz=0.12: (lambda y: float(np.percentile(y, 97)) if len(y) > 4 else 0.0)(P[(np.abs(P[:, 0] - x) < dx) & (np.abs(P[:, 2] - z) < dz) & (N[:, 1] > 0.3)][:, 1])
    lin = linear(C / 255); dark = lin.max(1) < 0.055; up = (np.abs(N[:, 1]) < 0.93) & (np.abs(P[:, 0]) > wide * 0.5) & (P[:, 2] < za) & (P[:, 2] > zb)
    # Windows: the band above the doors where the sides are mostly near-black paint.
    step = 0.04; rows = np.arange(0.62, top, step); share = np.array([dark[up & (P[:, 1] >= y) & (P[:, 1] < y + step)].mean() if (up & (P[:, 1] >= y) & (P[:, 1] < y + step)).sum() > 30 else 0 for y in rows]); good = share > 0.4; run = best = (0, 0)
    for i, g in enumerate(np.append(good, False)): run = (run[0] if g and i > run[0] and good[i - 1] else i, i + 1) if g else run; best = max(best, run, key=lambda r: r[1] - r[0])
    roof = max(height(x, mid - 0.3 + z) for x in (-0.45, 0.45) for z in (-0.3, 0, 0.3)); belt = float(np.percentile(P[(np.abs(P[:, 0]) > wide * 0.88) & (P[:, 2] < za) & (P[:, 2] > zb)][:, 1], 95))
    fit['open'] = bool(height(0, mid - 0.2, 0.3, 0.3) < belt + 0.12)            # nothing over the seats that is higher than the doors
    fit['windows'] = [round(rows[best[0]] - 0.07, 2), round(rows[best[1] - 1] + step + 0.07, 2)] if best[1] - best[0] >= 5 and not fit['open'] else None
    sill = fit['windows'][0] if fit['windows'] else belt if fit['open'] else top * 0.6
    fit['door'] = [round(mid + 0.12, 2), round(max(sill - 0.24, 0.5), 2), 0.6]
    deck = height(0, -L / 2 + 0.35, 0.3, 0.15); deck = deck if deck > belt * 0.6 else belt; fit['deck'] = round(deck, 2); fit['belt'] = round(belt, 2)
    fit['sign'] = [round(deck, 2), round(-L / 2 + 0.45, 2), 0.16] if fit['open'] else [round(roof, 2), round(mid - 0.18, 2), 0.42]
    if fit['open']:                                            # its own seats, where there are any: 0.39 is under a hip at 0.47
        soft = [y for y in (height(x, z, 0.15, 0.12) for x in (-0.38, 0.38) for z in (-0.6, 0.24)) if y > 0.2]; fit['seat'] = round(float(np.clip(np.median(soft) - 0.39, -0.1, 0.45)), 2) if soft else 0.0
    under = P[(np.abs(P[:, 0]) < wide * 0.55) & (np.abs(P[:, 2] - mid) < (za - zb) * 0.25) & (N[:, 1] < -0.3) & (P[:, 1] < top * 0.5)][:, 1]; lift = float(np.percentile(under, 20)) - 0.24 if len(under) > 40 else 0
    if lift > 0.06: fit['floor'] = round(min(lift, 0.6), 2)    # it stands high: the game's floor has to go up with it
    # Body colour: the commonest strong hue on the outside, taken where it is well lit.
    out = (P[:, 1] > top * 0.2) & (lin.max(1) > 0.06); chroma = lin.max(1) - lin.min(1); strong = out & (chroma > 0.4 * lin.max(1)); fit['paint'] = None
    if strong.sum() > 0.12 * out.sum():
        c = lin[strong]; u = c - c.min(1, keepdims=True); hue = np.arctan2(np.sqrt(3) * (u[:, 1] - u[:, 2]), 2 * u[:, 0] - u[:, 1] - u[:, 2]); h, e = np.histogram(hue, 48, (-np.pi, np.pi)); k = np.argmax(h + np.roll(h, 1) + np.roll(h, -1)); same = np.abs((hue - (e[k] + e[k + 1]) / 2 + np.pi) % (2 * np.pi) - np.pi) < 0.2
        if same.sum() > 0.1 * out.sum(): body = C[strong][same]; v = body.max(1); fit['paint'] = hexed(np.median(body[(v >= np.percentile(v, 55)) & (v <= np.percentile(v, 90))], 0)); fit['painted'] = round(float(same.sum() / out.sum()), 2)
    return fit


hue = lambda t: (lambda d: d / (np.linalg.norm(d, axis=-1, keepdims=True) + 1e-6))(t - t.min(-1, keepdims=True)); strength = lambda t: (t.max(-1) - t.min(-1)) / np.maximum(t.max(-1), 1)
def recolour(tex, was, new):
    """Texels of one body colour in another. Those in between it and white go to whichever is nearer."""
    k = np.clip((strength(tex) / strength(was) - 0.28) / 0.34, 0, 1)[..., None]; k = k * k * (3 - 2 * k); v = tex.max(-1, keepdims=True); return new * np.minimum(v / was.max(), 1.1) * k + v * (1 - k)


def repaint(mesh, idx, image, own, fit, size):
    """The corrections that change the picture. `dye`: a white body gets a colour, so it can be resprayed; with `from`, one colour becomes another, when lamps have the same hue. `glass`: windows painted grey or blue become near-black, which is
    what the game cuts open, and other near-black paint at that height is lifted just enough not to be. `wipe`: lettering and badges, boxes painted over in one colour."""
    tex = np.asarray(image); square = max(tex.shape[:2]); tex = np.asarray(Image.fromarray(tex).resize((square, square))).astype('f4').copy(); ink = lambda c: np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], 'f4')
    box = lambda q: (np.array(q['at']), np.array(q['size']) / 2); near = lambda c, h: lambda t, n: (np.abs(np.clip(c, t.min(1), t.max(1)) - c) <= h).all(1); inside = lambda c, h, p: (np.abs(p - c) <= h).all(-1)
    value = lambda t: t.max(-1); tint = lambda t: (t.max(-1) - t.min(-1)) / np.maximum(t.max(-1), 1); like = lambda t, q: (value(t) >= q['value'][0]) & (value(t) <= q['value'][1]) & (tint(t) >= q['tint'][0]) & (tint(t) <= q['tint'][1])
    if own.get('dye'):
        q = own['dye']; keep = np.zeros_like(tex)
        for k in q.get('keep', []): c, h = box(k); bm.paint(keep, mesh, idx, near(c, h), lambda p: (np.ones_like(p), inside(c, h, p)))
        on = like(tex, q) & (keep[..., 0] == 0); v, new = value(tex)[..., None], ink(q['color'])
        if q.get('from'):                                     # one hue to another; pale edges are pushed to one side or the other, or they stay behind as pale veins
            on &= (hue(tex) * hue(ink(q['from']))).sum(-1) > 0.85; to = recolour(tex, ink(q['from']), new)
        else: to = new * v / 255
        tex = np.where(on[..., None], to, tex).astype('f4'); fit['paint'] = q['color']
    for q in own.get('grey', []):                             # takes the colour out, so that what is not bodywork is not resprayed with it
        c, h = box(q); one = np.zeros_like(tex); bm.paint(one, mesh, idx, near(c, h), lambda p: (np.ones_like(p), inside(c, h, p))); tex = np.where(one > 0, tex.mean(-1, keepdims=True) * np.array([1.03, 1.0, 0.95]), tex).astype('f4')
    if own.get('glass'):
        low, high = fit['windows']; pane = np.zeros_like(tex)
        for q in own['glass']: c, h = box(q); one = np.zeros_like(tex); bm.paint(one, mesh, idx, near(c, h), lambda p: (np.ones_like(p), inside(c, h, p))); one[~like(tex, q)] = 0; pane = np.maximum(pane, one)
        pane = np.asarray(Image.fromarray((pane * 255).astype('u1')).filter(ImageFilter.MaxFilter(5))).astype('f4')     # over the seams
        band = np.zeros_like(tex); bm.paint(band, mesh, idx, lambda t, n: (t[:, :, 1].max(1) > low - 0.05) & (t[:, :, 1].min(1) < high + 0.05), lambda p: (np.ones_like(p), (p[..., 1] > low - 0.05) & (p[..., 1] < high + 0.05)))
        dark = (band[..., 0] > 0) & (pane[..., 0] == 0) & (value(tex) < 78); tex[dark] += (78 - value(tex)[dark])[:, None]; tex[pane[..., 0] > 0] = (8, 9, 10)
    for q in own.get('wipe', []): c, h = box(q); one = ink(q.get('color') or fit['paint']); bm.paint(tex, mesh, idx, near(c, h), lambda p: (np.broadcast_to(one, p.shape), inside(c, h, p)))
    image = Image.fromarray(tex.clip(0, 255).astype('u1'))
    if own.get('dye'):                                        # again at the size it ships in: shrinking blurs the seams, and they would show as veins after a respray
        image = image.resize((size, size), Image.LANCZOS); tex = np.asarray(image).astype('f4'); body = ink(own['dye']['color']); on = (hue(tex) * hue(body)).sum(-1) > 0.9; image = Image.fromarray(np.where(on[..., None], recolour(tex, body, body), tex).clip(0, 255).astype('u1'))
    return image


def cab(path, slot, own):
    o = {**CAB, **own}; mesh, idx, image, _ = load(path); a, b, sa, sb = AXES[o['front']]; P = mesh['POSITION']; k = o['length'] / np.ptp(P[:, b]); lo, hi = P.min(0), P.max(0); mid = (lo + hi) / 2
    game = lambda p: np.stack([sa * (p[:, a] - mid[a]), p[:, 1] - lo[1], sb * (p[:, b] - mid[b])], 1) * k; spin = lambda n: np.stack([sa * n[:, a], n[:, 1], sb * n[:, b]], 1)
    mesh['POSITION'], mesh['NORMAL'] = game(P), spin(mesh['NORMAL']); fit = measure(*sample(mesh, idx, image), o); fit.update({x: own[x] for x in own if (x in fit and x != 'wheels') or x in ('seat', 'seats', 'back', 'dash', 'room', 'lamps', 'piece')})
    if any(own.get(x) for x in ('wipe', 'glass', 'dye', 'grey')): image = repaint(mesh, idx, image, own, fit, o['texture'])
    for q in own.get('cut', []):                              # something of its own that is in the way, such as a roof sign under ours; `over`: only faces that large, in m2
        c, h = np.array(q['at']), np.array(q['size']) / 2; t = mesh['POSITION'][idx]; big = np.linalg.norm(np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]), axis=1) / 2 >= q.get('over', 0); idx = idx[~((np.abs(t - c) <= h).all((1, 2)) & big)]
    # Cut the wheels free, then thin out each part by its share.
    P = mesh['POSITION']; T = P[idx]; wide = np.abs(P[:, 0]).max(); left = np.ones(len(idx), bool); parts = []; inner = fit['wheels'].get('inner', wide * 0.52)
    # Mudguards reach into that circle. Whatever has the body's colour and is not a hub cap stays on the body, or it would go round with the wheel.
    guard = np.zeros(len(idx), bool)
    if fit['paint'] and not fit['wheels'].get('painted'):
        tex = np.asarray(image).astype('f4'); h, w_ = tex.shape[:2]; uv = mesh['TEXCOORD_0'][idx].mean(1); own_ink = tex[np.clip((uv[:, 1] * h).astype(int), 0, h - 1), np.clip((uv[:, 0] * w_).astype(int), 0, w_ - 1)]; body = np.array([int(fit['paint'][i:i + 2], 16) for i in (1, 3, 5)], 'f4')
        guard = ((hue(own_ink) * hue(body)).sum(-1) > 0.93) & (strength(own_ink) > 0.6 * strength(body)) & (own_ink.max(1) > 0.35 * body.max())      # tyres can have a tint too
    for z, r, end in zip(fit['wheels']['axle'], fit['wheels']['radius'], ('front', 'rear')):
        for side, name in ((1, 'left'), (-1, 'right')):
            on = left & (np.hypot(T[:, :, 1] - r, T[:, :, 2] - z).max(1) < r * 1.045) & ((T[:, :, 0] * side).min(1) > inner) & ~(guard & (np.hypot(T[:, :, 1] - r, T[:, :, 2] - z).max(1) > r * 0.6))
            if on.sum() < 20: raise Wrong(f'the {end} {name} wheel came out empty; set "wheels" in tools/models.json')
            x = np.abs(T[on][:, :, 0]); turned = idx[on]
            if own.get('half'):                               # what the arch hid was never modelled: the lower half, and the same again turned over
                low = turned[T[on][:, :, 1].mean(1) < r * 1.12]; used, again = np.unique(low, return_inverse=True); copy = {k: v[used].copy() for k, v in mesh.items()}; copy['POSITION'] = copy['POSITION'] * [1, -1, -1] + [0, 2 * r, 2 * z]; copy['NORMAL'] = copy['NORMAL'] * [1, -1, -1]
                turned = np.concatenate([low, again.reshape(-1, 3) + len(mesh['POSITION'])]); mesh = {k: np.concatenate([v, copy[k]]) for k, v in mesh.items()}
            parts.append((f'wheel-{end}-{name}', turned, (side * (x.min() + x.max()) / 2, r, z))); left &= ~on
    parts.append(('body', idx[left], (0, 0, 0))); total, mended = [0, 0], 0; w = bm.Writer(); shot = picture(w, image, o['texture'], o['quality'], 0)      # full colour detail: seams show when it is resprayed
    w.doc['materials'].append({'name': slot, 'doubleSided': True, 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': 0.45}})
    for name, faces, at in parts:
        share = min(o['wheel'], len(faces)) if name != 'body' else max(1000, o['triangles'] - 4 * o['wheel']); m, f = reduce(mesh, faces, share); m, f, n = mend(m, f, mesh, faces, image); mended += n; v, t = w.node(name, m, f, {'id': 0, 'uv': True}, np.array(at)); total[0] += v; total[1] += t
    row = {'length': o['length'], 'width': round(2 * wide, 2), 'height': round(P[:, 1].max(), 2), **{x: fit.get(x) for x in ('paint', 'windows', 'open', 'sign', 'door', 'deck', 'belt')}, **{x: fit[x] for x in ('seat', 'seats', 'back', 'dash', 'room', 'lamps', 'floor', 'piece') if x in fit}}
    notes = [f'wheels at {fit["wheels"]["axle"]}, radius {fit["wheels"]["radius"]}', f'body colour {fit["paint"]} on {fit.get("painted", 0):.0%} of it' if fit['paint'] else 'NO BODY COLOUR FOUND: it keeps its own paint', 'open top' if fit['open'] else f'windows {fit["windows"]}' if fit['windows'] else 'NO WINDOWS FOUND: people inside stay hidden', f'{mended:,} faces given their picture back']
    return w, row, total, shot, notes


# ---- people ----
# Names the game poses by, and what exporters call them: letters and digits only, without prefixes, left and right as l and r.
JOINTS = {'hips': r'hips?|pelvis', 'head': r'head', 'arm': r'(upper)?arm|uparm', 'fore': r'(fore|lower|low)arm|elbow', 'leg': r'(up|upper)leg|thigh', 'shin': r'(lower|low)?leg|calf|shin|knee'}


def bones_of(names, parent, own):
    """{ our name: joint number }. Rows in tools/models.json win: "bones": { "armL": "Bip_L_UpperArm" }."""
    got = {k: names.index(v) for k, v in own.items()}
    for i, raw in enumerate(names):
        s = re.sub(r'^(mixamorig\d*[^a-z0-9]*|(bip\d*|armature|rig|def|character\d*)[^a-z0-9]+)', '', raw.split('|')[-1].lower()); side = ''
        for word, x in (('left', 'L'), ('right', 'R')):
            if word in s: side = x; s = s.replace(word, '')
        if not side:
            m = re.search(r'(^|[^a-z0-9])([lr])($|[^a-z0-9])', s)
            if m: side = m[2].upper(); s = s[:m.start()] + '_' + s[m.end():]
        s = re.sub(r'[^a-z]', '', s)
        for ours, like in JOINTS.items():
            if re.fullmatch(like, s) and (ours in ('hips', 'head')) == (not side): got.setdefault(ours + side, i)
    need = ['hips', 'head', *(p + s for p in ('arm', 'fore', 'leg', 'shin') for s in 'LR')]; lost = [k for k in need if k not in got]
    if lost: raise Wrong(f'no joint found for {", ".join(lost)}; name them under "bones" in tools/models.json. It has: {", ".join(names)}')
    i = got['head']                                           # chest: the first joint above the hips on the way to the head
    while parent[i] not in (got['hips'], -1): i = parent[i]
    if parent[i] != got['hips']: raise Wrong('the head does not hang from the hips')
    got.setdefault('chest', i); return got


def whiten(mesh, idx, image, boxes):
    """Dingy teeth: in each box, paint of that brightness (0-255) and little colour (0-1) goes most of the way to `color`, and keeps some of its shading. `smile` bends the box up towards the corners of the mouth (metres per metre squared). Lips, gums and the dark of the mouth have more colour or less light, so they stay."""
    tex = np.asarray(image).astype('f4').copy()
    for q in boxes:
        c, h = np.array(q['at']), np.array(q['size']) / 2; area = np.zeros_like(tex); bm.paint(area, mesh, idx, lambda t, n: (np.abs(np.clip(c, t.min(1), t.max(1)) - c) <= h + [0, abs(q.get('smile', 0)) * h[0] ** 2, 0]).all(1), lambda p: (np.ones_like(p), (np.abs(p - c - np.stack([0 * p[..., 0], q.get('smile', 0) * (p[..., 0] - c[0]) ** 2, 0 * p[..., 0]], -1)) <= h).all(-1)))
        v = tex.max(-1); tint = (v - tex.min(-1)) / np.maximum(v, 1); step = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1)
        k = area[..., 0] * step(v, q['value'][0], q['value'][1]) * (1 - step(tint, q['tint'][0], q['tint'][1])); goal = np.array([int(q['color'][i:i + 2], 16) for i in (1, 3, 5)], 'f4') * (0.88 + 0.12 * np.clip(v / 200, 0, 1))[..., None]
        tex += (goal - tex) * k[..., None]
    return Image.fromarray(np.clip(np.round(tex), 0, 255).astype('u1'))


def person(path, slot, own):
    o = {**PAX, **own}; mesh, idx, image, sk = load(path)
    if not sk: raise Wrong('no skeleton in it; the SK_ export is needed, not a static one')
    names, parent, at = sk['names'], sk['parent'], sk['at']; got = bones_of(names, parent, own.get('bones', {})); unit = lambda v: v / np.linalg.norm(v)
    # Stand it up by its own skeleton, so it does not matter which way the exporter had it.
    up = unit(at[got['head']] - at[got['hips']]); axis = np.eye(3)[np.abs(up).argmax()] * np.sign(up[np.abs(up).argmax()]); up = axis if up @ axis > 0.95 else up
    left = at[got['legL']] - at[got['legR']]; left = unit(left - (left @ up) * up); snap = np.eye(3)[np.abs(left).argmax()] * np.sign(left[np.abs(left).argmax()]); left = snap if left @ snap > 0.95 and abs(snap @ up) < 0.01 else left; R = np.stack([left, up, np.cross(left, up)])
    P, at = mesh['POSITION'] @ R.T, at @ R.T; mesh['NORMAL'] = mesh['NORMAL'] @ R.T; low = P[:, 1].min(); tall = P[:, 1].max() - low
    # By height, unless a tall hat or feathers would shrink the person under it: then by where the head turns.
    k = max(o['height'] / tall, min(1.5 / (at[got['head']][1] - low), 1.17 * o['height'] / tall)); base = np.array([at[got['hips']][0], low, at[got['hips']][2]]); mesh['POSITION'], at = (P - base) * k, (at - base) * k
    J, W = mesh['JOINTS_0'].astype(int), mesh['WEIGHTS_0']; W = W / np.maximum(W.sum(1, keepdims=True), 1e-9)
    depth = lambda i: 0 if parent[i] < 0 else 1 + depth(parent[i])
    # Fingers, toes and twist joints never move here: their skin goes to the nearest joint that does.
    keep = {v: k_ for k_, v in got.items()}; order = [i for i in range(len(names)) if i in keep]; order.sort(key=depth)
    def home(i):
        while i >= 0 and i not in keep: i = parent[i]
        return order.index(i if i >= 0 else got['hips'])
    to = np.array([home(i) for i in range(len(names))]); full = np.zeros((len(W), len(order)))
    for c in range(W.shape[1]): np.add.at(full, (np.arange(len(W)), to[J[:, c]]), W[:, c])
    if own.get('firm'):                                       # skin shared evenly by chest and arm folds to a point when the arm goes up: each corner leans to the one that has more of it
        c = order.index(got['chest'])
        for i in (order.index(got['armL']), order.index(got['armR'])):
            both = full[:, c] + full[:, i]; share = full[:, i] / np.maximum(both, 1e-9); up = share ** own['firm']; share = up / np.maximum(up + (1 - share) ** own['firm'], 1e-9); on = (full[:, i] > 0) & (full[:, c] > 0); full[on, i], full[on, c] = (both * share)[on], (both * (1 - share))[on]
    top = np.argsort(-full, 1)[:, :4]; w4 = np.take_along_axis(full, top, 1); q = np.floor(w4 / w4.sum(1, keepdims=True) * 255); q[:, 0] += 255 - q.sum(1); top[q == 0] = 0; mesh['JOINTS_0'], mesh['WEIGHTS_0'] = top.astype('f8'), q
    if own.get('whiten'): image = whiten(mesh, idx, image, own['whiten'])
    was, faces = mesh, idx; mesh, idx = reduce(mesh, idx, o['triangles'], own.get('keep', ())); mesh, idx, mended = mend(mesh, idx, was, faces, image)
    used, idx = np.unique(idx, return_inverse=True); idx = idx.reshape(-1, 3); mesh = {n: v[used] for n, v in mesh.items()}; P = mesh['POSITION']; scale = np.abs(P).max(); nrm = mesh['NORMAL'] / np.maximum(np.linalg.norm(mesh['NORMAL'], axis=1, keepdims=True), 1e-9)
    w = bm.Writer(); shot = picture(w, image, o['texture'], o['quality']); w.doc['materials'].append({'name': slot, 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': 0.8}}); attrs = {}
    for key, data, t, stride in (('POSITION', np.round(P / scale * 32767), 'i2', 8), ('NORMAL', np.round(nrm * 127), 'i1', 4), ('TEXCOORD_0', np.round(np.clip(mesh['TEXCOORD_0'], 0, 1) * 65535), 'u2', 4), ('JOINTS_0', mesh['JOINTS_0'], 'u1', 4), ('WEIGHTS_0', mesh['WEIGHTS_0'], 'u1', 4)):
        a, attrs[key] = w.attribute(data, t, stride)
        if key == 'POSITION': a['min'], a['max'] = data.min(0).astype(int).tolist(), data.max(0).astype(int).tolist()
        if key == 'JOINTS_0': a['normalized'] = False
    small = len(P) < 65536; w.doc['accessors'].append({'bufferView': w.view(idx.astype('<u2' if small else '<u4').tobytes(), target=34963), 'componentType': 5123 if small else 5125, 'count': idx.size, 'type': 'SCALAR'}); faces = len(w.doc['accessors']) - 1
    # Bones stand upright, unturned. The packed positions are blown back up by the bind matrices, since a skinned mesh ignores its node.
    binds = []
    for i in order: m = np.diag([scale, scale, scale, 1.0]); m[:3, 3] = -at[i]; binds.append(m.T)
    w.doc['accessors'].append({'bufferView': w.view(np.array(binds).astype('<f4').tobytes()), 'componentType': 5126, 'count': len(order), 'type': 'MAT4'}); D = w.doc
    for i in order:
        j = parent[i]
        while j >= 0 and j not in keep: j = parent[j]
        D['nodes'].append({'name': keep[i], 'translation': [round(float(v), 5) for v in at[i] - (at[j] if j >= 0 else 0)]}); me = len(D['nodes']) - 1
        if j >= 0: D['nodes'][order.index(j)].setdefault('children', []).append(me)
        else: D['scenes'][0]['nodes'].append(me)
    D['skins'] = [{'joints': list(range(len(order))), 'inverseBindMatrices': len(D['accessors']) - 1}]; D['meshes'].append({'name': slot, 'primitives': [{'attributes': attrs, 'indices': faces, 'material': 0}]}); D['nodes'].append({'name': slot, 'mesh': 0, 'skin': 0}); D['scenes'][0]['nodes'].append(len(D['nodes']) - 1)
    tip = lambda n: [float(v) for v in at[got[n]]]; hand = {}
    for s in 'LR':                                            # where forearm and shin end, to know which way they point
        for ours, name in ((f'fore{s}', 'hand'), (f'shin{s}', 'foot')):
            kids = [i for i in range(len(names)) if parent[i] == got[ours]]; hand[f'{name}{s}'] = [round(float(v), 3) for v in (at[kids[0]] if kids else at[got[ours]] * 2 - at[got[('arm' if name == 'hand' else 'leg') + s]])]
    row = {'height': round(float(P[:, 1].max()), 2), 'hip': own.get('hip', round(tip('hips')[1], 3)), 'ends': hand}
    reach = np.array(tip('foreL')) - np.array(tip('armL')); return w, row, [len(P), len(idx)], shot, [f'{len(names)} joints, {len(order)} kept', f'arms rest {np.degrees(np.arccos(-reach[1] / np.linalg.norm(reach))):.0f} degrees from hanging', f'{row["height"]} m tall, hips at {row["hip"]}', f'{mended:,} faces given their picture back']


# ---- all together ----
def slot_of(name):
    m = re.fullmatch(r'(?:SM_)?(Cab)_([A-Za-z0-9]+)|(?:SK_)?(Pax|Driver)_([A-Za-z0-9]+)', name); return m and f'{(m[1] or m[3]).lower()}-{(m[2] or m[4]).lower()}'


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); ap.add_argument('folder', nargs='?'); ap.add_argument('--out', default='assets/models'); ap.add_argument('--only'); ap.add_argument('--config', default=str(HERE / 'models.json')); ap.add_argument('--remove'); ap.add_argument('--dry', action='store_true'); ap.add_argument('--trace', action='store_true', help='stop at the first failure and show where'); a = ap.parse_args()
    out = Path(a.out); listing = out / 'index.json'; index = json.loads(listing.read_text()) if listing.exists() else {'models': {}}; rows = index['models']
    save = lambda: listing.write_text(json.dumps({'models': dict(sorted(rows.items()))}, indent=1) + '\n')
    if a.remove:
        if a.remove not in rows: sys.exit(f'{a.remove} is not in {listing}')
        (out / rows.pop(a.remove)['file']).unlink(missing_ok=True); save(); print(f'removed {a.remove}'); return
    if not a.folder or not Path(a.folder).is_dir(): sys.exit('usage: python3 -I tools/import-models.py <folder with .glb files>')
    config = json.loads(Path(a.config).read_text()) if Path(a.config).exists() else {}; bad = done = size = 0; out.mkdir(parents=True, exist_ok=True)
    for path in sorted(Path(a.folder).rglob('*.glb')):
        slot = slot_of(path.stem)
        if not slot: print(f'{path.name}: skipped, not an SM_Cab_, SK_Pax_ or SK_Driver_ name'); continue
        if a.only and slot != a.only: continue
        if config.get(slot, {}).get('by'): print(f'{path.name}: skipped, {config[slot]["by"]}'); continue
        try: w, row, (v, t), shot, notes = (cab if slot.startswith('cab') else person)(path, slot, config.get(slot, {}))
        except (Wrong, KeyError, ValueError, IndexError, struct.error, OSError, TypeError) as e:
            if a.trace: raise
            bad += 1; print(f'{path.name}: FAILED, the game keeps its own version. {type(e).__name__}: {e}'); continue
        w.bin += b'\0' * (-len(w.bin) % 4); w.doc['buffers'] = [{'byteLength': len(w.bin)}]; head = json.dumps(w.doc, separators=(',', ':')).encode(); head += b' ' * (-len(head) % 4)
        text = base64.b64encode(struct.pack('<4sII', b'glTF', 2, 28 + len(head) + len(w.bin)) + struct.pack('<I4s', len(head), b'JSON') + head + struct.pack('<I4s', len(w.bin), b'BIN\0') + w.bin).decode(); most = LIMIT[slot.split('-')[0]]
        print(f'{path.name}: {path.stat().st_size:,} B -> {slot}, {len(text):,} B of text ({shot:,} B picture), {v:,} corners, {t:,} triangles\n   ' + '\n   '.join(notes))
        if len(text) > most: bad += 1; print(f'   TOO LARGE: over {most:,}. Lower "triangles" or "texture" for {slot} in tools/models.json.'); continue
        done += 1; size += len(text)
        if not a.dry: file = f'{slot}.glb.b64.txt'; (out / file).write_text(text); rows[slot] = {'file': file, **row}
    if not a.dry and done: save()
    print(f'{done} models, {size / 1e6:.1f} MB of text{", nothing written" if a.dry else ""}{f", {bad} FAILED" if bad else ""}'); sys.exit(1 if bad else 0)


if __name__ == '__main__': main()
