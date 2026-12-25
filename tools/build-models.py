#!/usr/bin/env python3
"""Turns the PC models in assets/pc-import/ into the small text files the game loads from assets/models/.

    python3 tools/build-models.py        # needs numpy and Pillow; run from the repo root

Why text: repo snapshots are pushed as text only, so a .glb never reaches the public site. Each output is a GLB in base64.
Meshes: unused UVs dropped, equal corners shared, attributes stored in 8 or 16 bits (KHR_mesh_quantization).
Cab: the four wheels become their own nodes so they can spin, the texture shrinks, and the door badge (it looked like a real
taxi authority's mark) and the garbled roof lettering are painted over with our own.
"""
import base64, io, json, struct, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont

SRC, OUT = Path('assets/pc-import'), Path('assets/models')
KIND = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
TYPE = {5120: 'i1', 5121: 'u1', 5122: 'i2', 5123: 'u2', 5125: 'u4', 5126: 'f4'}


def read(path):
    raw = path.read_bytes(); n = struct.unpack('<I', raw[12:16])[0]; doc = json.loads(raw[20:20 + n]); data = raw[28 + n:]
    def acc(i):
        a = doc['accessors'][i]; v = doc['bufferViews'][a['bufferView']]; k = KIND[a['type']]
        assert 'byteStride' not in v or v['byteStride'] == np.dtype(TYPE[a['componentType']]).itemsize * k
        out = np.frombuffer(data, '<' + TYPE[a['componentType']], a['count'] * k, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, k)
        return out / np.iinfo(out.dtype).max if a.get('normalized') else out
    p = doc['meshes'][0]['primitives'][0]
    mesh = {k: acc(v).astype('f8') for k, v in p['attributes'].items()}
    idx = acc(p['indices']).reshape(-1, 3).astype(int) if 'indices' in p else np.arange(len(mesh['POSITION'])).reshape(-1, 3)
    images = [data[doc['bufferViews'][i['bufferView']].get('byteOffset', 0):][:doc['bufferViews'][i['bufferView']]['byteLength']] for i in doc.get('images', [])]
    return mesh, idx, images


class Writer:
    def __init__(self): self.bin = b''; self.doc = {'asset': {'version': '2.0', 'generator': 'fare-frenzy build-models'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'], 'scene': 0, 'scenes': [{'nodes': []}], 'nodes': [], 'meshes': [], 'accessors': [], 'bufferViews': [], 'materials': []}

    def view(self, data, stride=None, target=None):
        self.bin += b'\0' * (-len(self.bin) % 4); v = {'buffer': 0, 'byteOffset': len(self.bin), 'byteLength': len(data)}
        if stride: v['byteStride'] = stride
        if target: v['target'] = target
        self.bin += data; self.doc['bufferViews'].append(v); return len(self.doc['bufferViews']) - 1

    def attribute(self, a, dtype, stride):
        flat = np.zeros((len(a), stride // np.dtype(dtype).itemsize), dtype); flat[:, :a.shape[1]] = a
        code = {'i1': 5120, 'u1': 5121, 'i2': 5122, 'u2': 5123}[dtype]
        acc = {'bufferView': self.view(flat.tobytes(), stride, 34962), 'componentType': code, 'normalized': True, 'count': len(a), 'type': f'VEC{a.shape[1]}'}
        self.doc['accessors'].append(acc); return acc, len(self.doc['accessors']) - 1

    def node(self, name, mesh, idx, material, origin=(0, 0, 0)):
        """Adds one mesh. `origin` becomes the node's position, so a wheel turns about its own middle."""
        used, idx = np.unique(idx, return_inverse=True); idx = idx.reshape(-1, 3); pos = mesh['POSITION'][used] - origin
        scale = np.abs(pos).max(); cols = [np.round(pos / scale * 32767)]
        nrm = mesh['NORMAL'][used]; nrm = nrm / np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-9); cols.append(np.round(nrm * 127))
        keys = ['POSITION', 'NORMAL']
        if material.get('uv'): cols.append(np.round(np.clip(mesh['TEXCOORD_0'][used], 0, 1) * 65535)); keys.append('TEXCOORD_0')
        if 'COLOR_0' in mesh: cols.append(np.round(np.clip(mesh['COLOR_0'][used][:, :3], 0, 1) * 255)); keys.append('COLOR_0')
        table, back = np.unique(np.concatenate(cols, 1).astype('i4'), axis=0, return_inverse=True); idx = back.ravel()[idx]
        idx = idx[(idx[:, 0] != idx[:, 1]) & (idx[:, 1] != idx[:, 2]) & (idx[:, 0] != idx[:, 2])]
        attrs, at = {}, 0
        for k, c in zip(keys, cols):
            part = table[:, at:at + c.shape[1]]; at += c.shape[1]
            acc, i = self.attribute(part, {'POSITION': 'i2', 'NORMAL': 'i1', 'TEXCOORD_0': 'u2', 'COLOR_0': 'u1'}[k], 8 if k == 'POSITION' else 4); attrs[k] = i
            if k == 'POSITION': acc['min'], acc['max'] = part.min(0).tolist(), part.max(0).tolist()      # stored integers, as the spec asks
        small = len(table) < 65536; self.doc['accessors'].append({'bufferView': self.view(idx.astype('<u2' if small else '<u4').tobytes(), target=34963), 'componentType': 5123 if small else 5125, 'count': idx.size, 'type': 'SCALAR'})
        self.doc['meshes'].append({'name': name, 'primitives': [{'attributes': attrs, 'indices': len(self.doc['accessors']) - 1, 'material': material['id']}]})
        self.doc['nodes'].append({'name': name, 'mesh': len(self.doc['meshes']) - 1, 'translation': list(map(float, origin)), 'scale': [float(scale)] * 3}); self.doc['scenes'][0]['nodes'].append(len(self.doc['nodes']) - 1)
        return len(table), len(idx)

    def save(self, name):
        self.bin += b'\0' * (-len(self.bin) % 4); self.doc['buffers'] = [{'byteLength': len(self.bin)}]
        head = json.dumps(self.doc, separators=(',', ':')).encode(); head += b' ' * (-len(head) % 4)
        glb = struct.pack('<4sII', b'glTF', 2, 28 + len(head) + len(self.bin)) + struct.pack('<I4s', len(head), b'JSON') + head + struct.pack('<I4s', len(self.bin), b'BIN\0') + self.bin
        OUT.mkdir(parents=True, exist_ok=True); path = OUT / f'{name}.glb.b64.txt'; path.write_text(base64.b64encode(glb).decode()); return len(glb), path


def plain(src, name):
    mesh, idx, _ = read(SRC / 'arrows' / src); w = Writer(); w.doc['materials'].append({'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': 0.5}})
    v, t = w.node(name, mesh, idx, {'id': 0}); size, path = w.save(name)
    print(f'{src}: {(SRC / "arrows" / src).stat().st_size:,} B, {len(mesh["POSITION"]):,} vertices -> {path} {path.stat().st_size:,} B ({size:,} as GLB), {v:,} vertices, {t:,} triangles')


# ---- the cab ----
WHEELS = {'wheel-front-left': (-0.5945, 1), 'wheel-front-right': (-0.5945, -1), 'wheel-rear-left': (0.499, 1), 'wheel-rear-right': (0.499, -1)}   # model faces -x, so its left is +z
WHEEL_Y, WHEEL_R, WHEEL_IN = -0.2065, 0.149, 0.205


def font(size):
    for f in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 'DejaVuSans-Bold.ttf'):
        try: return ImageFont.truetype(f, size)
        except OSError: pass
    return ImageFont.load_default(size)


def art(text, n=512, ink=(20, 20, 24), paint=(255, 176, 0)):
    """Our own badge: letters in a checkered frame, on cab yellow."""
    im = Image.new('RGB', (n, n), paint); d = ImageDraw.Draw(im); c = n // 16
    for ring in (0, 1):
        for k in range(16):
            if (k + ring) % 2: continue
            for x, y in ((k, ring), (k, 15 - ring), (ring, k), (15 - ring, k)): d.rectangle([x * c, y * c, x * c + c - 1, y * c + c - 1], fill=ink)
    f = font(int(n * (0.46 if len(text) < 3 else 0.27))); d.text((n / 2, n / 2), text, fill=ink, font=f, anchor='mm'); return np.asarray(im).astype('f4')


def paint(tex, mesh, idx, pick, place):
    """Repaints the texels under some faces. pick(centre, normal) chooses faces; place(positions) gives colours and a mask."""
    P, UV, h = mesh['POSITION'], mesh['TEXCOORD_0'], len(tex); tri = P[idx]; n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    for f in np.where(pick(tri, n))[0]:
        got = texels(UV[idx[f]], h)
        if not got: continue
        gx, gy, s, t, inside = got
        pos = P[idx[f, 0]] + s[..., None] * (P[idx[f, 1]] - P[idx[f, 0]]) + t[..., None] * (P[idx[f, 2]] - P[idx[f, 0]])
        col, mask = place(pos); m = inside & mask; tex[gy[m], gx[m]] = col[m]


def texels(uv, h, grow=1.5):
    """Texels under one face, a little past its edges."""
    uv = uv * h - 0.5; lo = np.maximum(np.floor(uv.min(0)).astype(int) - 2, 0); hi = np.minimum(np.ceil(uv.max(0)).astype(int) + 3, h)
    gx, gy = np.meshgrid(np.arange(lo[0], hi[0]), np.arange(lo[1], hi[1])); a, b, c = uv; det = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
    if abs(det) < 1e-9 or not gx.size: return None
    s = ((gx - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (gy - a[1])) / det; t = ((b[0] - a[0]) * (gy - a[1]) - (gx - a[0]) * (b[1] - a[1])) / det
    pad = grow / max(1.0, np.sqrt(abs(det))); return gx, gy, s, t, (s >= -pad) & (t >= -pad) & (s + t <= 1 + pad)


def clean(tex, mesh, idx):
    """Wipes the hairline seams off windows and panels: a face takes the colour round it when that is all one colour."""
    P, UV, h, out = mesh['POSITION'][idx], mesh['TEXCOORD_0'][idx], len(tex), tex.copy(); under = [texels(u, h) for u in UV]
    n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); area = np.linalg.norm(n, axis=1); n /= np.maximum(area[:, None], 1e-12); mid = P.mean(1)
    col = np.array([np.median(tex[u[1][u[4]], u[0][u[4]]], 0) if u and u[4].any() else [0, 0, 0] for u in under])
    for f, u in enumerate(under):
        if not u or not u[4].any(): continue
        near = np.where((np.abs(mid - mid[f]).max(1) < 0.06) & (n @ n[f] > 0.8))[0]; big = near[area[near] > area[near].max() * 0.15]
        around = col[big[np.argmax(area[big])]]; w = area[near]; same = (np.abs(col[near] - around).max(1) < 40)
        px = tex[u[1][u[4]], u[0][u[4]]]; calm = (np.abs(px - around).max(1) < 42).mean()
        thin = area[f] < area[near].max() * 0.2
        if (thin and w[same].sum() > 0.9 * w.sum()) or calm > 0.93: out[u[1][u[4]], u[0][u[4]]] = around
    return out


def decal(image, u, v):
    """Looks up a square image at u, v in 0..1; outside is not painted."""
    n = len(image); on = (u >= 0) & (u < 1) & (v >= 0) & (v < 1); return image[np.clip((v * n).astype(int), 0, n - 1), np.clip((u * n).astype(int), 0, n - 1)], on


def cab(size=1536, quality=84):
    src = SRC / 'cabs' / 'SM_Cab_Yellow.glb'; mesh, idx, images = read(src); P = mesh['POSITION']; tex = np.asarray(Image.open(io.BytesIO(images[0])).convert('RGB')).astype('f4').copy()
    tex = clean(tex, mesh, idx); badge, roof = art('FF'), art('TAXI')
    for side in (1, -1):                                   # doors: the text reads left to right from outside
        x0, y0, s = DOOR
        paint(tex, mesh, idx, lambda t, n: (t[:, :, 2].mean(1) * side > 0.25) & (abs(n[:, 2]) > 0.4) & (t[:, :, 0].max(1) > x0 - s) & (t[:, :, 0].min(1) < x0 + s),
              lambda p: decal(badge, 0.5 + side * (p[..., 0] - x0) / s, 0.5 - (p[..., 1] - y0) / s))
    x0, z0, s = ROOF                                       # roof: reads from behind the cab, where the camera is
    paint(tex, mesh, idx, lambda t, n: (t[:, :, 1].mean(1) > 0.15) & (abs(n[:, 1]) > 0.7), lambda p: decal(roof, 0.5 - (p[..., 2] - z0) / s, 0.5 + (p[..., 0] - x0) / s))
    im = Image.fromarray(tex.clip(0, 255).astype('u1')).resize((size, size), Image.LANCZOS); jpg = io.BytesIO(); im.save(jpg, 'JPEG', quality=quality, optimize=True, progressive=True)

    w = Writer(); w.doc['images'] = [{'mimeType': 'image/jpeg', 'bufferView': w.view(jpg.getvalue())}]; w.doc['samplers'] = [{'magFilter': 9729, 'minFilter': 9987}]; w.doc['textures'] = [{'source': 0, 'sampler': 0}]
    w.doc['materials'].append({'name': 'cab', 'doubleSided': True, 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': 0.45}})
    left = np.ones(len(idx), bool); total = [0, 0]; T = P[idx]
    def add(name, faces, origin=(0, 0, 0)): v, t = w.node(name, mesh, faces, {'id': 0, 'uv': True}, np.array(origin)); total[0] += v; total[1] += t
    for name, (x, side) in WHEELS.items():
        near = (np.hypot(T[:, :, 0] - x, T[:, :, 1] - WHEEL_Y).max(1) < WHEEL_R) & ((T[:, :, 2] * side).min(1) > WHEEL_IN) | ((T[:, :, 1].max(1) < -0.24) & (abs(T[:, :, 0] - x).max(1) < 0.17) & ((T[:, :, 2] * side).min(1) > 0.05)); left &= ~near
        z = np.abs(T[near][:, :, 2]); add(name, idx[near], (x, WHEEL_Y, side * (z.min() + z.max()) / 2))
    add('body', idx[left]); n, path = w.save('cab-yellow')
    print(f'{src.name}: {src.stat().st_size:,} B, {len(P):,} vertices -> {path} {path.stat().st_size:,} B ({n:,} as GLB, {len(jpg.getvalue()):,} of it texture), {total[0]:,} vertices, {total[1]:,} triangles')


DOOR, ROOF = (-0.095, -0.065, 0.135), (0.195, 0.0, 0.36)
if __name__ == '__main__':
    cab()
    for a, b in (('SM_RRR_Arrow_Wood.glb', 'arrow-wood'), ('SM_RRR_Arrow_Neon.glb', 'arrow-neon'), ('SM_RRR_Arrow_Tokyo.glb', 'arrow-tokyo'), ('SM_RRR_FareMarker.glb', 'fare-marker')): plain(a, b)
