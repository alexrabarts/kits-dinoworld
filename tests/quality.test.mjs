// The graphics levels, run against made-up devices. Run: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { Quality, QualityLadder, Sharpness } from '../js/quality.js';

const TOP = Quality.LEVELS.length - 1, FULL = Quality.index('full');
// Play `secs` seconds. frame(level, share, t) gives the time of a frame, and work() the part of the processor in it.
function play({ start = FULL, secs = 60, frame, work = () => 4, ladder, sharp = new Sharpness(), from = 0 }) {
  const seen = []; sharp.setRange(Quality.SHARPNESS.floorShare, 1); ladder ||= new QualityLadder({ start, now: from, apply: (l, i, why) => { seen.push([i, why]); sharp.setRange(why === 'fixed' ? 1 : Quality.SHARPNESS.floorShare, 1); sharp.hold(); } });
  let now = from; while (now < from + secs * 1000) { const ms = frame(ladder.level, sharp.share, now); now += ms; if (!ladder.isFixed && now >= ladder.graceUntil) sharp.sample(ms, work(ladder.level), now); ladder.sample(ms, work(ladder.level), now, 0, sharp); }
  return { ladder, sharp, seen, now }; }

test('every level is valid, and a lower one never has more', () => {
  for (const l of Quality.LEVELS) assert.deepEqual(Quality.problems(l), []); assert.ok(Quality.problems({ ...Quality.LEVELS[0], msaa: 3 }).length);
  for (let i = 1; i <= TOP; i++) for (const [k, f] of Object.entries(Quality.FIELDS)) { const a = Quality.LEVELS[i - 1][k], b = Quality.LEVELS[i][k]; if (f.better === 'more') assert.ok(a <= b, k); if (f.better === 'less') assert.ok(a >= b, k); }
  for (const p of Quality.PRESETS) assert.ok(!p.level || Quality.index(p.level) >= 0); for (const r of Quality.START) assert.ok(Quality.index(r.level) >= 0); });
test('the first level fits the device', () => {
  const at = (d) => Quality.LEVELS[Quality.startLevel(d)].id; assert.equal(at({ touch: true, shortSide: 390, cores: 6, memory: null }), 'medium'); assert.equal(at({ touch: true, shortSide: 360, cores: 4, memory: 2 }), 'low');
  assert.equal(at({ touch: true, shortSide: 820, cores: 8, memory: null }), 'high'); assert.equal(at({ touch: false, shortSide: 1080, cores: 2, memory: 8 }), 'medium'); assert.equal(at({ touch: false, shortSide: 1080, cores: 8, memory: 8 }), 'full'); });
test('a graphics chip a little too slow gives up sharpness and no level', () => { const { ladder, sharp } = play({ frame: (l, s) => Math.max(16.7, 24 * s * s) }); assert.equal(ladder.level, FULL); assert.ok(sharp.share < .95 && sharp.share >= .7); });
test('a very slow device goes down to the lowest level and stays there', () => { const { ladder } = play({ secs: 90, frame: () => 60 }); assert.equal(ladder.level, 0); });
test('a slow processor goes down the ladder until it is fast enough', () => { const t = [16, 16.7, 20, 27, 34, 40]; const { ladder } = play({ secs: 90, frame: (l) => t[l], work: (l) => t[l] * .9 }); assert.equal(ladder.level, 2); });
test('a fast device climbs, but not when its processor is busy', () => { assert.equal(play({ start: 2, frame: () => 16.7 }).ladder.level, TOP); assert.equal(play({ start: 2, frame: () => 16.7, work: () => 13 }).ladder.level, 2); });
test('a level that is just too slow is not tried again and again', () => { const { ladder } = play({ start: 3, secs: 300, frame: (l) => (l > 3 ? 40 : 16.7), work: (l) => (l > 3 ? 38 : 5) }); assert.ok(ladder.changes.filter((c) => c.to > c.from).length <= 4); });
test('one long frame now and then changes nothing', () => { let n = 0; const { ladder, sharp } = play({ start: TOP, frame: () => (++n % 200 ? 16.7 : 300) }); assert.equal(ladder.level, TOP); assert.ok(sharp.share > .9); });
test('the choice of the player holds, and Auto goes on from it', () => { const a = play({ secs: 5, frame: () => 16.7 }); a.ladder.fix('low', a.now); play({ ...a, from: a.now, secs: 30, frame: () => 16.7 }); assert.equal(a.ladder.level, 1); a.ladder.release(a.now + 3e4); assert.equal(a.ladder.level, 1); assert.equal(a.ladder.isFixed, false); });
test('the level that held is where the next visit starts', () => {
  const m = {}, s = { getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; Quality.keep(s, 'gl', 1e6, 1); assert.equal(Quality.recall(s, 'gl', 1.1e6, 4), 1); assert.equal(Quality.recall(s, 'gl', 2e6, 4), 4); assert.equal(Quality.recall(s, 'gpu', 1e6, 4), 4); assert.equal(Quality.recall(null, 'gl', 1e6, 4), 4); });
test('WebGPU keeps the samples of the first level', () => { assert.equal(Quality.withDear(0, 4).msaa, 4); assert.equal(Quality.withDear(5, 0).msaa, 0); assert.equal(Quality.withDear(0, 4).plants, Quality.LEVELS[0].plants); });
