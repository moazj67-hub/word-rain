// ===============================================================
// تهيئة Firebase (المصادقة + Realtime Database)
// عند التشغيل على localhost نتصل تلقائيًا بمحاكي Firebase المحلي
// للاختبار، إلا إذا أضفت ?prod=1 إلى الرابط.
// ===============================================================
import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator } from 'firebase/auth';
import { getDatabase, connectDatabaseEmulator, ref, onValue } from 'firebase/database';
import { firebaseConfig } from './firebase-config.js';

const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname);
const params = new URLSearchParams(location.search);
export const USE_EMULATOR = isLocal && params.get('prod') !== '1';

export const configMissing = !USE_EMULATOR && String(firebaseConfig.apiKey).startsWith('PASTE');

const cfg = USE_EMULATOR
  ? {
      apiKey: 'demo-key',
      authDomain: 'demo-word-rain.firebaseapp.com',
      databaseURL: `http://${location.hostname}:9000?ns=demo-word-rain-default-rtdb`,
      projectId: 'demo-word-rain',
      appId: 'demo-app',
    }
  : firebaseConfig;

// صفحة الطالب تستعمل نسخة مستقلة من Firebase حتى لا يختلط حساب الطالب المجهول
// بحساب المشرف إذا فُتحت الصفحتان على نفس المتصفح (أثناء التجربة مثلًا)
const appName = /play(\.html)?$/.test(location.pathname) ? 'student' : '[DEFAULT]';
export const app = initializeApp(cfg, appName);
export const auth = getAuth(app);
export const db = getDatabase(app);

if (USE_EMULATOR) {
  connectAuthEmulator(auth, `http://${location.hostname}:9099`, { disableWarnings: true });
  connectDatabaseEmulator(db, location.hostname, 9000);
}

// ---- فرق الوقت بين الجهاز والسيرفر (لتوحيد المؤقت عند الجميع) ----
let serverOffset = 0;
onValue(ref(db, '.info/serverTimeOffset'), (s) => { serverOffset = s.val() || 0; });
/** وقت السيرفر الحالي بالمللي ثانية */
export const serverNow = () => Date.now() + serverOffset;

// ---- حالة الاتصال ----
const connListeners = new Set();
let connected = false;
onValue(ref(db, '.info/connected'), (s) => {
  connected = !!s.val();
  connListeners.forEach((fn) => fn(connected));
});
export function onConnection(fn) { connListeners.add(fn); fn(connected); return () => connListeners.delete(fn); }
