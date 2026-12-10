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
if (/[?&]db28\b/.test(location.search)) document.documentElement.classList.add("db28");
