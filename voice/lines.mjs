// Lists every sentence that the game can say. `--check` makes sure that models/voice.bin holds a recording of each one.
import { readFileSync, readdirSync } from 'node:fs';
import { split, key } from '../js/words.js';

const root = new URL('../', import.meta.url), src = readdirSync(new URL('js/', root)).filter((f) => f.endsWith('.js')).map((f) => readFileSync(new URL(`js/${f}`, root), 'utf8')).join('\n');
const all = (re, s = src) => [...s.matchAll(re)], obj = (n) => Object.fromEntries(all(/(\w+): '([^']*)'/g, src.match(new RegExp(`${n} = \\{([^}]*)\\}`))[1]).map((m) => [m[1], m[2]]));
const kinds = Object.fromEntries(all(/^ {2}(\w+): \{ name: '([^']+)'/gm).map((m) => [m[1], m[2]])), can = obj('CAN'), up = obj('LEVEL_UP');
const out = all(/'([A-Z][^'\n<>{}=;]*[.!?])'/g).map((m) => m[1]); // plain text that ends like a sentence
// Text that the game puts together from parts
for (const [k, n] of Object.entries(kinds)) { out.push(`${n}!`, `${n} is your friend!`, `You need ${n}!`, `Now ride ${n}!`, `Cavemen are throwing spears at the ${n}!`, `You saved the ${n}!`); if (can[k]) out.push(`${n} can ${can[k]}!`, `It can ${can[k]}!`); }
for (let i = 2; i <= all(/\d+/g, src.match(/LEVELS = \[([^\]]*)\]/)[1]).length; i++) out.push(`Level ${i}!`); for (const t of Object.values(up)) out.push(`${t}!`);
for (const [, a, b] of all(/\['([^']*)', '([^']*)'\]/g, src.match(/HELLO = (\[.*\]);/)[1])) out.push(a, `${b}!`);
for (const [, n] of all(/'(\w+)'/g, src.match(/NAMES = \[([^\]]*)\]/)[1])) out.push(`${n}!`);
out.push('Shuvuuia!', 'Anurognathus!', 'Ophthalmosaurus!', 'Hooray!', 'Wow!', 'You run even faster!', 'A baby Kitosaurus!', 'You did it!', 'Look out!', 'Megalodon is your friend!', 'The rest is under the sea!', 'Walk into the water and swim.', 'Hold the down button to dive to the light beam!', 'Hold the down key to dive to the light beam!', 'Dodge it, then feed it!', 'Feed it to make a friend!', 'The ones with flowers are our friends!', 'Zap the ones with red paint!', 'A friend left', '1', '2', '3', '4');
const by = new Map(); for (const t of out) for (const s of split(t)) if (key(s).length > (/\d/.test(s) ? 0 : 1) && !/WebG/.test(s) && !by.has(key(s))) by.set(key(s), s);
if (process.argv.includes('--check')) {
  const b = readFileSync(new URL('models/voice.bin', root)), list = JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0))), no = [...by].filter(([k]) => !(k in list)).map(([, s]) => s);
  if (no.length) { console.error(`No recording for ${no.length} sentences. Run \`just voice\`, then \`just stamp\`:\n${no.join('\n')}`); process.exit(1); }
} else console.log(JSON.stringify([...by]));
