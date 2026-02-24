/* Hand-drawn cleaning things: flat shapes, no outlines, one small palette.
   Every drawing lives in a 100 x 100 box. */
const R = '#c8563f', R2 = '#a84532', M = '#e2b04e', M2 = '#c9943a', G = '#587a66', G2 = '#3f5c4c', B = '#86a3bd', B2 = '#5f7f9c',
  C = '#f2e6d3', C2 = '#dfcdb2', T = '#a9805d', T2 = '#86624a', W = '#fffaf1', K = '#4d4039', P = '#e5a79a', S = '#b9cdb8', F = '#dde8ee';
const p = (d, f, x = '') => `<path d="${d}" fill="${f}" ${x}/>`;
const l = (d, c, w = 2, x = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
const r = (x, y, w, h, q, f, a = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${f}" ${a}/>`;
const o = (x, y, a, f, b = a) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}"/>`;
const leaf = (x, y, s = 1, c = G2) => `<g transform="translate(${x} ${y}) scale(${s})">${l('M0 12V-6', c, 1.8)}${p('M0 6C-9 5-10-2-9-5C-3-5 0 0 0 6Z', c)}${p('M0 2C8 1 10-5 9-9C3-9 0-4 0 2Z', c)}${p('M0-4C-4-9-2-14 0-16C3-13 4-8 0-4Z', c)}</g>`;
const spark = (x, y, c = M) => l(`M${x} ${y}l-3-7M${x + 6} ${y - 1}l2-8M${x + 12} ${y + 2}l6-5`, c, 2);
const tilt = (a, s) => `<g transform="rotate(${a} 50 50)">${s}</g>`;

