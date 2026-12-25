// One screen per job. Each gets the job's private view (v) and returns HTML.
import { face, cast, goose, at } from './art.js';
const arrow = { left: 'M20 6 L8 16 L20 26', up: 'M6 20 L16 8 L26 20', down: 'M6 12 L16 24 L26 12', right: 'M12 6 L24 16 L12 26' };
export const SCREENS = {
  lasers({ v, op, S }) {
    const C = 60, cell = ([x, y]) => [x * C, y * C], beam = ([x, y], hot) => { const [a, b] = [x * C, y * C]; return `<rect x="${a + 2}" y="${b + 2}" width="${C - 4}" height="${C - 4}" fill="#d8301f" opacity="${hot ? .28 : .22}"/><path d="M${a + 6} ${b + 6} L${a + C - 6} ${b + C - 6} M${a + C - 6} ${b + 6} L${a + 6} ${b + C - 6}" stroke="${hot ? '#b98' : '#ff6a4d'}" stroke-width="4" ${hot ? 'stroke-dasharray="5 5"' : ''}/>`; };
    const [gx, gy] = cell(v.goose), [ex, ey] = cell(v.exit), w = v.w * C, h = v.h * C;
    return `<svg class="board" role="img" aria-label="Floor plan. Goose in column ${v.goose[0] + 1}, row ${v.goose[1] + 1}. Door in column ${v.exit[0] + 1}, row 1." viewBox="0 0 ${w} ${h}"><defs><radialGradient id="glow"><stop offset="0" stop-color="#b87a40"/><stop offset="1" stop-color="#b87a40" stop-opacity="0"/></radialGradient></defs><rect width="${w}" height="${h}" fill="#2a1817"/><circle cx="${gx + 30}" cy="${gy + 30}" r="130" fill="url(#glow)"/>${Array.from({ length: v.w - 1 }, (_, i) => `<path d="M${(i + 1) * C} 0 V${h}" stroke="#120a0a" stroke-width="3"/>`).join('')}${Array.from({ length: v.h - 1 }, (_, i) => `<path d="M0 ${(i + 1) * C} H${w}" stroke="#120a0a" stroke-width="3"/>`).join('')}<rect x="${ex + 5}" y="${ey + 5}" width="${C - 10}" height="${C - 5}" fill="#0b0708" stroke="#efe3c8" stroke-width="3"/><circle cx="${ex + 23}" cy="${ey + 26}" r="4" fill="#f0c98a"/><circle cx="${ex + 37}" cy="${ey + 26}" r="4" fill="#f0c98a"/>${v.hit.map(c => beam(c, 1)).join('')}${v.traps.map(c => beam(c)).join('')}${at(gx + 4, gy + 7, .28, goose)}</svg>` +
      (op ? `<div class="keys k4">${Object.keys(arrow).map(d => `<button class="key" data-job='{"dir":"${d}"}' aria-label="Move ${d}"><svg aria-hidden="true" width="32" height="32"><path d="${arrow[d]}" fill="none" stroke="currentColor" stroke-width="5"/></svg></button>`).join('')}</div>` : `<p class="hint">Red crosses are lasers only you can see.</p>`);
  },
  safe({ v, op }) {
    const dials = `<div class="dials">${Array.from({ length: v.len }, (_, i) => `<div class="dial ${v.entry[i] == null ? '' : 'on'}"><b>${v.entry[i] ?? '·'}</b><small>${i + 1}</small></div>`).join('')}</div>`;
    return `<div class="safe">${dials}</div>` + (op ? `<div class="keys k3">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button class="key num" data-job='{"n":${n}}'>${n}</button>`).join('')}<button class="key" data-job='{"del":1}'>Undo</button><button class="key num" data-job='{"n":0}'>0</button><button class="key go" data-job='{"go":1}' ${v.entry.length === v.len ? '' : 'disabled'}>Open</button></div>`
      : `<div class="clue"><span>What you know</span>${v.clues.map(([i, d]) => `<strong>Number ${i + 1} is ${d}</strong>`).join('')}</div>`);
  },
  quiet({ v, S, esc }) {
    const me = v.pos[S.you] ?? 0, done = me >= v.need;
    return `<div class="noise"><div class="lbl"><span>Noise</span><span>${v.noise > 70 ? 'Stop!' : v.noise > 45 ? 'Careful' : 'Quiet'}</span></div><div class="meter ${v.noise > 70 ? 'hot' : ''}"><i style="width:${Math.min(100, v.noise)}%"></i></div></div>
      <div class="lanes">${S.players.filter(p => p.id in v.pos).map(p => `<div class="lane"><span>${esc(p.name)}</span><div class="track"><i style="left:${v.pos[p.id] / v.need * 100}%">${face(cast(p.mask), 40)}</i></div></div>`).join('')}</div>
      <button class="step" data-fast='{"step":1}' ${done ? 'disabled' : ''}>${done ? 'You made it. Shh.' : 'Sneak'}</button>`;
  },
  switches({ v, S }) {
    return `<div class="order"><span>Get someone to pull</span><strong>${v.order ? v.order.name : 'Wait…'}</strong>${v.order ? `<div class="bar"><i data-until="${v.order.until}" data-span="14"></i></div>` : ''}</div>
      <p class="hint">${v.done} of ${v.goal} lights out</p><div class="sw">${v.mine.map(n => `<button class="key" data-job='${JSON.stringify({ pull: n })}'>${n}</button>`).join('')}</div>`;
  },
  forgery({ v, result }) {
    return `<div class="clue"><span>Your clue</span><strong>${v.clue || 'No clue'}</strong></div>
      <div class="gallery">${v.items.map((o, i) => `<button class="frame ${v.real === i ? 'real' : ''}" aria-pressed="${v.pick === i}" aria-label="Portrait ${i + 1}" data-job='{"i":${i}}'>${face(o, 84)}<small>${v.real === i ? 'Real' : i + 1}</small></button>`).join('')}</div><p class="hint">${v.picked.length} picked. It closes when everyone has.</p>`;
  },
};
