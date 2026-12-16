// أدوات عامة صغيرة

import { t } from './i18n.js';
/** رمز عشوائي آمن من حروف وأرقام سهلة القراءة */
export function randomCode(len = 6, alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789') {
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}
export const randomToken = () => randomCode(16, 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789');

/** خلط مصفوفة (Fisher–Yates) */
export function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

/** حماية النص قبل وضعه في HTML */
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** تنظيف اسم الطالب: حذف المسافات الزائدة */
export function cleanName(s) {
  return String(s ?? '').replace(/\s+/g, ' ').trim();
}
/** التحقق من الاسم: 2–20 حرفًا، عربي أو إنجليزي (مع أرقام ومسافات) */
export function validateName(s) {
  const n = cleanName(s);
  if (n.length < 2) return t('الاسم قصير جدًا (حرفان على الأقل)');
  if (n.length > 20) return t('الاسم طويل جدًا (20 حرفًا كحد أقصى)');
  if (!/^[\p{Script=Arabic}\p{Script=Hebrew}A-Za-z0-9 ._\-'ـ״׳]+$/u.test(n)) return t('استعمل حروفًا عربية أو عبرية أو إنجليزية فقط');
  if (!/[\p{Script=Arabic}\p{Script=Hebrew}A-Za-z]/u.test(n)) return t('يجب أن يحتوي الاسم على حروف');
  return '';
}
/** مفتاح الاسم لمنع التكرار (لا يتأثر بالحالة أو المسافات أو التشكيل) */
export function nameKey(s) {
  return cleanName(s)
    .toLowerCase()
    .replace(/[ً-ْـ]/g, '') // التشكيل والتطويل
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[\s.#$\[\]\/]/g, '');
}
/** مفتاح آمن لكلمة داخل Firebase (لتقرير الأخطاء) */
export function wordKey(w) {
  return String(w).toLowerCase().replace(/[.#$\[\]\/]/g, '_').slice(0, 60) || '_';
}

/** معرّف ثابت للجهاز محفوظ في المتصفح */
export function deviceId() {
  let id = localStorage.getItem('wr_device');
  if (!id) { id = randomToken() + randomCode(6); localStorage.setItem('wr_device', id); }
  return id;
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function fmtTime(ms) {
  const t = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}
