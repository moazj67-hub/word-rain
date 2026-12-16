// ===============================================================
// مكتبة الصور الخمس والعشرين + دالة الرسم بحسب عدد القطع المكشوفة
// ===============================================================
import { t } from './i18n.js';
import { esc } from './util.js';
import { PICTURES_A } from './pictures-a.js';
import { PICTURES_B } from './pictures-b.js';
import { BASE_STYLE } from './svg-kit.js';

export const PICTURES = [...PICTURES_A, ...PICTURES_B];
export const PIECES = 10; // عدد القطع في كل صورة
export const PICTURE_COUNT = PICTURES.length;

let uidCounter = 0;

/**
 * رسم صورة بحسب عدد القطع المكشوفة
 * @param {number} id رقم الصورة 0..24
 * @param {number} revealed عدد القطع المكشوفة 0..10
 * @param {{ghost?:boolean, popIndex?:number, cls?:string}} opt
 *  ghost: إظهار القطع غير المكشوفة كظل باهت (تلميح للشكل)
 *  popIndex: رقم القطعة التي انكشفت للتو (لتحريكها)
 */
export function renderPicture(id, revealed = PIECES, opt = {}) {
  const pic = PICTURES[((id % PICTURES.length) + PICTURES.length) % PICTURES.length];
  const ghost = opt.ghost !== false;
  const fid = `wrg${++uidCounter}`;
  let body = '';
  pic.layers.forEach((layer, i) => {
    if (i < revealed) {
      body += `<g class="pc${i === opt.popIndex ? ' pop' : ''}">${layer}</g>`;
    } else if (ghost) {
      body += `<g class="pc ghost" filter="url(#${fid})" opacity=".14">${layer}</g>`;
    }
  });
  return `<svg class="pic ${opt.cls || ''}" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(t(pic.name))}">` +
    `<defs><filter id="${fid}"><feColorMatrix type="saturate" values="0"/></filter>` +
    `<clipPath id="${fid}c"><rect width="200" height="200" rx="18"/></clipPath></defs>` +
    `<rect width="200" height="200" rx="18" fill="#f4f1fb"/>` +
    `<g clip-path="url(#${fid}c)" ${BASE_STYLE}>${body}</g></svg>`;
}

export const pictureName = (id) => PICTURES[id]?.name ?? '';
