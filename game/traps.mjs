// Trap Makers: build a section, prove you can clear it, then everyone races all of them.
import { rnd, pick, shuffle, chance } from './util.mjs';
import { SECTIONS } from './sections.mjs';
import { W, H, HZ, LOOP, RULES, mix, physKey, validGrid, replay, cost, secOf } from '../public/trapsim.js';
const ROUNDS = 4, BUDGET = [5, 7, 9, 11], BOOST = 2, HAND = ['^', 'O', 'F', 'C', 'S', 'I', 'D'], PLACE = [5, 3, 2], CAP = 5;
const SPEED = Number(process.env.GAME_SPEED) || 1, BUILD = 100;
export const traps = {
  min: 2,
  start(r, ids, api) { r.g = { traps: true, ids, round: 0, pts: Object.fromEntries(ids.map(i => [i, 0])), last: null, rules: [], picker: null, offer: [] }; this.build(r, api); },
  build(r, api) {
    const g = r.g; g.round++; g.budget = BUDGET[g.round - 1]; g.saved = {}; g.done = []; g.race = null;
    // Everyone gets a different hand, always with something deadly in it.
    g.hands = Object.fromEntries(g.ids.map(i => { const a = pick(['^', 'O', 'F', 'D']); return [i, [a, ...shuffle(HAND.filter(c => c !== a)).slice(0, 3)]]; }));
    for (const id of api.active()) if (api.bot(id)) { g.saved[id] = this.ready(g); g.done.push(id); }
    api.phase('build', BUILD);
  },
  ready(g, not = []) { const pool = SECTIONS.filter(s => s.lv === Math.min(3, g.round) && !not.includes(s.g)), s = pick(pool.length ? pool : SECTIONS), tw = mix(g.rules); return { grid: s.g, path: replay(s.g, s.proof[physKey(g.rules)], tw) }; },
  startRace(r, api) {
    const g = r.g, secs = []; let used = Object.values(g.saved).map(s => s.grid);
    for (const id of api.active()) secs.push(g.saved[id] ? { by: id, ...g.saved[id] } : { by: null, late: id, ...this.ready(g, used) });
    while (secs.length < 3) { const s = this.ready(g, used); used.push(s.grid); secs.push({ by: null, ...s }); }
    const start = Date.now() + 4500 / SPEED;
    g.race = { secs: shuffle(secs), start, fin: [], deaths: {}, kills: {}, at: {}, pos: {}, dieAt: {}, bots: {} };
    for (const id of api.active()) { g.race.at[id] = 0; if (api.bot(id)) g.race.bots[id] = this.plan(g.race, id); }
    api.phase('race', 4.5 + 25 + 13 * secs.length);
  },
  // A bot follows each section's winning run, sometimes dying partway. Runs start on a trap cycle, so it dodges for real.
  plan(R, id) {
    const ev = []; let t = 40 + rnd(80);
    R.secs.forEach((s, i) => { const risk = Math.min(.6, .14 + .05 * cost(s.grid)); let tries = 0;
      for (;;) { t = Math.ceil(t / LOOP) * LOOP; const die = tries < 4 && s.by !== id && chance(risk) ? 4 + rnd(Math.max(1, s.path.length - 6)) : 0, p = die ? s.path.slice(0, die) : s.path; ev.push({ t, i, p, die }); t += p.length * 6 + (die ? 45 : 12 + rnd(50)); if (!die) break; tries++; } });
    return { ev, n: 0, end: t };
  },
  points: (g, id) => g.budget + (g.picker === id ? BOOST : 0),
  addRule(r, k, api) { const g = r.g; if (g.chosen || !g.offer.includes(k)) return; g.chosen = k; g.rules.push(k); r.endsAt = Date.now() + 5000 / SPEED; r.dirty = true; },
  act(r, p, m, api) {
    const g = r.g, id = p.id, R = g.race;
    if (r.phase === 'points' && m.t === 'rule' && id === g.picker) return this.addRule(r, m.id, api);
    if (r.phase === 'build') {
      if (m.t === 'section') { const ok = validGrid(m.grid, g.hands[id].join(''), this.points(g, id)), path = ok && replay(m.grid, m.proof, mix(g.rules)); if (path) { g.saved[id] = { grid: m.grid, path }; r.dirty = true; } api.send(id, { t: 'saved', ok: !!path }); }
      if (m.t === 'done' && g.saved[id] && !g.done.includes(id)) { g.done.push(id); r.dirty = true; }
      if (m.t === 'undone') { g.done = g.done.filter(x => x !== id); r.dirty = true; }
    }
    if (r.phase === 'race' && Date.now() >= R.start && !R.fin.includes(id)) {
      if (m.t === 'pos' && Number.isFinite(m.x) && Number.isFinite(m.y)) {
        const x = Math.max(0, Math.min(R.secs.length * W + 2, m.x)), s = secOf(x);
        if (s > R.at[id]) { const el = (Date.now() - R.start) / 1000 * SPEED; if (s !== R.at[id] + 1 || el < s * 1.3) return; R.at[id] = s; }
        R.pos[id] = [+x.toFixed(2), +Math.max(-9, Math.min(H + 1, m.y)).toFixed(2)];
        if (R.at[id] >= R.secs.length) this.finish(r, id, api);
      }
      if (m.t === 'die' && Date.now() - (R.dieAt[id] || 0) > 350) { R.dieAt[id] = Date.now(); this.die(r, id, Math.min(R.at[id], R.secs.length - 1), Number(m.x) || 0, Number(m.y) || 0, api); }
    }
  },
  die(r, id, sec, x, y, api) { const R = r.g.race, by = R.secs[sec].by; R.deaths[id] = (R.deaths[id] || 0) + 1; if (by && by !== id) R.kills[by] = (R.kills[by] || 0) + 1; api.all({ t: 'splat', id, by, x: Math.max(0, Math.min(R.secs.length * W, x)), y: Math.max(0, Math.min(H - .5, y)) }); },
  finish(r, id, api) { const R = r.g.race; if (R.fin.includes(id)) return; R.fin.push(id); if (R.fin.length === 1) r.endsAt = Math.min(r.endsAt, Date.now() + 25000 / SPEED); r.dirty = true; },
  fast(r, api) { // ten times a second while racing
    const R = r.g.race, t = (Date.now() - R.start) / 1000 * HZ * SPEED; if (t < 0) return;
    for (const id in R.bots) { const b = R.bots[id]; if (R.fin.includes(id)) continue; let e = b.ev[b.n]; if (t < e.t) continue; const k = (t - e.t) / 6;
      if (k < e.p.length) R.pos[id] = [e.i * W + e.p[k | 0][0], e.p[k | 0][1]];
      else { if (e.die && !e.d) { e.d = 1; const q = R.pos[id] || [0, 0]; this.die(r, id, e.i, q[0], q[1], api); } if (b.n < b.ev.length - 1) b.n++; else this.finish(r, id, api); } }
    api.all({ t: 'p', d: R.pos });
  },
  tick(r, api) { const g = r.g, on = api.active(); if (r.phase === 'points') { if (!g.chosen && Date.now() > g.pickAt && (api.bot(g.picker) || !on.includes(g.picker))) this.addRule(r, pick(g.offer), api); return; } if (r.phase === 'build' && on.length && on.every(i => g.done.includes(i))) this.startRace(r, api); else if (r.phase === 'race' && on.every(i => g.race.fin.includes(i))) this.advance(r, api); },
  advance(r, api) {
    const g = r.g, R = g.race;
    if (r.phase === 'build') return this.startRace(r, api);
    if (r.phase === 'race') {
      g.last = g.ids.map(id => { const a = [], f = R.fin.indexOf(id), k = Math.min(CAP, R.kills[id] || 0); if (f >= 0) a.push([['Won the race', 'Finished second', 'Finished third'][f] || 'Finished', PLACE[f] || 1]); if (k) a.push([`Your traps got ${R.kills[id]} ${R.kills[id] === 1 ? 'kill' : 'kills'}`, k]); const n = a.reduce((s, x) => s + x[1], 0); g.pts[id] += n; api.score(id, n); return { id, a, n, deaths: R.deaths[id] || 0, f: f < 0 ? 99 : f }; }).sort((a, b) => b.n - a.n || a.f - b.f || a.deaths - b.deaths);
      if (g.round >= ROUNDS) { g.picker = null; return api.phase('tend', 0); }
      const on = api.active(), low = g.last.filter(x => on.includes(x.id)).at(-1); g.picker = low.id; g.chosen = null; g.offer = shuffle(Object.keys(RULES).filter(k => !g.rules.includes(k))).slice(0, 3); g.pickAt = Date.now() + 3500 / SPEED;
      return api.phase('points', 22);
    }
    if (r.phase === 'points') { if (!g.chosen) return this.addRule(r, pick(g.offer), api); return this.build(r, api); }
  },
  view(r, me) {
    const g = r.g, R = g.race, v = { ids: g.ids, playing: g.ids.includes(me), round: g.round, rounds: ROUNDS, rules: g.rules, picker: g.picker, budget: this.points(g, me), hand: g.hands[me], saved: Object.keys(g.saved), done: g.done, pts: g.pts };
    if (r.phase === 'race') v.race = { start: R.start, secs: R.secs.map(s => ({ by: s.by, late: s.late, grid: s.grid })), fin: R.fin, at: R.at[me] || 0 };
    if (['points', 'tend'].includes(r.phase)) { v.last = g.last; v.offer = g.offer; v.chosen = g.chosen; }
    return v;
  },
};
