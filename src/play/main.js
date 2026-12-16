// ===============================================================
// صفحة الطالب (play.html)
// التسلسل: رمز الباركود ← الاسم ← الأفاتار ← الانتظار ← اللعب ← النتيجة
// ===============================================================
import { t, applyPageLang, mountLangPicker } from '../common/i18n.js';
import { auth, db, serverNow, onConnection, configMissing } from '../firebase.js';
import { signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { ref, get, set, update, remove, onValue, onDisconnect, serverTimestamp } from 'firebase/database';
import { P, SYNC_MS } from '../common/room.js';
import { $, esc, cleanName, validateName, nameKey, deviceId, fmtTime, sleep } from '../common/util.js';
import { renderAvatar, AVATAR_COUNT } from '../common/avatars.js';
import { renderPicture, PICTURE_COUNT } from '../common/pictures.js';
import { unlockAudio, bindMuteButton, startMusic, stopMusic, sfx, audioReady } from '../common/audio.js';
import { confettiRain } from '../common/confetti.js';
import { WordRainGame } from '../game/engine.js';

applyPageLang();
{
  const box = document.createElement('div');
  box.className = 'lang-float';
  document.body.appendChild(box);
  mountLangPicker(box);
}

// ---------------- حالة الصفحة ----------------
const url = new URLSearchParams(location.search);
let room = (url.get('r') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
const token = (url.get('t') || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 40);
let uid = null;
let me = null;          // سجل اللاعب من السيرفر
let pictureId = null;
let gameState = null;   // حالة الجولة من المشرف
let game = null;
let content = null;
let dirty = false;
let seq = 0;
let ended = false;
let wakeLock = null;
let reservedKey = null;
let chosenName = '';
let chosenAvatar = -1;
let timerIv = null;
let tapped = false;     // هل ضغط الطالب لتفعيل الصوت؟
let syncIv = null;
const unsubs = [];

bindMuteButton($('#muteBtn'));

// منع التكبير بالنقر المزدوج وإيماءات التكبير (خصوصًا على آيفون)
document.addEventListener('gesturestart', (e) => e.preventDefault());
let lastTouch = 0;
document.addEventListener('touchend', (e) => {
  const now = Date.now();
  if (now - lastTouch < 300 && !e.target.closest('input')) e.preventDefault();
  lastTouch = now;
}, { passive: false });

// ---------------- التنقل بين الشاشات ----------------
function show(id) {
  document.querySelectorAll('body > section').forEach((s) => s.classList.toggle('hidden', s.id !== id));
  document.body.classList.toggle('playing', id === 's-game');
}
function invalid(why) {
  if (why) $('#invalidWhy').textContent = why;
  show('s-invalid');
}

// ---------------- البداية ----------------
boot().catch((e) => { console.error(e); invalid(t('حدث خطأ في الاتصال. صوّر الباركود من شاشة المعلم مرة أخرى.')); });

async function boot() {
  if (configMissing) return invalid(t('اللعبة غير مُعدّة بعد (إعدادات Firebase ناقصة).'));
  const saved = JSON.parse(localStorage.getItem('wr_session') || 'null');
  // بدون رمز الغرفة: نسمح فقط بالرجوع لجولة دخلها هذا الجهاز من قبل
  if (!room && saved?.room) room = saved.room;
  if (!room) return invalid();

  uid = await ensureAnonUser();

  // هل دخل هذا الجهاز هذه الغرفة من قبل؟
  let hasAccess = (await safeGet(P.access(room, uid))).exists();
  if (!hasAccess) {
    if (!token) return invalid();
    try {
      await set(ref(db, P.access(room, uid)), { t: token, at: serverTimestamp() });
      hasAccess = true;
    } catch {
      return invalid(t('انتهت صلاحية هذا الرابط أو أُغلق الدخول.'));
    }
  }
  // نحذف الرمز من شريط العنوان: لو أرسل أحد الرابط لن يفيده
  history.replaceState(null, '', location.pathname + `?r=${room}`);
  localStorage.setItem('wr_session', JSON.stringify({ room }));

  if ((await safeGet(P.kicked(room, uid))).val()) return show('s-kicked');

  const stateSnap = await safeGet(P.state(room));
  gameState = stateSnap.val();
  const playerSnap = await safeGet(P.player(room, uid));
  me = playerSnap.val();

  if (!me) {
    // لاعب جديد: الدخول مسموح فقط قبل بدء الجولة
    if (gameState?.status !== 'lobby') return show('s-closed');
    return startNameFlow();
  }
  // لاعب راجع: لا نطلب الاسم مرة ثانية
  enterRoom();
}

function ensureAnonUser() {
  return new Promise((resolve, reject) => {
    const off = onAuthStateChanged(auth, async (user) => {
      off();
      try {
        if (user) return resolve(user.uid);
        const cred = await signInAnonymously(auth);
        resolve(cred.user.uid);
      } catch (e) { reject(e); }
    });
  });
}

async function safeGet(path) {
  try { return await get(ref(db, path)); }
  catch { return { exists: () => false, val: () => null }; }
}

// ---------------- الاسم ----------------
function startNameFlow() {
  show('s-name');
  const input = $('#nameInput');
  input.value = localStorage.getItem('wr_name') || '';
  setTimeout(() => input.focus(), 200);
  input.addEventListener('input', () => { $('#nameErr').textContent = ''; });
  $('#nameForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    unlockAudio(); // ضغطة المستخدم: نفعّل الصوت هنا
    const name = cleanName(input.value);
    input.value = name;
    const err = validateName(name);
    if (err) { $('#nameErr').textContent = err; sfx.wrong(); return; }
    const key = nameKey(name);
    const btn = $('#nameBtn');
    btn.disabled = true;
    try {
      if (reservedKey && reservedKey !== key) {
        await remove(ref(db, P.name(room, reservedKey))).catch(() => {});
        reservedKey = null;
      }
      if (reservedKey !== key) {
        const cur = await safeGet(P.name(room, key));
        if (cur.exists() && cur.val() !== uid) throw new Error('taken');
        await set(ref(db, P.name(room, key)), uid);
        reservedKey = key;
      }
      chosenName = name;
      localStorage.setItem('wr_name', name);
      sfx.pick();
      startAvatarFlow();
    } catch (ex) {
      const st = (await safeGet(P.state(room))).val();
      if (st && st.status !== 'lobby') return show('s-closed');
      $('#nameErr').textContent = t('هذا الاسم مستعمل في الجولة — أضف حرفًا أو اسم العائلة');
      sfx.wrong();
    } finally { btn.disabled = false; }
  });
}

// ---------------- الأفاتار ----------------
function startAvatarFlow() {
  show('s-avatar');
  const grid = $('#avatarGrid');
  if (!grid.children.length) {
    for (let i = 0; i < AVATAR_COUNT; i++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = renderAvatar(i);
      b.addEventListener('click', () => {
        chosenAvatar = i;
        grid.querySelectorAll('button').forEach((x, j) => x.classList.toggle('sel', j === i));
        $('#avatarBtn').disabled = false;
        sfx.pick();
      });
      grid.appendChild(b);
    }
    $('#avatarBtn').addEventListener('click', createPlayer);
  }
}

async function createPlayer() {
  unlockAudio();
  const btn = $('#avatarBtn');
  btn.disabled = true;
  $('#avatarErr').textContent = '';
  try {
    const dev = deviceId();
    await set(ref(db, P.device(room, dev)), uid);
    await set(ref(db, P.player(room, uid)), {
      name: chosenName, nameKey: reservedKey, avatar: chosenAvatar, device: dev,
      score: 0, correct: 0, wrong: 0, revealed: 0, completed: 0, stage: 1, seq: 0,
      online: true, joinedAt: serverTimestamp(), ts: serverTimestamp(),
    });
    me = (await safeGet(P.player(room, uid))).val();
    sfx.correct();
    enterRoom(true);
  } catch {
    const st = (await safeGet(P.state(room))).val();
    if (st && st.status !== 'lobby') return show('s-closed');
    $('#avatarErr').textContent = t('هذا الجهاز مسجّل مسبقًا في هذه الجولة باسم آخر');
    btn.disabled = false;
  }
}

// ---------------- داخل الغرفة ----------------
function enterRoom(fromGesture = false) {
  paintMe();
  // التواجد: متصل/غير متصل
  onConnection((ok) => {
    $('#conn').classList.toggle('show', !ok && !!me);
    if (ok && me && !ended) {
      onDisconnect(ref(db, P.player(room, uid) + '/online')).set(false).catch(() => {});
      update(ref(db, P.player(room, uid)), { online: true }).catch(() => {});
      if (dirty) flush();
    }
  });
  unsubs.push(onValue(ref(db, P.picture(room, uid)), (s) => {
    if (s.exists()) { pictureId = s.val(); paintWaitPicture(); }
  }, () => {}));
  unsubs.push(onValue(ref(db, P.kicked(room, uid)), (s) => {
    if (s.val()) { stopGame(); show('s-kicked'); }
  }, () => {}));
  unsubs.push(onValue(ref(db, P.player(room, uid) + '/name'), (s) => {
    if (s.exists() && me) { me.name = s.val(); paintMe(); }
  }, () => {}));
  unsubs.push(onValue(ref(db, P.state(room)), (s) => onState(s.val()), () => {}));
  if (!fromGesture && !audioReady()) {
    // رجوع للصفحة: نحتاج ضغطة لتفعيل الصوت
    show('s-tap');
    $('#tapBtn').onclick = () => { unlockAudio(); tapped = true; onState(gameState); };
  } else tapped = true;
}

function paintMe() {
  if (!me) return;
  const html = `${renderAvatar(me.avatar)}<b>${esc(me.name)}</b>`;
  $('#waitMe').innerHTML = html;
  $('#tapMe').innerHTML = html;
}
function paintWaitPicture() {
  const id = pictureId ?? 0;
  $('#waitPic').innerHTML = renderPicture(id, 0);
}

$('#soundTest').addEventListener('click', () => { unlockAudio(); sfx.correct(); setTimeout(() => sfx.golden(), 400); });

function onState(st) {
  gameState = st;
  if (!st) return;
  if (!tapped) return; // ننتظر ضغطة "اضغط للبدء"
  if (st.status === 'lobby') {
    if (!game) show('s-wait');
  } else if (st.status === 'playing' || st.status === 'paused') {
    if (!game && !ended) startGame().catch((e) => console.error(e));
    else if (game) {
      if (st.status === 'paused') { game.pause(); stopMusic(); }
      else { game.resume(); startMusic(); }
    }
  } else if (st.status === 'ended') {
    finish();
  }
}

// ---------------- اللعب ----------------
async function startGame() {
  if (game) return;
  game = 'starting';
  if (!content) content = (await safeGet(P.content(room))).val();
  if (pictureId == null) {
    const ps = await safeGet(P.picture(room, uid));
    pictureId = ps.exists() ? ps.val() : hashPick(uid);
  }
  const items = content?.items || [];
  // استعادة التقدم: نأخذ الأحدث بين نسخة السيرفر والنسخة المحلية
  const server = (await safeGet(P.player(room, uid))).val() || me || {};
  const local = JSON.parse(localStorage.getItem(localKey()) || 'null');
  const best = local && (local.seq || 0) > (server.seq || 0) ? local : server;
  seq = Math.max(server.seq || 0, local?.seq || 0);
  if (best === local) dirty = true;

  show('s-game');
  game = new WordRainGame($('#gameRoot'), {
    items,
    picture: pictureId,
    startStage: gameState?.stage || 1,
    onProgress: (snap) => {
      seq++;
      dirty = true;
      localStorage.setItem(localKey(), JSON.stringify({ ...snap, seq }));
    },
  });
  if (best && (best.correct || best.wrong || best.revealed || best.completed)) {
    game.load({ ...best, mistakeCount: best.mistakeCount ?? best.wrong });
  } else if (gameState?.stage) game.load({ stage: gameState.stage });
  game.start();
  unlockAudio();
  if (gameState.status === 'paused') game.pause(); else startMusic();
  requestWakeLock();
  clearInterval(timerIv);
  timerIv = setInterval(tickTimer, 250);
  clearInterval(syncIv);
  syncIv = setInterval(() => dirty && flush(), SYNC_MS);
}

const localKey = () => `wr_prog_${room}_${uid}`;
function hashPick(s) { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % PICTURE_COUNT; }

function timeLeft() {
  const st = gameState;
  if (!st) return 0;
  if (st.status === 'paused') return st.remainingMs ?? 0;
  if (!st.startAt) return st.durationMs ?? 0;
  return st.startAt + (st.durationMs || 0) - serverNow();
}

function tickTimer() {
  if (!game || game === 'starting') return;
  const left = timeLeft();
  game.setTimeLeft(fmtTime(left), left < 15000 && gameState.status === 'playing');
  // ينتهي الوقت عند الجميع معًا حسب ساعة السيرفر (حتى لو تأخر المشرف)
  if (gameState.status === 'playing' && left <= 0) finish();
}

/** إرسال التقدم مجمّعًا (كل ثانيتين تقريبًا) */
async function flush() {
  if (!game || game === 'starting' || !uid) return;
  const s = game.snapshot();
  dirty = false;
  try {
    await update(ref(db, P.player(room, uid)), {
      score: s.score, correct: s.correct, wrong: s.wrong, revealed: s.revealed, completed: s.completed,
      stage: s.stage, misses: s.misses, seq, ts: serverTimestamp(), online: true,
    });
  } catch (e) {
    dirty = true; // نعيد المحاولة لاحقًا
    console.warn('sync failed', e?.message);
  }
}

async function finish() {
  if (ended) return;
  ended = true;
  clearInterval(timerIv);
  clearInterval(syncIv);
  stopMusic();
  let snap = null;
  if (game && game !== 'starting') {
    snap = game.snapshot();
    game.stop();
    dirty = true;
    await flush();
  }
  releaseWakeLock();
  const s = snap || me || {};
  $('#endScore').textContent = s.score || 0;
  $('#endStats').textContent = t('✅ {c} صحيحة · ❌ {w} أغلاط · 🖼️ {p} صور مكتملة', { c: s.correct || 0, w: s.wrong || 0, p: s.completed || 0 });
  $('#endPic').innerHTML = renderPicture(pictureId ?? 0, s.completed ? 10 : s.revealed || 0);
  show('s-end');
  sfx.applause(3);
  confettiRain(2.5);
}

function stopGame() {
  clearInterval(timerIv); clearInterval(syncIv); stopMusic();
  if (game && game !== 'starting') game.stop();
  game = null; ended = true;
  releaseWakeLock();
}

// ---------------- منع الشاشة من النوم ----------------
async function requestWakeLock() {
  try {
    if ('wakeLock' in navigator && !wakeLock) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    }
  } catch { /* غير مدعوم أو مرفوض */ }
}
function releaseWakeLock() { try { wakeLock?.release(); } catch {} wakeLock = null; }

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    if (game && game !== 'starting' && !ended) { requestWakeLock(); unlockAudio(); }
  } else if (dirty) flush();
});
addEventListener('pagehide', () => { if (dirty) flush(); });

// للاختبارات الآلية فقط
window.__wr = { get game() { return game; }, get uid() { return uid; }, get room() { return room; }, flush };
