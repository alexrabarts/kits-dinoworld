// Lets the game start without the internet.
// The page: the newest one from the internet, or the kept one when there is no answer in 4 seconds.
// Its files: every address holds a version, so a kept file is never out of date.
// A new page replaces the kept one only after all of its files are kept too. Until then the old page and its files stay together.
const NAME = 'kits-dinoworld-1', HOME = new URL('./', self.registration.scope).href, NEXT = `${HOME}?next`;
const FAR = ['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];
const fixed = (u) => (u.origin === location.origin ? u.href.startsWith(HOME) && (u.searchParams.has('v') || /\/icons\/|\.webmanifest$/.test(u.pathname)) : FAR.includes(u.hostname));

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET') return;
  if (r.mode === 'navigate') { if (u.origin + u.pathname === HOME || u.href.split(/[?#]/)[0] === `${HOME}index.html`) e.respondWith(page(e)); return; }
  if (fixed(u)) e.respondWith(file(r));
});

async function page(e) {
  const c = await caches.open(NAME), old = await c.match(HOME), net = fetch(e.request).then(async (r) => { if (r.ok) await c.put(NEXT, r.clone()); return r; });
  e.waitUntil(net.catch(() => {})); if (!old) return net;
  return Promise.race([net.then((r) => (r.ok ? r : old), () => old), new Promise((done) => { setTimeout(done, 4000, old); })]);
}

async function file(r) {
  const c = await caches.open(NAME), hit = await c.match(r.url); if (hit) return hit;
  const a = await fetch(r); if (a.ok) await c.put(r.url, a.clone()); return a;
}

// The page is up and running, and sends the list of the files that it used.
self.addEventListener('message', (e) => { if (Array.isArray(e.data?.keep)) e.waitUntil(keep(e.data.keep)); });
async function keep(list) {
  const c = await caches.open(NAME), page = [await c.match(NEXT), await c.match(HOME), await fetch(HOME).catch(() => null)]; let mine = null;
  const own = list.map((u) => new URL(u)).filter((u) => u.origin === location.origin && u.searchParams.has('v')).map((u) => u.pathname.split('/').pop() + u.search); if (!own.length) return;
  for (const p of page) { if (mine || !p?.ok) continue; const t = await p.clone().text(); if (own.every((v) => t.includes(v))) mine = p; } if (!mine) return; // the page changed in the meantime: the next visit keeps the new one
  const want = new Set(list.filter((u) => fixed(new URL(u)))); for (const f of ['icons/180.png', 'icons/192.png', 'icons/512.png', 'manifest.webmanifest']) want.add(HOME + f);
  await Promise.all([...want].map(async (u) => { if (await c.match(u)) return; const r = await fetch(u, { mode: 'cors', credentials: 'omit' }); if (!r.ok) throw new Error(`${r.status} ${u}`); await c.put(u, r); }));
  await c.put(HOME, new Response(await mine.blob(), { headers: { 'content-type': 'text/html; charset=utf-8' } }));
  for (const k of await c.keys()) if (!want.has(k.url) && k.url !== HOME) await c.delete(k);
}
