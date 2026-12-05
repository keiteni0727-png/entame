/* ===================== シリーズ・主題歌（メニューの「コレクション」） ===================== */

/* ---------- 共通：簡単な絞り込みシート・並び順・検索の状態 ---------- */
const lst = Object.assign(
  { sr: { kind: "all", cat: "all", g: "all", prog: "all", sort: "count", grp: "none" }, mu: { t: "all", dl: "all", k: "all", grp: "ar", ord: "old" } },
  ls.get("adb.v3.lists") || {},
);
lst.sr = Object.assign({ kind: "all", cat: "all", g: "all", prog: "all", sort: "count", grp: "none" }, lst.sr);
lst.mu = Object.assign({ t: "all", dl: "all", k: "all", grp: "ar", ord: "old" }, lst.mu);
const lui = { q: "", qOpen: false, fp: "", fSub: "" }; // 端末に覚えない
const saveLists = () => ls.set("adb.v3.lists", { sr: lst.sr, mu: lst.mu });
const LA = { sheet: 'data-lsheet="1"', sort: 'data-lpop="sort"', q: "data-lqtog", reset: 'data-lreset="1"', close: 'data-lshclose="1"', sub: "data-lfsub", miss: "data-lnomiss" };
/* 選択肢の中身：[値, 名前, 件数] の並び */
const lOpts = (key, cur, opts) => opts.map(([v, l, n]) => fOpt("data-lset", `${key}:${v}`, esc(l), cur === v, n)).join("");
function lSheet(id, rows, n, unit, nConds) {
  if (lui.fp !== "all") return fshClosed();
  /* 未入力の行はないので消す */
  return fshShell({ id, a: LA, rows, sub: lui.fSub, nConds, n, unit, miss: { on: false, n: 0, keys: "" } }).replace(/<div class="fsh-it"><button type="button" class="fsh-row fsh-sw[\s\S]*?<\/button><\/div>/, "");
}
function lSortPop() {
  if (lui.fp !== "sort") return "";
  const steps =
    state.mode === "sr"
      ? [
          { h: "グループ", attr: 'data-lsort="sr.grp" data-v', cur: lst.sr.grp, opts: SR_GRPS },
          { h: "並び替え", attr: 'data-lsort="sr.sort" data-v', cur: lst.sr.sort, opts: SR_SORTS },
        ]
      : [
          { h: "グループ", attr: 'data-lsort="mu.grp" data-v', cur: lst.mu.grp, opts: MU_GRPS },
          { h: "並び替え", attr: 'data-lsort="mu.ord" data-v', cur: lst.mu.ord, opts: MU_ORDS },
        ];
  return `<div class="fpop-scrim"></div><div class="fsdrop fpop k-sort" role="dialog" aria-label="並び替え"><div class="fpop-h"><b>並び替え</b><button type="button" class="u-btn sm" data-lpop="sort">完了</button></div>${sortSteps(steps)}</div>`;
}
const lHead = (bar, conds, n, unit) =>
  `${lui.qOpen || lui.q ? fshSearch({ id: "lq", ph: state.mode === "sr" ? "シリーズ名で検索" : "曲名・アーティスト・作品名で検索", q: lui.q, a: "data-lqtog" }) : ""}
  <div class="fwrap">${lui.qOpen || lui.q ? "" : bar}${lSortPop()}</div>
  ${fshSum(conds, LA)}${fshCount(n, unit, lui.q)}`;

/* ---------- シリーズ ---------- */
const SR_GRPS = [["none", "分けない"], ["cat", "大分類別"], ["genre", "ジャンル別"]];
const SR_SORTS = [["count", "作品数の多い順"], ["name", "名前順"], ["new", "新しい作品がある順"], ["left", "未視聴が多い順"]];
function seriesStats() {
  const m = new Map();
  items.forEach(i => {
    if (!i.series) return;
    if (!m.has(i.series)) m.set(i.series, { name: i.series, l: [] });
    m.get(i.series).l.push(i);
  });
  const main = seriesMainMap().map;
  return [...m.values()].map(x => {
    const c = s => x.l.filter(i => i.s === s).length;
    const kinds = [...new Set(x.l.map(i => (i.k === "a" ? "a" : "d")))];
    return { ...x, main: main[x.name] || kinds[0] || "a", cat: serCatOf(x.name), kinds, done: c("視聴済み"), now: c("視聴中"), want: x.l.filter(i => !i.s || i.s === "未視聴" || i.s === NEXT).length, drop: c("見ない"), last: x.l.reduce((a, i) => (String(i.from || "") > a ? String(i.from || "") : a), "") };
  });
}
function renderSeries() {
  const all = seriesStats();
  const singlesAll = items
    .filter(i => !i.series && nofHas(i, "ser"))
    .map(i => ({ it: i, name: i.t || "", main: i.k === "a" ? "a" : "d", done: i.s === "視聴済み" ? 1 : 0, now: i.s === "視聴中" ? 1 : 0, want: !i.s || i.s === "未視聴" || i.s === NEXT ? 1 : 0, drop: i.s === "見ない" ? 1 : 0, last: String(i.from || "") }));
  const unsetAll = items
    .filter(i => !i.series && !nofHas(i, "ser"))
    .map(i => ({ it: i, name: i.t || "", main: i.k === "a" ? "a" : "d", done: i.s === "視聴済み" ? 1 : 0, now: i.s === "視聴中" ? 1 : 0, want: !i.s || i.s === "未視聴" || i.s === NEXT ? 1 : 0, drop: i.s === "見ない" ? 1 : 0, last: String(i.from || "") }));
  const f = lst.sr;
  const cats = M("seriesCats");
  if (f.cat !== "all" && f.cat !== "none" && !cats.includes(f.cat)) f.cat = "all";
  const nq = norm(lui.q);
  const gOk = x => f.g === "all" || x.main === f.g;
  const cOk = x => f.cat === "all" || (f.cat === "none" ? !x.cat : x.cat === f.cat);
  const pOk = x => f.prog === "all" || (f.prog === "left" ? x.want + x.now > 0 : f.prog === "done" ? x.want + x.now === 0 && x.done > 0 : true);
  const qOk = x => !nq || norm(x.name + " " + (x.cat || "")).includes(nq);
  const S = { count: (a, b) => (b.l ? b.l.length : 1) - (a.l ? a.l.length : 1), name: (a, b) => a.name.localeCompare(b.name, "ja"), new: (a, b) => b.last.localeCompare(a.last), left: (a, b) => b.want + b.now - (a.want + a.now) };
  const serList = f.kind === "single" || f.kind === "unset" ? [] : all.filter(x => gOk(x) && cOk(x) && pOk(x) && qOk(x)).sort((a, b) => S[f.sort](a, b) || a.name.localeCompare(b.name, "ja"));
  const sinList = f.kind === "ser" || f.kind === "unset" || f.cat !== "all" ? [] : singlesAll.filter(x => gOk(x) && pOk(x) && qOk(x)).sort((a, b) => S[f.sort](a, b) || a.name.localeCompare(b.name, "ja"));
  const unsetList = f.kind !== "unset" ? [] : unsetAll.filter(x => gOk(x) && pOk(x) && qOk(x)).sort((a, b) => S[f.sort](a, b) || a.name.localeCompare(b.name, "ja"));
  const KL = { all: "すべて", ser: "シリーズ", single: "単発", unset: "未登録" };
  const GL = { all: "すべて", a: "アニメ", d: "ドラマ・実写" };
  const PL = { all: "すべて", left: "まだ見ていない作品がある", done: "全部見た" };
  const catLab = f.cat === "all" ? "すべて" : f.cat === "none" ? "未分類" : f.cat;
  const conds = [...(f.kind !== "all" ? [KL[f.kind]] : []), ...(f.cat !== "all" ? [catLab] : []), ...(f.g !== "all" ? [GL[f.g]] : []), ...(f.prog !== "all" ? [PL[f.prog]] : [])];
  const pool = f.kind === "unset" ? unsetAll : f.kind === "single" ? singlesAll : f.kind === "ser" || f.cat !== "all" ? all.filter(cOk) : [...all, ...singlesAll];
  const cnt = (fn, keep) => pool.filter(x => keep(x) && qOk(x) && fn(x)).length;
  const serCnt = all.filter(x => gOk(x) && cOk(x) && pOk(x) && qOk(x)).length;
  const sinCnt = singlesAll.filter(x => gOk(x) && pOk(x) && qOk(x)).length;
  const unsetCnt = unsetAll.filter(x => gOk(x) && pOk(x) && qOk(x)).length;
  const serBase = all.filter(x => gOk(x) && pOk(x) && qOk(x));
  const rows = [
    ["kind", "種類", KL[f.kind], () => lOpts("sr.kind", f.kind, [["all", "すべて", serCnt + (f.cat === "all" ? sinCnt : 0)], ["ser", "シリーズ", serCnt], ["single", "単発", sinCnt], ["unset", "未登録", unsetCnt]])],
    ...(cats.length ? [["cat", "大分類", catLab, () => lOpts("sr.cat", f.cat, [["all", "すべて", serBase.length], ...cats.map(c => [c, c, serBase.filter(x => x.cat === c).length]), ["none", "未分類", serBase.filter(x => !x.cat).length]])]] : []),
    ["g", "ジャンル", GL[f.g], () => lOpts("sr.g", f.g, ["all", "a", "d"].map(v => [v, GL[v], cnt(x => v === "all" || x.main === v, pOk)]))],
    ["prog", "見た作品", PL[f.prog], () => lOpts("sr.prog", f.prog, ["all", "left", "done"].map(v => [v, PL[v], cnt(x => (v === "all" ? true : v === "left" ? x.want + x.now > 0 : x.want + x.now === 0 && x.done > 0), gOk)]))],
  ];
  const bar = `<div class="fbar">
    <button type="button" class="u-btn fb fsh-b${conds.length ? " on" : ""}" ${LA.sheet} aria-haspopup="dialog" aria-expanded="${lui.fp === "all"}" aria-label="絞り込み" title="絞り込み">${FSH_IC}<span class="fbl">絞り込み</span>${conds.length ? `<b class="fsh-n${fshPop(conds.length)}">${conds.length}</b>` : ""}</button>
    <button type="button" class="u-btn fb srt${f.sort !== "count" || f.grp !== "none" ? " on" : ""}" ${LA.sort} aria-expanded="${lui.fp === "sort"}" aria-label="並び替え" title="並び替え">${SORT_IC}<span class="fbl">${esc(srtShort((SR_SORTS.find(x => x[0] === f.sort) || SR_SORTS[0])[1]))}</span></button>
    <button type="button" class="u-btn fb fq" data-lqtog="1" aria-label="検索" title="検索">${FQ_IC}</button>
    <button type="button" class="u-btn fb srmgr" data-gear="series"><span class="v">管理</span></button></div>`;
  const card = x => {
    const tot = x.l.length - x.drop;
    const pct = tot ? Math.round((x.done / tot) * 100) : 0;
    const other = x.kinds.filter(k => k !== x.main);
    const r = 17,
      circ = +(2 * Math.PI * r).toFixed(1),
      off = +(circ * (1 - pct / 100)).toFixed(1);
    const ring = `<span class="sring${pct === 100 ? " done" : ""}" aria-label="見た割合 ${pct}%"><svg viewBox="0 0 44 44" aria-hidden="true"><circle class="sring-bg" cx="22" cy="22" r="${r}"/><circle class="sring-fg" cx="22" cy="22" r="${r}" stroke-dasharray="${circ}" stroke-dashoffset="${off}"/></svg><b>${pct}%</b></span>`;
    return `<button type="button" class="srcard" data-seropen2="${esc(x.name)}"><span class="srcard-row"><span class="srcard-main"><span class="srt1"><b>${esc(x.name)}</b><span class="kind ${x.main}">${x.main === "a" ? "アニメ" : "ドラマ"}</span>${other.map(k => `<span class="kind ${k}">${k === "a" ? "アニメ" : "実写"}</span>`).join("")}<small>${x.l.length}作品</small></span><span class="srmini">${x.cat ? `<span class="sercat-tag">${esc(x.cat)}</span>` : ""}${x.done ? `<span class="w">視聴済 ${x.done}</span>` : ""}${x.now ? `<span class="c">視聴中 ${x.now}</span>` : ""}${x.want ? `<span class="n">未視聴 ${x.want}</span>` : ""}${x.drop ? `<span>見ない ${x.drop}</span>` : ""}</span></span>${ring}</span></button>`;
  };
  const singleCard = x => {
    const it = x.it;
    const st = it.s || "未視聴";
    return `<button type="button" class="srcard srcard-sin" data-id="${esc(it.id)}"><span class="srt1"><b>${esc(it.t)}</b><span class="kind ${x.main}">${KIND_LAB[it.k] || "ドラマ"}</span><span class="pill s-${esc(st)}">${esc(stLabel(st))}</span></span></button>`;
  };
  const totalCount = serList.length + sinList.length + unsetList.length;
  const unit = f.kind === "single" || f.kind === "unset" ? "作品" : f.kind === "ser" ? "シリーズ" : "件";
  const shownSer = serList.slice(0, state.limit);
  const shownSin = sinList.slice(0, Math.max(0, state.limit - shownSer.length));
  const shownUnset = unsetList.slice(0, state.limit);
  const serBody = !shownSer.length
    ? ""
    : f.grp === "cat"
      ? [...cats.map(c => [c, c]), ["", "未分類"]]
          .map(([c, lab]) => {
            const l = shownSer.filter(x => (x.cat || "") === c);
            return l.length ? `<section class="mugrp"><h3 class="muh">${esc(lab)}<small>${serList.filter(x => (x.cat || "") === c).length}シリーズ</small></h3><div class="srlist">${l.map(card).join("")}</div></section>` : "";
          })
          .join("")
      : f.grp === "genre"
        ? [["a", "アニメ"], ["d", "ドラマ・実写"]]
            .map(([g, lab]) => {
              const l = shownSer.filter(x => x.main === g);
              return l.length ? `<section class="mugrp"><h3 class="muh">${lab}<small>${serList.filter(x => x.main === g).length}シリーズ</small></h3><div class="srlist">${l.map(card).join("")}</div></section>` : "";
            })
            .join("")
        : `<div class="srlist">${shownSer.map(card).join("")}</div>`;
  const sinBody = !shownSin.length
    ? ""
    : f.kind === "all" && shownSer.length
      ? `<section class="mugrp"><h3 class="muh">単発作品<small>${sinList.length}作品</small></h3><div class="srlist">${shownSin.map(singleCard).join("")}</div></section>`
      : `<div class="srlist">${shownSin.map(singleCard).join("")}</div>`;
  const unsetBody = !shownUnset.length ? "" : `<div class="srlist">${shownUnset.map(singleCard).join("")}</div>`;
  const body = serBody + sinBody + unsetBody;
  return `${lHead(bar, conds, totalCount, unit)}
    <div id="fshBox">${lSheet("sr", rows, totalCount, unit, conds.length)}</div>
    ${totalCount ? `${body}${totalCount > state.limit ? `<button type="button" class="u-btn wide more" id="more">さらに表示（残り${totalCount - state.limit}件）</button>` : ""}` : `<p class="empty">${all.length || singlesAll.length ? "条件に合う作品・シリーズはありません。" : "シリーズ・単発が設定された作品はまだありません。"}</p>`}`;
}

/* ---------- 主題歌 ---------- */
const MU_GRPS = [["ar", "アーティスト別"], ["work", "作品別"], ["type", "種類別"], ["none", "分けない"]];
const MU_ORDS = [["old", "古い順"], ["new", "新しい順"], ["name", "曲名順"]];
const MU_TYPES = ["OP", "ED", "主題歌", "挿入歌"];
function songRows() {
  const out = [];
  items.forEach(i =>
    songsOf(i).forEach((x, k) => {
      const { st, ar } = songTA(x);
      if (!st.trim() && !ar.trim()) return;
      out.push({ it: i, k, type: x.type || "OP", st: st.trim(), ar: ar.trim(), dl: !!x.dl, a: x.a == null ? 0 : +x.a });
    }),
  );
  return out;
}
function renderSongs() {
  const all = songRows();
  const f = lst.mu;
  const nq = norm(lui.q);
  const tOk = r => f.t === "all" || r.type === f.t;
  const dOk = r => f.dl === "all" || (f.dl === "yes" ? r.dl : !r.dl);
  const kOk = r => f.k === "all" || (f.k === "a" ? r.it.k === "a" : r.it.k !== "a");
  const qOk = r => !nq || norm(r.st + " " + r.ar + " " + r.it.t).includes(nq);
  /* ② その中の順番：古い順＝放送が古い作品から（同じ作品は種類→話数の順） */
  const TO = t => (MU_TYPES.indexOf(t) + 9) % 9;
  const dt = r => String(r.it.from || "");
  const dtOld = r => String(r.it.from || "9");
  const ORD = {
    old: (a, b) => dtOld(a).localeCompare(dtOld(b)) || a.it.t.localeCompare(b.it.t, "ja") || TO(a.type) - TO(b.type) || a.a - b.a,
    new: (a, b) => dt(b).localeCompare(dt(a)) || a.it.t.localeCompare(b.it.t, "ja") || TO(a.type) - TO(b.type) || a.a - b.a,
    name: (a, b) => a.st.localeCompare(b.st, "ja"),
  };
  const list = all.filter(r => tOk(r) && dOk(r) && kOk(r) && qOk(r)).sort(ORD[f.ord] || ORD.old);
  const DL = { all: "すべて", no: "未DLだけ", yes: "DL済みだけ" };
  const KL = { all: "すべて", a: "アニメ", d: "ドラマ・そのほか" };
  const conds = [...(f.t !== "all" ? [f.t] : []), ...(f.dl !== "all" ? [DL[f.dl]] : []), ...(f.k !== "all" ? [KL[f.k]] : [])];
  const cnt = (fn, a, b) => all.filter(r => a(r) && b(r) && qOk(r) && fn(r)).length;
  const rows = [
    ["t", "種類", f.t === "all" ? "すべて" : f.t, () => lOpts("mu.t", f.t, [["all", "すべて", cnt(() => true, dOk, kOk)], ...MU_TYPES.map(t => [t, t, cnt(r => r.type === t, dOk, kOk)])])],
    ["dl", "ダウンロード", DL[f.dl], () => lOpts("mu.dl", f.dl, ["all", "no", "yes"].map(v => [v, DL[v], cnt(r => (v === "all" ? true : v === "yes" ? r.dl : !r.dl), tOk, kOk)]))],
    ["k", "ジャンル", KL[f.k], () => lOpts("mu.k", f.k, ["all", "a", "d"].map(v => [v, KL[v], cnt(r => (v === "all" ? true : v === "a" ? r.it.k === "a" : r.it.k !== "a"), tOk, dOk)]))],
  ];
  const bar = fshBar({ a: LA, n: conds.length, open: lui.fp === "all", srtOn: f.grp !== "ar" || f.ord !== "old", srtOpen: lui.fp === "sort", srtLab: (MU_GRPS.find(x => x[0] === f.grp) || MU_GRPS[0])[1] });
  const row = r =>
    `<div class="murow"><span class="mut ${SG_CLS[r.type] || ""}">${esc(r.type)}</span><button type="button" class="mux" data-id="${r.it.id}"><b>${esc(r.st || "（曲名なし）")}</b><small>${f.grp === "ar" ? esc(r.it.t) : f.grp === "work" ? esc(r.ar || "アーティスト未入力") : `${esc(r.ar || "アーティスト未入力")}・${esc(r.it.t)}`}</small></button><button type="button" class="u-chip mudl${r.dl ? " on" : ""}" data-mudl="${r.it.id}:${r.k}" aria-pressed="${r.dl}" aria-label="${esc(r.st)}を${r.dl ? "未ダウンロードに戻す" : "ダウンロード済みにする"}">${r.dl ? "♪DL済" : "DL"}</button></div>`;
  let body = "";
  if (f.grp === "none") body = `<div class="mulist">${list.slice(0, state.limit).map(row).join("")}</div>`;
  else {
    const g = new Map();
    list.forEach(r => {
      const key = f.grp === "ar" ? r.ar || "（アーティスト未入力）" : f.grp === "type" ? r.type : r.it.t;
      if (!g.has(key)) g.set(key, []);
      g.get(key).push(r);
    });
    /* 見出しの並び：アーティストは名前順、種類はOP→ED→主題歌→挿入歌、作品は②の順番どおり */
    const keys = [...g.keys()];
    if (f.grp === "ar") keys.sort((a, b) => (a.startsWith("（") ? 1 : b.startsWith("（") ? -1 : a.localeCompare(b, "ja")));
    if (f.grp === "type") keys.sort((a, b) => TO(a) - TO(b));
    let budget = state.limit;
    body = keys
      .map(key => {
        if (budget <= 0) return "";
        const l = g.get(key).slice(0, budget);
        budget -= l.length;
        return `<section class="mugrp"><h3 class="muh">${esc(key)}<small>${g.get(key).length}曲</small></h3><div class="mulist">${l.map(row).join("")}</div></section>`;
      })
      .join("");
  }
  return `${lHead(bar, conds, list.length, "曲")}
    <div id="fshBox">${lSheet("mu", rows, list.length, "曲", conds.length)}</div>
    ${list.length ? body + (list.length > state.limit ? `<button type="button" class="u-btn wide more" id="more">さらに表示</button>` : "") : `<p class="empty">${all.length ? "条件に合う曲はありません。" : "まだ曲が登録されていません。"}</p>`}`;
}

/* ---------- 操作 ---------- */
const lRender = () => {
  saveLists();
  render();
};
const LIST_ACTIONS = [
  ["[data-lsheet]", () => ((lui.fp = lui.fp === "all" ? "" : "all"), (lui.fSub = ""), lRender())],
  ["[data-lshclose]", () => ((lui.fp = ""), (lui.fSub = ""), lRender())],
  ["[data-lpop]", () => ((lui.fp = lui.fp === "sort" ? "" : "sort"), lRender())],
  [
    "[data-lfsub]",
    el => {
      const was = lui.fSub;
      const nx = el.dataset.lfsub;
      lui.fSub = nx && (IS_PC() || lui.fSub !== nx) ? nx : "";
      fSubOpenedAt = Date.now();
      render();
      fshFocusAfter(was);
    },
  ],
  [
    "[data-lset]",
    el => {
      if (Date.now() - fSubOpenedAt < 300) return;
      const [path, v] = el.dataset.lset.split(":");
      const [a, b] = path.split(".");
      lst[a][b] = v;
      if (!IS_PC()) lui.fSub = "";
      lRender();
    },
  ],
  [
    "[data-lsort]",
    el => {
      const [a, b] = el.dataset.lsort.split(".");
      const v = el.dataset.v;
      lst[a][b] = v;
      lui.fp = "";
      lRender();
    },
  ],
  [
    "[data-lreset]",
    () => {
      if (state.mode === "sr") Object.assign(lst.sr, { kind: "all", cat: "all", g: "all", prog: "all" });
      else Object.assign(lst.mu, { t: "all", dl: "all", k: "all" });
      lui.fSub = "";
      lRender();
    },
  ],
  [
    "[data-lqtog]",
    el => {
      const on = el.dataset.lqtog === "1";
      lui.qOpen = on;
      lui.fp = "";
      if (!on) lui.q = "";
      render();
      if (on) fshFocusQ("#lq");
    },
  ],
  /* シリーズを押すと、アニメ・ドラマ・映画をまたいでその作品を一覧に */
  ["[data-seropen2]", el => showSeries(el.dataset.seropen2, seriesMainMap().map[el.dataset.seropen2])],
  /* 主題歌：DL済み・未DLの切り替え（その場で保存） */
  [
    "[data-mudl]",
    el => {
      const key = el.dataset.mudl;
      const [id, k] = key.split(":");
      const it = items.find(x => x.id === id);
      if (!it) return;
      const songs = songsOf(it).map((x, i) => (i === +k ? { ...x, dl: !x.dl } : x));
      const turnedOn = songs[+k].dl;
      saveTitle(id, { songs }, turnedOn ? "DL済みにしました" : "未DLに戻しました");
      if (turnedOn) {
        requestAnimationFrame(() => {
          const btn = document.querySelector(`[data-mudl="${CSS.escape(key)}"]`);
          if (btn) {
            btn.classList.add("is-burst");
            setTimeout(() => btn.classList.remove("is-burst"), 480);
          }
        });
      }
    },
  ],
];

