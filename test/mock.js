/* テスト環境専用：Firebase を使わず、仮の作品データ（約1700件）で動かす */
(function () {
  const SER = [
    ["鬼滅の刃", [["竈門炭治郎 立志編", "tv", "2019-04-06", "視聴済み"], ["無限列車編", "movie", "2020-10-16", "視聴済み"], ["遊郭編", "tv", "2021-12-05", "視聴済み"], ["刀鍛冶の里編", "tv", "2023-04-09", "視聴済み"], ["柱稽古編", "tv", "2024-05-12", "視聴中"], ["無限城編 第一章", "movie", "2025-07-18", "次に見る"]]],
    ["葬送のフリーレン", [["葬送のフリーレン", "tv", "2023-09-29", "視聴済み"], ["葬送のフリーレン 第2期", "tv", "2026-10-03", "視聴中"]]],
    ["呪術廻戦", [["呪術廻戦", "tv", "2020-10-03", "視聴済み"], ["劇場版 呪術廻戦 0", "movie", "2021-12-24", "視聴済み"], ["呪術廻戦 懐玉・玉折／渋谷事変", "tv", "2023-07-06", "視聴済み"], ["呪術廻戦 死滅回游 前編", "tv", "2026-01-08", "次に見る"]]],
    ["SPY×FAMILY", [["SPY×FAMILY", "tv", "2022-04-09", "視聴済み"], ["劇場版 SPY×FAMILY CODE: White", "movie", "2023-12-22", "視聴済み"], ["SPY×FAMILY Season 2", "tv", "2023-10-07", "視聴済み"], ["SPY×FAMILY Season 3", "tv", "2025-10-04", "次に見る"]]],
    ["僕のヒーローアカデミア", [["僕のヒーローアカデミア", "tv", "2016-04-03", "視聴済み"], ["第2期", "tv", "2017-04-01", "視聴済み"], ["第3期", "tv", "2018-04-07", "視聴済み"], ["第4期", "tv", "2019-10-12", "視聴済み"], ["第5期", "tv", "2021-03-27", "視聴済み"], ["第6期", "tv", "2022-10-01", "次に見る"], ["第7期", "tv", "2024-05-04", "未視聴"], ["FINAL SEASON", "tv", "2025-10-04", "未視聴"]]],
    ["薬屋のひとりごと", [["薬屋のひとりごと", "tv", "2023-10-22", "視聴済み"], ["薬屋のひとりごと 第2期", "tv", "2025-01-10", "視聴中"]]],
    ["ダンダダン", [["ダンダダン", "tv", "2024-10-04", "視聴済み"], ["ダンダダン 第2期", "tv", "2025-07-04", "未視聴"]]],
    ["進撃の巨人", [["進撃の巨人", "tv", "2013-04-07", "視聴済み"], ["Season 2", "tv", "2017-04-01", "視聴済み"], ["Season 3", "tv", "2018-07-23", "視聴済み"], ["The Final Season", "tv", "2020-12-07", "視聴済み"], ["完結編", "sp", "2023-03-04", "次に見る"]]],
    ["推しの子", [["【推しの子】", "tv", "2023-04-12", "視聴済み"], ["【推しの子】 第2期", "tv", "2024-07-03", "視聴済み"], ["【推しの子】 第3期", "tv", "2026-01-14", "視聴中"]]],
    ["チェンソーマン", [["チェンソーマン", "tv", "2022-10-11", "視聴済み"], ["劇場版 チェンソーマン レゼ篇", "movie", "2025-09-19", "次に見る"]]],
    ["ONE PIECE", [["ONE PIECE", "tv", "1999-10-20", "視聴中"], ["ONE PIECE FILM RED", "movie", "2022-08-06", "視聴済み"], ["ONE PIECE FILM GOLD", "movie", "2016-07-23", "視聴済み"]]],
    ["名探偵コナン", [["名探偵コナン", "tv", "1996-01-08", "視聴中"], ["黒鉄の魚影", "movie", "2023-04-14", "視聴済み"], ["100万ドルの五稜星", "movie", "2024-04-12", "視聴済み"], ["隻眼の残像", "movie", "2025-04-18", "次に見る"]]],
    ["ブルーロック", [["ブルーロック", "tv", "2022-10-09", "視聴済み"], ["ブルーロック VS. U-20 JAPAN", "tv", "2024-10-05", "未視聴"]]],
    ["怪獣8号", [["怪獣8号", "tv", "2024-04-13", "視聴済み"], ["怪獣8号 第2期", "tv", "2025-07-19", "次に見る"]]],
    ["ダンジョン飯", [["ダンジョン飯", "tv", "2024-01-04", "視聴済み"], ["ダンジョン飯 第2期", "tv", "2026-10-09", "視聴中"]]],
  ];
  const SOLO = [
    ["タコピーの原罪", "stream", "2025-06-28", "次に見る"], ["光が死んだ夏", "tv", "2025-07-05", "未視聴"], ["メダリスト", "tv", "2025-01-05", "次に見る"],
    ["負けヒロインが多すぎる！", "tv", "2024-07-13", "未視聴"], ["ガールズバンドクライ", "tv", "2024-04-05", "次に見る"], ["ルックバック", "movie", "2024-06-28", "次に見る"],
    ["アポカリプスホテル", "tv", "2025-04-08", "未視聴"], ["ある魔女が死ぬまで", "tv", "2025-04-01", "未視聴"], ["サカモトデイズ", "tv", "2025-01-11", "視聴中"],
    ["ウィッチウォッチ", "tv", "2025-04-06", "視聴中"], ["小市民シリーズ", "tv", "2024-07-06", "未視聴"], ["来世は他人がいい", "tv", "2024-10-07", "未視聴"],
  ];
  const VODS2 = [["Netflix"], ["U-NEXT"], ["Prime Video"], ["dアニメストア"], ["ABEMA"], ["Netflix", "U-NEXT"]];
  const cour = d => {
    const y = d.slice(0, 4), m = +d.slice(5, 7);
    return y + ["冬", "冬", "冬", "春", "春", "春", "夏", "夏", "夏", "秋", "秋", "秋"][m - 1];
  };
  const o = {};
  let n = 0;
  const add = (t, series, media, from, s) => {
    n++;
    const id = "m" + String(n).padStart(4, "0");
    o[id] = { t, k: "a", series, s, from, media, cours: media === "tv" || media === "stream" ? [cour(from)] : [], vods: VODS2[n % VODS2.length], o: n, img: "mock" };
  };
  SER.forEach(([name, ws]) => ws.forEach(([t, m, d, s]) => add(t.startsWith(name) || /^【/.test(t) || /劇場版/.test(t) ? t : name + " " + t, name, m, d, s)));
  SOLO.forEach(([t, m, d, s]) => add(t, "", m, d, s));
  /* 最近の作品（見ている途中・これから） */
  const C = ["ひかり", "ソラ", "ミライ", "アオハル", "ホシゾラ", "ツキヨミ", "カゼマチ", "ハナビ", "ユメミ", "シズク", "アカネ", "コハク"], D = ["探偵団", "ダイアリー", "レコード", "ブレイブ", "ガーデン", "スクール", "ジャーニー", "ファミリー", "クエスト", "ステージ", "カフェ", "ロード"];
  const STS = ["未視聴", "未視聴", "次に見る", "未視聴", "視聴済み", "次に見る", "未視聴", "視聴中", "視聴済み", "未視聴"];
  for (let j = 0; j < 150; j++) {
    const y = 2024 + (j % 3), m = 1 + ((j * 5) % 12);
    if (y === 2026 && m > 12) continue;
    const base = C[j % 12] + D[Math.floor(j / 12) % 12];
    const ser = j % 4 === 0 ? base : "";
    const parts = ser ? 2 + (j % 3) : 1;
    for (let q = 0; q < parts; q++) {
      const yy = y - (parts - 1 - q);
      add(base + (q ? " 第" + (q + 1) + "期" : ""), ser, "tv", `${yy}-${String(m).padStart(2, "0")}-0${1 + (j % 8)}`, q < parts - 1 ? "視聴済み" : STS[j % STS.length]);
    }
  }
  /* 残りは過去に見た作品（視聴済み中心） */
  const A = ["蒼", "星", "月", "風", "花", "空", "海", "夜", "光", "夢", "雪", "炎"], B = ["の旋律", "の騎士", "物語", "の記憶", "学園", "戦記", "日和", "の彼方", "ノート", "クロニクル"];
  let k = 0;
  while (n < 1702) {
    k++;
    const y = 2000 + (k % 26), m = 1 + ((k * 7) % 12);
    const t = A[k % A.length] + B[(k >> 2) % B.length] + (k > 120 ? " " + Math.ceil(k / 120) : "");
    const s = k % 37 === 0 ? "見ない" : k % 53 === 0 ? "未視聴" : "視聴済み";
    add(t, "", k % 9 === 0 ? "movie" : "tv", `${y}-${String(m).padStart(2, "0")}-${String(1 + (k % 27)).padStart(2, "0")}`, s);
  }
  window.MOCK_OVER = o;
})();

/* データの読み込み先（順番に試す）
   1. URL に ?mock … 仮データ
   2. test/local-data.json … バックアップのファイル（Claude の作業環境だけ。リポジトリには入れない）
   3. 本番の保存先（Firebase）を「読むだけ」で読む。Googleでログイン（本番と同じアカウント）。書く処理はどこにもない
   4. ログインしない・読めないときは、端末に残っている本番の控え → なければ仮データ */
let TEST_SRC = "mock";
let testRead = null; // 本番の保存先から1件読む（読むだけ）
const testBox = html => {
  let el = document.getElementById("testLogin");
  if (!html) return el && el.remove();
  if (!el) {
    el = document.createElement("div");
    el.id = "testLogin";
    document.body.appendChild(el);
  }
  el.innerHTML = html;
};
async function testFirebase() {
  const base = `https://www.gstatic.com/firebasejs/${U.FB_VER}/`;
  const [A, Au, F] = await Promise.all([import(base + "firebase-app.js"), import(base + "firebase-auth.js"), import(base + "firebase-firestore.js")]);
  const app = A.initializeApp(U.app.fb);
  const auth = Au.getAuth(app);
  await Au.setPersistence(auth, Au.browserLocalPersistence).catch(() => {});
  await Au.getRedirectResult(auth).catch(() => {});
  let user = await new Promise(res => {
    const off = Au.onAuthStateChanged(auth, u => {
      off();
      res(u);
    });
  });
  if (!user) {
    user = await new Promise(res => {
      testBox(`<div class="tl-card"><b>テスト環境</b><p>本番のデータを<strong>読むだけ</strong>で表示します（テスト環境から本番に書き込むことはありません）。</p><button type="button" class="tl-btn pri" data-tlgo="1">本番データで見る（Googleでログイン）</button><button type="button" class="tl-btn" data-tlmock="1">仮データで見る</button><p class="tl-err" id="tlErr"></p></div>`);
      document.getElementById("testLogin").addEventListener("click", async e => {
        if (e.target.closest("[data-tlmock]")) return res(null);
        if (!e.target.closest("[data-tlgo]")) return;
        const pv = new Au.GoogleAuthProvider();
        try {
          res((await Au.signInWithPopup(auth, pv)).user);
        } catch (err) {
          if (err && /popup-blocked|operation-not-supported/.test(err.code || "")) return Au.signInWithRedirect(auth, pv);
          document.getElementById("tlErr").textContent = `ログインできませんでした（${(err && err.code) || "error"}）`;
        }
      });
    });
    testBox("");
    if (!user) return null;
  }
  testBox(`<div class="tl-card"><b>本番データを読み込み中…</b></div>`);
  const fs = F.initializeFirestore(app, { ignoreUndefinedProperties: true }); // 端末に控えを作らない（メモリだけ）
  const root = U.app.root ? U.app.root(user.uid) : `users/${user.uid}`;
  const all = async name => {
    const q = await F.getDocs(F.collection(fs, `${root}/${name}`));
    const o = {};
    q.docs.forEach(d => {
      const { _u, ...x } = d.data();
      o[d.id] = x;
    });
    return o;
  };
  const [titles, progress, yt, m] = await Promise.all([all("titles"), all("progress"), all("yt"), all("master")]);
  testRead = async path => {
    const d = await F.getDoc(F.doc(fs, `${root}/${path}`));
    return { id: d.id, exists: d.exists(), data: () => d.data() };
  };
  testBox("");
  return { titles, progress, yt, master: m.all || {} };
}
async function testLoadReal() {
  if (/[?&]mock\b/.test(location.search)) return null;
  try {
    const r = await fetch("test/local-data.json", { cache: "no-store" });
    if (r.ok) {
      const j = await r.json();
      if (j && j.data && j.data.titles) return { titles: j.data.titles, progress: j.data.progress || {}, yt: j.data.yt || {}, master: (j.data.master && j.data.master.all) || {} };
    }
  } catch (_) {}
  try {
    const f = await testFirebase();
    if (f) return f;
  } catch (e) {
    testBox("");
    toast(`本番データを読めませんでした（${(e && (e.code || e.message)) || "error"}）。端末の控えか仮データで表示します`);
  }
  try {
    const c = await caches.open(DS_CACHE);
    const ks = (await c.keys()).filter(k => k.url.includes("/__data/"));
    for (const k of ks) {
      const j = await (await c.match(k)).json();
      const cols = j && j.v === 1 && j.cols;
      if (cols && cols.titles && Object.keys(cols.titles.raw || {}).length)
        return { titles: cols.titles.raw, progress: (cols.progress && cols.progress.raw) || {}, yt: (cols.yt && cols.yt.raw) || {}, master: {} };
    }
  } catch (_) {}
  return null;
}
/* 保存先の代わり：書くときは何もしない（本番のデータには絶対に書かない）。読むのは画像（imgs・imgl）だけ本番から */
const TEST_DB = (() => {
  const none = async () => ({ id: "", exists: false, data: () => undefined });
  const ok = () => Promise.resolve();
  const off = () => () => {};
  const doc = path => ({ id: "", get: () => (testRead && /^img[sl]\//.test(path || "") ? testRead(path).catch(none) : none()), set: ok, update: ok, delete: ok, onSnapshot: off });
  return { doc, setMany: ok, collection: name => ({ doc: id => doc(`${name}/${id}`), getAll: async () => ({ docs: [], fromCache: true }), watch: off, onSnapshot: off }) };
})();
initStore = async function () {
  const real = await testLoadReal();
  let local = {};
  try {
    local = JSON.parse(localStorage.getItem("test:master") || "{}");
  } catch (_) {}
  if (real) {
    TEST_SRC = "real";
    over = real.titles;
    prog = real.progress;
    ytOver = real.yt;
    master = { ...real.master, ...local };
    db = TEST_DB; // 画像は端末の控えから読む（控えにない画像は出ない）
  } else {
    over = window.MOCK_OVER;
    prog = {};
    master = local;
    imgTag = mockImgTag;
    missBadge = () => "";
  }
  document.documentElement.dataset.td = TEST_SRC;
  syncOk.titles = syncOk.progress = true;
  loaded = true;
  rebuild();
  if (typeof ytRebuild === "function") ytRebuild();
  state.mode = "a";
  Object.assign(state, FEMPTY);
  render();
};

/* 仮のポスター画像（色と形だけ） */
const mockPoster = id => {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 360;
  const h2 = (h + 40) % 360;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 284"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(${h},70%,62%)"/><stop offset="1" stop-color="hsl(${h2},60%,32%)"/></linearGradient></defs><rect width="200" height="284" fill="url(#g)"/><circle cx="${60 + (h % 80)}" cy="${80 + (h % 60)}" r="${40 + (h % 30)}" fill="hsla(${(h + 180) % 360},80%,85%,.55)"/><path d="M0 ${200 + (h % 40)} Q100 ${150 + (h % 50)} 200 ${210 - (h % 30)} V284 H0Z" fill="hsla(${h2},50%,18%,.6)"/></svg>`;
  return "data:image/svg+xml," + encodeURIComponent(svg);
};
const mockImgTag = function (it, sz, cls) {
  return `<img class="${cls}" alt="" data-ok="1" src="${mockPoster(it.id)}">`;
};
/* 保存はこの端末の中だけ（テスト環境） */
saveMaster = async function () {
  try {
    localStorage.setItem("test:master", JSON.stringify(master));
  } catch (_) {}
};
