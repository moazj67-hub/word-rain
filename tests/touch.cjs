// اختبار السحب باللمس الحقيقي (أحداث Touch عبر CDP) على جوال افتراضي
// التشغيل: npm run dev ثم node tests/touch.cjs
const { chromium, devices } = require('playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:5173';

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['Pixel 7'] });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on('pageerror', (e) => errs.push(e.message));
  await pg.goto(BASE + '/tests/engine.html');
  const cdp = await ctx.newCDPSession(pg);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  let done = 0;
  for (let k = 0; k < 3; k++) {
    for (let i = 0; i < 60; i++) {
      const info = await pg.evaluate(() => {
        const d = G.drops.find((d) => d.correct && !d.dead && d.y > 0);
        if (!d || G.busy) return null;
        const r = d.el.getBoundingClientRect(); const bl = G.el.blank.getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2, bx: bl.x + bl.width / 2, by: bl.y + bl.height / 2 };
      });
      if (info) {
        await touch('touchStart', info.x, info.y);
        for (let s = 1; s <= 8; s++) await touch('touchMove', info.x + (info.bx - info.x) * s / 8, info.y + (info.by - info.y) * s / 8);
        await touch('touchEnd');
        done++;
        break;
      }
      await pg.waitForTimeout(200);
    }
    await pg.waitForTimeout(1100);
  }
  const snap = await pg.evaluate(() => G.snapshot());
  const scrolled = await pg.evaluate(() => scrollY);
  console.log(snap.correct === 3 ? '  ✔' : '  ✘', `سحب باللمس: ${snap.correct}/3 صحيحة`);
  console.log(scrolled === 0 ? '  ✔' : '  ✘', 'الصفحة لم تتحرك أثناء السحب');
  console.log(errs.length ? '  ✘ ' + errs.join('|') : '  ✔ لا أخطاء');
  await b.close();
  process.exit(snap.correct === 3 && !errs.length ? 0 : 1);
})();
