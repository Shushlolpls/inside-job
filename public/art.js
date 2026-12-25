export const CLOAK = ['#b3241a', '#7d6a35', '#4c6144', '#6f4664', '#385b70', '#9a5a22', '#5a5550', '#3b4a86'];
const HAT = [
  c => '',
  c => `<path d="M64 40 L70 2 L130 2 L136 40 Z" fill="#0b0708"/><path d="M44 42 L156 38 L156 48 L44 50 Z" fill="#0b0708"/><path d="M68 30 L132 28" stroke="${c}" stroke-width="6"/>`,
  c => '<path d="M56 50 C30 30 34 4 44 0 C46 24 62 30 76 34 Z M144 50 C170 30 166 4 156 0 C154 24 138 30 124 34 Z" fill="#b9a67f"/>',
  c => '<path d="M60 44 L70 8 L84 32 L100 0 L116 32 L130 8 L140 44 Z" fill="#a8802f"/>',
  c => '<path d="M44 70 C40 14 160 14 156 70 L166 140 L150 120 C150 60 50 60 50 120 L34 140 Z" fill="#0b0708"/>',
  c => `<path d="M88 34 L88 10 L112 10 L112 34 Z" fill="#efe3c8"/><path d="M100 10 C90 0 98 -4 100 -12 C104 -4 110 0 100 10 Z" fill="#f0a03c"/><path d="M80 36 C80 26 120 26 120 36 Z" fill="#8d7a5c"/>`,
  c => `<path d="M46 72 C46 20 154 20 154 72 C130 50 70 50 46 72 Z" fill="${c}"/><path d="M60 38 L30 14 M140 38 L170 14" stroke="${c}" stroke-width="9"/><circle cx="28" cy="13" r="9" fill="#e0b050"/><circle cx="172" cy="13" r="9" fill="#e0b050"/>`,
  c => '<path d="M48 66 L156 54" stroke="#0b0708" stroke-width="7"/><path d="M106 74 L148 70 L144 108 L112 110 Z" fill="#0b0708"/>',
];
const MOUTH = [
  '<path d="M72 150 L128 150 M80 142 L80 158 M92 142 L92 158 M104 142 L104 158 M116 142 L116 158" stroke="#1a0f10" stroke-width="4"/>',
  '<path d="M70 142 C86 164 114 164 130 142 C114 152 86 152 70 142 Z" fill="#1a0f10"/>',
  '<path d="M82 158 C92 142 108 142 118 158" stroke="#1a0f10" stroke-width="6" fill="none"/>',
  '<ellipse cx="100" cy="150" rx="11" ry="15" fill="#1a0f10"/>',
  '<path d="M66 144 L78 154 L88 144 L100 156 L112 144 L122 154 L134 144" stroke="#1a0f10" stroke-width="5" fill="none"/>'];
export const inner = ({ hat, mouth, cloak, eye = '#f0c98a' }) => { const c = CLOAK[cloak] || cloak; return `<path d="M22 200 C28 168 60 160 100 160 C140 160 172 168 178 200 Z" fill="${c}"/><path d="M50 78 C50 40 74 28 100 28 C126 28 150 40 150 78 C150 130 128 180 100 180 C72 180 50 130 50 78 Z" fill="#e6d8b8"/><path d="M100 28 C126 28 150 40 150 78 C150 130 128 180 100 180 C120 140 122 70 100 28 Z" fill="#8d7a5c"/><path d="M58 88 C66 74 88 76 92 94 C84 108 64 106 58 88 Z M142 88 C134 74 112 76 108 94 C116 108 136 106 142 88 Z" fill="#120a0b"/><circle cx="77" cy="92" r="4.5" fill="${eye}"/><circle cx="123" cy="92" r="4.5" fill="${eye}"/>${HAT[hat](c)}<path d="M100 98 L94 122 L104 122" stroke="#5c4b38" stroke-width="3" fill="none"/>${MOUTH[mouth]}<path d="M66 50 L76 62 L70 68 L77 76" stroke="#5c4b38" stroke-width="3" fill="none"/>`; };
const CAST = [[0, 0], [1, 1], [2, 2], [3, 3], [4, 4], [5, 3], [6, 1], [7, 0]];
export const cast = (i, eye) => ({ hat: CAST[i][0], mouth: CAST[i][1], cloak: i, eye });
export const face = (o, size = 72) => `<svg class="face" aria-hidden="true" width="${size}" height="${size}" viewBox="0 -14 200 214">${inner(o)}</svg>`;
export const at = (x, y, s, g) => `<g transform="translate(${x} ${y}) scale(${s})">${g}</g>`;
export const scene = (front, crowd) => `<svg class="scene" aria-hidden="true" viewBox="0 0 390 400" preserveAspectRatio="xMidYMax slice"><defs><linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a1714"/><stop offset="1" stop-color="#170d0e"/></linearGradient></defs><rect x="-400" width="1190" height="400" fill="url(#wall)"/><path d="M105 400 L105 130 C105 40 285 40 285 130 L285 400 Z" fill="#a83a24"/><circle cx="195" cy="152" r="66" fill="#f0c98a"/><path d="M195 60 L195 400 M105 150 L285 150 M105 250 L285 250" stroke="#170d0e" stroke-width="7"/><path d="M-400 0 L0 0 C46 100 60 240 36 400 L-400 400 Z M790 0 L390 0 C344 100 330 240 354 400 L790 400 Z" fill="#6f120d"/><path d="M-400 0 L0 0 C22 140 30 280 14 400 L-400 400 Z M790 0 L390 0 C368 140 360 280 376 400 L790 400 Z" fill="#3b0a08"/>${crowd.map((c, i) => at(...[[6, 206, .62], [66, 178, .56], [212, 178, .56], [262, 206, .62]][i], inner(c))).join('')}<path d="M-400 320 L790 320 L790 400 L-400 400 Z" fill="#170d0e" opacity=".55"/>${at(65, 156, 1.3, inner(front))}</svg>`;
export const goose = `<path d="M44 138 L30 112 L62 108 C70 96 84 92 94 92 C112 92 122 66 116 32 C112 8 126 -6 143 -4 C160 -2 166 14 160 26 C152 42 146 64 148 100 C152 138 128 164 96 164 C72 164 54 156 44 138 Z" fill="#dba637"/><path d="M70 122 C84 104 112 106 124 124 C112 146 84 146 70 122 Z" fill="#8a5f1a"/><path d="M160 6 L192 20 L160 28 Z" fill="#8a5f1a"/><circle cx="143" cy="14" r="7" fill="#170d0e"/><circle cx="143" cy="14" r="3" fill="#ffdf8a"/>`;
