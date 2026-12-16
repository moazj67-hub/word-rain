// مسارات قاعدة البيانات (Realtime Database) في مكان واحد
export const P = {
  admin: (uid) => `admins/${uid}`,
  sets: () => 'contentSets',
  set: (id) => `contentSets/${id}`,
  room: (r) => `rooms/${r}`,
  secret: (r) => `rooms/${r}/secret`,
  state: (r) => `rooms/${r}/state`,
  content: (r) => `rooms/${r}/content`,
  access: (r, uid) => `rooms/${r}/access/${uid}`,
  kicked: (r, uid) => `rooms/${r}/kicked/${uid}`,
  device: (r, d) => `rooms/${r}/devices/${d}`,
  name: (r, k) => `rooms/${r}/names/${k}`,
  names: (r) => `rooms/${r}/names`,
  picture: (r, uid) => `rooms/${r}/pictures/${uid}`,
  pictures: (r) => `rooms/${r}/pictures`,
  player: (r, uid) => `rooms/${r}/players/${uid}`,
  players: (r) => `rooms/${r}/players`,
};

export const TOKEN_ROTATE_MS = 30000; // رمز الباركود يتغير كل 30 ثانية
export const TOKEN_VALID_MS = 65000;  // الرمز السابق يبقى صالحًا حتى الدورة التالية فقط
export const SYNC_MS = 2000;          // إرسال النقاط مجمّعة كل ثانيتين
export const MIN_SENTENCES = 5;
