// Cuts spoken text into sentences, and names each one. The recordings are kept one sentence at a time, so a few of them can make many lines.
export const split = (t) => (t.replace(/T\. rex/g, 'T~ rex').match(/[^.!?]+[.!?]*/g) || []).map((s) => s.replace('T~', 'T.').trim()).filter(Boolean);
export const key = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
