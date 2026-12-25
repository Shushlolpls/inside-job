import { rnd, pick, shuffle, chance } from '../util.mjs';
// Values index into the mask art in public/art.js
const F = { hat: [[1, 'a top hat'], [2, 'horns'], [3, 'a crown'], [4, 'long hair']], mouth: [[0, 'a stitched mouth'], [1, 'a grin'], [2, 'a frown'], [3, 'an open mouth']], cloak: [[0, 'a red cloak'], [2, 'a green cloak'], [3, 'a purple cloak'], [4, 'a blue cloak']] };
const K = Object.keys(F);
export default {
  id: 'forgery', name: 'Spot the real one', time: 60, max: 0, sabotage: 'Rig the count', soft: true,
  brief: { rest: 'Six portraits, one is real. Everyone has a different clue. Compare them, then all pick.' },
  setup(J, ps) {
    let best = null;
    for (let t = 0; t < 300 && best?.left !== 1; t++) {
      const seen = new Set(), items = [];
      while (items.length < 6) { const it = Object.fromEntries(K.map(k => [k, rnd(4)])); const s = K.map(k => it[k]).join(); if (!seen.has(s)) { seen.add(s); items.push(it); } }
      const real = rnd(6), clues = ps.map((_, i) => { const k = K[i % 3], a = items[real][k], b = pick([0, 1, 2, 3].filter(v => v !== a)); return { k, v: shuffle([a, b]) }; });
      const left = items.filter(it => clues.every(c => c.v.includes(it[c.k]))).length;
      if (!best || left < best.left) best = { items, real, clues, left };
    }
    J.items = best.items; J.real = best.real; J.picks = {}; J.weight = {};
    const order = shuffle(best.clues);
    J.clues = Object.fromEntries(ps.map((p, i) => [p, `It has ${order[i].v.map(v => F[order[i].k][v][1]).join(' or ')}.`]));
  },
  act(J, pid, m, api) {
    if (!Number.isInteger(m.i) || m.i < 0 || m.i > 5) return;
    J.picks[pid] = m.i; if (api.active().every(p => p in J.picks)) this.timeout(J, api);
  },
  timeout(J, api) {
    const c = Array(6).fill(0); for (const p in J.picks) c[J.picks[p]] += J.weight[p] || 1;
    const top = Math.max(...c), w = c.indexOf(top);
    if (!top) return api.fail('Nobody picked a portrait.');
    if (c.filter(v => v === top).length > 1) return api.fail('A tied vote. You panicked and took none.');
    w === J.real ? api.win('That’s the real one.') : api.fail('You stole a forgery.');
  },
  sab(J, pid) { J.weight[pid] = 3; },
  view: (J, pid, evil) => ({ items: J.items.map(it => ({ hat: F.hat[it.hat][0], mouth: F.mouth[it.mouth][0], cloak: F.cloak[it.cloak][0] })), clue: J.clues[pid], pick: J.picks[pid] ?? null, picked: Object.keys(J.picks), real: evil || J.result ? J.real : null }),
  bot(J, pid, api, evil) {
    api.say(pid, evil && chance(.5) ? 'It has ' + pick(F[pick(K)])[1] + '.' : J.clues[pid]);
    if (!(pid in J.picks) && Date.now() - J.t0 > 12000 && chance(.4)) this.act(J, pid, { i: evil ? (J.real + 1 + rnd(5)) % 6 : chance(.8) ? J.real : rnd(6) }, api);
  },
};
