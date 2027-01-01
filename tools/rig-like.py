#!/usr/bin/env python3
"""Gives an unrigged person the skeleton of one that is rigged well. For cabbies: they share one build and one A-pose, so what fits one fits all.

    python3 -I tools/rig-like.py <rigged donor.glb> <unrigged.glb> <out.glb> [--front x] [--hair '#ff55aa'] [--head x0,x1,y0,y1,z0,z1]

Needs numpy, scipy and Pillow. The body is stood on y = 0 at the donor's height, facing +z. `--front` is the way the file faces now (Tripo: x).
Joints are the donor's, scaled by arm span and moved to the middle of the new limbs. Each corner takes the weights of the donor's nearest skin that faces the same way.
Two things do not carry over from a donor. Long hair (found by `--hair`, its colour) hangs from the head at the top and lies on the chest further down, never on an arm.
And a beard belongs to the head: `--head` is a box, in metres, in which everything does.
"""
import sys; sys.dont_write_bytecode = True
import argparse, importlib.util, json, struct
from pathlib import Path
import numpy as np
from scipy.sparse import coo_matrix
from scipy.spatial import cKDTree

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('import_models', HERE / 'import-models.py'); im = importlib.util.module_from_spec(spec); spec.loader.exec_module(im)
soft = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def stand(P, N, front, tall):
    turn = {'z': np.eye(3), 'x': np.array([[0, 0, -1], [0, 1, 0], [1, 0, 0]]), '-x': np.array([[0, 0, 1], [0, 1, 0], [-1, 0, 0]]), '-z': np.diag([-1, 1, -1])}[front]
    P, N = P @ turn.T, N @ turn.T; k = tall / np.ptp(P[:, 1]); P = P * k; return P - [(P[:, 0].max() + P[:, 0].min()) / 2, P[:, 1].min(), 0], N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)


def middle(P, axis, at, side, other):
    """Middle of a limb where it crosses `at` on an axis: halfway between its outermost skin."""
    q = P[(np.abs(P[:, axis] - at) < 0.03) & (P[:, 0] * side > 0) & other(P)]
    return (q.max(0) + q.min(0)) / 2 if len(q) > 3 else None


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); ap.add_argument('donor'); ap.add_argument('file'); ap.add_argument('out'); ap.add_argument('--front', default='x'); ap.add_argument('--hair'); ap.add_argument('--head'); a = ap.parse_args()
    d, _, _, sk = im.load(Path(a.donor)); m, idx, image, _ = im.load(Path(a.file)); names, parent, at = sk['names'], sk['parent'], sk['at'].copy(); D, DN = d['POSITION'], d['NORMAL']; low = D[:, 1].min(); D = D - [0, low, 0]; at = at - [0, low, 0]
    P, N = stand(m['POSITION'], m['NORMAL'], a.front, np.ptp(D[:, 1])); k = P[:, 0].max() / D[:, 0].max()
    bone = {n: i for i, n in enumerate(names)}; J = at * k
    # Limbs: the donor's offset from the middle of its own limb, put on the middle of this one. Arms are cut across x, legs across y.
    for side, s in (('Left', 1), ('Right', -1)):
        shift = {}
        for n in ('ForeArm', 'Hand'):
            i = bone[side + n]; one = middle(D, 0, at[i][0], s, lambda q: q[:, 1] > 0.55 * k); two = middle(P, 0, J[i][0], s, lambda q: q[:, 1] > 0.55 * k); shift[n] = (two - one * k) * [0, 1, 1] if one is not None and two is not None else np.zeros(3); J[i] += shift[n]
        for n in ('Shoulder', 'Arm'): J[bone[side + n]] += shift['ForeArm'] * 0.5
        J[bone[side + 'Hand_End']] += shift['Hand']
        for n, y in (('UpLeg', 0.55), ('Leg', None), ('Foot', None)):
            i = bone[side + n]; y = at[i][1] if y is None else y; one, two = middle(D, 1, y, s, lambda q: np.abs(q[:, 0]) < 0.4), middle(P, 1, y * k, s, lambda q: np.abs(q[:, 0]) < 0.4); shift[n] = (two - one * k) * [1, 0, 1]; J[i] += shift[n]
        for n in ('ToeBase', 'Toe_end'): J[bone[side + n]] += shift['Foot']
    # Weights. Facing counts, or the inside of a sleeve would take the side of the chest for its own.
    full = np.zeros((len(D), len(names))); w, j = d['WEIGHTS_0'], d['JOINTS_0'].astype(int); w = w / np.maximum(w.sum(1, keepdims=True), 1e-9)
    for c in range(4): np.add.at(full, (np.arange(len(D)), j[:, c]), w[:, c])
    DN = DN / np.maximum(np.linalg.norm(DN, axis=1, keepdims=True), 1e-9); far, near = cKDTree(np.hstack([D, DN * 0.07])).query(np.hstack([P / k, N * 0.07]), k=6); pull = 1 / (far + 0.004) ** 2; W = (full[near] * pull[..., None]).sum(1) / pull.sum(1)[:, None]
    head, chest = bone['Head'], bone['Spine']; heads = [i for n, i in bone.items() if n in ('Head', 'head_end', 'headfront')]; arms = [i for n, i in bone.items() if re_arm(n)]; W[:, head] = W[:, heads].sum(1); W[:, [i for i in heads if i != head]] = 0; y = P[:, 1]; hy = J[head][1]
    def give(on, share):                                      # `share` of these corners to the head, and the rest of the head's to the chest
        lost = np.where(on, W[:, head] - share, 0); W[:, chest] += np.maximum(lost, 0); W[:, head] -= np.maximum(lost, 0)
    give(y < hy, soft(y, hy - 0.09, hy - 0.02)); up = y > hy + 0.02; W[up] = 0; W[up, head] = 1       # hats, buns, headsets and all
    box = np.zeros(len(P), bool); hair = box.copy()
    if a.head: b = [float(v) for v in a.head.split(',')]; box = np.all([(P[:, i] > b[2 * i]) & (P[:, i] < b[2 * i + 1]) for i in range(3)], 0); W[box] = 0; W[box, head] = 1
    if a.hair:
        tex = np.asarray(image).astype('f8'); uv = m['TEXCOORD_0']; h, wide = tex.shape[:2]; seen = tex[(uv[:, 1] * h).astype(int).clip(0, h - 1), (uv[:, 0] * wide).astype(int).clip(0, wide - 1)]; want = np.array([int(a.hair[i:i + 2], 16) for i in (1, 3, 5)], 'f8')
        unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9); hair = (unit(seen) @ unit(want) > 0.965) & (y < hy + 0.02) & (y > 0.75 * k) & (np.abs(P[:, 0]) < J[bone['LeftForeArm']][0]) & (P[:, 2] < J[chest][2] + 0.1); part = soft(y, hy - 0.32, hy); W[hair] = 0; W[hair, head] = part[hair]; W[hair, chest] = 1 - part[hair]
    # Even it out along the skin. Corners that share a place share their weights, so no seam can open.
    _, one = np.unique(np.round(P, 5), axis=0, return_inverse=True); one = one.ravel(); n = one.max() + 1; f = one[idx]; e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]]); A = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)).tocsr(); A.data[:] = 1; deg = np.maximum(np.asarray(A.sum(1)).ravel(), 1)
    V = np.zeros((n, W.shape[1])); np.add.at(V, one, W); V /= np.bincount(one, minlength=n)[:, None]
    for _ in range(4): V = 0.5 * V + 0.5 * (A @ V) / deg[:, None]
    W = V[one]; W[np.ix_(hair, arms)] = 0; top = np.argsort(-W, 1)[:, :4]; w4 = np.take_along_axis(W, top, 1); w4 /= w4.sum(1, keepdims=True); top[w4 == 0] = 0
    write(a, P, N, m['TEXCOORD_0'], idx, top, w4, names, parent, J); print(f'{Path(a.out).name}: {len(idx):,} triangles, scale {k:.3f}, head joint at {hy:.2f}, {hair.sum()} corners of hair, {box.sum()} of beard; arms at {np.degrees(np.arctan2(abs(J[bone["LeftForeArm"]] - J[bone["LeftArm"]])[0], abs(J[bone["LeftForeArm"]] - J[bone["LeftArm"]])[1])):.0f} degrees')


re_arm = lambda n: any(k in n for k in ('Arm', 'Hand', 'Shoulder'))


def write(a, P, N, uv, idx, joints, weights, names, parent, J):
    """One mesh, upright bones, and the file's own picture untouched."""
    raw = Path(a.file).read_bytes(); n = struct.unpack('<I', raw[12:16])[0]; src = json.loads(raw[20:20 + n]); v = src['bufferViews'][src['images'][0]['bufferView']]; o = 28 + n + v.get('byteOffset', 0); shot = raw[o:o + v['byteLength']]; body, views, accs = b'', [], []
    def view(data):
        nonlocal body; body += b'\0' * (-len(body) % 4); views.append({'buffer': 0, 'byteOffset': len(body), 'byteLength': len(data)}); body += data; return len(views) - 1
    def acc(x, t, kind, **more): c = {'f4': 5126, 'u1': 5121, 'u4': 5125}[t]; accs.append({'bufferView': view(x.astype('<' + t).tobytes()), 'componentType': c, 'count': len(x), 'type': kind, **more}); return len(accs) - 1
    attrs = {'POSITION': acc(P, 'f4', 'VEC3', min=P.min(0).tolist(), max=P.max(0).tolist()), 'NORMAL': acc(N, 'f4', 'VEC3'), 'TEXCOORD_0': acc(uv, 'f4', 'VEC2'), 'JOINTS_0': acc(joints, 'u1', 'VEC4'), 'WEIGHTS_0': acc(weights, 'f4', 'VEC4')}; faces = acc(idx.reshape(-1, 1), 'u4', 'SCALAR')
    binds = np.tile(np.eye(4), (len(names), 1, 1)); binds[:, 3, :3] = -J; nodes = [{'name': q, 'translation': (J[i] - (J[parent[i]] if parent[i] >= 0 else 0)).tolist()} for i, q in enumerate(names)]
    for i, p in enumerate(parent):
        if p >= 0: nodes[p].setdefault('children', []).append(i)
    nodes.append({'name': 'body', 'mesh': 0, 'skin': 0}); doc = {'asset': {'version': '2.0', 'generator': 'rig-like.py'}, 'scene': 0, 'scenes': [{'nodes': [*(i for i, p in enumerate(parent) if p < 0), len(names)]}], 'nodes': nodes, 'meshes': [{'primitives': [{'attributes': attrs, 'indices': faces, 'material': 0}]}],
        'skins': [{'joints': list(range(len(names))), 'inverseBindMatrices': acc(binds.reshape(-1, 16), 'f4', 'MAT4')}], 'materials': [{'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': 0.9}}], 'textures': [{'source': 0}], 'images': [{'bufferView': view(shot), 'mimeType': src['images'][0]['mimeType']}], 'accessors': accs, 'bufferViews': views}
    body += b'\0' * (-len(body) % 4); doc['buffers'] = [{'byteLength': len(body)}]; head = json.dumps(doc, separators=(',', ':')).encode(); head += b' ' * (-len(head) % 4); Path(a.out).write_bytes(struct.pack('<4sII', b'glTF', 2, 28 + len(head) + len(body)) + struct.pack('<I4s', len(head), b'JSON') + head + struct.pack('<I4s', len(body), b'BIN\0') + body)


if __name__ == '__main__': main()
