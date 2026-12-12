/* テスト環境だけで試す改修（本番の関数を上書きして試す）。検証中：作品の詳細のぼかし背景（下） */

/* 作品の詳細：上の部分（タイトル・ボタン・タブ）の後ろの画像。
   URL に ?dbg=bn（AniList の横長バナーを上の帯に出す。ない作品はポスターを軽くぼかす）／?dbg=a（ぼかし 3px）／?dbg=b（ぼかし 6px）／?dbg=off。
   選んだ案はこの端末に覚える（はじめは bn） */
(() => {
  const K = "entame-test:dbg";
  const q = new URLSearchParams(location.search).get("dbg");
  if (q) try { localStorage.setItem(K, q); } catch (_) {}
  let v = q;
  try { v = v || localStorage.getItem(K); } catch (_) {}
  v = v || "bn";
  const r = document.documentElement;
  if (v === "bn") r.classList.add("dbg-bn", "dbg-a");
  else if (v === "a" || v === "b") r.classList.add("dbg-" + v);
})();

/* AniList のバナー（bannerImage）：作品を開いたときに1回だけ AniList に聞き、この端末に覚える（ない作品は "" を覚える） */
(() => {
  const K = "entame-test:bnr";
  let memo = {};
  try { memo = JSON.parse(localStorage.getItem(K)) || {}; } catch (_) {}
  const busy = new Set();
  async function load(id) {
    if (busy.has(id) || id in memo || typeof AL === "undefined") return;
    busy.add(id);
    try {
      const d = await AL.gql("query($id:Int){Media(id:$id){bannerImage}}", { id: +id });
      memo[id] = (d.Media && d.Media.bannerImage) || "";
      try { localStorage.setItem(K, JSON.stringify(memo)); } catch (_) {}
    } catch (e) {
      console.warn("AniList banner", e);
      return;
    } finally {
      busy.delete(id);
    }
    const it = openId && items.find(x => x.id === openId);
    if (it && it.al === id) refreshSheet();
  }
  globalThis.bnrOf = it => (it && it.al ? memo[it.al] : "") || "";
  const orig = renderDetail;
  renderDetail = function (it) {
    let h = orig(it);
    if (!document.documentElement.classList.contains("dbg-bn") || !it.al) return h;
    if (!(it.al in memo)) load(it.al);
    const u = bnrOf(it);
    if (!u) return h;
    const layer = `<div class="dbg bnr" aria-hidden="true"><img class="dbgi" alt="" decoding="async" src="${esc(u)}"></div>`;
    h = h.replace(/<div class="dbg" aria-hidden="true">[\s\S]*?<\/div>/, "");
    return h.replace('<div class="dtit dhx">', '<div class="dtit dhx has-bnr">' + layer);
  };
})();
