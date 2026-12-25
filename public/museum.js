// Blackout's museum. Shared by phones and server. One cell is 2 metres. # wall, P plinth, V hearse, g gold.
export const CELL = 2, MAP = [
  '###################',
  '#.g...#..g..#...g.#',
  '#.....#.....#.....#',
  '#..P...........P..#',
  '#g....#.....#....g#',
  '##.####.....####.##',
  '#.................#',
  '#g...P..VVV..P...g#',
  '#.......VVV.......#',
  '#g...............g#',
  '##.####.....####.##',
  '#g....#.....#....g#',
  '#..P...........P..#',
  '#.....#.....#.....#',
  '#.g...#..g..#...g.#',
  '###################'];
export const MW = MAP[0].length * CELL, MH = MAP.length * CELL, RAD = .45, VAN = { x: 19, z: 16, w: 3, d: 2 };
export const REACH = 2.3, DARK_SEE = 7, SPEED = 5.6, HEAVY = 4.5;
const cells = c => MAP.flatMap((r, z) => [...r].flatMap((k, x) => k === c ? [{ x: (x + .5) * CELL, z: (z + .5) * CELL }] : []));
export const GOLD = cells('g'), PLINTHS = cells('P');
export const cellOf = (x, z) => MAP[Math.floor(z / CELL)]?.[Math.floor(x / CELL)] ?? '#';
export const wall = (x, z) => cellOf(x, z) === '#';
export const solid = (x, z) => '#PV'.includes(cellOf(x, z));
const free = (x, z) => !solid(x - RAD, z - RAD) && !solid(x + RAD, z - RAD) && !solid(x - RAD, z + RAD) && !solid(x + RAD, z + RAD);
export function slide(p, dx, dz) { const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .4)); for (let i = 0; i < n; i++) { if (free(p.x + dx / n, p.z)) p.x += dx / n; if (free(p.x, p.z + dz / n)) p.z += dz / n; } }
export const atVan = (x, z) => Math.abs(x - VAN.x) < VAN.w + 1.6 && Math.abs(z - VAN.z) < VAN.d + 1.6;
export function clear(ax, az, bx, bz) { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / .3); for (let i = 1; i < n; i++) if (solid(ax + (bx - ax) * i / n, az + (bz - az) * i / n)) return false; return true; }
export const spot = (i, n) => { const a = i / n * Math.PI * 2 + .4; return { x: VAN.x + Math.cos(a) * 6.5, z: VAN.z + Math.sin(a) * 3.2 }; };
export function route(ax, az, bx, bz) { // shortest walk through cell centres
  const w = MAP[0].length, k = (x, z) => Math.floor(z / CELL) * w + Math.floor(x / CELL), s = k(ax, az), e = k(bx, bz), from = { [s]: -1 }, q = [s], ok = i => !'#PV'.includes(MAP[i / w | 0]?.[i % w] ?? '#');
  for (let h = 0; h < q.length && !(e in from); h++) { const c = q[h]; for (const d of [1, -1, w, -w, w + 1, w - 1, -w + 1, -w - 1]) { const n = c + d; if (n in from || !ok(n)) continue; const dx = n % w - c % w; if (Math.abs(dx) > 1 || Math.abs(d) > 1 && Math.abs(d) !== w && !(ok(c + dx) && ok(c + d - dx))) continue; from[n] = c; q.push(n); } }
  if (!(e in from)) return []; const out = [{ x: bx, z: bz }]; for (let c = from[e]; c > -1 && c !== s; c = from[c]) out.unshift({ x: (c % w + .5) * CELL, z: ((c / w | 0) + .5) * CELL }); return out;
}
// Named places, so people can say where they were.
export const ROOMS = [['Armoury', 7, 5], ['Crown Room', 19, 5], ['Bone Room', 31, 5], ['West Hall', 7, 16], ['Hearse', 19, 16], ['East Hall', 31, 16], ['Mask Room', 7, 26], ['Crypt', 19, 26], ['Clock Room', 31, 26]];
export const roomOf = (x, z) => ROOMS[(z < 11 ? 0 : z < 21 ? 3 : 6) + (x < 13 ? 0 : x < 25 ? 1 : 2)][0];
export const inRoom = r => r === 'Hearse' ? 'by the hearse' : 'in the ' + r;
