// Plays full heists over real sockets with scripted players, and checks nobody receives a secret early.
import WebSocket from 'ws';
import assert from 'node:assert';
process.env.GAME_SPEED ||= '1';
const { default: server } = await import('../netlify/server/index.mjs');
await new Promise(r => server.listen(0, r)); const url = `ws://localhost:${server.address().port}/ws`;
const client = first => new Promise((ok, no) => { const w = new WebSocket(url), c = { w, S: null, tx: m => w.readyState === 1 && w.send(JSON.stringify(m)) }; w.on('open', () => c.tx(first)); w.on('message', d => { const m = JSON.parse(d); if (m.t === 'joined') { c.code = m.code; c.token = m.token; } if (m.t === 'error') no(new Error(m.m)); if (m.t === 'state') { c.S = m; ok(c); c.seen?.(m); } }); });
const seen = {}, ends = [];
const N = Number(process.argv[2] || 4), GAMES = Number(process.argv[3] || 6);
const cs = [await client({ t: 'create', name: 'P0' })]; for (let i = 1; i < N; i++) cs.push(await client({ t: 'join', code: cs[0].code, name: 'P' + i }));
await assert.rejects(client({ t: 'join', code: cs[0].code, name: 'p1' }), /already|full/); await assert.rejects(client({ t: 'join', code: 'ZZZZ', name: 'x' }), /No room/);
let ended = 0, evilCount;
for (const c of cs) c.seen = s => {
  const raw = JSON.stringify(s), j = s.g?.job;
  if (s.phase !== 'end') assert(!/"insider"/.test(raw), 'insider leaked');
  if (j) { seen[j.id] ||= { win: 0, fail: 0 }; if (!s.g.evil) assert(!j.sab && !raw.includes('"sab"'), 'sab leaked'); if (j.id === 'lasers' && j.op === s.you && s.phase === 'job') assert(!j.v.traps.length, 'carrier sees traps'); if (j.id === 'forgery' && !s.g.evil && !j.result && j.v) assert(j.v.real === null, 'real leaked'); }
};
const step = () => {
  const s0 = cs[0].S; if (!s0.g) return; const all = cs.map(c => c.S);
  for (const c of cs) {
    const s = c.S, g = s.g; if (!g) continue;
    if (s.phase === 'role') c.tx({ t: 'ready' });
    if (['vote', 'final'].includes(s.phase) && !g.myVote) { const o = s.players.filter(p => p.id !== s.you); c.tx({ t: 'vote', id: o[Math.random() * o.length | 0].id }); }
    if (s.phase !== 'job' || !g.job.v) continue; const v = g.job.v;
    if (g.evil && Math.random() < .02) c.tx({ t: 'sab' });
    if (g.job.id === 'lasers' && g.job.op === s.you) {
      const bad = new Set(all.flatMap(x => x.g.job?.v?.traps || []).map(String)), q = [[v.goose, []]], vis = new Set([String(v.goose)]); let path;
      while (q.length) { const [[x, y], p] = q.shift(); if (x === v.exit[0] && y === v.exit[1]) { path = p; break; } for (const [d, a, b] of [['left', -1, 0], ['right', 1, 0], ['up', 0, -1], ['down', 0, 1]]) { const n = [x + a, y + b]; if (n[0] < 0 || n[1] < 0 || n[0] >= v.w || n[1] >= v.h || vis.has(String(n)) || bad.has(String(n))) continue; vis.add(String(n)); q.push([n, [...p, d]]); } }
      assert(path, 'no safe path'); if (path[0]) c.tx({ t: 'job', dir: path[0] });
    }
    if (g.job.id === 'safe' && g.job.op === s.you) { const k = Object.fromEntries(all.flatMap(x => x.g.job?.v?.clues || [])); if (v.entry.length < v.len) { assert(k[v.entry.length] != null, 'missing digit'); c.tx({ t: 'job', n: k[v.entry.length] }); } else c.tx({ t: 'job', go: 1 }); }
    if (g.job.id === 'quiet' && v.noise < 70) c.tx({ t: 'job', step: 1 });
    if (g.job.id === 'switches') { const o = all.map(x => x.g.job?.v?.order?.name).find(n => v.mine.includes(n)); if (o && Math.random() < .3) c.tx({ t: 'job', pull: o }); }
    if (g.job.id === 'forgery' && v.pick === null && Math.random() < .3) c.tx({ t: 'job', i: Math.random() * 6 | 0 });
  }
};
let last = '', t0 = Date.now();
await new Promise((done, no) => { const iv = setInterval(() => { try { step(); const s = cs[0].S, k = s.phase + s.g?.idx; if (k !== last) { last = k; if (s.phase === 'outcome') seen[s.g.job.id][s.g.job.result]++; if (s.phase === 'end') { assert(cs.filter(c => c.S.g.evil).length === 1); ends.push(s.g.end); assert(s.g.results.length >= 3 && s.g.results.length <= 5); if (++ended >= GAMES) { clearInterval(iv); done(); } } } if (s.phase === 'lobby') cs[0].tx({ t: 'start' }); if (s.phase === 'end' && ended < GAMES) cs[0].tx({ t: 'again' }); if (Date.now() - t0 > 550000) no(new Error('stuck in ' + last)); } catch (e) { clearInterval(iv); no(e); } }, 60); });
console.log(N, 'players', ended, 'games in', ((Date.now() - t0) / 1000).toFixed(0) + 's', JSON.stringify(seen), 'stolen', ends.filter(e => e.stolen).length, 'caught', ends.filter(e => e.caught).length);
// reconnecting keeps the seat
const id = cs[1].S.you; cs[1].w.close(); await new Promise(r => setTimeout(r, 400)); const back = await client({ t: 'join', code: cs[0].code, token: cs[1].token }); assert.equal(back.S.you, id); console.log('reconnect ok'); process.exit(0);
