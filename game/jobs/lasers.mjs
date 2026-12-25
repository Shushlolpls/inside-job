import { rnd, pick, shuffle, chance } from '../util.mjs';
const W = 5, H = 6, D = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
export default {
  id: 'lasers', name: 'Carry the goose', time: 75, max: 3, operator: true, sabotage: 'Trip the alarm',
  brief: { op: 'You carry it. You can’t see the live lasers, but the others can. Listen to them.', rest: 'You can see some of the live lasers. Talk the carrier through to the door.' },
  setup(J, ps) {
    let x = rnd(W), y = H - 1; J.start = [x, y];
    const path = new Set([x + ',' + y]);
    while (y > 0) { if (chance(.55)) y--; else { const nx = x + pick([-1, 1]); if (nx < 0 || nx >= W || path.has(nx + ',' + y)) y--; else x = nx; } path.add(x + ',' + y); }
    J.exit = [x, 0]; J.goose = [...J.start]; J.hit = [];
    const free = []; for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) if (!path.has(i + ',' + j)) free.push([i, j]);
    const seers = ps.filter(p => p !== J.op);
    J.traps = shuffle(free).slice(0, 13).map((c, i) => ({ c, who: seers[i % seers.length] }));
  },
  live: (J, x, y) => J.traps.find(t => t.c[0] === x && t.c[1] === y),
  alarm(J, api) { api.strike('Alarm! The goose is back at the start.'); J.goose = [...J.start]; },
  act(J, pid, m, api) {
    if (pid !== J.op || !Object.hasOwn(D, m.dir)) return;
    const x = J.goose[0] + D[m.dir][0], y = J.goose[1] + D[m.dir][1];
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    if (this.live(J, x, y)) { if (!J.hit.some(h => h[0] === x && h[1] === y)) J.hit.push([x, y]); return this.alarm(J, api); }
    J.goose = [x, y];
    if (x === J.exit[0] && y === J.exit[1]) api.win('The goose is out of the door.');
  },
  sab(J, pid, api) { this.alarm(J, api); },
  view: (J, pid) => ({ w: W, h: H, goose: J.goose, exit: J.exit, start: J.start, hit: J.hit, traps: J.traps.filter(t => t.who === pid).map(t => t.c) }),
  bot(J, pid, api, evil) {
    if (pid === J.op) return;
    const bad = Object.entries(D).filter(([, d]) => { const t = this.live(J, J.goose[0] + d[0], J.goose[1] + d[1]); return t && t.who === pid; }).map(e => e[0]);
    if (evil && chance(.25)) return api.say(pid, 'Go ' + pick(Object.keys(D)) + ', it’s clear');
    if (bad.length) api.say(pid, 'Laser! Don’t go ' + bad.join(' or '));
  },
};
