/* ===================== コレクションの「年表」 =====================
   縦に年・クール（冬・春・夏・秋。上が古い）、横に列（PC：放送局ごと＋映画・配信・OVA／スマホ：TV・映画・配信・OVA）。
   作品は放送していたクールの分だけ縦に長いブロック。同じ列・同じ時期に重なった作品は列の中で横に並べ、
   収まらない分（1列に3本を超えた分）は「＋N件」にまとめて、押すとその時期の一覧を出す。
   ブロックの長さ：放送クールがあればつながっているクールごと（飛び飛びならブロックを分ける）→ なければ開始日〜終了日（なければ最後の話）。
   映画・OVA・TV SP は開始日のクールに1マス。時期が分からない作品は一番下の「時期不明」にまとめる */
const K_TL = "adb.v3.tl";
const tlUI = Object.assign({ k: "a", span: "2y" }, ls.get(K_TL) || {});
let tlJump = false; // 次に描いたとき、今のクールのあたりまでスクロールする
const tlSave = () => ls.set(K_TL, tlUI);
/* クールの番号（年×4＋季節）と、その逆 */
const tlIdx = c => (/^\d{4}/.test(c || "") && SEASONS.includes(c.slice(4)) ? +c.slice(0, 4) * 4 + SEASONS.indexOf(c.slice(4)) : -1);
const tlOfDate = d => tlIdx(courOfDate(d));
/* 種類：アニメ／ドラマ（ドラマは実写映画も） */
const tlKindOk = (i, k) => (k === "a" ? i.k === "a" : i.k === "d" || i.k === "f");
/* 作品の放送していた範囲 [[最初のクール, 最後のクール], …]。分からなければ [] */
function tlSpans(i) {
  const md = mediaOf(i).media;
  const eps = episodes(i).filter(e => e.t);
  const day = e => (e && jst(e.t) ? jst(e.t).day : "");
  const first = i.from || day(eps[0]);
  if (noSched(md)) {
    const c = tlOfDate(first);
    return c >= 0 ? [[c, c]] : [];
  }
  const cs = [...new Set(coursOf(i).map(tlIdx).filter(n => n >= 0))].sort((a, b) => a - b);
  if (cs.length) {
    const out = [];
    cs.forEach(n => (out.length && out[out.length - 1][1] === n - 1 ? (out[out.length - 1][1] = n) : out.push([n, n])));
    return out;
  }
  const a = tlOfDate(first);
  if (a < 0) return [];
  let b = tlOfDate(i.to || day(eps[eps.length - 1]) || first);
  /* 通年で終わっていない作品は今のクールまで */
  if (coursOf(i).includes(ALLYEAR) && !i.to) b = Math.max(b, tlIdx(nowCour()));
  return [[a, Math.max(a, b)]];
}
/* 放送局の短い名前（列の見出し・スマホのブロック） */
const TL_SHORT = { フジテレビ: "フジ", 日本テレビ: "日テレ", テレビ朝日: "テレ朝", テレビ東京: "テレ東", "TOKYO MX": "MX" };
const TL_MAIN = ["NHK", "日本テレビ", "TBS", "フジテレビ", "テレビ朝日", "テレビ東京", "TOKYO MX"];
const TL_OTHER = "その他局";
const TL_MEDIA_COL = { movie: "映画", stream: "配信", ova: "OVA" };
const tlShort = s => TL_SHORT[s] || s;
/* 作品の放送局（最初の1つ。BS・「その他」・なしは「その他局」） */
const tlSt = i => (st => (!st || st === "BS" || st === "その他" ? TL_OTHER : st))(mediaOf(i).stations[0]);
/* 期間の選択肢：直近2年・直近5年・年代ごと・全期間 */
function tlSpanOpts(minY, nowY) {
  const o = [
    ["2y", `直近2年（${nowY - 1}〜${nowY}）`],
    ["5y", `直近5年（${nowY - 4}〜${nowY}）`],
  ];
  for (let d = Math.floor(nowY / 10) * 10; d >= Math.floor(minY / 10) * 10; d -= 10) o.push([`d${d}`, `${d}年代`]);
  o.push(["all", "全期間"]);
  return o;
}
/* 横に並べる作品の数：PCは3本、スマホは2本まで（3本だと1本が細すぎて題名が読めない）。入りきらない分は「＋N件」 */
const tlCap = () => (IS_PC() ? 3 : 2);
function renderTimeline() {
  const pc = IS_PC();
  const now = tlIdx(nowCour()),
    nowY = Math.floor(now / 4);
  const all = items.filter(i => tlKindOk(i, tlUI.k));
  const blocks = [],
    unknown = [];
  all.forEach(i => {
    const sp = tlSpans(i);
    if (!sp.length) unknown.push(i);
    sp.forEach(([a, b]) => blocks.push({ i, a, b }));
  });
  const minY = blocks.length ? Math.floor(Math.min(...blocks.map(x => x.a)) / 4) : nowY;
  const opts = tlSpanOpts(minY, nowY);
  if (!opts.some(([v]) => v === tlUI.span)) tlUI.span = "2y";
  /* 表示する範囲（行）：期間の初め〜今のクール（来期以降の作品があればそこまで） */
  const sp = tlUI.span;
  const lo = sp === "all" ? minY * 4 : sp[0] === "d" ? Math.max(+sp.slice(1), minY) * 4 : (nowY - (sp === "2y" ? 1 : 4)) * 4;
  const capHi = sp[0] === "d" ? (+sp.slice(1) + 10) * 4 - 1 : Infinity;
  const vis = blocks.filter(x => x.b >= lo && x.a <= capHi);
  const hi = Math.min(capHi, Math.max(now, ...vis.map(x => x.a)));
  const shown = vis.filter(x => x.a <= hi).map(x => ({ ...x, a0: x.a, b0: x.b, a: Math.max(x.a, lo), b: Math.min(x.b, hi) }));
  const seg = [["a", "アニメ"], ["d", "ドラマ"]].map(([v, t]) => `<button type="button" data-tlk="${v}" aria-pressed="${tlUI.k === v}">${t}</button>`).join("");
  const sel = `<label class="nen-span"><select id="tlSpan" aria-label="表示する期間">${opts.map(([v, t]) => `<option value="${v}"${v === tlUI.span ? " selected" : ""}>${t}</option>`).join("")}</select></label>`;
  const bar = `<div class="nen-bar"><span class="nx-seg" role="group" aria-label="種類">${seg}</span>${blocks.length ? sel : ""}</div>`;
  const unk = unknown.length
    ? `<details class="nen-unk"><summary><b>時期不明</b><span>${unknown.length}件</span><small>開始日・放送クールを入れると年表に出ます</small></summary><div class="nen-ul">${unknown
        .sort((a, b) => String(a.t).localeCompare(String(b.t), "ja"))
        .map(i => `<button type="button" class="nen-li" data-id="${esc(i.id)}"><b>${esc(i.t || "（タイトルなし）")}</b><small>${esc([MEDIA_LAB[mediaOf(i).media], mediaOf(i).stations[0]].filter(Boolean).join("・"))}</small></button>`)
        .join("")}</div></details>`
    : "";
  if (!shown.length)
    return `${bar}<div class="nx-empty"><b>${blocks.length ? "この期間の作品はありません" : "まだ年表に出せる作品がありません"}</b><p>${blocks.length ? "期間を変えるとほかの年の作品が見られます。" : `${tlUI.k === "a" ? "アニメ" : "ドラマ"}の作品に開始日か放送クールを入れると、放送していた時期に並びます。`}</p></div>${unk}`;
  /* 列：PCは放送局ごと（3作品未満の局は「その他局」）＋映画・配信・OVA、スマホは TV・映画・配信・OVA */
  const stCnt = {};
  shown.forEach(x => {
    if (!TL_MEDIA_COL[mediaOf(x.i).media]) stCnt[tlSt(x.i)] = (stCnt[tlSt(x.i)] || 0) + 1;
  });
  const colOf = i => {
    const c = TL_MEDIA_COL[mediaOf(i).media];
    if (c) return c;
    if (!pc) return "TV";
    const st = tlSt(i);
    return st !== TL_OTHER && (stCnt[st] || 0) >= 3 ? st : TL_OTHER;
  };
  const order = pc ? [...TL_MAIN, ...M("stations").filter(s => !TL_MAIN.includes(s)), TL_OTHER, "映画", "配信", "OVA"] : ["TV", "映画", "配信", "OVA"];
  const cols = order.map(c => ({ c, l: shown.filter(x => colOf(x.i) === c).sort((p, q) => p.a - q.a || q.b - p.b) })).filter(x => x.l.length);
  const cap = tlCap();
  /* 列の中で重なる作品に横の位置（lane）を振る。つながって重なっている作品のまとまりごとに、並ぶ数（n）をそろえる */
  cols.forEach(col => {
    const ends = [];
    let grp = [],
      gEnd = -1;
    const close = () => grp.forEach(x => (x.n = Math.max(...grp.map(y => y.lane)) + 1));
    col.l.forEach(x => {
      if (x.a > gEnd) {
        close();
        grp = [];
        ends.length = 0;
      }
      let k = ends.findIndex(e => e < x.a);
      if (k < 0) k = ends.length;
      ends[k] = x.b;
      x.lane = k;
      grp.push(x);
      gEnd = Math.max(gEnd, x.b);
    });
    close();
    col.w = Math.min(cap, Math.max(...col.l.map(x => x.n)));
  });
  const rows = hi - lo + 1;
  const tmpl = `var(--tl-ax) ${cols.map(c => `minmax(0,${(1 + (c.w - 1) * 0.75).toFixed(2)}fr)`).join(" ")}`;
  const lines = Array.from({ length: rows }, (_, r) => {
    const n = lo + r,
      s = n % 4,
      y = Math.floor(n / 4);
    const isNow = n === now;
    return `<div class="nen-row${s === 0 ? " y" : ""}${isNow ? " now" : ""}" style="--r:${r}"${isNow ? ' id="tlNow"' : ""}><span class="nen-lab">${s === 0 || r === 0 ? `<b>${y}</b>` : ""}<span>${SEASONS[s]}</span>${isNow ? `<i>今</i>` : ""}</span></div>`;
  }).join("");
  const blockHtml = x => {
    const md = mediaOf(x.i).media;
    const st = tlSt(x.i);
    const len = x.b0 - x.a0 + 1;
    const sub = pc
      ? [md === "stream" ? (mediaOf(x.i).plat[0] || "") : "", len >= 2 ? `${len}クール` : ""].filter(Boolean).join("・")
      : [!TL_MEDIA_COL[md] ? (st === TL_OTHER ? mediaOf(x.i).stations[0] || "" : tlShort(st)) : md === "stream" ? mediaOf(x.i).plat[0] || "" : "", len >= 2 ? `${len}クール` : ""].filter(Boolean).join("・");
    const w = 100 / Math.min(x.n, cap);
    const img = pc ? `<span class="nen-im">${posterTag(x.i, "s", "nen-imi")}</span>` : "";
    return `<button type="button" class="nen-b m-${md}${x.a0 < x.a ? " cut-t" : ""}${x.b0 > x.b ? " cut-b" : ""}" data-id="${esc(x.i.id)}" style="--r:${x.a - lo};--h:${x.b - x.a + 1};--x:${x.lane * w}%;--w:${w}%;--cl:${(pc ? 2 : 2) + (x.b - x.a) * (pc ? 5 : 4)}" title="${esc(x.i.t)}">${img}<span class="nen-tx"><b>${esc(x.i.t || "（タイトルなし）")}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</span></button>`;
  };
  /* 収まらない分：横に並べるのは3本まで。4本目からと、それと同じ時期にかかる3本目は「＋N件」にまとめる（その作品のかかるクールごと） */
  const colHtml = col => {
    const out = col.l.filter(x => x.lane >= cap);
    const hit = x => out.some(y => y.a <= x.b && y.b >= x.a);
    const over = col.l.filter(x => x.lane >= cap || (x.lane === cap - 1 && hit(x)));
    const fit = col.l.filter(x => !over.includes(x));
    const more = [];
    for (let n = lo; n <= hi; n++) {
      const c = over.filter(x => x.a <= n && x.b >= n).length;
      if (c) more.push(`<button type="button" class="nen-more" data-tlmore="${esc(col.c)}|${n}" style="--r:${n - lo};--x:${((cap - 1) * 100) / cap}%;--w:${100 / cap}%" aria-label="${Math.floor(n / 4)}年${SEASONS[n % 4]}の${esc(pc ? tlShort(col.c) : col.c)}：ほか${c}件を見る">＋${c}<small>件</small></button>`);
    }
    return `<div class="nen-col">${fit.map(blockHtml).join("")}${more.join("")}</div>`;
  };
  tlLast = { cols, pc };
  if (tlJump) {
    tlJump = false;
    requestAnimationFrame(() => requestAnimationFrame(tlToNow));
  }
  return `${bar}
    <div class="nen${pc ? " pc" : ""}" style="--rows:${rows}">
      <div class="nen-head" style="grid-template-columns:${tmpl}"><span></span>${cols.map(c => `<span class="nen-ch c-${c.c === "映画" ? "movie" : c.c === "配信" ? "stream" : c.c === "OVA" ? "ova" : "tv"}">${esc(pc ? tlShort(c.c) : c.c)}</span>`).join("")}</div>
      <div class="nen-body" style="grid-template-columns:${tmpl}">${lines}<span class="nen-axcol"></span>${cols.map(colHtml).join("")}</div>
    </div>${unk}`;
}
let tlLast = null;
/* 今のクールが画面の真ん中あたりに来るように */
function tlToNow() {
  const r = document.getElementById("tlNow");
  if (!r) return;
  const b = r.getBoundingClientRect();
  scrollTo(0, Math.max(0, scrollY + b.top - innerHeight * 0.45));
}
/* 「＋N件」：その時期にその列で放送していた作品の一覧 */
function tlMoreOpen(key) {
  const [c, n] = [key.slice(0, key.lastIndexOf("|")), +key.slice(key.lastIndexOf("|") + 1)];
  const col = tlLast && tlLast.cols.find(x => x.c === c);
  if (!col) return;
  const l = col.l.filter(x => x.a0 <= n && x.b0 >= n);
  const name = tlLast.pc ? tlShort(c) : c;
  $("#layer").innerHTML = `<div class="scrim" data-close></div><div class="sheet nensheet" role="dialog" aria-modal="true" aria-label="${Math.floor(n / 4)}年${SEASONS[n % 4]}の${esc(name)}"><div class="wrap">
    <div class="hdrow"><h3>${Math.floor(n / 4)}年${SEASONS[n % 4]}・${esc(name)}<small>${l.length}作品</small></h3><button class="u-btn icon sm soft close" type="button" data-close aria-label="閉じる">✕</button></div>
    <div class="nen-ul">${l.map(x => `<button type="button" class="nen-li" data-id="${esc(x.i.id)}"><span class="nen-lim">${posterTag(x.i, "s", "nen-imi")}</span><span class="nen-ltx"><b>${esc(x.i.t || "（タイトルなし）")}</b><small>${esc([MEDIA_LAB[mediaOf(x.i).media], mediaOf(x.i).stations[0] || mediaOf(x.i).plat[0], x.b0 > x.a0 ? `${x.b0 - x.a0 + 1}クール` : ""].filter(Boolean).join("・"))}</small></span></button>`).join("")}</div></div></div>`;
}
const TL_ACTIONS = [
  [
    "[data-tlk]",
    el => {
      tlUI.k = el.dataset.tlk;
      tlSave();
      tlJump = true;
      render();
    },
  ],
  ["[data-tlmore]", el => tlMoreOpen(el.dataset.tlmore)],
];
document.addEventListener("change", e => {
  if (!e.target || e.target.id !== "tlSpan") return;
  tlUI.span = e.target.value;
  tlSave();
  tlJump = true;
  render();
});
