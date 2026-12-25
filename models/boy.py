"""Builds the hero. Run: just model boy

The body stands in an A pose: arms out by ARM, legs out by LEG. hero.js binds the skin in the same pose.
"""
import sys, pathlib; sys.path.insert(0, str(pathlib.Path(__file__).parent))
from kit3d import *

LOOK = '--look' in sys.argv
ARM, LEG = .75, .1  # angles of the pose, in radians
SH, HIP, UPPER, THIGH = (.112, .318, -.004), (.062, -.045, 0), .145, .235  # shoulder, hip, and the lengths of the upper arm and the thigh. hero.js holds the same numbers
SKIN = A(.74, .44, .31)
KIND = dict(skin=0, shirt=1, cloth=2, leather=3, wool=4, metal=5, scarf=6)


def limb(P, pivot, a, s):
    """P in the frame of a limb: x points outwards, y up along the limb, z forward."""
    x, y, z = s * P[0] - pivot[0], P[1] - pivot[1], P[2] - pivot[2]; c, e = math.cos(a), math.sin(a)
    return x * c + y * e, -x * e + y * c, z


def unlimb(p, pivot, a, s):
    c, e = math.cos(a), math.sin(a); x, y = p[..., 0] * c - p[..., 1] * e, p[..., 0] * e + p[..., 1] * c
    return np.stack([s * (x + pivot[0]), y + pivot[1], p[..., 2] + pivot[2]], -1).astype(np.float32)


# ---------- Head, in its own space: the middle of the skull is 0 ----------
EYE = (.0585, .0, .1225); RE = .04
def almond(x, y, open=1.0):
    """How far a point is from the opening between the eyelids. x grows towards the ear."""
    x = x / .0375; up = .0232 * open * np.power(np.maximum(1 - np.abs(x - .06) ** 2.3, 0), .62); lo = -.0195 * np.power(np.maximum(1 - np.abs(x + .04) ** 2.2, 0), .75); y = y - .0025 * x
    return np.maximum(np.maximum(y - up, lo - y), (np.abs(x) - 1) * .037)


def head(P):
    x, y, z = P; S = (np.abs(x), y, z)
    f = ell(P, (0, .03, -.022), (.158, .162, .172)); f = su(f, ell(P, (0, -.055, .032), (.11, .1, .112)), .08)  # skull, then the lower face
    f = su(f, rod(S, (.088, -.07, -.005), (.024, -.128, .084), .03, .032), .08)  # jaw line
    f = su(f, ell(P, (0, -.133, .108), (.028, .022, .026)), .045); f = su(f, ell(S, (.068, -.054, .094), (.046, .04, .046)), .06)  # chin and cheeks
    f = su(f, ell(S, (.052, .046, .118), (.046, .016, .032)), .05)  # brow
    f = ss(f, ell(S, (EYE[0], EYE[1], .178), (.036, .026, .0165)), .035)  # eye sockets
    f = su(f, rod(P, (0, .008, .146), (0, -.024, .167), .007, .0105), .03); f = su(f, ball(P, (0, -.029, .1735), .0138), .016); f = su(f, ell(S, (.0128, -.0335, .1645), (.0084, .007, .0095)), .01)  # nose
    f = ss(f, ell(S, (.0063, -.0412, .1695), (.0034, .0028, .005)), .004)  # nostrils
    f = ss(f, rod(P, (0, -.05, .1705), (0, -.058, .1695), .0025, .003), .009)
    # Mouth: a closed smile. m is the height above the line between the lips.
    q = np.abs(x); line = -.079 + q * q * 7.5; m = y - line; t = np.clip(1 - (q / .04) ** 2, 0, 1); front = smooth(.08, .12, z)
    f = f - front * (.0044 * np.exp(-((m - .0048) / .005) ** 2) * t ** .8 + .006 * np.exp(-((m + .0072) / .0066) ** 2) * t - .0036 * np.exp(-(m / .0018) ** 2) * smooth(.045, .037, q) - .0018 * np.exp(-((q - .0465) / .006) ** 2 - (m / .009) ** 2) - .0018 * np.exp(-(x / .026) ** 2 - ((y + .1) / .008) ** 2))
    # Eyelids: a thin shell over the eyeball, cut open in the shape of an almond.
    e = tuple(S[i] - EYE[i] for i in range(3)); r = np.sqrt(e[0] ** 2 + e[1] ** 2 + e[2] ** 2); f = su(f, r - (RE + .0036), .024); cut = np.maximum(almond(e[0], e[1]), -(e[2] - .002)); f = ss(f, cut, .0032); f = np.maximum(f, -(r - RE + .0015))
    f = f + .0012 * np.exp(-((almond(e[0], e[1]) - .0065) / .0016) ** 2) * (e[1] > .004) * smooth(.012, .02, e[2])  # the fold above the lid
    # Ears: a bowl, a rim that curls round it, and a lobe.
    E = turn(turn((S[0] - .1575, y + .012, z + .018), 'y', .42), 'x', -.12); ear = ell(E, (.004, .002, 0), (.0125, .041, .027)); ear = su(ear, ell(E, (.002, -.034, .006), (.01, .0125, .012)), .012)
    a = np.arctan2(E[1] - .003, E[2]); R = np.sqrt((E[1] - .003) ** 2 / (.0375 ** 2) + E[2] ** 2 / (.0245 ** 2)); rim = np.sqrt(((R - 1) * .028) ** 2 + (E[0] - .0125) ** 2) - .0056; rim = np.where((a > -1.2) | (a < -2.3), rim, rim + .006); ear = su(ear, rim, .005)
    ear = ss(ear, ell(E, (.0165, .0, .0015), (.0095, .025, .0145)), .007); ear = su(ear, rod(E, (.009, .018, -.002), (.0105, -.014, -.0085), .0045, .0055), .006); ear = su(ear, ball(E, (.0105, -.006, .0175), .006), .006); f = su(f, ear, .013)
    f = su(f, rod(P, (0, -.1, -.022), (0, -.2, -.02), .054, .05), .05)  # neck
    return f


def lash(s):
    """The dark line on the edge of the upper lid."""
    x = np.linspace(-.97, 1.04, 30); u = np.clip(1 - np.abs(x - .06) ** 2.3, 0, 1); y = .0232 * u ** .62 + .0025 * x + .0004; X = x * .0375; R = RE + .0036; z = np.sqrt(np.maximum(R * R - X * X - y * y, 0)); p = np.stack([s * (EYE[0] + X), EYE[1] + y, EYE[2] + z], 1); w = .0021 * np.sin(np.linspace(.35, 2.75, 30)) + .0004
    return tubes(p, w, A(.075, .037, .02), KIND['skin'], 6)


# ---------- Body ----------
def arm(L):
    x, y, z = L; f = path(L, [(0, 0, 0), (0, -.07, .002), (0, -.145, 0)], [.04, .0365, .032], .02); f = su(f, path(L, [(0, -.145, 0), (.002, -.185, .001), (0, -.275, .003)], [.0325, .0335, .0225]), .02); f = su(f, ball(L, (0, -.146, -.016), .02), .02)
    f = su(f, ell(L, (-.002, -.308, .003), (.0165, .032, .0275)), .02); f = su(f, ell(L, (-.0085, -.3, .021), (.0125, .02, .0125)), .012)  # palm, and the ball of the thumb
    g = None
    for i in range(4):  # four fingers, curled a little
        a = (.0225 - i * .0155); r = [.0083, .0086, .0083, .0073][i]; l = [.021, .0235, .022, .0175][i]; w = a * .98; k = path(L, [(.0, -.328, a), (.0015, -.336 - l, w), (-.006, -.336 - l * 1.85, w), (-.0145, -.336 - l * 2.35, w * .98)], [r, r, r * .94, r * .84], .004); k = su(k, ball(L, (.0065, -.332, a), r * .7), .006); g = k if g is None else np.minimum(g, k)
    f = su(f, g, .009); return su(f, path(L, [(-.008, -.29, .022), (-.0125, -.313, .041), (-.0165, -.334, .0475), (-.0185, -.346, .047)], [.0115, .0098, .009, .0078], .004), .008)


def leg(L):
    f = path(L, [(0, 0, 0), (0, -.12, .004), (0, -.235, .004)], [.07, .064, .049], .02); f = su(f, path(L, [(0, -.235, .004), (.001, -.3, -.007), (0, -.4, -.004), (0, -.46, -.004)], [.048, .0475, .034, .033], .02), .03); return su(f, ell(L, (0, -.238, .036), (.026, .029, .02)), .03)


def trunk(P):
    f = ell(P, (0, .245, -.002), (.118, .125, .083)); f = su(f, ell(P, (0, .085, .004), (.108, .12, .086)), .06); f = su(f, ell(P, (0, -.045, -.004), (.122, .085, .096)), .05); f = su(f, rod((np.abs(P[0]), P[1], P[2]), (.03, .355, -.012), (.1, .325, -.006), .032, .038), .04); return su(f, rod(P, (0, .34, -.02), (0, .46, -.026), .056, .056), .04)


def body(P, grow=0.0):
    S = (np.abs(P[0]), P[1], P[2]); f = trunk(P); f = su(f, arm(limb(S, SH, ARM, 1)), .035); return su(f, leg(limb(S, HIP, LEG, 1)), .02) - grow


def noise_folds(P, f, seed, a):
    return a * wave(P, f, seed)


def limb_both(P, fn, pivot, a):
    return fn(limb((np.abs(P[0]), P[1], P[2]), pivot, a, 1))


def shirt_solid(P):
    x, y, z = P; S = (np.abs(x), y, z); f = ell(P, (0, .245, -.002), (.13, .13, .094)); f = su(f, ell(P, (0, .06, .004), (.139, .19, .108)), .07); f = su(f, rod(S, (.03, .355, -.012), (.1, .327, -.006), .036, .046), .04); f = su(f, rod(P, (0, .3, -.018), (0, .42, -.026), .07, .068), .03)
    L = limb(S, SH, ARM, 1); f = su(f, path(L, [(0, .01, 0), (0, -.06, 0), (0, -.135, 0)], [.05, .051, .055]), .035); t = -L[1]
    # Folds: across the inside of the arm, from the armpit to the front, and loose cloth above the belt.
    arm_ = smooth(.03, .07, t) * smooth(.085, .06, np.sqrt(L[0] ** 2 + L[2] ** 2)); low = smooth(.2, .02, y); f = f - .0028 * arm_ * np.sin(t * 150 + np.arctan2(L[2], L[0]) * 2 + 1.5 * wave(P, 22, 2)) - .0034 * low * (1 - arm_) * wave((x, y * .45, z), 70, 5) - .0022 * wave((x * 1.0, y * .6, z), 45, 9) * (1 - low)
    a = np.arctan2(x, z); return f - .003 * smooth(-.02, -.09, y) * np.sin(a * 11 + wave(P, 20, 3) * 2)


def shirt(P):
    x, y, z = P; S = (np.abs(x), y, z); f = shirt_solid(P); L = limb(S, SH, ARM, 1); front = smooth(.02, .05, z)
    X = np.abs(x) - .064; pk = smooth(.0275, .0245, np.abs(X)) * smooth(.2, .203, y + np.abs(X) * .12) * smooth(.258, .255, y); fl = smooth(.0295, .0265, np.abs(X)) * smooth(.24, .2425, y + .012 * (1 - np.abs(X) / .028)) * smooth(.262, .259, y)
    f = f - front * (.0035 * pk + .003 * fl + .0024 * smooth(.0125, .0105, np.abs(x - .004)) * (y > .0))  # pockets, flaps and the button band
    cuff = smooth(.099, .102, -L[1]) * (L[0] > -.08); f = f - .0055 * cuff  # turned-up sleeves
    f = np.maximum(f, np.where(L[0] > -.08, -L[1] - .134, -9)); f = np.maximum(f, -.085 - .012 * np.sin(np.arctan2(x, z) * 3 + 1) - y); f = np.maximum(f, y - .378)
    gap = np.where(z > 0, (.105 - y) * .36 - np.abs(x - .004), -9); f = np.maximum(f, gap); return np.maximum(f, -(shirt_solid(P) + .006))


def shorts_solid(P):
    S = (np.abs(P[0]), P[1], P[2]); L = limb(S, HIP, LEG, 1); f = ell(P, (0, -.03, -.004), (.133, .1, .106)); g = path(L, [(.002, .02, 0), (.006, -.09, .002), (.009, -.2, .002)], [.077, .083, .09]); f = su(f, g, .02)
    return f - .0032 * wave((P[0], P[1] * .5, P[2]), 55, 21) - .002 * smooth(.05, .0, np.abs(L[1] + .02)) * np.sin(L[0] * 120 + P[1] * 90)


def shorts(P):
    S = (np.abs(P[0]), P[1], P[2]); L = limb(S, HIP, LEG, 1); f = shorts_solid(P); t = -L[1]; f = f - .0055 * smooth(.145, .1475, t) * (P[1] < -.08)
    a = np.arctan2(L[2], L[0]); W = np.abs(a) * .085; pk = smooth(.034, .031, W) * smooth(.142, .139, t) * smooth(.077, .08, t); fl = smooth(.036, .033, W) * smooth(.099 - W * .12 + .004, .096 - W * .12 + .004, t) * smooth(.071, .074, t); f = f - .009 * pk * (L[0] > 0) - .0045 * fl * (L[0] > 0)
    f = f + .0022 * np.exp(-((L[0] - .0) / .0025) ** 2) * (P[1] < .02) * (np.abs(P[0]) > .02) * 0
    f = np.maximum(f, np.where(P[1] < -.08, t - .172, -9)); f = np.maximum(f, P[1] - .022); return np.maximum(f, -(shorts_solid(P) + .006))


def boot(F):
    """The boot in the frame of the foot: the ankle is 0, the ground is at -.055."""
    x, y, z = F; xx = x - .006 * smooth(0, .1, z); G = (xx, y, z); f = rod(G, (-.0075, .075, -.006), (0, -.004, -.006), .045, .042); f = su(f, ell(G, (0, -.022, .042), (.045, .036, .088)), .045); f = su(f, ell(G, (0, -.02, .088), (.047, .032, .043)), .02); f = su(f, ell(G, (0, -.02, -.022), (.041, .034, .036)), .02)
    f = f - .0018 * smooth(.03, .06, z + y) * smooth(.085, .06, z) * np.sin((z - y * .7) * 260) - .003 * smooth(.052, .056, y) - .0026 * smooth(.09, .093, z + np.abs(xx) * .25)
    f = f + .0035 * smooth(.011, .008, np.abs(xx)) * smooth(-.012, 0, y) * smooth(.018, .03, z); f = np.maximum(f, y - .082 + .01 * smooth(.0, .04, z)); return np.maximum(np.maximum(f, -.04 - y), -(np.maximum(rod(G, (-.012, .12, -.006), (-.003, .03, -.006), .039, .036), .03 - y)))


def sole(F):
    x, y, z = F; xx = x - .006 * smooth(0, .1, z); w = lerp(.044, .053, smooth(-.02, .08, z)) * .98; q = np.sqrt((xx / w) ** 2 + np.maximum(np.abs(z - .034) - .053, 0) ** 2 / .046 ** 2) - 1; f = q * .046; a = np.arctan2(xx, z - .034)
    f = f - .0016 * np.sign(np.sin(a * 26)) * (y < -.047); f = np.maximum(f, np.abs(y + .0465) - .0085); return np.maximum(f, -np.maximum(.004 - np.abs(z - .008) + .003, y + .049))


def sock(F):
    x, y, z = F; a = np.arctan2(x, z); f = rod(F, (-.002, .02, -.006), (-.0102, .102, -.005), .038, .041); f = su(f, ring(F, (-.0102, .102, -.005), .039, .0085), .008); f = f - .0011 * np.cos(a * 26); return np.maximum(f, -rod(F, (-.009, .09, -.005), (-.02, .2, -.005), .033, .033))


def scarf(P):
    x, y, z = P; q = (x, y - .372 + .02 * smooth(-.02, .1, z), z + .012); a = np.arctan2(q[0], q[2]); r = np.sqrt(q[0] ** 2 + (q[2] * .98) ** 2); b = np.arctan2(q[1], r - .083); w = .0045 * np.sin(b * 3 + a * 3 + .8 * np.sin(a * 2)) + .003 * np.sin(b * 5 - a * 4 + 1)
    f = np.sqrt(((r - .083) / 1.0) ** 2 + (q[1] / 1.15) ** 2) - .0275 - w - .004 * smooth(.0, .08, z)
    # The folded point over the chest
    d = shirt_solid(P); v = (.352 - y) / .15; h = .088 * np.power(np.clip(1 - v, 0, 1), .85); c = .01 * v; k = np.abs(x - c) - h; lay = np.abs(d - .0105 - .006 * smooth(1, 0, v) - .0042 * np.sin((x - c) / (h + .012) * 5.2 + v * 3)) - .0042; p = np.maximum(np.maximum(lay, k * .8), np.maximum(y - .37, .015 - z)); return su(f, p, .012)


def belt(P):
    f = ell(P, (0, -.03, -.004), (.1375, .1085, .1105)); f = np.maximum(f, -(f + .012)); return np.maximum(f - .0, np.abs(P[1] - .006) - .0125)


BONES = ['hips', 'chest'] + [f'{n}{s}' for s in 'LR' for n in ('arm', 'fore', 'hand')] + [f'{n}{s}' for s in 'LR' for n in ('thigh', 'shin', 'foot', 'toe')]
FOOT = [unlimb(A(0, -.46, 0), HIP, LEG, s) for s in (-1, 1)]


def weights(p, part=''):
    """Which bones move each point. L is the side with x below 0."""
    w = np.zeros((len(p), len(BONES)), np.float32); P = tuple(p.T); S = (np.abs(P[0]), P[1], P[2]); La, Ll = limb(S, SH, ARM, 1), limb(S, HIP, LEG, 1); side = (P[0] > 0).astype(int); n = np.arange(len(p)); core = ell(P, (0, .2, 0), (.105, .2, .085))
    wa = np.zeros(len(p)); wl = np.zeros(len(p))
    if part in ('', 'arm', 'shirt'): wa = smooth(-.05, .045, -La[1]) * smooth(-.028, .03, core - (np.sqrt(La[0] ** 2 + La[2] ** 2) - .05)) if part != 'arm' else np.ones(len(p))
    if part in ('', 'leg', 'shorts', 'boot'): wl = smooth(-.03, .07, -Ll[1]) * (smooth(.0, .045, S[0]) if part != 'boot' else 1) if part != 'leg' else np.ones(len(p))
    b = (1 - wa) * (1 - wl); c = smooth(-.01, .17, P[1]); w[:, 0] = b * (1 - c); w[:, 1] = b * c
    t = -La[1]; e = smooth(UPPER - .035, UPPER + .035, t); h = smooth(.262, .295, t); o = 2 + side * 3; w[n, o] += wa * (1 - e); w[n, o + 1] += wa * e * (1 - h); w[n, o + 2] += wa * e * h
    t = -Ll[1]; e = smooth(THIGH - .045, THIGH + .045, t); h = smooth(.415, .455, t); toe = smooth(.045, .075, P[2]) * (P[1] < -.47); o = 8 + side * 4
    if part == 'boot': e = np.ones(len(p)); h = smooth(.045, -.005, P[1] - FOOT[0][1])
    w[n, o] += wl * (1 - e); w[n, o + 1] += wl * e * (1 - h); w[n, o + 2] += wl * e * h * (1 - toe); w[n, o + 3] += wl * e * h * toe; return w / w.sum(1, keepdims=True)


SHIRT, VEST, SHORTS, LEATHER, DARK, CAP, SOLE, SOCK, SCARF, SCARF2, GOLD, CORD, TAN = A(.2, .215, .066), A(.5, .45, .33), A(.2, .1, .045), A(.25, .11, .05), A(.13, .058, .03), A(.33, .16, .07), A(.42, .28, .13), A(.5, .46, .37), A(.72, .33, .035), A(.46, .17, .015), A(.75, .47, .13), A(.6, .36, .12), A(.6, .37, .12)


def add(l, x, part): x.w = weights(x.p, part); l.append(x); return x


def on(t, x, y, lift=0.0, s=1):
    p, n = cast(t, (x, y, .4 * s), (0, 0, -s)); return p + n * lift, n


def stitch(l, pts, part, col=A(.42, .4, .17), step=.0085, r=.00095):
    pts = np.array(pts); seg = np.linalg.norm(np.diff(pts, axis=0), axis=1); d = np.r_[0, np.cumsum(seg)]; at = lambda q: np.stack([np.interp(q, d, pts[:, i]) for i in range(3)], -1)
    for a in np.arange(0, d[-1], step): add(l, tubes(at(np.array([a, a + step * .6])), r, col, KIND['cloth'], 4), part)


def flip(x, s):
    """A mirrored part needs its triangles turned round."""
    if s < 0: x.t = x.t[:, ::-1]
    return x


def build_body():
    l = []; print('arms')
    for s in (-1, 1):
        x = from_shape(Shape(arm, (-.06, -.42, -.06), (.06, .06, .08), .0018, 5200, lambda p: p[:, 1] < -.095), SKIN); x.p = unlimb(x.p, SH, ARM, s); x.n = unlimb(x.n, (0, 0, 0), ARM, s); add(l, flip(x, s), 'arm')
        for i in range(4):
            r = [.0083, .0086, .0083, .0073][i] * .84; ln = [.021, .0235, .022, .0175][i]; w = (.0225 - i * .0155) * .98 * .98; c = (-.0145 + r * .75, -.336 - ln * 2.35, w); q = from_shape(Shape(lambda P: ell(turn(P, 'z', -.55, c), c, (.0022, .0058, .0052)), (-.03, -.42, w - .01), (.01, -.33, w + .01), .0009, 90), A(.86, .58, .46)); q.p = unlimb(q.p, SH, ARM, s); q.n = unlimb(q.n, (0, 0, 0), ARM, s); add(l, flip(q, s), 'arm')
        x = from_shape(Shape(leg, (-.09, -.44, -.09), (.09, .06, .09), .003, 1800, lambda p: (p[:, 1] < -.13) & (p[:, 1] > -.41)), SKIN); x.p = unlimb(x.p, HIP, LEG, s); x.n = unlimb(x.n, (0, 0, 0), LEG, s); add(l, flip(x, s), 'leg')
    print('clothes'); sh = Shape(shirt, (-.29, -.12, -.13), (.29, .39, .14), .0024, 15000)
    def green(p):
        x, y, z = p.T; L = limb((np.abs(x), y, z), SH, ARM, 1); inside = shirt_solid((x, y, z)) < -.0035; c = SHIRT * (1 + .14 * wave((x, y, z), 26, 4))[:, None]; cu = (-L[1] > .1005) & (L[0] > -.08); c[cu] = A(.4, .37, .2) * .9; c[inside] = SHIRT * .55; return c
    x = add(l, from_shape(sh, green, KIND['shirt']), 'shirt'); T = tree(sh.p, sh.q)
    add(l, from_shape(Shape(lambda P: np.maximum(np.maximum(shirt_solid(P) + .0105, y_(P) - .2), np.maximum(.02 - P[2], np.abs(P[0]) - .07)), (-.12, -.02, -.01), (.12, .21, .14), .005, 500), VEST, KIND['cloth']), 'shirt')
    sr = Shape(shorts, (-.21, -.25, -.13), (.21, .04, .13), .0024, 9000)
    def brown(p):
        x, y, z = p.T; L = limb((np.abs(x), y, z), HIP, LEG, 1); c = SHORTS * (1 + .16 * wave((x, y, z), 24, 14))[:, None]; c[(-L[1] > .1465) & (y < -.1)] = SHORTS * 1.55; return c
    add(l, from_shape(sr, brown, KIND['cloth']), 'shorts'); add(l, from_shape(Shape(belt, (-.16, -.02, -.13), (.16, .035, .13), .0025, 1500), LEATHER, KIND['leather']), 'shorts')
    sc = Shape(scarf, (-.13, .17, -.125), (.13, .43, .15), .0022, 8000); add(l, from_shape(sc, lambda p: lerp(SCARF2, SCARF, (.5 + .5 * wave((p[:, 0], p[:, 1], p[:, 2]), 60, 8))[:, None] * .6 + .4), KIND['scarf']), 'shirt'); C = tree(np.r_[sh.p, sc.p], np.r_[sh.q, sc.q + len(sh.p)])
    # Buttons, stitches, the buckle and the shell on its cord
    for y in (.145, .195, .118): c, n = on(T, .004, y, .0015); add(l, from_shape(Shape(lambda P: np.maximum(np.sqrt((P[0] - c[0]) ** 2 + (P[1] - c[1]) ** 2) - .0068, np.abs(P[2] - c[2]) - .0022), tuple(c - .009), tuple(c + .009), .0012, 90), GOLD * .6, KIND['metal']), 'shirt')
    for s in (-1, 1):
        q = lambda a, b: on(T, s * .064 + a, b, .0004)[0]; stitch(l, [q(-.022, .236), q(-.022, .207), q(0, .2055), q(.022, .207), q(.022, .236)], 'shirt'); c, n = on(T, s * .064, .237, .001); add(l, from_shape(Shape(lambda P: ball(P, c, .0048), tuple(c - .007), tuple(c + .007), .0012, 60), GOLD * .65, KIND['metal']), 'shirt')
        stitch(l, [on(T, .004 + s * .008, y, .0004)[0] for y in np.linspace(.22, .115, 9)], 'shirt')
    b = lambda a, c: A(a, .006 + c, .1125); w = lambda *q: add(l, tubes([b(*v) for v in q], .0036, GOLD, KIND['metal'], 7, len(q) > 2), 'shorts'); w((-.019, -.017), (.019, -.017), (.019, .017), (-.019, .017)); w((-.019, 0), (.016, 0))
    for s in (-1, 1): add(l, tubes([on(C, .004 + s * a, y, .003)[0] for a, y in ((.06, .33), (.045, .29), (.028, .25), (.013, .215), (.002, .2))], .0021, LEATHER, KIND['leather'], 5), 'shirt')
    c, n = on(C, .004, .178, .006); a = np.linspace(0, 1, 60); th = a * 6.283 * 2.6 + 1.6; r = .0195 * (1 - a) ** 1.05; pts = np.stack([c[0] + np.cos(th) * r, c[1] + np.sin(th) * r, c[2] + a * .003], 1); add(l, tubes(pts, .0078 * (1 - a * .82) * (1 - .1 * (np.arange(60) % 2)), np.repeat(np.where((np.arange(60) % 2 == 0)[:, None], A(.74, .62, .43), A(.5, .4, .27)), 7, 0).tolist() + [[.74, .62, .43]] * 2, KIND['leather'], 7), 'shirt')
    print('boots')
    for i, s in enumerate((-1, 1)):
        o = FOOT[i]; m = lambda x: (setattr(x, 'p', x.p * A(s, 1, 1) + o), setattr(x, 'n', x.n * A(s, 1, 1)), flip(x, s), add(l, x, 'boot'))
        bt = Shape(boot, (-.07, -.05, -.07), (.07, .1, .15), .0021, 5000); bl = lambda p: np.where(((p[:, 1] > .053) | ((np.abs(p[:, 0]) < .012) & (p[:, 1] > -.012) & (p[:, 2] > .015)))[:, None], DARK, np.where((p[:, 2] + np.abs(p[:, 0]) * .25 > .0915)[:, None], CAP, LEATHER)); m(from_shape(bt, bl, KIND['leather'])); m(from_shape(Shape(sole, (-.065, -.06, -.075), (.07, -.035, .145), .0022, 1500), SOLE, KIND['leather'])); m(from_shape(Shape(sock, (-.065, .015, -.065), (.055, .12, .055), .0018, 3500), SOCK, KIND['wool'])); K = tree(bt.p, bt.q)
        e = [[cast(K, (k * .0155, *q), (0, *d))[0] for k in (-1, 1)] for q, d in (((.052, .3), (0, -1)), ((.034, .3), (0, -1)), ((.016, .3), (0, -1)), ((.2, .056), (-1, 0)), ((.2, .07), (-1, 0)))]; up = A(0, .003, .003)
        for j in range(4):
            for k in (0, 1): a, c = e[j][k], e[j + 1][1 - k]; m(tubes([a + up * .3, (a + c) / 2 + up * 1.4, c + up * .3], .0026, CORD, KIND['wool'], 5))
        for k in (-1, 1):
            t = np.linspace(0, 6.283, 15)[:-1]; m(tubes(np.stack([k * (.0155 - .0145 * np.cos(t)), .05 + .009 * np.sin(t) - .004, e[0][0][2] + .008 + 0 * t], 1), .0023, CORD, KIND['wool'], 5, True)); m(tubes([(0, .048, e[0][0][2] + .007), (k * .012, .034, e[0][0][2] + .011), (k * .018, .018, e[0][0][2] + .012)], .0023, CORD, KIND['wool'], 5))
    return l


y_ = lambda P: P[1]


def eyebrow(s, T):
    """Short hairs that follow the brow."""
    r = np.random.default_rng(5); l = []
    for i in range(60):
        u = i / 59; x = lerp(.027, .092, u); y = .055 + (i % 3 - 1) * .0026 * (1 - u * .6) + math.sin(u * 2.6) * .0085 - u * .004; a = lerp(.5, -.35, u) + r.uniform(-.12, .12); L = r.uniform(.012, .018); q = []
        for t in (0, .5, 1): p, n = cast(T, (s * (x + math.cos(a) * L * t), y + math.sin(a) * L * t * .6, .4), (0, 0, -1)); q.append(p + n * (.0002 + .0014 * t))
        l.append(tubes(q, [.0017, .0014, .0004], A(.27, .145, .06) * r.uniform(.7, 1.2), 2, 5))
    return join(l)


def build_head():
    print('head'); h = Shape(head, (-.235, -.255, -.215), (.235, .215, .225), .0021, 24000, lambda p: p[:, 1] < .14); x = from_shape(h, SKIN); T = tree(h.p, h.q); return [x, *(lash(s) for s in (-1, 1)), *(eyebrow(s, T) for s in (-1, 1))]


if __name__ == '__main__':
    reset(); H, B = build_head(), build_body(); n = len(H) + len(B)
    if '--quick' not in sys.argv:
        print('shade'); up = A(0, .562, .005); hm = [Part(x.p * .93 + up, x.t, x.n, x.c) for x in H]; j = join(B); shade([hm[0], j], 40, .16); H[0].ao = hm[0].ao; save('boy', {'body': j, 'face': H[0], 'hair': join(H[1:])}); B = [j]
    if LOOK:
        V = []; up = A(0, .562, .005)
        for x in H: y = Part(x.p * .93 + up, x.t, x.n, x.c); y.ao = x.ao; V.append(y)
        for s in (-1, 1): c = (s * EYE[0], EYE[1], EYE[2]); e = from_shape(Shape(lambda P: ball(P, c, RE), (c[0] - .04, -.04, .085), (c[0] + .04, .04, .17), .002), lambda p: np.where((np.hypot(p[:, 0] - c[0], p[:, 1] - .001) < .02)[:, None], A(.12, .05, .02), A(.85, .83, .8))); e.p = e.p * .98 + up; V.append(e)
        f = sys.argv[sys.argv.index('--look') + 1]; picture(f, V + B, [((.5, .3, 2.3), (0, .12, 0), 58), ((-.5, .3, -2.3), (0, .12, 0), 58), ((.3, .6, 1.3), (0, .58, 0), 95), ((1.3, .58, .1), (0, .58, 0), 95), ((.25, .25, .9), (0, .17, 0), 80), ((.5, -.2, .8), (.1, -.35, 0), 80)], (560, 720))
