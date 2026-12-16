// اختبار قواعد الأمان على محاكي Firebase
// التشغيل: npm run emulators (في نافذة) ثم: node tests/rules.test.mjs
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInAnonymously, createUserWithEmailAndPassword } from 'firebase/auth';
import { getDatabase, connectDatabaseEmulator, ref, set, get, update, remove, serverTimestamp } from 'firebase/database';

const NS = 'demo-word-rain-default-rtdb';
const DB = `http://127.0.0.1:9000`;
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ✔', m); } else { fail++; console.log('  ✘', m); } };
async function expectOk(p, m) { try { await p; ok(true, m); } catch (e) { ok(false, m + ' — ' + e.message); } }
async function expectDenied(p, m) { try { await p; ok(false, m + ' (كان يجب أن يُرفض)'); } catch (e) { ok(/permission|PERMISSION/i.test(e.message), m); } }

let n = 0;
function client() {
  const app = initializeApp({ apiKey: 'demo', projectId: 'demo-word-rain', databaseURL: `${DB}?ns=${NS}` }, 'c' + n++);
  const auth = getAuth(app); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  const db = getDatabase(app); connectDatabaseEmulator(db, '127.0.0.1', 9000);
  return { app, auth, db };
}
// كتابة بصلاحية المالك (لتجهيز admins)
async function ownerSet(path, val) {
  const r = await fetch(`${DB}/${path}.json?ns=${NS}`, { method: 'PUT', headers: { Authorization: 'Bearer owner' }, body: JSON.stringify(val) });
  if (!r.ok) throw new Error(await r.text());
}

await fetch(`${DB}/.json?ns=${NS}`, { method: 'DELETE', headers: { Authorization: 'Bearer owner' } });

const A = client();
const cred = await createUserWithEmailAndPassword(A.auth, `t${Date.now()}@test.com`, 'secret123');
const adminUid = cred.user.uid;

const ROOM = 'TEST01';
const now = Date.now();
console.log('\n— المشرف');
await expectOk(set(ref(A.db, `rooms/${ROOM}`), {
  meta: { owner: adminUid, createdAt: serverTimestamp() },
  secret: { cur: 'tokenAAAA1111', prev: 'tokenOLD00000', exp: now + 60000 },
  state: { status: 'lobby', stage: 1, durationMs: 300000 },
  content: { items: [{ b: 'I ', a: ' home', w: 'go' }] },
}), 'المشرف ينشئ غرفة');
await expectOk(set(ref(A.db, `contentSets/${adminUid}/s1`), { name: 'درس 1', rows: [{ s: 'I go', w: 'go' }] }), 'المشرف يحفظ مجموعة محتوى');

console.log('\n— معلم ثانٍ');
const B = client();
const credB = await createUserWithEmailAndPassword(B.auth, `b${Date.now()}@test.com`, 'secret123');
await expectOk(set(ref(B.db, `contentSets/${credB.user.uid}/s1`), { name: 'درسي', rows: [{ s: 'I go', w: 'go' }] }), 'معلم جديد يحفظ مجموعته بدون إضافة يدوية');
await expectDenied(get(ref(B.db, `contentSets/${adminUid}`)), 'لا يقرأ مجموعات معلم آخر');
await expectDenied(set(ref(B.db, `rooms/${ROOM}/state/status`), 'ended'), 'لا يعدّل غرفة معلم آخر');
await expectOk(set(ref(B.db, `rooms/ROOMB1`), { meta: { owner: credB.user.uid, createdAt: serverTimestamp() } }), 'ينشئ غرفته الخاصة');

console.log('\n— طالب بدون رمز');
const S1 = client(); const u1 = (await signInAnonymously(S1.auth)).user.uid;
await expectDenied(get(ref(S1.db, `rooms/${ROOM}/state`)), 'لا يقرأ حالة اللعبة بدون دخول');
await expectDenied(get(ref(S1.db, `rooms/${ROOM}/secret`)), 'لا يقرأ الرمز السري');
await expectDenied(get(ref(S1.db, `contentSets/${adminUid}`)), 'لا يقرأ مجموعات المحتوى');
await expectDenied(set(ref(S1.db, `contentSets/${u1}/x`), { name: 'x', rows: [] }), 'الطالب المجهول لا يكتب مجموعات');
await expectDenied(set(ref(S1.db, `rooms/${ROOM}/access/${u1}`), { t: 'wrongtoken123', at: serverTimestamp() }), 'رمز خاطئ يُرفض');
await expectOk(set(ref(S1.db, `rooms/${ROOM}/access/${u1}`), { t: 'tokenAAAA1111', at: serverTimestamp() }), 'الرمز الحالي يُقبل');
await expectOk(get(ref(S1.db, `rooms/${ROOM}/state`)), 'بعد الدخول يقرأ الحالة');
await expectDenied(get(ref(S1.db, `rooms/${ROOM}/players`)), 'لا يقرأ سجلات كل الطلاب');

const S2 = client(); const u2 = (await signInAnonymously(S2.auth)).user.uid;
await expectOk(set(ref(S2.db, `rooms/${ROOM}/access/${u2}`), { t: 'tokenOLD00000', at: serverTimestamp() }), 'الرمز السابق (خلال 30 ثانية) يُقبل');

console.log('\n— الاسم والجهاز');
await expectOk(set(ref(S1.db, `rooms/${ROOM}/names/ahmad`), u1), 'حجز اسم');
await expectDenied(set(ref(S2.db, `rooms/${ROOM}/names/ahmad`), u2), 'اسم مكرر يُرفض');
await expectOk(set(ref(S1.db, `rooms/${ROOM}/devices/device111111`), u1), 'تسجيل الجهاز');
await expectDenied(set(ref(S2.db, `rooms/${ROOM}/devices/device111111`), u2), 'نفس الجهاز لا يُستعمل لحساب آخر');
const rec = { name: 'Ahmad', nameKey: 'ahmad', avatar: 2, device: 'device111111', score: 0, correct: 0, wrong: 0, revealed: 0, completed: 0, stage: 1, seq: 0, online: true, joinedAt: serverTimestamp(), ts: serverTimestamp() };
await expectOk(set(ref(S1.db, `rooms/${ROOM}/players/${u1}`), rec), 'إنشاء سجل اللاعب');
await expectDenied(set(ref(S2.db, `rooms/${ROOM}/players/${u1}`), { ...rec }), 'طالب لا يكتب في سجل غيره');
await expectDenied(set(ref(S1.db, `rooms/${ROOM}/players/${u1}/name`), 'Hacker'), 'الطالب لا يغيّر اسمه بعد الدخول');
await expectDenied(set(ref(S1.db, `rooms/${ROOM}/state/status`), 'ended'), 'الطالب لا يغيّر حالة اللعبة');
await expectDenied(set(ref(S1.db, `rooms/${ROOM}/pictures/${u1}`), 3), 'الطالب لا يختار صورته');

console.log('\n— بدء الجولة');
await expectOk(update(ref(A.db, `rooms/${ROOM}/state`), { status: 'playing', startAt: serverTimestamp() }), 'المشرف يبدأ');
const S3 = client(); const u3 = (await signInAnonymously(S3.auth)).user.uid;
await expectDenied(set(ref(S3.db, `rooms/${ROOM}/access/${u3}`), { t: 'tokenAAAA1111', at: serverTimestamp() }), 'الدخول مغلق بعد البدء');
await expectOk(update(ref(S1.db, `rooms/${ROOM}/players/${u1}`), { score: 40, correct: 3, revealed: 3, ts: serverTimestamp(), seq: 1 }), 'تحديث نقاط معقول');
await expectDenied(update(ref(S1.db, `rooms/${ROOM}/players/${u1}`), { score: 99999, ts: serverTimestamp() }), 'قفزة نقاط غير معقولة تُرفض');
await expectDenied(update(ref(S1.db, `rooms/${ROOM}/players/${u1}`), { hack: 1, ts: serverTimestamp() }), 'حقل غير معروف يُرفض');
await expectOk(update(ref(A.db, `rooms/${ROOM}/players/${u1}`), { name: 'Ahmad K' }), 'المشرف يعدّل الاسم');

console.log('\n— طرد لاعب');
await expectOk(set(ref(A.db, `rooms/${ROOM}/kicked/${u2}`), true), 'المشرف يطرد لاعبًا');
await expectDenied(get(ref(S2.db, `rooms/${ROOM}/state`)), 'المطرود لا يقرأ الحالة');

console.log('\n— انتهاء الجولة');
await expectOk(update(ref(A.db, `rooms/${ROOM}/state`), { status: 'ended', endedAt: serverTimestamp() }), 'المشرف ينهي');
await expectOk(update(ref(S1.db, `rooms/${ROOM}/players/${u1}`), { score: 50, ts: serverTimestamp() }), 'إرسال آخر النقاط خلال المهلة');

console.log('\n— مشرف آخر');
const C = client();
await createUserWithEmailAndPassword(C.auth, `x${Date.now()}@test.com`, 'secret123');
await expectDenied(get(ref(C.db, `rooms/${ROOM}`)), 'معلم آخر لا يقرأ غرفة غيره');
await expectDenied(set(ref(C.db, `rooms/${ROOM}/state/status`), 'lobby'), 'معلم آخر لا يتحكم بغرفة غيره');
await expectDenied(remove(ref(C.db, `rooms/${ROOM}`)), 'معلم آخر لا يحذف غرفة غيره');
await expectDenied(set(ref(C.db, `rooms/ZZZ999`), { meta: { owner: adminUid } }), 'لا ينشئ غرفة باسم معلم آخر');

console.log(`\nالنتيجة: ${pass} نجح، ${fail} فشل`);
for (const c of [A, S1, S2, S3, B, C]) await deleteApp(c.app);
process.exit(fail ? 1 : 0);
