/* テスト環境だけで試す改修（本番の関数を上書きして試す）。いまは入っていない（2026-12-12 にレビューの 2〜12 を本番へ移した） */

/* 作品の詳細：上の部分（タイトル・ボタン・タブ）の後ろに、登録した画像をぼかして敷く（2案）。
   URL に ?dbg=a（シネマ）／?dbg=b（にじみ）／?dbg=off。選んだ案はこの端末に覚える（はじめは a） */
(() => {
  const K = "entame-test:dbg";
  const q = new URLSearchParams(location.search).get("dbg");
  if (q) try { localStorage.setItem(K, q); } catch (_) {}
  let v = q;
  try { v = v || localStorage.getItem(K); } catch (_) {}
  v = v || "a";
  if (v === "a" || v === "b") document.documentElement.classList.add("dbg-" + v);
})();
