// Trap Makers rules of movement. Runs on phones and on the server, so it uses plain arithmetic only and gives the same result on both.
export const W = 12, H = 8, SAFE = 2, HZ = 60, LOOP = 120;
export const PARTS = {
  '#': { name: 'Floor', cost: 0 }, '^': { name: 'Spikes', cost: 1 }, 'O': { name: 'Saw', cost: 2 }, 'F': { name: 'Flame', cost: 2 },
  'C': { name: 'Crumble', cost: 1 }, 'S': { name: 'Spring', cost: 1 }, 'I': { name: 'Ice', cost: 1 }, 'D': { name: 'Darts', cost: 2 } };
// House rules the loser can add. They stack. phys: changes movement, so ready-made sections are proven under every mix.
export const RULES = {
  moon: { name: 'Low gravity', text: 'Everyone floats.', phys: { g: 22 } }, ice: { name: 'Ice floors', text: 'Every floor is slippery.', phys: { ice: true } },
  rush: { name: 'Double espresso', text: 'Everyone runs faster.', phys: { spd: 6.6 } }, pogo: { name: 'Pogo legs', text: 'Nobody can stop jumping.', phys: { pogo: true } },
  dark: { name: 'Lights out', text: 'You only see what’s near you.' }, swap: { name: 'Wrong way', text: 'Left and right are swapped.' }, flip: { name: 'Upside down', text: 'The whole screen is flipped.' } };
export const mix = rules => Object.assign({}, ...rules.map(r => RULES[r].phys || {}));
export const physKey = rules => rules.filter(r => RULES[r].phys).sort().join('+') || 'none';
const SOLID = '#CSFID', BW = .6, BH = .84;
export const cost = g => [...g].reduce((n, c) => n + (PARTS[c]?.cost || 0), 0);
export const blank = () => '.'.repeat(W * (H - 1)) + '#'.repeat(W);
export const safeCol = x => x < SAFE || x >= W - SAFE;
export function validGrid(g, hand, budget) {
  if (typeof g !== 'string' || g.length !== W * H) return false;
  for (let i = 0; i < g.length; i++) { const x = i % W, y = i / W | 0, c = g[i]; if (safeCol(x) ? c !== (y === H - 1 ? '#' : '.') : c !== '.' && c !== '#' && !hand.includes(c)) return false; }
  return cost(g) <= budget;
}
export function world(grids) {
  const cols = grids.length * W, cell = (x, y) => y < 0 || y >= H ? '.' : x < 0 ? '#' : x >= cols ? (y === H - 1 ? '#' : '.') : grids[x / W | 0][y * W + x % W], w = { cols, cell, grids, spikes: [], saws: [], flames: [], darts: [] };
  for (let x = 0; x < cols; x++) for (let y = 0; y < H; y++) {
    const c = cell(x, y), sec = x / W | 0;
    if (c === '^') w.spikes.push([x, y]); if (c === 'O') w.saws.push([x, y]); if (c === 'F') w.flames.push([x, y]);
    if (c === 'D') { let r = 0; while (x - r - 1 >= sec * W + SAFE && !SOLID.includes(cell(x - r - 1, y))) r++; w.darts.push([x, y, r]); }
  }
  return w;
}
const tri = t => { const p = (t % LOOP) / LOOP; return p < .5 ? p * 2 : 2 - p * 2; };
export const sawY = (y, t) => y + .5 - 2.4 * tri(t);
export const flameOn = t => t % LOOP >= 60;
export const flameWarn = t => t % LOOP >= 42 && t % LOOP < 60;
export const dartX = (d, t) => { const k = (t % LOOP) / HZ * 6; return k < d[2] ? d[0] - k : null; };
export const spawn = (sec, t = 0) => ({ x: sec * W + .5, y: H - 1 - BH, vx: 0, vy: 0, t, on: true, co: 0, buf: 0, held: false, cr: {}, dead: false, face: 1 });
const hit = (s, x0, y0, x1, y1) => s.x + .08 < x1 && s.x + BW - .08 > x0 && s.y + .08 < y1 && s.y + BH > y0;
const mod = (n, m) => n - Math.floor(n / m) * m;
// inp: 1 left, 2 right, 4 jump
export function step(s, inp, w, tw = {}) {
  const ev = {}; s.t++; if (tw.pogo) inp = s.on || s.co ? inp | 4 : inp; if (tw.pogo && s.on) s.held = false;
  const gone = (x, y) => { const k = s.cr[x + ',' + y]; return k !== undefined && s.t - k > 22 && s.t - k < 170; };
  const solid = (x, y) => { const c = w.cell(x, y); return SOLID.includes(c) && !(c === 'C' && gone(x, y)); };
  const dir = (inp & 2 ? 1 : 0) - (inp & 1 ? 1 : 0), spd = tw.spd || 5; if (dir) s.face = dir;
  const acc = (s.on ? (s.slick ? 7 : 60) : 38) / HZ, want = dir * spd;
  s.vx += Math.max(-acc, Math.min(acc, want - s.vx));
  const j = !!(inp & 4); if (j && !s.held) s.buf = 7; else if (s.buf) s.buf--; 
  if (!j && s.held && s.vy < -5 && !s.boing) s.vy = -5; s.held = j;
  if (s.on) s.co = 6; else if (s.co) s.co--;
  if (s.buf && s.co) { s.vy = -12.4; s.buf = s.co = 0; s.on = false; s.boing = false; ev.jump = 1; }
  s.vy = Math.min(16, s.vy + (tw.g || 36) / HZ);
  s.x += s.vx / HZ;
  const y0 = Math.floor(s.y), y1 = Math.floor(s.y + BH - .001);
  if (s.vx > 0) { const cx = Math.floor(s.x + BW); for (let y = y0; y <= y1; y++) if (solid(cx, y)) { s.x = cx - BW - .0001; s.vx = 0; break; } }
  else if (s.vx < 0) { const cx = Math.floor(s.x); for (let y = y0; y <= y1; y++) if (solid(cx, y)) { s.x = cx + 1; s.vx = 0; break; } }
  s.y += s.vy / HZ; s.on = false;
  const a = Math.floor(s.x), b = Math.floor(s.x + BW - .001);
  if (s.vy >= 0) {
    const cy = Math.floor(s.y + BH); let land = false, spring = false, slick = true;
    for (let x = a; x <= b; x++) if (solid(x, cy)) { land = true; const c = w.cell(x, cy); if (c === 'S') spring = true; if (c !== 'I' && !tw.ice) slick = false; if (c === 'C') { const k = x + ',' + cy; if (s.cr[k] === undefined || s.t - s.cr[k] >= 170) s.cr[k] = s.t; } }
    if (land) { s.y = cy - BH; if (spring) { s.vy = -18.5; s.boing = true; ev.spring = 1; } else { s.vy = 0; s.on = true; s.slick = slick; s.boing = false; } }
  } else { const cy = Math.floor(s.y); for (let x = a; x <= b; x++) if (solid(x, cy)) { s.y = cy + 1; s.vy = 0; break; } }
  let d = s.y > H + .5;
  for (const [x, y] of w.spikes) if (hit(s, x + .15, y + .5, x + .85, y + 1)) d = true;
  for (const [x, y] of w.saws) { const c = sawY(y, s.t); if (hit(s, x + .14, c - .36, x + .86, c + .36)) d = true; }
  if (flameOn(s.t)) for (const [x, y] of w.flames) if (hit(s, x + .25, y - 1.9, x + .75, y)) d = true;
  for (const q of w.darts) { const x = dartX(q, s.t); if (x !== null && hit(s, x - .3, q[1] + .38, x + .3, q[1] + .62)) d = true; }
  s.dead = d; return ev;
}
export const secOf = x => Math.floor((x + BW / 2) / W);
// proof: [[input, ticks], ...] from a fresh start. Returns the path if it clears the section.
export function replay(grid, proof, tw) {
  if (!Array.isArray(proof) || proof.length > 700) return null;
  const w = world([grid]), s = spawn(0), path = [[s.x, s.y]]; let n = 0;
  for (const q of proof) { const [i, k] = Array.isArray(q) ? q : []; if (!Number.isInteger(i) || i < 0 || i > 7 || !Number.isInteger(k) || k < 1) return null;
    for (let j = 0; j < k; j++) { if (++n > 5400) return null; step(s, i, w, tw); if (s.dead) return null; if (n % 6 === 0) path.push([+s.x.toFixed(2), +s.y.toFixed(2)]); if (s.x >= W - 1.4 && s.on) return path; } }
  return null;
}
