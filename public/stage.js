// Shared 3D stage: one renderer, masked guests, labels and particles.
import * as T from './vendor/three.js';
import { inner, cast, CLOAK } from './art.js';
let R = null, quality = 2, slow = 0, last = 0, failed = false;
export function renderer() {
  if (R || failed) return R;
  try { R = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); } catch { failed = true; return null; }
  R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.15; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.domElement.className = 'stage'; return R;
}
export function draw(scene, cam, box) { // sizes to its box and drops quality on slow phones
  const c = R.domElement, w = box?.w || c.clientWidth || 300, h = box?.h || c.clientHeight || 300, d = Math.min(devicePixelRatio || 1, [.8, 1.15, 1.75][quality]);
  if (c.width !== Math.floor(w * d) || c.height !== Math.floor(h * d)) { R.setPixelRatio(d); R.setSize(w, h, false); }
  cam.aspect = w / h; cam.updateProjectionMatrix(); R.render(scene, cam);
  const n = performance.now(), f = n - last; last = n; if (f < 400) slow = f > 30 ? slow + 1 : Math.max(0, slow - .5); if (slow > 50 && quality) { quality--; slow = 0; if (!quality) R.shadowMap.enabled = false; }
}
export const quiet = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
const mats = {}; export const mat = (color, o = {}) => mats[color + JSON.stringify(o)] ||= new T.MeshStandardMaterial({ color, roughness: .8, ...o });
export const paint = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
const faces = {};
export function faceTex(i, bare = true) { const k = i + (bare ? 'b' : ''); if (faces[k]) return faces[k];
  const t = faces[k] = paint(256, 274, () => {}), im = new Image(); im.onload = () => { t.image.getContext('2d').drawImage(im, 0, 0, 256, 274); t.needsUpdate = true; };
  im.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="256" height="274" viewBox="${bare ? '40 18 120 172' : '0 -14 200 214'}" preserveAspectRatio="none">${inner({ ...cast(i), bare })}</svg>`); return t; }
export const mesh = (g, m, x = 0, y = 0, z = 0, sh = true) => { const q = new T.Mesh(g, m); q.position.set(x, y, z); q.castShadow = sh; q.receiveShadow = sh; return q; };

const G = {
  robe: new T.LatheGeometry([[.4, .12], [.37, .4], [.27, .85], [.31, 1.08], [.2, 1.2], [0, 1.24]].map(p => new T.Vector2(...p)), 14), hood: new T.SphereGeometry(.31, 16, 12), boot: new T.SphereGeometry(.13, 8, 6), hand: new T.SphereGeometry(.095, 8, 6),
  face: (() => { const g = new T.PlaneGeometry(.54, .68, 8, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -1.5 * p.getX(i) ** 2); g.computeVertexNormals(); return g; })(),
  bar: new T.CylinderGeometry(.12, .2, .5, 4, 1).rotateY(Math.PI / 4).rotateZ(Math.PI / 2).scale(1, .8, 1) };
const HATS = [
  () => [], c => [mesh(new T.CylinderGeometry(.24, .21, .4, 14), mat('#120c0d'), 0, 1.92), mesh(new T.CylinderGeometry(.42, .42, .04, 18), mat('#120c0d'), 0, 1.72), mesh(new T.CylinderGeometry(.225, .225, .08, 14), c, 0, 1.79)],
  () => [-1, 1].map(k => { const m = mesh(new T.ConeGeometry(.09, .42, 8), mat('#c9b68c'), k * .24, 1.86); m.rotation.z = -k * .45; return m; }),
  () => [mesh(new T.CylinderGeometry(.27, .24, .14, 10), mat('#dba637', { metalness: .7, roughness: .3 }), 0, 1.75), ...[0, 1, 2, 3, 4].map(i => { const a = i / 5 * 6.283; return mesh(new T.ConeGeometry(.075, .22, 4), mat('#dba637', { metalness: .7, roughness: .3 }), Math.sin(a) * .24, 1.9, Math.cos(a) * .24); })],
  () => [mesh(new T.SphereGeometry(.35, 14, 10), mat('#0d090a', { roughness: .5 }), 0, 1.55, -.07), mesh(new T.CylinderGeometry(.33, .28, .5, 12), mat('#0d090a', { roughness: .5 }), 0, 1.28, -.1)],
  () => [mesh(new T.CylinderGeometry(.09, .09, .3, 10), mat('#efe3c8'), 0, 1.9), mesh(new T.ConeGeometry(.055, .18, 8), new T.MeshBasicMaterial({ color: '#ffb347' }), 0, 2.13, 0, false), mesh(new T.CylinderGeometry(.18, .2, .05, 12), mat('#8d7a5c'), 0, 1.75)],
  c => [-1, 1].flatMap(k => { const m = mesh(new T.ConeGeometry(.13, .5, 8), c, k * .3, 1.82); m.rotation.z = -k * 1; return [m, mesh(new T.SphereGeometry(.075, 8, 6), mat('#e0b050', { metalness: .6, roughness: .3 }), k * .52, 1.95)]; }),
  () => [mesh(new T.TorusGeometry(.315, .025, 6, 20), mat('#0b0708'), 0, 1.58, -.02)].map(m => (m.rotation.x = 1.5, m))];
export function guest(i) { // faces +z, 1.75 tall
  const g = new T.Group(), body = new T.Group(), own = [], c = new T.MeshStandardMaterial({ color: CLOAK[i], roughness: .85 }), bone = new T.MeshStandardMaterial({ color: '#e6d8b8', roughness: .7 }), dark = new T.MeshStandardMaterial({ color: '#1c1213' }), f = new T.MeshStandardMaterial({ map: faceTex(i), alphaTest: .4, roughness: .6, side: T.DoubleSide, emissive: '#ffffff', emissiveMap: faceTex(i), emissiveIntensity: .1 }); own.push(c, bone, dark, f);
  const head = new T.Group(), hood = mesh(G.hood, c, 0, 1.5, -.04), mask = mesh(G.face, f, 0, 1.47, .3); hood.scale.set(1, 1.12, 1); head.add(hood, mask, ...HATS[i](c));
  const feet = [-1, 1].map(k => { const m = mesh(G.boot, dark, k * .15, .1, .04); m.scale.set(1, .75, 1.45); g.add(m); return m; }), hands = [-1, 1].map(k => { const m = mesh(G.hand, bone, k * .4, .82, .08); body.add(m); return m; });
  const bar = mesh(G.bar, mat('#ffc23d', { metalness: .75, roughness: .25, emissive: '#7a4a00' }), 0, .92, .46); bar.visible = false; body.add(mesh(G.robe, c), head, bar); g.add(body); let ph = 0, v = 0;
  g.userData = { body, head, mats: own, carry(on) { bar.visible = !!on; },
    move(sp, dt, air = false) { v += (sp - v) * Math.min(1, dt * 12); ph += dt * (3 + v * 2.1); const k = Math.min(1, v / 4), q = Math.sin(ph); feet.forEach((m, i) => { const s = i ? 1 : -1; m.position.z = air ? .02 - s * .16 : .04 + q * s * .3 * k; m.position.y = air ? .16 : .1 + Math.max(0, Math.cos(ph) * s) * .14 * k; }); hands.forEach((m, i) => { const s = i ? 1 : -1; m.position.set(s * (bar.visible ? .27 : .4), air ? 1.25 : bar.visible ? .92 : .82, bar.visible ? .42 : .08 - q * s * .25 * k); });
      body.position.y = air ? 0 : Math.abs(Math.cos(ph)) * .07 * k + Math.sin(ph * .5) * .008; body.rotation.x = .16 * k; body.rotation.z = q * .06 * k; head.rotation.z = -q * .05 * k; },
    ghost(on) { for (const m of own) { m.transparent = on; m.opacity = on ? .4 : 1; m.needsUpdate = true; } g.traverse(o => { if (o.isMesh) o.castShadow = !on; }); } };
  return g;
}
export function label(text, size = .34, color = '#efe3c8') {
  const t = paint(512, 96, (c, w, h) => { c.font = '700 60px "Grenze Gotisch",serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 14; c.strokeStyle = '#170d0e'; c.strokeText(text, w / 2, h / 2, w - 20); c.fillStyle = color; c.fillText(text, w / 2, h / 2, w - 20); });
  const s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false })); s.scale.set(size * 5.33, size, 1); return s;
}
export function sparks(scene, n = 160) {
  const p = new Float32Array(n * 3).fill(-99), col = new Float32Array(n * 3), v = Array.from({ length: n }, () => ({ l: 0 })), g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3));
  const o = new T.Points(g, new T.PointsMaterial({ size: .16, vertexColors: true, transparent: true, depthWrite: false })); o.frustumCulled = false; scene.add(o); let k = 0; const c = new T.Color();
  return { burst(x, y, z, colors, m = 24, f = 4) { for (let i = 0; i < m; i++) { const q = v[k], a = Math.random() * 6.283, s = f * (.3 + Math.random() * .7); p.set([x, y, z], k * 3); c.set(colors[i % colors.length]).toArray(col, k * 3); Object.assign(q, { l: .5 + Math.random() * .6, x: Math.cos(a) * s, z: Math.sin(a) * s, y: f * (.4 + Math.random()) }); k = (k + 1) % n; } g.attributes.color.needsUpdate = true; },
    tick(dt) { v.forEach((q, i) => { if (q.l <= 0) return; q.l -= dt; q.y -= 14 * dt; if (q.l <= 0) p[i * 3 + 1] = -99; else { p[i * 3] += q.x * dt; p[i * 3 + 1] += q.y * dt; p[i * 3 + 2] += q.z * dt; } }); g.attributes.position.needsUpdate = true; } };
}
export { T };
