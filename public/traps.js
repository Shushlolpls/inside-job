// Trap Makers build and race screens. They own their DOM while mounted, so the runner stays smooth.
import { inner, cast } from './art.js';
import { renderer } from './stage.js';
import { stage3 } from './course.js';
import { W, H, HZ, PARTS, RULES, mix, blank, safeCol, cost, world, spawn, step, sawY, flameOn, flameWarn, dartX, secOf } from './trapsim.js';
let U = null; // mounted screen
const imgs = {}, face = i => imgs[i] ||= Object.assign(new Image(), { src: 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="120" height="128" viewBox="0 -14 200 214">${inner(cast(i))}</svg>`) });
const NAMES = Object.fromEntries(Object.entries(PARTS).map(([k, v]) => [k, v.name]));

/* ---------- drawing ---------- */
function draw(c, w, t, cam, s, o = {}) {
  const { width: cw, height: ch } = c.canvas, z = o.z; c.setTransform(1, 0, 0, 1, 0, 0);
  c.setTransform(z, 0, 0, z, -cam * z, 0);
  const x0 = Math.max(0, Math.floor(cam) - 1), x1 = Math.min(w.cols + 2, Math.ceil(cam + cw / z) + 1), R = (f, x, y, a, b) => { c.fillStyle = f; c.fillRect(x, y, a, b); };
  for (let x = x0; x < x1; x++) for (let y = 0; y < H; y++) {
    const k = w.cell(x, y); if (o.grid && !safeCol(x)) { c.strokeStyle = '#efe3c822'; c.lineWidth = .03; c.strokeRect(x, y, 1, 1); }
    if (k === '#') { R('#6b4630', x, y, 1, 1); R('#93643f', x, y, 1, .16); R('#4a2e20', x, y + .94, 1, .06); R('#4a2e20', x + .95, y, .05, 1); }
    if (k === 'I') { R('#7fa9b5', x, y, 1, 1); R('#dff3f4', x, y, 1, .16); c.strokeStyle = '#dff3f4'; c.lineWidth = .06; c.beginPath(); c.moveTo(x + .2, y + .75); c.lineTo(x + .5, y + .4); c.stroke(); }
    if (k === 'C') { const q = s?.cr[x + ',' + y], a = q === undefined ? 99 : s.t - q; if (a <= 22 || a >= 170 || q === undefined) { const j = a <= 22 ? (a % 4 < 2 ? .05 : -.05) : 0; R('#a08a63', x + j, y, 1, .8); c.strokeStyle = '#2a1817'; c.lineWidth = .07; c.beginPath(); c.moveTo(x + .3 + j, y); c.lineTo(x + .45 + j, y + .4); c.lineTo(x + .3 + j, y + .8); c.moveTo(x + .7 + j, y); c.lineTo(x + .6 + j, y + .5); c.stroke(); } }
    if (k === 'S') { R('#6b4630', x, y + .4, 1, .6); R('#efe3c8', x + .06, y, .88, .16); c.strokeStyle = '#c9b491'; c.lineWidth = .08; c.beginPath(); for (let i = 0; i < 4; i++) c.lineTo(x + (i % 2 ? .75 : .25), y + .16 + i * .09); c.stroke(); }
    if (k === 'F') { R('#3a3331', x, y, 1, 1); R('#16100f', x + .22, y, .56, .22); if (flameWarn(t)) R('#ffdf8a', x + .3, y - .12, .4, .16); }
    if (k === 'D') { R('#3a3331', x, y, 1, 1); R('#e6d8b8', x + .12, y + .24, .55, .52); R('#16100f', x, y + .4, .3, .2); }
    if (k === '^') { c.fillStyle = '#efe3c8'; c.beginPath(); for (let i = 0; i < 3; i++) { c.moveTo(x + i / 3, y + 1); c.lineTo(x + i / 3 + .167, y + .45); c.lineTo(x + (i + 1) / 3, y + 1); } c.fill(); }
  }
  for (const [x, y] of w.saws) { c.fillStyle = '#d5cdbd'; c.beginPath(); for (let i = 0; i < 16; i++) { const r = i % 2 ? .3 : .46; c.lineTo(x + .5 + Math.cos(i * .393) * r, y + .5 + Math.sin(i * .393) * r); } c.fill(); c.fillStyle = '#b3241a'; c.beginPath(); c.arc(x + .5, y + .5, .13, 0, 7); c.fill(); }
}
const ICON = { l: 'M22 6 L8 16 L22 26', r: 'M10 6 L24 16 L10 26', j: 'M6 21 L16 8 L26 21' };
const pad = `<div class="pad">${[['l', 1, 'Left'], ['r', 2, 'Right'], ['j', 4, 'Jump']].map(([k, b, n]) => `<button class="key" data-b="${b}" aria-label="${n}"><svg aria-hidden="true" width="40" height="40" viewBox="0 0 32 32"><path d="${ICON[k]}" fill="none" stroke="currentColor" stroke-width="5"/></svg></button>`).join('')}</div>`;

/* ---------- mount ---------- */
export const owns = S => S.game === 'traps' && ['build', 'race'].includes(S.phase) && S.g?.playing;
export function mount(root, S, x) { // x: { tx, tone, name, skew, esc }
  const id = S.phase + S.g.round + S.code; if (U?.id === id) { U.S = S; U.x = x; U.sync(); return; }
  unmount(); root.replaceChildren(); const el = document.createElement('div'); el.className = 'tm'; root.append(el);
  U = { id, S, x, el, inp: 0, raf: 0, off: [] }; const ptr = new Map();
  const calc = () => { U.inp = 0; ptr.forEach(b => U.inp |= b); el.querySelectorAll('[data-b]').forEach(k => k.classList.toggle('dn', !!(U.inp & k.dataset.b))); };
  const on = (t, n, f, o) => { t.addEventListener(n, f, o); U.off.push(() => t.removeEventListener(n, f, o)); };
  const at = e => { const b = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-b]'); return b ? +b.dataset.b : 0; };
  on(el, 'pointerdown', e => { if (e.target.closest('[data-b]')) { e.preventDefault(); e.target.releasePointerCapture?.(e.pointerId); ptr.set(e.pointerId, at(e)); calc(); } });
  on(window, 'pointermove', e => { if (ptr.has(e.pointerId)) { ptr.set(e.pointerId, at(e)); calc(); } });
  for (const n of ['pointerup', 'pointercancel']) on(window, n, e => { if (ptr.delete(e.pointerId)) calc(); });
  on(el, 'contextmenu', e => e.preventDefault()); on(window, 'blur', () => { ptr.clear(); calc(); });
  const KEY = { ArrowLeft: 1, a: 1, ArrowRight: 2, d: 2, ArrowUp: 4, w: 4, ' ': 4 };
  on(window, 'keydown', e => { const b = KEY[e.key]; if (b && U.playing?.()) { e.preventDefault(); ptr.set(e.key, b); calc(); } }); on(window, 'keyup', e => { if (ptr.delete(e.key)) calc(); });
  if (!renderer()) { el.innerHTML = '<div class="big"><h1>No 3D here</h1><p>This browser can’t show 3D graphics. Try Chrome or Safari on another device.</p></div>'; U.sync = () => {}; return; }
  (S.phase === 'build' ? build : race)(U, on); U.sync();
}
export function unmount() { if (!U) return; cancelAnimationFrame(U.raf); U.off.forEach(f => f()); U.drop?.(); U.el.remove(); U = null; }
export function message(m) { U?.msg?.(m); }

const ruleList = rs => rs.map(r => `<b>${RULES[r].name}</b>`).join(', ');
const turn = (i, rs) => rs.includes('swap') ? (i & 4) | (i & 1 ? 2 : 0) | (i & 2 ? 1 : 0) : i;
/* ---------- build ---------- */
function build(u, on) {
  const { g } = u.S, tw = mix(g.rules), has = k => g.rules.includes(k), tools = ['#', ...g.hand, '.'], KEEP = 'ij_t' + u.S.code + g.round; let grid = blank(), tool = '#', undo = [], test = false, s = null, t = 0, acc = 0, prev = 0, log = [], rest = 0, clean = false, note = '';
  try { const k = sessionStorage.getItem(KEEP); if (k?.length === W * H) grid = k; } catch {}
  u.el.innerHTML = `<div class="top"><span>Round ${g.round} of ${g.rounds}</span><span class="clock" data-clock></span></div><div class="bar"><i data-until="${u.S.endsAt}" data-span="100"></i></div>
    <div><h2>Build your trap</h2><p class="hint">${g.rules.length ? `Rules: ${ruleList(g.rules)}.` : 'Make it nasty, but you have to clear it yourself.'}${g.picker === u.S.you ? ' You came last, so you get 2 extra trap points.' : ''}</p></div>
    <div class="tmc" role="img" aria-label="Your trap section"></div>
    <p class="st" role="status"></p><div class="ed"><div class="tools">${tools.map(c => `<button class="key" data-tool="${c}"><canvas width="68" height="68" aria-hidden="true"></canvas><span>${c === '.' ? 'Erase' : NAMES[c]}</span><small>${c === '.' ? '' : PARTS[c].cost || 'free'}</small></button>`).join('')}</div>
    <div class="row3"><button class="btn dim" data-a="undo">Undo</button><button class="btn dim" data-a="clear">Clear</button><button class="btn" data-a="test">Test it</button></div><button class="btn red" data-a="done">I’m ready</button></div>
    <div class="pl" hidden>${pad}<button class="btn dim" data-a="edit">Back to building</button></div>`;
  const $ = q => u.el.querySelector(q), cv = $('.tmc'), st = $('.st'), gl = renderer().domElement; cv.append(gl); let view = null; u.drop = () => view?.dispose();
  u.el.querySelectorAll('[data-tool]').forEach(b => { const k = b.dataset.tool, q = b.querySelector('canvas').getContext('2d'); if (k === '.') { q.strokeStyle = '#ff6a4d'; q.lineWidth = 7; q.beginPath(); q.moveTo(16, 16); q.lineTo(52, 52); q.moveTo(52, 16); q.lineTo(16, 52); q.stroke(); return; }
    const m = blank().replace(/#/g, '.').split(''); m[W * 6 + 3] = k; const full = document.createElement('canvas'); full.width = W * 68; full.height = H * 68; draw(full.getContext('2d'), world([m.join('')]), 0, 0, null, { z: 68, pits: false }); q.drawImage(full, 3 * 68, 6 * 68, 68, 68, 0, 0, 68, 68); });
  const save = () => { try { sessionStorage.setItem(KEEP, grid); } catch {} };
  const left = () => u.S.g.budget - cost(grid), saved = () => u.S.g.saved.includes(u.S.you), done = () => u.S.g.done.includes(u.S.you);
  u.playing = () => test;
  u.sync = () => {
    u.el.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tool === tool)); $('.ed').hidden = test; $('.pl').hidden = !test; u.el.classList.toggle('full', test); u.el.classList.toggle('testing', test); gl.classList.toggle('flip', test && has('flip'));
    $('[data-a=done]').disabled = !saved(); $('[data-a=done]').textContent = done() ? `Waiting. ${u.S.g.done.length} of ${u.S.players.filter(p => p.on && u.S.g.ids.includes(p.id)).length} ready` : saved() ? 'I’m ready' : 'Clear it to lock it in';
    st.textContent = note || (test ? 'Get to the flag on the right.' : `${left()} of ${u.S.g.budget} trap points left. ${saved() ? clean ? 'Locked in.' : 'Your last cleared version is safe.' : 'Not locked in yet.'}`);
  };
  const put = e => { if (!view) return; const b = cv.getBoundingClientRect(), [x, y] = view.pick((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); if (x < 0 || y < 0 || x >= W || y >= H) return;
    if (safeCol(x)) { note = 'The ends stay clear so people can land.'; return u.sync(); } const i = y * W + x; if (grid[i] === tool) return; const n = grid.slice(0, i) + tool + grid.slice(i + 1); if (cost(n) > u.S.g.budget) { note = 'No trap points left. Erase something first.'; return u.sync(); }
    note = ''; grid = n; clean = false; save(); if (done()) u.x.tx({ t: 'undone' }); u.sync(); };
  let paint = null; on(cv, 'pointerdown', e => { if (test) return; e.preventDefault(); undo.push(grid); if (undo.length > 40) undo.shift(); paint = e.pointerId; put(e); if (undo.at(-1) === grid) undo.pop(); }); on(window, 'pointermove', e => { if (paint === e.pointerId) put(e); }); for (const n of ['pointerup', 'pointercancel']) on(window, n, () => { paint = null; });
  const reset = () => { s = spawn(0); s.held = true; log = []; rest = 0; };
  on(u.el, 'click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; if (b.dataset.tool) { tool = b.dataset.tool; note = ''; u.sync(); }
    switch (b.dataset.a) { case 'undo': if (undo.length) { grid = undo.pop(); clean = false; note = ''; save(); } break; case 'clear': undo.push(grid); grid = blank(); clean = false; note = ''; save(); break; case 'test': test = true; note = ''; reset(); acc = 0; prev = 0; break; case 'edit': test = false; note = ''; s = null; break; case 'done': u.x.tx({ t: done() ? 'undone' : 'done' }); break; default: return; } u.sync(); });
  u.msg = m => { if (m.t === 'saved') { note = m.ok ? 'Cleared! Your section is locked in.' : 'That run didn’t count. Try once more.'; clean = m.ok; u.sync(); } };
  let w = null, wg = ''; const loop = now => { if (U !== u) return; u.raf = requestAnimationFrame(loop); if (wg !== grid) { w = world([grid]); wg = grid; view?.dispose(); view = stage3(w, { grid: true, flags: [{ x: W - 1, end: true }] }); } const dt = Math.min(.1, (now - (prev || now)) / 1000); acc = Math.min(acc + dt * HZ, 8); prev = now;
    while (acc >= 1) { acc--; t++; if (!test) continue; if (rest) { if (!--rest) reset(); continue; } const i = turn(u.inp, g.rules), ev = step(s, i, w, tw); if (log.length && log.at(-1)[0] === i) log.at(-1)[1]++; else log.push([i, 1]); if (ev.jump) u.x.tone(260, .08, 'triangle', .05, 380); if (ev.spring) u.x.tone(300, .2, 'triangle', .07, 800);
      if (s.dead) { rest = 24; view.boom(s.x, s.y, true); u.x.tone(300, .25, 'sawtooth', .06, 70); note = 'Ouch. Again.'; u.sync(); } else if (s.x >= W - 1.4 && s.on) { u.x.tx({ t: 'section', grid, proof: log }); test = false; s = null; note = 'Checking your run…'; u.x.tone(440, .3, 'triangle', .1, 880); u.sync(); break; } else if (s.t > 5300) reset(); }
    view.frame({ t: test && s ? s.t : t, dt, me: test ? s : null, mask: u.S.players.find(p => p.id === u.S.you).mask, dead: rest > 0, mode: test ? 'chase' : 'build', dark: test && has('dark'), box: { w: cv.clientWidth, h: cv.clientHeight } }); }; u.raf = requestAnimationFrame(loop);
}

/* ---------- race ---------- */
function race(u, on) {
  const R = u.S.g.race, rules = u.S.g.rules, tw = mix(rules), w = world(R.secs.map(s => s.grid)), P = id => u.S.players.find(p => p.id === id) || { name: 'Someone', mask: 0 }, own = s => s.by === u.S.you ? 'Your trap' : s.by ? `${P(s.by).name}’s trap` : 'The house';
  u.el.innerHTML = `<div class="top"><span>Round ${u.S.g.round} of ${u.S.g.rounds}</span><span class="clock" data-clock></span></div>${rules.length ? `<p class="hint">${ruleList(rules)}</p>` : ''}<div class="prog" aria-hidden="true"></div><div class="tmc" role="img" aria-label="The race"></div><p class="st" role="status"></p><div class="grow"></div>${pad}`;
  const $ = q => u.el.querySelector(q), cv = $('.tmc'), st = $('.st'), prog = $('.prog'), gl = renderer().domElement; cv.append(gl); u.el.classList.add('full'); gl.classList.toggle('flip', rules.includes('flip')); const others = {};
  let prev = 0, sec = R.at, s = spawn(Math.min(sec, R.secs.length - 1)), rest = 0, fin = R.fin.includes(u.S.you), lastTx = 0, said = '', saidAt = 0, lastN = 9; s.held = true;
  const flags = [...R.secs.map((q, i) => ({ x: i * W + .1, label: own(q) })), { x: R.secs.length * W, end: true, label: 'The end' }];
  const view = stage3(w, { flags }); u.drop = () => { view.dispose(); gl.classList.remove('flip'); };
  const tick = () => (Date.now() + u.x.skew() - u.S.g.race.start) / 1000 * HZ; const say = m => { said = m; saidAt = Date.now(); st.textContent = m; };
  u.playing = () => !fin; u.sync = () => { if (u.S.g.race?.fin.includes(u.S.you) && !fin) fin = true; };
  u.msg = m => { if (m.t === 'p') for (const id in m.d) if (id !== u.S.you) { const o = others[id] ||= { x: m.d[id][0], y: m.d[id][1] }; [o.tx, o.ty] = m.d[id]; if (Math.abs(o.tx - o.x) > 3) { o.x = o.tx; o.y = o.ty; } }
    if (m.t === 'splat') { view.splat(m.x, m.y); const me = m.id === u.S.you; if (m.by === u.S.you && !me) { say(`You got ${P(m.id).name}!`); u.x.tone(520, .2, 'triangle', .08, 1040); } else if (me && m.by && !(m.by === u.S.you)) say(`${P(m.by).name} got you.`); else if (me) say(m.by ? 'You fell for your own trap.' : 'The house got you.'); } };
  const loop = now => { if (U !== u) return; u.raf = requestAnimationFrame(loop); const dt = Math.min(.1, (now - (prev || now)) / 1000), T = tick(); prev = now; const mask = P(u.S.you).mask;
    if (T < 0) { const n = Math.ceil(-T / HZ); if (n !== lastN && n <= 3) { lastN = n; u.x.tone(330, .12, 'square', .05); } st.textContent = `${n > 3 ? 'Get ready' : n}`; s.t = 0; }
    else { if (lastN) { lastN = 0; u.x.tone(660, .35, 'square', .05); say('Go!'); }
      if (T - s.t > 40) s.t = Math.floor(T) - 1; // back from a hidden tab: skip ahead, don't fast-forward
      while (s.t < Math.floor(T)) { if (fin) { s.t++; continue; } if (rest) { s.t++; if (!--rest) { const k = s.t; s = spawn(sec, k); s.held = true; } continue; }
        const ev = step(s, turn(u.inp, rules), w, tw); if (ev.jump) u.x.tone(260, .08, 'triangle', .05, 380); if (ev.spring) u.x.tone(300, .2, 'triangle', .07, 800);
        if (s.dead) { rest = 36; view.boom(s.x, s.y, true); u.x.tx({ t: 'die', x: s.x, y: s.y }); u.x.tone(300, .3, 'sawtooth', .07, 70); try { navigator.vibrate?.(80); } catch {} }
        else if (secOf(s.x) > sec && s.on) { sec = secOf(s.x); u.x.tx({ t: 'pos', x: s.x, y: s.y }); if (sec >= R.secs.length) { fin = true; view.party(R.secs.length * W); say('You made it!'); u.x.tone(440, .5, 'triangle', .1, 880); } else say(own(R.secs[sec])); }
        else if (secOf(s.x) < sec && s.x < sec * W - 1) s.x = sec * W - 1; }
      if (Date.now() - lastTx > 100 && !rest) { lastTx = Date.now(); if (!fin) u.x.tx({ t: 'pos', x: s.x, y: s.y }); else if (!u.S.g.race?.fin.includes(u.S.you)) u.x.tx({ t: 'pos', x: R.secs.length * W + .5, y: s.y }); }
      if (Date.now() - saidAt > 2200) st.textContent = fin ? `Finished. ${u.S.g.race?.fin.length || 1} home.` : sec < R.secs.length ? own(R.secs[sec]) : ''; }
    for (const id in others) { const o = others[id]; o.x += (o.tx - o.x) * .25; o.y += (o.ty - o.y) * .25; }
    const lead = fin ? Object.entries(others).filter(([id]) => !u.S.g.race?.fin.includes(id)).map(e => e[1]).sort((a, b) => b.x - a.x)[0] : null;
    view.frame({ t: Math.max(0, s.t), dt, me: s, mask, dead: rest > 0, focus: lead || s, dark: rules.includes('dark') && !fin, mode: 'chase', box: { w: cv.clientWidth, h: cv.clientHeight }, others: Object.entries(others).filter(([id]) => P(id).on !== false).map(([id, o]) => ({ ...o, id, mask: P(id).mask, name: P(id).name })) });
    const end = R.secs.length * W, bits = [...Object.entries(others).map(([id, o]) => [P(id).mask, o.x]), [mask, s.x, 1]]; while (prog.children.length < bits.length) prog.append(new Image()); bits.forEach(([m, x, me], i) => { const q = prog.children[i]; if (q.dataset.m != m) { q.dataset.m = m; q.src = face(m).src; q.alt = ''; } q.classList.toggle('me', !!me); q.style.left = Math.min(100, x / end * 100) + '%'; });
  }; u.raf = requestAnimationFrame(loop);
}
