import { randomUUID } from 'node:crypto';
import { blackout } from './blackout.mjs';
import { traps } from './traps.mjs';
import { rnd, pick } from './util.mjs';

const rooms = new Map(), MAXP = 8, GAMES = { blackout, traps }, OVER = ['bend', 'tend'];
const SPEED = Number(process.env.GAME_SPEED) || 1; // tests only
const BOTS = ['Mildred', 'Gaspard', 'Old Finch', 'Dot', 'Barnaby', 'Wick', 'Agnes'];
const LET = 'BCDFGHJKLMNPRSTVWXZ';
const secs = (r, s) => { r.endsAt = s ? Date.now() + s * 1000 / SPEED : 0; };
const present = r => r.players.filter(p => p.on || p.bot).map(p => p.id);
const active = r => present(r).filter(id => !r.g || r.g.ids.includes(id)); // late joiners wait for the next game
const by = (r, id) => r.players.find(p => p.id === id);

/* ---------- views: each phone only receives what its player may know ---------- */
function view(r, me) {
  const g = r.g, v = { t: 'state', now: Date.now(), code: r.code, host: r.host, game: r.game, you: me, phase: r.phase, endsAt: r.endsAt, note: r.note,
    players: r.players.map(p => ({ id: p.id, name: p.name, mask: p.mask, on: p.on || p.bot, bot: p.bot, score: p.score })) };
  if (!g) return v;
  v.g = GAMES[r.game].view(r, me);
  return v;
}
const send = (p, m) => { if (p.ws?.readyState === 1) p.ws.send(JSON.stringify(m)); };
const push = r => { r.dirty = false; for (const p of r.players) if (p.ws) send(p, view(r, p.id)); };

/* ---------- flow ---------- */
function phase(r, name, s) { r.phase = name; secs(r, s); r.dirty = true; }
const api = r => ({ active: () => active(r), humans: () => r.players.filter(p => p.ws).map(p => p.id), bot: id => !!by(r, id)?.bot, name: id => by(r, id)?.name || 'Someone', phase: (n, s) => phase(r, n, s), send: (id, m) => { const p = by(r, id); if (p) send(p, m); }, all: m => { for (const p of r.players) if (p.ws) send(p, m); }, score: (id, n) => { const p = by(r, id); if (p) p.score += n; } });
const minP = r => GAMES[r.game].min;
const addBot = r => r.players.push(mk(r, pick(BOTS.filter(n => !r.players.some(x => x.name === n))), true));
function start(r) {
  const G = GAMES[r.game]; r.players = r.players.filter(p => p.on || p.bot); r.note = null; r.g = null;
  while (r.players.length < (G.fill || 0)) addBot(r); // bots take the empty places
  G.start(r, present(r), api(r));
}
function toLobby(r, note) { r.g = null; r.note = note || null; phase(r, 'lobby', 0); }
function advance(r) { if (r.g) GAMES[r.game].advance(r, api(r)); }

/* ---------- messages ---------- */
function act(r, p, m) {
  const g = r.g, host = r.host === p.id;
  if (r.phase === 'lobby') {
    if (host && m.t === 'bot' && r.players.length < MAXP) addBot(r);
    if (host && m.t === 'kick' && m.id !== p.id) { const x = by(r, m.id); if (x) { x.ws?.close(4001); r.players = r.players.filter(q => q !== x); } }
    if (host && m.t === 'start' && present(r).length >= minP(r)) start(r);
    if (host && m.t === 'game' && Object.hasOwn(GAMES, m.id)) r.game = m.id;
    r.dirty = true; return;
  }
  if (m.t === 'again' && host && OVER.includes(r.phase)) { if (present(r).length >= minP(r)) start(r); else toLobby(r, `You need at least ${minP(r)} players.`); return; }
  if (m.t === 'lobby' && host) return toLobby(r);
  if (!g.ids.includes(p.id)) return;
  GAMES[r.game].act(r, p, m, api(r));
}
function mk(r, name, bot) {
  const used = r.players.map(p => p.mask), free = [0, 1, 2, 3, 4, 5, 6, 7].filter(i => !used.includes(i));
  return { id: randomUUID().slice(0, 8), token: randomUUID(), name, bot: !!bot, on: !bot, mask: pick(free), score: 0, ws: null, off: 0 };
}
function newHost(r) { if (!by(r, r.host)?.on) { const h = r.players.find(p => p.on && !p.bot); if (h) { r.host = h.id; r.dirty = true; } } }

/* ---------- clock ---------- */
function tick() {
  const now = Date.now();
  for (const r of rooms.values()) try {
    const humans = r.players.filter(p => !p.bot);
    if (humans.some(p => p.on)) r.empty = 0; else { r.empty ||= now; if (now - r.empty > 300000) { rooms.delete(r.code); continue; } }
    if (r.phase === 'lobby') { const n = r.players.length; r.players = r.players.filter(p => p.on || p.bot || now - p.off < 60000); if (n !== r.players.length) r.dirty = true; }
    newHost(r);
    const g = r.g;
    if (g && !OVER.includes(r.phase)) {
      const t = g.traitor && by(r, g.traitor);
      if (g.traitor && !t?.bot && !t?.on && now - (t?.off || 0) > 30000) toLobby(r, 'The traitor left, so that game is off.');
      else if (active(r).length < 2) toLobby(r, 'Too many people left.'); else GAMES[r.game].tick(r, api(r));
    }
    if (r.endsAt && now >= r.endsAt) advance(r);
    if (r.dirty) push(r);
  } catch (e) { console.error('room error', r.phase, e); }
}
setInterval(tick, Math.max(20, 200 / SPEED));

setInterval(() => { for (const r of rooms.values()) if (['race', 'play'].includes(r.phase)) try { GAMES[r.game].fast(r, api(r)); if (r.dirty) push(r); } catch (e) { console.error(e); } }, 100);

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
          r = { code, players: [], phase: 'lobby', game: 'blackout', g: null, endsAt: 0, note: null }; p = mk(r, name); r.host = p.id; r.players.push(p); rooms.set(code, r);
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
      if (r.dirty) push(r);
    });
    ws.on('close', () => { clearInterval(idle); if (p && p.ws === ws) { p.ws = null; p.on = false; p.off = Date.now(); r.dirty = true; } });
  });
}
