"""Builds the cave people. Run: just model folk

One skin for each person, in an A pose with the arms out by ARM. tribe.js binds the bones in the same pose.
"""
import sys, pathlib; sys.path.insert(0, str(pathlib.Path(__file__).parent))
from kit3d import *
from boy import arm as boy_arm, leg as boy_leg, head as boy_head, lash, limb, unlimb, EYE, RE

ARM = .6
SH, HIP, UPPER, THIGH, SHIN = (.2, .955, 0), (.095, .52, 0), .24, .24, .22  # tribe.js holds the same numbers
AK = UPPER / .145  # the arm of the boy, made longer
HEAD, HK = A(0, 1.285, .005), .96
BONES = ['bod', 'head', 'armL', 'foreL', 'armR', 'foreR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR']
SKINK, FUR, HAIR, EYEK, BONEK, ROPE = 0, 1, 2, 3, 4, 5
RED, BONE = A(.72, .04, .02), A(.85, .77, .58)
WHO = dict(
    raider=dict(seed=3, bad=1, skin=A(.62, .36, .23), fur=A(.075, .06, .055), hair=A(.035, .025, .02), wide=1.06),
    raider2=dict(seed=5, bad=1, skin=A(.42, .23, .14), fur=A(.17, .08, .035), hair=A(.2, .065, .02), wide=.98),
    chief=dict(seed=8, bad=1, chief=1, skin=A(.7, .43, .3), fur=A(.1, .05, .05), hair=A(.36, .34, .31), wide=1.16),
    man=dict(seed=11, skin=A(.42, .23, .14), fur=A(.68, .5, .29), hair=A(.075, .04, .022), wide=1.0),
    lady=dict(seed=13, woman=1, skin=A(.7, .43, .3), fur=A(.74, .56, .34), hair=A(.28, .115, .035), wide=.84),
    old=dict(seed=17, skin=A(.6, .35, .23), fur=A(.52, .37, .24), hair=A(.66, .63, .58), wide=.92))


def bead(c, r, col, kind=ROPE, seg=7, rows=5, to=None):
    """A small ball, or an egg shape. to: the direction of its z axis."""
    c, r = np.asarray(c, np.float32), np.broadcast_to(np.asarray(r, np.float32), (3,)); p = [[math.sin(a) * math.cos(b), math.sin(a) * math.sin(b), math.cos(a)] for a in np.linspace(.001, math.pi - .001, rows + 1) for b in np.arange(seg) / seg * 2 * math.pi]; p = np.array(p, np.float32); q = []
    for i in range(rows):
        for j in range(seg): a, b, d, e = i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + j, (i + 1) * seg + (j + 1) % seg; q += [(a, d, b), (b, d, e)]
    n = p / r; n /= np.linalg.norm(n, axis=1, keepdims=True); p = p * r
    if to is not None: z = np.asarray(to, np.float32); z = z / np.linalg.norm(z); x = np.cross(A(0, 1, 0) if abs(z[1]) < .9 else A(1, 0, 0), z); x /= np.linalg.norm(x); m = np.stack([x, np.cross(z, x), z]); p, n = p @ m, n @ m
    return Part(p + c, q, n, col, kind)


def spike(a, b, r, col, kind=BONEK, seg=6): a, b = np.asarray(a, np.float32), np.asarray(b, np.float32); return tubes([a, lerp(a, b, .5), b], [r, r * .62, r * .06], col, kind, seg)


class Person:
    def __init__(self, o): self.o = o; self.R = np.random.default_rng(o['seed']); self.l = []

    def trunk(self, P):
        w, x, y, z = self.o['wide'], *P; S = (np.abs(x), y, z); belly = .012 if not self.o.get('woman') else 0
        f = ell(P, (0, .86, -.005), (.168 * w, .16, .112 * w)); f = su(f, ell(P, (0, .7, .008 + belly), (.142 * w, .15, .108 * w + belly)), .09); f = su(f, ell(P, (0, .55, -.004), (.15 * (.4 + .6 * w), .1, .118)), .08)
        f = su(f, rod(S, (.04, 1.045, -.014), (.17 * w, .972, -.004), .045, .056), .06); return su(f, rod(P, (0, 1.02, -.012), (0, 1.16, -.012), .06, .056), .05)

    def arm(self, P):
        L = limb((np.abs(P[0]), P[1], P[2]), SH, ARM, 1); return boy_arm(tuple(v / AK for v in L)) * AK + (.009 if self.o.get('woman') else -.002 - .008 * (self.o['wide'] - 1) * 6)

    def leg(self, P):
        L = (np.abs(P[0]) - HIP[0], P[1] - HIP[1], P[2]); f = boy_leg(L) - (.0 if self.o.get('woman') else .005); y = L[1] + .46
        f = su(f, ell(L, (0, -.478, -.016), (.036, .042, .04)), .03); g = path(L, [(0, -.475, .0), (.002, -.49, .06), (.002, -.499, .088)], [.037, .034, .026], .02); f = su(f, g, .03)  # heel and foot
        for i in range(5): f = su(f, rod(L, (-.03 + i * .0155, -.506, .092 - abs(i - 1) * .006), (-.033 + i * .0165, -.509, .124 - abs(i - .7) * .009), .0145 - i * .0013, .0125 - i * .0013), .006)
        return np.maximum(f, -(L[1] + .522))  # the sole is flat

    def skin(self, P): return su(su(self.trunk(P), self.arm(P), .05), self.leg(P), .04)

    def solid(self, P):
        x, y, z = P; w = self.o['wide']; f = self.trunk(P) - .015; q = np.sqrt((x / 1.12) ** 2 + (z / .92) ** 2); t = np.clip((.62 - y) / .26, 0, 1.2); return su(f, np.maximum(np.maximum(q - (.128 * (.5 + .5 * w) + .058 * t), y - .62), .3 - y), .05)

    def edge(self, P):
        """More than 0 above the tunic or below its torn hem."""
        x, y, z = P; a = np.arctan2(x, z); s = self.o['seed']; hem = .395 + .02 * np.sin(a * 5 + s) + .016 * np.sin(a * 11 + s * 2) + .009 * np.sin(a * 23 + s); top = y + x * (.3 if self.o.get('woman') else .8) - (1.0 if self.o.get('woman') else .975) - .006 * np.sin(x * 60 + s); return np.maximum(top, hem - y)

    def tunic(self, P):
        f = self.solid(P) + .0045 * wave((P[0] * 1.6, P[1] * .7, P[2] * 1.6), 60, self.o['seed']) + .006 * wave((P[0], P[1] * .4, P[2]), 22, 3); return ss(ss(f, -(self.solid(P) + .013), .006), -self.edge(P), .008)

    def weights(self, p, part):
        w = np.zeros((len(p), len(BONES)), np.float32); n = np.arange(len(p)); P = tuple(p.T); S = (np.abs(P[0]), P[1], P[2]); side = (P[0] > 0).astype(int)
        if part == 'head': k = smooth(-.2, -.115, (p[:, 1] - HEAD[1]) / HK); w[:, 1] = k; w[:, 0] = 1 - k; return w
        La = limb(S, SH, ARM, 1); t = -La[1]; wa = smooth(-.055, .06, t) * smooth(-.03, .035, self.trunk(P) - self.arm(P)); e = smooth(UPPER - .05, UPPER + .05, t); o = 2 + side * 2
        d = HIP[1] - p[:, 1]
        if part == 'cloth': wa = wa * .45; wl = smooth(-.02, .16, d) * smooth(0, .11, S[0]) * .62; k = 0 * d; h = k
        else: wl = smooth(-.03, .06, d) * smooth(0, .03, S[0]); k = smooth(THIGH - .05, THIGH + .05, d); h = smooth(.415, .462, d)
        wl = wl * (1 - wa); w[n, o] = wa * (1 - e); w[n, o + 1] = wa * e; o = 6 + side * 3; w[n, o] = wl * (1 - k); w[n, o + 1] = wl * k * (1 - h); w[n, o + 2] = wl * k * h; w[:, 0] = 1 - wa - wl; return w

    def add(self, x, part): x.w = self.weights(x.p, part); self.l.append(x); return x

    def shades(self, c, a=.65, b=.7): return np.clip(c * (a + self.R.random() * b), 0, 1)

    def body(self):
        o, S = self.o, self.o['skin']; bad = o.get('bad')
        def flesh(p):
            c = S * (1 + .07 * wave(tuple(p.T), 14, 2))[:, None]
            toe = (p[:, 1] < .03) & (p[:, 2] > .118) & (p[:, 1] > .013); c[toe] = c[toe] * 1.25; c[p[:, 1] < .006] *= .6; return c
        s = Shape(self.skin, (-.62, -.02, -.17), (.62, 1.17, .17), .0042, 6400, lambda p: ~((self.solid(tuple(p.T)) < -.002) & (self.edge(tuple(p.T)) < -.05))); self.add(from_shape(s, flesh), 'skin')
        F = o['fur']; r = Shape(self.tunic, (-.3, .3, -.25), (.3, 1.09, .25), .0046, 2600)
        def coat(p):
            P = tuple(p.T); c = F * (1 + .32 * wave((P[0] * 3, P[1] * .6, P[2] * 3), 46, 5) + .16 * wave(P, 9, 6))[:, None]
            if not bad: k = wave(P, 13, o['seed']) > .62; c[k] = F * .5
            c[self.solid(P) < -.007] = F * .4; return np.clip(c, 0, 1)
        self.add(from_shape(r, coat, FUR), 'cloth'); T = tree(r.p, r.q); B = tree(np.r_[r.p, s.p], np.r_[r.q, s.q + len(r.p)])
        # Tufts of fur along the hem and the top edge
        for i in range(50):
            a = (i + self.R.random() * .7) / 50 * 2 * math.pi; y = .43 + self.R.random() * .05; d = A(math.sin(a), 0, math.cos(a)); p, n = cast(T, A(0, y, 0) + d * .4, -d, .4)
            if p is None: continue
            L = .05 + self.R.random() * .05; self.add(tubes([p - n * .004, p + n * .007 - A(0, L * .5, 0), p + n * .006 - A(0, L, 0) + d * .006], [.014, .011, .001], self.shades(F, .6, .7), FUR, 4, squash=.45, up=[n] * 3), 'cloth')
        ring_ = []
        for a in np.linspace(0, 2 * math.pi, 37)[:-1]: d = A(math.sin(a), 0, math.cos(a)); p, n = cast(T, A(0, .655 - .012 * math.cos(a), 0) + d * .4, -d, .4); ring_.append(p + n * .004)
        rope = A(.2, .11, .055) if bad else A(.55, .37, .16)
        for k in (-1, 1): self.add(tubes([q + A(0, k * .009, 0) for q in ring_], .011, rope * (1 if k > 0 else .8), ROPE, 6, True), 'cloth')
        for k in (-1, 1): p, n = cast(T, (.06, .645, .4), (0, 0, -1)); self.add(tubes([p + n * .012, p + n * .016 + A(k * .014, -.05, 0), p + n * .008 + A(k * .022, -.12, 0)], [.009, .008, .006], rope, ROPE, 5), 'cloth')
        # Necklace: teeth for the raiders, coloured beads for the kind ones
        q = []
        for a in np.linspace(-1.5, 1.5, 15): p, n = cast(B, (math.sin(a) * .115, 1.035 - math.cos(a) * .125, .4), (0, 0, -1)); q.append((p + n * .006, n))
        self.add(tubes([p for p, _ in q], .0035, rope, ROPE, 5), 'skin')
        for i, (p, n) in enumerate(q[1:-1]):
            if bad: self.add(spike(p + n * .002, p + n * .008 - A(0, .036 + .024 * (i % 2) + .012 * (6 - abs(i - 6)) / 6, 0), .0095, BONE), 'skin')
            else: self.add(bead(p + n * .004, .0125 if i % 2 else .0165, [A(.8, .16, .08), A(.85, .6, .1), A(.08, .42, .5), A(.86, .8, .66)][i % 4]), 'skin')
        # Wraps round the shins, and a bracelet
        for s_ in (-1, 1):
            x = from_shape(Shape(lambda P: np.maximum(np.abs(boy_leg(P) - .009) - .007, np.abs(P[1] + .385 + .006 * np.sin(np.arctan2(P[0], P[2]) * 6)) - .035), (-.075, -.45, -.075), (.075, -.32, .075), .0042, 420), F * .9 if bad else F * .8, FUR); x.p = x.p * A(s_, 1, 1) + A(s_ * HIP[0], HIP[1], 0); x.n = x.n * A(s_, 1, 1)
            if s_ < 0: x.t = x.t[:, ::-1]
            self.add(x, 'skin')
            if bad:  # painted bands
                for a, b in ((.1, .122), (.142, .154), (.35, .372)):
                    q = from_shape(Shape(lambda L: np.maximum(boy_arm(tuple(v / AK for v in L)) * AK - .0045 - .008 * (o['wide'] - 1) * 6, np.abs(-L[1] - (a + b) / 2 - .003 * np.sin(np.arctan2(L[0], L[2]) * 5)) - (b - a) / 2), (-.09, -b - .015, -.09), (.09, -a + .015, .09), .004, 260), RED, SKINK); q.p = unlimb(q.p, SH, ARM, s_); q.n = unlimb(q.n, (0, 0, 0), ARM, s_)
                    if s_ < 0: q.t = q.t[:, ::-1]
                    self.add(q, 'skin')
            if not bad: t = np.linspace(0, 6.283, 19)[:-1]; self.add(tubes(unlimb(np.stack([np.cos(t) * .046, 0 * t - .4, np.sin(t) * .05], 1), SH, ARM, s_), .009, A(.75, .45, .1), ROPE, 6, True), 'skin')

    def face(self, P):
        o = self.o; S = (np.abs(P[0]), P[1], P[2]); f = boy_head(P)
        if not o.get('woman'):
            f = su(f, rod(S, (.014, .046, .14), (.09, .056 + (.016 if o.get('bad') else -.004), .108), .015, .014), .03); f = su(f, ball(P, (0, -.026, .176), .0215 if o.get('bad') else .019), .016); f = su(f, ell(S, (.019, -.032, .164), (.013, .011, .013)), .01)  # brow and nose
            f = su(f, rod(S, (.095, -.09, .01), (.04, -.142, .08), .03, .036), .06)  # a wide jaw
        return f

    def on(self, x): x.p = x.p * HK + HEAD; return self.add(x, 'head')

    def head(self):
        o, S, H, R = self.o, self.o['skin'], self.o['hair'], self.R; bad, lady, chief = o.get('bad'), o.get('woman'), o.get('chief')
        def flesh(p):
            x, y, z = p.T; q = np.abs(x); c = S * (1 + .06 * wave((x, y, z), 16, 7))[:, None]; lips = (np.abs(y + .081 - q * q * 7) < .0085) & (q < .037) & (z > .1); c[lips] = S * A(.86, .5, .5)
            blush = np.exp(-((q - .085) ** 2 + (y + .04) ** 2) / .0011) * (z > .04); c = c * (1 - blush[:, None] * A(-.08, .22, .2) * (0 if bad else 1))
            return c
        s = Shape(self.face, (-.24, -.255, -.215), (.24, .215, .23), .0032, 5200, lambda p: p[:, 1] < .15); T = tree(s.p, s.q); self.on(from_shape(s, flesh))
        if bad:  # painted stripes, thin and just above the skin
            def stripes(P):
                q = np.abs(P[0]); a = np.minimum(np.abs(P[1] + .034 + q * .12), np.abs(P[1] + .058 + q * .12)) - .0072; a = np.maximum(np.maximum(a, .064 - q), np.maximum(q - .125, .02 - P[2])); b = np.maximum(np.maximum(q - .0095, .06 - P[1]), np.maximum(P[1] - .15, .05 - P[2])); return np.maximum(np.minimum(a, b), np.abs(self.face(P) - .0005) - .0032)
            self.on(from_shape(Shape(stripes, (-.14, -.09, 0), (.14, .16, .2), .0026, 700), RED))
        for s_ in (-1, 1):
            # Eyes: rings round the middle, so the edge of the iris is sharp
            c = A(s_ * EYE[0], EYE[1], EYE[2]); d = A(-s_ * .06, -.01, 1); d /= np.linalg.norm(d); u = np.cross(A(0, 1, 0), d); u /= np.linalg.norm(u); v = np.cross(d, u); an = [0, 8, 15, 16, 24, 29, 30.5, 45, 62, 85]; I = A(.11, .045, .015) if not lady else A(.06, .16, .1); co = [A(.008, .006, .005)] * 3 + [I * .7, I * 1.5, I * .8] + [A(.86, .84, .8)] * 4; p, n, q, cc = [], [], [], []; g = 20
            for i, a in enumerate(an):
                for j in range(g): b = j / g * 6.2832; m = d * math.cos(math.radians(a)) + (u * math.cos(b) + v * math.sin(b)) * math.sin(math.radians(a)); n.append(m); p.append(c + m * RE); cc.append(co[i])
            for i in range(len(an) - 1):
                for j in range(g): a, b = i * g + j, i * g + (j + 1) % g; q += [(a, a + g, b), (b, a + g, b + g)]
            self.on(Part(p, q, n, np.array(cc), EYEK)); m = d + u * .16 + v * .2; self.on(bead(c + m / np.linalg.norm(m) * RE, (.0042, .0042, .0015), A(1, 1, 1), EYEK, 8, 4, m)); x = lash(s_); x.c[:] = H * .4; self.on(x)
            pts = []  # eyebrows
            for k in np.linspace(0, 1, 6): y = (.043 + k * .034 if bad else .066 + math.sin(k * 2.6) * .009 - k * .008); p, n = cast(T, (s_ * lerp(.018, .1, k), y, .4), (0, 0, -1)); pts.append(p + n * .003)
            self.on(tubes(pts, np.array([.6, 1, 1.05, .95, .7, .2]) * (.0052 if lady else .0098), H * .8, HAIR, 6))
        # Hair: a cap on the skull, then many locks
        K = A(0, .03, -.022); hr = A(.158, .162, .172); line = lambda P: np.interp(np.arctan2(np.abs(P[0]), P[2] + .02), [0, .7, 1.25, 1.5, 1.8, 3.15], [.118, .1, .062, .045, -.05, -.11]); cap = Shape(lambda P: np.maximum(ell(P, K, hr + .011), line(P) - P[1] + .006 * np.sin(np.arctan2(P[0], P[2]) * 24)), (-.2, -.16, -.22), (.2, .22, .18), .0058, 700); self.on(from_shape(cap, H * .72, HAIR))
        def lock(p, n, d, L, r, curl=.0, N=4):
            pts, up = [p - n * .004], [n]; d = d / np.linalg.norm(d)
            for i in range(N - 1):
                d = d + A(0, -curl, 0); d /= np.linalg.norm(d); q = pts[-1] + d * L / (N - 1); e = (q - K) / (hr + .013); m = np.linalg.norm(e)
                if m < 1: q = K + e / m * (hr + .013)
                pts.append(q); up.append(n)
            self.on(tubes(pts, r * np.array([.85, 1.05, .82, .06]), self.shades(H, .7, .75), HAIR, 4, squash=.55, up=up))
        N = 120 if not lady else 130
        for i in range(N):
            u = 1 - 2 * (i + .5) / (N * 1.45); a = i * 2.39996 + R.random() * .3; h = math.sqrt(max(0, 1 - u * u)); n = A(math.sin(a) * h, u, math.cos(a) * h); p = K + n * (hr + .01)
            if p[1] < line(tuple(p)) + .005: continue
            f = n * A(1, 0, 1)
            if bad and not chief: lock(p, n, n * 1.1 + A(0, .5, -.25) + R.normal(size=3) * .16, .085 + R.random() * .06, .0165, .06)
            elif lady: fr = float(smooth(.35, .7, n[2])); lock(p, n, f * lerp(.45, .8, fr) + A(np.sign(n[0]) * .35 * fr, -.9, -.2 * (1 - fr)), lerp(.25, .1, fr) + R.random() * .05, .02, .7)
            else: lock(p, n, f + A(0, -.55, -.35) + n * .3 + R.normal(size=3) * .1, (.13 if chief else .085) + R.random() * .045, .0175, .22)
        if not lady:
            jaw = lambda P: np.interp(np.abs(P[0]), [0, .02, .045, .07, .11, .16], [-.106, -.104, -.088, -.07, -.035, .03]); b = Shape(lambda P: np.maximum(np.maximum(self.face(P) - .013, P[1] - jaw(P)), np.maximum(-.172 - P[1], -.012 - P[2])), (-.19, -.19, -.03), (.19, .05, .21), .0055, 700); self.on(from_shape(b, H * .72, HAIR)); BT = tree(b.p, b.q)
            for i in range(46 if chief else 34):
                a = (R.random() - .5) * 2.7; y = -.155 + R.random() * .115; d = A(math.sin(a), 0, math.cos(a)); p, n = cast(BT, A(0, y, .02) + d * .4, -d, .5)
                if p is None or p[1] > jaw(tuple(p)) - .004: continue
                L = (.17 if chief else .1 if o['seed'] == 17 else .06) * (.6 + R.random() * .6) * (.5 + .5 * math.cos(a)); lock(p, n, n * .5 + A(-d[0] * .25, -1, .05), L + .02, .0145, .1)
            for s_ in (-1, 1):
                for k in range(4): q = [cast(T, (s_ * lerp(.004, .058, t) , -.055 - k * .0045 - t * t * (.022 + k * .006), .4), (0, 0, -1)) for t in (0, .35, .7, 1)]; self.on(tubes([p + n * .004 for p, n in q], [.006, .0085, .0065, .0008], self.shades(H, .7, .6), HAIR, 5))
        if bad:
            for s_ in (-1, 1): p, n = cast(T, (s_ * .021, -.086, .4), (0, 0, -1)); self.on(spike(p, p + n * .007 + A(0, .022, 0), .0062, BONE))  # two teeth that stick out
        if bad and not chief: c = A(0, .21, -.03); self.on(tubes([c + A(-.12, -.012, 0), c, c + A(.12, .012, 0)], [.013, .011, .013], BONE, BONEK, 8)); [self.on(bead(c + A(s_ * .125, s_ * .012 + k * .013, 0), .0185, BONE, BONEK)) for s_ in (-1, 1) for k in (-1, 1)]
        if not bad:  # leaves and flowers
            C = [A(.9, .22, .42), A(.95, .68, .1), A(.96, .93, .85), A(.5, .25, .75)]
            for i in range(26): a = i / 26 * 6.283; d = A(math.sin(a), 0, math.cos(a)); p = A(0, .108 + .012 * math.sin(i * 2.1), -.02) + d * A(.182, 0, .19); e = A(d[2], .5 * (-1) ** i, -d[0]); self.on(bead(p, (.0155, .0055, .036), A(.07, .24, .035) * (.7 + R.random() * .8), ROPE, 6, 4, e))
            for i, a in enumerate((.42, -.5, 1.25, -1.35, 2.4, -2.5) if lady else (.5, -.55, 1.7, -1.8)):
                d = A(math.sin(a), .12, math.cos(a)); d /= np.linalg.norm(d); p = A(0, .112, -.02) + d * A(.198, 0, .206); u = np.cross(A(0, 1, 0), d); u /= np.linalg.norm(u); v = np.cross(d, u)
                for k in range(5): b = k / 5 * 6.283; m = u * math.cos(b) + v * math.sin(b); self.on(bead(p + m * .019, (.013, .0055, .0165), C[i % 4], ROPE, 6, 4, m))
                self.on(bead(p + d * .006, .0095, A(.95, .55, .05), ROPE, 7, 4))
        if chief:  # the skull of a small dinosaur as a hat
            c = A(0, .2, .02); f = lambda P: ss(ss(su(ell(P, c, (.128, .082, .13)), ell(P, c + A(0, -.018, .135), (.068, .05, .09)), .05), ball((np.abs(P[0]), P[1], P[2]), (.078, .205, .125), .031), .012), ell((np.abs(P[0]), P[1], P[2]), (.024, .2, .235), (.0105, .014, .02)), .006); self.on(from_shape(Shape(f, (-.15, .1, -.13), (.15, .3, .27), .0052, 1500), lambda p: np.where((p[:, 1] < .15)[:, None], BONE * .6, BONE) * (1 + .1 * wave(tuple(p.T), 40, 1))[:, None], BONEK))
            for s_ in (-1, 1): self.on(tubes([c + A(s_ * .09, .035, -.03), c + A(s_ * .16, .075, -.04), c + A(s_ * .205, .15, -.02), c + A(s_ * .2, .225, .02)], [.032, .027, .017, .002], BONE * .85, BONEK, 9))
            for i in range(-3, 4): self.on(spike(c + A(i * .017, -.05, .195 - abs(i) * .012), c + A(i * .018, -.092, .205 - abs(i) * .012), .0085, A(.9, .86, .74)))

    def build(self): self.body(); self.head(); j = join(self.l); return j


if __name__ == '__main__':
    reset(); arg = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; only = [a for a in arg if a in WHO]; out = {}
    for k in only or WHO:
        j = Person(WHO[k]).build(); print(k, len(j.t))
        if '--quick' not in arg: shade([j], 32, .1); f = j.k == EYEK; j.ao[f] = np.maximum(j.ao[f], .8)
        out[k] = j
    if not only: save('folk', out)
    if '--look' in arg:
        for k, j in out.items(): picture(f"{arg[arg.index('--look') + 1]}_{k}", [j], [((.9, 1.1, 3.4), (0, .78, 0), 58), ((-1.6, 1.2, -3.0), (0, .78, 0), 58), ((.35, 1.36, 1.5), (0, 1.28, 0), 80)], (560, 720))
