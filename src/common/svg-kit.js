// ===============================================================
// أدوات صغيرة لكتابة رسومات SVG بستايل موحّد (حواف دائرية، حدود ناعمة)
// ===============================================================
const LINE = '#3b2d4f';

/** دائرة. stroke = 'none' لإلغاء الحد */
export const c = (cx, cy, rr, fill, stroke, sw) =>
  `<circle cx="${cx}" cy="${cy}" r="${rr}" fill="${fill}"${st(stroke, sw)}/>`;
/** شكل بيضاوي */
export const e = (cx, cy, rx, ry, fill, stroke, sw) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}"${st(stroke, sw)}/>`;
/** مستطيل بحواف دائرية */
export const r = (x, y, w, h, rx, fill, stroke, sw) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"${st(stroke, sw)}/>`;
/** مسار حر */
export const p = (d, fill, stroke, sw) => `<path d="${d}" fill="${fill}"${st(stroke, sw)}/>`;
/** مجموعة مع تحويل وشفافية اختيارية */
export const g = (transform, inner, opacity) =>
  `<g${transform ? ` transform="${transform}"` : ''}${opacity != null ? ` opacity="${opacity}"` : ''}>${inner}</g>`;

function st(stroke, sw) {
  if (stroke === 'none') return ' stroke="none"';
  if (stroke === undefined) return ''; // يرث الحد الناعم الافتراضي
  return ` stroke="${stroke}" stroke-width="${sw ?? 3}" stroke-opacity="1"`;
}

/** خلفية سماء متدرجة (بدون id: نستعمل مستطيلين متداخلين بشفافية) */
export const sky = (top, bottom) => {
  let out = `<rect x="0" y="0" width="200" height="200" fill="${bottom}" stroke="none"/>`;
  for (let i = 0; i < 8; i++) out += `<rect x="0" y="0" width="200" height="${150 - i * 18}" fill="${top}" stroke="none" opacity=".2"/>`;
  return out;
};

export const grass = (y, a, b) =>
  p(`M0 ${y} Q50 ${y - 10} 100 ${y} T200 ${y} L200 200 L0 200 Z`, a, 'none') +
  p(`M0 ${y + 18} Q60 ${y + 8} 120 ${y + 18} T200 ${y + 16} L200 200 L0 200 Z`, b, 'none');

export function sun(cx, cy, R) {
  let rays = '';
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI / 4) * i;
    const x1 = cx + Math.cos(a) * (R + 4), y1 = cy + Math.sin(a) * (R + 4);
    const x2 = cx + Math.cos(a) * (R + 10), y2 = cy + Math.sin(a) * (R + 10);
    rays += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#ffc93c" stroke-width="3.5" stroke-linecap="round"/>`;
  }
  return rays + c(cx, cy, R, '#ffd84d', '#ffc93c', 2);
}

export function cloud(cx, cy, s = 1) {
  return g(`translate(${cx} ${cy}) scale(${s})`,
    e(0, 6, 26, 11, '#fff', 'none') + c(-11, 0, 11, '#fff', 'none') + c(5, -5, 14, '#fff', 'none') + c(17, 3, 9, '#fff', 'none'));
}

export function star(cx, cy, R, fill) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (Math.PI / 5) * i;
    const rad = i % 2 ? R * 0.45 : R;
    d += `${i ? 'L' : 'M'}${(cx + rad * Math.cos(a)).toFixed(1)} ${(cy + rad * Math.sin(a)).toFixed(1)} `;
  }
  return p(d + 'Z', fill, 'none');
}

export function flower(cx, cy, col, s = 1) {
  return g(`translate(${cx} ${cy}) scale(${s})`,
    [0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="-6" rx="4.5" ry="6.5" fill="${col}" transform="rotate(${a})"/>`).join('') +
    c(0, 0, 4, '#ffcf3f', 'none'));
}

/** ستايل الحدود الافتراضي لكل الرسومات */
export const BASE_STYLE = `stroke="${LINE}" stroke-opacity=".28" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
