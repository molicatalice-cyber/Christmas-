// 跨裝置同步：用 Google 帳號登入，把資料存到 Firestore 的 users/{uid}。
// 沒有填 firebase-config.js 時這個檔案什麼都不做。

const cfg = window.FIREBASE_CONFIG;
const App = window.App;
const btn = document.getElementById('btnSync');
const note = document.getElementById('syncStatus');
const UID_KEY = 'waterlevel.syncUid'; // 這台裝置上次同步的是哪個帳號
const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';

const show = text => { note.textContent = text; note.hidden = !text; };

if (cfg && cfg.apiKey) {
  start().catch(err => { console.error(err); show('同步功能載入失敗，目前只存在本機。'); });
}

async function start() {
  const [{ initializeApp }, A, F] = await Promise.all([
    import(SDK + 'firebase-app.js'),
    import(SDK + 'firebase-auth.js'),
    import(SDK + 'firebase-firestore.js'),
  ]);
  const auth = A.getAuth(initializeApp(cfg));
  const db = F.getFirestore();
  let user = null, unsubscribe = null, timer = null;

  const ref = () => F.doc(db, 'users', user.uid);
  const push = async () => {
    if (!user) return;
    const s = App.state;
    try {
      await F.setDoc(ref(), { json: JSON.stringify(s), updatedAt: s.updatedAt });
      show(`已同步到雲端（${user.email}）`);
    } catch (err) {
      console.error(err);
      show('同步失敗，資料仍保留在這台裝置，下次修改時會再試。');
    }
  };

  // 本機每次修改後，稍等一下再上傳，避免打字時一直傳
  App.onSave(() => {
    if (!user) return;
    clearTimeout(timer);
    show('同步中…');
    timer = setTimeout(push, 800);
  });

  btn.hidden = false;
  btn.addEventListener('click', async () => {
    if (user) {
      if (confirm(`要登出 ${user.email} 嗎？這台裝置上的資料會保留，但不再同步。`)) await A.signOut(auth);
      return;
    }
    try {
      await A.signInWithPopup(auth, new A.GoogleAuthProvider());
    } catch (err) {
      if (!/popup-closed-by-user|cancelled-popup-request/.test(err.code || '')) {
        alert('登入失敗：' + (err.code || err.message));
      }
    }
  });

  A.onAuthStateChanged(auth, u => {
    if (unsubscribe) { unsubscribe(); unsubscribe = null; }
    clearTimeout(timer);
    user = u;
    if (!u) { btn.textContent = '登入同步'; show(''); return; }
    btn.textContent = '登出同步';
    show(`已登入 ${u.email}，讀取雲端資料中…`);

    let first = true;
    unsubscribe = F.onSnapshot(ref(), snap => {
      if (snap.metadata.hasPendingWrites) return; // 自己剛寫出去的，不用處理
      const isFirst = first;
      first = false;
      let known = false;
      try {
        known = localStorage.getItem(UID_KEY) === u.uid;
        localStorage.setItem(UID_KEY, u.uid);
      } catch { /* 無法記錄時當成新裝置 */ }

      const remote = snap.exists() ? snap.data() : null;
      const local = App.state;
      if (!remote) { if (App.hasContent()) push(); else show(`已登入 ${u.email}`); return; }
      if (remote.updatedAt === local.updatedAt) { show(`已同步到雲端（${u.email}）`); return; }

      let useRemote;
      if (isFirst && !known) {
        // 這台裝置第一次用這個帳號同步：本機有資料就問，沒有就直接拿雲端的
        useRemote = !App.hasContent() || confirm(
          '雲端已經有這個帳號的資料。\n\n按「確定」：用雲端資料取代這台裝置上的資料\n按「取消」：用這台裝置的資料覆蓋雲端');
        if (!useRemote) { App.touch(); return; } // 更新修改時間後上傳，讓其他裝置跟著換
      } else {
        useRemote = (remote.updatedAt || '') > (local.updatedAt || '');
      }

      if (useRemote) {
        try {
          App.adopt(JSON.parse(remote.json));
          show(`已同步到雲端（${u.email}）`);
        } catch (err) {
          console.error(err);
          show('雲端資料格式有問題，沒有套用。');
        }
      } else {
        push();
      }
    }, err => {
      console.error(err);
      show('讀取雲端資料失敗，目前只存在這台裝置。');
    });
  });
}
