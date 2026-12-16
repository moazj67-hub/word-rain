// ===============================================================
// شخصيات كرتونية أصلية بسيطة (أفاتار) — 12 شخصية
// ===============================================================
import { t } from './i18n.js';
import { esc } from './util.js';
import { c, e, p, r } from './svg-kit.js';

const eyes = (y = 52, dx = 11, col = '#3b2d4f') =>
  c(50 - dx, y, 4.5, col, 'none') + c(50 + dx, y, 4.5, col, 'none') + c(51.5 - dx, y - 1.5, 1.6, '#fff', 'none') + c(51.5 + dx, y - 1.5, 1.6, '#fff', 'none');
const smile = (y = 63) => p(`M42 ${y} Q50 ${y + 7} 58 ${y}`, 'none', '#3b2d4f', 2.5);
const cheeks = (y = 60) => c(34, y, 4.5, '#ff9fb5', 'none') + c(66, y, 4.5, '#ff9fb5', 'none');

const AV = [
  { name: 'قطة', bg: '#ffe3ec', svg: p('M22 40 L28 14 L44 30 Z M78 40 L72 14 L56 30 Z', '#ffb36b') + c(50, 55, 30, '#ffb36b') + eyes() + cheeks() + p('M47 59 L53 59 L50 62 Z', '#ff7a9a', 'none') + p('M42 64 Q46 68 50 64 Q54 68 58 64', 'none', '#3b2d4f', 2) },
  { name: 'دب', bg: '#fff0d6', svg: c(26, 30, 11, '#b07a4f') + c(74, 30, 11, '#b07a4f') + c(50, 55, 30, '#c98a5a') + e(50, 64, 12, 9, '#f2d2b0', 'none') + eyes(50) + e(50, 60, 4, 3, '#3b2d4f', 'none') + smile(66) },
  { name: 'أرنب', bg: '#ece6ff', svg: e(38, 22, 7, 20, '#fff') + e(62, 22, 7, 20, '#fff') + e(38, 24, 3, 13, '#ffb3c8', 'none') + e(62, 24, 3, 13, '#ffb3c8', 'none') + c(50, 58, 28, '#ffffff') + eyes(55) + cheeks(63) + p('M47 62 L53 62 L50 65 Z', '#ff7a9a', 'none') + smile(67) },
  { name: 'باندا', bg: '#e6f7ef', svg: c(27, 32, 10, '#3b3b4f') + c(73, 32, 10, '#3b3b4f') + c(50, 56, 29, '#fff') + e(39, 52, 8, 10, '#3b3b4f', 'none') + e(61, 52, 8, 10, '#3b3b4f', 'none') + c(40, 52, 3, '#fff', 'none') + c(60, 52, 3, '#fff', 'none') + e(50, 62, 4, 3, '#3b3b4f', 'none') + smile(66) },
  { name: 'ثعلب', bg: '#fff1e0', svg: p('M20 30 L32 12 L42 34 Z M80 30 L68 12 L58 34 Z', '#ff8a3d') + p('M20 36 Q50 20 80 36 Q78 70 50 84 Q22 70 20 36 Z', '#ff8a3d') + p('M30 56 Q50 50 70 56 Q66 74 50 84 Q34 74 30 56 Z', '#fff', 'none') + eyes(50) + c(50, 70, 4, '#3b2d4f', 'none') },
  { name: 'ضفدع', bg: '#e3f9e0', svg: c(34, 32, 12, '#6fd36b') + c(66, 32, 12, '#6fd36b') + e(50, 58, 32, 24, '#6fd36b') + c(34, 31, 7, '#fff', 'none') + c(66, 31, 7, '#fff', 'none') + c(34, 32, 3.5, '#3b2d4f', 'none') + c(66, 32, 3.5, '#3b2d4f', 'none') + p('M32 60 Q50 74 68 60', 'none', '#3b2d4f', 2.5) + cheeks(62) },
  { name: 'بومة', bg: '#efe6ff', svg: p('M24 34 L30 20 L40 30 Z M76 34 L70 20 L60 30 Z', '#9b7bd6') + e(50, 56, 28, 30, '#9b7bd6') + e(50, 66, 16, 16, '#d9ccff', 'none') + c(39, 46, 10, '#fff') + c(61, 46, 10, '#fff') + c(39, 46, 4.5, '#3b2d4f', 'none') + c(61, 46, 4.5, '#3b2d4f', 'none') + p('M46 54 L54 54 L50 60 Z', '#ffb547', 'none') },
  { name: 'روبوت', bg: '#e0f2ff', svg: p('M50 14 L50 24', 'none', '#7a8bb0', 3) + c(50, 12, 4, '#ff6b6b') + r(22, 24, 56, 50, 14, '#a9c4ea') + r(30, 36, 40, 20, 8, '#2f3a56', 'none') + c(41, 46, 4, '#6ff3ff', 'none') + c(59, 46, 4, '#6ff3ff', 'none') + r(38, 62, 24, 5, 2.5, '#5b6a9a', 'none') + c(18, 48, 5, '#7a8bb0') + c(82, 48, 5, '#7a8bb0') },
  { name: 'كائن فضائي', bg: '#e9ffe9', svg: p('M36 22 L32 10 M64 22 L68 10', 'none', '#57c26a', 3) + c(32, 9, 4, '#ffd23f') + c(68, 9, 4, '#ffd23f') + e(50, 52, 30, 32, '#7fe08f') + e(40, 48, 8, 10, '#2f3a56', 'none') + e(60, 48, 8, 10, '#2f3a56', 'none') + c(42, 45, 2.5, '#fff', 'none') + c(62, 45, 2.5, '#fff', 'none') + smile(66) },
  { name: 'كتكوت', bg: '#fffbd6', svg: p('M46 22 Q50 12 54 22', '#ffd23f') + c(50, 55, 30, '#ffe15c') + eyes(50) + p('M44 58 L56 58 L50 66 Z', '#ff9f3d') + cheeks(60) },
  { name: 'بطريق', bg: '#e4efff', svg: c(50, 54, 31, '#2f3a56') + e(50, 60, 22, 22, '#fff', 'none') + c(41, 50, 6, '#fff', 'none') + c(59, 50, 6, '#fff', 'none') + c(41, 50, 3, '#2f3a56', 'none') + c(59, 50, 3, '#2f3a56', 'none') + p('M44 58 L56 58 L50 65 Z', '#ffa94d', 'none') + cheeks(62) },
  { name: 'أسد صغير', bg: '#fff3d6', svg: c(50, 52, 34, '#e8953a') + c(50, 55, 25, '#ffc85a') + eyes(52, 10) + p('M46 60 L54 60 L50 64 Z', '#8a4b3a', 'none') + smile(66) + c(30, 32, 7, '#ffc85a') + c(70, 32, 7, '#ffc85a') },
];

export const AVATAR_COUNT = AV.length;
export const avatarName = (i) => AV[i]?.name ?? '';

/** رسم الأفاتار كـ SVG */
export function renderAvatar(i, cls = '') {
  const a = AV[((i % AV.length) + AV.length) % AV.length];
  return `<svg class="avatar ${cls}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(t(a.name))}">` +
    `<circle cx="50" cy="50" r="50" fill="${a.bg}"/>` +
    `<g stroke="#3b2d4f" stroke-opacity=".25" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${a.svg}</g></svg>`;
}
