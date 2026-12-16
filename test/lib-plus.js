/* テスト環境だけで試す改修（本番の関数を上書きして試す） */

/* 試し中（2026-12-16）：右上の札（放送形態・投稿者・来クールの登録済）を画像の枠の外（カードの直下）へ移す。
   画像の枠ははみ出しを切るので、中にあると NEXT／ON AIR のように角からはみ出せないため。見た目の位置は lib-plus.css */
(() => {
  const lift = root => root.querySelectorAll && root.querySelectorAll(".pcell>.pimg>.ptr, .ncg-p>.pimg>.ptr").forEach(t => t.parentElement.before(t));
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => n.nodeType === 1 && (n.matches(".pimg>.ptr") ? n.parentElement.before(n) : lift(n))))).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener("DOMContentLoaded", () => lift(document));
})();
