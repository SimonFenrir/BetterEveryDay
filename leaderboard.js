// Public Firebase web configuration. These values identify the project; they are not secrets.
const firebaseConfig = {
  apiKey: 'AIzaSyBRLMc3Y3eFnDTb9KfUHVkiYHBztUMcUKY',
  authDomain: 'project-a-c7c82.firebaseapp.com',
  projectId: 'project-a-c7c82',
  appId: '1:710320207343:web:feae63854364355911f21a',
  databaseURL: 'https://project-a-c7c82-default-rtdb.asia-southeast1.firebasedatabase.app'
};
export const configured = Object.values(firebaseConfig).every(Boolean);

const CDN = 'https://www.gstatic.com/firebasejs/13.4.0/';
let ready = null, presenceStop = null, presenceError = null;
function init() {
  if (!ready) ready = (async () => {
    const [app, auth, fs, rt] = await Promise.all(['app', 'auth', 'firestore', 'database'].map(n => import(`${CDN}firebase-${n}.js`)));
    const a = app.initializeApp(firebaseConfig), au = auth.getAuth(a);
    await au.authStateReady();
    if (!au.currentUser) await auth.signInAnonymously(au);
    return { fs, rt, db: fs.getFirestore(a), rtdb: rt.getDatabase(a), uid: au.currentUser.uid };
  })().catch(e => { ready = null; throw e; });
  return ready;
}

export async function connectPresence(onError = () => {}) {
  const { rt, rtdb, uid } = await init();
  presenceError = onError;
  if (presenceStop) return;
  const connected = rt.ref(rtdb, '.info/connected');
  const status = rt.ref(rtdb, `presence/${uid}/${rt.push(rt.ref(rtdb, `presence/${uid}`)).key}`);
  presenceStop = rt.onValue(connected, async snap => {
    if (snap.val() !== true) return;
    try {
      await rt.onDisconnect(status).remove();
      await rt.set(status, { online: true, lastChanged: rt.serverTimestamp() });
    } catch (e) {
      presenceError(e);
    }
  }, e => presenceError(e));
}

export async function sync({ nickname, totalXP, streak, masteredCount }) {
  const { fs, db, uid } = await init();
  const ref = fs.doc(db, 'leaderboard', uid);
  const score = Math.max(0, Math.floor(Number(totalXP) || 0));
  const mastered = Math.max(0, Math.floor(Number(masteredCount) || 0));
  const activeStreak = Math.max(0, Math.floor(Number(streak) || 0));
  await fs.runTransaction(db, async tx => {
    const old = await tx.get(ref);
    const previous = old.exists() ? old.data() : {};
    const needsMigration = Number(previous.scoreVersion || 1) < 2;
    tx.set(ref, {
      nickname,
      totalXP: needsMigration ? score : Math.max(score, Number(previous.totalXP) || 0),
      masteredCount: needsMigration ? mastered : Math.max(mastered, Number(previous.masteredCount) || 0),
      streak: activeStreak,
      scoreVersion: 2,
      lastActive: fs.serverTimestamp()
    });
  });
}

export async function watch(onRows, onError) {
  const { fs, rt, db, rtdb, uid } = await init();
  const q = fs.query(fs.collection(db, 'leaderboard'), fs.orderBy('totalXP', 'desc'), fs.limit(20));
  let rows = [], presence = {}, haveRows = false, havePresence = false;
  const publish = () => {
    if (!haveRows || !havePresence) return;
    const online = new Set(Object.entries(presence).filter(([, connections]) =>
      connections && Object.values(connections).some(connection => connection && connection.online)
    ).map(([id]) => id));
    onRows(rows.map(row => ({ ...row, online: online.has(row.id) })), uid, online.size);
  };
  const stopRows = fs.onSnapshot(q, snap => {
    rows = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    haveRows = true; publish();
  }, onError);
  const stopPresence = rt.onValue(rt.ref(rtdb, 'presence'), snap => {
    presence = snap.val() || {};
    havePresence = true; publish();
  }, onError);
  return () => { stopRows(); stopPresence(); };
}
