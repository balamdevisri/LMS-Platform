// Draws the KaizenQ course thumbnails: node scripts/generate-course-art.mjs
// One scene per course, written to frontend/public/assets/course-art/<slug>.svg.
// Files under /assets are cached for a year, so after changing a picture that is
// already live, write to a new folder name instead of the same one.
import { mkdirSync, writeFileSync } from 'node:fs';

const OUT = new URL('../frontend/public/assets/course-art/', import.meta.url);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const n = (v) => +v.toFixed(1);
const range = (k) => Array.from({ length: k }, (_, i) => i);

// ---- shapes -----------------------------------------------------------------
const rect = (x, y, w, h, fill, r = 0, extra = '') =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${r}" fill="${fill}" ${extra}/>`;
const circle = (x, y, r, fill, extra = '') => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${fill}" ${extra}/>`;
const line = (x1, y1, x2, y2, stroke, w = 4, extra = '') =>
  `<path d="M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" fill="none" ${extra}/>`;
const path = (d, fill = 'none', stroke = 'none', w = 4, extra = '') =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const poly = (pts, fill, stroke = 'none', w = 2) =>
  `<polygon points="${pts.map(([x, y]) => `${n(x)},${n(y)}`).join(' ')}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round"/>`;
const text = (x, y, s, size, fill = '#fff', extra = 'text-anchor="middle"') =>
  `<text x="${n(x)}" y="${n(y)}" font-size="${size}" font-weight="700" fill="${fill}" ${extra}>${esc(s)}</text>`;
const up = (...parts) => `<g filter="url(#lift)">${parts.join('')}</g>`; // floats above the background
const check = (x, y, s, stroke = '#fff', w = 5) =>
  path(`M${n(x - s)} ${n(y)}L${n(x - s * 0.25)} ${n(y + s * 0.75)}L${n(x + s)} ${n(y - s * 0.7)}`, 'none', stroke, w);
const spark = (x, y, r, fill) =>
  path(`M${x} ${y - r}Q${x + r * 0.14} ${y - r * 0.14} ${x + r} ${y}Q${x + r * 0.14} ${y + r * 0.14} ${x} ${y + r}Q${x - r * 0.14} ${y + r * 0.14} ${x - r} ${y}Q${x - r * 0.14} ${y - r * 0.14} ${x} ${y - r}Z`, fill);
const ring = (k, cx, cy, r, from = -90) =>
  range(k).map((i) => {
    const a = ((from + (360 / k) * i) * Math.PI) / 180;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
const hex = (x, y, r, fill, stroke, w) => poly(ring(6, x, y, r), fill, stroke, w);

const INK = '#0b1226';
const C = { sky: '#7dd3fc', mint: '#6ee7b7', gold: '#fcd34d', pink: '#f9a8d4', lilac: '#c4b5fd', dim: '#7c8db5', white: '#e8edff', red: '#fca5a5' };

/** Window with a title bar. */
const win = (x, y, w, h, title = '', body = '', fill = INK) =>
  up(
    rect(x, y, w, h, fill, 16, 'stroke="#fff" stroke-opacity=".22" stroke-width="1.5"'),
    ...['#fb7185', '#fbbf24', '#34d399'].map((c, i) => circle(x + 24 + i * 20, y + 22, 6, c)),
    title ? text(x + w / 2 + 20, y + 28, title, 15, '#8ea0cc') : '',
    body,
  );
/** Code: every line is a list of [text, colour] parts. */
const code = (x, y, lines, size = 21, gap = 33) =>
  `<g font-family="Consolas,Menlo,'DejaVu Sans Mono',monospace" font-size="${size}" font-weight="600" style="white-space:pre">${lines
    .map((parts, i) => `<text x="${x}" y="${y + i * gap}">${parts.map(([s, c]) => `<tspan fill="${c}">${esc(s)}</tspan>`).join('')}</text>`)
    .join('')}</g>`;
/** Large rounded tile with a short name on it. */
const tile = (x, y, s, label, fill, ink = '#fff', size = s * 0.42) =>
  up(rect(x, y, s, s, fill, s * 0.22), rect(x, y, s, s / 2, '#fff', s * 0.22, 'opacity=".12"'), text(x + s / 2, y + s / 2 + size * 0.36, label, size, ink));
const codeScene = (file, lines, badge) => win(150, 62, 430, 236, file, code(178, 128, lines)) + badge;
const cylinder = (x, y, w, h, fill, top) =>
  path(`M${x} ${y}v${h}a${w / 2} 18 0 0 0 ${w} 0v${-h}`, fill) + `<ellipse cx="${x + w / 2}" cy="${y}" rx="${w / 2}" ry="18" fill="${top}"/>`;
/** Isometric box; (x, y) is the middle of the top face. */
const box = (x, y, s, h, [top, left, right]) =>
  poly([[x, y - s / 2], [x + s, y], [x, y + s / 2], [x - s, y]], top) +
  poly([[x - s, y], [x, y + s / 2], [x, y + s / 2 + h], [x - s, y + h]], left) +
  poly([[x + s, y], [x, y + s / 2], [x, y + s / 2 + h], [x + s, y + h]], right);
const cloud = (x, y, k, fill) =>
  `<path transform="translate(${x} ${y}) scale(${k})" d="M-78 40a38 38 0 0 1-4-76a58 58 0 0 1 108-22a46 46 0 0 1 62 46a27 27 0 0 1-6 52z" fill="${fill}"/>`;
const person = (x, y, r, skin, shirt) => circle(x, y - r * 0.45, r * 0.42, skin) + path(`M${n(x - r * 0.75)} ${n(y + r * 0.75)}a${n(r * 0.75)} ${n(r * 0.75)} 0 0 1 ${n(r * 1.5)} 0z`, shirt);
const bars = (x, y, w, hs, fill, gap = 10) => hs.map((h, i) => rect(x + i * (w + gap), y - h, w, h, Array.isArray(fill) ? fill[i % fill.length] : fill, 4)).join('');
const arrow = (x1, y, x2, stroke = '#fff', w = 5) => line(x1, y, x2, y, stroke, w) + path(`M${x2 - 11} ${y - 10}L${x2} ${y}L${x2 - 11} ${y + 10}`, 'none', stroke, w);
const chip = (x, y, s, label, fill, pin = '#fcd34d') =>
  range(6).map((i) => {
    const o = -s / 2 + (s / 7) * (i + 1);
    return [[x + o, y - s / 2 - 16, 6, 18], [x + o, y + s / 2 - 2, 6, 18], [x - s / 2 - 16, y + o, 18, 6], [x + s / 2 - 2, y + o, 18, 6]].map((r) => rect(...r, pin, 2)).join('');
  }).join('') + rect(x - s / 2, y - s / 2, s, s, INK, 14, 'stroke="#fff" stroke-opacity=".35" stroke-width="2"') + rect(x - s / 3, y - s / 3, s * 0.667, s * 0.667, fill, 10) + text(x, y + s * 0.1, label, s * 0.27);

const stack = (badge, accent) =>
  win(140, 70, 250, 180, '', rect(164, 116, 202, 40, accent, 8) + rect(164, 168, 94, 58, '#26345e', 8) + rect(272, 168, 94, 58, '#26345e', 8)) +
  arrow(402, 160, 444) +
  up(range(3).map((i) => rect(456, 86 + i * 52, 104, 42, INK, 9, 'stroke="#fff" stroke-opacity=".3" stroke-width="1.5"') + circle(476, 107 + i * 52, 6, [C.mint, C.gold, C.mint][i]) + rect(494, 103 + i * 52, 48, 8, '#51639a', 4)).join('')) +
  arrow(570, 160, 610) +
  up(cylinder(622, 106, 84, 100, '#38bdf8', '#bae6fd'), path('M622 140a42 18 0 0 0 84 0M622 174a42 18 0 0 0 84 0', 'none', '#e0f2fe', 3)) + badge;

// ---- scenes: slug -> [dark colour, bright colour, drawing] --------------------
const P = { blue: ['#0b1f5c', '#2563eb'], indigo: ['#1e1b5e', '#5b4bf0'], violet: ['#2e1065', '#8b3df0'], teal: ['#063b45', '#0d9aa6'], green: ['#053d30', '#0fa36f'], amber: ['#5a2406', '#e07a12'], rose: ['#560d33', '#e0407f'], slate: ['#0b1430', '#3b4f86'], sky: ['#07305a', '#0b8bd9'], red: ['#4c0a18', '#d6323f'] };

const scenes = {
  'linux-systems-administration-mastery': [P.slate, win(160, 58, 480, 250, 'admin@server: ~', code(190, 124, [
    [['$ ', C.mint], ['ls -la /etc', C.white]], [['drwxr-xr-x  ', C.dim], ['nginx', C.sky]], [['$ ', C.mint], ['systemctl status', C.white]], [['● ', C.mint], ['active (running)', C.mint]], [['$ ', C.mint], ['▮', C.gold]]]))],
  'git-github-mastery': [P.red, line(130, 230, 670, 230, '#fff', 8) + path('M220 230C270 230 270 120 330 120H450C510 120 510 230 560 230', 'none', C.gold, 8) + path('M330 230C370 230 370 300 410 300H500', 'none', C.sky, 8) +
    up(...[[160, 230, '#fff'], [220, 230, '#fff'], [330, 230, '#fff'], [450, 230, '#fff'], [560, 230, C.mint], [340, 120, C.gold], [440, 120, C.gold], [420, 300, C.sky], [500, 300, C.sky]].map(([x, y, c]) => circle(x, y, 18, INK, `stroke="${c}" stroke-width="7"`))) +
    up(rect(330, 60, 120, 34, INK, 17), text(390, 83, 'feature', 18, C.gold), rect(600, 172, 84, 34, INK, 17), text(642, 195, 'main', 18))],
  'database-management-system': [P.blue, up([0, 1, 2].map((i) => cylinder(150, 226 - i * 62, 170, 48, ['#2563eb', '#3b82f6', '#60a5fa'][i], ['#60a5fa', '#93c5fd', '#dbeafe'][i])).join('')) + arrow(338, 180, 384) +
    up(rect(400, 84, 260, 196, '#fff', 14), path('M400 128v-30a14 14 0 0 1 14-14h232a14 14 0 0 1 14 14v30z', INK), text(440, 113, 'id', 18, C.sky), text(520, 113, 'name', 18, C.sky), text(612, 113, 'marks', 18, C.sky),
      ...range(3).flatMap((i) => [text(440, 162 + i * 48, i + 1, 19, '#1e293b'), text(520, 162 + i * 48, ['Asha', 'Ravi', 'Meena'][i], 19, '#1e293b'), text(612, 162 + i * 48, [92, 88, 95][i], 19, '#0f766e'), i < 2 ? line(414, 176 + i * 48, 646, 176 + i * 48, '#dbe3f1', 2) : '']))],
  'kubernetes-complete-course-beginner-to-advanced': [P.blue, ring(6, 400, 186, 128, -60).map(([x, y]) => line(400, 186, x, y, '#bfdbfe', 5, 'stroke-dasharray="3 11"')).join('') +
    up(...ring(6, 400, 186, 128, -60).map(([x, y], i) => hex(x, y, 40, INK, '#93c5fd', 3) + rect(x - 14, y - 12, 28, 10, i === 1 ? C.gold : C.mint, 3) + rect(x - 14, y + 3, 28, 10, '#60a5fa', 3)), hex(400, 186, 66, '#fff'), hex(400, 186, 48, '#2563eb'), circle(400, 186, 13, '#fff'), ...ring(6, 400, 186, 34, -60).map(([x, y]) => line(400, 186, x, y, '#fff', 5)))],
  'c-programming': [P.indigo, codeScene('main.c', [[['#include ', C.pink], ['<stdio.h>', C.mint]], [['int ', C.sky], ['main', C.gold], ['() {', C.white]], [['  int ', C.sky], ['*ptr = &x;', C.white]], [['  printf', C.gold], ['("Hello");', C.mint]], [['}', C.white]]], tile(520, 166, 140, 'C', '#2f6fed', '#fff', 92))],
  'python-through-oops': [['#0c2d57', '#2f7fc4'], codeScene('student.py', [[['class ', C.pink], ['Student', C.gold], [':', C.white]], [['  def ', C.pink], ['__init__', C.sky], ['(self):', C.white]], [['    self', C.lilac], ['.score = 95', C.white]], [['s = ', C.white], ['Student', C.gold], ['()', C.white]], [['print', C.sky], ['(s.score)', C.white]]], tile(526, 166, 140, 'Py', '#ffd23f', '#1d4e89'))],
  'java-through-oops': [P.amber, codeScene('Main.java', [[['class ', C.pink], ['Car ', C.gold], ['extends', C.pink]], [['      Vehicle ', C.gold], ['{', C.white]], [['  void ', C.sky], ['start', C.gold], ['() {', C.white]], [['    engine.on();', C.white]], [['  } }', C.white]]],
    up(rect(526, 162, 144, 144, '#fff', 32), path('M560 220h68v34a24 24 0 0 1-24 24h-20a24 24 0 0 1-24-24z', '#c2410c'), path('M628 228h8a13 13 0 0 1 0 28h-8', 'none', '#c2410c', 7), path('M578 206c-8-10 8-14 0-26M596 206c-8-10 8-14 0-26M614 206c-8-10 8-14 0-26', 'none', '#f59e0b', 5)))],
  javascript: [['#4a3a02', '#d9a90b'], codeScene('app.js', [[['const ', C.pink], ['add', C.gold], [' = (a, b) =>', C.white]], [['  a + b;', C.white]], [['button.', C.sky], ['onclick', C.gold], [' = () => {', C.white]], [['  show', C.gold], ['(add(2, 3));', C.white]], [['};', C.white]]], tile(526, 166, 140, 'JS', '#ffe04a', '#1f1a00'))],
  typescript: [P.blue, codeScene('user.ts', [[['interface ', C.pink], ['User', C.gold], [' {', C.white]], [['  name', C.white], [': string', C.sky]], [['  age', C.white], [': number', C.sky]], [['}', C.white]], [['const ', C.pink], ['u', C.white], [': User', C.gold]]], tile(526, 166, 140, 'TS', '#2f74c0'))],
  nextjs: [['#0a0d18', '#4b5878'], win(120, 58, 340, 232, 'app/', code(150, 120, [[['app/', C.gold]], [['├ layout.tsx', C.white]], [['├ page.tsx', C.sky]], [['└ api/route.ts', C.mint]]], 21, 38)) + arrow(474, 176, 522) +
    win(534, 82, 160, 190, '', rect(552, 128, 124, 46, '#60a5fa', 8) + rect(552, 184, 124, 10, '#3a4a78', 5) + rect(552, 204, 92, 10, '#3a4a78', 5) + rect(552, 226, 56, 24, C.mint, 8))],
  nodejs: [P.green, up(hex(250, 184, 104, INK, '#6ee7b7', 5), hex(250, 184, 74, '#16a34a'), text(250, 198, 'node', 38)) +
    [[96, 'GET /users', '200', C.mint], [166, 'POST /login', '201', C.gold], [236, 'GET /orders', '200', C.mint]].map(([y, r, s, c]) => line(346, 184, 402, y + 26, '#a7f3d0', 4, 'stroke-dasharray="3 10"') + up(rect(406, y, 272, 52, INK, 12, 'stroke="#fff" stroke-opacity=".25"'), text(426, y + 33, r, 20, C.white, ''), rect(610, y + 12, 54, 28, c, 8), text(637, y + 32, s, 17, INK))).join('')],
  'web-development': [P.sky, win(130, 56, 400, 246, 'index.html', rect(156, 106, 348, 66, '#38bdf8', 10) + rect(178, 124, 130, 12, '#fff', 6) + rect(178, 146, 80, 10, '#bae6fd', 5) + [0, 1, 2].map((i) => rect(156 + i * 120, 188, 108, 90, '#22305c', 10) + rect(168 + i * 120, 200, 84, 36, [C.pink, C.gold, C.mint][i], 6) + rect(168 + i * 120, 248, 60, 9, '#7082b8', 4)).join('')) +
    tile(566, 58, 82, 'HTML', '#f0652b', '#fff', 25) + tile(590, 150, 82, 'CSS', '#2965f1', '#fff', 29) + tile(566, 242, 82, 'JS', '#ffe04a', '#1f1a00', 36)],
  'data-structures-and-algorithms': [P.violet, [[400, 84, 290, 152], [400, 84, 510, 152], [290, 152, 232, 222], [290, 152, 348, 222], [510, 152, 452, 222], [510, 152, 568, 222]].map((l) => line(...l, '#ddd6fe', 5)).join('') +
    up(...[[400, 84, 8], [290, 152, 3], [510, 152, 10], [232, 222, 1], [348, 222, 6], [452, 222, 9], [568, 222, 14]].map(([x, y, v], i) => circle(x, y, 30, [0, 2, 6].includes(i) ? C.gold : INK, 'stroke="#fff" stroke-width="3"') + text(x, y + 8, v, 24, [0, 2, 6].includes(i) ? INK : '#fff'))) +
    up(...[1, 3, 6, 8, 9, 10, 14].map((v, i) => rect(222 + i * 51, 274, 47, 44, INK, 8, 'stroke="#c4b5fd" stroke-width="2"') + text(245 + i * 51, 303, v, 20, C.lilac)))],
  docker: [P.sky, up(rect(170, 274, 460, 22, INK, 11), ...[[0, 0], [1, 0], [2, 0], [3, 0], [0, 1], [1, 1], [2, 1], [1, 2]].map(([c, r], i) => rect(186 + c * 109, 206 - r * 70, 101, 62, [C.gold, '#38bdf8', C.mint, C.pink, '#38bdf8', C.mint, C.gold, C.lilac][i], 8) + range(5).map((k) => rect(199 + c * 109 + k * 17, 218 - r * 70, 7, 38, INK, 3, 'opacity=".34"')).join(''))) + up(circle(566, 104, 44, '#fff'), check(566, 104, 19, '#0284c7', 9))],
  aws: [P.amber, cloud(400, 112, 1.25, '#fff').replace('<path', '<path filter="url(#lift)"') + path('M372 108l28-26 28 26M400 84v52', 'none', '#e07a12', 10) + [230, 400, 570].map((x) => path(`M400 168V196H${x}V218`, 'none', '#fed7aa', 5, 'stroke-dasharray="3 11"')).join('') +
    up(...[[230, 'Compute'], [400, 'Storage'], [570, 'Database']].map(([x, l], i) => rect(x - 70, 218, 140, 94, INK, 14, 'stroke="#fff" stroke-opacity=".25"') + [rect(x - 20, 234, 40, 34, C.gold, 7) + rect(x - 10, 243, 20, 16, INK, 3), path(`M${x - 22} 236h44l-6 34h-32z`, C.mint), cylinder(x - 20, 242, 40, 20, '#38bdf8', '#bae6fd').replace(/ 18 0/g, ' 8 0').replace('ry="18"', 'ry="8"')][i] + text(x, 298, l, 17)))],
  'microsoft-azure-cloud-architect': [P.blue, up(...[[290, 196], [510, 196], [400, 240]].map(([x, y], i) => box(x, y - 40, 78, 70, ['#bfdbfe', '#1d4ed8', '#3b82f6']) + [0, 1, 2].map((k) => line(x - 62, y - 18 + k * 20, x - 18, y + 4 + k * 20, k === i ? C.mint : '#93c5fd', 4)).join(''))) + up(cloud(400, 112, 0.95, '#fff')) + up(circle(400, 112, 30, '#2563eb'), circle(400, 104, 9, 'none', 'stroke="#fff" stroke-width="5"'), line(400, 113, 400, 126, '#fff', 5))],
  catia: [P.teal, up(...[[300, 186, 92, 12, '#a5f3fc'], [474, 222, 62, 9, C.gold]].map(([x, y, r, k, c]) => ring(k, x, y, r).map(([a, b], i) => `<rect x="${n(a - 13)}" y="${n(b - 13)}" width="26" height="26" rx="4" fill="${c}" transform="rotate(${n((360 / k) * i)} ${n(a)} ${n(b)})"/>`).join('') + circle(x, y, r - 4, c) + circle(x, y, r * 0.62, 'none', `stroke="${INK}" stroke-width="4" stroke-dasharray="8 7"`) + circle(x, y, r * 0.3, INK))) +
    path('M300 58H474M300 48v22M474 48v22M590 160v124M580 160h20M580 284h20', 'none', '#e0fbff', 3) + up(rect(346, 42, 82, 30, INK, 8), text(387, 63, '148 mm', 17, C.sky), rect(552, 206, 78, 30, INK, 8), text(591, 227, 'R 62', 17, C.gold))],
  'car-design': [P.red, line(110, 284, 690, 284, '#fecdd3', 3, 'stroke-dasharray="10 10"') + up(path('M140 256c-4-44 18-60 70-66l54-8c40-46 78-66 142-66 70 0 104 24 142 66 66 6 102 20 108 52l4 22c0 10-6 14-16 14H156c-10 0-16-6-16-14z', '#fff'), path('M288 182c32-34 62-46 100-46v46zM406 136c50 0 80 14 108 46H406z', INK), path('M150 214h500', 'none', '#e0407f', 4), rect(624, 208, 34, 13, C.gold, 6), rect(144, 206, 26, 13, '#fb7185', 6), ...[242, 560].map((x) => circle(x, 266, 45, INK) + circle(x, 266, 25, '#cbd5e1') + ring(5, x, 266, 18).map(([a, b]) => line(x, 266, a, b, INK, 5)).join(''))) + path('M242 326V312M560 326V312M242 319H560', 'none', '#fecdd3', 3) + text(400, 78, 'L 4.6 m', 20, '#ffe4e6')],
  'advanced-product-management-masterclass': [P.amber, up(rect(140, 62, 520, 240, INK, 18, 'stroke="#fff" stroke-opacity=".25" stroke-width="1.5"'), ...['Now', 'Next', 'Later'].map((t, i) => text(232 + i * 168, 98, t, 20, C.white) + rect(158 + i * 168, 112, 148, 172, '#1c2850', 12)), ...[[0, 0, C.gold], [0, 1, C.mint], [0, 2, C.sky], [1, 0, C.pink], [1, 1, C.gold], [2, 0, C.lilac]].map(([c, r, f]) => rect(168 + c * 168, 122 + r * 52, 128, 44, f, 8) + rect(180 + c * 168, 134 + r * 52, 80, 8, INK, 4, 'opacity=".6"') + rect(180 + c * 168, 148 + r * 52, 50, 8, INK, 4, 'opacity=".35"'))) + up(circle(626, 270, 46, '#fff'), path('M612 296V246l32 11-32 13', '#e07a12', '#e07a12', 6))],
  'digital-marketing': [P.rose, up(path('M200 166h52l126-66v196l-126-62h-52a34 34 0 0 1 0-68z', '#fff'), path('M224 236l18 66h40l-16-58z', '#fecdd3'), path('M378 160a38 38 0 0 1 0 76z', C.gold)) + path('M430 156a56 56 0 0 1 0 84M456 130a94 94 0 0 1 0 136', 'none', '#ffd0e0', 9) + up(rect(504, 74, 172, 108, INK, 14), path('M524 160l34-30 28 14 52-46M618 98h22v22', 'none', C.mint, 7), rect(504, 200, 172, 88, '#fff', 14), circle(536, 244, 19, '#e0407f'), check(536, 243, 8, '#fff', 4), rect(566, 226, 88, 12, '#334155', 6), rect(566, 250, 60, 10, '#cbd5e1', 5))],
  'vlsi-design': [P.green, [70, 110, 150, 222, 262, 302].map((y, i) => path(`M120 ${y}H${200 + (i % 3) * 18}L${262} ${n(130 + i * 22)}H300M680 ${y}H${600 - (i % 3) * 18}L538 ${n(130 + i * 22)}H500`, 'none', i % 2 ? C.gold : C.mint, 4) + circle(116, y, 8, '#fff') + circle(684, y, 8, '#fff')).join('') + up(chip(400, 186, 184, 'VLSI', '#0f9f6e'))],
  'petroleum-engineering': [P.amber, path('M96 304H704', 'none', '#fff', 5) + up(path('M236 300L286 90h36L372 300M250 244H358M264 184H344M276 134H332M250 244L344 184M358 244L264 184M264 184L332 134M344 184L276 134', 'none', '#fff', 7), rect(276, 68, 56, 24, C.gold, 5)) +
    up(line(432, 170, 632, 126, INK, 18), path('M622 108c30 0 42 16 42 44l-28 8z', C.gold), line(652, 158, 652, 296, '#fff', 5), path('M500 300l32-144 32 144z', '#fff'), circle(440, 220, 32, INK, `stroke="${C.gold}" stroke-width="7"`), line(436, 170, 440, 220, '#fff', 7)) + up(path('M156 176c24 34 36 50 36 68a36 36 0 0 1-72 0c0-18 12-34 36-68z', INK), path('M138 244a18 18 0 0 0 16 20', 'none', C.gold, 6))],
  'nano-technology': [P.violet, up(...[[0, 0], [1, 0], [-1, 0], [0.5, 1], [-0.5, 1], [0.5, -1], [-0.5, -1], [1.5, 1], [-1.5, 1], [1.5, -1], [-1.5, -1]].map(([c, r]) => {
    const x = 400 + c * 94, y = 184 + r * 81;
    return hex(x, y, 54, 'none', '#ddd6fe', 6) + ring(6, x, y, 54).map(([a, b], i) => circle(a, b, 11, i % 2 ? C.sky : C.gold)).join('');
  })) + up(circle(400, 184, 30, '#fff'), text(400, 192, 'nm', 24, '#6d28d9'))],
  microbiology: [P.green, up(circle(350, 186, 132, '#ecfdf5'), circle(350, 186, 116, '#a7f3d0'), ...[[300, 130, 25, '#10b981'], [400, 140, 32, '#f472b6'], [330, 224, 36, '#6366f1'], [420, 230, 21, '#f59e0b']].map(([x, y, r, c]) => ring(9, x, y, r + 11).map(([a, b]) => line(x, y, a, b, c, 5) + circle(a, b, 4, c)).join('') + circle(x, y, r, c) + circle(x - r * 0.3, y - r * 0.3, r * 0.26, '#fff', 'opacity=".55"')), `<rect x="246" y="176" width="56" height="22" rx="11" fill="#0891b2" transform="rotate(35 274 187)"/>`) +
    up(line(596, 252, 650, 306, INK, 24), circle(546, 200, 68, '#d1fae5', `stroke="${INK}" stroke-width="13"`), path('M516 214c12-44 24 22 34-14s18 8 26-18', 'none', '#e11d48', 8))],
  'clinical-sas': [P.teal, up(rect(200, 56, 250, 256, '#fff', 18), rect(280, 42, 90, 34, INK, 10), rect(226, 96, 44, 44, '#ef4444', 10), path('M248 106v24M236 118h24', 'none', '#fff', 7), rect(284, 102, 130, 11, '#334155', 5), rect(284, 123, 90, 10, '#cbd5e1', 5), bars(230, 290, 28, [46, 84, 62, 112, 94], ['#0d9aa6', '#5eead4'])) +
    win(478, 104, 200, 160, '', code(500, 162, [[['proc ', C.pink], ['means', C.gold]], [['data', C.sky], ['=trial;', C.white]], [['run;', C.pink]]], 21, 34))],
  pharmacovigilance: [P.rose, up(`<g transform="rotate(-32 290 190)">${rect(170, 142, 240, 96, '#fff', 48)}${path('M290 142h72a48 48 0 0 1 0 96h-72z', '#fb4f86')}${rect(204, 156, 150, 13, '#fff', 6, 'opacity=".6"')}</g>`, circle(236, 300, 20, C.gold), circle(180, 262, 14, C.sky)) +
    up(path('M546 70l96 32v76c0 62-42 102-96 126-54-24-96-64-96-126v-76z', INK, '#fff', 4), path('M546 118l54 96h-108z', C.gold), line(546, 152, 546, 180, INK, 9), circle(546, 197, 5.5, INK), path('M494 248h26l10-16 16 30 12-22 8 8h32', 'none', C.mint, 5))],
  'machine-learning': [P.violet, (() => {
    const cols = [[190, [120, 190, 260]], [330, [84, 154, 224, 294]], [470, [84, 154, 224, 294]], [610, [150, 230]]];
    return cols.slice(1).map(([x, ys], c) => cols[c][1].map((y0) => ys.map((y) => line(cols[c][0], y0, x, y, '#ddd6fe', 2.4, 'opacity=".55"')).join('')).join('')).join('') + up(...cols.map(([x, ys], c) => ys.map((y) => circle(x, y, 23, [C.sky, '#fff', '#fff', C.gold][c], `stroke="${INK}" stroke-width="5"`)).join('')));
  })()],
  'generative-ai-agentic-ai': [['#3b0764', '#d13fe0'], up(path('M170 76h270a24 24 0 0 1 24 24v104a24 24 0 0 1-24 24H260l-46 42v-42h-44a24 24 0 0 1-24-24V100a24 24 0 0 1 24-24z', '#fff'), rect(178, 108, 210, 14, '#7e22ce', 7), rect(178, 138, 250, 12, '#e9d5ff', 6), rect(178, 164, 236, 12, '#e9d5ff', 6), rect(178, 190, 130, 12, '#e9d5ff', 6)) +
    path('M560 170L510 268M560 170L652 268M560 170L650 92', 'none', '#f5d0fe', 5, 'stroke-dasharray="3 11"') + up(circle(560, 170, 58, INK, 'stroke="#fff" stroke-width="4"'), spark(560, 170, 38, C.gold), circle(510, 274, 29, C.mint), check(510, 273, 11, INK, 6), circle(654, 274, 29, C.sky), circle(651, 271, 9, 'none', `stroke="${INK}" stroke-width="5"`), line(658, 279, 666, 287, INK, 5), circle(652, 88, 29, C.pink), path('M640 82h24M640 94h16', 'none', INK, 5)) + spark(476, 62, 18, '#fff')],
  'python-full-stack-development': [['#0c2d57', '#2f7fc4'], stack(tile(248, 212, 92, 'Py', '#ffd23f', '#1d4e89'), '#38bdf8')],
  'java-full-stack-development': [P.amber, stack(tile(248, 212, 92, 'Java', '#fff', '#c2410c', 34), '#fb923c')],
  'android-app-development': [P.green, up(rect(310, 32, 176, 308, INK, 30, 'stroke="#fff" stroke-width="5"'), rect(322, 46, 152, 280, '#ecfdf5', 20), rect(322, 46, 152, 70, '#10b981', 20), rect(322, 92, 152, 24, '#10b981'), rect(340, 72, 76, 12, '#fff', 6), ...range(4).map((i) => rect(338 + (i % 2) * 64, 132 + Math.floor(i / 2) * 64, 56, 54, ['#fbbf24', '#60a5fa', '#f472b6', '#a78bfa'][i], 14)), rect(338, 266, 120, 36, '#065f46', 18), text(398, 290, 'Start', 17)) +
    win(116, 112, 172, 134, '', code(136, 168, [[['fun ', C.pink], ['App', C.gold], ['()', C.white]], [['  Text', C.sky], ['("Hi")', C.mint]]], 20, 34)) + up(circle(566, 124, 40, '#fff'), path('M566 104v36M550 126l16 16 16-16', 'none', '#0fa36f', 8), rect(520, 196, 160, 70, INK, 16), circle(552, 231, 17, C.mint), rect(580, 217, 78, 10, '#fff', 5), rect(580, 237, 52, 9, '#7c8db5', 4))],
  'ai-domain-fundamentals': [P.indigo, `<g fill="none" stroke="#c7d2fe" stroke-width="3" stroke-dasharray="4 10"><ellipse cx="400" cy="184" rx="240" ry="96"/><ellipse cx="400" cy="184" rx="160" ry="136"/></g>` + up(circle(400, 184, 84, INK, 'stroke="#fff" stroke-width="4"'), circle(400, 184, 66, '#5b4bf0'), text(400, 206, 'AI', 62)) +
    up(...[[160, 184, C.gold], [640, 184, C.mint], [286, 88, C.pink], [514, 88, C.sky], [286, 280, C.sky], [514, 280, C.gold]].map(([x, y, c]) => circle(x, y, 33, c)), path('M144 184c10-14 22-14 32 0-10 14-22 14-32 0z', 'none', INK, 5), circle(160, 184, 4, INK), path('M624 176h32M624 192h20', 'none', INK, 6), path('M274 88v-8M286 98V74M298 92v-12', 'none', INK, 6), path('M500 80h28v18h-16l-8 8v-8h-4z', 'none', INK, 5), path('M272 290v-14M286 290v-24M300 290v-9', 'none', INK, 6), spark(514, 280, 20, INK))],
  'ai-ml-engineering': [P.violet, up(...[[150, 'Data'], [326, 'Train'], [502, 'Deploy']].map(([x, l]) => rect(x, 96, 148, 168, INK, 18, 'stroke="#fff" stroke-opacity=".28" stroke-width="1.5"') + text(x + 74, 242, l, 22)), cylinder(190, 132, 68, 58, '#38bdf8', '#bae6fd'), path('M190 160a34 18 0 0 0 68 0', 'none', '#e0f2fe', 3),
    ...ring(8, 400, 160, 34).map(([x, y]) => line(400, 160, x, y, C.gold, 10)), circle(400, 160, 27, C.gold), circle(400, 160, 11, INK), path('M576 118c22 16 26 40 20 62h-40c-6-22-2-46 20-62z', C.mint), circle(576, 150, 8, INK), path('M566 190l10 18 10-18', '#fb923c')) + arrow(302, 180, 322) + arrow(478, 180, 498) + path('M576 276C576 326 224 326 224 278M213 291l11-13 11 13', 'none', '#e9d5ff', 5)],
  'quantum-computing': [['#160b4a', '#4f46e5'], up(circle(400, 184, 124, INK, 'stroke="#a5b4fc" stroke-width="4"')) + `<g fill="none" stroke="#a5b4fc" stroke-width="3"><ellipse cx="400" cy="184" rx="124" ry="38"/><ellipse cx="400" cy="184" rx="42" ry="124" stroke-dasharray="6 8"/></g>` + line(400, 184, 400, 74, '#c7d2fe', 3) + up(line(400, 184, 474, 106, C.gold, 8), circle(474, 106, 14, C.gold), circle(400, 184, 9, '#fff')) + text(400, 52, '|0⟩', 26) + text(400, 336, '|1⟩', 26) +
    [120, 184, 248].map((y, i) => line(96, y, 250, y, '#c7d2fe', 4) + line(550, y, 704, y, '#c7d2fe', 4) + up(rect(130 + i * 26, y - 21, 42, 42, [C.pink, C.sky, C.mint][i], 8), text(151 + i * 26, y + 9, 'HXZ'[i], 24, INK), rect(642 - i * 26, y - 21, 42, 42, INK, 8, 'stroke="#fff" stroke-width="2"'), path(`M${651 - i * 26} ${y + 8}a12 12 0 0 1 24 0M${663 - i * 26} ${y + 8}l9-15`, 'none', '#fff', 3.5))).join('')],
  'cyber-security': [P.slate, `<g font-family="Consolas,Menlo,monospace" font-size="22" fill="#a5b4fc" opacity=".4">${range(8).map((r) => `<text x="110" y="${70 + r * 34}">${range(48).map((i) => ((i * 7 + r * 5 + ((i * r) % 3)) % 2)).join('')}</text>`).join('')}</g>` + up(path('M400 40l126 42v96c0 82-56 128-126 158-70-30-126-76-126-158V82z', '#fff'), path('M400 62l106 36v80c0 68-46 108-106 134-60-26-106-66-106-134V98z', '#2563eb'), path('M368 170v-22a32 32 0 0 1 64 0v22', 'none', '#fff', 12), rect(346, 168, 108, 82, '#fff', 14), circle(400, 202, 11, INK), line(400, 204, 400, 224, INK, 9))],
  'power-bi-data-analytics': [['#4a3202', '#e0a006'], up(rect(150, 56, 500, 256, INK, 18, 'stroke="#fff" stroke-opacity=".25" stroke-width="1.5"'), ...[['Sales', '₹8.4L', C.gold], ['Orders', '1,240', C.mint], ['Growth', '+18%', C.sky]].map(([a, b, c], i) => rect(170 + i * 156, 74, 146, 62, '#1c2850', 10) + text(184 + i * 156, 98, a, 15, '#9fb0dc', '') + text(184 + i * 156, 124, b, 22, c, '')), bars(180, 292, 26, [52, 86, 66, 112, 94, 128], ['#fbbf24', '#f59e0b'], 12), path('M432 262l38-40 34 18 44-62', 'none', C.mint, 6), circle(598, 222, 34, 'none', 'stroke="#38bdf8" stroke-width="19"'), circle(598, 222, 34, 'none', 'stroke="#f472b6" stroke-width="19" stroke-dasharray="78 400"'))],
  'sap-fico-finance-controlling': [P.blue, up(rect(150, 62, 320, 240, '#fff', 16), rect(150, 62, 320, 50, INK, 16), rect(150, 96, 320, 16, INK), text(232, 95, 'Debit', 20, C.sky), text(388, 95, 'Credit', 20, C.gold), line(310, 122, 310, 288, '#cbd5e1', 3), ...[['45,000', '12,500'], ['8,200', '30,700'], ['10,000', '20,000']].flatMap(([a, b], i) => [text(232, 150 + i * 38, a, 20, '#1e293b'), text(388, 150 + i * 38, b, 20, '#1e293b')]), line(172, 246, 448, 246, '#1e293b', 3), text(232, 280, '63,200', 21, '#1d4ed8'), text(388, 280, '63,200', 21, '#b45309')) +
    up(...[[540, 6], [622, 3]].map(([x, k]) => range(k).map((i) => `<ellipse cx="${x}" cy="${284 - i * 22}" rx="42" ry="15" fill="#b45309"/><ellipse cx="${x}" cy="${277 - i * 22}" rx="42" ry="15" fill="${C.gold}"/>`).join('')), text(540, 174, '₹', 22, '#92400e'), text(622, 240, '₹', 22, '#92400e'))],
  'servicenow-csa-administration': [P.teal, up(...[[140, 'New', C.sky], [330, 'Assigned', C.gold], [520, 'Resolved', C.mint]].map(([x, l, c], i) => rect(x, 84, 150, 190, '#fff', 16) + rect(x, 84, 150, 12, c, 6) + text(x + 16, 126, `INC00${i + 1}`, 17, '#64748b', '') + rect(x + 16, 140, 112, 10, '#cbd5e1', 5) + rect(x + 16, 160, 80, 10, '#e2e8f0', 5) + rect(x + 16, 226, 118, 32, c, 16) + text(x + 75, 248, l, 17, INK)), circle(215, 198, 17, '#0ea5e9'), path('M215 188v11M215 205.500v.5', 'none', '#fff', 5), person(405, 198, 21, '#f2b18c', '#d97706'), circle(595, 198, 17, '#10b981'), check(595, 197, 7, '#fff', 4)) + arrow(296, 180, 324) + arrow(486, 180, 514)],
  'salesforce-administration-crm': [P.sky, up(rect(130, 74, 236, 216, '#fff', 18), circle(248, 140, 40, '#bae6fd'), person(248, 146, 35, '#f2b18c', '#0284c7'), rect(188, 196, 120, 13, '#334155', 6), rect(206, 220, 84, 10, '#cbd5e1', 5), ...range(3).map((i) => rect(172 + i * 54, 246, 44, 28, ['#38bdf8', '#34d399', '#fbbf24'][i], 9))) +
    up(...[['Leads', 280, '#fff', '#0369a1'], ['Qualified', 220, C.sky, INK], ['Proposal', 160, C.gold, INK], ['Won', 100, C.mint, INK]].map(([l, w, f, k], i) => poly([[545 - w / 2, 74 + i * 56], [545 + w / 2, 74 + i * 56], [545 + w / 2 - 28, 124 + i * 56], [545 - w / 2 + 28, 124 + i * 56]], f) + text(545, 106 + i * 56, l, i === 3 ? 18 : 20, k)))],
  'sap-successfactors-employee-central': [P.indigo, path('M400 130V172M230 206V172H570V206M400 172V206', 'none', '#c7d2fe', 5) + up(...[[400, 90, '#f2b18c', '#4338ca', C.gold], [230, 250, '#c98b63', '#0d9488', '#fff'], [400, 250, '#f7c9a9', '#db2777', '#fff'], [570, 250, '#a86b45', '#2563eb', '#fff']].map(([x, y, s, t, b]) => circle(x, y, 48, b) + person(x, y + 3, 40, s, t)), circle(612, 214, 19, C.mint), check(612, 213, 8, INK, 5))],
  'microsoft-excel-advanced': [['#053d24', '#12935a'], up(rect(150, 52, 500, 262, '#fff', 14), rect(150, 52, 500, 44, '#14532d', 14), rect(150, 80, 500, 16, '#14532d'), text(174, 82, 'fx', 20, C.mint, 'font-style="italic"'), rect(208, 60, 300, 28, '#fff', 6), text(220, 81, '=SUM(B2:B5)', 18, '#14532d', ''), ...range(5).map((i) => line(150, 132 + i * 36, 650, 132 + i * 36, '#d9e5de', 2)), ...[252, 360, 468].map((x) => line(x, 98, x, 312, '#d9e5de', 2)),
    ...[['Item', 'Sales'], ['Pens', '120'], ['Books', '340'], ['Bags', '215'], ['Total', '675']].flatMap(([a, b], i) => [text(200, 121 + i * 37, a, 18, '#1f2937'), text(306, 121 + i * 37, b, 18, i === 4 ? '#15803d' : '#1f2937')]), rect(253, 241, 106, 36, 'none', 3, 'stroke="#16a34a" stroke-width="4"'), rect(384, 112, 244, 180, '#f0fdf4', 12), bars(408, 276, 38, [58, 138, 94, 116], ['#22c55e', '#86efac'], 14))],
  'matlab-engineering-computing': [['#4a1a06', '#e0601a'], (() => {
    const k = 13, f = (i, j) => { const a = (i - 6) / 1.9, b = (j - 6) / 1.9, d = Math.hypot(a, b) * 1.7 + 0.001; return (Math.sin(d) / d) * 118; };
    const pt = (i, j) => [400 + (i - j) * 21, 100 + (i + j) * 10.5 - f(i, j) + 34];
    const colour = (z) => ['#3b0f70', '#7c2d92', '#c8437a', '#f2724f', '#fbae4a', '#fdf0a0'][Math.max(0, Math.min(5, Math.floor((z + 28) / 22)))];
    const cells = [];
    for (let i = 0; i < k - 1; i++) for (let j = 0; j < k - 1; j++) cells.push([i + j, poly([pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)], colour((f(i, j) + f(i + 1, j + 1)) / 2), '#fff', 1)]);
    return up(...cells.sort((a, b) => a[0] - b[0]).map((c) => c[1]));
  })() + up(rect(128, 62, 190, 44, INK, 12), `<g font-family="Consolas,Menlo,monospace">${text(223, 91, 'surf(X, Y, Z)', 20, C.gold)}</g>`)],
  'selenium-testing-java': [P.green, win(140, 58, 360, 246, 'login test', rect(170, 108, 300, 40, '#22305c', 8) + text(188, 134, 'student@mail', 18, C.white, '') + rect(170, 160, 300, 40, '#22305c', 8) + text(188, 187, '••••••••', 20, C.white, '') + rect(170, 216, 300, 46, '#10b981', 10) + text(320, 246, 'Login', 21)) + up(path('M420 236v58l15-13 10 24 13-6-10-23h20z', '#fff', INK, 3)) +
    up(rect(526, 84, 158, 190, '#fff', 16), ...range(4).map((i) => circle(552, 116 + i * 42, 13, i === 2 ? '#ef4444' : '#10b981') + (i === 2 ? path(`M547 ${111 + i * 42}l10 10M557 ${111 + i * 42}l-10 10`, 'none', '#fff', 3.5) : check(552, 116 + i * 42, 6, '#fff', 3.5)) + rect(576, 111 + i * 42, [84, 66, 78, 58][i], 10, '#94a3b8', 5)))],
  'blockchain-development': [P.indigo, [[262, 338], [462, 538]].map(([a, b]) => up(rect(a - 8, 172, b - a + 16, 26, 'none', 13, `stroke="${C.gold}" stroke-width="9"`))).join('') + up(...[200, 400, 600].map((x, i) => box(x, 128, 82, 88, [['#c7d2fe', '#4338ca', '#6366f1'], ['#fde68a', '#b45309', '#f59e0b'], ['#a7f3d0', '#047857', '#10b981']][i]))) + [200, 400, 600].map((x, i) => up(rect(x - 56, 278, 112, 34, INK, 10), `<g font-family="Consolas,Menlo,monospace">${text(x, 301, ['0x3f…a1', '0xa1…7c', '0x7c…e9'][i], 18, C.white)}</g>`)).join('')],
};

mkdirSync(OUT, { recursive: true });
for (const [slug, [[dark, bright], art]] of Object.entries(scenes)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450" viewBox="0 0 800 450" font-family="Inter,'Segoe UI',Roboto,Arial,sans-serif">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bright}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="#fff" stroke-opacity=".07"/></pattern>
<filter id="lift" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="10" stdDeviation="11" flood-color="#030712" flood-opacity=".38"/></filter></defs>
<rect width="800" height="450" fill="url(#bg)"/><rect width="800" height="450" fill="url(#grid)"/><ellipse cx="400" cy="180" rx="400" ry="230" fill="url(#glow)"/>
<g transform="translate(-44 -14) scale(1.11)">${art}</g>
</svg>
`;
  writeFileSync(new URL(`${slug}.svg`, OUT), svg);
}
console.log(`${Object.keys(scenes).length} course pictures written`);
