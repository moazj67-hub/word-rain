// ===============================================================
// إدارة الجولة: إنشاء الغرفة، الباركود المتجدد، التحكم، السباق، التتويج
// ===============================================================
import { t, lang } from '../common/i18n.js';
import QRCode from 'qrcode';
import { db, serverNow } from '../firebase.js';
import { ref, set, update, remove, onValue, get, serverTimestamp } from 'firebase/database';
import { P, TOKEN_ROTATE_MS, TOKEN_VALID_MS, MIN_SENTENCES } from '../common/room.js';
import { $, esc, randomCode, randomToken, fmtTime, cleanName, validateName, nameKey } from '../common/util.js';
import { renderAvatar } from '../common/avatars.js';
import { renderPicture, PICTURE_COUNT, PIECES } from '../common/pictures.js';
import { sfx, unlockAudio } from '../common/audio.js';
import { confetti, confettiRain } from '../common/confetti.js';
import { getSetItems, getSets, sortedIds } from './editor.js';
import { makeDemoPlayers, stepDemo } from './demo.js';

let user = null;
let roomId = null;
let state = null;
let realPlayers = {};
let pictures = {};
let names = {};
let demoPlayers = {};
let demoOn = false;
let roomContent = null;
let unsubs = [];
let rotateIv = 0, rotateAt = 0, tickIv = 0, demoIv = 0;
// رابط الدخول المنسوخ (للطلاب بدون كاميرا): رمز ثابت لمدة محدودة يشترك فيه الباركود والرابط
const SHARE_MS = 5 * 60 * 1000;
let shareTok = null, shareUntil = 0, shareJustEnded = false;
let pendingPics = new Set();
let ending = false;
const cards = new Map(); // بطاقات السباق حسب اللاعب

const ROOM_KEY = 'wr_admin_room';

export function initRound(u) {
  user = u;
  document.addEventListener('wr:sets', fillSetSelect);
  fillSetSelect();
  $('#setSelect').addEventListener('change', (e) => { e.target.dataset.picked = '1'; setInfo(); });
  $('#createRoomBtn').addEventListener('click', createRoom);
  $('#startBtn').addEventListener('click', startRound);
  $('#pauseBtn').addEventListener('click', pauseRound);
  $('#resumeBtn').addEventListener('click', resumeRound);
  $('#endBtn').addEventListener('click', () => { if (confirm(t('إنهاء الجولة الآن؟'))) endRound(); });
  $('#cancelRoomBtn').addEventListener('click', cancelRoom);
  $('#newRoundBtn').addEventListener('click', newRound);
  $('#copyLinkBtn').addEventListener('click', copyJoinLink);
  $('#stopShareBtn').addEventListener('click', () => endShare(true));
  $('#shareInput').addEventListener('focus', (e) => e.target.select());
  $('#demoBtn').addEventListener('click', toggleDemo);

  // استعادة الغرفة بعد تحديث الصفحة
  const saved = localStorage.getItem(ROOM_KEY);
  if (saved) {
    get(ref(db, P.room(saved))).then((s) => {
      const v = s.val();
      if (v && v.meta?.owner === user.uid) attachRoom(saved);
      else { localStorage.removeItem(ROOM_KEY); showSetup(); }
    }).catch(() => showSetup());
  } else showSetup();
}

// ---------------- الإعداد ----------------
function fillSetSelect() {
  const sets = getSets();
  const sel = $('#setSelect');
  // نحترم اختيار المعلم اليدوي فقط؛ وإلا آخر مجموعة استعملها، وإلا أول مجموعة من مجموعاته
  const prev = sel.dataset.picked ? sel.value : localStorage.getItem('wr_last_set');
  const ids = sortedIds();
  sel.innerHTML = ids.map((id) => `<option value="${id}">${t('{name} — {n} جملة', { name: esc(sets[id].name), n: getSetItems(id).length })}</option>`).join('') ||
    `<option value="">${t('لا توجد مجموعات — أضفها من تبويب المحتوى')}</option>`;
  if (prev && sets[prev]) sel.value = prev;
  setInfo();
}
function setInfo() {
  const id = $('#setSelect').value;
  const n = id ? getSetItems(id).length : 0;
  const ok = n >= MIN_SENTENCES;
  $('#setInfo').innerHTML = id ? (ok ? t('✅ {n} جملة جاهزة', { n }) : t('⚠️ هذه المجموعة فيها {n} جمل فقط — تحتاج {min} على الأقل', { n, min: MIN_SENTENCES })) : '';
  $('#setInfo').className = 'hint ' + (ok ? 'good' : 'bad');
  $('#createRoomBtn').disabled = !ok;
}

function showSetup() {
  $('#r-setup').classList.remove('hidden');
  $('#r-room').classList.add('hidden');
  $('#r-results').classList.add('hidden');
}

async function createRoom() {
  unlockAudio();
  const setId = $('#setSelect').value;
  const items = getSetItems(setId);
  if (items.length < MIN_SENTENCES) { $('#setupErr').textContent = t('تحتاج {min} جمل على الأقل', { min: MIN_SENTENCES }); return; }
  localStorage.setItem('wr_last_set', setId);
  const id = randomCode(6);
  const tok = randomToken();
  $('#createRoomBtn').disabled = true;
  try {
    await set(ref(db, P.room(id)), {
      meta: { owner: user.uid, createdAt: serverTimestamp(), setName: getSets()[setId]?.name || '' },
      secret: { cur: tok, prev: tok, exp: serverNow() + TOKEN_VALID_MS },
      state: { status: 'lobby', stage: +$('#stageSelect').value, durationMs: +$('#durSelect').value * 60000 },
      content: { items, setName: getSets()[setId]?.name || '' },
    });
    localStorage.setItem(ROOM_KEY, id);
    attachRoom(id);
  } catch (e) {
    $('#setupErr').textContent = t('تعذّر إنشاء الغرفة: {e}', { e: e?.message || e });
  } finally { $('#createRoomBtn').disabled = false; }
}

// ---------------- الاستماع للغرفة ----------------
function attachRoom(id) {
  detach();
  roomId = id;
  cards.clear();
  $('#raceGrid').innerHTML = '';
  $('#r-setup').classList.add('hidden');
  $('#r-results').classList.add('hidden');
  $('#r-room').classList.remove('hidden');
  $('#roomCode').textContent = id;
  // مستمع واحد مجمّع لكل اللاعبين (بدل مستمع لكل لاعب)
  unsubs.push(onValue(ref(db, P.players(id)), (s) => { realPlayers = s.val() || {}; assignPictures(); render(); }));
  unsubs.push(onValue(ref(db, P.pictures(id)), (s) => { pictures = s.val() || {}; render(); }));
  unsubs.push(onValue(ref(db, P.names(id)), (s) => { names = s.val() || {}; }));
  unsubs.push(onValue(ref(db, P.content(id)), (s) => { roomContent = s.val(); $('#setLabel').textContent = roomContent?.setName ? `— ${roomContent.setName}` : ''; }));
  unsubs.push(onValue(ref(db, P.state(id)), (s) => onState(s.val())));
  clearInterval(tickIv);
  tickIv = setInterval(tick, 250);
}

function detach() {
  unsubs.forEach((u) => u());
  unsubs = [];
  clearInterval(rotateIv); clearInterval(tickIv); clearInterval(demoIv);
  rotateIv = tickIv = demoIv = 0;
  if (shareTok) endShare(false);
}

function onState(st) {
  state = st;
  if (!st) return;
  const s = st.status;
  $('#statusPill').textContent = { lobby: t('⏳ الانتظار — الدخول مفتوح'), playing: t('🎮 اللعب جارٍ'), paused: t('⏸ إيقاف مؤقت'), ended: t('🏁 انتهت') }[s] || s;
  $('#statusPill').dataset.st = s;
  $('#startBtn').classList.toggle('hidden', s !== 'lobby');
  $('#pauseBtn').classList.toggle('hidden', s !== 'playing');
  $('#resumeBtn').classList.toggle('hidden', s !== 'paused');
  $('#endBtn').classList.toggle('hidden', !(s === 'playing' || s === 'paused'));
  $('#cancelRoomBtn').classList.toggle('hidden', s !== 'lobby');
  $('#joinPanel').classList.toggle('hidden', s !== 'lobby');
  $('#closedPanel').classList.toggle('hidden', s === 'lobby');
  document.body.classList.toggle('live', s === 'playing' || s === 'paused');
  if (s === 'lobby') startRotation(); else stopRotation();
  if (s === 'ended') showResults();
}

// ---------------- الباركود المتجدد ----------------
function startRotation() {
  if (rotateIv) return;
  rotateToken();
  rotateIv = setInterval(rotateToken, TOKEN_ROTATE_MS);
}
function stopRotation() {
  clearInterval(rotateIv);
  rotateIv = 0;
  if (shareTok) endShare(false); // بعد «ابدأ» يتوقف الرابط مع الباركود
}
async function rotateToken() {
  if (!roomId) return;
  const sharing = shareTok && Date.now() < shareUntil;
  if (shareTok && !sharing) endShare(false, true);
  let cur, prev;
  if (sharing) {
    // أثناء فعالية رابط النسخ: الباركود والرابط بنفس الرمز (لا يتجدد)، ونمدّد صلاحيته فقط
    cur = prev = shareTok;
  } else {
    const snap = await get(ref(db, P.secret(roomId))).catch(() => null);
    // بعد انتهاء الرابط مباشرة لا نُبقي رمزه صالحًا كرمز سابق
    prev = shareJustEnded ? randomToken() : (snap?.val()?.cur || randomToken());
    shareJustEnded = false;
    cur = randomToken();
  }
  try {
    await set(ref(db, P.secret(roomId)), { cur, prev, exp: serverNow() + TOKEN_VALID_MS });
  } catch { return; }
  rotateAt = Date.now();
  const link = new URL(`play.html?r=${roomId}&t=${cur}&lang=${lang}`, location.href).href;
  const svg = await QRCode.toString(link, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#2f2545', light: '#ffffff' } });
  $('#qr').innerHTML = svg;
  $('#qr').dataset.link = link; // للاختبار الآلي
  if (sharing) $('#shareInput').value = link;
}

// ---------------- رابط الدخول المنسوخ ----------------
async function copyJoinLink() {
  if (!roomId || state?.status !== 'lobby') return;
  shareTok = randomToken();
  shareUntil = Date.now() + SHARE_MS;
  shareJustEnded = false;
  await rotateToken();
  const link = $('#qr').dataset.link;
  $('#shareInput').value = link;
  $('#shareBox').classList.remove('hidden');
  $('#rotateLine').classList.add('hidden');
  let copied = false;
  try { await navigator.clipboard.writeText(link); copied = true; } catch { /* نعرض الرابط للنسخ اليدوي */ }
  if (!copied) { $('#shareInput').focus(); $('#shareInput').select(); try { copied = document.execCommand('copy'); } catch { /* لا شيء */ } }
  $('#copyLinkBtn').textContent = copied ? t('✅ تم نسخ الرابط — أرسله للطلاب') : t('📋 انسخ الرابط من الخانة');
  setTimeout(() => { if (shareTok) $('#copyLinkBtn').textContent = t('📋 نسخ رابط جديد'); }, 2500);
}
/** إيقاف الرابط: now=true يجعل الرابط القديم يتوقف فورًا */
function endShare(now, fromRotate = false) {
  shareTok = null; shareUntil = 0; shareJustEnded = true;
  $('#shareBox').classList.add('hidden');
  $('#rotateLine').classList.remove('hidden');
  $('#copyLinkBtn').textContent = t('📋 نسخ رابط الدخول');
  if (now && !fromRotate && rotateIv) { clearInterval(rotateIv); rotateIv = 0; startRotation(); }
}

// ---------------- توزيع الصور (بدون تكرار حتى تُستعمل كل الصور) ----------------
function assignPictures() {
  if (!roomId) return;
  const counts = new Array(PICTURE_COUNT).fill(0);
  for (const pid of Object.values(pictures)) counts[pid]++;
  for (const [uid, p] of Object.entries(demoPlayers)) if (p.pic != null) counts[p.pic]++;
  for (const uid of Object.keys(realPlayers)) {
    if (pictures[uid] != null || pendingPics.has(uid)) continue;
    const pid = pickBalanced(counts);
    counts[pid]++;
    pendingPics.add(uid);
    set(ref(db, P.picture(roomId, uid)), pid).finally(() => pendingPics.delete(uid));
  }
}
/** اختيار صورة من الأقل استعمالًا (عشوائيًا بينها) — لا تتكرر صورة 3 مرات قبل أن تتكرر الكل مرتين */
function pickBalanced(counts) {
  const min = Math.min(...counts);
  const opts = counts.map((c, i) => (c === min ? i : -1)).filter((i) => i >= 0);
  return opts[Math.floor(Math.random() * opts.length)];
}

// ---------------- التحكم ----------------
async function startRound() {
  unlockAudio();
  const total = Object.keys(realPlayers).length + Object.keys(demoPlayers).length;
  if (!total) { alert(t('لا يوجد طلاب بعد. انتظر دخولهم أو شغّل وضع التجربة.')); return; }
  if ((roomContent?.items?.length || 0) < MIN_SENTENCES) { alert(t('المجموعة تحتاج {min} جمل على الأقل', { min: MIN_SENTENCES })); return; }
  // يُغلق الدخول فورًا + نبطل الرمز الحالي
  await update(ref(db, P.room(roomId)), {
    'state/status': 'playing',
    'state/startAt': serverTimestamp(),
    'secret/exp': 0,
  });
  sfx.fanfare();
}
async function pauseRound() {
  const left = Math.max(0, state.startAt + state.durationMs - serverNow());
  await update(ref(db, P.state(roomId)), { status: 'paused', remainingMs: left });
}
async function resumeRound() {
  await update(ref(db, P.state(roomId)), { status: 'playing', startAt: serverTimestamp(), durationMs: state.remainingMs ?? state.durationMs, remainingMs: null });
}
async function endRound() {
  if (ending || !roomId) return;
  ending = true;
  try { await update(ref(db, P.state(roomId)), { status: 'ended', endedAt: serverTimestamp() }); }
  finally { ending = false; }
}
async function cancelRoom() {
  if (!confirm(t('إلغاء هذه الغرفة؟ سيخرج كل الطلاب منها.'))) return;
  const id = roomId;
  detach();
  stopDemo();
  roomId = null;
  localStorage.removeItem(ROOM_KEY);
  await remove(ref(db, P.room(id))).catch(() => {});
  showSetup();
}
async function newRound() {
  const id = roomId;
  detach();
  stopDemo();
  roomId = null; state = null; realPlayers = {}; pictures = {};
  localStorage.removeItem(ROOM_KEY);
  // نحذف الغرفة القديمة لتوفير المساحة في الخطة المجانية
  if (id) remove(ref(db, P.room(id))).catch(() => {});
  showSetup();
}

function tick() {
  if (!state) return;
  let left;
  if (state.status === 'lobby') left = state.durationMs;
  else if (state.status === 'paused') left = state.remainingMs ?? 0;
  else if (state.status === 'playing') left = (state.startAt || serverNow()) + state.durationMs - serverNow();
  else left = 0;
  $('#bigTimer').textContent = fmtTime(left);
  $('#bigTimer').classList.toggle('urgent', state.status === 'playing' && left < 15000);
  if (state.status === 'playing' && left <= 0) endRound();
  // حلقة تجدد الباركود
  if (state.status === 'lobby' && rotateAt) {
    const remain = Math.max(0, TOKEN_ROTATE_MS - (Date.now() - rotateAt));
    $('#rotateSec').textContent = Math.ceil(remain / 1000);
    $('#rotateRing').style.strokeDashoffset = String(94.2 * (1 - remain / TOKEN_ROTATE_MS));
  }
  if (shareTok) {
    const left2 = shareUntil - Date.now();
    if (left2 <= 0) { endShare(false); if (rotateIv) { clearInterval(rotateIv); rotateIv = 0; startRotation(); } }
    else $('#shareLeft').textContent = t('⏱️ الرابط يعمل لمدة {t}', { t: fmtTime(left2) });
  }
}

// ---------------- وضع التجربة ----------------
function toggleDemo() {
  if (demoOn) { stopDemo(); render(); return; }
  demoOn = true;
  demoPlayers = makeDemoPlayers(10);
  const counts = new Array(PICTURE_COUNT).fill(0);
  for (const pid of Object.values(pictures)) counts[pid]++;
  for (const p of Object.values(demoPlayers)) { p.pic = pickBalanced(counts); counts[p.pic]++; }
  $('#demoBtn').classList.add('on');
  $('#demoBtn').textContent = t('🧪 إيقاف التجربة');
  demoIv = setInterval(() => {
    if (state?.status !== 'playing') return;
    stepDemo(demoPlayers, (roomContent?.items || []).map((i) => i.w), state.stage || 1);
    render();
  }, 2000);
  render();
}
function stopDemo() {
  demoOn = false;
  clearInterval(demoIv); demoIv = 0;
  demoPlayers = {};
  $('#demoBtn').classList.remove('on');
  $('#demoBtn').textContent = t('🧪 وضع تجربة');
}

// ---------------- الرسم ----------------
function allPlayers() {
  const out = [];
  for (const [uid, p] of Object.entries(realPlayers)) out.push({ uid, ...p, pic: pictures[uid] });
  for (const [uid, p] of Object.entries(demoPlayers)) out.push({ uid, ...p });
  return out.sort((a, b) => (b.score || 0) - (a.score || 0) || (b.correct || 0) - (a.correct || 0) || (a.joinedAt || 0) - (b.joinedAt || 0));
}

function render() {
  const list = allPlayers();
  $('#joinCount').textContent = Object.keys(realPlayers).length;
  $('#raceEmpty').classList.toggle('hidden', list.length > 0);
  const live = state && state.status !== 'lobby';

  // لوحة النتائج
  $('#boardList').innerHTML = list.map((p, i) => `
    <li class="${p.online === false && !p.demo ? 'offline' : ''}">
      <span class="rank">${i + 1}</span>
      <span class="av">${renderAvatar(p.avatar)}</span>
      <span class="nm">${esc(p.name)}</span>
      <span class="sc">${p.score || 0}</span>
      ${p.demo ? '' : `<span class="acts"><button class="mini" data-act="edit" data-uid="${p.uid}" title="${t('تعديل الاسم')}">✏️</button><button class="mini" data-act="kick" data-uid="${p.uid}" title="${t('حذف اللاعب')}">🗑️</button></span>`}
    </li>`).join('');
  $('#boardList').querySelectorAll('button.mini').forEach((b) => b.addEventListener('click', () => (b.dataset.act === 'edit' ? editName(b.dataset.uid) : kick(b.dataset.uid))));

  // سباق الصور: نحدّث البطاقة فقط إذا تغيّرت
  const grid = $('#raceGrid');
  const seen = new Set();
  list.forEach((p, i) => {
    seen.add(p.uid);
    let c = cards.get(p.uid);
    if (!c) {
      const el = document.createElement('div');
      el.className = 'racer';
      grid.appendChild(el);
      c = { el, key: '' };
      cards.set(p.uid, c);
    }
    const rev = p.revealed || 0;
    const key = `${p.pic}|${rev}|${p.completed}|${p.name}|${p.avatar}|${p.online}|${live}`;
    if (c.key !== key) {
      const popped = c.rev != null && rev > c.rev ? rev - 1 : undefined;
      c.el.innerHTML = `
        <div class="racer-pic">${p.pic != null ? renderPicture(p.pic, rev, { popIndex: popped }) : '<div class="spinner"></div>'}
          ${p.completed ? `<span class="stars">⭐×${p.completed}</span>` : ''}</div>
        <div class="racer-bar"><i style="width:${(rev / PIECES) * 100}%"></i></div>
        <div class="racer-name">${renderAvatar(p.avatar, 'mini-av')}<span>${esc(p.name)}</span>${p.online === false && !p.demo ? ' <small>📴</small>' : ''}</div>`;
      c.key = key;
      c.rev = rev;
    }
    c.el.style.order = String(i);
  });
  for (const [uid, c] of cards) if (!seen.has(uid)) { c.el.remove(); cards.delete(uid); }
  document.body.style.setProperty('--racers', String(Math.max(1, list.length)));
  grid.dataset.n = list.length > 16 ? 'xl' : list.length > 9 ? 'l' : 'm';
}

// ---------------- إدارة اللاعبين ----------------
function editName(uid) {
  const p = realPlayers[uid];
  if (!p) return;
  const dlg = $('#nameDlg');
  const input = $('#nameDlgInput');
  input.value = p.name;
  $('#nameDlgErr').textContent = '';
  dlg.showModal();
  input.focus();
  $('#nameDlgCancel').onclick = () => dlg.close();
  $('#nameDlgForm').onsubmit = async (e) => {
    e.preventDefault();
    const name = cleanName(input.value);
    const err = validateName(name);
    if (err) { $('#nameDlgErr').textContent = err; return; }
    const key = nameKey(name);
    if (names[key] && names[key] !== uid) { $('#nameDlgErr').textContent = t('هذا الاسم مستعمل — أضف حرفًا أو اسم العائلة'); return; }
    const upd = {};
    if (p.nameKey && p.nameKey !== key) upd[`names/${p.nameKey}`] = null;
    upd[`names/${key}`] = uid;
    upd[`players/${uid}/name`] = name;
    upd[`players/${uid}/nameKey`] = key;
    await update(ref(db, P.room(roomId)), upd);
    dlg.close();
  };
}

async function kick(uid) {
  const p = realPlayers[uid];
  if (!p || !confirm(t('حذف "{name}" من الجولة؟ لن يستطيع هذا الجهاز الدخول مرة أخرى في هذه الجولة.', { name: p.name }))) return;
  const upd = { [`kicked/${uid}`]: true, [`players/${uid}`]: null, [`pictures/${uid}`]: null };
  if (p.nameKey) upd[`names/${p.nameKey}`] = null;
  await update(ref(db, P.room(roomId)), upd);
}

// ---------------- النتائج والتتويج ----------------
let resultsShown = null;
function showResults() {
  if (resultsShown === roomId) return;
  resultsShown = roomId;
  clearInterval(demoIv);
  // ننتظر قليلًا حتى تصل آخر نقاط من جوالات الطلاب
  $('#statusPill').textContent = t('🏁 انتهت — جاري جمع النتائج…');
  setTimeout(paintResults, 2500);
}

function paintResults() {
  const list = allPlayers();
  $('#r-room').classList.add('hidden');
  $('#r-results').classList.remove('hidden');
  const top = [list[1], list[0], list[2]]; // ترتيب المنصة: الثاني – الأول – الثالث
  const medals = ['🥈', '🥇', '🥉'];
  const cls = ['second', 'first', 'third'];
  $('#podium').innerHTML = top.map((p, i) => p ? `
    <div class="step ${cls[i]}" style="animation-delay:${[0.6, 1.2, 0][i]}s">
      <div class="medal">${medals[i]}</div>
      <div class="pod-av">${renderAvatar(p.avatar)}</div>
      <div class="pod-name">${esc(p.name)}</div>
      <div class="pod-score">${p.score || 0}</div>
      <div class="block">${[2, 1, 3][i]}</div>
    </div>` : '<div class="step empty"></div>').join('');
  $('#finalList').innerHTML = list.map((p, i) => `<li><span class="rank">${i + 1}</span><span class="av">${renderAvatar(p.avatar)}</span><span class="nm">${esc(p.name)}</span><span class="small muted">✅${p.correct || 0} ❌${p.wrong || 0}</span><span class="sc">${p.score || 0}</span></li>`).join('');

  // تقرير: أكثر الكلمات خطأً
  const agg = {};
  for (const p of list) for (const [w, n] of Object.entries(p.misses || {})) agg[w] = (agg[w] || 0) + n;
  const items = roomContent?.items || [];
  const rows = Object.entries(agg).sort((a, b) => b[1] - a[1]).slice(0, 12);
  $('#report').innerHTML = rows.length ? rows.map(([w, n]) => {
    const it = items.find((x) => x.w.toLowerCase().replace(/[.#$\[\]\/]/g, '_') === w);
    return `<li><b dir="ltr">${esc(it ? it.w : w)}</b> <span class="cnt">${n} ${n === 1 ? t('خطأ') : t('أخطاء')}</span>${it ? `<div class="ctx" dir="ltr">${esc(it.b)}<mark>${esc(it.w)}</mark>${esc(it.a)}</div>` : ''}</li>`;
  }).join('') : `<li class="muted">${t('لا توجد أخطاء — ممتاز! 🎉')}</li>`;

  // احتفال
  sfx.fanfare();
  setTimeout(() => sfx.applause(5, 0.5), 900);
  setTimeout(() => { confetti({ count: 220, x: 0.5, y: 0.3 }); confettiRain(4); }, 1300);
}
