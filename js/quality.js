// Graphics levels. The game picks a level for the device, then the frame time moves it: this is "Auto". The player can also fix one.
// The idea, the rules and most of the code come from the game Twisty. There is no DOM and no three.js here, so tests/quality.test.mjs can run it.
//
// Two things move. Sharpness goes first: it changes how many pixels are drawn, many times and in steps too small to see.
// The ladder follows when that is not enough: one level down takes away the effects that cost the most.
//
// A level, each setting checked by FIELDS:
//   pixelRatio   the most pixels of the screen to one CSS pixel
//   shadowMap    the size of the sun's shadow picture. shadowEvery: it is drawn again after this many frames
//   msaa         samples for smooth edges, 0 for none
//   bloom        the glow round bright things
//   rays         light shafts and soft shade in corners: drawn at one part in this many of the screen, 0 for none
//   plants       the share of the grass and the low leaves
//   meadow       the share of the outer grass, from 14 to 60 m
//   reach        how far away plants and trees are drawn, as a share of the full distance
export const Quality = {
    // Lowest first. `full` is the game as it was before the levels
    LEVELS: [
        { id: 'lowest', pixelRatio: 0.75, shadowMap: 512, shadowEvery: 4, msaa: 0, bloom: false, rays: 0, plants: 0.3, meadow: 0, reach: 0.6 },
        { id: 'low', pixelRatio: 0.9, shadowMap: 1024, shadowEvery: 3, msaa: 0, bloom: true, rays: 0, plants: 0.5, meadow: 0, reach: 0.7 },
        { id: 'medium', pixelRatio: 1.1, shadowMap: 1024, shadowEvery: 2, msaa: 4, bloom: true, rays: 4, plants: 0.7, meadow: 0, reach: 0.85 },
        { id: 'high', pixelRatio: 1.3, shadowMap: 1536, shadowEvery: 2, msaa: 4, bloom: true, rays: 2, plants: 1, meadow: 0.6, reach: 1 },
        { id: 'full', pixelRatio: 1.6, shadowMap: 2048, shadowEvery: 2, msaa: 4, bloom: true, rays: 2, plants: 1, meadow: 1, reach: 1 },
        { id: 'ultra', pixelRatio: 2, shadowMap: 2048, shadowEvery: 1, msaa: 4, bloom: true, rays: 2, plants: 1, meadow: 1, reach: 1 }
    ],
    // What the player can choose. Auto has no level: the frame time chooses
    PRESETS: [{ id: 'auto', label: 'Auto' }, { id: 'low', label: 'Low', level: 'low' }, { id: 'medium', label: 'Medium', level: 'medium' }, { id: 'high', label: 'High', level: 'ultra' }],
    // `better`: a lower level never has a better value than a higher one
    FIELDS: {
        pixelRatio: { min: 0.5, max: 2, better: 'more' }, shadowMap: { values: [512, 1024, 1536, 2048], better: 'more' }, shadowEvery: { values: [1, 2, 3, 4], better: 'less' },
        msaa: { values: [0, 4], better: 'more' }, bloom: { type: 'boolean', better: 'more' }, rays: { values: [0, 2, 4] }, plants: { min: 0.1, max: 1, better: 'more' }, meadow: { min: 0, max: 1, better: 'more' }, reach: { min: 0.4, max: 1, better: 'more' }
    },

    // The frame time rules, in milliseconds. A frame is the time between two animation frames (what the player sees);
    // its work is the time from the frame's start to the end of its draw call (the CPU side, which a screen at its
    // refresh rate hides). The ladder reads a window of windowMs at a time, by its median frame:
    //   down   the median over downMs for downWindows windows running: one level down
    //   up     the median at the budget (within upSlack) with its work under upWorkShare of the budget, for upWindows
    //          windows running: one level up. Up is slow and down is quick: a dropped frame costs more than a
    //          sharper one gains
    //   grace  nothing is read for changeGraceMs after a level changes (a new level compiles and settles), nor for
    //          spikeGraceMs after a frame over pauseMs or a hold (a pause). A frame over spikeMs, or
    //          one that built more than buildMs of the world, stays in its window: the median shrugs off the odd one,
    //          so a phone that stalls often still steps down. A frame that built is left out of the median, and a
    //          window that held either never counts toward a step up
    //   retry  a level that fails within retryMs of a step up to it is blocked from the next step up for blockMs,
    //          twice as long at each failure up to blockMaxMs: a level that is just too slow is never tried in a loop
    RULES: {
        budgetMs: 1000 / 60,
        downMs: 1000 / 48,
        upSlack: 1.1,
        upWorkShare: 0.6,
        windowMs: 1000,
        downWindows: 2,
        upWindows: 5,
        changeGraceMs: 1500,
        spikeMs: 100,
        pauseMs: 1000,
        spikeGraceMs: 2000,
        buildMs: 6,
        retryMs: 10000,
        blockMs: 60000,
        blockMaxMs: 480000
    },

    // The sharpness (class Sharpness): the share of the canvas's pixels a side the frame is drawn at. It moves many times
    // for each step of the ladder, as a change of it needs no shader, and a step of it is too small to see. In windows of windowMs of steady frames:
    //   down    lateShare of the frames over the ladder's downMs: `down` times the share; a median over hardMs: `hard`
    //   up      cleanWindows windows running with no late frame: `up` times the share. An up that is late again within
    //           failMs goes back, and that share is not tried again for retryMs, twice as long each time to retryMaxMs
    //   floor   the least it goes to: floorShare of the level's own pixel ratio, and never under leastRatio
    //   stuck   it helps only where the graphics card is what is slow. With the frame's own work over workShare of it,
    //           or a fall to helpShare that did not take helpMs off the median, the share goes back to what it was and
    //           rests for restMs: the ladder takes over, whose plants and draws are the processor's
    SHARPNESS: {
        windowMs: 250, leastFrames: 6, lateShare: 0.25, down: 0.94, hard: 0.85, hardMs: 30,
        cleanWindows: 4, up: 1.03, failMs: 1500, retryMs: 5000, retryMaxMs: 40000,
        floorShare: 0.7, leastRatio: 0.5, workShare: 0.8, helpShare: 0.86, helpMs: 1, restMs: 20000
    },
    // The time the glow, the light shafts and the plants take to come or go (s)
    FADE_S: 0.5,

    // The first row that fits the device gives its first level. touch: a tablet or a phone. maxShortSide: of the screen, in
    // CSS pixels. maxCores: 0 or unknown counts as few. maxMemory: in GB, where the browser says
    START: [
        { touch: true, maxShortSide: 500, maxCores: 4, level: 'low' },
        { touch: true, maxShortSide: 500, level: 'medium' },
        { touch: true, maxMemory: 3, level: 'medium' },
        { touch: true, level: 'high' },
        { maxCores: 2, level: 'medium' },
        { maxMemory: 2, level: 'medium' },
        { level: 'full' }
    ],

    // The device as the start rows read it, from a window (or anything with the same fields)
    device(win) {
        const nav = (win && win.navigator) || {};
        const screen = (win && win.screen) || {};
        const width = Number(screen.width || (win && win.innerWidth) || 0);
        const height = Number(screen.height || (win && win.innerHeight) || 0);
        let touch = Number(nav.maxTouchPoints || 0) > 0;
        if (!touch && win && typeof win.matchMedia === 'function') {
            try {
                touch = !!win.matchMedia('(pointer: coarse)').matches;
            } catch (error) {
                console.warn('Quality: the pointer query failed:', error);
            }
        }
        return {
            touch,
            shortSide: Math.min(width, height),
            longSide: Math.max(width, height),
            dpr: Number((win && win.devicePixelRatio) || 1),
            cores: Number(nav.hardwareConcurrency || 0),
            memory: nav.deviceMemory === undefined ? null : Number(nav.deviceMemory)
        };
    },

    // The level that suited this machine is kept, and the next page starts there: otherwise the first seconds of
    // every visit are the way down. It is kept once it has held for KEEP_MS, for each renderer, with the pixels of
    // the screen: over PIXELS_LIKE times as many or as few, and the device's own start level counts again
    KEPT: 'dino-quality-level',
    KEEP_MS: 20000,
    PIXELS_LIKE: 1.3,
    readKept(storage) {
        try {
            const kept = JSON.parse((storage && storage.getItem(Quality.KEPT)) || '{}');
            return kept && typeof kept === 'object' ? kept : {};
        } catch (error) {
            console.warn('Quality: the kept level is not read:', error);
            return {};
        }
    },
    recall(storage, renderer, pixels, start) {
        const kept = Quality.readKept(storage)[renderer], at = kept ? Quality.LEVELS.findIndex(l => l.id === kept.level) : -1;
        if (at < 0 || !(kept.pixels > 0) || !(pixels > 0)) return start;
        return Math.max(kept.pixels / pixels, pixels / kept.pixels) <= Quality.PIXELS_LIKE ? at : start;
    },
    keep(storage, renderer, pixels, index) {
        try {
            storage.setItem(Quality.KEPT, JSON.stringify({ ...Quality.readKept(storage), [renderer]: { level: Quality.LEVELS[index].id, pixels } }));
        } catch (error) {
            console.warn('Quality: the level is not kept:', error);
        }
    },

    startLevel(device, rows = Quality.START) {
        const d = device || {};
        for (const row of rows) {
            if (row.touch !== undefined && !!d.touch !== row.touch) continue;
            if (row.maxShortSide !== undefined && !(d.shortSide > 0 && d.shortSide <= row.maxShortSide)) continue;
            if (row.minDpr !== undefined && !(d.dpr >= row.minDpr)) continue;
            if (row.maxCores !== undefined && d.cores > row.maxCores) continue;
            if (row.maxMemory !== undefined && !(d.memory !== null && d.memory !== undefined && d.memory <= row.maxMemory)) continue;
            return Quality.index(row.level);
        }
        return Quality.LEVELS.length - 1;
    },

    // The index of a level id, or of a number in range; -1 for neither
    index(level) {
        if (Number.isInteger(level)) return level >= 0 && level < Quality.LEVELS.length ? level : -1;
        return Quality.LEVELS.findIndex(l => l.id === level);
    },

    // The problems of one level as a list of text, empty for a valid set of settings
    problems(level) {
        const out = [];
        if (!level || typeof level.id !== 'string') out.push('a level needs an id');
        for (const [name, rule] of Object.entries(Quality.FIELDS)) {
            const value = level ? level[name] : undefined;
            if (rule.type === 'boolean') {
                if (typeof value !== 'boolean') out.push(`${name} is not true or false`);
            } else if (rule.values) {
                if (!rule.values.includes(value)) out.push(`${name} ${value} is not one of ${rule.values.join(', ')}`);
            } else if (!(typeof value === 'number' && value >= rule.min && value <= rule.max)) {
                out.push(`${name} ${value} is not in ${rule.min} to ${rule.max}`);
            }
        }
        for (const name of Object.keys(level || {})) {
            if (name !== 'id' && !Quality.FIELDS[name]) out.push(`${name} is not a setting`);
        }
        return out;
    },

    // WebGPU builds the shaders for one number of samples, and a change of it breaks the ones that read the depth. So the
    // first level of a visit gives the samples, and they stay until the page loads again
    DEAR: ['msaa'],
    withDear(index, held) {
        const level = { ...Quality.LEVELS[index] };
        for (const key of Quality.DEAR) level[key] = Quality.LEVELS[held][key];
        return level;
    }
};

// The ladder: the level in force, by the frame time unless a caller fixed one. `apply(level, index, reason)` is called
// at once with the start level and again at every change; it is the only effect the ladder has
export class QualityLadder {
    constructor({ start = Quality.LEVELS.length - 1, apply = () => {}, levels = Quality.LEVELS, rules = Quality.RULES, now = 0 } = {}) {
        this.levels = levels;
        this.rules = rules;
        this.apply = apply;
        this.auto = Math.max(0, Math.min(levels.length - 1, start));
        this.fixed = null;
        this.graceUntil = now + rules.changeGraceMs;
        this.lastUpAt = -Infinity;
        // A level's blocks: index -> { until, strikes }
        this.blocks = new Map();
        this.changes = [];
        this.clearWindow();
        this.over = 0;
        this.good = 0;
        this.apply(levels[this.level], this.level, 'start');
    }

    get level() {
        return this.fixed === null ? this.auto : this.fixed;
    }

    get isFixed() {
        return this.fixed !== null;
    }

    clearWindow(at = null) {
        this.window = { start: at, frames: [], work: [] };
    }

    // The ladder holds still until `now + ms`: nothing read in that time counts
    hold(now, ms = this.rules.spikeGraceMs) {
        this.graceUntil = Math.max(this.graceUntil, now + ms);
        this.clearWindow();
        this.over = 0;
        this.good = 0;
    }

    // A caller fixes a level (an index or an id): the frame time no longer moves it
    fix(level, now = 0) {
        const index = typeof level === 'number' ? level : this.levels.findIndex(l => l.id === level);
        if (!(index >= 0 && index < this.levels.length)) throw new Error(`Quality: no level ${level}`);
        const before = this.level;
        this.fixed = index;
        if (index !== before) this.apply(this.levels[index], index, 'fixed');
        this.hold(now, this.rules.changeGraceMs);
        return index;
    }

    // Back to the frame time ("Auto"), from the level last fixed, so a release changes nothing at once
    release(now = 0) {
        if (this.fixed === null) return this.auto;
        this.auto = this.fixed;
        this.fixed = null;
        this.hold(now, this.rules.changeGraceMs);
        return this.auto;
    }

    // One frame: `frameMs` since the last frame, `workMs` its CPU work (null when not known), at `now`. Returns
    // 'down' or 'up' when the level changed, else null. `buildMs` is the time the frame spent building the world.
    // `sharp` is the sharpness (Sharpness): the level goes down only where that has no more to give, and up only from
    // its top
    sample(frameMs, workMs, now, buildMs = 0, sharp = null) {
        const r = this.rules;
        if (!(frameMs > 0)) return null;
        if (frameMs > r.pauseMs) {
            this.hold(now, r.spikeGraceMs);
            return null;
        }
        if (this.fixed !== null || now < this.graceUntil) return null;
        const w = this.window;
        if (w.start === null) w.start = now;
        const built = buildMs > r.buildMs;
        if (built || frameMs > r.spikeMs) w.odd = true;
        if (!built) {
            w.frames.push(frameMs);
            if (Number.isFinite(workMs)) w.work.push(workMs);
        }
        if (now - w.start < r.windowMs) return null;
        if (!w.frames.length) {
            this.clearWindow(now);
            return null;
        }
        const median = list => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
        const frame = median(w.frames);
        const work = w.work.length ? median(w.work) : null;
        const odd = w.odd;
        this.clearWindow(now);
        if (frame > r.downMs) {
            this.good = 0;
            if (sharp && !sharp.spent(now)) {
                this.over = 0;
                return null;
            }
            this.over++;
            if (this.over >= r.downWindows && this.auto > 0) return this.step(-1, now);
        } else if (odd) {
            // A window with a hitch or a build says little about the steady frame: it neither counts up nor resets
        } else if ((!sharp || sharp.full) && frame <= r.budgetMs * r.upSlack && (work === null || work <= r.budgetMs * r.upWorkShare)) {
            this.good++;
            this.over = 0;
            const blocked = this.blocks.get(this.auto + 1);
            if (this.good >= r.upWindows && this.auto < this.levels.length - 1 && !(blocked && now < blocked.until)) return this.step(1, now);
        } else {
            // Between the budget and the step down: the level holds
            this.over = 0;
            this.good = 0;
        }
        return null;
    }

    step(by, now) {
        const r = this.rules;
        const from = this.auto;
        if (by < 0 && now - this.lastUpAt < r.retryMs) {
            const block = this.blocks.get(from) || { until: 0, strikes: 0 };
            block.until = now + Math.min(r.blockMaxMs, r.blockMs * 2 ** block.strikes);
            block.strikes++;
            this.blocks.set(from, block);
        }
        this.auto = from + by;
        if (by > 0) this.lastUpAt = now;
        this.over = 0;
        this.good = 0;
        this.hold(now, r.changeGraceMs);
        this.changes.push({ at: now, from, to: this.auto });
        this.apply(this.levels[this.auto], this.auto, by < 0 ? 'down' : 'up');
        return by < 0 ? 'down' : 'up';
    }
}

// The share of the canvas's pixels a side a frame is drawn at, by the frame time (Quality.SHARPNESS)
export class Sharpness {
    constructor({ rules = Quality.SHARPNESS, lateMs = Quality.RULES.downMs } = {}) {
        this.rules = rules;
        this.lateMs = lateMs;
        this.share = 1;
        this.setRange(1, 1);
        this.reset();
    }

    // The least and the most share of the level in force. The share is held to the most at once; under the least it
    // climbs from where it is, so a change of level never jumps the picture up
    setRange(floor, ceiling) {
        this.floor = Math.min(floor, ceiling);
        this.ceiling = ceiling;
        this.share = Math.min(this.share, ceiling);
    }

    reset() {
        this.clearWindow();
        this.clean = 0;
        this.fall = null;
        this.raised = null;
        this.block = null;
        this.restUntil = -Infinity;
    }

    clearWindow(at = null) {
        this.window = { start: at, frames: [], work: [] };
    }

    // Whether a slower frame is the ladder's to answer: no share left to give, or none that helps
    spent(now) {
        return this.share <= this.floor * 1.001 || now < this.restUntil;
    }

    get full() {
        return this.share >= this.ceiling * 0.999;
    }

    // A pause, a cut or a change of level: what was being read says nothing about what comes
    hold() {
        this.clearWindow();
        this.clean = 0;
        this.fall = null;
        this.raised = null;
    }

    // One frame, as QualityLadder.sample reads it. Returns whether the share changed
    sample(frameMs, workMs, now, buildMs = 0) {
        const r = this.rules, w = this.window;
        if (!(frameMs > 0) || frameMs > Quality.RULES.pauseMs || buildMs > Quality.RULES.buildMs) return false;
        if (w.start === null) w.start = now;
        w.frames.push(frameMs);
        if (Number.isFinite(workMs)) w.work.push(workMs);
        if (now - w.start < r.windowMs || w.frames.length < r.leastFrames) return false;
        const middle = list => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
        const frame = middle(w.frames), work = w.work.length ? middle(w.work) : null;
        const late = w.frames.filter(ms => ms > this.lateMs).length;
        this.clearWindow(now);
        if (now < this.restUntil) return false;
        const before = this.share;
        if (late >= w.frames.length * r.lateShare) this.down(frame, work, now);
        else if (late === 0) this.up(now);
        else this.clean = 0;
        return this.share !== before;
    }

    down(frame, work, now) {
        const r = this.rules;
        this.clean = 0;
        if (this.raised && now - this.raised.at < r.failMs) {
            const waits = this.block && this.block.share <= this.raised.to * 1.001 ? Math.min(r.retryMaxMs, this.block.ms * 2) : r.retryMs;
            this.block = { share: this.raised.to, ms: waits, until: now + waits };
            this.share = this.raised.from;
            this.raised = null;
            return;
        }
        this.raised = null;
        if (!this.fall) this.fall = { share: this.share, frame };
        const helpless = this.share <= this.fall.share * r.helpShare && frame > this.fall.frame - r.helpMs;
        if (helpless || (work !== null && work > frame * r.workShare)) {
            this.share = this.fall.share;
            this.fall = null;
            this.restUntil = now + r.restMs;
            return;
        }
        this.share = Math.max(Math.min(this.floor, this.share), this.share * (frame > r.hardMs ? r.hard : r.down));
    }

    up(now) {
        const r = this.rules;
        this.fall = null;
        if (this.raised && now - this.raised.at >= r.failMs) {
            if (this.block && this.raised.to >= this.block.share) this.block = null;
            this.raised = null;
        }
        if (this.full || ++this.clean < r.cleanWindows) return;
        const to = Math.min(this.ceiling, this.share * r.up);
        this.clean = 0;
        if (this.block && now < this.block.until && to >= this.block.share * 0.999) return;
        this.raised = { from: this.share, to, at: now };
        this.share = to;
    }
}
