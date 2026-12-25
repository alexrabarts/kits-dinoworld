// Moves a saved game to another place. An iPad keeps the game on the Home Screen apart from the one in Safari, so a player who adds the icon later would start again.
// The game becomes one line of text that the player copies on one side and pastes on the other. Nothing goes to a server.
const HEAD = 'KITS-DINOWORLD:', KEYS = ['v', 'xp', 'zapped', 'rode', 'device', 'called', 'tech', 'lasers', 'goal', 'eggs', 'friends', 'fed', 'kinds', 'more', 'kids', 'clock'];
export function toText(d) { return HEAD + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(d)))); }
// The text can come from anywhere, so only the known parts of a game are taken, and the caller checks them again.
export function fromText(s) {
  try {
    const m = String(s).slice(0, 2e4).replace(/\s+/g, '').match(/KITS-DINOWORLD:([\w+/=]+)/); if (!m) return null; const d = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0)))); if (!d || typeof d !== 'object') return null;
    for (const [k, max] of [['xp', 1e5], ['goal', 99], ['zapped', 1e4]]) if (!Number.isInteger(d[k]) || d[k] < 0 || d[k] > max) return null; return Object.fromEntries(KEYS.filter((k) => k in d).map((k) => [k, d[k]]));
  } catch { return null; } }
