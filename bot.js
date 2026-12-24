// Automated player. In the browser console: await import('/bot.js').then(m => m.run())
const c = (v) => Math.max(-1, Math.min(1, v));
export function attach(g) {
  let n = 0;
  g.bot = (walk) => {
    n++; const h = g.hunter, m = g.mount; let t = h ? h.pos : g.goals[g.goal].at(), i = { x: 0, y: 0, z: g.goal === 6, act: n % 20 === 0 && !!g.target?.go && !(m && g.target.b?.friend) && !(g.target.b?.friend && (g.goal > 6 || g.goal === 5 || g.goal === 4)) };
    if (g.goal === 6 && !m) { i.act = n % 20 === 0; } if (m && g.goal === 3 && n % 20 === 0) i.act = false; if (m && (g.goal > 6 || g.goal === 4 || (g.goal === 5 && t?.y < 0))) i.off = true;
    if (!t) return { ...i, x: .3, y: walk ? .6 : 0 };
    const dx = t.x - g.pos.x, dz = t.z - g.pos.z, dy = t.y - g.pos.y; let e = Math.atan2(dx, dz) - g.yaw; e = Math.atan2(Math.sin(e), Math.cos(e));
    const dodge = h && !h.dizzy; if (dodge) e += h.state === 'lunge' ? 1.5 : .9;
    if (walk && !m) { const a = Math.atan2(dx, dz) + (dodge ? 1.6 : 0) + (n % 400 > 340 ? .9 : 0); return { ...i, wx: Math.sin(a), wz: Math.cos(a), b: n % 90 === 0 }; }
    return { ...i, aim: true, x: c(-e * 2), y: walk ? 1 : c(Math.atan2(dy, Math.hypot(dx, dz)) / .95), b: !!dodge };
  };
}
// Play to the last goal without drawing. Returns the time each goal was reached.
export function run(limit = 1500, until = 9) {
  const g = window.game, log = []; attach(g); g.frozen = true; if (g.mode === 'title') document.getElementById('play').click(); let s = -1, h = g.hearts, hurts = 0, t = 0;
  while (t < limit && g.goal < until) { g.mode = 'play'; g.step(1 / 60); t += 1 / 60; if (g.hearts < h) hurts++; h = g.hearts; if (g.goal * 10 + g.tech !== s) { s = g.goal * 10 + g.tech; log.push({ goal: g.goal, tech: g.tech, at: Math.round(t), hurts, level: g.level, eggs: g.eggs }); } }
  g.frozen = false; g.bot = null; return { log, done: g.goal >= until, t: Math.round(t), hurts, pos: g.pos.toArray().map((v) => +v.toFixed(1)), bad: !g.pos.toArray().every(Number.isFinite) };
}
