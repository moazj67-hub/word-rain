// ===============================================================
// صفحة المشرف: تسجيل الدخول + التبويبات + فحص التحديثات
// ===============================================================
import { auth, db, onConnection, configMissing } from '../firebase.js';
import { signInWithEmailAndPassword, signOut, onAuthStateChanged, sendPasswordResetEmail } from 'firebase/auth';
import { ref, get } from 'firebase/database';
import { P } from '../common/room.js';
import { $, $$ } from '../common/util.js';
import { bindMuteButton, unlockAudio } from '../common/audio.js';
import { initRound } from './round.js';
import { initEditor } from './editor.js';

/* global __APP_VERSION__, __APP_BUILD__ */
const VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev';
const BUILD = typeof __APP_BUILD__ !== 'undefined' ? __APP_BUILD__ : '';
$('#version').textContent = `الإصدار ${VERSION}${BUILD ? ' · ' + BUILD : ''}`;

bindMuteButton($('#muteBtn'));
document.addEventListener('pointerdown', () => unlockAudio(), { once: true });

function view(id) {
  $$('main > .view').forEach((v) => v.classList.toggle('hidden', v.id !== id));
}

// ---------- التبويبات ----------
let activeTab = 'round';
$$('#tabs .tab').forEach((t) => t.addEventListener('click', () => {
  activeTab = t.dataset.tab;
  $$('#tabs .tab').forEach((x) => x.classList.toggle('active', x === t));
  view(activeTab === 'round' ? 'v-round' : 'v-content');
  document.dispatchEvent(new CustomEvent('wr:tab', { detail: activeTab }));
}));

// ---------- تسجيل الدخول ----------
if (configMissing) {
  view('v-config');
} else {
  onAuthStateChanged(auth, async (user) => {
    $('#logoutBtn').classList.toggle('hidden', !user);
    if (!user || user.isAnonymous) { $('#tabs').classList.add('hidden'); view('v-login'); return; }
    await checkAdmin(user);
  });
}

let started = false;
async function checkAdmin(user) {
  view('v-loading');
  let isAdmin = false;
  try { isAdmin = (await get(ref(db, P.admin(user.uid)))).val() === true; } catch { isAdmin = false; }
  if (!isAdmin) {
    $('#myUid').textContent = user.uid;
    view('v-notadmin');
    return;
  }
  $('#tabs').classList.remove('hidden');
  view(activeTab === 'round' ? 'v-round' : 'v-content');
  if (!started) {
    started = true;
    initEditor(user);
    initRound(user);
  }
}

$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('#loginErr').textContent = '';
  try {
    await signInWithEmailAndPassword(auth, $('#email').value.trim(), $('#password').value);
  } catch (err) {
    const code = err?.code || '';
    $('#loginErr').textContent =
      code.includes('invalid') || code.includes('wrong-password') || code.includes('user-not-found') ? 'البريد أو كلمة السر غير صحيحة'
        : code.includes('too-many') ? 'محاولات كثيرة — انتظر قليلًا ثم حاول'
          : code.includes('network') ? 'تحقق من اتصال الإنترنت' : 'تعذّر الدخول: ' + code;
  }
});
$('#forgotBtn').addEventListener('click', async () => {
  const email = $('#email').value.trim();
  if (!email) { $('#loginErr').textContent = 'اكتب بريدك أولًا ثم اضغط "نسيت كلمة السر"'; return; }
  try { await sendPasswordResetEmail(auth, email); $('#loginErr').textContent = '📧 أرسلنا رابط تغيير كلمة السر إلى بريدك'; }
  catch { $('#loginErr').textContent = 'تعذّر الإرسال — تحقق من البريد'; }
});
$('#logoutBtn').addEventListener('click', () => signOut(auth));
$('#copyUid').addEventListener('click', () => navigator.clipboard?.writeText($('#myUid').textContent));
$('#recheckAdmin').addEventListener('click', () => auth.currentUser && checkAdmin(auth.currentUser));

// ---------- حالة الاتصال ----------
let wasConnected = false;
onConnection((ok) => {
  if (ok) wasConnected = true;
  $('#conn').classList.toggle('show', !ok && wasConnected);
});

// ---------- فحص وجود نسخة جديدة بعد الرفع على GitHub Pages ----------
async function checkVersion() {
  try {
    const r = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return;
    const v = await r.json();
    if (BUILD && v.build && v.build !== BUILD) $('#updateBanner').classList.remove('hidden');
  } catch { /* لا شيء */ }
}
$('#reloadBtn').addEventListener('click', () => location.reload());
setInterval(checkVersion, 60000);
setTimeout(checkVersion, 5000);
