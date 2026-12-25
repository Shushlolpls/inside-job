// Blackout: fill the hearse with gold. One of you is a traitor who can cut the lights and frame someone in the dark.
import { rnd, pick, shuffle, chance } from './util.mjs';
import { GOLD, REACH, DARK_SEE, SPEED as RUN, solid, atVan, clear, spot, route, roomOf, inRoom } from '../public/museum.js';
const SPEED = Number(process.env.GAME_SPEED) || 1, NIGHT = 170, DARK = 9, REST = 18, MEET = 100, BELL = 12, FILL = 6, OUT = 7;
let now = () => Date.now(); export const setClock = f => { now = f; };
const s = n => n * 1000 / SPEED, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const isDark = g => g.dark > 0;
export const blackout = {
  min: 2, fill: FILL, phases: ['intro', 'play', 'meet', 'verdict'],
  start(r, ids, api) {
    const pool = ids.filter(i => i !== r.lastTraitor), t = r.lastTraitor = process.env.GAME_TRAITOR ? ids.find(i => !api.bot(i)) : pick(pool.length ? pool : ids); // GAME_TRAITOR: tests only
    r.g = { blackout: true, ids, traitor: t, alive: [...ids], pos: {}, carry: {}, gold: GOLD.map(() => true), back: [], got: 0, goal: (ids.length - 1) * 6, count: {}, left: NIGHT * 1000 / SPEED, dark: 0, cutAt: 0, grabbed: null, frames: [], photos: [], shot: [], votes: {}, right: [], meet: null, verdict: null, bots: {}, end: null, belled: [], names: {} };
    this.gather(r); api.phase('intro', 9);
  },
  gather(r) { const g = r.g, o = shuffle(g.ids), n = now(); o.forEach((id, i) => { g.pos[id] = { ...spot(i, o.length), a: 0, at: n }; }); g.carry = {}; g.bots = {}; },
  night(r, api) { const g = r.g; this.gather(r); g.photos = []; g.shot = []; g.votes = {}; g.meet = g.verdict = g.grabbed = null; g.chat = []; g.saw = {}; g.bellAt = now() + s(BELL); g.dark = 0; g.cutAt = now() + s(10); g.last = now(); api.phase('play', 0); r.endsAt = now() + g.left; },
  crew: g => g.alive.filter(i => i !== g.traitor),
  over(r, won, why, api) {
    const g = r.g, best = Math.max(0, ...Object.values(g.count)), pts = {};
    for (const id of g.ids) { const a = []; if (id === g.traitor) { if (won === 'traitor') a.push(['Won as the traitor', 5]); } else { if (won === 'crew') a.push(['Crew won', 3]); if (g.right.includes(id)) a.push(['Voted for the traitor', 1]); if (best && g.count[id] === best) a.push(['Carried the most gold', 1]); } pts[id] = a; api.score(id, a.reduce((n, x) => n + x[1], 0)); }
    g.end = { traitor: g.traitor, won, why, pts, frames: g.frames.map(f => f.id) }; api.phase('bend', 0);
  },
  check(r, api) { const g = r.g; if (g.got >= g.goal) { this.over(r, 'crew', 'The hearse is full of gold.', api); return true; } if (this.crew(g).length <= 1) { this.over(r, 'traitor', 'Only one of the crew was left.', api); return true; } return false; },
  cut(r, id) { const g = r.g; if (id !== g.traitor || !g.alive.includes(id) || isDark(g) || now() < g.cutAt || r.endsAt - now() < s(3)) return; g.dark = now() + s(DARK); r.dirty = true;
    // Remember who was around whom, as private clues for the vote.
    g.saw = {}; for (const a of g.alive) { const p = g.pos[a]; g.saw[a] = { room: roomOf(p.x, p.z), near: g.alive.filter(b => b !== a && dist(g.pos[b], p) < 9 && clear(p.x, p.z, g.pos[b].x, g.pos[b].z)), dark: {} }; } },
  ring(r, id, api) { const g = r.g, p = g.pos[id]; if (isDark(g) || !g.alive.includes(id) || g.belled.includes(id) || now() < g.bellAt || !atVan(p.x, p.z)) return; g.belled.push(id); this.meeting(r, api, id); },
  grab(r, id, api) {
    const g = r.g; if (id !== g.traitor || !isDark(g) || g.grabbed) return; const me = g.pos[id];
    const v = this.crew(g).filter(i => dist(g.pos[i], me) < REACH + .5 && clear(me.x, me.z, g.pos[i].x, g.pos[i].z)).sort((a, b) => dist(g.pos[a], me) - dist(g.pos[b], me))[0]; if (!v) return;
    g.grabbed = v; g.alive = g.alive.filter(i => i !== v); delete g.carry[v]; g.frames.push({ id: v, x: g.pos[v].x, z: g.pos[v].z }); g.bots[v] = null;
    api.send(v, { t: 'framed' }); api.send(id, { t: 'gotem', id: v }); r.dirty = true;
  },
  photo(r, id, a, api) {
    const g = r.g, me = g.pos[id]; if (!g.alive.includes(id) || g.shot.includes(id) || !Number.isFinite(a)) return; g.shot.push(id);
    const far = isDark(g) ? 10 : 15, inShot = p => { const d = dist(p, me), k = Math.cos(Math.atan2(p.x - me.x, p.z - me.z) - a); return d < far && d > .1 && k > .8 && clear(me.x, me.z, p.x, p.z); };
    g.photos.push({ by: id, x: +me.x.toFixed(2), z: +me.z.toFixed(2), a: +a.toFixed(3), dark: isDark(g), seen: g.alive.filter(i => i !== id && inShot(g.pos[i])).map(i => [i, +g.pos[i].x.toFixed(2), +g.pos[i].z.toFixed(2), +g.pos[i].a.toFixed(2), g.carry[i] ? 1 : 0]), frames: g.frames.filter(inShot) });
    api.all({ t: 'flash', x: me.x, z: me.z }); r.dirty = true;
  },
  act(r, p, m, api) {
    const g = r.g, id = p.id;
    if (r.phase === 'play') {
      if (m.t === 'pos' && [m.x, m.z, m.a].every(Number.isFinite)) {
        const q = g.pos[id], n = now(), d = Math.hypot(m.x - q.x, m.z - q.z), max = RUN * Math.min(2, (n - q.at) / 1000) * SPEED * 1.35 + 1.2;
        if (d > max || solid(m.x, m.z)) return api.send(id, { t: 'snap', x: q.x, z: q.z });
        g.pos[id] = { x: m.x, z: m.z, a: m.a, at: n };
      }
      if (m.t === 'cut') this.cut(r, id); if (m.t === 'grab') this.grab(r, id, api); if (m.t === 'photo') this.photo(r, id, m.a, api);
    }
    if (r.phase === 'play' && m.t === 'bell') this.ring(r, id, api);
    if (r.phase === 'meet' && m.t === 'say') this.say(r, id, m.m, api);
    if (r.phase === 'meet' && m.t === 'show') { const p = g.photos.find(p => p.by === id && !p.shown); if (p && g.alive.includes(id)) { p.shown = true; g.chat.push({ by: id, photo: true }); for (const x of p.seen) if (p.dark) g.heat[x[0]] = (g.heat[x[0]] || 0) + 1; r.dirty = true; } }
    if (r.phase === 'meet' && m.t === 'vote' && g.alive.includes(id) && m.id !== id && (m.id === 'skip' || g.alive.includes(m.id))) { g.votes[id] = m.id; r.dirty = true; }
  },
  fast(r, api) { // ten times a second
    const g = r.g; if (r.phase !== 'play') return; const n = now(), dt = Math.min(.5, (n - g.last) / 1000) * SPEED; g.last = n;
    for (const id of g.ids) if (api.bot(id)) this.think(r, id, dt, api);
    g.back = g.back.filter(b => n < b.at || (g.gold[b.i] = true, false));
    for (const id of g.ids) { const p = g.pos[id];
      if (!g.carry[id]) { const i = GOLD.findIndex((q, i) => g.gold[i] && dist(q, p) < 1.3); if (i >= 0) { g.gold[i] = false; g.back.push({ i, at: n + s(9) }); g.carry[id] = 1; api.send(id, { t: 'pick' }); } }
      // The traitor's gold is fake. It goes in, but the count doesn't move.
      else if (atVan(p.x, p.z)) { delete g.carry[id]; if (id !== g.traitor) { g.got++; g.count[id] = (g.count[id] || 0) + 1; } api.send(id, { t: 'drop' }); } }
    if (this.check(r, api)) return;
    if (g.dark && n >= g.dark) { g.dark = 0; g.cutAt = n + s(REST); r.dirty = true; if (g.grabbed) return this.meeting(r, api); }
    if (g.dark) for (const a of g.alive) for (const b of g.alive) if (a !== b && g.saw[a] && !g.saw[a].dark[b] && dist(g.pos[a], g.pos[b]) < 5 && clear(g.pos[a].x, g.pos[a].z, g.pos[b].x, g.pos[b].z)) g.saw[a].dark[b] = roomOf(g.pos[b].x, g.pos[b].z);
    const D = isDark(g), gold = g.gold.map(Number).join('');
    for (const me of api.humans()) { const a = g.pos[me], ghost = a && !g.alive.includes(me), d = {}; if (!a) continue;
      for (const id of g.ids) { if (id === me) continue; const live = g.alive.includes(id), p = g.pos[id]; if (!live && !ghost) continue; if (D && !ghost && dist(a, p) > DARK_SEE) continue; d[id] = [+p.x.toFixed(2), +p.z.toFixed(2), +p.a.toFixed(2), g.carry[id] ? 1 : 0, live ? 0 : 1]; }
      api.send(me, { t: 'p', d, g: gold, got: g.got, c: g.carry[me] ? 1 : 0 }); }
  },
  meeting(r, api, caller) {
    const g = r.g, body = caller ? null : g.frames.at(-1); g.left = Math.max(0, r.endsAt - now()); g.votes = {}; g.heat = {}; g.said = {}; g.chat = []; g.dark = 0; g.names = Object.fromEntries(g.ids.map(i => [i, api.name(i)]));
    g.meet = { victim: body?.id || null, room: body && roomOf(body.x, body.z), caller: caller || null, rooms: Object.fromEntries(g.alive.map(i => [i, g.saw[i]?.room || roomOf(g.pos[i].x, g.pos[i].z)])) };
    g.botVote = {}; g.lines = []; for (const id of g.alive) if (api.bot(id)) { g.botVote[id] = now() + s(38 + rnd(30)); this.script(g, id); } api.phase('meet', MEET);
  },
  facts(g, me) { // what this player saw, for their eyes only
    const w = g.saw[me], n = i => g.names[i], list = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a.at(-1) : a[0], out = []; if (!g.meet || !g.meet.victim || !w) return out;
    out.push(`You were ${inRoom(w.room)} when the lights went out.`); out.push(w.near.length ? `${list(w.near.map(n))} ${w.near.length > 1 ? 'were' : 'was'} near you.` : 'Nobody was near you.');
    for (const [b, room] of Object.entries(w.dark)) if (b !== g.meet.victim && !(w.near.includes(b) && room === w.room)) out.push(`In the dark, you saw ${n(b)} ${inRoom(room)}.`);
    if (w.dark[g.meet.victim]) out.push(`You saw ${n(g.meet.victim)} in the dark, before they got framed.`); return out;
  },
  /* ---------- talking ---------- */
  say(r, id, text, api) {
    const g = r.g, m = String(text ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, '').replace(/\s+/g, ' ').trim().slice(0, 120); if (!m || now() - (g.said[id] || 0) < s(.6)) return; g.said[id] = now();
    const ghost = !g.alive.includes(id); g.chat.push({ by: id, m, ...(ghost ? { ghost: 1 } : {}) }); if (g.chat.length > 80) g.chat.shift(); r.dirty = true; if (ghost || api.bot(id)) return;
    // Bots listen: naming someone makes them look guilty, and a named bot answers back.
    const flat = t => ` ${t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `, low = m.toLowerCase(), hit = g.alive.filter(i => i !== id && flat(m).includes(flat(g.names[i]))), nice = /\b(with me|not|isn.?t|innocent|safe|trust|clear)\b/.test(low), ask = /\b(where|who|what|anyone)\b/.test(low), bots = g.alive.filter(i => api.bot(i));
    for (const i of hit) { g.heat[i] = (g.heat[i] || 0) + (nice ? -1 : ask ? 0 : 1.5); if (bots.includes(i)) this.queue(g, i, nice ? pick(['Thank you. Finally, some sense.', 'See? Told you.']) : this.alibi(g, i, !ask), 1.5 + Math.random() * 2); }
    if (ask && !hit.length) shuffle(bots).slice(0, 3).forEach((i, k) => this.queue(g, i, /who/.test(low) ? this.hunch(g, i) : this.alibi(g, i), 1.5 + k * 2 + Math.random()));
  },
  queue(g, id, m, wait) { if (m && !g.lines.some(l => l.m === m) && !g.chat.some(c => c.by !== id && c.m === m) && g.lines.filter(l => l.id === id).length < 3) g.lines.push({ id, m, at: now() + s(wait) }); },
  // Crew bots tell the truth. A traitor bot makes up where it was.
  alibi(g, id, blamed) {
    const w = g.saw[id], evil = id === g.traitor; let room = w?.room || g.meet.rooms[id]; if (evil && room === g.meet.room) room = pick(['Armoury', 'Bone Room', 'Mask Room', 'Clock Room'].filter(x => x !== g.meet.room)); const near = (w?.near || []).filter(i => g.alive.includes(i));
    return (blamed ? pick(['Me? No! ', 'Not me. ', 'Rude. ', 'You’re joking. ']) : '') + (near.length && (!evil || chance(.5)) ? `I was ${inRoom(room)}, near ${g.names[near[0]]}.` : `I was ${inRoom(room)}${pick(['.', ', carrying gold.', '. On my own, sadly.'])}`);
  },
  hunch(g, id) {
    const w = g.saw[id], evil = id === g.traitor, others = g.alive.filter(i => i !== id), v = g.meet.victim; if (!v) return pick(['No idea. Why are we here?', 'Nobody’s even hurt yet.', 'Whoever rang that bell is stalling.']);
    if (evil) { const q = Object.keys(g.heat).filter(i => i !== id && g.alive.includes(i)).sort((a, b) => g.heat[b] - g.heat[a])[0] || pick(others); return pick([`I think it’s ${g.names[q]}.`, `${g.names[q]} is being very quiet.`, `I saw ${g.names[q]} ${inRoom(g.meet.room)}.`]); }
    const seen = Object.entries(w?.dark || {}).filter(([b, room]) => room === g.meet.room && g.alive.includes(b)); if (seen.length) return `I saw ${g.names[seen[0][0]]} ${inRoom(g.meet.room)} in the dark!`;
    const pal = (w?.near || []).find(i => g.alive.includes(i)); return pal && chance(.6) ? `${g.names[pal]} was with me when the lights went out.` : pick(['I didn’t see a thing.', 'It was too dark. Anyone get a photo?', 'Where was everyone?']);
  },
  script(g, id) {
    const v = g.meet.victim, evil = id === g.traitor; this.queue(g, id, v ? chance(.35) ? pick([`Poor ${g.names[v]}.`, `Not ${g.names[v]}!`, 'Well, that’s one less share of the gold.', 'I hate this museum.']) : this.alibi(g, id) : pick(['Who rang the bell?', 'I was busy. What is it?', 'This had better be good.', 'Is someone hurt?', 'I nearly had that gold!', 'Go on then, who is it?']), 2 + Math.random() * 9);
    if (chance(evil ? .9 : .7)) this.queue(g, id, this.hunch(g, id), 12 + Math.random() * 16);
    const shot = g.photos.find(p => p.by === id && !p.shown && p.seen.length); if (shot && !evil) g.lines.push({ id, photo: true, at: now() + s(7 + rnd(12)) });
  },
  tick(r, api) {
    const g = r.g; if (r.phase !== 'meet') return;
    for (const l of g.lines.filter(l => now() >= l.at)) { g.lines.splice(g.lines.indexOf(l), 1); if (!g.alive.includes(l.id)) continue; if (l.photo) this.act(r, { id: l.id }, { t: 'show' }, api); else if (g.chat.some(c => c.by === l.id && (c.m === l.m || l.m.includes(c.m) || c.m?.startsWith('I was ') && l.m.startsWith('I was ')))) { if (!g.chat.some(c => c.by === l.id && c.again)) { g.chat.push({ by: l.id, m: pick(['Like I said already!', 'I told you where I was.', 'Same answer as before.']), again: 1 }); r.dirty = true; } } else { g.chat.push({ by: l.id, m: l.m }); r.dirty = true; const q = l.id !== g.traitor && /I saw|think it/.test(l.m) && g.alive.find(i => i !== l.id && l.m.includes(g.names[i])); if (q) g.heat[q] = (g.heat[q] || 0) + 1; } }
    const need = api.active().filter(i => g.alive.includes(i)), people = need.filter(i => !api.bot(i)); if (people.length && people.every(i => g.votes[i])) for (const id in g.botVote) g.botVote[id] = Math.min(g.botVote[id], now() + s(1 + Math.random() * 3));
    for (const id in g.botVote) if (now() > g.botVote[id]) { delete g.botVote[id]; g.votes[id] = this.suspect(g, id); r.dirty = true; }
    if (need.every(i => g.votes[i]) && r.endsAt > now() + s(3)) { r.endsAt = now() + s(3); r.dirty = true; }
  },
  suspect(g, me) {
    const others = g.alive.filter(i => i !== me), body = g.meet.victim && g.frames.at(-1), hot = others.filter(i => g.heat[i] > 0).sort((a, b) => g.heat[b] - g.heat[a])[0];
    if (me === g.traitor) return hot || (body ? pick(others) : 'skip');
    if (body) { for (const p of g.photos) if (p.shown && p.dark && p.by !== me) { const q = p.seen.filter(x => others.includes(x[0])).sort((a, b) => dist({ x: a[1], z: a[2] }, body) - dist({ x: b[1], z: b[2] }, body))[0]; if (q && dist({ x: q[1], z: q[2] }, body) < 5 && chance(.8)) return q[0]; }
      const seen = Object.entries(g.saw[me]?.dark || {}).filter(([b, room]) => room === g.meet.room && others.includes(b)); if (seen.length && chance(.6)) return seen[0][0]; }
    return hot && chance(Math.min(.8, .3 + g.heat[hot] * .12)) ? hot : body && chance(.3) ? pick(others) : 'skip';
  },
  advance(r, api) {
    const g = r.g;
    if (r.phase === 'intro') return this.night(r, api);
    if (r.phase === 'play') return this.over(r, 'traitor', 'The night ran out.', api);
    if (r.phase === 'meet') {
      const c = {}; for (const v of Object.values(g.votes)) c[v] = (c[v] || 0) + 1; const top = Math.max(0, ...Object.values(c)), w = Object.keys(c).filter(k => c[k] === top), out = w.length === 1 && w[0] !== 'skip' ? w[0] : null;
      g.verdict = { out, traitor: out === g.traitor, votes: { ...g.votes } }; if (out) g.alive = g.alive.filter(i => i !== out); if (out === g.traitor) g.right = Object.keys(g.votes).filter(k => g.votes[k] === out);
      return api.phase('verdict', OUT);
    }
    if (r.phase === 'verdict') { if (g.verdict.traitor) return this.over(r, 'crew', 'You caught the traitor.', api); if (!this.check(r, api)) this.night(r, api); }
  },
  /* ---------- bots ---------- */
  think(r, id, dt, api) {
    const g = r.g, p = g.pos[id], b = g.bots[id] ||= { path: [], wait: Math.random() * 1.5 }, evil = id === g.traitor && g.alive.includes(id), D = isDark(g), live = g.alive.includes(id);
    const go = q => { b.path = route(p.x, p.z, q.x, q.z); };
    if (D && !b.d) { b.d = 1; b.frozen = live && !evil && chance(.4); b.path = []; } if (!D && b.d) { b.d = 0; b.frozen = false; b.path = []; b.hunt = null; }
    if (evil && !D && now() > g.cutAt && this.crew(g).some(i => dist(g.pos[i], p) < 7) && chance(.035 * dt * 10)) return this.cut(r, id);
    if (evil && D && !g.grabbed) { b.hunt ||= this.crew(g).filter(i => dist(g.pos[i], p) < 13).sort((x, y) => dist(g.pos[x], p) - dist(g.pos[y], p))[0]; const v = b.hunt && g.pos[b.hunt]; if (v) { if (dist(v, p) < REACH - .4) { this.grab(r, id, api); b.path = []; return; } go(v); } }
    else if (live && !evil && D && !g.shot.includes(id)) { const q = g.alive.find(i => i !== id && dist(g.pos[i], p) < 6 && clear(p.x, p.z, g.pos[i].x, g.pos[i].z)); if (q && chance(.02 * dt * 10)) { p.a = Math.atan2(g.pos[q].x - p.x, g.pos[q].z - p.z); this.photo(r, id, p.a, api); } }
    if (b.frozen) return; if (b.wait > 0) { b.wait -= dt; return; }
    if (!b.path.length) { if (g.carry[id]) go(shuffle([[-4, 0], [4, 0], [0, 3], [0, -3]]).map(([x, z]) => ({ x: 19 + x * 1.1, z: 16 + z * 1.1 })).sort((x, y) => dist(x, p) - dist(y, p))[0]); else { const o = GOLD.filter((q, i) => g.gold[i]).sort((x, y) => dist(x, p) - dist(y, p)).slice(0, 5); if (o.length) go(pick(o)); } b.wait = Math.random() * 1.6; }
    let k = (g.carry[id] ? 3.7 : 4.6) * (D && !evil ? .6 : 1) * dt; while (k > 0 && b.path.length) { const q = b.path[0], d = dist(q, p); if (d > .01) p.a = Math.atan2(q.x - p.x, q.z - p.z); if (d <= k) { p.x = q.x; p.z = q.z; k -= d; b.path.shift(); } else { p.x += (q.x - p.x) / d * k; p.z += (q.z - p.z) / d * k; k = 0; } } p.at = now();
  },
  view(r, me) {
    const g = r.g, v = { ids: g.ids, playing: g.ids.includes(me), alive: g.alive, evil: me === g.traitor, got: g.got, goal: g.goal, frames: r.phase === 'play' && g.dark ? g.frames.filter(f => f.id !== g.grabbed || me === g.traitor || me === f.id) : g.frames, dark: g.dark, shot: g.shot.includes(me), bell: !g.belled.includes(me), bellAt: g.bellAt, pos: g.pos[me] && [g.pos[me].x, g.pos[me].z] };
    if (v.evil) { v.cutAt = g.cutAt; v.grabbed = !!g.grabbed; }
    // While it is still dark, only the victim and the traitor know someone was taken.
    if (g.dark && g.grabbed && !v.evil && me !== g.grabbed) v.alive = [...g.alive, g.grabbed];
    if (r.phase === 'intro') v.spots = Object.fromEntries(g.ids.map(i => [i, [g.pos[i].x, g.pos[i].z]]));
    if (r.phase === 'meet') { const ghost = !g.alive.includes(me); v.meet = { victim: g.meet.victim, room: g.meet.room, caller: g.meet.caller, mine: g.meet.rooms[me] }; v.facts = this.facts(g, me); v.photos = g.photos.filter(p => p.shown || p.by === me); v.voted = Object.keys(g.votes); v.myVote = g.votes[me] ?? null; v.chat = g.chat.filter(c => !c.ghost || ghost); }
    if (r.phase === 'verdict') v.verdict = g.verdict; if (r.phase === 'bend') v.end = g.end;
    return v;
  },
};
