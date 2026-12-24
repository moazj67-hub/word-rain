// اختبار «نسخ رابط الدخول»: الرابط يبقى صالحًا رغم مرور وقت تجدد الباركود، الطالب يدخل به،
// و«إيقاف الرابط» يوقفه فورًا، و«ابدأ» يغلق الدخول.
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:5173';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else fail++; console.log(c ? '  ✔' : '  ✘', m); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const email = `share${Date.now()}@test.com`, password = 'secret123';
  await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  const b = await chromium.launch();
  const actx = await b.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const a = await actx.newPage();
  const errs = []; a.on('pageerror', (e) => errs.push(e.message));
  await a.goto(BASE + '/admin.html');
  await a.waitForSelector('#v-login:not(.hidden)');
  await a.fill('#email', email); await a.fill('#password', password);
  await a.click('#loginForm button[type=submit]');
  await a.waitForSelector('#v-round:not(.hidden)');
  await a.waitForFunction(() => document.querySelectorAll('#setSelect option').length >= 2);
  await a.click('#createRoomBtn');
  await a.waitForFunction(() => document.querySelector('#qr').dataset.link);

  await a.click('#copyLinkBtn');
  await a.waitForSelector('#shareBox:not(.hidden)');
  const link = await a.inputValue('#shareInput');
  const clip = await a.evaluate(() => navigator.clipboard.readText());
  ok(/play\.html\?r=\w+&t=\w+/.test(link) && clip === link, 'الرابط نُسخ وظهر في الخانة');
  ok(/\d:\d\d/.test(await a.textContent('#shareLeft')), 'عدّاد مدة الرابط ظاهر: ' + await a.textContent('#shareLeft'));
  ok((await a.$eval('#qr', (e) => e.dataset.link)) === link, 'الباركود والرابط بنفس الرمز أثناء فعالية الرابط');

  // ننتظر أكثر من مدة صلاحية رمز الباركود العادي (65 ثانية) ثم يدخل طالب بالرابط
  await sleep(70000);
  ok((await a.$eval('#qr', (e) => e.dataset.link)) === link, 'بعد 70 ثانية: الرمز لم يتغير');
  const sctx = await b.newContext({ viewport: { width: 390, height: 780 } });
  const s = await sctx.newPage(); s.on('pageerror', (e) => errs.push('S: ' + e.message));
  await s.goto(link);
  await s.waitForSelector('#s-name:not(.hidden), #s-invalid:not(.hidden)', { timeout: 20000 });
  ok(!!(await s.$('#s-name:not(.hidden)')), 'بعد 70 ثانية: الطالب يدخل بالرابط ويُطلب اسمه');

  // إيقاف الرابط: طالب جديد بنفس الرابط يُرفض
  await a.click('#stopShareBtn');
  await a.waitForFunction((l) => document.querySelector('#qr').dataset.link !== l, link, { timeout: 15000 });
  ok(await a.$eval('#shareBox', (e) => e.classList.contains('hidden')), 'إيقاف الرابط يخفي الخانة ويعيد تجدد الباركود');
  const s2 = await (await b.newContext({ viewport: { width: 390, height: 780 } })).newPage();
  await s2.goto(link);
  await s2.waitForSelector('#s-name:not(.hidden), #s-invalid:not(.hidden)', { timeout: 20000 });
  ok(!!(await s2.$('#s-invalid:not(.hidden)')), 'بعد الإيقاف: الرابط القديم لا يعمل');

  ok(errs.length === 0, 'لا أخطاء ' + errs.join('|'));
  console.log(`\nالنتيجة: ${pass} نجح، ${fail} فشل`);
  await b.close();
  process.exit(fail ? 1 : 0);
})();
