// Plays Trap Makers over real sockets: cheating is refused, bots race, scores add up.
import WebSocket from 'ws'; import assert from 'node:assert';
import { SECTIONS } from '../game/sections.mjs'; import { mix, W, H, world, spawn, step, replay, validGrid, blank } from '../public/trapsim.js';
assert(replay(blank(), [[2, 200]], {})); assert(!replay(blank(), [[2, 20]], {})); assert(!replay(SECTIONS.at(-1).g, [[2, 400]], {})); assert(!validGrid('#'.repeat(96), '^', 9)); assert(!validGrid(blank().replace('.', '^'), '^', 9)); 
for (const s of SECTIONS) for (const k in s.proof) assert(replay(s.g, s.proof[k], mix(k === 'none' ? [] : k.split('+'))));
const { default: server } = await import('../netlify/server/index.mjs'); await new Promise(r => server.listen(0, r));
const open = first => new Promise(ok => { const w = new WebSocket(`ws://localhost:${server.address().port}/ws`), c = { p: {}, splats: 0, saves: [], tx: m => w.send(JSON.stringify(m)), w }; w.on('open', () => c.tx(first)); w.on('message', d => { const m = JSON.parse(d); if (m.t === 'joined') c.code = m.code; if (m.t === 'state') { c.S = m; ok(c); } if (m.t === 'p') c.p = m.d; if (m.t === 'splat') c.splats++; if (m.t === 'saved') c.saves.push(m.ok); }); });
const until = async (f, ms = 40000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('timeout ' + f); await new Promise(r => setTimeout(r, 30)); } };
const A = await open({ t: 'create', name: 'A' }), B = await open({ t: 'join', code: A.code, name: 'B' }), S = Number(process.env.GAME_SPEED) || 1;
B.tx({ t: 'game', id: 'traps' }); await new Promise(r => setTimeout(r, 250)); assert.equal(A.S.game, 'blackout'); A.tx({ t: 'game', id: 'traps' }); await until(() => B.S.game === 'traps');
if (process.argv[2] === 'bots') { A.tx({ t: 'bot' }); A.tx({ t: 'bot' }); await until(() => A.S.players.length === 4); }
A.tx({ t: 'start' });
for (let r = 1; r <= 4; r++) {
  await until(() => A.S.phase === 'build' && A.S.g.round === r && B.S.g?.round === r && B.S.phase === 'build'); const g = blank();
  A.tx({ t: 'done' }); A.tx({ t: 'section', grid: '^'.repeat(96), proof: [[2, 300]] }); A.tx({ t: 'section', grid: g, proof: [[2, 30]] }); A.tx({ t: 'section', grid: g, proof: [[2, 200]] }); await until(() => A.saves.length === r * 3); assert.deepEqual(A.saves.slice(-3), [false, false, true]); assert(!A.S.g.done.includes(A.S.you)); A.tx({ t: 'done' }); B.tx({ t: 'section', grid: g, proof: [[2, 200]] }); await until(() => B.S.g.saved.includes(B.S.you)); B.tx({ t: 'done' });
  await until(() => A.S.phase === 'race' && B.S.phase === 'race'); const R = A.S.g.race, n = R.secs.length; assert(n >= 3);
  await new Promise(x => setTimeout(x, R.start - Date.now() + 60)); A.tx({ t: 'pos', x: n * W + 1, y: 6 }); await new Promise(x => setTimeout(x, 300)); assert(!A.S.g.race.fin.length, 'teleport refused'); B.tx({ t: 'die', x: 3, y: 6 }); 
  for (let s = 1; s <= n; s++) { await new Promise(x => setTimeout(x, 2000 / S)); A.tx({ t: 'pos', x: s * W + .5, y: 6 }); if (r < 4) B.tx({ t: 'pos', x: s * W + .5, y: 6 }); }
  await until(() => A.S.g.race?.fin.includes(A.S.you) || A.S.phase !== 'race'); if (process.argv[2] === 'bots') await until(() => Object.keys(A.p).length >= 3);
  await until(() => A.S.phase === (r < 4 ? 'points' : 'tend')); assert(A.S.g.last.length === A.S.g.ids.length); if (r < 4) { await until(() => B.S.phase === 'points'); const c = [A, B].find(c => c.S.you === A.S.g.picker), o = c === A ? B : A; if (c) { o.tx({ t: 'rule', id: A.S.g.offer[0] }); await new Promise(x => setTimeout(x, 60)); if (!A.S.g.chosen) c.tx({ t: 'rule', id: A.S.g.offer[1] }); await until(() => A.S.g.chosen); assert.equal(A.S.g.chosen, A.S.g.offer[1], 'only the loser picks'); } await until(() => A.S.g.rules.length === r); assert.equal(new Set(A.S.g.rules).size, r); }
}
assert.equal(A.S.players.find(p => p.id === A.S.you).score, A.S.g.pts[A.S.you]); assert(A.splats >= 3); console.log(process.argv[2] || 'two players', 'ok', JSON.stringify(A.S.g.pts), 'splats', A.splats); A.tx({ t: 'again' }); await until(() => A.S.phase === 'build' && A.S.g.round === 1); console.log('replay ok'); process.exit(0);
