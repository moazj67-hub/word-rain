// ===============================================================
// محرر المحتوى: صفوف (جملة + كلمة) بدون رفع ملفات وبدون ذكاء صناعي
// - تحقق فوري + معاينة + اختيار الموضع عند تكرار الكلمة
// - Enter ينشئ صفًا جديدًا، ولصق عدة أسطر ينشئ صفًا لكل سطر
// - حفظ تلقائي للمسودة في المتصفح، وحفظ نهائي في Firebase كمجموعات
// ===============================================================
import { t } from '../common/i18n.js';
import { db } from '../firebase.js';
import { ref, onValue, set, remove, push, serverTimestamp } from 'firebase/database';
import { P, MIN_SENTENCES } from '../common/room.js';
import { $, esc } from '../common/util.js';
import { analyzeRow, previewText, compileItems, SAMPLE_SET, normWord } from '../common/content.js';
import { BUILTIN_SETS, isBuiltin } from '../common/builtin-sets.js';

let sets = {};          // كل المجموعات من Firebase
let curId = null;       // المجموعة المفتوحة
let rows = [];          // صفوف المحرر الحالية
let name = '';
let draftTimer = 0;
let sampleChecked = false;

const draftKey = (id) => `wr_draft_${id}`;
/** كل المجموعات: الخاصة بالمعلم (Firebase) + الجاهزة المدمجة (للقراءة فقط) */
const all = () => ({ ...BUILTIN_SETS, ...sets });
/** الترتيب: مجموعات المعلم (الأحدث أولًا) ثم المجموعات الجاهزة */
export function sortedIds() {
  const mine = Object.keys(sets).sort((a, b) => (sets[b].updatedAt || 0) - (sets[a].updatedAt || 0));
  const ready = Object.keys(BUILTIN_SETS).sort((a, b) => BUILTIN_SETS[a].order - BUILTIN_SETS[b].order);
  return [...mine, ...ready];
}

export function initEditor() {
  onValue(ref(db, P.sets()), (snap) => {
    sets = snap.val() || {};
    // أول مرة: نضيف المجموعة التجريبية تلقائيًا إن لم توجد أي مجموعة
    if (!sampleChecked) {
      sampleChecked = true;
      if (!Object.keys(sets).length) { addSample(); return; }
    }
    if (!curId || !all()[curId]) {
      const first = sortedIds()[0];
      if (first) open(first);
    }
    renderList();
    document.dispatchEvent(new CustomEvent('wr:sets', { detail: sets }));
  });

  $('#newSetBtn').addEventListener('click', async () => {
    const id = push(ref(db, P.sets())).key;
    const data = { name: t('درس {n}', { n: Object.keys(sets).length + 1 }), rows: [{ s: '', w: '' }], count: 0 };
    sets[id] = { ...data, updatedAt: Date.now() }; // نفتحها فورًا قبل رد السيرفر
    open(id);
    setTimeout(() => $('#setName').select(), 50);
    await set(ref(db, P.set(id)), { ...data, updatedAt: serverTimestamp() });
  });
  $('#sampleBtn').addEventListener('click', addSample);
  $('#dupSetBtn').addEventListener('click', async () => {
    if (!curId) return;
    const id = push(ref(db, P.sets())).key;
    await set(ref(db, P.set(id)), { name: t('{name} (نسخة)', { name }).slice(0, 60), rows: cleanRows(rows), count: compileItems(rows).length, updatedAt: serverTimestamp() });
    open(id);
  });
  $('#delSetBtn').addEventListener('click', async () => {
    if (!curId || isBuiltin(curId) || !confirm(t('حذف المجموعة "{name}" نهائيًا؟', { name }))) return;
    const id = curId; curId = null;
    localStorage.removeItem(draftKey(id));
    await remove(ref(db, P.set(id)));
  });
  $('#saveSetBtn').addEventListener('click', save);
  $('#addRowBtn').addEventListener('click', () => { addRow(rows.length); focusRow(rows.length - 1, 's'); });
  $('#setName').addEventListener('input', (e) => { name = e.target.value; touched(); });
  $('#discardDraft').addEventListener('click', () => { localStorage.removeItem(draftKey(curId)); loadFromSaved(curId); });
  addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && !$('#v-content').classList.contains('hidden')) { e.preventDefault(); save(); }
  });
}

async function addSample() {
  const id = push(ref(db, P.sets())).key;
  await set(ref(db, P.set(id)), { name: SAMPLE_SET.name, rows: SAMPLE_SET.rows, count: SAMPLE_SET.rows.length, updatedAt: serverTimestamp() });
  open(id);
}

function cleanRows(rs) {
  return rs.map((r) => {
    const o = { s: (r.s || '').trim(), w: (r.w || '').trim() };
    if (Number.isInteger(r.pos)) o.pos = r.pos;
    return o;
  });
}

// ---------------- قائمة المجموعات ----------------
function renderList() {
  const A = all();
  const item = (id) => {
    const s = A[id];
    const n = s.count ?? compileItems(toArr(s.rows)).length;
    return `<li class="${id === curId ? 'active' : ''}${s.builtin ? ' builtin' : ''}" data-id="${id}"><span>${s.builtin ? '📘 ' : ''}${esc(s.name)}</span><small>${t('{n} جملة', { n })}</small></li>`;
  };
  const ids = sortedIds();
  const mine = ids.filter((id) => !isBuiltin(id)), ready = ids.filter(isBuiltin);
  $('#setList').innerHTML = (mine.map(item).join('') || `<li class="muted">${t('لا توجد مجموعات')}</li>`) +
    (ready.length ? `<li class="set-group">${t('📘 مجموعات جاهزة لكل المعلمين')}</li>` + ready.map(item).join('') : '');
  $('#setList').querySelectorAll('li[data-id]').forEach((li) => li.addEventListener('click', () => open(li.dataset.id)));
}

const toArr = (v) => (Array.isArray(v) ? v.filter(Boolean) : v ? Object.values(v) : []);

// ---------------- فتح مجموعة ----------------
function open(id) {
  curId = id;
  if (isBuiltin(id)) { loadFromSaved(id); return; }
  const draft = JSON.parse(localStorage.getItem(draftKey(id)) || 'null');
  const saved = sets[id];
  const differs = draft && saved &&
    (draft.name !== saved.name || JSON.stringify(cleanRows(draft.rows)) !== JSON.stringify(cleanRows(toArr(saved.rows))));
  if (differs) {
    rows = draft.rows; name = draft.name;
    $('#draftNote').classList.remove('hidden');
    setSaveState('dirty');
  } else {
    loadFromSaved(id);
    return;
  }
  paint();
}

function loadFromSaved(id) {
  const s = all()[id];
  rows = toArr(s?.rows).map((r) => ({ ...r }));
  if (!rows.length) rows = [{ s: '', w: '' }];
  name = s?.name || '';
  $('#draftNote').classList.add('hidden');
  setSaveState('saved');
  paint();
}

function paint() {
  $('#setName').value = name;
  renderRows();
  renderList();
  // المجموعات الجاهزة للقراءة فقط: للتعديل يضغط المعلم «نسخ المجموعة»
  const ro = isBuiltin(curId);
  $('#editor').classList.toggle('readonly', ro);
  $('#readonlyNote').classList.toggle('hidden', !ro);
  $('#setName').disabled = ro;
  for (const b of ['#saveSetBtn', '#delSetBtn', '#addRowBtn']) $(b).classList.toggle('hidden', ro);
  if (ro) $('#rows').querySelectorAll('input,button').forEach((e) => { e.disabled = true; });
}

// ---------------- الصفوف ----------------
function renderRows() {
  const box = $('#rows');
  box.innerHTML = '';
  rows.forEach((r, i) => box.appendChild(rowEl(r, i)));
  for (const el of box.children) validateRow(el);
  updateCount();
}

function rowEl(r, i) {
  const el = document.createElement('div');
  el.className = 'row';
  el.innerHTML = `
    <span class="handle" title="${t('اسحب لتغيير الترتيب')}">⋮⋮</span>
    <span class="num">${i + 1}</span>
    <input class="field s" dir="ltr" placeholder="I go to school every day." value="${esc(r.s || '')}" spellcheck="true">
    <input class="field w" dir="ltr" placeholder="go" value="${esc(r.w || '')}" spellcheck="false" autocapitalize="off">
    <button class="del" type="button" title="${t('حذف الصف')}">🗑️</button>
    <div class="row-foot"><span class="preview" dir="ltr"></span><span class="msg"></span><div class="tokens" dir="ltr"></div></div>`;
  const s = el.querySelector('.s');
  const w = el.querySelector('.w');
  s.addEventListener('input', () => { rows[idx(el)].s = s.value; delete rows[idx(el)].pos; validateRow(el); touched(); });
  w.addEventListener('input', () => { rows[idx(el)].w = w.value; delete rows[idx(el)].pos; validateRow(el); touched(); });
  s.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); w.focus(); } });
  w.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const at = idx(el) + 1;
      addRow(at);
      focusRow(at, 's');
    }
  });
  // لصق عدة أسطر = صف لكل سطر (ويدعم "جملة<Tab>كلمة" أو "جملة | كلمة")
  s.addEventListener('paste', (e) => {
    const text = e.clipboardData?.getData('text') || '';
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2 && !/\t|\s\|\s/.test(text)) return;
    e.preventDefault();
    const at = idx(el);
    const parsed = lines.map((l) => {
      const m = l.split(/\t|\s\|\s/);
      return m.length >= 2 ? { s: m[0].trim(), w: m[1].trim() } : { s: l, w: '' };
    });
    const firstEmpty = !rows[at].s && !rows[at].w;
    if (firstEmpty) rows.splice(at, 1, ...parsed);
    else rows.splice(at + 1, 0, ...parsed);
    renderRows();
    touched();
    focusRow(Math.min(rows.length - 1, at + (firstEmpty ? 0 : 1)), 'w');
  });
  el.querySelector('.del').addEventListener('click', () => {
    const i2 = idx(el);
    rows.splice(i2, 1);
    if (!rows.length) rows.push({ s: '', w: '' });
    renderRows();
    touched();
  });
  bindReorder(el);
  return el;
}

const idx = (el) => Array.prototype.indexOf.call(el.parentNode.children, el);

function addRow(at) {
  rows.splice(at, 0, { s: '', w: '' });
  renderRows();
  touched();
}

function focusRow(i, which) {
  const el = $('#rows').children[i];
  el?.querySelector(`.${which}`)?.focus();
  el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

/** التحقق الفوري لصف واحد + المعاينة */
function validateRow(el) {
  const r = rows[idx(el)];
  const a = analyzeRow(r);
  const msg = el.querySelector('.msg');
  const prev = el.querySelector('.preview');
  const tokens = el.querySelector('.tokens');
  el.classList.remove('ok', 'bad', 'warn', 'blank');
  tokens.innerHTML = '';
  prev.textContent = '';
  msg.textContent = '';
  const untouched = !(r.s || '').trim() && !(r.w || '').trim();
  if (a.status === 'ok') {
    el.classList.add('ok');
    prev.innerHTML = esc(a.before) + '<mark>____</mark>' + esc(a.after);
    msg.textContent = t('✓ الجواب: {a}', { a: a.answer });
  } else if (a.status === 'ambiguous') {
    el.classList.add('warn');
    msg.textContent = '⚠️ ' + a.message;
    const target = normWord(r.w).split(' ').length;
    a.tokens.forEach((t, i) => {
      const b = document.createElement(a.occurrences.includes(i) ? 'button' : 'span');
      b.textContent = a.occurrences.includes(i) ? a.tokens.slice(i, i + target).map((x) => x.raw).join(' ') : t.raw;
      if (a.occurrences.includes(i)) {
        b.type = 'button'; b.className = 'tok pick';
        b.addEventListener('click', () => { rows[idx(el)].pos = i; validateRow(el); touched(); });
      } else b.className = 'tok';
      // نتجاوز الرموز التي ضمن عبارة متعددة الكلمات
      tokens.appendChild(b);
    });
  } else if (untouched) {
    el.classList.add('blank');
    msg.textContent = t('صف فارغ — املأه أو احذفه');
  } else {
    el.classList.add(a.status === 'missing' ? 'bad' : 'warn');
    msg.textContent = (a.status === 'missing' ? '❌ ' : '✏️ ') + a.message;
  }
  updateCount();
}

function updateCount() {
  const n = compileItems(rows).length;
  const el = $('#readyCount');
  el.textContent = t('✅ {n} جملة جاهزة', { n });
  el.classList.toggle('low', n < MIN_SENTENCES);
  el.title = n < MIN_SENTENCES ? t('تحتاج {min} جمل على الأقل لبدء جولة', { min: MIN_SENTENCES }) : '';
}

// ---------------- تغيير الترتيب بالسحب ----------------
function bindReorder(el) {
  const h = el.querySelector('.handle');
  h.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    // نستمع على النافذة: نقل الصف داخل الصفحة يُلغي "التقاط المؤشر" في بعض المتصفحات
    const box = $('#rows');
    const from = idx(el);
    el.classList.add('moving');
    const move = (ev) => {
      const kids = [...box.children].filter((k) => k !== el);
      let target = kids.length;
      for (let i = 0; i < kids.length; i++) {
        const r = kids[i].getBoundingClientRect();
        if (ev.clientY < r.top + r.height / 2) { target = i; break; }
      }
      const ref2 = kids[target] || null;
      if (el.nextSibling !== ref2) box.insertBefore(el, ref2);
    };
    const up = () => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
      el.classList.remove('moving');
      const to = idx(el);
      if (to !== from) {
        const [m] = rows.splice(from, 1);
        rows.splice(to, 0, m);
        renderRows();
        touched();
      }
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
  });
}

// ---------------- الحفظ ----------------
function touched() {
  if (isBuiltin(curId)) return;
  setSaveState('dirty');
  clearTimeout(draftTimer);
  draftTimer = setTimeout(() => {
    if (curId) localStorage.setItem(draftKey(curId), JSON.stringify({ name, rows: cleanRows(rows), at: Date.now() }));
    setSaveState('draft');
  }, 400);
}

function setSaveState(st) {
  const el = $('#saveState');
  el.dataset.st = st;
  el.textContent = st === 'saved' ? t('✓ محفوظ') : st === 'draft' ? t('📝 مسودة محفوظة على هذا الجهاز — اضغط حفظ') : st === 'saving' ? t('جاري الحفظ…') : '';
}

async function save() {
  if (!curId || isBuiltin(curId)) return;
  const box = $('#rows');
  let firstBad = -1;
  rows.forEach((r, i) => {
    if (analyzeRow(r).status !== 'ok' && firstBad < 0) firstBad = i;
  });
  if (!name.trim()) { $('#setName').focus(); alert(t('اكتب اسم المجموعة')); return; }
  if (firstBad >= 0) {
    const el = box.children[firstBad];
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    el.classList.add('flash');
    setTimeout(() => el.classList.remove('flash'), 1200);
    alert(t('لا يمكن الحفظ: يوجد صف غير مكتمل أو فيه خطأ (الصف رقم {n}). املأه أو احذفه.', { n: firstBad + 1 }));
    return;
  }
  setSaveState('saving');
  try {
    await set(ref(db, P.set(curId)), { name: name.trim().slice(0, 60), rows: cleanRows(rows), count: compileItems(rows).length, updatedAt: serverTimestamp() });
    localStorage.removeItem(draftKey(curId));
    $('#draftNote').classList.add('hidden');
    setSaveState('saved');
  } catch (e) {
    setSaveState('draft');
    alert(t('تعذّر الحفظ: {e}', { e: e?.message || e }));
  }
}

/** جلب عناصر مجموعة جاهزة للعب (للجولة) */
export function getSetItems(id) {
  return compileItems(toArr(all()[id]?.rows));
}
export function getSets() { return all(); }
export { previewText };
