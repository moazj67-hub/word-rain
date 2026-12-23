// اختبار المجموعات الجاهزة (الامتحان النهائي): تظهر لمعلم جديد، للقراءة فقط، والنسخ يعطي نسخة قابلة للتعديل،
// وجولة بمجموعة جاهزة ترسل الجمل للطالب.
// التشغيل: node tests/builtin.cjs (مع المحاكي وخادم التطوير)
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:5173';
const OUT = process.env.OUT || '.';
const DB = 'http://127.0.0.1:9000', NS = 'demo-word-rain-default-rtdb';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else fail++; console.log(c ? '  ✔' : '  ✘', m); };

(async () => {
  // معلم جديد تمامًا (بدون أي إضافة يدوية)
  const email = `new${Date.now()}@test.com`, password = 'secret123';
  await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  const b = await chromium.launch();
  const pg = await (await b.newContext({ viewport: { width: 1300, height: 900 } })).newPage();
  const errs = []; pg.on('pageerror', (e) => errs.push(e.message)); pg.on('dialog', (d) => d.accept());
  await pg.goto(BASE + '/admin.html');
  await pg.waitForSelector('#v-login:not(.hidden)');
  await pg.fill('#email', email); await pg.fill('#password', password);
  await pg.click('#loginForm button[type=submit]');
  await pg.waitForSelector('#v-round:not(.hidden)');
  await pg.waitForFunction(() => document.querySelectorAll('#setSelect option').length >= 8);

  const opts = await pg.$$eval('#setSelect option', (o) => o.map((x) => ({ v: x.value, t: x.textContent })));
  const ready = opts.filter((o) => o.v.startsWith('bi_'));
  ok(ready.length === 7, `معلم جديد يرى 7 مجموعات جاهزة (${ready.map((o) => o.t).join(' | ')})`);
  ok(ready.some((o) => o.v === 'bi_final_all' && /78/.test(o.t)) && ready.filter((o) => /13/.test(o.t)).length === 6, '6 مجموعات × 13 + مجموعة كل الكلمات (78)');

  // المحتوى: للقراءة فقط
  await pg.click('.tab[data-tab=content]');
  await pg.click('#setList li[data-id=bi_final1]');
  await pg.waitForFunction(() => document.querySelectorAll('#rows .row').length === 13);
  const ro = await pg.evaluate(() => ({
    note: !document.querySelector('#readonlyNote').classList.contains('hidden'),
    disabled: [...document.querySelectorAll('#rows input')].every((i) => i.disabled) && document.querySelector('#setName').disabled,
    noSave: document.querySelector('#saveSetBtn').classList.contains('hidden') && document.querySelector('#delSetBtn').classList.contains('hidden'),
    first: document.querySelector('#rows .row .preview').textContent,
    allOk: [...document.querySelectorAll('#rows .row .msg')].every((m) => m.textContent.startsWith('✓')),
  }));
  ok(ro.note && ro.disabled && ro.noSave, 'المجموعة الجاهزة للقراءة فقط (لا حفظ ولا حذف ولا تعديل)');
  ok(ro.first === 'My mom needs ____ care. She is at the hospital.' && ro.allOk, 'الجمل سليمة والفراغ صحيح: ' + ro.first);
  await pg.screenshot({ path: `${OUT}/builtin-readonly.png` });

  // النسخ = نسخة خاصة قابلة للتعديل
  await pg.click('#dupSetBtn');
  const dup = await pg.waitForFunction(() => document.querySelector('#setName').value.includes('(نسخة)') && !document.querySelector('#setName').disabled &&
    document.querySelectorAll('#rows .row').length === 13 && !document.querySelector('#rows input').disabled, null, { timeout: 8000 }).then(() => true, () => false);
  ok(dup, 'نسخ المجموعة يعطي نسخة قابلة للتعديل');

  // جولة بمجموعة كل الكلمات
  await pg.click('.tab[data-tab=round]');
  await pg.selectOption('#setSelect', 'bi_final_all');
  await pg.click('#createRoomBtn');
  await pg.waitForFunction(() => document.querySelector('#qr').dataset.link);
  const room = (await pg.textContent('#roomCode')).trim();
  const content = await (await fetch(`${DB}/rooms/${room}/content.json?ns=${NS}`, { headers: { Authorization: 'Bearer owner' } })).json();
  ok(content && content.items.length === 78 && content.items.some((i) => i.w === 'abolish'), `الجولة فيها 78 جملة من الامتحان (${content?.items?.length})`);

  ok(errs.length === 0, 'لا أخطاء ' + errs.join('|'));
  console.log(`\nالنتيجة: ${pass} نجح، ${fail} فشل`);
  await b.close();
  process.exit(fail ? 1 : 0);
})();
