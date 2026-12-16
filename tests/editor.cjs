// اختبار محرر المحتوى (يفترض أن e2e.cjs شغّل قبله لإنشاء حساب المشرف)
// التشغيل: node tests/editor.cjs
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:5173';
const OUT = process.env.OUT || '.';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else fail++; console.log(c ? '  ✔' : '  ✘', m); };

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1300, height: 900 } });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on('pageerror', (e) => errs.push(e.message));
  pg.on('dialog', (d) => d.accept());
  await pg.goto(BASE + '/admin.html');
  await pg.waitForSelector('#v-login:not(.hidden), #v-round:not(.hidden)');
  if (await pg.$('#v-login:not(.hidden)')) {
    await pg.fill('#email', 'teacher@test.com');
    await pg.fill('#password', 'secret123');
    await pg.click('#loginForm button[type=submit]');
  }
  await pg.waitForSelector('#tabs:not(.hidden)');
  await pg.click('.tab[data-tab=content]');
  await pg.click('#newSetBtn');
  await pg.waitForFunction(() => document.querySelectorAll('#rows .row').length === 1 && document.querySelector('#setName').value.startsWith('درس'));
  ok(true, 'مجموعة جديدة بصف فارغ');
  await pg.fill('#setName', 'درس الاختبار');
  const row = (i) => `#rows .row:nth-child(${i})`;

  await pg.fill(`${row(1)} .s`, 'I go to school every day.');
  await pg.fill(`${row(1)} .w`, 'GO');
  ok((await pg.textContent(`${row(1)} .preview`)) === 'I ____ to school every day.', 'المعاينة: ' + await pg.textContent(`${row(1)} .preview`));

  await pg.press(`${row(1)} .w`, 'Enter');
  ok((await pg.$$('#rows .row')).length === 2 && await pg.evaluate(() => document.activeElement.classList.contains('s')), 'Enter ينشئ صفًا وينقل المؤشر لجملته');

  await pg.fill(`${row(2)} .s`, 'She likes apples.');
  await pg.fill(`${row(2)} .w`, 'banana');
  ok((await pg.textContent(`${row(2)} .msg`)).includes('غير موجودة'), 'تنبيه: الكلمة غير موجودة');

  await pg.fill(`${row(2)} .s`, 'I go and go again');
  await pg.fill(`${row(2)} .w`, 'go');
  ok((await pg.textContent(`${row(2)} .msg`)).includes('مكررة'), 'تنبيه: الكلمة مكررة');
  await pg.locator(`${row(2)} .tok.pick`).nth(1).click();
  ok((await pg.textContent(`${row(2)} .preview`)) === 'I go and ____ again', 'اختيار الموضع بنقرة: ' + await pg.textContent(`${row(2)} .preview`));

  // لصق عدة أسطر
  await pg.click('#addRowBtn');
  await pg.evaluate(() => {
    const el = document.querySelector('#rows .row:nth-child(3) .s');
    const dt = new DataTransfer();
    dt.setData('text', 'The cat is black.\tblack\nWe ___ football.\tplay\nHe is tall.');
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  });
  ok((await pg.$$('#rows .row')).length === 5, 'لصق 3 أسطر = 3 صفوف');
  ok((await pg.textContent(`${row(4)} .preview`)) === 'We ____ football.', 'فراغ مكتوب يدويًا ___');
  ok((await pg.textContent(`${row(5)} .msg`)).includes('الكلمة'), 'سطر بدون كلمة يطلب الكلمة');

  await pg.click('#saveSetBtn');
  ok((await pg.textContent('#saveState')) !== '✓ محفوظ', 'الحفظ ممنوع مع صف ناقص');
  await pg.fill(`${row(5)} .w`, 'tall');
  ok((await pg.textContent('#readyCount')).includes('5'), 'عداد الجمل الجاهزة: ' + await pg.textContent('#readyCount'));

  // سحب لتغيير الترتيب: الصف 4 إلى الأعلى
  await pg.evaluate(() => scrollTo(0, 0));
  const hb = await (await pg.$(`${row(4)} .handle`)).boundingBox();
  const tb = await (await pg.$(row(1))).boundingBox();
  await pg.mouse.move(hb.x + 5, hb.y + 5);
  await pg.mouse.down();
  for (let s = 1; s <= 10; s++) await pg.mouse.move(hb.x + 5, hb.y + 5 + (tb.y + 5 - hb.y - 5) * s / 10);
  await pg.mouse.up();
  ok((await pg.inputValue(`${row(1)} .s`)) === 'We ___ football.', 'تغيير الترتيب بالسحب');

  // المسودة: إعادة التحميل قبل الحفظ
  await pg.waitForTimeout(700);
  await pg.reload();
  await pg.waitForSelector('#tabs:not(.hidden)');
  await pg.click('.tab[data-tab=content]');
  await pg.click('#setList li:has-text("درس")');
  await pg.waitForTimeout(400);
  const draftShown = await pg.$('#draftNote:not(.hidden)');
  ok(!!draftShown && (await pg.$$('#rows .row')).length === 5, 'المسودة استُعيدت بعد إغلاق الصفحة');
  await pg.fill('#setName', 'درس الاختبار');
  await pg.click('#saveSetBtn');
  await pg.waitForFunction(() => document.querySelector('#saveState').textContent.includes('محفوظ'));
  ok(true, 'الحفظ في Firebase');

  await pg.click('#dupSetBtn');
  await pg.waitForFunction(() => document.querySelector('#setName').value.includes('نسخة'));
  ok(true, 'نسخ المجموعة');
  await pg.screenshot({ path: `${OUT}/editor.png` });

  await pg.click('.tab[data-tab=round]');
  ok(await pg.evaluate(() => [...document.querySelectorAll('#setSelect option')].some((o) => o.textContent.includes('درس الاختبار — 5'))), 'المجموعة تظهر عند إنشاء جولة');
  ok(errs.length === 0, 'لا أخطاء JavaScript ' + errs.join('|'));
  console.log(`\nالنتيجة: ${pass} نجح، ${fail} فشل`);
  await b.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('FATAL', e); process.exit(2); });
