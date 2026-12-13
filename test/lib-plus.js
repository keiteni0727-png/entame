/* テスト環境だけで試す改修（本番の関数を上書きして試す）。
   いまは「話のチェックのちらつき調べ」だけ：作品の詳細で話の丸を押すと、そのあと1.5秒の間に画面のどこが書き換わったかを左下の箱に出す */
(function () {
  let box = null,
    log = null,
    n = 0;
  const show = () => {
    if (!box) {
      box = document.createElement("pre");
      box.style.cssText = "position:fixed;left:6px;bottom:6px;z-index:9999;max-width:min(94vw,420px);max-height:45vh;overflow:auto;margin:0;padding:6px 8px;font:10px/1.35 monospace;white-space:pre-wrap;background:rgba(0,0,0,.85);color:#7f7;border-radius:6px;pointer-events:none";
      document.body.append(box);
    }
    box.textContent = log.join("\n");
  };
  const name = x => (x.nodeType === 1 ? x.tagName.toLowerCase() + (x.id ? "#" + x.id : "") + (typeof x.className === "string" && x.className ? "." + x.className.trim().split(/\s+/).slice(0, 2).join(".") : "") : "#text");
  const t0 = () => Math.round(performance.now() - start);
  let start = 0,
    mo = null,
    timer = 0;
  /* 呼ばれた処理も数える */
  const wrap = fn => {
    const f = window[fn];
    if (typeof f !== "function") return;
    window[fn] = function () {
      if (log) log.push(`${t0()}ms 呼ばれた: ${fn}`);
      return f.apply(this, arguments);
    };
  };
  addEventListener("load", () => ["refreshSheet", "render", "renderSoon", "openDetail", "fitTitle", "syncDhh"].forEach(wrap));
  document.addEventListener(
    "click",
    e => {
      const b = e.target.closest && e.target.closest("#sheetIn [data-ep]");
      if (!b) return;
      n++;
      clearTimeout(timer);
      if (mo) mo.disconnect();
      start = performance.now();
      const sh = document.querySelector("#layer .sheet");
      log = [`■ ${n}回目のチェック（${b.getAttribute("aria-label") || ""}） 画面の上からの位置 ${sh ? sh.scrollTop : "-"}`];
      const seen = new Map();
      mo = new MutationObserver(l =>
        l.forEach(r => {
          const k = r.type === "attributes" ? `属性 ${name(r.target)} ${r.attributeName}` : `中身 ${name(r.target)} +${r.addedNodes.length}/-${r.removedNodes.length}`;
          if (seen.has(k)) return seen.set(k, seen.get(k) + 1);
          seen.set(k, 1);
          log.push(`${t0()}ms ${k}`);
        }),
      );
      mo.observe(document.documentElement, { subtree: true, childList: true, attributes: true });
      const sc = () => log && log.push(`${t0()}ms スクロール ${sh.scrollTop}`);
      if (sh) sh.addEventListener("scroll", sc, { passive: true });
      timer = setTimeout(() => {
        mo.disconnect();
        if (sh) sh.removeEventListener("scroll", sc);
        seen.forEach((v, k) => v > 1 && log.push(`（${k} ×${v}）`));
        show();
      }, 1500);
    },
    true,
  );
})();
