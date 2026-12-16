// ===============================================================
// الصوت والموسيقى — كلها مولّدة بالكود عبر Web Audio API
// (لا توجد ملفات موسيقى، فلا مشاكل حقوق ولا تحميل)
// ===============================================================

import { t } from './i18n.js';
let ctx = null;
let master = null;
let musicBus = null;
let sfxBus = null;
let muted = localStorage.getItem('wr_muted') === '1';
const muteListeners = new Set();

/** تجهيز الصوت — يجب استدعاؤه من داخل ضغطة المستخدم (قيود المتصفحات) */
export function unlockAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.9;
      master.connect(ctx.destination);
      musicBus = ctx.createGain(); musicBus.gain.value = 0.32; musicBus.connect(master);
      sfxBus = ctx.createGain(); sfxBus.gain.value = 0.8; sfxBus.connect(master);
    }
    if (ctx.state === 'suspended') ctx.resume();
    // نغمة صامتة قصيرة: تفتح الصوت على آيفون
    const o = ctx.createOscillator(); const g = ctx.createGain(); g.gain.value = 0.0001;
    o.connect(g).connect(master); o.start(); o.stop(ctx.currentTime + 0.02);
    return true;
  } catch { return false; }
}
export const audioReady = () => !!ctx && ctx.state === 'running';

export function isMuted() { return muted; }
export function setMuted(m) {
  muted = !!m;
  localStorage.setItem('wr_muted', muted ? '1' : '0');
  if (master) master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.05);
  muteListeners.forEach((fn) => fn(muted));
}
export function onMuteChange(fn) { muteListeners.add(fn); return () => muteListeners.delete(fn); }

/** زر كتم الصوت جاهز (يظهر دائمًا) */
export function bindMuteButton(btn) {
  const paint = () => { btn.textContent = muted ? '🔇' : '🔊'; btn.setAttribute('aria-label', muted ? t('تشغيل الصوت') : t('كتم الصوت')); };
  btn.addEventListener('click', () => { unlockAudio(); setMuted(!muted); });
  onMuteChange(paint); paint();
}

// ---------------------------------------------------------------
// أدوات توليد النغمات
// ---------------------------------------------------------------
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

function tone(freq, t, dur, { type = 'sine', vol = 0.3, bus = sfxBus, attack = 0.005, release = 0.08, slideTo } = {}) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + release);
  o.connect(g).connect(bus);
  o.start(t);
  o.stop(t + dur + release + 0.02);
}

let noiseBuf = null;
function noise(t, dur, { vol = 0.2, bus = sfxBus, hp = 1000, lp = 12000 } = {}) {
  if (!ctx) return;
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const f1 = ctx.createBiquadFilter(); f1.type = 'highpass'; f1.frequency.value = hp;
  const f2 = ctx.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = lp;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f1).connect(f2).connect(g).connect(bus);
  s.start(t, Math.random() * 0.5);
  s.stop(t + dur + 0.02);
}

// ---------------------------------------------------------------
// المؤثرات القصيرة
// ---------------------------------------------------------------
export const sfx = {
  correct() {
    if (!ctx) return; const t = ctx.currentTime;
    [72, 76, 79].forEach((m, i) => tone(mtof(m), t + i * 0.07, 0.12, { type: 'triangle', vol: 0.32 }));
    tone(mtof(84), t + 0.21, 0.25, { type: 'sine', vol: 0.22 });
  },
  wrong() {
    if (!ctx) return; const t = ctx.currentTime;
    tone(220, t, 0.18, { type: 'square', vol: 0.12, slideTo: 150 });
    tone(165, t + 0.12, 0.22, { type: 'square', vol: 0.1, slideTo: 110 });
  },
  miss() {
    if (!ctx) return; const t = ctx.currentTime;
    tone(500, t, 0.25, { type: 'sine', vol: 0.18, slideTo: 180 });
    noise(t + 0.05, 0.15, { vol: 0.12, hp: 2000 });
  },
  pick() { if (!ctx) return; tone(880, ctx.currentTime, 0.04, { type: 'sine', vol: 0.12 }); },
  golden() {
    if (!ctx) return; const t = ctx.currentTime;
    [79, 83, 86, 91, 95].forEach((m, i) => tone(mtof(m), t + i * 0.06, 0.2, { type: 'sine', vol: 0.22 }));
    [0, 1, 2, 3, 4, 5].forEach((i) => tone(mtof(96 + (i % 3) * 3), t + 0.3 + i * 0.05, 0.08, { type: 'triangle', vol: 0.08 }));
  },
  complete() {
    if (!ctx) return; const t = ctx.currentTime;
    const mel = [72, 76, 79, 84, 79, 84, 88];
    mel.forEach((m, i) => tone(mtof(m), t + i * 0.11, 0.18, { type: 'triangle', vol: 0.28 }));
    [60, 64, 67, 72].forEach((m) => tone(mtof(m), t + 0.77, 0.9, { type: 'sine', vol: 0.12, release: 0.5 }));
    sfx.cheer(1.2, 0.5);
  },
  stage() {
    if (!ctx) return; const t = ctx.currentTime;
    [67, 72, 76, 79, 84].forEach((m, i) => tone(mtof(m), t + i * 0.08, 0.15, { type: 'square', vol: 0.08 }));
  },
  /** تصفيق: دفعات قصيرة من الضجيج المفلتر بتوقيت عشوائي */
  applause(sec = 3.5, vol = 0.45) {
    if (!ctx) return; const t = ctx.currentTime;
    const n = Math.floor(sec * 38);
    for (let i = 0; i < n; i++) {
      const at = t + Math.random() * sec;
      const fade = 1 - Math.max(0, (at - t) - sec * 0.6) / (sec * 0.4);
      noise(at, 0.035 + Math.random() * 0.03, { vol: vol * (0.4 + Math.random() * 0.6) * fade, hp: 900 + Math.random() * 1500, lp: 7000 });
    }
  },
  cheer(sec = 1, vol = 0.3) { sfx.applause(sec, vol); },
  tick() { if (!ctx) return; tone(1200, ctx.currentTime, 0.03, { type: 'square', vol: 0.05 }); },
  fanfare() {
    if (!ctx) return; const t = ctx.currentTime;
    const seq = [[67, 0], [72, 0.15], [76, 0.3], [79, 0.45], [76, 0.65], [79, 0.8]];
    seq.forEach(([m, d]) => { tone(mtof(m), t + d, 0.18, { type: 'sawtooth', vol: 0.08 }); tone(mtof(m - 12), t + d, 0.18, { type: 'triangle', vol: 0.12 }); });
    [60, 64, 67, 72].forEach((m) => tone(mtof(m), t + 0.95, 1.2, { type: 'triangle', vol: 0.1, release: 0.6 }));
  },
};

// ---------------------------------------------------------------
// الموسيقى الحماسية — مُسلسِل بسيط يجدول النغمات قبلها بقليل
// ---------------------------------------------------------------
const PROG = [ // تتابع الكوردات (C – G – Am – F) بنغمات MIDI
  [48, [60, 64, 67]], [43, [59, 62, 67]], [45, [60, 64, 69]], [41, [60, 65, 69]],
];
const LEAD = [ // لحن قصير يتكرر (لكل خطوة: نغمة أو null)
  76, null, 79, 76, 74, null, 72, null, 74, 76, null, 79, 81, null, 79, null,
  76, null, 74, 72, 74, null, 76, null, 72, null, 69, 72, 71, null, 67, null,
];

let musicTimer = null;
let step = 0;
let nextTime = 0;
let tempo = 128;

export function setMusicTempo(bpm) { tempo = Math.max(90, Math.min(170, bpm)); }

export function startMusic() {
  if (!ctx || musicTimer) return;
  step = 0;
  nextTime = ctx.currentTime + 0.1;
  musicTimer = setInterval(schedule, 25);
}
export function stopMusic() {
  clearInterval(musicTimer);
  musicTimer = null;
}
export const musicPlaying = () => !!musicTimer;

function schedule() {
  const stepDur = 60 / tempo / 4; // نوتة سادس عشر
  while (nextTime < ctx.currentTime + 0.12) {
    playStep(step, nextTime, stepDur);
    nextTime += stepDur;
    step = (step + 1) % 64;
  }
}

function playStep(s, t, d) {
  const bar = Math.floor(s / 16) % 4;
  const [bass, chord] = PROG[bar];
  const inBar = s % 16;
  // طبل (كيك) على كل ربع
  if (inBar % 4 === 0) {
    tone(150, t, 0.08, { type: 'sine', vol: 0.5, bus: musicBus, slideTo: 45, release: 0.05 });
  }
  // تصفيقة/سنير على 2 و 4
  if (inBar === 4 || inBar === 12) noise(t, 0.12, { vol: 0.22, bus: musicBus, hp: 1500, lp: 9000 });
  // هاي هات
  if (inBar % 2 === 1) noise(t, 0.03, { vol: 0.07, bus: musicBus, hp: 7000, lp: 14000 });
  // باص نابض
  if (inBar % 2 === 0) tone(mtof(bass), t, d * 1.6, { type: 'triangle', vol: 0.28, bus: musicBus, release: 0.03 });
  // كوردات قصيرة (Stab) على الإيقاع المتقطع
  if (inBar === 2 || inBar === 6 || inBar === 10 || inBar === 14) {
    chord.forEach((m) => tone(mtof(m), t, d * 1.2, { type: 'square', vol: 0.035, bus: musicBus, release: 0.04 }));
  }
  // اللحن
  const n = LEAD[s % 32];
  if (n) tone(mtof(n), t, d * 1.7, { type: 'triangle', vol: 0.12, bus: musicBus, release: 0.06 });
}
