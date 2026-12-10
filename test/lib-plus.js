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

/* グリッドの大きさを3つに（大＝前のふつう m／中＝前の小さめ s／小 xs を新しく） */
GSZ.push("xs");
GSZ_L.m = "大"; GSZ_L.s = "中"; GSZ_L.xs = "小";
gszApply();
VM_IC.xs = '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">' + [4, 8.5, 13, 17.5].map(y => [4, 8.5, 13, 17.5].map(x => `<rect x="${x}" y="${y}" width="3" height="3" rx=".7"/>`).join("")).join("") + "</svg>";
VM_LAB["グリッド（ふつう）"] = ["大", VM_IC.m];
VM_LAB["グリッド（小さめ）"] = ["中", VM_IC.s];
VM_LAB["グリッド（小）"] = ["小", VM_IC.xs];
const _vmenuPlaceG = vmenuPlace;
vmenuPlace = function (body) {
  const vt = /<span class="vtog" data-attr="([^"]+)" data-cur="([^"]+)"><\/span>/.exec(body);
  let r = _vmenuPlaceG.call(this, body);
  if (!vt) return r;
  const [, a, cur] = vt, on = cur === "grid" && gsz() === "xs";
  const xs = `<button type="button" class="vm-row${on ? " on" : ""}" role="menuitemradio" aria-checked="${on}" ${a}="grid" data-gsz="xs"><span>グリッド（小）</span>${on ? VM_CHECK : ""}</button>`;
  return r.replace(/(<button type="button" class="vm-row[^"]*" role="menuitemradio" aria-checked="[^"]*" [^>]*data-gsz="s"><span>[^<]*<\/span>(?:<svg[\s\S]*?<\/svg>)?<\/button>)/, "$1" + xs);
};
const _lhTopHtmlG = lhTopHtml;
lhTopHtml = function (...x) {
  const gs = gsz(), nx = { m: "s", s: "xs", xs: "m" }[gs] || "m";
  return _lhTopHtmlG.apply(this, x).replace(/(<button type="button" class="vsg on" [^>]*="grid") data-gsz="[^"]*"([^>]*)aria-label="[^"]*" title="[^"]*">[\s\S]*?<\/svg>/, (m, p1, p2) => {
    const lab = `グリッド（${GSZ_L[gs]}・押すと${GSZ_L[nx]}）`;
    return `${p1} data-gsz="${nx}"${p2}aria-label="${lab}" title="${lab}">${VM_IC[gs] || VM_IC.m}`;
  });
};

/* 上に残す部分：本当に上に止まっているときだけ、上側を背景で塗る（止まる前は上の見出し「今夜の番組表」などを隠さない） */
const stkOn = () => {
  const el = [...document.querySelectorAll(STK_SEL)].find(e => e.offsetHeight && getComputedStyle(e).position === "sticky");
  let on = false;
  if (el) { const t = parseFloat(getComputedStyle(el).top) || 0; on = el.getBoundingClientRect().top <= t + 0.5 && scrollY > 0; }
  document.documentElement.classList.toggle("stk-on", on);
};
addEventListener("scroll", stkOn, { passive: true });
addEventListener("resize", stkOn);
new MutationObserver(() => requestAnimationFrame(stkOn)).observe(document.getElementById("main") || document.body, { childList: true, subtree: true });
