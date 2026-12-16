// ===============================================================
// منطق المحتوى: تحويل (الجملة + الكلمة) إلى جملة فيها فراغ
// يعمل بدون أي ذكاء صناعي: مطابقة نصية بسيطة لا تتأثر بحالة الأحرف
// ولا بالمسافات الزائدة ولا بعلامات الترقيم الملاصقة للكلمة.
// ===============================================================

// علامة الفراغ التي يجوز للمشرف كتابتها بنفسه: ثلاث شرطات سفلية أو أكثر
import { t } from './i18n.js';
export const BLANK_RE = /_{2,}/;

// علامات الترقيم التي تُزال من أطراف الكلمة عند المقارنة
const EDGE_PUNCT = /^[\s"'“”‘’«»()[\]{}.,;:!?؟،…\-–—]+|[\s"'“”‘’«»()[\]{}.,;:!?؟،…\-–—]+$/g;

/** تنظيف المسافات: حذف الزائدة من الأطراف ودمج المتكررة */
export function cleanSpaces(str) {
  return String(str ?? '').replace(/\s+/g, ' ').trim();
}

/** شكل الكلمة للمقارنة: أحرف صغيرة بدون ترقيم في الأطراف */
export function normWord(str) {
  return cleanSpaces(str).replace(EDGE_PUNCT, '').toLowerCase();
}

/**
 * تقسيم الجملة إلى "رموز" مع حفظ موضع كل رمز
 * كل رمز: { raw, core, lead, trail }
 *  raw  = النص الأصلي كما كُتب
 *  core = الكلمة بدون ترقيم الأطراف
 *  lead/trail = الترقيم الملاصق قبل/بعد الكلمة
 */
export function tokenize(sentence) {
  const parts = cleanSpaces(sentence).split(' ').filter(Boolean);
  return parts.map((raw) => {
    const m = raw.match(/^([^\p{L}\p{N}_]*)(.*?)([^\p{L}\p{N}_]*)$/u);
    const lead = m ? m[1] : '';
    const core = m ? m[2] : raw;
    const trail = m ? m[3] : '';
    return { raw, core, lead, trail };
  });
}

/**
 * إيجاد كل مواضع الكلمة (أو العبارة) داخل الجملة
 * @returns {number[]} فهارس الرموز التي تبدأ عندها الكلمة
 */
export function findOccurrences(sentence, word) {
  const tokens = tokenize(sentence);
  const target = normWord(word).split(' ').filter(Boolean);
  if (!target.length) return [];
  const out = [];
  for (let i = 0; i + target.length <= tokens.length; i++) {
    let ok = true;
    for (let j = 0; j < target.length; j++) {
      if (normWord(tokens[i + j].core) !== target[j]) { ok = false; break; }
    }
    if (ok) out.push(i);
  }
  return out;
}

/**
 * تحليل صف واحد من صفوف المحتوى
 * @param {{s:string, w:string, pos?:number}} row
 * @returns {{status:'ok'|'empty'|'missing'|'ambiguous', message?:string,
 *            before?:string, after?:string, answer?:string, occurrences?:number[], tokens?:Array}}
 */
export function analyzeRow(row) {
  const s = cleanSpaces(row?.s);
  const w = cleanSpaces(row?.w).replace(EDGE_PUNCT, '');
  if (!s && !w) return { status: 'empty', message: t('الصف فارغ — اكتب الجملة والكلمة أو احذف الصف') };
  if (!s) return { status: 'empty', message: t('اكتب الجملة') };
  if (!w) return { status: 'empty', message: t('اكتب الكلمة') };

  // الحالة 1: المشرف كتب الفراغ بنفسه ___
  const bm = s.match(BLANK_RE);
  if (bm) {
    const idx = bm.index;
    return {
      status: 'ok',
      // نحتفظ بالمسافات كما هي: النص = before + الفراغ + after
      before: s.slice(0, idx),
      after: s.slice(idx + bm[0].length),
      answer: w,
    };
  }

  // الحالة 2: الكلمة مكتوبة داخل الجملة → نحوّلها إلى فراغ
  const tokens = tokenize(s);
  const occ = findOccurrences(s, w);
  if (occ.length === 0) {
    return { status: 'missing', message: t('الكلمة غير موجودة في الجملة'), tokens };
  }
  let start = occ[0];
  if (occ.length > 1) {
    if (Number.isInteger(row.pos) && occ.includes(row.pos)) start = row.pos;
    else return { status: 'ambiguous', message: t('الكلمة مكررة — انقر على الموضع الذي يكون فيه الفراغ'), occurrences: occ, tokens };
  }
  const len = normWord(w).split(' ').length;
  const first = tokens[start];
  const last = tokens[start + len - 1];
  const beforeParts = tokens.slice(0, start).map((t) => t.raw);
  const afterParts = tokens.slice(start + len).map((t) => t.raw);
  return {
    status: 'ok',
    // نحافظ على الترقيم الملاصق (مثل علامة التنصيص قبل الكلمة أو الفاصلة بعدها)
    before: joinLead(beforeParts, first.lead),
    after: joinTrail(last.trail, afterParts),
    // الجواب يُعرض كما كتبه المعلم في خانة الكلمة
    answer: w,
    occurrences: occ,
    tokens,
  };
}

// before ينتهي بمسافة إن كان بعده فراغ مستقل، والترقيم الملاصق يبقى ملتصقًا بالفراغ
function joinLead(parts, lead) {
  return (parts.length ? parts.join(' ') + ' ' : '') + (lead || '');
}
function joinTrail(trail, parts) {
  return (trail || '') + (parts.length ? ' ' + parts.join(' ') : '');
}

/** تحويل صفوف المحرر إلى عناصر جاهزة للعب (الصالحة فقط) */
export function compileItems(rows) {
  const out = [];
  for (const r of rows || []) {
    const a = analyzeRow(r);
    if (a.status === 'ok') out.push({ b: a.before, a: a.after, w: a.answer });
  }
  return out;
}

/** نص المعاينة: الجملة كما ستظهر للطالب */
export function previewText(a) {
  if (a.status !== 'ok') return '';
  return `${a.before}____${a.after}`;
}

// ---------------------------------------------------------------
// مجموعة تجريبية جاهزة (24 جملة) — مرتبة تقريبًا من الأقصر للأطول
// ---------------------------------------------------------------
export const SAMPLE_SET = {
  name: t('مجموعة تجريبية — كلمات يومية'),
  rows: [
    { s: 'I go to school every day.', w: 'go' },
    { s: 'She drinks milk in the morning.', w: 'drinks' },
    { s: 'The cat is under the table.', w: 'under' },
    { s: 'We play football after class.', w: 'play' },
    { s: 'My brother is very tall.', w: 'tall' },
    { s: 'Please open the window.', w: 'open' },
    { s: 'The sun is hot today.', w: 'hot' },
    { s: 'I have two sisters and one brother.', w: 'sisters' },
    { s: 'They are watching a movie now.', w: 'watching' },
    { s: 'He usually wakes up at seven o\'clock.', w: 'wakes' },
    { s: 'Can you help me carry this bag?', w: 'carry' },
    { s: 'The library is next to the bank.', w: 'library' },
    { s: 'It was raining when I left the house.', w: 'raining' },
    { s: 'My father bought a new car last week.', w: 'bought' },
    { s: 'She is the most beautiful bird in the garden.', w: 'beautiful' },
    { s: 'We should always tell the truth.', w: 'truth' },
    { s: 'The students were quiet during the exam.', w: 'quiet' },
    { s: 'I am interested in learning new languages.', w: 'interested' },
    { s: 'Please turn off the lights before you leave the room.', w: 'leave' },
    { s: 'If it rains tomorrow, we will stay at home and read books.', w: 'stay' },
    { s: 'The doctor advised him to exercise regularly and eat healthy food.', w: 'advised' },
    { s: 'Although the test was difficult, most of the students passed it.', w: 'difficult' },
    { s: 'She has been working at the hospital since she graduated from university.', w: 'graduated' },
    { s: 'Reading every night before bed can improve your vocabulary very quickly.', w: 'improve' },
  ],
};
