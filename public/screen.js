// Full screen, plus small guards against leaving a game by accident. Lives outside #app, so it works on every screen.
const root = document.documentElement, nav = navigator, enter = root.requestFullscreen || root.webkitRequestFullscreen, exit = document.exitFullscreen || document.webkitExitFullscreen;
const can = !!enter && (document.fullscreenEnabled || document.webkitFullscreenEnabled), full = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
const app = nav.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches && !full(); // opened from the home screen
const ios = /iPhone|iPod|iPad/.test(nav.userAgent);
let inRoom = false, playing = false, phase = '', lock = null, hush = 0;

const btn = Object.assign(document.createElement('button'), { className: 'fs', type: 'button' });
const note = Object.assign(document.createElement('p'), { className: 'fsnote', hidden: true }); note.setAttribute('role', 'status');
const help = document.createElement('dialog'); help.className = 'fshelp'; help.setAttribute('aria-labelledby', 'fsh');
help.innerHTML = `<h2 id="fsh">Full screen</h2>${ios ? `<p>iPhones only allow this from the Home Screen:</p><ol><li>Tap Share in your browser.</li><li>Tap Add to Home Screen.</li><li>Open Inside Job from there and type the room code.</li></ol>` : `<p>This browser doesn’t allow full screen. Try opening the link in Chrome.</p>`}<form method="dialog"><button class="btn">Got it</button></form>`;
document.body.append(btn, note, help);

const say = (t, ms) => { note.textContent = t; note.hidden = false; clearTimeout(hush); hush = setTimeout(() => { note.hidden = true; }, ms); };
const paint = () => { const f = full(); btn.textContent = f ? 'Exit full screen' : 'Full screen'; btn.hidden = app || (!inRoom && !f) || !['lobby', 'build'].includes(phase) || (f && playing); };
async function awake() { try { if (inRoom && !lock && !document.hidden) { lock = await nav.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } else if (!inRoom && lock) await lock.release(); } catch {} }

btn.addEventListener('click', async () => {
  if (!can) return help.showModal();
  try { if (full()) await exit.call(document); else { await enter.call(root, { navigationUI: 'hide' }); nav.keyboard?.lock?.(['Escape'])?.catch(() => {}); } } catch { say('Full screen didn’t open. Tap it once more.', 3000); }
});
for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, paint);
document.addEventListener('visibilitychange', awake);
addEventListener('beforeunload', e => { if (playing) { e.preventDefault(); e.returnValue = ''; } });
// One spare history step, so a single accidental Back only warns. Browsers ignore steps added without a tap.
document.addEventListener('click', () => { if (inRoom && !history.state?.room) history.pushState({ room: 1 }, ''); });
addEventListener('popstate', () => { if (inRoom && !history.state?.room) say('Go back again to leave the game.', 3500); });

export function update(S, seated) {
  inRoom = seated; phase = S?.phase || ''; playing = !!(seated && S?.g && !['lobby', 'bend', 'tend'].includes(phase)); paint(); awake();
}
