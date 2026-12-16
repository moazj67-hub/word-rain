// اختبار: اكتمال الصورة + الانتقال للمرحلة التالية + 3 أغلاط = اختفاء قطعة + الكلمة الذهبية
const { chromium, devices } = require('playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:5173';
const OUT = process.env.OUT || '.';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else fail++; console.log(c ? '  ✔' : '  ✘', m); };

async function dragFirst(pg, pred) {
  for (let i = 0; i < 80; i++) {
    const info = await pg.evaluate((p) => {
      const d = G.drops.find((d) => !d.dead && d.y > 0 && (p === 'correct' ? d.correct : p === 'golden' ? d.golden : !d.correct));
      if (!d || G.busy) return null;
      const r = d.el.getBoundingClientRect(); const b = G.el.blank.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2, bx: b.x + b.width / 2, by: b.y + b.height / 2 };
    }, pred);
    if (info) {
      await pg.mouse.move(info.x, info.y); await pg.mouse.down();
      for (let s = 1; s <= 6; s++) await pg.mouse.move(info.x + (info.bx - info.x) * s / 6, info.y + (info.by - info.y) * s / 6);
      await pg.mouse.up();
      return true;
    }
    await pg.waitForTimeout(150);
  }
  return false;
}

(async () => {
  const b = await chromium.launch();
  const pg = await (await b.newContext({ ...devices['iPhone 13'] })).newPage();
  const errs = []; pg.on('pageerror', (e) => errs.push(e.message));

  // اكتمال الصورة
  await pg.goto(BASE + '/tests/engine.html?rev=9&pic=16');
  await dragFirst(pg, 'correct');
  await pg.waitForTimeout(900);
  await pg.screenshot({ path: `${OUT}/stage-complete.png` });
  await pg.waitForTimeout(3000);
  const s1 = await pg.evaluate(() => G.snapshot());
  ok(s1.completed === 1 && s1.stage === 2 && s1.revealed === 0, `اكتملت الصورة ← المرحلة 2 (${JSON.stringify(s1)})`);
  ok(await pg.evaluate(() => G.el.game.classList.contains('sky-sunset')), 'السماء تغيّرت للغروب');

  // 3 أغلاط = اختفاء قطعة
  await pg.goto(BASE + '/tests/engine.html?rev=5');
  for (let k = 0; k < 3; k++) { await dragFirst(pg, 'wrong'); await pg.waitForTimeout(300); }
  const s2 = await pg.evaluate(() => G.snapshot());
  ok(s2.wrong === 3 && s2.revealed === 4, `3 أغلاط ← اختفت قطعة (${s2.revealed} من 5)`);

  // الكلمة الذهبية: نجبر الاحتمال
  await pg.goto(BASE + '/tests/engine.html');
  await pg.evaluate(() => { Math.random = () => 0.01; });
  const got = await dragFirst(pg, 'golden');
  await pg.waitForTimeout(300);
  const s3 = await pg.evaluate(() => ({ ...G.snapshot(), slow: G.slowUntil > performance.now() }));
  ok(got && s3.score >= 35 && s3.slow, `كلمة ذهبية: بونص (${s3.score}) + إبطاء المطر`);
  ok(errs.length === 0, 'لا أخطاء ' + errs.join('|'));
  console.log(`\nالنتيجة: ${pass} نجح، ${fail} فشل`);
  await b.close();
  process.exit(fail ? 1 : 0);
})();
