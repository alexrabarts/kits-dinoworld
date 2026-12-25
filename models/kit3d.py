"""Tools for the Blender model scripts: shapes as distance fields, cloth, shading, skin weights and export.

All sizes use the axes of the game: x to the side, y up, z forward. Only the Blender objects use Blender's axes.
"""
import json, math, pathlib, struct
import bpy, bmesh
import numpy as np
import openvdb as vdb
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = pathlib.Path(__file__).resolve().parent.parent
A = lambda *v: np.array(v, np.float32)
to_blender = lambda p: np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1)
to_game = lambda p: np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1)
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
lerp = lambda a, b, t: a + (b - a) * t


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


# ---------- Distance fields. P is a tuple of three arrays ----------
def turn(P, axis, a, c=(0, 0, 0)):
    """P in a frame that is turned by the angle a about an axis through c."""
    p = [P[i] - c[i] for i in range(3)]; i, j = {'x': (1, 2), 'y': (2, 0), 'z': (0, 1)}[axis]; s, k = math.sin(a), math.cos(a)
    p[i], p[j] = p[i] * k + p[j] * s, p[j] * k - p[i] * s
    return tuple(p[i] + c[i] for i in range(3))


def ell(P, c, r):
    q = [(P[i] - c[i]) / r[i] for i in range(3)]; k0 = np.sqrt(sum(v * v for v in q)); k1 = np.sqrt(sum((q[i] / r[i]) ** 2 for i in range(3)))
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)


def ball(P, c, r):
    return np.sqrt(sum((P[i] - c[i]) ** 2 for i in range(3))) - r


def rod(P, a, b, ra, rb=None, flat=None):
    """A round stick. flat=(axis, k) makes it k times thinner along that axis."""
    rb = ra if rb is None else rb; d = [b[i] - a[i] for i in range(3)]; q = [P[i] - a[i] for i in range(3)]; t = np.clip(sum(q[i] * d[i] for i in range(3)) / sum(v * v for v in d), 0, 1)
    e = [q[i] - t * d[i] for i in range(3)]
    if flat: e[flat[0]] = e[flat[0]] / flat[1]
    return np.sqrt(sum(v * v for v in e)) - lerp(ra, rb, t)


def path(P, pts, rs, k=0.0, **o):
    f = None
    for i in range(len(pts) - 1):
        g = rod(P, pts[i], pts[i + 1], rs[i], rs[i + 1], **o); f = g if f is None else (su(f, g, k) if k else np.minimum(f, g))
    return f


def box(P, c, h, r):
    q = [np.abs(P[i] - c[i]) - h[i] + r for i in range(3)]
    return np.sqrt(sum(np.maximum(v, 0) ** 2 for v in q)) + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - r


def ring(P, c, R, r, axis=1):
    q = [P[i] - c[i] for i in range(3)]; u, v = [q[i] for i in range(3) if i != axis]
    return np.sqrt((np.sqrt(u * u + v * v) - R) ** 2 + q[axis] ** 2) - r


def su(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * .25


def ss(a, b, k):
    return -su(-a, b, k)


def wave(P, f, seed=0):
    """Smooth noise from -1 to 1, made of a few sine waves. Good for folds and lumps."""
    r = np.random.default_rng(seed); o = 0
    for i in range(6):
        d = r.normal(size=3); d /= np.linalg.norm(d); o = o + np.sin(sum(P[j] * d[j] for j in range(3)) * f * r.uniform(.6, 1.6) + r.uniform(0, 6.3)) / 6
    return o * 1.6


class Shape:
    """A closed surface: points, faces, and normals that are taken from the field itself."""
    def __init__(self, fn, lo, hi, h, faces=None, keep=None):
        n = [int(math.ceil((hi[i] - lo[i]) / h)) + 1 for i in range(3)]; ax = [np.float32(lo[i]) + np.arange(n[i], dtype=np.float32) * np.float32(h) for i in range(3)]
        f = np.asarray(fn(tuple(np.meshgrid(*ax, indexing='ij'))), np.float32); self.f, self.lo, self.h = f, np.array(lo, np.float32), h
        g = vdb.FloatGrid(4 * h); g.copyFromArray(np.clip(f, -4 * h, 4 * h)); p, q = g.convertToQuads(0.0); p = p.astype(np.float32) * h + self.lo; q = q.astype(np.int64)
        a, b, c = p[q[:, 0]], p[q[:, 1]], p[q[:, 2]]
        if np.einsum('ij,ij->i', a, np.cross(b, c)).sum() + np.einsum('ij,ij->i', a, np.cross(c, p[q[:, 3]])).sum() < 0: q = q[:, ::-1]
        self.p, self.q = p, q
        if keep is not None: self.cut(keep(self.p))
        if faces: self.fewer(faces)

    def cut(self, k):
        ok = k[self.q].all(1); self.q = self.q[ok]; used = np.unique(self.q); m = np.full(len(self.p), -1); m[used] = np.arange(len(used)); self.p = self.p[used]; self.q = m[self.q]

    def fewer(self, faces):
        ob = obj('t', self.p, self.q); m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, faces / (len(self.q) * 2)); self.p, self.q = read(ob); drop(ob)

    def grad(self):
        g = np.gradient(self.f, self.h); u = np.clip((self.p - self.lo) / self.h, 0, np.array(self.f.shape) - 1.001); i = u.astype(int); t = u - i; n = np.zeros_like(self.p)
        for a in range(3):
            for c in range(8):
                o = [(c >> b) & 1 for b in range(3)]; w = np.prod([t[:, b] if o[b] else 1 - t[:, b] for b in range(3)], 0); n[:, a] += w * g[a][i[:, 0] + o[0], i[:, 1] + o[1], i[:, 2] + o[2]]
        return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)


# ---------- Blender objects ----------
def obj(name, p, q):
    me = bpy.data.meshes.new(name); me.from_pydata(to_blender(np.asarray(p, np.float64)).tolist(), [], [list(map(int, f)) for f in q]); me.update()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); return o


def drop(o):
    me = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(me)


def read(o, normals=False):
    """The points and triangles of an object, after its modifiers."""
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = e.to_mesh(); me.calc_loop_triangles(); p = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', p); t = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('vertices', t)
    n = np.empty_like(p); me.vertices.foreach_get('normal', n); e.to_mesh_clear(); r = (to_game(p.reshape(-1, 3)), t.reshape(-1, 3)); return (*r, to_game(n.reshape(-1, 3))) if normals else r


def tree(p, q):
    return BVHTree.FromPolygons([tuple(v) for v in p.astype(float)], [tuple(map(int, f)) for f in q])


def cast(t, a, d, far=1.0):
    """Where a line from a along d meets a surface: the point and its normal."""
    h = t.ray_cast(Vector(tuple(map(float, a))), Vector(tuple(map(float, d))).normalized(), far)
    return (np.array(h[0], np.float32), np.array(h[1], np.float32)) if h[0] else (None, None)


# ---------- The finished model ----------
class Part:
    def __init__(self, p, t, n, col, kind=0, ao=None):
        self.p = np.asarray(p, np.float32); self.t = np.asarray(t, np.int64); N = len(self.p); self.n = np.asarray(n, np.float32); self.c = np.broadcast_to(np.asarray(col, np.float32), (N, 3)).copy(); self.k = np.broadcast_to(np.asarray(kind, np.float32), (N,)).copy(); self.ao = np.ones(N, np.float32) if ao is None else ao; self.w = np.zeros((N, 0), np.float32)


def join(parts):
    o = parts[0]; r = Part(np.concatenate([x.p for x in parts]), np.concatenate([x.t + k for x, k in zip(parts, np.cumsum([0] + [len(x.p) for x in parts[:-1]]))]), np.concatenate([x.n for x in parts]), np.concatenate([x.c for x in parts]), np.concatenate([x.k for x in parts]), np.concatenate([x.ao for x in parts]))
    if o.w.shape[1]: r.w = np.concatenate([x.w for x in parts])
    return r


def from_shape(s, col, kind=0):
    t = s.q if s.q.shape[1] == 3 else np.concatenate([s.q[:, [0, 1, 2]], s.q[:, [0, 2, 3]]]); return Part(s.p, t, s.grad(), col(s.p) if callable(col) else col, kind(s.p) if callable(kind) else kind)


def tubes(pts, r, col, kind=0, seg=6, closed=False, squash=1.0, up=None):
    """A stick that follows a line of points. r: one size, or one for each point. squash and up make it a flat band."""
    pts = np.asarray(pts, np.float32); n = len(pts); r = np.broadcast_to(np.asarray(r, np.float32), (n,)); p, q, nn = [], [], []; prev = None
    for i in range(n):
        d = pts[(i + 1) % n if closed else min(n - 1, i + 1)] - pts[i - 1 if closed else max(0, i - 1)]; d = d / max(np.linalg.norm(d), 1e-9); u = np.asarray(up[i] if up is not None else (prev if prev is not None else (A(0, 1, 0) if abs(d[1]) < .9 else A(0, 0, 1))), np.float32); u = u - d * (u @ d); u /= max(np.linalg.norm(u), 1e-9); prev = u; s = np.cross(d, u)
        for j in range(seg):
            a = (j + .5) / seg * 2 * math.pi; c, e = math.cos(a), math.sin(a); p.append(pts[i] + (s * c + u * e * squash) * r[i]); v = s * c * squash + u * e; nn.append(v / np.linalg.norm(v))
    m = n if closed else n - 1
    for i in range(m):
        for j in range(seg): a, b = i * seg + j, i * seg + (j + 1) % seg; c, d = ((i + 1) % n) * seg + j, ((i + 1) % n) * seg + (j + 1) % seg; q += [(a, b, c), (b, d, c)]
    if not closed:
        for i, e in ((0, 1), (n - 1, -1)): d = pts[min(n - 1, i + 1)] - pts[max(0, i - 1)]; p.append(pts[i]); nn.append(-e * d / max(np.linalg.norm(d), 1e-9)); q += [(len(p) - 1, i * seg + (j + 1) % seg, i * seg + j)[::e] for j in range(seg)]
    p, q, nn = np.array(p), np.array(q), np.array(nn); f = np.cross(p[q[:, 1]] - p[q[:, 0]], p[q[:, 2]] - p[q[:, 0]]); flip = np.einsum('ij,ij->i', f, nn[q].mean(1)) < 0; q[flip] = q[flip][:, ::-1]
    return Part(p, q, nn, col, kind)


def shade(parts, samples=48, reach=.25, others=()):
    """Soft shade in folds and gaps, from Cycles. Written into .ao of each part."""
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.world = sc.world or bpy.data.worlds.new('w'); sc.world.light_settings.distance = reach; obs = []
    for x in [*parts, *others]:
        o = obj('ao', x.p, x.t); o.data.color_attributes.new('ao', 'FLOAT_COLOR', 'POINT'); m = bpy.data.materials.new('m'); o.data.materials.append(m); obs.append(o)
    for x, o in zip(parts, obs):
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='AO', target='VERTEX_COLORS'); a = np.empty(len(x.p) * 4, np.float32); o.data.color_attributes['ao'].data.foreach_get('color', a); x.ao = np.clip(a.reshape(-1, 4)[:, 0], 0, 1)
    for o in obs: drop(o)


def save(name, meshes):
    """One file: a list of what is inside, then the numbers. Positions use 16 bits; the rest use 8."""
    head, body = [], b''
    for key, x in meshes.items():
        lo = x.p.min(0); sz = float((x.p.max(0) - lo).max()); N = len(x.p); big = N > 65535; blobs = [np.round((x.p - lo) / sz * 65535).astype('<u2'), np.round(x.n * 127).astype('i1'), np.round(np.sqrt(np.clip(np.c_[x.c, x.ao ** 2], 0, 1)) * 255).astype('u1'), np.round(x.k).astype('u1')]
        if x.w.shape[1]:
            i = np.argsort(-x.w, 1)[:, :4]; w = np.take_along_axis(x.w, i, 1); w = np.round(w / w.sum(1, keepdims=True) * 255); w[:, 0] += 255 - w.sum(1); blobs += [i.astype('u1'), w.astype('u1')]
        blobs.append(x.t.astype('<u4' if big else '<u2')); head.append({'name': key, 'n': N, 'tri': len(x.t), 'lo': [round(float(v), 6) for v in lo], 'size': sz, 'skin': bool(x.w.shape[1]), 'big': big, **({'bones': x.bones} if hasattr(x, 'bones') else {})})
        for b in blobs: b = b.tobytes(); body += b + b'\0' * (-len(b) % 4)
        print(f'  {key}: {N} points, {len(x.t)} triangles')
    h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); f = ROOT / 'models' / f'{name}.bin'; f.write_bytes(struct.pack('<I', len(h)) + h + body); print(f'  {f.name}: {f.stat().st_size // 1024} KB')


def picture(file, parts, views, size=(700, 900), hide=()):
    """A quick look with Workbench, as one picture. views: (from, to, lens)."""
    sc = bpy.context.scene; sc.render.engine = 'BLENDER_WORKBENCH'; sc.render.resolution_x, sc.render.resolution_y = size; sc.render.film_transparent = False; s = sc.display.shading; s.light = 'STUDIO'; s.color_type = 'VERTEX'; s.show_shadows = True; s.shadow_intensity = .2; s.background_type = 'VIEWPORT'; s.background_color = (.55, .62, .68); s.studio_light = 'paint.sl'; s.show_cavity = True; s.cavity_type = 'BOTH'; s.cavity_ridge_factor = .6; s.cavity_valley_factor = 1; sc.display.shadow_shift = .1; s.show_specular_highlight = True; obs = []
    for x in parts:
        o = obj('v', x.p, x.t); c = o.data.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); c.data.foreach_set('color', np.c_[x.c * x.ao[:, None], np.ones(len(x.p))].astype(np.float32).ravel()); o.data.color_attributes.active_color = c; o.data.normals_split_custom_set_from_vertices([tuple(v) for v in to_blender(x.n)]); obs.append(o)
    cam = bpy.data.cameras.new('c'); cam.clip_start = .01; co = bpy.data.objects.new('c', cam); bpy.context.collection.objects.link(co); sc.camera = co; out = []
    for i, (f, t, lens) in enumerate(views):
        f, t = [Vector((v[0], -v[2], v[1])) for v in (f, t)]; co.location = f; co.rotation_euler = (t - f).to_track_quat('-Z', 'Y').to_euler(); cam.lens = lens; sc.render.filepath = f'{file}_{i}.png'; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(sc.render.filepath); a = np.empty(size[0] * size[1] * 4, np.float32); im.pixels.foreach_get(a); out.append(a.reshape(size[1], size[0], 4)); bpy.data.images.remove(im); pathlib.Path(sc.render.filepath).unlink()
    a = np.concatenate(out, 1); im = bpy.data.images.new('o', a.shape[1], a.shape[0]); im.pixels.foreach_set(a.ravel()); im.filepath_raw = file + '.jpg'; im.file_format = 'JPEG'; im.save()
    for o in obs: drop(o)
