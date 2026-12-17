// Bảng xếp hạng Firebase (tùy chọn). Để trống cấu hình thì web vẫn học bình thường.
// Lấy cấu hình: Firebase Console → Project settings → Your apps → Web app.
// Đây KHÔNG phải khóa bí mật. Tuyệt đối không dán service account / private key vào đây.
const firebaseConfig = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  appId: ''
};
export const configured = Object.values(firebaseConfig).every(Boolean);

const CDN = 'https://www.gstatic.com/firebasejs/13.4.0/';
let ready = null;
function init() {
  if (!ready) ready = (async () => {
    const [app, auth, fs] = await Promise.all(['app', 'auth', 'firestore'].map(n => import(`${CDN}firebase-${n}.js`)));
    const a = app.initializeApp(firebaseConfig), au = auth.getAuth(a);
    await au.authStateReady();
    if (!au.currentUser) await auth.signInAnonymously(au);
    return { fs, db: fs.getFirestore(a), uid: au.currentUser.uid };
  })().catch(e => { ready = null; throw e; }); // lỗi mạng: cho phép thử lại
  return ready;
}

export async function sync({ nickname, totalXP, streak }) {
  const { fs, db, uid } = await init();
  const ref = fs.doc(db, 'leaderboard', uid);
  await fs.runTransaction(db, async tx => {
    const old = await tx.get(ref);
    const xp = Math.max(totalXP, old.exists() ? old.data().totalXP : 0); // không bao giờ giảm điểm
    tx.set(ref, { nickname, totalXP: xp, streak, lastActive: fs.serverTimestamp() });
  });
}

export async function watch(onRows, onError) {
  const { fs, db, uid } = await init();
  const q = fs.query(fs.collection(db, 'leaderboard'), fs.orderBy('totalXP', 'desc'), fs.limit(20));
  return fs.onSnapshot(q, snap => onRows(snap.docs.map(d => ({ id: d.id, ...d.data() })), uid), onError);
}
