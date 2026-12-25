import { chance } from '../util.mjs';
const NEED = 20;
export default {
  id: 'quiet', name: 'Quiet feet', time: 55, max: 3, fast: true, sabotage: 'Knock over a vase',
  brief: { rest: 'Everyone taps to sneak down the corridor. Every step makes noise, so take turns or wake the guard.' },
  setup(J, ps) { J.noise = 0; J.pos = Object.fromEntries(ps.map(p => [p, 0])); J.last = {}; },
  wake(J, api, msg) { J.noise = 30; for (const p in J.pos) if (J.pos[p] < NEED) J.pos[p] = Math.max(0, J.pos[p] - 3); api.strike(msg); },
  act(J, pid, m, api) {
    const now = Date.now(); if (!m.step || !(pid in J.pos) || J.pos[pid] >= NEED || now - (J.last[pid] || 0) < 90) return;
    J.last[pid] = now; J.pos[pid]++; J.noise += 25 / api.active().length;
    if (J.noise >= 100) return this.wake(J, api, 'Too loud! The guard looks round.');
    this.check(J, api);
  },
  check(J, api) { if (api.active().every(p => (J.pos[p] ?? NEED) >= NEED)) api.win('Not a sound. Everyone made it.'); },
  tick(J, dt, api) { J.noise = Math.max(0, J.noise - 15 * dt); this.check(J, api); return true; },
  sab(J, pid, api) { J.noise += 45; api.flash('CRASH. Something broke.'); if (J.noise >= 100) this.wake(J, api, 'The guard heard that!'); },
  view: J => ({ need: NEED, noise: Math.round(J.noise), pos: J.pos }),
  botEvery: 450,
  bot(J, pid, api, evil) { if (J.noise < (evil ? 88 : 60) && chance(.8)) this.act(J, pid, { step: 1 }, api); },
};
