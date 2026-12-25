import { pick, shuffle, chance } from '../util.mjs';
const A = ['Brass', 'Rusty', 'Bone', 'Velvet', 'Crooked', 'Humming', 'Greasy', 'Silver'], N = ['Lever', 'Crank', 'Bell', 'Valve', 'Fuse', 'Chain', 'Pedal', 'Skull'];
export default {
  id: 'switches', name: 'Kill the lights', time: 75, max: 5, sabotage: 'Blow a fuse',
  brief: { rest: 'You’ll see an order for a switch on someone else’s phone. Shout it. Listen for yours.' },
  setup(J, ps) {
    const names = shuffle(A.flatMap(a => N.map(n => a + ' ' + n))), k = ps.length > 5 ? 2 : 3;
    J.sw = Object.fromEntries(ps.map(p => [p, names.splice(0, k)]));
    J.orders = {}; J.done = 0; J.goal = Math.min(18, ps.length * 3);
    for (const p of ps) this.order(J, p, ps);
  },
  order(J, p, ps) {
    const used = Object.values(J.orders).map(o => o.name).concat(J.orders[p]?.name || []);
    const all = ps.filter(q => q !== p && J.sw[q]).flatMap(q => J.sw[q].map(name => ({ name, who: q }))).filter(o => !used.includes(o.name));
    if (all.length) J.orders[p] = { ...pick(all), until: Date.now() + 14000, botAt: Date.now() + 2500 + Math.random() * 3000 };
  },
  act(J, pid, m, api) {
    if (!J.sw[pid]?.includes(m.pull)) return;
    const e = Object.entries(J.orders).find(([, o]) => o.name === m.pull);
    if (!e) return api.strike(`Nobody asked for the ${m.pull}.`);
    J.done++; if (J.done >= J.goal) return api.win('Total darkness. Perfect.');
    this.order(J, e[0], api.active());
  },
  tick(J, dt, api) {
    const now = Date.now(), on = api.active(); let ch = false;
    for (const p in J.orders) {
      if (!on.includes(p)) { delete J.orders[p]; ch = true; }
      else if (!on.includes(J.orders[p].who)) { this.order(J, p, on); ch = true; }
      else if (now > J.orders[p].until) { const n = J.orders[p].name; this.order(J, p, on); api.strike(`Too slow on the ${n}.`); ch = true; if (J.result) return true; }
    }
    return ch;
  },
  sab(J, pid, api) { api.strike('A fuse blew.'); if (!J.result) api.strike('A fuse blew. Two mistakes lost.'); },
  view: (J, pid) => ({ mine: J.sw[pid] || [], order: J.orders[pid] ? { name: J.orders[pid].name, until: J.orders[pid].until } : null, done: J.done, goal: J.goal }),
  bot(J, pid, api, evil) {
    if (J.orders[pid] && !(evil && chance(.6))) api.say(pid, `Pull the ${J.orders[pid].name}!`);
    for (const o of Object.values(J.orders)) if (o.who === pid && Date.now() > o.botAt && !(evil && chance(.6))) return this.act(J, pid, { pull: o.name }, api);
  },
};
