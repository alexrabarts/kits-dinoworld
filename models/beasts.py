"""Builds the skin of each animal from the sizes in species.json. Run: just model beasts

One skin covers the body, neck and legs. Horns, teeth, eyes, wings and fins stay in js/beasts.js.
species.json is a copy of SPECIES in js/beasts.js. Take a new copy when the sizes there change.
"""
import sys, pathlib; sys.path.insert(0, str(pathlib.Path(__file__).parent))
from kit3d import *

ALL = json.loads((ROOT / 'models' / 'species.json').read_text())
NIGHT = ['shuvuuia', 'anurognathus', 'ophthalmosaurus']  # these have a file of their own, models/night.bin: just model beasts --night
TAIL = 5
GUM, CLAW = A(.42, .07, .08), A(.12, .1, .08)


# The same noise as js/geo.js, so the marks on the skin agree with those on the horns and jaws.
def h2(x, y): s = np.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - np.floor(s)
def noise(x, y): i, j = np.floor(x), np.floor(y); f, g = x - i, y - j; f, g = f * f * (3 - 2 * f), g * g * (3 - 2 * g); return lerp(lerp(h2(i, j), h2(i + 1, j), f), lerp(h2(i, j + 1), h2(i + 1, j + 1), f), g)
def fbm(x, y): return noise(x, y) * .5 + noise(x * 2.1 + 5, y * 2.1 + 9) * .3 + noise(x * 4.3 + 2, y * 4.3) * .2


def paint(c, p, s):
    x, y, z = p.astype(np.float64).T; f = c['f']; b, m, t, k = (np.array(c[n]) for n in ('belly', 'mid', 'top', 'mark')); q = lerp(b, m, smooth(-.75, -.1, s)[:, None]); q = lerp(q, t, smooth(.05, .85, s)[:, None]); n = fbm(z * f * .6 + 40, y * f * .6 + x * f * .3 + 40)
    w = smooth(.15, .5, np.sin(z * f * 2.4 + np.sin(y * f + x * f) * .9)) * smooth(-.3, .3, s) if c['pat'] == 'stripe' else smooth(.53, .6, n) * smooth(-.5, 0, s); return lerp(q, k, (w * .8)[:, None]) * (.82 + n * .36)[:, None]


class Tube:
    """A body along a path in the side view. Keys are [z, y, half width, half height]."""
    def __init__(self, keys, n=40):
        k = np.array(keys, float); t = np.r_[0, np.cumsum(np.hypot(*np.diff(k[:, :2], axis=0).T))]; self.len = t[-1]; m = np.gradient(k, t, axis=0) if len(k) > 2 else np.repeat((k[1:] - k[:1]) / t[-1], 2, 0); s = np.linspace(0, t[-1], n); i = np.clip(np.searchsorted(t, s, 'right') - 1, 0, len(t) - 2); d = (t[i + 1] - t[i])[:, None]; u = ((s - t[i])[:, None]) / d; a, b = k[i], k[i + 1]; self.k = (2 * u ** 3 - 3 * u ** 2 + 1) * a + (u ** 3 - 2 * u ** 2 + u) * m[i] * d + (3 * u ** 2 - 2 * u ** 3) * b + (u ** 3 - u ** 2) * m[i + 1] * d; self.k[:, 2:] = np.maximum(self.k[:, 2:], .004); self.s = s

    def at(self, y, z):
        """The nearest place on the path: distance along it, half width, half height, and the signed distance above it."""
        k = self.k; best = np.full(np.shape(y), 1e9, np.float32); out = [np.zeros(np.shape(y), np.float32) for _ in range(5)]
        for i in range(len(k) - 1):
            a, b = k[i], k[i + 1]; dz, dy = b[0] - a[0], b[1] - a[1]; L = math.hypot(dz, dy) or 1e-6; t0 = ((z - a[0]) * dz + (y - a[1]) * dy) / L / L; t = np.clip(t0, 0, 1); ez, ey = z - a[0] - t * dz, y - a[1] - t * dy; d = ez * ez + ey * ey; m = d < best; best = np.where(m, d, best); side = np.sign(dz) or 1; up = (ey * dz - ez * dy) / L * side; end = np.maximum(np.abs(t0 - t) * L, 0) if i in (0, len(k) - 2) else 0 * t
            for o, v in zip(out, (lerp(self.s[i], self.s[i + 1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t), up, end)): o[m] = np.broadcast_to(v, m.shape)[m]
        return out

    def field(self, P):
        x, y, z = P
        if y.ndim == 3: s, w, h, u, e = (v[None] for v in self.at(y[0], z[0]))  # it does not change with x
        else: s, w, h, u, e = self.at(y, z)
        q = np.sqrt((x / w) ** 2 + (u / h) ** 2 + (e / np.minimum(w, h)) ** 2); return (q - 1) * np.minimum(w, h) * .5 + (q - 1) * np.sqrt(w * h) * .5


def rot(v, a): return A(v[0], v[1] * math.cos(a) - v[2] * math.sin(a), v[1] * math.sin(a) + v[2] * math.cos(a))


class Animal:
    def __init__(self, key):
        o = self.o = ALL[key]; self.key = key; b = o['body']; z, y, w, h = b[0]; self.body = Tube([[z + w * .55, y, w * .55, h * .55], *b] if o['kind'] == 'sea' else b, 60);  # a round front, so the head has no step behind it
        n = o['neck']; self.at = A(0, *n['at']); first = n['keys'][0]; self.nk = Tube([[z + n['at'][1], y + n['at'][0], w, h] for z, y, w, h in [[first[0] - first[2] * .7, first[1] - first[3] * .1, first[2] * .8, first[3] * .8], *n['keys']]], 50); self.bones = [('bod', -1, (0, 0, 0), 0)]; self.legs = []
        legs = o['legs']; hind = min((l['z'] - l['r'][0] * .5 for l in legs if not l.get('arm')), default=o['body'][0][0] * .1 - (o['body'][0][0] - o['body'][-1][0]) * .12); z1 = o['body'][-1][0]; k = self.body.k; self.tz = np.linspace(hind - (hind - z1) * .06, z1, TAIL + 1)[:TAIL]; prev = 0; pp = A(0, 0, 0)
        for i, z in enumerate(self.tz): y = np.interp(-z, -k[:, 0], k[:, 1]); q = A(0, y, z); self.bones.append((f'tail{i}', prev, tuple(q - pp), 0)); prev, pp = len(self.bones) - 1, q
        # The neck bends at its root, half way, and behind the skull.
        s = self.nk; e = o.get('eye'); se, _, he, _, _ = s.at(np.array([e[1] + self.at[1]]), np.array([e[2] + self.at[2]])); sh = max(.3 * s.len, float(se[0] - he[0] * 1.5)); self.ns = [first[2] * .7, 0, sh]; self.ns[1] = lerp(self.ns[0], sh, .5); prev, pp = 0, A(0, 0, 0); self.n0 = len(self.bones)
        for i, v in enumerate(self.ns): q = A(0, np.interp(v, s.s, s.k[:, 1]), np.interp(v, s.s, s.k[:, 0])) if i else self.at; self.bones.append((f'neck{i}', prev, tuple(q - pp), 0)); prev, pp = len(self.bones) - 1, q
        for g in legs:
            c = np.cumsum(g['A']); f = g['len'] if g.get('arm') else (g['H'] - g['fh']) / sum(l * math.cos(a) for l, a in zip(g['L'], c)); L = [l * f for l in g['L']]; J = [A(g['x'], g['H'], g['z'])]
            for l, a in zip(L, c): J.append(J[-1] + rot(A(0, -l, 0), a))
            b0 = len(self.bones); prev = 0
            for i, a in enumerate(g['A']): self.bones.append((f'leg{len(self.legs)}_{i}', prev, tuple(J[0]) if i == 0 else (0, -L[i - 1], 0), a)); prev = len(self.bones) - 1
            self.bones.append((f'leg{len(self.legs)}_{len(L)}', prev, (0, -L[-1], 0), -float(c[-1]))); self.legs.append(dict(g=g, J=J, L=L, c=c, b=b0))

    def leg(self, P, q):
        g, J, r = q['g'], q['J'], q['g']['r']; arm = g.get('arm'); f = None; s = np.sign(g['x']) or 1
        for i in range(len(J) - 1):
            a, b = J[i], J[i + 1]; k = path(P, [a, lerp(a, b, .5), b], [r[i] * (.92 if i else 1), lerp(r[i], r[i + 1], .5) * (.94 if i else 1.04), r[i + 1]], r[i + 1] * .5); f = k if f is None else su(f, k, r[i] * .5)
        d = rot(A(0, -1, 0), q['c'][0]); fw = rot(A(0, 0, 1), q['c'][0])
        if not arm:
            f = su(f, ell(P, J[0] + d * r[0] * .15 + A(-s * r[0] * .12, 0, 0), (r[0] * .92, r[0] * 1.25, r[0] * 1.32)), r[0] * .6)  # the big muscle of the thigh
            kn = J[1]; pole = 1 if g['A'][0] < 0 else -1; f = su(f, ball(P, kn + A(0, 0, pole * r[1] * .35), r[1] * .86), r[1] * .7)  # knee or elbow
            c = rot(A(0, 0, 1), q['c'][1]); f = su(f, ell(P, lerp(J[1], J[2], .3) - c * pole * r[1] * .4, (r[1] * .72, q['L'][1] * .3, r[1] * .8)), r[1] * .6)  # calf
            if len(J) > 3: f = su(f, ball(P, J[2] - A(0, 0, r[2] * .5), r[2] * .95), r[2] * .8)  # heel
        else: f = su(f, ell(P, J[0], (r[0] * 1.1, r[0] * 1.5, r[0] * 1.5)), r[0])
        w = r[-1]; F = J[-1]
        if arm:
            e = rot(A(0, -1, 0), 0); f = su(f, ball(P, F, w * 1.15), w * .6)
            for a in (-.4, .4): f = su(f, path(P, [F, F + A(a * w * 1.6, -w * .9, w * .5), F + A(a * w * 2.4, -w * 1.9, w * .8)], [w * .6, w * .5, w * .36], w * .2), w * .4)
            return f
        fh = max(g['fh'], .02); f = su(f, ell(P, F + A(0, -fh * .1, w * .15), (w * 1.22, fh * .95, w * 1.4)), w * .5)
        for i in range(g['toes']): a = (i / (g['toes'] - 1) - .5) * (1.25 if len(J) > 3 else 1.0); u = A(math.sin(a), 0, math.cos(a)); T = g['foot']; f = su(f, path(P, [F + A(0, -fh * .25, 0), F + u * T * .55 + A(0, -fh * .38, 0), F + u * T + A(0, -fh * .62, 0)], [w * .62, w * .5, w * .4], w * .2), w * .34)
        return np.maximum(f, F[1] - fh - P[1])

    def claws(self):
        out = []
        for q in self.legs:
            g = q['g']; F = q['J'][-1]; w = g['r'][-1]; fh = max(g['fh'], .02)
            if g.get('arm'): l = [(F + A(a * w * 2.3, -w * 1.75, w * .75), A(a * .4, -1, .6), w * 1.9, w * .34) for a in (-.4, .4)]
            else: l = []; n = g['toes']; blunt = len(q['J']) < 4; l = [(F + A(math.sin(a) * g['foot'] * .97, -fh * .5, math.cos(a) * g['foot'] * .97), A(math.sin(a), -.25, math.cos(a)), g['foot'] * (.34 if blunt else .46), w * (.4 if blunt else .33)) for a in [((i / (n - 1)) - .5) * (1.0 if blunt else 1.25) for i in range(n)]]
            for p, d, L, r in l:
                d = d / np.linalg.norm(d); v = np.linspace(0, 1, 6); pts = [p + d * L * t + A(0, -L * .18 * t * t, 0) for t in v]; x = tubes(pts, r * (1 - v ** 1.6 * .93), CLAW * 1.4, 1, 7); x.p[:, 1] = np.maximum(x.p[:, 1], (F[1] - fh + .004) if not g.get('arm') else -9); x.bone = q['b'] + len(q['L']) - (1 if g.get('arm') else 0); out.append(x)
        return out

    def core(self, P): return self.body.field(P)

    def neck(self, P):
        o, n = self.o, self.o['neck']; f = self.nk.field(P); N = (P[0], P[1] - self.at[1], P[2] - self.at[2]); S = (np.abs(N[0]), N[1], N[2]); ex, ey, ez, er = o['eye']; k = n['keys']; tip = k[-2]; sz = er * 2
        f = su(f, ell(S, (ex - er * .35, ey + er * 1.25, ez - er * .1), (er * .95, er * .55, er * 1.9)), er * 1.3)  # brow
        f = su(f, ell(S, (ex - er * .7, ey - er * 1.9, ez - er * .9), (er * 1.1, er * 1.3, er * 2.6)), er * 2.5)  # cheek
        f = ss(f, ball(S, (ex + er * .75, ey, ez + er * .2), er * 1.12), er * .9)  # the socket
        d = np.sqrt((S[0] - ex - er * .2) ** 2 + (S[1] - ey) ** 2 + (S[2] - ez - er * .12) ** 2) - er * 1.17; f = su(f, np.maximum(d, -np.maximum(er * .62 - np.abs(S[1] - ey + er * .1), S[2] * 0 - 9)), er * .5)  # eyelids
        f = ss(f, ell(S, (tip[2] * .5, tip[1] + tip[3] * .62, tip[0] - tip[2] * .1), (tip[2] * .2, tip[3] * .2, tip[2] * .34)), tip[2] * .12)  # nostrils
        lip = n.get('lip')
        if lip: f = np.where(N[2] > lip[0], np.maximum(f, lip[1] - N[1]), f)
        else:  # a closed mouth
            f = f + er * .3 * np.exp(-((N[1] - self.mouth(N[2])) / (er * .2)) ** 2) * smooth(ez, ez + er * 2, N[2])
        return f

    def field(self, P):
        o = self.o; f = self.core(P); r0 = o['neck']['keys'][0]; W = max(k[2] for k in o['body']); f = su(f, self.neck(P), r0[2] * .85)
        for q in self.legs: f = su(f, self.leg(P, q), q['g']['r'][0] * (.55 if not q['g'].get('arm') else .8))
        x, y, z = P; u = .012 * W
        f = f - u * wave((x, y, z), 5 / W, 3) - .45 * u * wave((x, y * 1.6, z), 13 / W, 4)  # loose skin
        ks = self.body.k; top = np.interp(-z, -ks[:, 0], ks[:, 1] + ks[:, 3]) if ks[0, 0] > ks[-1, 0] else y; f = f - .03 * W * np.exp(-(x / (.09 * W)) ** 2) * (np.abs(y - top) < .25 * W) * (.7 + .3 * np.sin(z * 14 / W)) * (z < ks[0, 0] - .2 * W)  # the spine
        return f

    def weights(self, p):
        P = tuple(p.T); w = np.zeros((len(p), len(self.bones)), np.float32); c = self.core(P); s, nw, _, nu, _ = self.nk.at(P[1], P[2]); nf = self.nk.field(P); r0 = self.o['neck']['keys'][0][2]; n = smooth(-.5 * r0, .5 * r0, c - nf) * smooth(self.ns[0] * .4, self.ns[0] + r0 * 1.1, s); g = .3 * (self.ns[2] - self.ns[0]); b, h = (smooth(v - g * .6, v + g * .6, s) for v in self.ns[1:]); left = np.ones(len(p))
        for q in self.legs:
            G = q['g']; r = G['r']; J = q['J']; f = self.leg(P, q); t = smooth(-.45 * r[0], .6 * r[0], np.minimum(c, nf if self.o['neck']['keys'][0][2] > 9 else c) - f + r[0] * .1); d = rot(A(0, -1, 0), q['c'][0]); al = (p - J[0]) @ d; t = t * smooth(-1.0 * r[0], .5 * r[0], al); t = np.where(np.sign(p[:, 0]) == np.sign(G['x']), t, 0)
            js = np.zeros(len(p)); best = np.full(len(p), 1e9); e = np.r_[0, np.cumsum(q['L'])]
            for i in range(len(J) - 1): a = J[i]; D = J[i + 1] - a; l = q['L'][i]; v = np.clip((p - a) @ D / l / l, 0 if i else -9, 1); m = np.linalg.norm(p - a - v[:, None] * D, axis=1); k = m < best; best[k] = m[k]; js[k] = (e[i] + v * l)[k]
            ws = [np.ones(len(p))]
            for i in range(1, len(J)):
                k = smooth(e[i] - r[i] * .8, e[i] + r[i] * .8, js) if i < len(J) - 1 else (np.zeros(len(p)) if G.get('arm') else np.maximum(smooth(J[-1][1] + r[-1] * .5, J[-1][1] - r[-1] * .1, p[:, 1]), 0) * (js > e[-2] + .5 * q['L'][-1])); ws.append(ws[-1] * k); ws[-2] = ws[-2] * (1 - k)
            for i, v in enumerate(ws): w[:, q['b'] + i] += v * t * left
            left = left * (1 - t)
        w[:, self.n0] += left * n * (1 - b); w[:, self.n0 + 1] += left * n * b * (1 - h); w[:, self.n0 + 2] += left * n * b * h; left = left * (1 - n); z = p[:, 2]; stp = self.tz[0] - self.tz[1]; u = np.clip((self.tz[0] - z) / stp + .5, 0, TAIL); i = np.minimum(u.astype(int), TAIL); f = smooth(0, 1, u - i); nn = np.arange(len(p)); w[nn, i] += left * (1 - f); w[nn, np.minimum(i + 1, TAIL)] += left * f; return w / np.maximum(w.sum(1, keepdims=True), 1e-6)

    def dress(self, s, hh):
        """Colours and bone weights for one piece of the skin."""
        o = self.o; p = s.p; sb, _, hb, u, _ = self.body.at(p[:, 1], p[:, 2]); sn, _, hn, v, _ = self.nk.at(p[:, 1], p[:, 2]); W = self.weights(p); n = W[:, self.n0:self.n0 + 3].sum(1); l = W[:, self.n0 + 3:].sum(1); up = np.clip(u / np.maximum(hb, 1e-4), -1, 1) * (1 - n) + np.clip(v / np.maximum(hn, 1e-4), -1, 1) * n; up = lerp(up, -.05 + 0 * up, np.clip(l, 0, 1)); N = p - self.at; c = paint(o['c'], p - self.at * n[:, None], up); ex, ey, ez, er = o['eye']; k = o['neck']['keys']; lip = o['neck'].get('lip')
        if lip: c[(N[:, 2] > lip[0] - hh) & (np.abs(N[:, 1] - lip[1]) < hh * .6) & (s.grad()[:, 1] < -.6)] = GUM
        else: q = np.abs(N[:, 1] - self.mouth(N[:, 2])); m = np.exp(-(q / (er * .2)) ** 2) * (n > .9) * (N[:, 2] > ez + er * .3); c = c * (1 - .7 * m)[:, None]
        d = np.sqrt((np.abs(N[:, 0]) - ex) ** 2 + (N[:, 1] - ey) ** 2 + (N[:, 2] - ez) ** 2) / er; c = c * (1 - .55 * smooth(2.1, 1.1, d) * (n > .9))[:, None]; x = from_shape(s, c); x.w = W; return x

    def mouth(self, z):
        k = self.o['neck']['keys']; _, ey, ez, er = self.o['eye']; a, b = (k[-1][0], k[-1][1] - k[-1][3] * .3), (ez + er * .3, ey - er * 3.2); t = np.clip((a[0] - z) / max(1e-3, a[0] - b[0]), 0, 1); return lerp(a[1], b[1], t) - np.sin(t * 3.14) * er * .5

    def build(self, faces=6500, face=5000):
        o = self.o; k = np.r_[self.body.k, self.nk.k]; lo = A(-k[:, 2].max() * 1.12, (k[:, 1] - k[:, 3]).min(), k[:, 0].min()); hi = A(k[:, 2].max() * 1.12, (k[:, 1] + k[:, 3]).max(), k[:, 0].max()); small = [min(k[-3][2], k[-3][3]) for k in (o['neck']['keys'],)]
        for q in self.legs: J = np.array(q['J']); r = q['g']['r'][0] * 1.6 + q['g']['foot']; lo, hi = np.minimum(lo, J.min(0) - r), np.maximum(hi, J.max(0) + r); small.append(q['g']['r'][-1] * (1 if not q['g'].get('arm') else .8))
        if any(not q['g'].get('arm') for q in self.legs): lo[1] = -.05
        pad = .06 * (hi - lo).max() * .4; lo, hi = lo - pad, hi + pad; h = max(min(small) * .42, (np.prod(hi - lo) / 5e6) ** (1 / 3)); er = o['eye'][3]; cut = lerp(self.ns[1], self.ns[2], .75)
        along = lambda p: self.nk.at(p[:, 1], p[:, 2])[0]; isneck = lambda p: self.nk.field(tuple(p.T)) < self.core(tuple(p.T)); out = []
        # The head gets a finer grid than the body. Both come from the same field, so the seam does not show.
        k = self.nk.k[self.nk.s > cut - .04 * self.nk.len]; hlo = A(-k[:, 2].max() * 1.15 - er, (k[:, 1] - k[:, 3]).min() - er * 2, k[:, 0].min() - k[:, 3].max() * 1.25); hhi = A(k[:, 2].max() * 1.15 + er, (k[:, 1] + k[:, 3]).max() + er * 2, k[:, 0].max() + er * 2); hh = max(er * .3, (np.prod(hhi - hlo) / 6e6) ** (1 / 3))
        def head(p): # the box must hold the whole head, or the back of a skull on a steep neck is open
            want = isneck(p) & (along(p) > cut); lost = want & (p[:, 2] < hlo[2] + hh * 2); assert not lost.any(), f'{self.key}: the box cuts {lost.sum()} points off the head'; return want
        for part in (Shape(self.field, lo, hi, h, faces, lambda p: ~(isneck(p) & (along(p) > cut + h * 2.2))), Shape(self.field, hlo, hhi, hh, face, head)): out.append(self.dress(part, hh))
        for y in self.claws(): y.w = np.zeros((len(y.p), len(self.bones)), np.float32); y.w[:, y.bone] = 1; out.append(y)
        j = join(out); j.bones = [dict(n=n, p=pa, at=[round(float(v), 5) for v in at], a=round(float(a), 5)) for n, pa, at, a in self.bones]; print(f'{self.key}: voxel {h:.3f} and {hh:.3f}, {len(j.t)} triangles, bones {len(self.bones)}'); return j


if __name__ == '__main__':
    reset(); arg = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; night = '--night' in arg; keys = [k for k in ALL if not ALL[k].get('shark') and (k in NIGHT) == night]; only = [a for a in arg if a in keys]; quick = '--quick' in arg; out = {}
    for key in only or keys:
        a = Animal(key); j = a.build(); size = a.o['len']
        if not quick: shade([j], 32, size * .05)
        out[key] = j
    if not only: save('night' if night else 'beasts', out)
    if '--look' in arg:
        f = arg[arg.index('--look') + 1]
        for key, j in out.items(): L = ALL[key]['len'] * .62; y = float(np.percentile(j.p[:, 1], 50)); z = float((j.p[:, 2].max() + j.p[:, 2].min()) / 2); picture(f'{f}_{key}', [j], [((L * 1.5, y + L * .35, z + L * .9), (0, y, z), 42), ((L * .55, y + L * .5, j.p[:, 2].max() + L * .5), (0, y + L * .2, j.p[:, 2].max() - L * .15), 50)], (760, 520))
