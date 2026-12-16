// ===============================================================
// صفحة المشرف: تسجيل الدخول + التبويبات + فحص التحديثات
// ===============================================================
import { t, applyPageLang, mountLangPicker } from '../common/i18n.js';
import { auth, onConnection, configMissing } from '../firebase.js';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged, sendPasswordResetEmail } from 'firebase/auth';
import { setSetsOwner } from '../common/room.js';
import { $, $$ } from '../common/util.js';
import { bindMuteButton, unlockAudio } from '../common/audio.js';
import { initRound } from './round.js';
import { initEditor } from './editor.js';

applyPageLang();
mountLangPicker(document.querySelector('.top-actions'));

/* global __APP_VERSION__, __APP_BUILD__ */
const VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev';
const BUILD = typeof __APP_BUILD__ !== 'undefined' ? __APP_BUILD__ : '';
$('#version').textContent = t('الإصدار {v}', { v: `${VERSION}${BUILD ? ' · ' + BUILD : ''}` });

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
  // أي معلم يسجّل بالبريد وكلمة السر يصبح مشرفًا على غرفه ومجموعاته فقط
  setSetsOwner(user.uid);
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
      code.includes('invalid') || code.includes('wrong-password') || code.includes('user-not-found') ? t('البريد أو كلمة السر غير صحيحة')
        : code.includes('too-many') ? t('محاولات كثيرة — انتظر قليلًا ثم حاول')
          : code.includes('network') ? t('تحقق من اتصال الإنترنت') : t('تعذّر الدخول: {c}', { c: code });
  }
});
$('#googleBtn').addEventListener('click', async () => {
  $('#loginErr').textContent = '';
  try {
    await signInWithPopup(auth, new GoogleAuthProvider());
  } catch (err) {
    const code = err?.code || '';
    if (code.includes('popup-closed') || code.includes('cancelled-popup')) return;
    $('#loginErr').textContent =
      code.includes('popup-blocked') ? t('المتصفح منع النافذة — اسمح بالنوافذ المنبثقة وحاول مرة أخرى')
        : code.includes('network') ? t('تحقق من اتصال الإنترنت') : t('تعذّر الدخول بجوجل: {c}', { c: code });
  }
});
$('#signupBtn').addEventListener('click', async () => {
  $('#loginErr').textContent = '';
  const email = $('#email').value.trim();
  const pass = $('#password').value;
  if (!email || pass.length < 6) { $('#loginErr').textContent = t('اكتب بريدك وكلمة سر من 6 أحرف على الأقل'); return; }
  try {
    await createUserWithEmailAndPassword(auth, email, pass);
  } catch (err) {
    const code = err?.code || '';
    $('#loginErr').textContent =
      code.includes('email-already-in-use') ? t('هذا البريد مسجّل — اضغط "دخول"')
        : code.includes('weak-password') ? t('كلمة السر ضعيفة — 6 أحرف على الأقل')
          : code.includes('invalid-email') ? t('البريد غير صحيح')
            : code.includes('network') ? t('تحقق من اتصال الإنترنت') : t('تعذّر إنشاء الحساب: {c}', { c: code });
  }
});
$('#forgotBtn').addEventListener('click', async () => {
  const email = $('#email').value.trim();
  if (!email) { $('#loginErr').textContent = t('اكتب بريدك أولًا ثم اضغط "نسيت كلمة السر"'); return; }
  try { await sendPasswordResetEmail(auth, email); $('#loginErr').textContent = t('📧 أرسلنا رابط تغيير كلمة السر إلى بريدك'); }
  catch { $('#loginErr').textContent = t('تعذّر الإرسال — تحقق من البريد'); }
});
$('#logoutBtn').addEventListener('click', () => signOut(auth));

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
