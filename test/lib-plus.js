/* テスト環境だけで試す改修（本番の関数を上書きして試す）
   改修案（2026-12-10〜）：下にスクロールしても、各画面の上の操作部分を固定する（見た目は lib-plus.css）
   ・番組表（今週）：曜日のタブ。PC は7列の表の曜日の見出し
   ・来クール：アニメ／ドラマの切り替えと曜日のタブ。PC は曜日の見出し
   ・ライブラリ（アニメ・ドラマ・映画・バラエティ・YouTube）・シリーズ・主題歌：上の「名前・件数・検索・表示」とタブ。グループの見出しはその下に
   ・次に見る：種類の切り替えと「今週見るだけ」
   ・おすすめ：続編・新シーズン／今期の話題作／名作の切り替え
   固定した部分の高さを --stk に入れて、グループの見出しをその真下に止める。少しでも下にスクロールしたら下に線を出す */
const STK_SEL = "main>.lhtop, main>.wtabs, main>.nx-bar, .rc-page>.rc-mode, .nc-ph>.nc-top";
function stkUpd() {
  const el = document.querySelector(STK_SEL);
  const h = el && getComputedStyle(el).position === "sticky" ? el.offsetHeight : 0;
  document.documentElement.style.setProperty("--stk", h + "px");
  document.documentElement.classList.toggle("stk-down", scrollY > 4);
}
/* 来クール（スマホ・iPad）：アニメ／ドラマの切り替えと曜日のタブを1つの箱にまとめて固定（PC の7列は元の場所のまま） */
const _renderWeekS = renderWeek;
renderWeek = function () {
  const h = _renderWeekS();
  if (wkx.cour !== "next") return h;
  const a = h.indexOf('<div class="nc-bar">'), b = h.indexOf('<p class="nc-note">');
  if (a < 0 || b < 0) return h;
  const bar = h.slice(a, b);
  return h.replace('<div class="nc-ph"><div class="wtabs nc-tabs"', `<div class="nc-ph"><div class="nc-top">${bar}<div class="wtabs nc-tabs"`).replace(/(<div class="nc-top">[\s\S]*?<div class="wtabs nc-tabs"[\s\S]*?<\/div>)/, "$1</div>");
};
addEventListener("scroll", () => document.documentElement.classList.toggle("stk-down", scrollY > 4), { passive: true });
addEventListener("resize", stkUpd);
new MutationObserver(() => requestAnimationFrame(stkUpd)).observe(document.getElementById("main") || document.body, { childList: true, subtree: true });
