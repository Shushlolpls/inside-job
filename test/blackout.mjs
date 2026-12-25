// "balance": hundreds of bot-only games on a fake clock. Otherwise: a real game over sockets, checking secrets and cheats.
import assert from 'node:assert';
import { MAP, GOLD, route, solid, spot } from '../public/museum.js';
assert(MAP.every(r => r.length === MAP[0].length)); for (const q of GOLD) assert(route(q.x, q.z, 12, 13).length, 'gold is reachable');
for (let n = 2; n < 9; n++) for (let i = 0; i < n; i++) { const p = spot(i, n); for (const a of [-.45, .45]) for (const b of [-.45, .45]) assert(!solid(p.x + a, p.z + b), 'starting spots are clear'); }
if (process.argv[2] === 'balance') {
  const { blackout: B, setClock } = await import('../game/blackout.mjs'); let t = 1e6; setClock(() => t);
  for (const n of [4, 5, 6, 8]) { const res = {}, why = {}; let sum = 0, N = 150, meets = 0;
    for (let k = 0; k < N; k++) { const ids = Array.from({ length: n }, (_, i) => 'p' + i), r = { endsAt: 0 }, t0 = t; let m = 0;
      const api = { active: () => ids, humans: () => [], bot: () => true, name: i => i, send() {}, all() {}, score() {}, phase: (p, s) => { r.phase = p; r.endsAt = s ? t + s * 1000 : 0; if (p === 'meet') m++; } };
      B.start(r, ids, api); while (r.phase !== 'bend') { t += 100; B.fast(r, api); B.tick(r, api); if (r.endsAt && t >= r.endsAt) { if (r.phase === 'meet') for (const v of Object.values(r.g.votes)) assert(v === 'skip' || r.g.alive.includes(v), 'bots only vote for the living'); B.advance(r, api); } assert(t - t0 < 20 * 60000, 'game ends'); }
      res[r.g.end.won] = (res[r.g.end.won] || 0) + 1; why[r.g.end.why] = (why[r.g.end.why] || 0) + 1; sum += t - t0; meets += m; }
    console.log(n, 'players', JSON.stringify(res), 'avg', Math.round(sum / N / 1000) + 's', 'votes', (meets / N).toFixed(1), JSON.stringify(why)); }
  process.exit(0);
}
const { default: WebSocket } = await import('ws'); const { default: server } = await import('../netlify/server/index.mjs'); await new Promise(r => server.listen(0, r));
const SP = Number(process.env.GAME_SPEED) || 1, nap = ms => new Promise(r => setTimeout(r, ms)), games = Number(process.argv[2]) || 1;
const open = first => new Promise(ok => { const w = new WebSocket(`ws://localhost:${server.address().port}/ws`), c = { p: null, log: [], raw: '', tx: m => w.send(JSON.stringify(m)), w }; w.on('open', () => c.tx(first)); w.on('message', d => { const m = JSON.parse(d); if (m.t === 'joined') { c.code = m.code; c.token = m.token; } else if (m.t === 'state') { c.S = m; ok(c); } else if (m.t === 'p') c.p = m; else c.log.push(m); }); });
const until = async (f, ms = 50000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('timeout ' + f); await nap(20); } };
const talk = async g => {
  const live = all.filter(c => g.alive.includes(c.S.you)), dead = all.filter(c => !g.alive.includes(c.S.you)); await until(() => all.every(c => c.S.phase === 'meet'), 3000);
  for (const c of all) assert(c.S.g.photos.every(p => p.shown || p.by === c.S.you), 'photos are private until shown');
  if (live[0]) { live[0].tx({ t: 'say', m: 'hello <b>all</b> ' + 'x'.repeat(300) }); await until(() => all.every(c => c.S.g.chat?.some(m => m.by === live[0].S.you)), 3000); assert(all[0].S.g.chat.find(m => m.by === live[0].S.you).m.length <= 120); }
  if (dead[0] && live[0]) { dead[0].tx({ t: 'say', m: 'ghost secret' }); await until(() => dead[0].S.g.chat?.some(m => m.ghost), 3000); await nap(60); for (const c of live) assert(!c.S.g.chat?.some(m => m.ghost), 'the living never hear ghosts'); talk.ghost = 1; }
  talk.n = (talk.n || 0) + 1; };
const A = await open({ t: 'create', name: 'A' }), B = await open({ t: 'join', code: A.code, name: 'B' }), C = await open({ t: 'join', code: A.code, name: 'C' }), all = [A, B, C];
for (let k = 0; k < games; k++) {
  A.tx(k ? { t: 'again' } : { t: 'start' }); await until(() => all.every(c => c.S.phase === 'intro')); assert.equal(A.S.players.length, 6, 'bots fill up to six');
  const evil = all.find(c => c.S.g.evil), crew = all.find(c => !c.S.g.evil); for (const c of all) if (c !== evil) assert(!('cutAt' in c.S.g) && !JSON.stringify(c.S.g).includes('traitor'), 'role stays secret');
  await until(() => all.every(c => c.S.phase === 'play' && c.p));
  crew.log = []; crew.tx({ t: 'pos', x: 3, z: 3, a: 0 }); await until(() => crew.log.some(m => m.t === 'snap')); crew.tx({ t: 'cut' }); crew.tx({ t: 'photo', a: 0 }); await until(() => crew.S.g.shot); assert(!crew.S.g.dark, 'crew can’t cut the lights');
  // Ring the bell: refused before it is ready, then once per player.
  if (!k) { crew.tx({ t: 'bell' }); await nap(80); assert.equal(crew.S.phase, 'play'); const evil0 = all.find(c => c.S.g.evil); if (!evil0) await nap(0);
    for (let i = 0; i < 400 && crew.S.phase === 'play' && !crew.S.g.dark; i++) { crew.tx({ t: 'bell' }); await nap(60); }
    if (crew.S.phase === 'meet' && crew.S.g.meet.caller) { assert.equal(crew.S.g.meet.caller, crew.S.you); assert.equal(crew.S.g.meet.victim, null); const bot = crew.S.players.find(p => p.bot && crew.S.g.alive.includes(p.id)); await nap(700 / SP); const before = crew.S.g.chat.length; crew.tx({ t: 'say', m: `I think it's ${bot.name}.` }); await until(() => crew.S.g.chat.slice(before).some(m => m.by === bot.id), 9000); console.log('bell ok, accused bot says:', crew.S.g.chat.findLast(m => m.by === bot.id).m); } }
  // Everyone wanders for gold; a human traitor cuts the lights and hunts.
  const t0 = Date.now(); let sawDark = false, sawMeet = 0, last = '';
  while (A.S.phase !== 'bend') { if (Date.now() - t0 > 70000) throw new Error('game never ended in ' + A.S.phase);
    for (const c of all) { const g = c.S.g; if (c === A && c.S.phase !== last) { last = c.S.phase; if (last === 'meet') { sawMeet++; assert(!g.meet.victim || !g.alive.includes(g.meet.victim)); assert(!('votes' in g) && !('at' in g.meet), 'votes and positions stay secret'); await talk(g); } }
      if (c.S.phase === 'play' && c.p) { c.me ||= { x: g.pos[0], z: g.pos[1] }; if (c.gone) { c.gone = 0; c.me = { x: g.pos[0], z: g.pos[1] }; } for (const m of c.log.splice(0)) if (m.t === 'snap') { c.me = { x: m.x, z: m.z }; c.way = null; }
        if (g.dark) { sawDark = true; if (g.alive.includes(c.S.you)) for (const q of Object.values(c.p.d)) if (Date.now() < g.dark - 300) c.dark = (c.dark || 0) + 1; }
        let goal; if (g.evil && !g.dark && Date.now() > g.cutAt) c.tx({ t: 'cut' }); if (g.evil && g.dark) { c.tx({ t: 'grab' }); const v = Object.values(c.p.d).sort((a, b) => Math.hypot(a[0] - c.me.x, a[1] - c.me.z) - Math.hypot(b[0] - c.me.x, b[1] - c.me.z))[0]; if (v) goal = { x: v[0], z: v[1] }; }
        goal ||= c.p.c ? { x: 11, z: 15 } : GOLD.filter((_, i) => c.p.g[i] === '1').sort((a, b) => Math.hypot(a.x - c.me.x, a.z - c.me.z) - Math.hypot(b.x - c.me.x, b.z - c.me.z))[0]; const w = goal && route(c.me.x, c.me.z, goal.x, goal.z)[0]; if (w) { const d = Math.hypot(w.x - c.me.x, w.z - c.me.z) || 1, k = Math.min(d, 5 * .05 * SP); c.me.x += (w.x - c.me.x) / d * k; c.me.z += (w.z - c.me.z) / d * k; c.tx({ t: 'pos', ...c.me, a: 0 }); } }
      else c.gone = 1;
      if (c.S.phase === 'meet' && g.alive.includes(c.S.you) && !g.myVote) c.tx({ t: 'vote', id: g.alive.find(i => i !== c.S.you) }); }
    await nap(50); }
  const e = A.S.g.end; console.log('chats', talk.n, 'ghost chat', !!talk.ghost); console.log('ok', e.won, '|', e.why, '| meetings', sawMeet, 'dark', sawDark, 'gold', A.S.g.got + '/' + A.S.g.goal); assert(all.some(c => c.S.you === e.traitor) === !!evil);
}
B.w.close(); await nap(300); const B2 = await open({ t: 'join', code: A.code, token: B.token }); assert.equal(B2.S.you, B.S.you); console.log('reconnect ok'); process.exit(0);
