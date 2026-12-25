import { randomUUID } from 'node:crypto';
import { JOBS, HEISTS, BONUSES } from './content.mjs';
import { traps } from './traps.mjs';
import { rnd, pick, shuffle, chance } from './util.mjs';

const rooms = new Map(), TOTAL = 5, NEED = 3, MAXP = 8, MINP = 3;
const SPEED = Number(process.env.GAME_SPEED) || 1; // tests only
const BOTS = ['Mildred', 'Gaspard', 'Old Finch', 'Dot', 'Barnaby', 'Wick', 'Agnes'];
const LET = 'BCDFGHJKLMNPRSTVWXZ';
const secs = (r, s) => { r.endsAt = s ? Date.now() + s * 1000 / SPEED : 0; };
const present = r => r.players.filter(p => p.on || p.bot).map(p => p.id);
const active = r => present(r).filter(id => !r.g || r.g.ids.includes(id)); // late joiners wait for the next heist
const by = (r, id) => r.players.find(p => p.id === id);

/* ---------- views: each phone only receives what its player may know ---------- */
function view(r, me) {
  const g = r.g, v = { t: 'state', now: Date.now(), code: r.code, host: r.host, game: r.game, you: me, phase: r.phase, endsAt: r.endsAt, note: r.note,
    players: r.players.map(p => ({ id: p.id, name: p.name, mask: p.mask, on: p.on || p.bot, bot: p.bot, score: p.score })) };
  if (!g) return v;
  if (g.traps) { v.g = traps.view(r, me); return v; }
  const evil = g.insider === me, J = g.J, def = J && JOBS[J.id];
  v.g = { heist: g.heist.name, line: g.heist.line, idx: g.idx, total: TOTAL, need: NEED, results: g.results, cuffed: g.cuffed, evil, ids: g.ids, playing: g.ids.includes(me),
    bonus: g.bonus[me]?.text, ready: g.ready, voted: Object.keys(g.votes), myVote: g.votes[me] ?? null, tally: g.tally };
  if (J && ['brief', 'job', 'outcome'].includes(r.phase)) {
    v.g.job = { id: J.id, name: def.name, op: J.op, strikes: J.strikes, max: def.max, flash: J.flash, says: J.says, result: J.result, why: J.why,
      brief: def.operator && J.op === me ? def.brief.op : def.brief.rest, reveal: J.result && def.reveal ? def.reveal(J) : null, ...(r.phase === 'brief' ? {} : { v: def.view(J, me, evil) }) };
    if (evil) v.g.job.sab = { label: def.sabotage, used: J.sabbed, cuffed: g.cuffed === me };
  }
  if (r.phase === 'end') v.g.end = g.end;
  return v;
}
const send = (p, m) => { if (p.ws?.readyState === 1) p.ws.send(JSON.stringify(m)); };
const push = r => { r.dirty = false; for (const p of r.players) if (p.ws) send(p, view(r, p.id)); };

/* ---------- flow ---------- */
function phase(r, name, s) { r.phase = name; secs(r, s); r.dirty = true; }
const trapApi = r => ({ active: () => active(r), bot: id => !!by(r, id)?.bot, phase: (n, s) => phase(r, n, s), send: (id, m) => { const p = by(r, id); if (p) send(p, m); }, all: m => { for (const p of r.players) if (p.ws) send(p, m); }, score: (id, n) => { const p = by(r, id); if (p) p.score += n; } });
const minP = r => r.game === 'traps' ? traps.min : MINP;
function start(r) {
  if (r.game === 'traps') { r.players = r.players.filter(p => p.on || p.bot); r.note = null; r.g = null; return traps.start(r, present(r), trapApi(r)); }
  r.players = r.players.filter(p => p.on || p.bot); r.note = null;
  r.g = null;
  const ids = present(r), heist = pick(HEISTS), humans = r.players.filter(p => !p.bot);
  const jobs = process.env.GAME_JOBS ? process.env.GAME_JOBS.split(',') : []; while (jobs.length < TOTAL) jobs.push(...shuffle(heist.jobs)); 
  const g = r.g = { ids, heist, jobs: jobs.slice(0, TOTAL), idx: -1, results: [], insider: null, bonus: {}, cuffs: {}, cuffed: null, votes: {}, ready: [], tally: null, J: null, lastOp: null };
  g.insider = pick(ids);
  for (const id of ids) {
    const t = pick(ids.filter(x => x !== id)), b = pick(BONUSES.filter(b => !b.insiderOnly || id === g.insider));
    g.bonus[id] = { text: b.text(by(r, t).name), ok: () => b.test(g, id, t) };
  }
  phase(r, 'role', 40);
}
function nextJob(r) {
  const g = r.g, ids = active(r); g.idx++; g.votes = {}; g.tally = null;
  const def = JOBS[g.jobs[g.idx]], J = g.J = { id: def.id, strikes: 0, says: {}, flash: null, sabbed: false, result: null };
  if (def.operator) {
    // People first: a bot can't hear what a person says out loud.
    let pool = ids.filter(id => !by(r, id).bot); if (!pool.length) pool = ids;
    const fresh = pool.filter(id => id !== g.lastOp); J.op = g.lastOp = pick(fresh.length ? fresh : pool);
  }
  def.setup(J, ids); phase(r, 'brief', 8);
}
function finish(r, res, why) {
  const J = r.g.J; if (J.result) return; J.result = res; J.why = why; r.g.results.push(res);
  phase(r, 'outcome', J.id === 'forgery' ? 9 : 7);
}
const api = r => ({
  active: () => active(r), win: w => finish(r, 'win', w), fail: w => finish(r, 'fail', w),
  flash: m => { const J = r.g.J; J.flash = { m, n: (J.flash?.n || 0) + 1, at: Date.now() }; r.dirty = true; },
  strike(m) { const J = r.g.J; if (J.result) return; J.strikes++; this.flash(m); if (J.strikes >= JOBS[J.id].max) this.fail(m); },
  say: (id, m) => { r.g.J.says[id] = m; r.dirty = true; },
});
function count(r) {
  const g = r.g, c = {}; for (const v of Object.values(g.votes)) if (v !== 'skip') c[v] = (c[v] || 0) + 1;
  const top = Math.max(0, ...Object.values(c)), who = Object.keys(c).filter(k => c[k] === top);
  g.tally = { votes: { ...g.votes }, who: who.length === 1 ? who[0] : null };
  return g.tally.who;
}
function closeVote(r) { const g = r.g, w = count(r); g.cuffed = w; if (w) g.cuffs[w] = (g.cuffs[w] || 0) + 1; phase(r, 'cuffed', 7); }
function end(r) {
  const g = r.g, caught = count(r) === g.insider, stolen = g.results.filter(x => x === 'win').length >= NEED, pts = {};
  for (const id of g.ids) {
    const a = [];
    if (id === g.insider) { if (!stolen) a.push(['Ruined the heist', 3]); if (!caught) a.push(['Got away with it', 2]); }
    else { if (stolen) a.push(['Stole the goose', 2]); if (g.votes[id] === g.insider) a.push(['Named the insider', 1]); }
    if (g.bonus[id].ok()) a.push(['Secret bonus: ' + g.bonus[id].text, 1]);
    pts[id] = a; const p = by(r, id); if (p) p.score += a.reduce((s, x) => s + x[1], 0);
  }
  g.end = { insider: g.insider, caught, stolen, pts }; phase(r, 'end', 0);
}
function toLobby(r, note) { r.g = null; r.note = note || null; phase(r, 'lobby', 0); }
function advance(r) {
  if (r.g?.traps) return traps.advance(r, trapApi(r));
  const g = r.g, w = g?.results.filter(x => x === 'win').length, f = g?.results.length - w;
  switch (r.phase) {
    case 'role': case 'cuffed': return nextJob(r);
    case 'brief': g.J.t0 = Date.now(); return phase(r, 'job', JOBS[g.J.id].time);
    case 'job': { const d = JOBS[g.J.id]; return d.timeout ? d.timeout(g.J, api(r)) : finish(r, 'fail', 'Out of time.'); }
    case 'outcome': g.votes = {};
      if (w >= NEED || f >= NEED) return phase(r, 'final', 60);
      if (g.J.result === 'fail') return phase(r, 'vote', 45);
      g.cuffed = null; return nextJob(r);
    case 'vote': return closeVote(r);
    case 'final': return end(r);
  }
}

/* ---------- messages ---------- */
function act(r, p, m) {
  const g = r.g, host = r.host === p.id;
  if (r.phase === 'lobby') {
    if (host && m.t === 'bot' && r.players.length < MAXP) r.players.push(mk(r, pick(BOTS.filter(n => !r.players.some(x => x.name === n))), true));
    if (host && m.t === 'kick' && m.id !== p.id) { const x = by(r, m.id); if (x) { x.ws?.close(4001); r.players = r.players.filter(q => q !== x); } }
    if (host && m.t === 'start' && present(r).length >= minP(r)) start(r);
    if (host && m.t === 'game' && ['heist', 'traps'].includes(m.id)) r.game = m.id;
    r.dirty = true; return;
  }
  if (m.t === 'again' && host && ['end', 'tend'].includes(r.phase)) { if (present(r).length >= minP(r)) start(r); else toLobby(r, `You need at least ${minP(r)} players.`); return; }
  if (m.t === 'lobby' && host) return toLobby(r);
  if (!g.ids.includes(p.id)) return;
  if (g.traps) return traps.act(r, p, m, trapApi(r));
  if (m.t === 'ready' && r.phase === 'role' && !g.ready.includes(p.id)) { g.ready.push(p.id); r.dirty = true; }
  if (r.phase === 'job' && !g.J.result) {
    const d = JOBS[g.J.id];
    if (m.t === 'job') { d.act(g.J, p.id, m, api(r)); r.dirty = true; }
    if (m.t === 'sab' && p.id === g.insider && !g.J.sabbed && g.cuffed !== p.id) { g.J.sabbed = true; d.sab(g.J, p.id, api(r)); r.dirty = true; }
  }
  if (m.t === 'vote' && ['vote', 'final'].includes(r.phase) && m.id !== p.id && (m.id === 'skip' || g.ids.includes(m.id))) { g.votes[p.id] = m.id; r.dirty = true; }
}
function mk(r, name, bot) {
  const used = r.players.map(p => p.mask), free = [0, 1, 2, 3, 4, 5, 6, 7].filter(i => !used.includes(i));
  return { id: randomUUID().slice(0, 8), token: randomUUID(), name, bot: !!bot, on: !bot, mask: pick(free), score: 0, ws: null, off: 0 };
}
function newHost(r) { if (!by(r, r.host)?.on) { const h = r.players.find(p => p.on && !p.bot); if (h) { r.host = h.id; r.dirty = true; } } }

/* ---------- clock ---------- */
let prev = Date.now();
function tick() {
  const now = Date.now(), dt = (now - prev) / 1000 * SPEED; prev = now;
  for (const r of rooms.values()) try {
    const humans = r.players.filter(p => !p.bot);
    if (humans.some(p => p.on)) r.empty = 0; else { r.empty ||= now; if (now - r.empty > 300000) { rooms.delete(r.code); continue; } }
    if (r.phase === 'lobby') { const n = r.players.length; r.players = r.players.filter(p => p.on || p.bot || now - p.off < 60000); if (n !== r.players.length) r.dirty = true; }
    newHost(r);
    const g = r.g;
    if (g?.traps) { if (r.phase !== 'tend') { if (active(r).length < 2) toLobby(r, 'Too many people left.'); else traps.tick(r, trapApi(r)); } }
    else if (g && !['lobby', 'end'].includes(r.phase)) {
      const ins = by(r, g.insider), ids = active(r).filter(i => g.ids.includes(i));
      if (!ins?.bot && !ins?.on && now - ins.off > 45000) { toLobby(r, 'The insider left, so that heist is off.'); }
      else if (ids.length < 2) toLobby(r, 'Too many people left.');
      else {
        const bots = ids.filter(i => by(r, i).bot);
        if (r.phase === 'role') { for (const b of bots) if (!g.ready.includes(b)) { g.ready.push(b); r.dirty = true; } if (ids.every(i => g.ready.includes(i))) advance(r); }
        else if (r.phase === 'job') {
          const J = g.J, d = JOBS[J.id];
          if (J.op && !by(r, J.op)?.on && !by(r, J.op)?.bot && now - by(r, J.op).off > 6000) { const n = ids.filter(i => !by(r, i).bot); if (n.length) { J.op = pick(n); r.dirty = true; } }
          if (d.tick?.(J, dt, api(r))) r.dirty = true;
          J.botAt ||= {};
          for (const b of bots) if (!J.result && now > (J.botAt[b] || J.t0 + 1000)) {
            J.botAt[b] = now + (d.botEvery || 2200 + rnd(1500)) / SPEED;
            const evil = b === g.insider; d.bot(J, b, api(r), evil);
            if (evil && !J.result && !J.sabbed && g.cuffed !== b && now - J.t0 > 15000 / SPEED && chance(.12)) { J.sabbed = true; d.sab(J, b, api(r)); r.dirty = true; }
          }
        } else if (['vote', 'final'].includes(r.phase)) {
          for (const b of bots) if (!g.votes[b] && chance(.04 * SPEED)) { g.votes[b] = pick(ids.filter(i => i !== b)); r.dirty = true; }
          if (ids.every(i => g.votes[i])) { r.allAt ||= now; if (now - r.allAt > 1500 / SPEED) { r.allAt = 0; advance(r); } } else r.allAt = 0;
        }
      }
    }
    if (r.endsAt && now >= r.endsAt) advance(r);
    if (r.dirty) push(r);
  } catch (e) { console.error('room error', r.phase, e); }
}
setInterval(tick, Math.max(20, 200 / SPEED));

setInterval(() => { for (const r of rooms.values()) if (r.phase === 'race') try { traps.fast(r, trapApi(r)); } catch (e) { console.error(e); } }, 100);

/* ---------- sockets ---------- */
const clean = s => String(s ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14);
export function attach(wss) {
  wss.on('connection', ws => {
    let r = null, p = null, budget = 40, last = Date.now(), used = Date.now();
    const bad = m => ws.send(JSON.stringify({ t: 'error', m }));
    const idle = setInterval(() => { if (Date.now() - used > 20 * 60000) ws.close(4000); if (Date.now() - last > 60000) ws.terminate(); }, 15000);
    let refill = Date.now();
    ws.on('error', () => {});
    ws.on('message', raw => {
      const now = Date.now(); budget = Math.min(40, budget + (now - refill) / 40); refill = last = now; if (budget < 1) return; budget--;
      let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return;
      if (m.t === 'ping') return ws.send('{"t":"pong"}');
      used = now;
      if (!p) {
        if (m.t === 'create') {
          if (rooms.size >= 60) return bad('Too many games are running. Try again soon.');
          const name = clean(m.name); if (!name) return bad('Type your name first.');
          let code; do code = Array.from({ length: 4 }, () => LET[rnd(LET.length)]).join(''); while (rooms.has(code));
          r = { code, players: [], phase: 'lobby', game: 'heist', g: null, endsAt: 0, note: null }; p = mk(r, name); r.host = p.id; r.players.push(p); rooms.set(code, r);
        } else if (m.t === 'join') {
          r = rooms.get(String(m.code || '').toUpperCase().trim()); if (!r) return ws.send(JSON.stringify({ t: 'error', m: 'No room with that code.', gone: !!m.token }));
          p = m.token && r.players.find(x => x.token === m.token);
          if (!p) {
            if (m.token && !m.name) { r = null; p = null; return ws.send(JSON.stringify({ t: 'error', m: 'You’re no longer in that room.', gone: true })); }
            const name = clean(m.name), err = !name ? 'Type your name first.' : r.players.length >= MAXP ? 'That room is full.' : r.players.some(x => x.name.toLowerCase() === name.toLowerCase()) ? 'Someone in there already has that name.' : null;
            if (err) { r = p = null; return bad(err); }
            p = mk(r, name); r.players.push(p);
          }
          if (p.ws && p.ws !== ws) p.ws.close(4002);
        } else return;
        p.ws = ws; p.on = true; r.dirty = true;
        ws.send(JSON.stringify({ t: 'joined', code: r.code, token: p.token }));
        return push(r);
      }
      if (rooms.get(r.code) !== r || !r.players.includes(p)) return;
      if (m.t === 'leave') { p.ws = null; p.on = false; p.off = 0; if (r.phase === 'lobby') r.players = r.players.filter(x => x !== p); r.dirty = true; return ws.close(1000); }
      try { act(r, p, m); } catch (e) { console.error(e); }
      if (r.dirty && !(r.phase === 'job' && JOBS[r.g.J.id].fast)) push(r);
    });
    ws.on('close', () => { clearInterval(idle); if (p && p.ws === ws) { p.ws = null; p.on = false; p.off = Date.now(); r.dirty = true; } });
  });
}
