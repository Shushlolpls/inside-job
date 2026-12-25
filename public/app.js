import { face, cast, scene } from './art.js';
import * as traps from './traps.js';
import * as blackout from './blackout.js';
import * as screen from './screen.js';
import { RULES } from './trapsim.js';
const $ = s => document.querySelector(s), app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const mem = { get(k) { try { return JSON.parse(sessionStorage.getItem(k) || localStorage.getItem(k)); } catch { return null; } }, set(k, v) { for (const s of ['sessionStorage', 'localStorage']) try { v == null ? window[s].removeItem(k) : window[s].setItem(k, JSON.stringify(v)); } catch {} } };
let S = null, ws = null, skew = 0, err = '', want = null, tries = 0, rules = false, sound = mem.get('ij_sound') !== false, lastKey = '', copied = false, stopped = false;
const hashCode = () => (location.hash.match(/^#([A-Za-z]{4})$/) || [])[1]?.toUpperCase() || '';
const draft = { name: mem.get('ij_name') || '', code: hashCode() };

/* ---------- connection ---------- */
function connect(first) {
  want = first || want; if (!want) return; stopped = false;
  const s = ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
  s.onopen = () => { tries = 0; s.send(JSON.stringify(want)); };
  s.onmessage = e => {
    if (s !== ws) return; const m = JSON.parse(e.data);
    if (m.t === 'joined') { want = { t: 'join', code: m.code, token: m.token }; mem.set('ij_seat', want); err = ''; history.replaceState(history.state, '', '#' + m.code); }
    if (m.t === 'error') { err = m.m; if (m.gone) mem.set('ij_seat', null); quit(); }
    if (m.t === 'state') { skew = m.now - Date.now(); S = m; fx(); render(); }
    else if (!['joined', 'error', 'pong'].includes(m.t)) (S?.game === 'traps' ? traps : blackout).message(m);
  };
  s.onclose = e => {
    if (s !== ws) return; ws = null;
    const why = { 4001: 'The host removed you from the room.', 4002: 'You opened this game somewhere else.', 4000: 'You were away for a while. Rejoin to carry on.' }[e.code];
    if (why) { if (e.code === 4001) mem.set('ij_seat', null); err = why; return quit(); }
    if (want && !stopped) { tries++; if (tries > 12 || (!S && tries > 3)) { err = 'Can’t reach the game. Check your connection and try again.'; return quit(); } setTimeout(() => connect(), Math.min(5000, 400 * tries)); render(); }
  };
}
function quit() { const s = ws; ws = null; want = null; stopped = true; S = null; s?.close(); render(); }
const tx = m => ws?.readyState === 1 && ws.send(JSON.stringify(m));
setInterval(() => tx({ t: 'ping' }), 20000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && want && !ws) connect(); });

/* ---------- sound ---------- */
let ac; const tone = (f, d, type = 'square', v = .05, to) => { if (!sound) return; try { ac ||= new AudioContext(); if (ac.state !== 'running') { ac.resume(); } const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(ac.destination); o.start(); o.stop(t + d); } catch {} };
function fx() {
  const key = S.phase + (S.g?.round ?? ''); if (key === lastKey) return; lastKey = key; scrollTo(0, 0);
  if (S.phase !== 'lobby') tone(110, .5, 'triangle', .1, 80); $('#live').textContent = { intro: 'Roles are out', play: 'Go', meet: 'Vote', verdict: 'The verdict', bend: 'Game over', build: 'Build your trap', race: 'Race', points: 'Round over', tend: 'Game over' }[S.phase] || '';
}

/* ---------- screens ---------- */
const P = id => S.players.find(p => p.id === id) || { name: 'Someone', mask: 0 };
const who = id => id === S.you ? 'You' : esc(P(id).name);
const host = () => S.host === S.you;
const span = { points: 22 };
const top = (a, b) => `<div class="top"><span>${a}</span>${S.endsAt ? `<span class="clock" data-clock></span>` : `<span>${b || ''}</span>`}</div>${S.endsAt ? `<div class="bar"><i data-until="${S.endsAt}" data-span="${span[S.phase]}"></i></div>` : ''}`;
const how = () => `<div class="panel"><h2>How it works</h2><ol><li>You’re all robbing a museum. Carry gold to the hearse in the middle.</li><li>One of you is a traitor. They can cut the lights and frame someone in the dark, which turns them into a painting.</li><li>You only know what you saw yourself. Ring the bell at the hearse to call a meeting, once per game.</li><li>When someone is framed, everyone meets to talk. Share clues, show your photo, or lie. Then vote.</li><li>The crew wins by filling the hearse or catching the traitor. The traitor wins if the night runs out or one crew member is left.</li></ol></div>`;
const howT = () => `<div class="panel"><h2>How it works</h2><ol><li>Everyone builds one section of an obstacle course. You each get different traps.</li><li>Test your section. You have to clear it once to lock it in.</li><li>Then everyone races through every section. If you die, you restart that section.</li><li>Finishing early scores points, and so does each person your trap catches, up to 5.</li><li>There are four rounds. Whoever comes last adds a silly rule that stays for the rest of the game, and gets 2 extra trap points.</li></ol></div>`;
const table = g => `<div class="score over">${g.last.map(x => `<div class="${x.id === S.you ? 'rat' : ''}">${face(cast(P(x.id).mask), 50)}<div><b>${esc(P(x.id).name)}</b>${x.a.map(q => `<small>+${q[1]} ${esc(q[0])}</small>`).join('') || '<small>No points this round</small>'}<small>${x.deaths ? `Died ${x.deaths} ${x.deaths === 1 ? 'time' : 'times'}` : 'Never died'}</small></div><em aria-label="${g.pts[x.id]} points this game">${g.pts[x.id]}</em></div>`).join('')}</div>`;
const V = {
  points() { const g = S.g; return `${top(`Round ${g.round} of ${g.rounds}`)}<h1>${who(g.last[0].id)} ${g.last[0].id === S.you ? 'win' : 'wins'} the round</h1>${g.chosen ? `<div class="order"><span>${who(g.picker)} added a rule</span><strong>${RULES[g.chosen].name}</strong><div>${RULES[g.chosen].text}</div></div>` : g.picker === S.you ? `<div><h2>You came last. Add a rule</h2><p class="hint">It stays for the rest of the game.</p></div><div class="sw">${g.offer.map(k => `<button class="key rule" data-tx='{"t":"rule","id":"${k}"}'><strong>${RULES[k].name}</strong><small>${RULES[k].text}</small></button>`).join('')}</div>` : `<p class="flash">${who(g.picker)} came last and is choosing a new rule.</p>`}${table(g)}${g.rules.length ? `<p class="hint">In play: ${g.rules.map(k => RULES[k].name).join(', ')}</p>` : ''}`; },
  tend() {
    const g = S.g, best = Math.max(...Object.values(g.pts)), w = g.ids.filter(i => g.pts[i] === best), rest = S.players.filter(p => p.id !== w[0]).slice(0, 4);
    return `${scene(cast(P(w[0]).mask), rest.map(p => cast(p.mask)))}<div class="gap"></div><div class="over"><h1>${w.length > 1 ? 'It’s a tie' : `${who(w[0])} ${w[0] === S.you ? 'win' : 'wins'}`}</h1><p>${w.length > 1 ? w.map(who).join(' and ') + ` on ${best} points.` : `${best} points after four rounds.`}</p></div>${table({ ...g, last: [...g.last].sort((a, b) => g.pts[b.id] - g.pts[a.id]) })}
    <div class="end">${host() ? `<button class="btn red" data-tx='{"t":"again"}'>Play again</button><button class="btn dim" data-tx='{"t":"lobby"}'>Back to the room</button>` : `<p class="note">Waiting for ${esc(P(S.host).name)}.</p>`}</div>`;
  },
  home: () => `${scene(cast(0, '#d8301f'), [cast(1), cast(2), cast(3), cast(4)])}<div class="gap"></div><div class="over"><h1>Inside Job</h1><p>Party games for 2 to 8 phones. Rob a museum with a traitor, or race through your friends’ traps.</p></div>
    ${err ? `<p class="err over" role="alert">${esc(err)}</p>` : ''}
    <form id="join" class="over" style="display:grid;gap:12px"><label class="field">Your name<input id="name" maxlength="14" autocomplete="off" value="${esc(draft.name)}"></label>
    <label class="field">Room code<div class="row"><input id="code" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(draft.code)}"><button class="btn">Join</button></div></label></form>
    <button class="btn red over" data-do="create">Start a new room</button>${mem.get('ij_seat') ? `<button class="link" data-do="rejoin">Rejoin my last room</button>` : ''}<button class="link" data-do="rules">${rules ? 'Hide the rules' : 'How to play'}</button>${rules ? how() : ''}`,
  connecting: () => `<div class="big">${face(cast(0, '#d8301f'), 150)}<h1>${S ? 'Reconnecting' : 'Knocking'}</h1><p>The first knock can take a few seconds.</p><button class="link" data-do="cancel">Cancel</button></div>`,
  lobby() {
    const n = S.players.filter(p => p.on).length, tg = S.game === 'traps', min = 2;
    return `<div class="top"><span>Room code</span><button class="link" data-do="leave">Leave</button></div><div class="code">${S.code}</div>
    <div class="games">${[['blackout', 'Blackout', '2 to 8. Rob a museum. One of you is a traitor.'], ['traps', 'Trap Makers', '2 to 8. Race through each other’s traps. Loser adds a rule.']].map(([id, a, b]) => `<button aria-pressed="${S.game === id}" data-tx='{"t":"game","id":"${id}"}' ${host() ? '' : 'disabled'}><strong>${a}</strong><small>${b}</small></button>`).join('')}</div>
    ${!tg && S.players.length < 6 ? '<p class="hint">Bots fill the empty places up to 6.</p>' : ''}<button class="btn dim" data-do="share">${copied ? 'Link copied' : 'Invite friends'}</button>${S.note ? `<p class="err">${esc(S.note)}</p>` : ''}
    <div class="crew">${S.players.map(p => `<div class="${p.on ? '' : 'off'}">${face(cast(p.mask), 64)}<span>${esc(p.name)}</span><small>${p.id === S.you ? 'You' : p.bot ? 'Bot' : p.id === S.host ? 'Host' : p.on ? 'Ready' : 'Away'}${p.score ? `, ${p.score} pts` : ''}</small>${host() && p.id !== S.you ? `<button class="link" data-kick="${p.id}" aria-label="Remove ${esc(p.name)}">Remove</button>` : ''}</div>`).join('')}</div>
    <button class="link" data-do="rules">${rules ? 'Hide the rules' : 'How to play'}</button>${rules ? tg ? howT() : how() : ''}
    <div class="end stick">${host() ? `${S.players.length < 8 ? `<button class="btn dim" data-tx='{"t":"bot"}'>Add a bot</button>` : ''}<button class="btn red" data-tx='{"t":"start"}' ${n < min ? 'disabled' : ''}>${n < min ? `Need ${min - n} more` : tg ? 'Start building' : 'Start the robbery'}</button>` : `<p class="note">Waiting for ${esc(P(S.host).name)} to start.</p>`}</div>`;
  },
  bend() {
    const e = S.g.end, i = e.traitor, crew = e.won === 'crew', ps = [...S.players].filter(p => e.pts[p.id]).sort((a, b) => b.score - a.score), front = crew ? ps.find(p => p.id !== i)?.id : i;
    return `${scene(cast(P(front).mask, crew ? undefined : '#ff3a24'), ps.filter(p => p.id !== front).slice(0, 4).map(p => cast(p.mask)))}<div class="gap"></div><div class="over"><h1>${crew ? 'The crew wins' : 'The traitor wins'}</h1><p>${esc(e.why)} ${who(i)} ${i === S.you ? 'were' : 'was'} the traitor.</p></div>
    <div class="score over">${ps.map(p => `<div class="${p.id === i ? 'rat' : ''}">${face(cast(p.mask), 50)}<div><b>${esc(p.name)}</b>${e.pts[p.id].map(x => `<small>+${x[1]} ${esc(x[0])}</small>`).join('') || '<small>Nothing this time</small>'}${e.frames.includes(p.id) ? '<small>Got framed</small>' : ''}</div><em aria-label="${p.score} points in total">${p.score}</em></div>`).join('')}</div>
    <div class="end">${host() ? `<button class="btn red" data-tx='{"t":"again"}'>Play again</button><button class="btn dim" data-tx='{"t":"lobby"}'>Back to the room</button>` : `<p class="note">Waiting for ${esc(P(S.host).name)}.</p>`}</div>`;
  },
};
function html() {
  if (!S) return want ? V.connecting() : V.home();
  if (!ws) return V.connecting();
  if (S.g && !S.g.playing && !['bend', 'tend'].includes(S.phase)) return `<div class="big">${face(cast(P(S.you).mask), 150)}<h1>Game in progress</h1><p>You’re in for the next one. ${S.game === 'traps' ? `This room is on round ${S.g.round} of ${S.g.rounds}.` : 'The museum is being robbed right now.'}</p></div>`;
  return V[S.phase]() + `<div style="text-align:center"><button class="link" data-do="sound">Sound ${sound ? 'on' : 'off'}</button>${host() && S.g && !['bend', 'tend'].includes(S.phase) ? `<button class="link" data-do="abort">End game</button>` : ''}</div>`;
}
// Update in place, so a button is never swapped out from under a finger.
function morph(a, b) {
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) return a.replaceWith(b);
  if (a.nodeType === 3) { if (a.data !== b.data) a.data = b.data; return; }
  if (a.nodeType !== 1) return;
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name) && !(name === 'style' && b.hasAttribute('data-until'))) a.removeAttribute(name);
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  const x = [...a.childNodes], y = [...b.childNodes];
  y.forEach((n, i) => x[i] ? morph(x[i], n) : a.append(n)); x.slice(y.length).forEach(n => n.remove());
}
let lastScreen = '';
const tx2 = { tx, tone, skew: () => skew, morph, esc };
function render() {
  screen.update(S, !!(S && want));
  const game = S && ws && [traps, blackout].find(q => q.owns(S)); for (const q of [traps, blackout]) if (q !== game) q.unmount();
  document.body.classList.toggle('in3d', !!game); if (game) { lastScreen = 'game'; game.mount(app, S, tx2); return clocks(); }
  const t = document.createElement('template'); t.innerHTML = html();
  const key = !S || !ws ? 'home' + !!want : S.phase + (S.g?.round ?? '');
  if (key !== lastScreen) { lastScreen = key; app.replaceChildren(t.content); } else { const d = document.createElement('div'); d.append(t.content); const x = [...app.childNodes], y = [...d.childNodes]; y.forEach((n, i) => x[i] ? morph(x[i], n) : app.append(n)); x.slice(y.length).forEach(n => n.remove()); }
  clocks();
}
let beep = 0;
function clocks() {
  const now = Date.now() + skew;
  document.querySelectorAll('[data-until]').forEach(e => { e.style.width = Math.max(0, Math.min(100, (e.dataset.until - now) / 10 / e.dataset.span)) + '%'; });
  const s = S?.endsAt ? Math.max(0, Math.ceil((S.endsAt - now) / 1000)) : null; if (s === null) return; document.querySelectorAll('[data-clock]').forEach(c => { c.textContent = `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; }); if (s <= 5 && s > 0 && s !== beep && ['build', 'race', 'play', 'meet'].includes(S.phase)) tone(880, .08); beep = s;
}
setInterval(clocks, 200);

/* ---------- input ---------- */
const go = m => { draft.name = $('#name')?.value.trim() || draft.name; if (!draft.name) { err = 'Type your name first.'; render(); $('#name')?.focus(); return; } mem.set('ij_name', draft.name); err = ''; connect({ ...m, name: draft.name }); render(); };
app.addEventListener('submit', e => { e.preventDefault(); draft.code = $('#code').value.trim().toUpperCase(); if (draft.code.length !== 4) { err = 'Room codes have four letters.'; return render(); } go({ t: 'join', code: draft.code }); });
app.addEventListener('input', e => { if (e.target.id === 'name') draft.name = e.target.value; if (e.target.id === 'code') draft.code = e.target.value; });
app.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
  if (d.tx) { tone(180, .07, 'triangle', .06); return tx(JSON.parse(d.tx)); }
  if (d.kick) return tx({ t: 'kick', id: d.kick });
  switch (d.do) {
    case 'create': return go({ t: 'create' });
    case 'rejoin': err = ''; connect(mem.get('ij_seat')); return render();
    case 'cancel': err = ''; return quit();
    case 'rules': rules = !rules; return render();
    case 'sound': sound = !sound; mem.set('ij_sound', sound); return render();
    case 'leave': tx({ t: 'leave' }); mem.set('ij_seat', null); history.replaceState(null, '', location.pathname); draft.code = ''; return quit();
    case 'abort': if (b.dataset.sure) return tx({ t: 'lobby' }); b.dataset.sure = 1; b.textContent = 'Tap again to end'; return;
    case 'share': { const url = location.origin + '/#' + S.code; try { if (navigator.share) await navigator.share({ title: 'Inside Job', text: 'Join my game. Room ' + S.code, url }); else { await navigator.clipboard.writeText(url); copied = true; render(); setTimeout(() => { copied = false; render(); }, 2000); } } catch {} }
  }
});
const seat = mem.get('ij_seat'); if (seat && (!hashCode() || seat.code === hashCode()) && sessionStorage.getItem('ij_seat')) connect(seat);
render();
