import { rnd, chance } from '../util.mjs';
export default {
  id: 'safe', name: 'Crack the safe', time: 60, max: 3, operator: true, sabotage: 'Jam the dial',
  brief: { op: 'You’re on the dial. The others each know part of the code.', rest: 'You know part of the code. Say it out loud, in the right place.' },
  setup(J, ps) {
    const s = ps.filter(p => p !== J.op), n = Math.min(6, Math.max(4, s.length));
    J.code = Array.from({ length: n }, () => rnd(10)); J.entry = [];
    J.clues = {}; s.forEach(p => J.clues[p] = []);
    for (let i = 0; i < Math.max(n, s.length); i++) J.clues[s[i % s.length]].push([i % n, J.code[i % n]]);
  },
  act(J, pid, m, api) {
    if (pid !== J.op) return;
    if (m.del) { J.entry.pop(); return; }
    if (Number.isInteger(m.n) && m.n >= 0 && m.n <= 9 && J.entry.length < J.code.length) J.entry.push(m.n);
    if (m.go && J.entry.length === J.code.length) {
      if (J.entry.every((d, i) => d === J.code[i])) return api.win('The safe swings open.');
      J.entry = []; api.strike('Wrong code. The safe is getting suspicious.');
    }
  },
  sab(J, pid, api) { J.entry = []; api.strike('The dial jammed. One try lost.'); },
  view: (J, pid) => ({ len: J.code.length, entry: J.entry, clues: J.clues[pid] || [] }),
  reveal: J => 'The code was ' + J.code.join(' ') + '.',
  bot(J, pid, api, evil) {
    const c = J.clues[pid]; if (!c || !c.length) return;
    J.lie ??= evil ? rnd(c.length) : -1;
    api.say(pid, c.map(([i, d], k) => `Number ${i + 1} is ${evil && k === J.lie ? (d + 3) % 10 : d}`).join('. '));
  },
};
