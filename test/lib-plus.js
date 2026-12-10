/* テスト環境だけで試す改修（本番の関数を上書きして試す）
   改修案（2026-12-10〜）：スマホの今週の番組表を、1画面にもっと入るように（案A・案B を見比べる。上の「見た目」で切りかえ） */
const WV_K = "adb.v3.wv";
let wv = ls.get(WV_K) || "a";
const wvSet = v => {
  wv = v;
  ls.set(WV_K, v);
  document.documentElement.dataset.wv = v;
};
wvSet(wv);
const _renderWeekT = renderWeek;
renderWeek = function () {
  const h = _renderWeekT();
  if (wkx.cour === "next") return h;
  const seg = [["now", "今"], ["a", "案A"], ["b", "案B"]].map(([v, t]) => `<button type="button" data-wv="${v}" aria-pressed="${wv === v}">${t}</button>`).join("");
  return h.replace('<section class="wday">', `<div class="wv-sw"><span>見た目（テスト）</span>${seg}</div><section class="wday">`);
};
CLICK_HANDLERS.unshift(e => {
  const el = e.target.closest("button[data-wv]");
  if (!el) return false;
  wvSet(el.dataset.wv);
  render();
  return true;
});
/* 案A・案B：「見た」ボタンは「✓ 4話」と短く（タイトルの幅を空ける） */
const _weekCardT = weekCard;
weekCard = function (...a) {
  const h = _weekCardT.apply(this, a);
  return wv === "now" ? h : h.replace(/(class="u-btn pri wc-tick" data-tick="[^"]*"[^>]*>[\s\S]*?)を見た<\/button>/, "$1</button>");
};
