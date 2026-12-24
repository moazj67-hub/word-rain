// اختبار شامل للعبة على محاكي Firebase (مشرف + عدة طلاب)
// المتطلبات: npm run emulators  و  npm run dev  ثم: node tests/e2e.cjs
const { chromium, devices } = require('playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:5173';
const DB = 'http://127.0.0.1:9000';
const NS = 'demo-word-rain-default-rtdb';
const OUT = process.env.OUT || '.';
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log(c ? '  ✔' : '  ✘', m); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dbGet = async (p) => (await fetch(`${DB}/${p}.json?ns=${NS}`, { headers: { Authorization: 'Bearer owner' } })).json();

(async () => {
  // تجهيز: حذف البيانات + إنشاء حساب مشرف في محاكي المصادقة
  await fetch(`${DB}/.json?ns=${NS}`, { method: 'DELETE', headers: { Authorization: 'Bearer owner' } });
  await fetch('http://127.0.0.1:9099/emulator/v1/projects/demo-word-rain/accounts', { method: 'DELETE' });
  const email = 'teacher@test.com', password = 'secret123';
  const su = await (await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password, returnSecureToken: true }) })).json();
  await fetch(`${DB}/admins/${su.localId}.json?ns=${NS}`, { method: 'PUT', headers: { Authorization: 'Bearer owner' }, body: 'true' });

  const browser = await chromium.launch();
  const errors = [];
  const watch = (pg, who) => { pg.on('pageerror', (e) => errors.push(`${who}: ${e.message}`)); };

  // ===== المشرف =====
  console.log('\n— المشرف');
  const actx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const admin = await actx.newPage(); watch(admin, 'admin');
  await admin.goto(BASE + '/');
  await admin.waitForURL(/admin\.html/);
  ok(true, 'الرابط الرئيسي يفتح صفحة المشرف');
  await admin.waitForSelector('#v-login:not(.hidden)');
  await admin.fill('#email', email); await admin.fill('#password', 'wrong');
  await admin.click('#loginForm button[type=submit]');
  await admin.waitForFunction(() => document.querySelector('#loginErr').textContent.length > 0);
  ok(true, 'كلمة سر خاطئة تُرفض: ' + await admin.textContent('#loginErr'));
  await admin.fill('#password', password);
  await admin.click('#loginForm button[type=submit]');
  await admin.waitForSelector('#v-round:not(.hidden)');
  await admin.waitForFunction(() => document.querySelector('#setSelect option')?.value);
  ok(true, 'تسجيل الدخول + إنشاء المجموعة التجريبية تلقائيًا');
  await admin.waitForFunction(() => /24/.test(document.querySelector('#setInfo').textContent), null, { timeout: 10000 }).catch(() => {});
  ok(/24/.test(await admin.textContent('#setInfo')), 'عدد الجمل الجاهزة ظاهر: ' + await admin.textContent('#setInfo'));
  await admin.selectOption('#durSelect', '2');
  await admin.click('#createRoomBtn');
  await admin.waitForFunction(() => document.querySelector('#qr').dataset.link);
  const link1 = await admin.$eval('#qr', (e) => e.dataset.link);
  const room = await admin.textContent('#roomCode');
  ok(/play\.html\?r=\w+&t=\w+/.test(link1), 'باركود فيه رابط الغرفة + الرمز');
  await admin.screenshot({ path: `${OUT}/e2e-admin-lobby.png` });

  // ===== طالب بدون رمز =====
  console.log('\n— الحماية');
  const sx = await browser.newContext({ ...devices['iPhone 13'] });
  const nopg = await sx.newPage(); watch(nopg, 'notoken');
  await nopg.goto(`${BASE}/play.html`);
  await nopg.waitForSelector('#s-invalid:not(.hidden)');
  ok(true, 'صفحة الطالب بدون رمز: "صوّر الباركود"');
  await nopg.goto(`${BASE}/play.html?r=${room}&t=fakeToken12345`);
  await nopg.waitForSelector('#s-invalid:not(.hidden)');
  ok(true, 'رمز مزيف يُرفض');
  await sx.close();

  // ===== 3 طلاب يدخلون معًا =====
  console.log('\n— دخول الطلاب');
  const studs = [];
  const namesList = ['Ahmad', 'سارة', 'ahmad'];
  for (let i = 0; i < 3; i++) {
    const ctx = await browser.newContext({ ...(i === 1 ? devices['Pixel 7'] : devices['iPhone 13']) });
    const pg = await ctx.newPage(); watch(pg, 'S' + i);
    studs.push({ ctx, pg });
  }
  await Promise.all(studs.map(({ pg }) => pg.goto(link1)));
  await Promise.all(studs.map(({ pg }) => pg.waitForSelector('#s-name:not(.hidden)')));
  ok(true, '3 طلاب وصلوا لشاشة الاسم في نفس الوقت');
  ok(!(await studs[0].pg.url()).includes('&t='), 'الرمز يُحذف من شريط العنوان');
  // اسم قصير
  await studs[0].pg.fill('#nameInput', 'A'); await studs[0].pg.click('#nameBtn');
  ok((await studs[0].pg.textContent('#nameErr')).includes('قصير'), 'اسم من حرف واحد يُرفض');
  for (let i = 0; i < 2; i++) { await studs[i].pg.fill('#nameInput', '  ' + namesList[i] + '   '); await studs[i].pg.click('#nameBtn'); }
  await Promise.all(studs.slice(0, 2).map(({ pg }) => pg.waitForSelector('#s-avatar:not(.hidden)')));
  await studs[2].pg.fill('#nameInput', namesList[2]); await studs[2].pg.click('#nameBtn');
  await studs[2].pg.waitForFunction(() => document.querySelector('#nameErr').textContent.includes('مستعمل'));
  ok(true, 'اسم مكرر (Ahmad/ahmad) يطلب إضافة حرف');
  await studs[2].pg.fill('#nameInput', 'Ahmad K'); await studs[2].pg.click('#nameBtn');
  await studs[2].pg.waitForSelector('#s-avatar:not(.hidden)');
  await studs[0].pg.screenshot({ path: `${OUT}/e2e-student-avatar.png` });
  for (let i = 0; i < 3; i++) { await studs[i].pg.click(`#avatarGrid button:nth-child(${i + 2})`); await studs[i].pg.click('#avatarBtn'); }
  await Promise.all(studs.map(({ pg }) => pg.waitForSelector('#s-wait:not(.hidden)')));
  ok(true, 'الطلاب في شاشة الانتظار');
  await admin.waitForFunction(() => document.querySelectorAll('#boardList li').length === 3);
  ok(true, 'المشرف يرى 3 طلاب مباشرة');
  await sleep(800);
  const pics = await dbGet(`rooms/${room}/pictures`);
  const picVals = Object.values(pics || {});
  ok(picVals.length === 3 && new Set(picVals).size === 3, 'كل طالب أخذ صورة مختلفة: ' + picVals.join(','));
  await studs[1].pg.screenshot({ path: `${OUT}/e2e-student-wait.png` });

  // تدوير الرمز: ننتظر الدورة ونتأكد أن الرمز تغيّر
  console.log('\n— تجدد الباركود');
  await admin.waitForFunction((l) => document.querySelector('#qr').dataset.link !== l, link1, { timeout: 40000 });
  const link2 = await admin.$eval('#qr', (e) => e.dataset.link);
  ok(link2 !== link1, 'الرمز تغيّر بعد 30 ثانية');

  // الخروج والرجوع قبل البدء: لا يُطلب الاسم
  await studs[0].pg.reload();
  await studs[0].pg.waitForSelector('#s-tap:not(.hidden)');
  ok(true, 'بعد إعادة التحميل: "اضغط للبدء" بدون طلب الاسم');
  await studs[0].pg.click('#tapBtn');
  await studs[0].pg.waitForSelector('#s-wait:not(.hidden)');

  // المشرف يعدّل اسم
  await admin.click('#boardList li:nth-child(1) button[data-act=edit]');
  await admin.fill('#nameDlgInput', 'Superstar');
  await admin.click('#nameDlgOk');
  await admin.waitForFunction(() => document.querySelector('#boardList').textContent.includes('Superstar'));
  ok(true, 'المشرف عدّل اسم طالب');

  // ===== البدء =====
  console.log('\n— اللعب');
  await admin.click('#startBtn');
  await Promise.all(studs.map(({ pg }) => pg.waitForSelector('#s-game:not(.hidden) .game')));
  ok(true, 'بدأت اللعبة على جوالات الجميع');
  // طالب جديد بعد البدء
  const late = await browser.newContext({ ...devices['iPhone 13'] });
  const lpg = await late.newPage();
  await lpg.goto(link2);
  await lpg.waitForSelector('#s-invalid:not(.hidden), #s-closed:not(.hidden)');
  ok(true, 'الدخول مغلق بعد البدء');
  await late.close();

  // كل طالب يلتقط كلمات صحيحة
  async function playCorrect(pg, n) {
    for (let k = 0; k < n; k++) {
      for (let i = 0; i < 60; i++) {
        const info = await pg.evaluate(() => { const G = window.__wr.game; if (!G || !G.drops) return null; const d = G.drops.find((d) => d.correct && !d.dead && d.y > 0); if (!d || G.busy) return null; const r = d.el.getBoundingClientRect(); const b = G.el.blank.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, bx: b.x + b.width / 2, by: b.y + b.height / 2 }; });
        if (info) {
          await pg.mouse.move(info.x, info.y); await pg.mouse.down();
          for (let s = 1; s <= 6; s++) await pg.mouse.move(info.x + (info.bx - info.x) * s / 6, info.y + (info.by - info.y) * s / 6);
          await pg.mouse.up(); break;
        }
        await sleep(200);
      }
      await sleep(1000);
    }
  }
  await Promise.all([playCorrect(studs[0].pg, 4), playCorrect(studs[1].pg, 2), playCorrect(studs[2].pg, 1)]);
  await studs[0].pg.screenshot({ path: `${OUT}/e2e-student-game.png` });
  await sleep(2600);
  const p0 = await studs[0].pg.evaluate(() => window.__wr.game.snapshot());
  const rec = await dbGet(`rooms/${room}/players`);
  const uid0 = await studs[0].pg.evaluate(() => window.__wr.uid);
  ok(rec[uid0].score === p0.score && p0.correct >= 3, `النقاط وصلت للسيرفر (${p0.score})`);
  await admin.screenshot({ path: `${OUT}/e2e-admin-live.png` });

  // انقطاع الإنترنت ثم الرجوع
  console.log('\n— انقطاع الإنترنت');
  await studs[1].ctx.setOffline(true);
  await studs[1].pg.waitForSelector('#conn.show', { timeout: 15000 }).then(() => ok(true, 'إشارة "جاري إعادة الاتصال"')).catch(() => ok(false, 'إشارة إعادة الاتصال'));
  await playCorrect(studs[1].pg, 2);
  const off = await studs[1].pg.evaluate(() => window.__wr.game.snapshot());
  await studs[1].ctx.setOffline(false);
  const uid1 = await studs[1].pg.evaluate(() => window.__wr.uid);
  let synced = false;
  for (let i = 0; i < 30 && !synced; i++) { await sleep(1000); synced = (await dbGet(`rooms/${room}/players/${uid1}/score`)) === off.score; }
  ok(synced, `النقاط المحفوظة أُرسلت بعد رجوع الاتصال (${off.score})`);

  // الخروج والرجوع أثناء اللعب
  console.log('\n— الخروج والرجوع');
  await studs[0].pg.goto('about:blank');
  await studs[0].pg.goto(`${BASE}/play.html`);
  await studs[0].pg.waitForSelector('#s-tap:not(.hidden)');
  await studs[0].pg.click('#tapBtn');
  await studs[0].pg.waitForSelector('#s-game:not(.hidden) .game');
  await sleep(500);
  const back = await studs[0].pg.evaluate(() => window.__wr.game.snapshot());
  ok(back.score === p0.score && back.revealed === p0.revealed, `رجع لنفس النقاط (${back.score}) ونفس الصورة (${back.revealed} قطع)`);

  // إيقاف مؤقت
  console.log('\n— إيقاف مؤقت');
  await admin.click('#pauseBtn');
  await studs[2].pg.waitForSelector('.pause-ov:not(.hidden)');
  ok(true, 'الإيقاف المؤقت ظهر عند الطلاب');
  await sleep(1500);
  await admin.click('#resumeBtn');
  await studs[2].pg.waitForSelector('.pause-ov.hidden', { state: 'attached' });
  ok(true, 'الاستئناف');

  // حذف لاعب
  await admin.evaluate(() => { window.confirm = () => true; });
  const uid2 = await studs[2].pg.evaluate(() => window.__wr.uid);
  await admin.click(`#boardList button[data-act=kick][data-uid="${uid2}"]`);
  await studs[2].pg.waitForSelector('#s-kicked:not(.hidden)');
  ok(true, 'المشرف حذف لاعبًا وظهرت له رسالة');

  // ===== الإنهاء =====
  console.log('\n— النهاية');
  await admin.click('#demoBtn');
  await sleep(4500);
  await admin.click('#endBtn');
  await Promise.all(studs.slice(0, 2).map(({ pg }) => pg.waitForSelector('#s-end:not(.hidden)')));
  ok(true, 'اللعبة توقفت عند الجميع');
  await admin.waitForSelector('#r-results:not(.hidden)');
  await sleep(2500);
  ok((await admin.$$('#podium .step:not(.empty)')).length === 3, 'منصة التتويج للثلاثة الأوائل');
  ok((await admin.$$('#report li')).length > 0, 'تقرير الكلمات الأكثر خطأ');
  await admin.screenshot({ path: `${OUT}/e2e-admin-podium.png` });
  await studs[0].pg.screenshot({ path: `${OUT}/e2e-student-end.png` });

  ok(errors.length === 0, 'لا أخطاء JavaScript' + (errors.length ? ': ' + errors.join(' | ') : ''));
  console.log(`\nالنتيجة: ${pass} نجح، ${fail} فشل`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('FATAL', e); process.exit(2); });
