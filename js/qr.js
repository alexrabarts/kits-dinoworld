// Draws a QR code, so a friend can join a game with the camera of a tablet or a phone.
// Bytes only, correction level M, sizes 1 to 6: up to 106 characters. That is enough for a link, and needs no library.
const SPEC = [[10, 1, 16], [16, 1, 28], [26, 1, 44], [18, 2, 32], [24, 2, 43], [16, 4, 27]]; // for each size: check bytes per block, blocks, data bytes per block
const EXP = new Uint8Array(510), LOG = new Uint8Array(256); for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x = x << 1 ^ (x & 128 ? 0x11d : 0); }
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
const MASK = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => ((y >> 1) + (x / 3 | 0)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];

function check(data, n) { // Reed-Solomon check bytes
  let g = [1]; for (let i = 0; i < n; i++) { const h = [...g, 0]; g.forEach((v, j) => { h[j + 1] ^= mul(v, EXP[i]); }); g = h; }
  const r = [...data, ...new Array(n).fill(0)]; for (let i = 0; i < data.length; i++) { const f = r[i]; if (f) for (let j = 0; j <= n; j++) r[i + j] ^= mul(g[j], f); } return r.slice(data.length);
}

function cost(m) { // how hard a pattern is to read: the mask with the lowest cost wins
  const n = m.length, at = (x, y, t) => (t ? m[x][y] : m[y][x]); let c = 0, dark = 0;
  for (const t of [0, 1]) for (let y = 0; y < n; y++) { let run = 0, last = -1, s = ''; for (let x = 0; x < n; x++) { const v = at(x, y, t); s += v; if (v === last) { run++; if (run === 5) c += 3; else if (run > 5) c++; } else { run = 1; last = v; } } for (let i = 0; i + 11 <= n; i++) { const q = s.slice(i, i + 11); if (q === '10111010000' || q === '00001011101') c += 40; } }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { dark += m[y][x]; if (x && y && m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) c += 3; }
  return c + Math.floor(Math.abs(dark * 20 / (n * n) - 10)) * 10;
}

export function qr(text) { // rows of 0 and 1, where 1 is dark
  const bytes = [...new TextEncoder().encode(text)], v = SPEC.findIndex(([, b, d]) => b * d >= bytes.length + 2) + 1; if (!v) throw new RangeError('too long for a QR code');
  const [ec, blocks, size] = SPEC[v - 1], n = 17 + v * 4, bits = []; const put = (x, k) => { for (let i = k - 1; i >= 0; i--) bits.push(x >> i & 1); };
  put(4, 4); put(bytes.length, 8); for (const b of bytes) put(b, 8); put(0, 4);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2)); for (let i = 0; data.length < blocks * size; i++) data.push(i % 2 ? 17 : 236);
  const D = Array.from({ length: blocks }, (_, i) => data.slice(i * size, i * size + size)), C = D.map((d) => check(d, ec)), out = []; for (let i = 0; i < size; i++) for (const d of D) out.push(d[i]); for (let i = 0; i < ec; i++) for (const c of C) out.push(c[i]);
  const m = Array.from({ length: n }, () => new Array(n).fill(null)), set = (x, y, k) => { if (x >= 0 && y >= 0 && x < n && y < n) m[y][x] = +k; };
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); set(cx + x, cy + y, d !== 2 && d !== 4); } // three corner squares
  if (v > 1) for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(n - 7 + x, n - 7 + y, Math.max(Math.abs(x), Math.abs(y)) !== 1); // the small square
  for (let i = 8; i < n - 8; i++) { set(i, 6, i % 2 === 0); set(6, i, i % 2 === 0); }
  const format = (k) => { let r = k; for (let i = 0; i < 10; i++) r = r << 1 ^ (r >> 9) * 0x537; const f = (k << 10 | r) ^ 0x5412, b = (i) => f >> i & 1; // level M is 00, so the format is the mask number only
    for (let i = 0; i < 6; i++) set(8, i, b(i)); set(8, 7, b(6)); set(8, 8, b(7)); set(7, 8, b(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, b(i)); for (let i = 0; i < 8; i++) set(n - 1 - i, 8, b(i)); for (let i = 8; i < 15; i++) set(8, n - 15 + i, b(i)); set(8, n - 8, 1); };
  format(0); const free = []; for (let r = n - 1, up = true; r > 0; r -= 2, up = !up) { if (r === 6) r--; for (let i = 0; i < n; i++) for (const x of [r, r - 1]) { const y = up ? n - 1 - i : i; if (m[y][x] === null) free.push([x, y]); } }
  let best, low = Infinity; for (let k = 0; k < 8; k++) { free.forEach(([x, y], i) => { m[y][x] = ((out[i >> 3] ?? 0) >> 7 - i % 8 & 1) ^ (MASK[k](x, y) === 0 ? 1 : 0); }); format(k); const c = cost(m); if (c < low) { low = c; best = m.map((r) => [...r]); } } return best;
}

export function drawQR(canvas, text) { // dark on light with a clear edge of 4 squares, which readers need
  const m = qr(text), n = m.length + 8, s = 12, c = canvas.getContext('2d'); canvas.width = canvas.height = n * s; c.fillStyle = '#fff'; c.fillRect(0, 0, n * s, n * s); c.fillStyle = '#241208'; m.forEach((r, y) => r.forEach((d, x) => { if (d) c.fillRect((x + 4) * s, (y + 4) * s, s, s); }));
}
