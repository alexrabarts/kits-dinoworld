// Automated player. In the browser console: await import('/bot.js').then(m => m.run())
const c = (v) => Math.max(-1, Math.min(1, v));
export function attach(g) {
  let n = 0, still = 0, side = 0, last = { x: 0, z: 0 };
  g.bot = (walk) => {
    if (g.buck.on) { n++; if (n % 14 === 0) g.lag = g.buck.lean; const k = g.lag || 0; return { x: Math.abs(k) > .25 ? -Math.sign(k) : 0, y: 0 }; } // a first ride: push the other way, a little late like a person
    if (g.cliff.on) { n++; return { x: 0, y: 0, hop: g.cliff.play && n % 9 === 0 }; }
    n++; const h = g.hunter, m = g.mount, L = g.lockNow(), T = g.target, food = L && L === g.hunt?.job && m?.key === L.key && g.hunt.state !== 'off'; let t = h ? h.pos : g.way(food ? g.hunt.p : g.now().at()), i = { x: 0, y: 0, z: g.goal === 6, act: n % 20 === 0 && !!g.target?.go && !(m && g.target.b?.friend) && !(g.target.b?.friend && (g.goal > 6 || g.goal === 5 || g.goal === 4)) };
    if (T?.feed && (L ? T.b.key === L.key : [1, 14, 15, 16].includes(g.goal))) return { x: 0, y: 0, z: false, act: n % 4 === 0 }; // stand still and throw: act() waits for the green ring
    if (L) { i.off = !!m && m.key !== L.key; i.act = n % 20 === 0 && !!T?.go && (T.label === L.act || (!m && T.b?.key === L.key)); if (T?.go && T.label === L.act) return { ...i, x: 0, y: 0 }; } else {
    if (g.goal === 6 && !m) { i.act = n % 20 === 0; } if (m && g.goal === 3 && n % 20 === 0) i.act = false; if (m && (g.goal > 6 || g.goal === 4 || (g.goal === 5 && t?.y < 0))) i.off = true;
    const J = g.goal >= 7 && g.goal <= 13; if (J && m) i.off = true; if (J && !m) { i.act = n % 20 === 0 && /star gate/.test(g.target?.label || '') && !!g.target.go; if (g.target?.go && /star gate/.test(g.target.label)) return { ...i, x: 0, y: 0 }; } }
    if (g.goal > 13 && /star gate/.test(T?.label || '')) { const q = g.journey, w = t && [q.g1, q.g2].some((k) => k.p.distanceTo(t) < .1); i.act = !!w && !!T.go && n % 20 === 0; if (w && T.go) return { ...i, x: 0, y: 0 }; } // go through the gate only when the way home needs it
    if (!t) return { ...i, x: .3, y: walk ? .6 : 0 };
    const dx = t.x - g.pos.x, dz = t.z - g.pos.z, dy = t.y - g.pos.y; let e = Math.atan2(dx, dz) - g.yaw; e = Math.atan2(Math.sin(e), Math.cos(e));
    const dodge = h && !h.dizzy; if (dodge) e += h.state === 'lunge' ? 1.5 : .9;
    if (walk && !m) { const a = Math.atan2(dx, dz) + (dodge ? 1.6 : 0) + (n % 400 > 340 ? 2.2 : 0); return { ...i, wx: Math.sin(a), wz: Math.cos(a), b: n % 90 === 0 }; }
    if (food && n % 30 === 0) { still = Math.hypot(g.pos.x - last.x, g.pos.z - last.z) < 1 ? still + 1 : 0; last = { x: g.pos.x, z: g.pos.z }; if (still > 2) { side = 90; still = 0; } } if (side > 0) { side--; e += 1.6; } // against a rock: go round it
    return { ...i, aim: true, x: c(-e * 2), y: walk ? 1 : c(Math.atan2(dy, Math.hypot(dx, dz)) / .95), b: !!dodge };
  };
}
// Play to the last goal without drawing. Returns the time each goal was reached.
export function run(limit = 1500, until = 16) {
  const g = window.game, log = []; attach(g); g.frozen = true; if (g.mode === 'title') document.getElementById('play').click(); let s = -1, h = g.hearts, hurts = 0, t = 0;
  while (t < limit && g.goal < until) { g.mode = 'play'; g.step(1 / 60); t += 1 / 60; if (g.hearts < h) hurts++; h = g.hearts; if (g.goal * 1e6 + g.tech * 1e5 + g.jobs !== s) { s = g.goal * 1e6 + g.tech * 1e5 + g.jobs; log.push({ goal: g.goal, jobs: g.jobs.toString(2), tech: g.tech, at: Math.round(t), hurts, level: g.level, eggs: g.eggs }); } }
  g.frozen = false; g.bot = null; return { log, done: g.goal >= until, t: Math.round(t), hurts, pos: g.pos.toArray().map((v) => +v.toFixed(1)), bad: !g.pos.toArray().every(Number.isFinite) };
}
// Play the finale from a full book: the parade, the ship, the rock storm, the cave, the egg and the ride on the secret friend.
export function finish(limit = 400) {
  const g = window.game, log = []; g.frozen = true; if (g.mode === 'title') document.getElementById('play').click(); let t = 0, s = -1, n = 0, away = 0;
  g.bot = (walk) => { if (g.buck.on) return { x: Math.abs(g.buck.lean) > .25 ? -Math.sign(g.buck.lean) : 0, y: 0 }; n++; const m = g.mount, G = g.goal, gap = Math.hypot(g.robo.pos.x - g.pos.x, g.robo.pos.z - g.pos.z), far = G === 24 && m && (away = gap < 14 ? 1 : gap > 32 ? 0 : away), tgo = !!g.target?.go && !(G === 20 && /mother ship/.test(g.target.label)), act = n % 30 === 0 && tgo, at = far ? { x: g.pos.x * 2 - g.robo.pos.x, y: 14, z: g.pos.z * 2 - g.robo.pos.z } : G === 20 ? g.cave.eggP : g.goals[G].at(); if (!at || (g.careless && G === 23 && g.duel.state === 'tail')) return { x: 0, y: 0, z: true };
    const dx = at.x - g.pos.x, dy = at.y - g.pos.y, dz = at.z - g.pos.z, a = Math.atan2(dx, dz); let e = a - g.yaw; e = Math.atan2(Math.sin(e), Math.cos(e));
    if (!m) { const near = G === 20 && g.pos.z < at.z + 3; return { x: 0, y: .5, wx: near || (tgo && G !== 19) ? 0 : Math.sin(a), wz: near || (tgo && G !== 19) ? 0 : Math.cos(a), act }; }
    return { x: c(-e * 2), y: c(Math.atan2(dy, Math.hypot(dx, dz)) / .95), aim: true, z: G === 18 || G === 19 || G === 23 || G === 24, act: (G === 20 || G === 17) && act, off: (G === 20 && Math.hypot(dx, dz) < 14 && dz < -4) || G === 21 || (G === 22 && m === g.ship), b: G === 23 && g.duel.state === 'tail' && g.duel.lock > .8 && !g.careless }; };
  while (t < limit && !(g.goal === 25 && t - log.at(-1)?.at > 4)) { if (g.mode === 'win') document.getElementById('keep').click(); g.mode = 'play'; g.step(1 / 60); t += 1 / 60; const k = g.parade.on ? 'parade' : g.goal; if (k !== s) { s = k; log.push({ goal: k, at: Math.round(t) }); } }
  g.bot = null; g.frozen = false; return { log, t: Math.round(t), goal: g.goal, mount: g.mount?.o.name, pos: g.pos.toArray().map((v) => +v.toFixed(1)) };
}
// Play the story from a clean start, with a note of each journey step.
export async function story(limit = 1500, clean = true) { const g = window.game, J = g.journey, add = J.add.bind(J), ev = []; J.add = (b, q) => { if ((g.trip | b) !== g.trip) ev.push([b, g.goal, g.mount?.o?.name || 'foot', g.pos.toArray().map(Math.round)]); return add(b, q); }; const r = run(limit); return { ...r, trip: g.trip, ev, w: g.way(g.goals[g.goal].at() || g.pos).toArray(), target: g.target?.label }; }
// Ride one course from its gate. n: 0 land, 1 sea, 2 air. top: false keeps the Fast button free.
export function race(n, key, top = true) { const g = window.game, R = g.race, c = R.list[n], b = g.beasts.find((q) => q.key === key); g.frozen = true; g.goal = Math.max(g.goal, 16); g.level = Math.max(g.level, 9); g.cine = null; g.hunter = null; g.mode = 'play'; b.friend = true; g.buck.add(65535); if (g.mount) document.getElementById('off').click(); g.tp(c.p[0].x, c.p[0].z, n ? c.p[0].y : undefined); b.pos.copy(g.pos); g.bot = () => ({ x: 0, y: 0 }); g.ride(b); g.pos.copy(c.p[0]); b.pos.copy(c.p[0]); g.step(1 / 60); const lab = g.target?.label; R.start(c); let t = 0; const at = [];
  let k = 1; g.bot = () => { const p = R.spot; if (!p) return { x: 0, y: 0 }; const dx = p.x - g.pos.x, dz = p.z - g.pos.z, dy = p.y - g.pos.y; let e = Math.atan2(dx, dz) - g.yaw; e = Math.atan2(Math.sin(e), Math.cos(e)); return { x: Math.max(-1, Math.min(1, -e * 2)), y: n ? Math.max(-1, Math.min(1, Math.atan2(dy, Math.hypot(dx, dz)) / .95)) : 1, aim: !!n, b: top && Math.abs(e) < .5 }; };
  while (R.on && t < 200) { g.step(1 / 60); t += 1 / 60; if (R.i !== k) { k = R.i; at.push(+R.t.toFixed(1)); } } g.bot = null; return { lab, key, best: R.best[n], par: c.par.map((v) => +v.toFixed(1)), len: Math.round(c.len), rings: c.p.length, i: k, stars: R.stars(n), at: at.join(' ') }; }
