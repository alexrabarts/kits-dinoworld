"""Builds the face of the second player. Run: just model girl

She has the body and the clothes of the hero, so this file holds only her head: a slimmer jaw, long lashes and thin brows. outfit.js makes the ringlets.
"""
import sys, pathlib; sys.path.insert(0, str(pathlib.Path(__file__).parent))
import boy
from boy import *

BROW = A(.17, .08, .034)


def head(P):
    """The head of the hero with a narrower jaw and a softer brow."""
    x, y, z = P; low = smooth(-.03, -.125, y) * smooth(-.165, -.14, y); s = np.abs(x); f = boy.head((np.sign(x) * (np.where(s > .15, .15 + (s - .15) * 2.6, s)) * (1 + .1 * low), y, z))  # the ears lie flat under the hair
    f = f + .0022 * np.exp(-((s - .05) / .035) ** 2 - ((y - .05) / .016) ** 2) * smooth(.08, .12, z)  # brow
    return f - .0022 * np.exp(-((s - .075) / .026) ** 2 - ((y + .05) / .024) ** 2) * smooth(.05, .09, z)  # cheeks


def lashes(s):
    """A darker edge on the upper lid, and single lashes that get longer towards the ear."""
    l = [lash(s)]; R = RE + .0036
    for i, x in enumerate(np.linspace(-.62, 1.0, 16)):
        u = max(1 - abs(x - .06) ** 2.3, 0); y = .0232 * u ** .62 + .0025 * x + .0008; X = x * .0375; z = math.sqrt(max(R * R - X * X - y * y, 0)); k = smooth(-.6, 1, x); L = .006 + .0075 * k; a = A(X, y, z); out = A(.15 + .75 * k, .1, 1 - .3 * k); out /= np.linalg.norm(out); q = []
        for t in (0, .35, .7, 1): p = a + out * L * t + A(0, 1, 0) * L * .6 * t * t; q.append((s * (EYE[0] + p[0]), EYE[1] + p[1], EYE[2] + p[2]))
        l.append(tubes(q, [.0015, .0012, .0008, .0002], A(.05, .024, .013), KIND['skin'], 5))
    return join(l)


def eyebrow(s, T):
    r = np.random.default_rng(8); l = []
    for i in range(54):
        u = i / 53; x = lerp(.03, .092, u); y = .059 + (i % 2 - .5) * .003 * (1 - u * .7) + math.sin(u * 2.4) * .011 - u * .005; a = lerp(.55, -.45, u) + r.uniform(-.08, .08); L = r.uniform(.011, .015); q = []
        for t in (0, .5, 1): p, n = cast(T, (s * (x + math.cos(a) * L * t), y + math.sin(a) * L * t * .6, .4), (0, 0, -1)); q.append(p + n * (.0002 + .001 * t))
        l.append(tubes(q, [.0012, .001, .0003], BROW * r.uniform(.8, 1.2), 2, 5))
    return join(l)


if __name__ == '__main__':
    reset(); h = Shape(head, (-.235, -.255, -.215), (.235, .215, .225), .0021, 24000, lambda p: p[:, 1] < .14); f = from_shape(h, SKIN); T = tree(h.p, h.q); shade([f], 40, .16); save('girl', {'face': f, 'hair': join([*(lashes(s) for s in (-1, 1)), *(eyebrow(s, T) for s in (-1, 1))])})
