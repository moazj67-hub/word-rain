// ===============================================================
// اللغات: العربية (الأصل) والعبرية والإنجليزية
// المفتاح هو النص العربي نفسه، والقيم [عبري، إنجليزي].
// {n} وما شابه متغيرات تُستبدل عند الترجمة.
// ===============================================================
export const LANGS = [
  { code: 'ar', label: 'العربية', dir: 'rtl' },
  { code: 'he', label: 'עברית', dir: 'rtl' },
  { code: 'en', label: 'English', dir: 'ltr' },
];

const KEY = 'wr_lang';
function readLang() {
  try {
    const q = new URLSearchParams(location.search).get('lang');
    if (q && LANGS.some((l) => l.code === q)) { try { localStorage.setItem(KEY, q); } catch { /* لا شيء */ } return q; }
    const s = localStorage.getItem(KEY);
    if (s && LANGS.some((l) => l.code === s)) return s;
  } catch { /* التخزين غير متاح */ }
  return 'ar';
}
export const lang = readLang();
const IDX = { he: 0, en: 1 }[lang];

const D = {
  // ---------- عام ----------
  'مطر الكلمات': ['גשם המילים', 'Word Rain'],
  'مطر الكلمات — المشرف': ['גשם המילים — מורה', 'Word Rain — Teacher'],
  'جاري إعادة الاتصال…': ['מתחבר מחדש…', 'Reconnecting…'],
  'لحظة…': ['רגע…', 'One moment…'],
  'تشغيل الصوت': ['הפעל צליל', 'Unmute'],
  'كتم الصوت': ['השתק', 'Mute'],
  'الإصدار {v}': ['גרסה {v}', 'Version {v}'],
  'اللغة': ['שפה', 'Language'],

  // ---------- صفحة المعلم: عام ----------
  '✨ نسخة جديدة من اللعبة متاحة —': ['✨ גרסה חדשה של המשחק זמינה —', '✨ A new version of the game is available —'],
  'إعادة التحميل': ['טען מחדש', 'Reload'],
  '🎮 الجولة': ['🎮 סבב', '🎮 Round'],
  '📝 المحتوى': ['📝 תוכן', '📝 Content'],
  'خروج': ['יציאה', 'Log out'],
  '⚙️ اللعبة تحتاج إعداد Firebase': ['⚙️ המשחק צריך הגדרת Firebase', '⚙️ The game needs Firebase setup'],
  'افتح الملف': ['פתח את הקובץ', 'Open the file'],
  'والصق إعدادات مشروعك كما في دليل التشغيل (README)، ثم ارفع التعديل.': ['והדבק את הגדרות הפרויקט כמו במדריך (README), ואז העלה את השינוי.', 'and paste your project settings as in the guide (README), then upload the change.'],

  // ---------- الدخول ----------
  'دخول المعلم': ['כניסת מורה', 'Teacher sign-in'],
  'الدخول بحساب Google': ['כניסה עם Google', 'Sign in with Google'],
  'أو بالبريد': ['או עם אימייל', 'or with email'],
  'البريد الإلكتروني': ['אימייל', 'Email'],
  'كلمة السر': ['סיסמה', 'Password'],
  'دخول': ['כניסה', 'Sign in'],
  'معلم جديد؟ أنشئ حسابًا': ['מורה חדש? צור חשבון', 'New teacher? Create an account'],
  'نسيت كلمة السر؟': ['שכחת סיסמה?', 'Forgot password?'],
  'البريد أو كلمة السر غير صحيحة': ['האימייל או הסיסמה שגויים', 'Wrong email or password'],
  'محاولات كثيرة — انتظر قليلًا ثم حاول': ['יותר מדי ניסיונות — חכה מעט ונסה שוב', 'Too many attempts — wait a bit and try again'],
  'تحقق من اتصال الإنترنت': ['בדוק את החיבור לאינטרנט', 'Check your internet connection'],
  'تعذّر الدخول: {c}': ['הכניסה נכשלה: {c}', 'Sign-in failed: {c}'],
  'المتصفح منع النافذة — اسمح بالنوافذ المنبثقة وحاول مرة أخرى': ['הדפדפן חסם את החלון — אפשר חלונות קופצים ונסה שוב', 'The browser blocked the popup — allow popups and try again'],
  'تعذّر الدخول بجوجل: {c}': ['הכניסה עם Google נכשלה: {c}', 'Google sign-in failed: {c}'],
  'اكتب بريدك وكلمة سر من 6 أحرف على الأقل': ['כתוב אימייל וסיסמה של 6 תווים לפחות', 'Enter your email and a password of at least 6 characters'],
  'هذا البريد مسجّل — اضغط "دخول"': ['האימייל הזה כבר רשום — לחץ "כניסה"', 'This email is already registered — press "Sign in"'],
  'كلمة السر ضعيفة — 6 أحرف على الأقل': ['הסיסמה חלשה — 6 תווים לפחות', 'Weak password — at least 6 characters'],
  'البريد غير صحيح': ['האימייל לא תקין', 'Invalid email'],
  'تعذّر إنشاء الحساب: {c}': ['יצירת החשבון נכשלה: {c}', 'Could not create account: {c}'],
  'اكتب بريدك أولًا ثم اضغط "نسيت كلمة السر"': ['כתוב קודם את האימייל ואז לחץ "שכחת סיסמה"', 'Enter your email first, then press "Forgot password"'],
  '📧 أرسلنا رابط تغيير كلمة السر إلى بريدك': ['📧 שלחנו קישור לשינוי סיסמה לאימייל שלך', '📧 We sent a password reset link to your email'],
  'تعذّر الإرسال — تحقق من البريد': ['השליחה נכשלה — בדוק את האימייל', 'Could not send — check the email'],

  // ---------- إعداد الجولة ----------
  'جولة جديدة ✨': ['סבב חדש ✨', 'New round ✨'],
  'مجموعة الجمل': ['קבוצת משפטים', 'Sentence set'],
  'المرحلة البداية': ['שלב התחלה', 'Starting stage'],
  '1 — صباح (سهلة)': ['1 — בוקר (קל)', '1 — Morning (easy)'],
  '2 — غروب': ['2 — שקיעה', '2 — Sunset'],
  '3 — ليل': ['3 — לילה', '3 — Night'],
  '4 — ليل (أسرع)': ['4 — לילה (מהיר יותר)', '4 — Night (faster)'],
  '5 — الأصعب': ['5 — הקשה ביותר', '5 — Hardest'],
  'وقت الجولة': ['זמן הסבב', 'Round time'],
  'دقيقتان': ['2 דקות', '2 minutes'],
  '3 دقائق': ['3 דקות', '3 minutes'],
  '5 دقائق': ['5 דקות', '5 minutes'],
  '7 دقائق': ['7 דקות', '7 minutes'],
  '10 دقائق': ['10 דקות', '10 minutes'],
  '15 دقيقة': ['15 דקות', '15 minutes'],
  'إنشاء غرفة وإظهار الباركود ←': ['צור חדר והצג ברקוד ←', 'Create room & show QR →'],
  '{name} — {n} جملة': ['{name} — {n} משפטים', '{name} — {n} sentences'],
  'لا توجد مجموعات — أضفها من تبويب المحتوى': ['אין קבוצות — הוסף מלשונית התוכן', 'No sets — add one in the Content tab'],
  '✅ {n} جملة جاهزة': ['✅ {n} משפטים מוכנים', '✅ {n} sentences ready'],
  '⚠️ هذه المجموعة فيها {n} جمل فقط — تحتاج {min} على الأقل': ['⚠️ בקבוצה הזו רק {n} משפטים — צריך לפחות {min}', '⚠️ This set has only {n} sentences — needs at least {min}'],
  'تحتاج {min} جمل على الأقل': ['צריך לפחות {min} משפטים', 'Needs at least {min} sentences'],
  'تعذّر إنشاء الغرفة: {e}': ['יצירת החדר נכשלה: {e}', 'Could not create room: {e}'],

  // ---------- أثناء الجولة ----------
  'الانتظار': ['המתנה', 'Waiting'],
  '⏳ الانتظار — الدخول مفتوح': ['⏳ המתנה — הכניסה פתוחה', '⏳ Waiting — joining open'],
  '🎮 اللعب جارٍ': ['🎮 משחקים', '🎮 Playing'],
  '⏸ إيقاف مؤقت': ['⏸ השהיה', '⏸ Paused'],
  '⏸ أوقف مؤقتًا': ['⏸ השהה', '⏸ Pause'],
  '🏁 انتهت': ['🏁 הסתיים', '🏁 Ended'],
  '🏁 انتهت — جاري جمع النتائج…': ['🏁 הסתיים — אוספים תוצאות…', '🏁 Ended — collecting results…'],
  '▶ ابدأ': ['▶ התחל', '▶ Start'],
  '▶ استئناف': ['▶ המשך', '▶ Resume'],
  '⏹ إنهاء': ['⏹ סיום', '⏹ End'],
  '🧪 وضع تجربة': ['🧪 מצב ניסיון', '🧪 Demo mode'],
  '🧪 إيقاف التجربة': ['🧪 עצור ניסיון', '🧪 Stop demo'],
  'يضيف لاعبين وهميين لتجربة اللوحة والتتويج': ['מוסיף שחקנים מדומים לבדיקת הלוח והפודיום', 'Adds fake players to try the board and podium'],
  'إلغاء الغرفة': ['בטל חדר', 'Cancel room'],
  '📱 صوّر الباركود للدخول': ['📱 סרקו את הברקוד כדי להיכנס', '📱 Scan the QR code to join'],
  'الغرفة:': ['חדר:', 'Room:'],
  'يتجدد الباركود بعد': ['הברקוד מתחדש בעוד', 'QR refreshes in'],
  'ث': ['שנ׳', 's'],
  'طالب': ['תלמידים', 'students'],
  '🔒 الدخول مغلق': ['🔒 הכניסה סגורה', '🔒 Joining closed'],
  '🏁 سباق الصور': ['🏁 מרוץ התמונות', '🏁 Picture race'],
  'بانتظار الطلاب… 👀': ['מחכים לתלמידים… 👀', 'Waiting for students… 👀'],
  '🏆 لوحة النتائج': ['🏆 טבלת תוצאות', '🏆 Leaderboard'],
  '🎉 الفائزون': ['🎉 המנצחים', '🎉 Winners'],
  '📋 الترتيب الكامل': ['📋 הדירוג המלא', '📋 Full ranking'],
  '📚 أكثر الكلمات خطأً — راجعها مع الطلاب': ['📚 המילים עם הכי הרבה טעויות — חזרו עליהן עם התלמידים', '📚 Most-missed words — review them with the class'],
  'جولة جديدة ↻': ['סבב חדש ↻', 'New round ↻'],
  'إنهاء الجولة الآن؟': ['לסיים את הסבב עכשיו?', 'End the round now?'],
  'لا يوجد طلاب بعد. انتظر دخولهم أو شغّل وضع التجربة.': ['אין עדיין תלמידים. חכה שייכנסו או הפעל מצב ניסיון.', 'No students yet. Wait for them to join or use demo mode.'],
  'المجموعة تحتاج {min} جمل على الأقل': ['הקבוצה צריכה לפחות {min} משפטים', 'The set needs at least {min} sentences'],
  'إلغاء هذه الغرفة؟ سيخرج كل الطلاب منها.': ['לבטל את החדר? כל התלמידים ייצאו ממנו.', 'Cancel this room? All students will be removed.'],
  'تعديل الاسم': ['ערוך שם', 'Edit name'],
  'حذف اللاعب': ['מחק שחקן', 'Remove player'],
  'تعديل اسم الطالب': ['עריכת שם התלמיד', "Edit student's name"],
  'إلغاء': ['ביטול', 'Cancel'],
  'حفظ': ['שמור', 'Save'],
  'هذا الاسم مستعمل — أضف حرفًا أو اسم العائلة': ['השם הזה תפוס — הוסף אות או שם משפחה', 'That name is taken — add a letter or last name'],
  'حذف "{name}" من الجولة؟ لن يستطيع هذا الجهاز الدخول مرة أخرى في هذه الجولة.': ['למחוק את "{name}" מהסבב? המכשיר הזה לא יוכל להיכנס שוב לסבב הזה.', 'Remove "{name}" from the round? This device won\'t be able to rejoin this round.'],
  'خطأ': ['טעות', 'mistake'],
  'أخطاء': ['טעויות', 'mistakes'],
  'لا توجد أخطاء — ممتاز! 🎉': ['אין טעויות — מצוין! 🎉', 'No mistakes — excellent! 🎉'],

  // ---------- المحرر ----------
  '📚 المجموعات': ['📚 קבוצות', '📚 Sets'],
  '+ مجموعة جديدة': ['+ קבוצה חדשה', '+ New set'],
  'إضافة المجموعة التجريبية': ['הוסף את קבוצת הדוגמה', 'Add the sample set'],
  'اسم المجموعة (مثلًا: درس 1)': ['שם הקבוצה (למשל: שיעור 1)', 'Set name (e.g. Lesson 1)'],
  'نسخ المجموعة': ['שכפל קבוצה', 'Duplicate set'],
  'حذف': ['מחק', 'Delete'],
  '💾 حفظ': ['💾 שמור', '💾 Save'],
  '📝 تمت استعادة مسودة غير محفوظة.': ['📝 שוחזרה טיוטה שלא נשמרה.', '📝 An unsaved draft was restored.'],
  'تجاهل المسودة': ['התעלם מהטיוטה', 'Discard draft'],
  'اكتب الجملة كاملة بشكل طبيعي، والكلمة في خانتها — سنحوّلها إلى فراغ تلقائيًا. يمكنك أيضًا كتابة الفراغ بنفسك هكذا:': ['כתוב את המשפט המלא כרגיל, ואת המילה בתא שלה — נהפוך אותה לרווח אוטומטית. אפשר גם לכתוב את הרווח בעצמך כך:', 'Write the full sentence normally and the word in its box — we\'ll turn it into a blank automatically. You can also type the blank yourself like this:'],
  'في خانة الكلمة يضيف صفًا جديدًا، ولصق عدة أسطر يُنشئ صفًا لكل سطر.': ['בתא המילה מוסיף שורה חדשה, והדבקת כמה שורות יוצרת שורה לכל אחת.', 'in the word box adds a new row, and pasting several lines creates a row for each.'],
  'الجملة': ['המשפט', 'Sentence'],
  'الكلمة': ['המילה', 'Word'],
  '+ إضافة جملة': ['+ הוסף משפט', '+ Add sentence'],
  'درس {n}': ['שיעור {n}', 'Lesson {n}'],
  '{name} (نسخة)': ['{name} (עותק)', '{name} (copy)'],
  'حذف المجموعة "{name}" نهائيًا؟': ['למחוק את הקבוצה "{name}" לצמיתות?', 'Delete the set "{name}" permanently?'],
  '{n} جملة': ['{n} משפטים', '{n} sentences'],
  'لا توجد مجموعات': ['אין קבוצות', 'No sets'],
  'اسحب لتغيير الترتيب': ['גרור לשינוי הסדר', 'Drag to reorder'],
  'حذف الصف': ['מחק שורה', 'Delete row'],
  '✓ الجواب: {a}': ['✓ התשובה: {a}', '✓ Answer: {a}'],
  'صف فارغ — املأه أو احذفه': ['שורה ריקה — מלא אותה או מחק', 'Empty row — fill it or delete it'],
  'تحتاج {min} جمل على الأقل لبدء جولة': ['צריך לפחות {min} משפטים כדי להתחיל סבב', 'Needs at least {min} sentences to start a round'],
  '✓ محفوظ': ['✓ נשמר', '✓ Saved'],
  '📝 مسودة محفوظة على هذا الجهاز — اضغط حفظ': ['📝 טיוטה שמורה במכשיר הזה — לחץ שמור', '📝 Draft kept on this device — press Save'],
  'جاري الحفظ…': ['שומר…', 'Saving…'],
  'اكتب اسم المجموعة': ['כתוב שם לקבוצה', 'Enter a set name'],
  'لا يمكن الحفظ: يوجد صف غير مكتمل أو فيه خطأ (الصف رقم {n}). املأه أو احذفه.': ['אי אפשר לשמור: יש שורה חסרה או שגויה (שורה {n}). מלא או מחק אותה.', 'Can\'t save: a row is incomplete or has an error (row {n}). Fill it or delete it.'],
  'تعذّر الحفظ: {e}': ['השמירה נכשלה: {e}', 'Could not save: {e}'],
  'الصف فارغ — اكتب الجملة والكلمة أو احذف الصف': ['השורה ריקה — כתוב משפט ומילה או מחק את השורה', 'Empty row — write the sentence and word, or delete the row'],
  'اكتب الجملة': ['כתוב את המשפט', 'Write the sentence'],
  'اكتب الكلمة': ['כתוב את המילה', 'Write the word'],
  'الكلمة غير موجودة في الجملة': ['המילה לא נמצאת במשפט', 'The word is not in the sentence'],
  'الكلمة مكررة — انقر على الموضع الذي يكون فيه الفراغ': ['המילה מופיעה כמה פעמים — לחץ על המקום של הרווח', 'The word repeats — click where the blank should be'],

  // ---------- صفحة الطالب ----------
  'صوّر الباركود من شاشة المعلم': ['סרקו את הברקוד ממסך המורה', "Scan the QR code on the teacher's screen"],
  'هذا الرابط غير صالح أو انتهت صلاحيته.': ['הקישור לא תקין או שפג תוקפו.', 'This link is invalid or has expired.'],
  'اكتب اسمك': ['כתבו את השם שלכם', 'Type your name'],
  'اسمك هنا': ['השם שלך כאן', 'Your name here'],
  'التالي ←': ['הבא ←', 'Next →'],
  'اختر شخصيتك': ['בחרו דמות', 'Choose your character'],
  'ادخل اللعبة 🎮': ['היכנסו למשחק 🎮', 'Enter the game 🎮'],
  'اضغط للبدء ▶': ['לחצו להתחלה ▶', 'Tap to start ▶'],
  '🔈 إذا لم تسمع الموسيقى، أطفئ الوضع الصامت': ['🔈 אם לא שומעים מוזיקה, כבו את מצב השקט', "🔈 If you can't hear music, turn off silent mode"],
  'انتظر حتى يبدأ المعلم ⏳': ['חכו שהמורה יתחיל ⏳', 'Wait for the teacher to start ⏳'],
  '🔊 جرّب الصوت': ['🔊 בדקו צליל', '🔊 Test sound'],
  'انتهى الوقت!': ['נגמר הזמן!', "Time's up!"],
  'نقاطك:': ['הנקודות שלך:', 'Your score:'],
  '👀 انظر إلى شاشة المعلم لمعرفة الفائزين': ['👀 הסתכלו על מסך המורה כדי לראות את המנצחים', "👀 Look at the teacher's screen to see the winners"],
  'تم إخراجك من الجولة': ['הוצאת מהסבב', 'You were removed from the round'],
  'تحدّث مع المعلم إذا كان هذا خطأ.': ['דברו עם המורה אם זו טעות.', 'Talk to the teacher if this is a mistake.'],
  'بدأت الجولة وأُغلق الدخول': ['הסבב התחיל והכניסה נסגרה', 'The round started and joining is closed'],
  'انتظر الجولة القادمة، ثم صوّر الباركود من شاشة المعلم.': ['חכו לסבב הבא, ואז סרקו את הברקוד ממסך המורה.', "Wait for the next round, then scan the QR code on the teacher's screen."],
  'حدث خطأ في الاتصال. صوّر الباركود من شاشة المعلم مرة أخرى.': ['הייתה שגיאת חיבור. סרקו שוב את הברקוד ממסך המורה.', "Connection error. Scan the QR code on the teacher's screen again."],
  'اللعبة غير مُعدّة بعد (إعدادات Firebase ناقصة).': ['המשחק עוד לא מוגדר (חסרות הגדרות Firebase).', 'The game is not set up yet (Firebase settings missing).'],
  'انتهت صلاحية هذا الرابط أو أُغلق الدخول.': ['תוקף הקישור פג או שהכניסה נסגרה.', 'This link has expired or joining is closed.'],
  'هذا الاسم مستعمل في الجولة — أضف حرفًا أو اسم العائلة': ['השם הזה כבר בסבב — הוסיפו אות או שם משפחה', 'That name is already in the round — add a letter or last name'],
  'هذا الجهاز مسجّل مسبقًا في هذه الجولة باسم آخر': ['המכשיר הזה כבר רשום בסבב בשם אחר', 'This device is already in this round under another name'],
  '✅ {c} صحيحة · ❌ {w} أغلاط · 🖼️ {p} صور مكتملة': ['✅ {c} נכונות · ❌ {w} טעויות · 🖼️ {p} תמונות הושלמו', '✅ {c} correct · ❌ {w} wrong · 🖼️ {p} pictures done'],
  'الاسم قصير جدًا (حرفان على الأقل)': ['השם קצר מדי (2 אותיות לפחות)', 'Name too short (at least 2 letters)'],
  'الاسم طويل جدًا (20 حرفًا كحد أقصى)': ['השם ארוך מדי (20 תווים לכל היותר)', 'Name too long (20 characters max)'],
  'استعمل حروفًا عربية أو عبرية أو إنجليزية فقط': ['השתמשו רק באותיות בערבית, עברית או אנגלית', 'Use Arabic, Hebrew or English letters only'],
  'يجب أن يحتوي الاسم على حروف': ['השם חייב לכלול אותיות', 'The name must contain letters'],

  // ---------- أسماء الشخصيات والصور (لقارئ الشاشة) ----------
  'مجموعة تجريبية — كلمات يومية': ['קבוצה לדוגמה — מילים יומיומיות', 'Sample set — everyday words'],
  'قطة': ['חתולה', 'Cat'], 'دب': ['דוב', 'Bear'], 'أرنب': ['ארנב', 'Rabbit'], 'باندا': ['פנדה', 'Panda'],
  'ثعلب': ['שועל', 'Fox'], 'ضفدع': ['צפרדע', 'Frog'], 'بومة': ['ינשוף', 'Owl'], 'روبوت': ['רובוט', 'Robot'],
  'كائن فضائي': ['חייזר', 'Alien'], 'كتكوت': ['אפרוח', 'Chick'], 'بطريق': ['פינגווין', 'Penguin'], 'أسد صغير': ['גור אריות', 'Lion cub'],
  'كلب': ['כלב', 'Dog'], 'حصان': ['סוס', 'Horse'], 'أسد': ['אריה', 'Lion'], 'دلفين': ['דולפין', 'Dolphin'], 'فراشة': ['פרפר', 'Butterfly'],
  'شجرة كبيرة': ['עץ גדול', 'Big tree'], 'نهر': ['נהר', 'River'], 'شلال': ['מפל', 'Waterfall'], 'قوس قزح': ['קשת בענן', 'Rainbow'],
  'شاطئ ونخيل': ['חוף ודקלים', 'Beach and palms'], 'حديقة زهور': ['גן פרחים', 'Flower garden'], 'قلعة': ['טירה', 'Castle'], 'جسر': ['גשר', 'Bridge'],
  'منارة': ['מגדלור', 'Lighthouse'], 'ملعب كرة قدم': ['אצטדיון כדורגל', 'Football stadium'], 'مسجد': ['מסגד', 'Mosque'], 'طاحونة هواء': ['טחנת רוח', 'Windmill'],
  'سيارة سباق': ['מכונית מרוץ', 'Race car'], 'طائرة': ['מטוס', 'Airplane'], 'قطار': ['רכבת', 'Train'], 'منطاد': ['כדור פורח', 'Hot air balloon'],
  'صاروخ': ['טיל', 'Rocket'], 'فضاء وكواكب': ['חלל וכוכבי לכת', 'Space and planets'], 'طائرة ورقية': ['עפיפון', 'Kite'],

  // ---------- رابط الدخول ----------
  '📋 نسخ رابط الدخول': ['📋 העתק קישור כניסה', '📋 Copy join link'],
  '📋 نسخ رابط جديد': ['📋 העתק קישור חדש', '📋 Copy a new link'],
  '✅ تم نسخ الرابط — أرسله للطلاب': ['✅ הקישור הועתק — שלח לתלמידים', '✅ Link copied — send it to the students'],
  '📋 انسخ الرابط من الخانة': ['📋 העתק את הקישור מהשדה', '📋 Copy the link from the box'],
  '⏱️ الرابط يعمل لمدة {t}': ['⏱️ הקישור פעיל עוד {t}', '⏱️ Link works for {t}'],
  'إيقاف الرابط': ['עצור קישור', 'Stop link'],
  'أثناء فعالية الرابط يبقى الباركود ثابتًا ويعمل أيضًا.': ['בזמן שהקישור פעיל, הברקוד קבוע וגם הוא עובד.', 'While the link is active, the QR code stays fixed and also works.'],

  // ---------- المجموعات الجاهزة ----------
  'الامتحان النهائي — المجموعة {n}': ['מבחן סופי — קבוצה {n}', 'Final exam — Group {n}'],
  'الامتحان النهائي — كل الكلمات': ['מבחן סופי — כל המילים', 'Final exam — All words'],
  '📘 مجموعات جاهزة لكل المعلمين': ['📘 קבוצות מוכנות לכל המורים', '📘 Ready-made sets for all teachers'],
  '📘 هذه مجموعة جاهزة لكل المعلمين ولا يمكن تعديلها. للتعديل اضغط': ['📘 זו קבוצה מוכנה לכל המורים ואי אפשר לערוך אותה. לעריכה לחץ', '📘 This is a ready-made set for all teachers and cannot be edited. To edit it, press'],
  'فتصبح نسخة خاصة بك.': ['ותקבל עותק משלך.', 'to get your own copy.'],

  // ---------- اللعبة ----------
  'صباح': ['בוקר', 'Morning'],
  'غروب': ['שקיעה', 'Sunset'],
  'ليل': ['לילה', 'Night'],
  'النقاط': ['נקודות', 'Score'],
  'المرحلة': ['שלב', 'Stage'],
  'الوقت': ['זמן', 'Time'],
  'الأغلاط': ['טעויות', 'Mistakes'],
  'أغلاط': ['טעויות', 'Misses'],
  'صورتك': ['התמונה שלך', 'Your picture'],
  '🐢 المطر أبطأ!': ['🐢 הגשם איטי יותר!', '🐢 Rain slowed down!'],
  'إيقاف مؤقت': ['השהיה', 'Paused'],
  'انتظر المعلم…': ['חכו למורה…', 'Wait for the teacher…'],
  '✨ مكافأة ذهبية! نقاط مضاعفة + إبطاء المطر': ['✨ בונוס זהב! ניקוד כפול + גשם איטי', '✨ Golden bonus! Double points + slower rain'],
  '🔥 {n} إجابات صحيحة متتالية! الإجابة التالية نقاطها مضاعفة': ['🔥 {n} תשובות נכונות ברצף! התשובה הבאה שווה ניקוד כפול', '🔥 {n} correct in a row! Your next answer scores double'],
  'فاتتك!': ['פספסת!', 'Missed!'],
  '💔 3 أغلاط — اختفت قطعة من صورتك': ['💔 3 טעויות — חלק מהתמונה שלך נעלם', '💔 3 mistakes — a piece of your picture vanished'],
  '🎉 اكتملت الصورة! المرحلة التالية…': ['🎉 התמונה הושלמה! לשלב הבא…', '🎉 Picture complete! Next stage…'],
  '🎉 اكتملت الصورة! أنت بطل': ['🎉 התמונה הושלמה! אלופים', "🎉 Picture complete! You're a champion"],
  '🚀 المرحلة {n} — {label}': ['🚀 שלב {n} — {label}', '🚀 Stage {n} — {label}'],
};

/** ترجمة نص عربي (مع متغيرات اختيارية) إلى اللغة الحالية */
export function t(ar, vars) {
  let s = ar;
  if (IDX !== undefined) {
    const e = D[ar];
    if (e) s = e[IDX];
  }
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
  return s;
}

// ترجمة نصوص الصفحة الثابتة (HTML) مرة واحدة عند التحميل
function trText(raw) {
  const s = raw.trim();
  if (!s || IDX === undefined) return null;
  const e = D[s];
  return e ? raw.replace(s, e[IDX]) : null;
}

export function applyPageLang(root = document) {
  const L = LANGS.find((l) => l.code === lang);
  document.documentElement.lang = L.code;
  document.documentElement.dir = L.dir;
  document.title = t(document.title);
  if (IDX === undefined) return;
  const walker = document.createTreeWalker(root.body || root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const n of nodes) {
    if (n.parentElement && /^(SCRIPT|STYLE|CODE)$/.test(n.parentElement.tagName)) continue;
    const r = trText(n.nodeValue);
    if (r !== null) n.nodeValue = r;
  }
  (root.body || root).querySelectorAll('[placeholder],[title],[aria-label]').forEach((el) => {
    for (const a of ['placeholder', 'title', 'aria-label']) {
      const v = el.getAttribute(a);
      if (v) { const r = trText(v); if (r !== null) el.setAttribute(a, r); }
    }
  });
}

/** قائمة اختيار اللغة: تغيير اللغة يحفظها ويعيد تحميل الصفحة */
export function mountLangPicker(host) {
  if (!host) return;
  const sel = document.createElement('select');
  sel.className = 'lang-select';
  sel.setAttribute('aria-label', t('اللغة'));
  sel.innerHTML = LANGS.map((l) => `<option value="${l.code}"${l.code === lang ? ' selected' : ''}>🌐 ${l.label}</option>`).join('');
  sel.addEventListener('change', () => {
    try { localStorage.setItem(KEY, sel.value); } catch { /* لا شيء */ }
    const u = new URL(location.href);
    u.searchParams.delete('lang');
    location.replace(u.toString());
  });
  host.appendChild(sel);
}
