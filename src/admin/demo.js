// ===============================================================
// وضع التجربة: لاعبون وهميون (محليًا فقط — لا يُكتب شيء في Firebase)
// لتجربة لوحة النتائج وسباق الصور والتتويج قبل المحاضرة
// ===============================================================
import { AVATAR_COUNT } from '../common/avatars.js';
import { PIECES } from '../common/pictures.js';
import { wordKey } from '../common/util.js';

const NAMES = ['سارة', 'محمد', 'Lina', 'عمر', 'نورة', 'Yousef', 'ريم', 'خالد', 'Huda', 'فيصل', 'جود', 'Adam'];

export function makeDemoPlayers(n = 10) {
  const out = {};
  for (let i = 0; i < n; i++) {
    out[`demo_${i}`] = {
      name: `${NAMES[i % NAMES.length]} 🧪`, avatar: i % AVATAR_COUNT, demo: true, online: true,
      score: 0, correct: 0, wrong: 0, revealed: 0, completed: 0, stage: 1, misses: {},
      skill: 0.45 + Math.random() * 0.5,
    };
  }
  return out;
}

/** خطوة محاكاة (كل ثانيتين تقريبًا) */
export function stepDemo(players, words, startStage = 1) {
  for (const p of Object.values(players)) {
    if (!p.demo) continue;
    if (p.stage < startStage) p.stage = startStage;
    const r = Math.random();
    if (r < p.skill * 0.75) {
      p.correct++;
      p.score += 10 + (p.stage - 1) * 5 + (Math.random() < 0.1 ? 25 : 0);
      p.revealed++;
      if (p.revealed >= PIECES) { p.completed++; p.revealed = 0; p.stage = Math.min(5, p.stage + 1); }
    } else if (r < 0.92) {
      p.wrong++;
      const w = words[Math.floor(Math.random() * words.length)] || 'go';
      const k = wordKey(w);
      p.misses[k] = (p.misses[k] || 0) + 1;
      if (p.wrong % 3 === 0 && p.revealed > 0) p.revealed--;
    }
  }
}
