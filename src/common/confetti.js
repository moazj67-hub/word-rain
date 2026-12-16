// ===============================================================
// احتفال (Confetti) خفيف على Canvas — يقلل العدد تلقائيًا في وضع الأداء المنخفض
// ===============================================================
const COLORS = ['#ff6b6b', '#ffd23f', '#5ab0ff', '#7ad66b', '#b18cff', '#ff8fb1', '#ffa94d'];
let canvas, cx2d, parts = [], raf = 0;
export let lowFx = false;
export const setLowFx = (v) => { lowFx = !!v; };

function ensure() {
  if (canvas) return;
  canvas = document.createElement('canvas');
  canvas.className = 'confetti-canvas';
  Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: 9999 });
  document.body.appendChild(canvas);
  cx2d = canvas.getContext('2d');
  const resize = () => { const d = Math.min(2, devicePixelRatio || 1); canvas.width = innerWidth * d; canvas.height = innerHeight * d; cx2d.setTransform(d, 0, 0, d, 0, 0); };
  resize(); addEventListener('resize', resize);
}

/** إطلاق قصاصات ملونة. origin بين 0..1 من عرض/ارتفاع الشاشة */
export function confetti({ count = 140, x = 0.5, y = 0.35, spread = 1 } = {}) {
  ensure();
  const n = lowFx ? Math.round(count / 3) : count;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (4 + Math.random() * 8) * spread;
    parts.push({
      x: x * innerWidth, y: y * innerHeight,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v - 6,
      w: 6 + Math.random() * 6, h: 4 + Math.random() * 4,
      rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
      col: COLORS[i % COLORS.length], life: 0, max: 120 + Math.random() * 60,
    });
  }
  if (!raf) raf = requestAnimationFrame(tick);
}

/** مطر قصاصات من أعلى الشاشة (للتتويج) */
export function confettiRain(sec = 3) {
  const end = performance.now() + sec * 1000;
  const iv = setInterval(() => {
    if (performance.now() > end) return clearInterval(iv);
    confetti({ count: 18, x: Math.random(), y: -0.02, spread: 0.4 });
  }, 120);
}

function tick() {
  cx2d.clearRect(0, 0, innerWidth, innerHeight);
  parts = parts.filter((p) => p.life < p.max && p.y < innerHeight + 30);
  for (const p of parts) {
    p.life++; p.vy += 0.25; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
    cx2d.save(); cx2d.translate(p.x, p.y); cx2d.rotate(p.rot);
    cx2d.globalAlpha = Math.min(1, (p.max - p.life) / 30);
    cx2d.fillStyle = p.col; cx2d.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    cx2d.restore();
  }
  raf = parts.length ? requestAnimationFrame(tick) : 0;
  if (!raf) cx2d.clearRect(0, 0, innerWidth, innerHeight);
}
