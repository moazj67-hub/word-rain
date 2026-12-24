// ===============================================================
// مجموعات جاهزة مدمجة في اللعبة: تظهر لكل معلم، للقراءة فقط.
// المصدر: ملف «كلمات وجمل الامتحان النهائي» (الإنجليزية، مستوى AA،
// الفصل الأول 2026) — الجمل من قسم «الإجابات»: كل كلمة مع جملتها.
// للتعديل: يضغط المعلم «نسخ المجموعة» فتصبح نسخة خاصة به.
// ===============================================================
import { t } from './i18n.js';

const GROUPS = [
  [
    { s: "My mom needs medical care. She is at the hospital.", w: "medical" },
    { s: "The lecturer teaches at the college.", w: "lecturer" },
    { s: "Please don't disrupt the movie. Turn off your phone.", w: "disrupt" },
    { s: "Her recovery is fast. She is back at work.", w: "recovery" },
    { s: "The cat is in a box. It is not visible.", w: "visible" },
    { s: "That noise is weird. What is it?", w: "weird" },
    { s: "I love the sound of laughter.", w: "laughter" },
    { s: "He is sensitive. He cries at sad movies.", w: "sensitive" },
    { s: "Please respond to my question.", w: "respond" },
    { s: "I want to invest my money in a new house.", w: "invest" },
    { s: "Can you give me a hint? Is it an animal?", w: "hint" },
    { s: "Too much exposure to the sun is bad for you.", w: "exposure" },
    { s: "The school wants to abolish the old rule.", w: "abolish" },
  ],
  [
    { s: "The store is virtually empty. Nobody is there.", w: "virtually" },
    { s: "Mom and Dad supervise the kids at the pool.", w: "supervise" },
    { s: "We have additional chairs for the guests.", w: "additional" },
    { s: "The test was relatively easy.", w: "relatively" },
    { s: "She is determined to finish the race.", w: "determined" },
    { s: "Wash the white and black clothes separately.", w: "separately" },
    { s: "Pizza is widely loved around the world.", w: "widely" },
    { s: "Bad things can occur when you drive fast.", w: "occur" },
    { s: "My health is my first priority.", w: "priority" },
    { s: "I can't adjust to the cold weather.", w: "adjust" },
    { s: "Scientists conduct tests in the lab.", w: "conduct" },
    { s: "He gets angry when he hears criticism.", w: "criticism" },
    { s: "Being late has a consequence: you miss the bus.", w: "consequence" },
  ],
  [
    { s: "My budget for the trip is 500 shekels.", w: "budget" },
    { s: "Fish can't survive without water.", w: "survive" },
    { s: "Cake is a big temptation for me.", w: "temptation" },
    { s: "I want to purchase new shoes.", w: "purchase" },
    { s: "The kids drew creatively with many colors.", w: "creatively" },
    { s: "There is no food. It is a crisis!", w: "crisis" },
    { s: "Thank you for your cooperation. We worked well together.", w: "cooperation" },
    { s: "A towel can absorb water.", w: "absorb" },
    { s: "The teacher asked about my absence from class.", w: "absence" },
    { s: "The prevention of dental problems begins with brushing your teeth.", w: "prevention" },
    { s: "A president helps to govern the country.", w: "govern" },
    { s: "Do you have the new version of the app?", w: "version" },
    { s: "During the depression, many people had no money.", w: "depression" },
  ],
  [
    { s: "The trip was incredible! I loved it.", w: "incredible" },
    { s: "Cut the cake equally for all the kids.", w: "equally" },
    { s: "I have a slight problem. It is very small.", w: "slight" },
    { s: "Many people oppose the new law.", w: "oppose" },
    { s: "Sorry, it was a misunderstanding. I didn't know.", w: "misunderstanding" },
    { s: "My first cake was a failure. It was terrible!", w: "failure" },
    { s: "Can you estimate how many people are here?", w: "estimate" },
    { s: "The content of this website is for kids.", w: "content" },
    { s: "She is passionate about dancing. She dances every day.", w: "passionate" },
    { s: "When people buy more, the economy gets better.", w: "economy" },
    { s: "Price is one aspect of buying a car.", w: "aspect" },
    { s: "Plants and animals are part of biological science.", w: "biological" },
    { s: "Climate is a global problem for every country.", w: "global" },
  ],
  [
    { s: "My grandma's ring is precious to me.", w: "precious" },
    { s: "The kids interact with the animals at the zoo.", w: "interact" },
    { s: "My target is to run 5 km.", w: "target" },
    { s: "Are you aware that the store is closed?", w: "aware" },
    { s: "He felt sad after the insult.", w: "insult" },
    { s: "The instructions are straightforward. They are easy.", w: "straightforward" },
    { s: "She loves new places. She is very adventurous.", w: "adventurous" },
    { s: "The police can identify the man in the photo.", w: "identify" },
    { s: "A new regulation says no phones in class.", w: "regulation" },
    { s: "This is a big portion of rice.", w: "portion" },
    { s: "It is hard to cope with a new baby at home.", w: "cope" },
    { s: "The newly painted room smells of paint.", w: "newly" },
    { s: "Famous athletes inspire young kids.", w: "inspire" },
  ],
  [
    { s: "The two cups are identical. I can't see a difference.", w: "identical" },
    { s: "The majority of the class wants a trip.", w: "majority" },
    { s: "Please demonstrate how to use the machine.", w: "demonstrate" },
    { s: "The dentist will extract my bad tooth.", w: "extract" },
    { s: "Juice is a mixture of fruit and water.", w: "mixture" },
    { s: "I called him repeatedly, but he didn't answer.", w: "repeatedly" },
    { s: "The library is a great resource for students.", w: "resource" },
    { s: "Can you alter the dress? It is too long.", w: "alter" },
    { s: "The arrows indicate the way out.", w: "indicate" },
    { s: "Exercise has a big impact on my health.", w: "impact" },
    { s: "She readily helped me with my bags.", w: "readily" },
    { s: "When I lose, I feel a lot of frustration.", w: "frustration" },
    { s: "We had a debate about phones in school.", w: "debate" },
  ],
];

const ORD = ['1', '2', '3', '4', '5', '6'];

/** المعرّف يبدأ بـ bi_ حتى لا يختلط بمجموعات Firebase */
export const BUILTIN_SETS = Object.fromEntries([
  ...GROUPS.map((rows, k) => [`bi_final${k + 1}`, {
    name: t('الامتحان النهائي — المجموعة {n}', { n: ORD[k] }), rows, count: rows.length, builtin: true, order: k + 2,
  }]),
  ['bi_final_all', {
    name: t('الامتحان النهائي — كل الكلمات'), rows: GROUPS.flat(), count: GROUPS.flat().length, builtin: true, order: 1,
  }],
]);

export const isBuiltin = (id) => typeof id === 'string' && id.startsWith('bi_');
