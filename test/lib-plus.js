/* テスト環境だけで試す改修（本番の関数を上書きして試す）。2026-12-12〜：レビューの 2〜12（くわしくは test/README.md） */


/* ライブラリを軽く：シリーズの作品数を1回の表示で1回だけ数える（今は作品ごとに全作品を数え直していて、映画タブで0.7秒かかる） */
let serNMap = null;
const serN = name => {
  if (!serNMap) { serNMap = new Map(); items.forEach(i => { if (i.series && ofKind(i)) serNMap.set(i.series, (serNMap.get(i.series) || 0) + 1); }); }
  return serNMap.get(name) || 0;
};
(0, eval)("groupedHtml = " + groupedHtml.toString().replace("serAll(i.series).length < 2", "serN(i.series) < 2"));
const _grpH = groupedHtml;
groupedHtml = function (...x) { serNMap = null; try { return _grpH.apply(this, x); } finally { serNMap = null; } };

/* 新しい版のお知らせ：アプリに戻ってきたとき（5分に1回まで）入口のページを確かめ、読み込んでいるファイルの版が変わっていたら下に出す。
   押したときだけ読み込み直す（勝手には読み込み直さない） */
const verSig = html => [...html.matchAll(/(?:src|href)=["']([^"':]+?\.(?:js|css))\?(?:[^"']*&)?v=([^"'&]+)/g)].map(m => m[1] + "@" + m[2]).sort().join("|");
const verNow = () => verSig([...document.querySelectorAll("script[src],link[href]")].map(e => `src="${e.getAttribute("src") || e.getAttribute("href")}"`).join(" "));
let verLast = Date.now();
function updShow() {
  if (document.querySelector(".upd-bar")) return;
  const el = document.createElement("div");
  el.className = "upd-bar";
  el.setAttribute("role", "status");
  el.innerHTML = '<span>新しい版があります</span><button type="button" data-upd="go">更新する</button><button type="button" class="upd-x" data-upd="x" aria-label="閉じる">×</button>';
  document.body.appendChild(el);
}
function updCheck(force) {
  if (!force && Date.now() - verLast < 5 * 60e3) return;
  verLast = Date.now();
  const sig = verNow();
  if (!sig) return;
  fetch(location.pathname, { cache: "no-store", credentials: "same-origin" })
    .then(r => (r.ok ? r.text() : ""))
    .then(t => { const s = t && verSig(t); if (s && s !== sig) updShow(); })
    .catch(() => {});
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") updCheck(); });
document.addEventListener("click", e => {
  const b = e.target.closest("[data-upd]");
  if (!b) return;
  if (b.dataset.upd === "x") return b.closest(".upd-bar").remove();
  b.disabled = true;
  b.textContent = "読み込み中…";
  const go = () => location.reload();
  navigator.serviceWorker && navigator.serviceWorker.getRegistration ? navigator.serviceWorker.getRegistration().then(r => r && r.update()).catch(() => {}).then(go) : go();
});

/* AniList につながらないとき：「読み込み中…」のままにせず、つながらなかったことと「もう一度」を出す（来クール・おすすめ） */
const _fetchAL = fetch;
fetch = function (u, o) {
  /* AniList が返事をしないときは 15秒であきらめる（ずっと待たない） */
  if (String(u).startsWith("https://graphql.anilist.co") && !(o && o.signal) && typeof AbortController === "function") {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), 15e3);
    return _fetchAL(u, { ...o, signal: ac.signal }).finally(() => clearTimeout(t));
  }
  return _fetchAL.apply(this, arguments);
};
const alFailing = () => !alFeed && !alFeedBusy && !!alFeedFail;
const alFailHtml = () => `<div class="al-fail" role="status"><p><b>AniListにつながりませんでした</b><small>電波の良いところで、もう一度ためしてください</small></p><button type="button" class="u-btn sm" data-alretry>もう一度</button></div>`;
const _renderNextCourF = renderNextCour;
renderNextCour = function () {
  const h = _renderNextCourF.apply(this, arguments);
  return alFailing() ? h.replace(`<p class="empty">AniListから来クールの番組を読み込み中…</p>`, alFailHtml()) : h;
};
const _renderRcF = renderRc;
renderRc = function () {
  const h = _renderRcF.apply(this, arguments);
  return alFailing() ? h.replace(`<p class="alx-msg">AniListから読み込み中…</p>`, alFailHtml()) : h;
};
const _alRefreshF = alRefresh;
alRefresh = async function () {
  const was = alFeedFail;
  const r = await _alRefreshF.apply(this, arguments);
  if (alFeedFail !== was && !alFeed && (rcOn() || (state.mode === "w" && wkx.cour === "next"))) render();
  return r;
};
document.addEventListener("click", e => {
  if (!e.target.closest("[data-alretry]")) return;
  alFeedFail = 0;
  render();
});

/* 画像のバックアップ：データのファイルとは別の1つのファイルに、大きい画像（詳細用）を全部書き出す。
   戻すときは大きい画像から一覧用の小さい画像も作り直す。今の作品の画像の版と同じものだけ戻す（あとで変えた画像は上書きしない） */
let bkImg = { busy: false, pend: null, msg: "" };
const bkImgKeys = () => [
  ...items.filter(i => i.img).map(i => [i.id, i.img]),
  ...Object.entries(ytOver || {}).filter(([, x]) => x && x.img && !x.deleted).map(([id, x]) => [YT_PRE + id, x.img]),
];
const blobToData = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
const bkImgSay = m => { bkImg.msg = m; const el = document.getElementById("bkImgMsg"); if (el) el.textContent = m; };
const bkMB = n => (n / 1048576).toFixed(n < 10485760 ? 1 : 0) + "MB";
const _backupHtmlI = backupHtml;
backupHtml = function () {
  const p = bkImg.pend, n = bkImgKeys().length;
  return _backupHtmlI.apply(this, arguments) + `<div class="bkbox bkdata bkimg"><div class="bkhd"><b>画像のバックアップ</b><span class="bkrow"><button type="button" class="u-btn sm" data-bkimg="out"${bkImg.busy ? " disabled" : ""}>画像を書き出す</button><label class="u-btn sm bkin${bkImg.busy ? " is-off" : ""}">画像を戻す<input type="file" id="bkImgFile" accept="application/json,.json" hidden${bkImg.busy ? " disabled" : ""}></label></span></div>
    <p class="hint">画像 ${n}枚を、データとは別のファイルに書き出します（大きいファイルになります）</p>
    ${p ? `<div class="bkconf"><p><b>${esc(p.name)}</b><br>画像 ${p.n}枚（このうち今の作品の画像と同じもの ${p.ok}枚を戻します）</p><div class="bkrow"><button type="button" class="u-btn sm" data-bkimg="cancel">やめる</button><button type="button" class="u-btn sm pri" data-bkimg="go">この画像で戻す</button></div></div>` : ""}
    <p class="hint bkimg-msg" id="bkImgMsg" role="status">${esc(bkImg.msg)}</p></div>`;
};
async function bkImgPool(list, n, f) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, list.length) }, async () => { while (i < list.length) await f(list[i++]); }));
}
async function bkImgOut() {
  if (bkImg.busy || !db) return;
  const keys = bkImgKeys();
  if (!keys.length) return toast("書き出す画像がありません");
  bkImg.busy = true;
  refreshSettings();
  const parts = [];
  let done = 0, miss = 0, size = 0;
  try {
    await bkImgPool(keys, 6, async ([k, v]) => {
      let d = "";
      const b = await imgDiskGet("l", k, v);
      if (b) d = await blobToData(b);
      else {
        const s = await db.doc(`imgl/${k}`).get().catch(() => null);
        const x = s && s.exists && s.data();
        if (x && x.d) d = x.d;
      }
      if (d) { const t = JSON.stringify(k) + ":" + JSON.stringify({ v, d }); size += t.length; parts.push(t); } else miss++;
      bkImgSay(`画像を集めています… ${++done}/${keys.length}`);
    });
    const body = [];
    parts.forEach((t, i) => body.push(i ? "," : "", t));
    const blob = new Blob([`{"app":"entame-img","v":1,"at":${JSON.stringify(new Date().toISOString())},"imgs":{`, ...body, "}}"], { type: "application/json" });
    const dt = new Date(), ymd = `${dt.getFullYear()}${String(dt.getMonth() + 1).padStart(2, "0")}${String(dt.getDate()).padStart(2, "0")}`;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `entame-images-${ymd}.json`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    bkImg.msg = `画像 ${parts.length}枚を書き出しました（${bkMB(blob.size)}）${miss ? `・読めなかった画像 ${miss}枚` : ""}`;
  } catch (e) {
    bkImg.msg = "";
    fail(e);
  } finally {
    bkImg.busy = false;
    refreshSettings();
  }
}
async function bkImgRead(file) {
  bkImgSay("ファイルを読み込んでいます…");
  try {
    const j = JSON.parse(await file.text());
    if (!j || j.app !== "entame-img" || !j.imgs || typeof j.imgs !== "object") throw new Error("形式が違います");
    const all = Object.entries(j.imgs).filter(([, x]) => x && x.d && x.v);
    const ok = all.filter(([k, x]) => { const o = imgObj(k); return o && o.img === x.v; });
    bkImg.pend = { name: file.name, n: all.length, ok: ok.length, list: ok };
    bkImg.msg = "";
  } catch (e) {
    bkImg.pend = null;
    bkImg.msg = "";
    toast("このファイルは読み込めませんでした（エンタメ管理の画像のバックアップではありません）");
  }
  refreshSettings();
}
const dataToImg = d => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error("画像を読み込めませんでした")); im.src = d; });
async function bkImgRestore() {
  const p = bkImg.pend;
  if (!p || !db || bkImg.busy) return;
  bkImg.pend = null;
  bkImg.busy = true;
  refreshSettings();
  let done = 0, bad = 0;
  try {
    await bkImgPool(p.list, 3, async ([k, x]) => {
      try {
        const small = shrink(await dataToImg(x.d), 360, 0.8, 60e3);
        await Promise.all([db.doc(`imgl/${k}`).set({ d: x.d, v: x.v }), db.doc(`imgs/${k}`).set({ d: small, v: x.v })]);
      } catch (e) {
        bad++;
      }
      bkImgSay(`画像を戻しています… ${++done}/${p.list.length}`);
    });
    bkImg.msg = `画像 ${done - bad}枚を戻しました${bad ? `・戻せなかった画像 ${bad}枚` : ""}`;
  } finally {
    bkImg.busy = false;
    refreshSettings();
  }
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-bkimg]");
  if (!b) return;
  const k = b.dataset.bkimg;
  if (k === "out") bkImgOut();
  else if (k === "go") bkImgRestore();
  else if (k === "cancel") { bkImg.pend = null; refreshSettings(); }
});
document.addEventListener("change", e => {
  if (e.target.id === "bkImgFile" && e.target.files[0]) bkImgRead(e.target.files[0]);
});

/* 来クール：番組表と同じく朝5時で日付を切りかえる（元日の0〜5時に、来クールが1つ先へ進んでしまっていた） */
ncCour = function () {
  const d = new Date(Date.now() + (540 - 300) * 60000),
    y = d.getUTCFullYear(),
    s = Math.floor(d.getUTCMonth() / 3);
  return s === 3 ? { y: y + 1, s: 0 } : { y, s: s + 1 };
};

/* 設定の「配信サイト」の一覧をなくす（配信サイトは配信URLから自動で決まるので、名前の変更・並べかえは使わない） */
{
  const i = MKEYS.findIndex(([k]) => k === "vods");
  if (i >= 0) MKEYS.splice(i, 1);
}

/* スマホの年表：横に並べるのは2本まで（3本だと1本の幅が細すぎて、題名が2文字ずつしか読めなかった）。3本目からは「＋N件」 */
(0, eval)("renderTimeline = " + renderTimeline.toString().replace("const cap = tlCap();", "const cap = pc ? tlCap() : 2;"));
