// ===============================================================
// محرك لعبة "مطر الكلمات"
// - كلمات تنزل كالمطر، والطالب يسحب الصحيحة إلى الفراغ (Pointer Events)
// - الحركة عبر transform و requestAnimationFrame فقط (خفيف على الجوالات)
// - المحرك لا يعرف شيئًا عن Firebase: يرسل الأحداث عبر onProgress/onEvent
// ===============================================================
import { t } from '../common/i18n.js';
import { renderPicture, PIECES } from '../common/pictures.js';
import { sfx, setMusicTempo } from '../common/audio.js';
import { confetti, setLowFx } from '../common/confetti.js';
import { normWord } from '../common/content.js';
import { shuffle, clamp, esc, wordKey } from '../common/util.js';

// إعدادات المراحل: كل مرحلة أسرع وفيها كلمات مشتتة أكثر وجمل أطول
export const STAGES = [
  null,
  { fall: 9.0, maxDrops: 3, gap: 1500, sky: 'morning', label: 'صباح' },
  { fall: 7.6, maxDrops: 4, gap: 1300, sky: 'sunset', label: 'غروب' },
  { fall: 6.6, maxDrops: 5, gap: 1150, sky: 'night', label: 'ليل' },
  { fall: 5.8, maxDrops: 5, gap: 1000, sky: 'night', label: 'ليل' },
  { fall: 5.0, maxDrops: 6, gap: 900, sky: 'night', label: 'ليل' },
];
export const MAX_STAGE = STAGES.length - 1;

// المكافأة الذهبية: لا تنزل أي كلمة ذهبية (كانت تكشف الجواب).
// بدلًا من ذلك: كل 5 إجابات صحيحة متتالية يلمع الفراغ ذهبيًا،
// والإجابة الصحيحة التالية نقاطها مضاعفة ويبطؤ المطر.
const STREAK_FOR_GOLD = 5;    // عدد الإجابات المتتالية لتفعيل المكافأة
const SLOW_MS = 5000;         // مدة إبطاء المطر بعد المكافأة الذهبية
const MISTAKES_PER_HIDE = 3;  // كل 3 أغلاط تختفي قطعة
const FALLBACK_WORDS = ['happy', 'blue', 'quickly', 'table', 'went', 'small', 'never', 'green', 'apple', 'under', 'friend', 'jump'];

export class WordRainGame {
  /**
   * @param {HTMLElement} root
   * @param {{items:Array<{b:string,a:string,w:string}>, picture:number, startStage?:number,
   *          onProgress?:Function, onEvent?:Function}} opts
   */
  constructor(root, opts) {
    this.root = root;
    this.opts = opts;
    this.items = (opts.items || []).filter((it) => it && it.w);
    this.picture = opts.picture ?? 0;
    this.state = {
      score: 0, correct: 0, wrong: 0, revealed: 0, completed: 0,
      stage: clamp(opts.startStage || 1, 1, MAX_STAGE), mistakeCount: 0, streak: 0, misses: {},
    };
    this.drops = [];
    this.running = false;
    this.paused = false;
    this.speedMul = 1;
    this.slowUntil = 0;
    this.nextSpawn = 0;
    this.sinceCorrect = 0;
    this.current = null;
    this.queue = [];
    this.busy = false; // أثناء انتقال الجملة أو الاحتفال
    this.frameTimes = [];
    this.lowFx = false;
    this.lastT = 0;
    this._build();
    this._buildPool();
  }

  // ---------------- بناء الواجهة ----------------
  _build() {
    this.root.innerHTML = `
      <div class="game sky-morning" dir="rtl">
        <div class="sky-deco"><div class="sky-sun"></div><div class="sky-moon"></div><div class="sky-stars"></div>
          <div class="cloud c1"></div><div class="cloud c2"></div><div class="cloud c3"></div></div>
        <div class="hud">
          <div class="hud-item hud-score"><span class="hud-label">${t('النقاط')}</span><b class="score">0</b></div>
          <div class="hud-item hud-stage"><span class="hud-label">${t('المرحلة')}</span><b class="stage">1</b></div>
          <div class="hud-item hud-time"><span class="hud-label">${t('الوقت')}</span><b class="time">--:--</b></div>
          <div class="hud-item hud-miss" title="${t('الأغلاط')}"><span class="hud-label">${t('أغلاط')}</span><b class="miss">0</b></div>
        </div>
        <button class="pic-card" type="button" aria-label="${t('صورتك')}"><div class="pic-holder"></div><div class="pic-progress"><i></i></div></button>
        <div class="slow-badge">${t('🐢 المطر أبطأ!')}</div>
        <div class="rain"></div>
        <div class="sentence-wrap"><div class="sentence" dir="ltr"><span class="before"></span><span class="blank"><span class="blank-text"></span></span><span class="after"></span></div></div>
        <div class="float-layer"></div>
        <div class="overlay pause-ov hidden"><div class="ov-card"><div class="ov-emoji">⏸️</div><div class="ov-title">${t('إيقاف مؤقت')}</div><div class="ov-sub">${t('انتظر المعلم…')}</div></div></div>
      </div>`;
    const q = (s) => this.root.querySelector(s);
    this.el = {
      game: q('.game'), rain: q('.rain'), sentence: q('.sentence'), before: q('.before'), after: q('.after'),
      blank: q('.blank'), blankText: q('.blank-text'), score: q('.score'), stage: q('.stage'), time: q('.time'),
      miss: q('.miss'), pic: q('.pic-holder'), picCard: q('.pic-card'), picBar: q('.pic-progress i'),
      float: q('.float-layer'), pauseOv: q('.pause-ov'), slow: q('.slow-badge'), stars: q('.sky-stars'),
    };
    // نجوم الليل
    let st = '';
    for (let i = 0; i < 40; i++) st += `<i style="left:${Math.random() * 100}%;top:${Math.random() * 60}%;animation-delay:${(Math.random() * 3).toFixed(2)}s"></i>`;
    this.el.stars.innerHTML = st;
    this.el.picCard.addEventListener('click', () => this.el.picCard.classList.toggle('big'));
    this._onResize = () => this._measure();
    addEventListener('resize', this._onResize);
  }

  _buildPool() {
    // الكلمات المشتتة تؤخذ تلقائيًا من أجوبة الجمل الأخرى
    const seen = new Set();
    this.pool = [];
    for (const it of this.items) {
      const k = normWord(it.w);
      if (!seen.has(k)) { seen.add(k); this.pool.push(it.w); }
    }
    for (const w of FALLBACK_WORDS) if (this.pool.length < 8 && !seen.has(w)) { seen.add(w); this.pool.push(w); }
    // ترتيب الجمل حسب الطول (لتدرج الصعوبة)
    this.sorted = this.items.slice().sort((x, y) => (x.b + x.w + x.a).length - (y.b + y.w + y.a).length);
  }

  _measure() {
    const r = this.el.rain.getBoundingClientRect();
    this.W = r.width; this.H = r.height;
    const sb = this.el.sentence.getBoundingClientRect();
    this.floor = sb.top - r.top - 4; // حد السقوط
  }

  // ---------------- التحكم ----------------
  /** استعادة حالة سابقة (بعد الرجوع أو انقطاع) */
  load(saved) {
    if (!saved) return;
    for (const k of ['score', 'correct', 'wrong', 'revealed', 'completed', 'stage', 'mistakeCount']) {
      if (typeof saved[k] === 'number') this.state[k] = saved[k];
    }
    if (saved.misses) this.state.misses = { ...saved.misses };
    this.state.stage = clamp(this.state.stage || 1, 1, MAX_STAGE);
    this.state.revealed = clamp(this.state.revealed, 0, PIECES);
  }

  start() {
    this._applyStage(false);
    this._renderHud();
    this._renderPicture();
    this._measure();
    this.running = true;
    this.paused = false;
    this._nextSentence();
    this.lastT = performance.now();
    this._raf = requestAnimationFrame((t) => this._loop(t));
  }

  pause() {
    if (!this.running || this.paused) return;
    this.paused = true;
    this.el.pauseOv.classList.remove('hidden');
    for (const d of this.drops) if (d.dragging) this._release(d, false);
  }

  resume() {
    if (!this.running || !this.paused) return;
    this.paused = false;
    this.el.pauseOv.classList.add('hidden');
    this.lastT = performance.now();
  }

  /** إيقاف نهائي (انتهاء الوقت) */
  stop() {
    this.running = false;
    cancelAnimationFrame(this._raf);
    for (const d of this.drops) d.el.remove();
    this.drops = [];
    removeEventListener('resize', this._onResize);
  }

  setTimeLeft(text, urgent) {
    this.el.time.textContent = text;
    this.el.time.parentElement.classList.toggle('urgent', !!urgent);
  }

  snapshot() {
    const s = this.state;
    return { score: s.score, correct: s.correct, wrong: s.wrong, revealed: s.revealed, completed: s.completed, stage: s.stage, mistakeCount: s.mistakeCount, misses: { ...s.misses } };
  }

  // ---------------- الجمل ----------------
  _stageItems() {
    const n = this.sorted.length;
    if (n < 6) return this.sorted;
    const st = this.state.stage;
    // المرحلة 1: النصف الأقصر، 2: الوسط، 3+: النصف الأطول
    if (st === 1) return this.sorted.slice(0, Math.ceil(n / 2));
    if (st === 2) return this.sorted.slice(Math.floor(n / 4), Math.ceil((n * 3) / 4));
    return this.sorted.slice(Math.floor(n / 2));
  }

  _nextSentence() {
    if (!this.queue.length) {
      this.queue = shuffle(this._stageItems());
      // لا نكرر نفس الجملة مباشرة
      if (this.current && this.queue.length > 1 && this.queue[0] === this.current) this.queue.push(this.queue.shift());
    }
    this.current = this.queue.shift();
    this.answerKey = normWord(this.current.w);
    this.el.before.textContent = this.current.b;
    this.el.after.textContent = this.current.a;
    this.el.blankText.textContent = '';
    this.el.blank.className = this._goldArmed() ? 'blank gold-armed' : 'blank';
    this.el.blank.style.minWidth = `${Math.max(3.2, this.current.w.length * 0.62 + 1.2)}em`;
    this.el.sentence.classList.remove('fill');
    void this.el.sentence.offsetWidth;
    this.el.sentence.classList.add('enter');
    this.sinceCorrect = 1; // الكلمة الصحيحة تنزل بسرعة في البداية
    this.nextSpawn = performance.now() + 350;
    this.busy = false;
    requestAnimationFrame(() => this._measure());
  }

  // ---------------- الحلقة الرئيسية ----------------
  _loop(t) {
    if (!this.running) return;
    const dt = Math.min(64, t - this.lastT);
    this.lastT = t;
    this._perf(dt);
    if (!this.paused) {
      this._spawnTick(t);
      this._moveDrops(dt, t);
    }
    this._raf = requestAnimationFrame((tt) => this._loop(tt));
  }

  /** مراقبة الأداء: إذا انخفض نقلل المؤثرات تلقائيًا */
  _perf(dt) {
    if (this.lowFx) return;
    this.frameTimes.push(dt);
    if (this.frameTimes.length >= 90) {
      const avg = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
      this.frameTimes = [];
      if (avg > 26) {
        this.lowFx = true;
        this.el.game.classList.add('lowfx');
        setLowFx(true);
      }
    }
  }

  _cfg() { return STAGES[this.state.stage]; }

  _spawnTick(t) {
    if (this.busy || t < this.nextSpawn) return;
    const cfg = this._cfg();
    const active = this.drops.filter((d) => !d.dead);
    if (active.length >= cfg.maxDrops) return;
    const hasCorrect = active.some((d) => d.correct);
    let word, correct = false;
    if (!hasCorrect && (this.sinceCorrect >= 2 || Math.random() < 0.45)) {
      word = this.current.w; correct = true; this.sinceCorrect = 0;
    } else {
      const onScreen = new Set(active.map((d) => normWord(d.word)));
      const opts = this.pool.filter((w) => normWord(w) !== this.answerKey && !onScreen.has(normWord(w)));
      if (!opts.length) { this.nextSpawn = t + 300; return; }
      word = opts[Math.floor(Math.random() * opts.length)];
      this.sinceCorrect++;
    }
    this._spawn(word, correct);
    const slow = t < this.slowUntil ? 1.8 : 1;
    this.nextSpawn = t + (cfg.gap * slow) / Math.sqrt(this.speedMul) * (0.8 + Math.random() * 0.4);
  }

  _spawn(word, correct) {
    const el = document.createElement('div');
    el.className = 'drop';
    el.setAttribute('dir', 'ltr');
    el.innerHTML = `<span>${esc(word)}</span>`;
    this.el.rain.appendChild(el);
    const w = el.offsetWidth, h = el.offsetHeight;
    // اختيار مكان أفقي لا يتداخل مع القطرات القريبة من الأعلى
    let x = 0;
    for (let tries = 0; tries < 8; tries++) {
      x = 6 + Math.random() * Math.max(10, this.W - w - 12);
      const clash = this.drops.some((d) => !d.dead && d.y < h * 2.2 && Math.abs(d.x - x) < (d.w + w) / 2 + 6);
      if (!clash) break;
    }
    const d = { el, word, correct, x, y: -h - 4, w, h, dragging: false, dead: false, wob: Math.random() * 6.28 };
    this._place(d);
    this._bindDrag(d);
    this.drops.push(d);
  }

  _place(d) {
    d.el.style.transform = `translate3d(${d.x.toFixed(1)}px, ${d.y.toFixed(1)}px, 0)`;
  }

  _moveDrops(dt, t) {
    const cfg = this._cfg();
    const slow = t < this.slowUntil ? 0.45 : 1;
    this.el.slow.classList.toggle('show', t < this.slowUntil);
    const pxPerMs = ((this.floor + 60) / (cfg.fall * 1000)) * this.speedMul * slow;
    for (const d of this.drops) {
      if (d.dead || d.dragging) continue;
      d.y += pxPerMs * dt;
      this._place(d);
      if (d.y + d.h > this.floor) {
        if (d.correct) this._missed(d);
        else this._vanish(d, 'splash');
      }
    }
    this.drops = this.drops.filter((d) => !d.gone);
  }

  // ---------------- السحب بالماوس واللمس ----------------
  _bindDrag(d) {
    const el = d.el;
    el.addEventListener('pointerdown', (ev) => {
      if (d.dead || this.paused || this.busy) return;
      ev.preventDefault();
      el.setPointerCapture?.(ev.pointerId);
      d.dragging = true;
      d.pid = ev.pointerId;
      const rr = this.el.rain.getBoundingClientRect();
      d.offX = ev.clientX - rr.left - d.x;
      d.offY = ev.clientY - rr.top - d.y;
      el.classList.add('dragging');
      this._highlightBlank(true);
      sfx.pick();
    });
    el.addEventListener('pointermove', (ev) => {
      if (!d.dragging || ev.pointerId !== d.pid) return;
      ev.preventDefault();
      const rr = this.el.rain.getBoundingClientRect();
      d.x = ev.clientX - rr.left - d.offX;
      d.y = ev.clientY - rr.top - d.offY;
      this._place(d);
      this.el.blank.classList.toggle('hover', this._overBlank(d));
    });
    const up = (ev) => {
      if (!d.dragging || ev.pointerId !== d.pid) return;
      this._release(d, ev.type === 'pointerup');
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', up);
  }

  _overBlank(d) {
    const b = this.el.blank.getBoundingClientRect();
    const r = d.el.getBoundingClientRect();
    const pad = 26;
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    return cx > b.left - pad - r.width / 3 && cx < b.right + pad + r.width / 3 && cy > b.top - pad - 20 && cy < b.bottom + pad;
  }

  _highlightBlank(on) {
    this.el.blank.classList.toggle('ready', on);
    if (!on) this.el.blank.classList.remove('hover');
  }

  _release(d, dropped) {
    d.dragging = false;
    d.el.classList.remove('dragging');
    this._highlightBlank(false);
    if (dropped && !this.paused && !this.busy && this._overBlank(d)) {
      if (d.correct) this._success(d);
      else this._wrongDrop(d);
      return;
    }
    // رجعت للمطر: نتأكد أنها داخل الحدود
    d.x = clamp(d.x, 0, this.W - d.w);
    d.y = Math.min(d.y, this.floor - d.h - 2);
    this._place(d);
  }

  // ---------------- النتائج ----------------
  /** المكافأة الذهبية جاهزة؟ (بعد كل 5 إجابات صحيحة متتالية، للإجابة التالية فقط) */
  _goldArmed() {
    const k = this.state.streak;
    return k > 0 && k % STREAK_FOR_GOLD === 0;
  }

  _points(golden) {
    const s = this.state;
    const base = 10 + (s.stage - 1) * 5 + Math.min(s.streak, 5) * 2;
    return golden ? base * 2 : base;
  }

  _success(d) {
    const s = this.state;
    this.busy = true;
    const golden = this._goldArmed(); // تُحسب قبل زيادة السلسلة
    s.streak++;
    const pts = this._points(golden);
    s.score += pts;
    s.correct++;
    this.speedMul = Math.min(1.7, this.speedMul * 1.045); // المطر يصبح أسرع تدريجيًا
    setMusicTempo(124 + (s.stage - 1) * 6 + (this.speedMul - 1) * 30);
    this.el.blankText.textContent = this.current.w;
    this.el.blank.classList.add('filled');
    this.el.blank.classList.remove('gold-armed');
    if (golden) this.el.blank.classList.add('gold');
    this.el.sentence.classList.add('fill');
    this._floatText(`+${pts}`, golden ? 'gold' : 'good');
    d.dead = true; d.gone = true; d.el.remove();
    if (golden) {
      this.slowUntil = performance.now() + SLOW_MS;
      sfx.golden();
      confetti({ count: 50, x: 0.5, y: 0.75, spread: 0.6 });
      this._toast(t('✨ مكافأة ذهبية! نقاط مضاعفة + إبطاء المطر'));
    } else {
      sfx.correct();
      if (this._goldArmed()) this._toast(t('🔥 {n} إجابات صحيحة متتالية! الإجابة التالية نقاطها مضاعفة', { n: s.streak }));
    }

    // كشف قطعة من الصورة
    let completedNow = false;
    if (s.revealed < PIECES) {
      s.revealed++;
      this._renderPicture(s.revealed - 1);
      completedNow = s.revealed >= PIECES;
    }
    this._renderHud();
    this._emit('correct', { word: this.current.w, golden, points: pts });

    // تنظيف المطر الحالي ثم الجملة التالية
    for (const o of this.drops) if (!o.dead) this._vanish(o, 'fade');
    if (completedNow) setTimeout(() => this._completePicture(), 700);
    else setTimeout(() => this.running && this._nextSentence(), 850);
  }

  _wrongDrop(d) {
    sfx.wrong();
    this.el.blank.classList.add('shake');
    setTimeout(() => this.el.blank.classList.remove('shake'), 450);
    this._floatText('✗', 'bad');
    this._vanish(d, 'burst');
    this._mistake();
  }

  _missed(d) {
    sfx.miss();
    this._floatText(t('فاتتك!'), 'bad', d);
    this._vanish(d, 'splash');
    this._mistake();
  }

  _mistake() {
    const s = this.state;
    s.wrong++;
    s.streak = 0;
    this.el.blank.classList.remove('gold-armed'); // الخطأ يُلغي المكافأة الذهبية
    s.mistakeCount++;
    const k = wordKey(this.current.w);
    s.misses[k] = (s.misses[k] || 0) + 1;
    if (s.mistakeCount % MISTAKES_PER_HIDE === 0 && s.revealed > 0) {
      s.revealed--;
      this._renderPicture();
      this.el.picCard.classList.add('lose');
      setTimeout(() => this.el.picCard.classList.remove('lose'), 700);
      this._toast(t('💔 3 أغلاط — اختفت قطعة من صورتك'));
    }
    this.el.game.classList.add('flash-bad');
    setTimeout(() => this.el.game.classList.remove('flash-bad'), 250);
    this._renderHud();
    this._emit('mistake', { word: this.current.w });
  }

  _completePicture() {
    const s = this.state;
    sfx.complete();
    confetti({ count: 160, x: 0.5, y: 0.3 });
    setTimeout(() => confetti({ count: 80, x: 0.2, y: 0.4 }), 300);
    setTimeout(() => confetti({ count: 80, x: 0.8, y: 0.4 }), 500);
    this.el.picCard.classList.add('big', 'celebrate');
    this._toast(s.stage < MAX_STAGE ? t('🎉 اكتملت الصورة! المرحلة التالية…') : t('🎉 اكتملت الصورة! أنت بطل'));
    this._emit('complete', { stage: s.stage });
    setTimeout(() => {
      if (!this.running) return;
      s.completed++;
      s.revealed = 0;
      if (s.stage < MAX_STAGE) s.stage++;
      this.el.picCard.classList.remove('big', 'celebrate');
      this._applyStage(true);
      this._renderPicture();
      this._renderHud();
      this._emit('stage', { stage: s.stage });
      this.queue = [];
      this._nextSentence();
    }, 2800);
  }

  _applyStage(announce) {
    const cfg = this._cfg();
    this.speedMul = 1;
    this.el.game.classList.remove('sky-morning', 'sky-sunset', 'sky-night');
    this.el.game.classList.add(`sky-${cfg.sky}`);
    setMusicTempo(124 + (this.state.stage - 1) * 6);
    if (announce) { sfx.stage(); this._toast(t('🚀 المرحلة {n} — {label}', { n: this.state.stage, label: t(cfg.label) })); }
  }

  // ---------------- رسم ----------------
  _renderHud() {
    const s = this.state;
    this.el.score.textContent = s.score;
    this.el.stage.textContent = s.stage;
    this.el.miss.textContent = s.wrong;
    this.el.picBar.style.width = `${(s.revealed / PIECES) * 100}%`;
    this.el.score.classList.remove('bump'); void this.el.score.offsetWidth; this.el.score.classList.add('bump');
    this.opts.onProgress?.(this.snapshot());
  }

  _renderPicture(popIndex) {
    this.el.pic.innerHTML = renderPicture(this.picture, this.state.revealed, { popIndex });
  }

  _vanish(d, kind) {
    d.dead = true;
    d.el.classList.add(kind);
    setTimeout(() => { d.el.remove(); d.gone = true; }, 420);
  }

  _floatText(text, cls, d) {
    const f = document.createElement('div');
    f.className = `float ${cls}`;
    f.textContent = text;
    const b = d ? d.el.getBoundingClientRect() : this.el.blank.getBoundingClientRect();
    const g = this.el.game.getBoundingClientRect();
    f.style.left = `${b.left - g.left + b.width / 2}px`;
    f.style.top = `${b.top - g.top - 10}px`;
    this.el.float.appendChild(f);
    setTimeout(() => f.remove(), 1000);
  }

  _toast(text) {
    const t = document.createElement('div');
    t.className = 'game-toast';
    t.textContent = text;
    this.el.float.appendChild(t);
    setTimeout(() => t.remove(), 2400);
  }

  _emit(type, data) { this.opts.onEvent?.(type, data); }
}
