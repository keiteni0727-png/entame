/* テスト環境だけで試す改修（本番の関数を上書きして試す）
   改修案（2026-12-10〜）：作品の詳細で、下にスクロールしても上（ポスター・タイトル・配信ボタン・4つのタブ）を残す。
   中身（作品情報・話数・主題歌・シリーズ）だけが流れる。見た目は lib-plus.css。
   上の部分の高さを --dth に入れて、タブをその真下に止める（YouTube の詳細は前のまま） */
const _syncDhhT = syncDhh;
syncDhh = function () {
  _syncDhhT();
  const sh = $("#layer .sheet"),
    hx = sh && sh.querySelector(".dhx:not(.yhx)");
  if (!hx) return;
  /* 上の部分がもともとある高さ（スクロールしていないときの位置）で止める */
  if (!sh.scrollTop) sh.style.setProperty("--dtx", Math.round(hx.getBoundingClientRect().top - sh.getBoundingClientRect().top - sh.clientTop) + "px");
  sh.style.setProperty("--dth", hx.offsetHeight + "px");
};

/* ===== 修正案：押したあと画面が動く（上のほうへ飛ぶ）のを直す =====
   一覧を描き直すとき（見出しの開閉・シリーズを開く・すべて開く／閉じるなど）、押したものが画面の同じ位置に残るようにする。
   iPhone の Safari は描き直したときに位置を合わせてくれないので、ここで合わせる */
const ancKey = el => {
  const a = [...el.attributes].filter(x => x.name.startsWith("data-") && x.name !== "data-iv");
  return a.length ? "#main " + el.tagName.toLowerCase() + a.map(x => `[${x.name}="${CSS.escape(x.value)}"]`).join("") : "";
};
let anc = null;
/* ほかの「押したとき」の処理より先に覚える（window で先に受ける） */
addEventListener(
  "click",
  e => {
    const el = e.target.closest && e.target.closest("#main button, #main a, #main [data-id]");
    const k = el && ancKey(el);
    anc = k ? { k, top: el.getBoundingClientRect().top, t: Date.now() } : null;
  },
  true,
);
const ancFix = a => {
  if (U.lockY !== null) return;
  /* 同じ印のものが隠れた場所（スマホで隠している PC の表など）にもあるので、見えているものを使う */
  const el = [...document.querySelectorAll(a.k)].find(e => e.getClientRects().length);
  if (!el) return;
  const d = el.getBoundingClientRect().top - a.top;
  if (Math.abs(d) > 1) scrollTo(0, Math.max(0, scrollY + d));
};
const _renderA = render;
render = function (...x) {
  const a = anc && Date.now() - anc.t < 1500 ? anc : null;
  const r = _renderA.apply(this, x);
  if (a) {
    ancFix(a);
    requestAnimationFrame(() => ancFix(a));
  }
  return r;
};
