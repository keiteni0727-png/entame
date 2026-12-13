/* ===================== ライブラリ・YouTube・コレクションの上の部分 =====================
   ・1行目：ジャンル名（押すとジャンルを選ぶメニュー）・件数・［絞り込み・検索］・グリッド／リスト
   ・タブ＝保存した検索（ジャンルごと。マスタ master.tabs に保存して端末をまたいで同じ。最初は1つもない）
   ・絞り込み・検索の箱：検索窓と、項目ごとのプルダウン（複数選べる。押したらすぐ一覧に反映）
   ・ライブラリはシリーズを1つにまとめて表示（リストは行、グリッドは重なったカード） */
const qNowCour = () => {
  const d = new Date();
  return d.getFullYear() + SEASONS[Math.floor(d.getMonth() / 3)];
};
const serOpen = new Set();
/* ---------- タブ（ジャンルごとに別々。マスタ master.tabs に保存して端末をまたいで同じ。最初は1つもない） ----------
   ライブラリのタブに入るもの：絞り込み（TAB_F）・検索の文字・並び順・グループ・シリーズの表示。グリッド／リストは入れない */
const TAB_F = ["sf", "era", "type", "cour", "series", "vod", "slot", "missOnly", "missKey", "sub", "q"];
const TAB_BLANK = { sf: [], era: [], type: [], cour: [], series: [], vod: "", slot: "", missOnly: false, missKey: "", sub: "all", q: "" };
const cp = v => (Array.isArray(v) ? [...v] : v);
const tabSnapL = () => ({ ...Object.fromEntries(TAB_F.map(k => [k, cp(state[k])])), sort: state.sort, grp: state.grp, bund: state.bund !== false });
function tabApplyL(f) {
  TAB_F.forEach(k => (state[k] = cp(f[k] ?? TAB_BLANK[k])));
  state.sort = SORTS.some(([v]) => v === f.sort) ? f.sort : "new";
  state.grp = GROUPS.some(([v]) => v === f.grp) ? f.grp : "cour";
  state.bund = f.bund !== false;
  const y = state.cour.find(c => /^\d{4}/.test(c));
  if (y) state.courY = +y.slice(0, 4);
  state.limit = 200;
}
/* 描くたびに呼ぶので、ここでは保存しない（読み込みの途中で保存するとマスタを消してしまうため） */
const tabsOf = (m = state.mode) => (Array.isArray((master.tabs || {})[m]) ? master.tabs[m] : []);
function tabsSet(l, m = state.mode) {
  master = { ...master, tabs: { ...(master.tabs || {}), [m]: l } };
  saveMaster();
}
/* 今のタブ（端末に覚える）。タブがなければ null */
const tabCur = Object.assign({}, ls.get("adb.v3.tabCur") || {});
const curTab = () => {
  const l = tabsOf();
  return l.find(t => t.id === tabCur[state.mode]) || l[0] || null;
};
function tabGo(id) {
  tabCur[state.mode] = id;
  ls.set("adb.v3.tabCur", tabCur);
  const t = curTab();
  if (t) tabApply(t.f);
}
/* ジャンルに入った直後はタブの条件を入れる。条件を変えても「保存」を押すまでタブには残さない */
let tabMode = "";
function tabSync() {
  if (tabMode === state.mode) return;
  tabMode = state.mode;
  const t = curTab();
  if (t) tabApply(t.f);
}
/* 今のタブから条件を変えているか（タブにない項目は見ない） */
const tabDirty = () => {
  const t = curTab();
  if (!t) return false;
  const now = tabSnap();
  return Object.keys(now).some(k => k in t.f && JSON.stringify(now[k]) !== JSON.stringify(t.f[k]));
};
const tabDescL = f => [svDesc(f), f.vod ? splitV(f.vod).join("・") : "", f.q ? `「${f.q}」` : ""].filter(Boolean).join("・") || "条件なし（全部の作品）";
/* シリーズの全作品（ステータスに関係なく、今のジャンルの中） */
const serAll = name => items.filter(i => ofKind(i) && i.series === name).sort((a, b) => String(a.from || "").localeCompare(String(b.from || "")));
const REP = ["視聴中", "次に見る", "未視聴"];
const serRep = (name, shown) => REP.map(s => shown.find(i => i.s === s)).find(Boolean) || shown[0];
const serMeta = all => {
  const d = all.filter(i => i.s === "視聴済み").length;
  return { d, n: all.length, pct: Math.round((d / all.length) * 100) };
};
const SCHEV = '<svg class="schev" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
function serRow(name, shown, fset) {
  const all = serAll(name),
    m = serMeta(all),
    rep = serRep(name, shown),
    open = serOpen.has(name);
  const kids = open ? `<div class="skids">${all.map(i => slotRow(i).replace('class="row', `class="row${fset.has(i.id) ? "" : " dim"}`)).join("")}</div>` : "";
  return `<div class="row srow${open ? " open" : ""}"><button type="button" class="sbtn" data-sertog="${esc(name)}" aria-expanded="${open}">
    <span class="sic" aria-hidden="true"><i></i><i></i><i></i></span>
    <span class="sttl"><strong>${esc(name)}</strong><span class="smeta">${m.n}作品・視聴済 ${m.d}<span class="sbar"><span style="width:${m.pct}%"></span></span></span></span>
    <span class="snow">${stPill(rep)}<small>${esc(rep.t.replace(name, "").trim() || rep.t)}</small></span>${SCHEV}</button>${kids}</div>`;
}
/* グリッドの1作品：映画の公開日は出さない。進み具合は「話」を付けて、シリーズの「作品」と見分ける */
const gcell = it =>
  gridCell(it)
    .replace(/<span class="pprog pdate">[\s\S]*?<\/span>(?=<\/button>$)/, "")
    .replace(/(<b class="inum">\d+\/\d+)(<\/b>)/, "$1<small>話</small>$2");
function serCell(name, shown, fset) {
  const all = serAll(name),
    m = serMeta(all),
    rep = serRep(name, shown),
    open = serOpen.has(name);
  const c = gcell(rep)
    .replace(/^<button type="button" class="pcell/, `<button type="button" aria-expanded="${open}" class="pcell scell${open ? " open" : ""}`)
    .replace(/data-id="[^"]*"/, `data-sertog="${esc(name)}"`)
    .replace(/<span class="pttl jbr">[\s\S]*?<\/span>/, `<span class="pttl jbr">${esc(name)}</span>`)
    .replace(/<span class="pprog">[\s\S]*<\/button>$/, "</button>")
    .replace(/<\/button>$/, `<span class="pprog"><span class="pbar"><i style="width:${m.pct}%"></i></span><b class="inum">${m.d}/${m.n}<small>作品</small></b></span></button>`);
  const strip = open
    ? `<div class="sstrip"><div class="sshead"><b>${esc(name)}</b><span>${m.n}作品・視聴済 ${m.d}</span><button type="button" class="u-btn sm" data-sertog="${esc(name)}">閉じる</button></div><div class="pgrid">${all.map(i => gcell(i).replace('class="pcell', `class="pcell${fset.has(i.id) ? "" : " dim"}`)).join("")}</div></div>`
    : "";
  return c + strip;
}
function groupedHtml(list) {
  const g = new Map();
  list.forEach(i =>
    groupKeysOf(i).forEach(k => {
      if (!g.has(k)) g.set(k, []);
      g.get(k).push(i);
    }),
  );
  const asc = state.sort === "old";
  const keys = [...g.keys()].sort((a, b) => {
    if (state.grp === "series") return a === "S" ? 1 : b === "S" ? -1 : a.localeCompare(b, "ja");
    const x = groupRank(a),
      y = groupRank(b);
    if (a === "?" || b === "?") return a === "?" ? 1 : -1;
    if (a === ALLYEAR || b === ALLYEAR) return a === ALLYEAR ? -1 : 1;
    return asc ? x - y : y - x;
  });
  const bundle = !state.xser && state.grp !== "series" && state.bund !== false;
  const fset = new Set(list.map(i => i.id));
  /* シリーズの作品数（今のジャンルの中）：1回だけ数える（作品ごとに全作品を数え直すと、シリーズの多いタブで重くなる） */
  const serN = new Map();
  if (bundle) items.forEach(i => i.series && ofKind(i) && serN.set(i.series, (serN.get(i.series) || 0) + 1));
  /* シリーズの行は、そのシリーズが最初に出てくる見出しの中に1つだけ置く */
  const home = {},
    members = {};
  if (bundle)
    keys.forEach(k =>
      g.get(k).forEach(i => {
        if (!i.series || (serN.get(i.series) || 0) < 2) return;
        if (!(i.series in home)) home[i.series] = k;
        (members[i.series] = members[i.series] || []).includes(i) || members[i.series].push(i);
      }),
    );
  const grid = state.view === "grid";
  /* 見出しの中の並び：シリーズはまとめて1つ */
  const unitsOf = (l, k) => {
    const out = [],
      seen = new Set();
    l.forEach(i => {
      if (bundle && i.series in home) {
        if (home[i.series] !== k || seen.has(i.series)) return;
        seen.add(i.series);
        out.push({ ser: i.series });
      } else out.push({ it: i });
    });
    return out;
  };
  const unitHtml = u => (u.ser ? (grid ? serCell(u.ser, members[u.ser], fset) : serRow(u.ser, members[u.ser], fset)) : grid ? gcell(u.it) : slotRow(u.it));
  const box = us => (grid ? `<div class="pgrid sgrid">${us.map(unitHtml).join("")}</div>` : `<div class="slots">${us.map(unitHtml).join("")}</div>`);
  let budget = state.limit,
    out = "",
    rest = 0,
    rows = 0;
  if (state.grp === "none") {
    const us = unitsOf(list, "*");
    state._rows = us.length;
    return box(us.slice(0, state.limit));
  }
  const ck = keys.map(k => "tv:" + k);
  for (const k of keys) {
    const us = unitsOf(g.get(k), k);
    rows += us.length;
    if (!us.length) continue;
    const key = "tv:" + k;
    if (collapsed.has(key)) {
      out += `<section class="cgroup">${gHead(key, groupTitle(k), us.length + "件")}</section>`;
      continue;
    }
    if (budget <= 0) {
      rest += us.length;
      continue;
    }
    const shown = us.slice(0, budget);
    budget -= shown.length;
    rest += us.length - shown.length;
    out += `<section class="cgroup">${gHead(key, groupTitle(k), us.length + "件")}${box(shown)}</section>`;
  }
  state._rows = rows;
  return bulkBtns(ck) + out + (rest ? `<button type="button" class="u-btn wide more" id="more">さらに表示（残り${rest}件）</button>` : "");
}
/* ライブラリの上：1行目＝ジャンル名・件数・［絞り込み・検索］［表示］、2行目＝タブ、開いたときだけ検索窓と項目ごとのプルダウン */
let lhOpen = false;
const ICS = {
  q: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg>',
  f: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg>',
  cv: '<svg class="lhtcv" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
  pen: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
  plus: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  ck: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
};
/* ---------- 項目ごとのプルダウン（複数選べる。要確認・アニメ／実写は1つ） ---------- */
const FD_CATS_L = () =>
  [
    ["st", "ステータス"],
    state.mode === "a" || state.mode === "d" ? ["type", "放送形態"] : null,
    state.mode === "m" ? ["sub", "アニメ／実写"] : null,
    ["vod", "配信サイト"],
    state.mode === "d" ? ["slot", "放送枠"] : null,
    ["cour", "放送クール"],
    ["era", "放送年"],
    ["series", "シリーズ"],
    ["miss", "要確認"],
    ["sort", "並び順"],
    ["grp", "グループ"],
    ["bund", "シリーズの表示"],
  ].filter(Boolean);
const BUND = [
  ["on", "まとめる"],
  ["off", "1作品ずつ"],
];
/* 1つだけ選ぶ項目（選んだら閉じる）。並び順・グループは「全て」がない */
const FD_ONE_L = k => ["sub", "miss", "sort", "grp", "bund"].includes(k);
const FD_FIX_L = k => k === "sort" || k === "grp" || k === "bund";
const FD_LIST = k => (k === "sort" ? SORTS : k === "grp" ? GROUPS : BUND);
const FD_KEY = { st: "sf", type: "type", vod: "vod", slot: "slot", cour: "cour", era: "era", series: "series" };
/* その項目だけ外したときの一覧（選択肢の横の数字用） */
function fdBase(k) {
  const keys = k === "miss" ? ["missOnly", "missKey"] : [FD_KEY[k]];
  const keep = Object.fromEntries(keys.map(x => [x, state[x]]));
  keys.forEach(x => (state[x] = Array.isArray(state[x]) ? [] : typeof state[x] === "boolean" ? false : ""));
  const l = filtered();
  Object.assign(state, keep);
  return l;
}
const fdSelL = k => (k === "bund" ? [state.bund === false ? "off" : "on"] : k === "sort" ? [state.sort] : k === "grp" ? [state.grp] : k === "sub" ? (state.sub === "all" ? [] : [state.sub]) : k === "miss" ? (state.missOnly ? [state.missKey || "*"] : []) : k === "vod" || k === "slot" ? splitV(state[k]) : state[FD_KEY[k]]);
function fdOptsL(k) {
  if (FD_FIX(k)) return FD_LIST(k).map(([v, lab]) => ({ v, lab }));
  const base = k === "sub" ? null : fdBase(k);
  const c = f => base.filter(f).length;
  if (k === "st") return STATUSES.map(v => ({ v, lab: stLabel(v), n: c(i => i.s === v), dot: `<i class="fst-dot s-${esc(v)}"></i>` }));
  if (k === "type") return MEDIA.map(([v, l]) => ({ v, lab: l, n: c(i => mediaOf(i).media === v) })).filter(o => o.n || fdSel(k).includes(o.v));
  if (k === "sub")
    return [
      ["a", "アニメ映画"],
      ["d", "実写映画"],
    ].map(([v, lab]) => {
      const keep = state.sub;
      state.sub = v;
      const n = filtered().length;
      state.sub = keep;
      return { v, lab, n };
    });
  if (k === "vod") {
    const used = new Set(items.filter(ofKind).flatMap(vodsOf));
    return [...new Set([...VOD_TOP, ...M("vods"), ...used])].filter(v => used.has(v) || fdSel(k).includes(v)).map(v => ({ v, lab: v, n: c(i => vodsOf(i).includes(v)), dot: `<i class="dd-dot"${vcStyle(v)}></i>` }));
  }
  if (k === "slot") {
    const used = new Set(items.filter(ofKind).map(i => i.slot).filter(Boolean));
    return M("slots").filter(v => used.has(v) || fdSel(k).includes(v)).map(v => ({ v, lab: v, n: c(i => i.slot === v) }));
  }
  if (k === "cour") {
    const all = [...new Set(items.filter(ofKind).flatMap(coursOf))];
    const r = x => (x === ALLYEAR ? 1e9 : +x.slice(0, 4) * 4 + (SI[x.slice(4)] ?? 0));
    return all.sort((a, b) => r(b) - r(a)).map(v => ({ v, lab: courLabel(v), n: c(i => coursOf(i).includes(v)) }));
  }
  if (k === "era") return eras.map(e => ({ v: e.key, lab: e.key, n: c(e.test) })).filter(o => o.n || fdSel(k).includes(o.v));
  if (k === "series") {
    const cnt = {};
    base.forEach(i => i.series && (cnt[i.series] = (cnt[i.series] || 0) + 1));
    const names = [...new Set(items.filter(ofKind).map(i => i.series).filter(Boolean))].sort((a, b) => (cnt[b] || 0) - (cnt[a] || 0) || a.localeCompare(b, "ja"));
    return [
      { v: SER_SINGLE, lab: "単発", n: c(i => !i.series && nofHas(i, "ser")) },
      { v: SER_UNSET, lab: "未登録", n: c(i => !i.series && !nofHas(i, "ser")) },
      ...names.map(v => ({ v, lab: v, n: cnt[v] || 0 })),
    ];
  }
  if (k === "miss") {
    const mc = {};
    base.forEach(i => missingOf(i, true).forEach(x => (mc[x.k] = (mc[x.k] || 0) + 1)));
    return [{ v: "*", lab: "要確認のある作品（全部）", n: base.filter(i => missingOf(i).length).length }, ...Object.keys(mc).map(v => ({ v, lab: v, n: mc[v] }))];
  }
  return [];
}
function fdToggleL(k, v) {
  if (k === "bund") state.bund = v === "on";
  else if (FD_FIX(k)) {
    state[k] = v;
    saveUI();
  } else if (k === "sub") state.sub = state.sub === v ? "all" : v;
  else if (k === "miss") {
    const on = state.missOnly && (state.missKey || "*") === v;
    state.missOnly = !on;
    state.missKey = on || v === "*" ? "" : v;
  } else if (k === "vod" || k === "slot") {
    const l = splitV(state[k]);
    state[k] = joinV(l.includes(v) ? l.filter(x => x !== v) : [...l, v]);
  } else {
    const key = FD_KEY[k];
    state[key] = state[key].includes(v) ? state[key].filter(x => x !== v) : [...state[key], v];
  }
  state.limit = 200;
}
function fdClearL(k) {
  if (k === "sub") state.sub = "all";
  else if (k === "miss") Object.assign(state, { missOnly: false, missKey: "" });
  else state[FD_KEY[k]] = Array.isArray(state[FD_KEY[k]]) ? [] : "";
}
const fdLabL = (k, v) => (FD_FIX(k) ? (FD_LIST(k).find(x => x[0] === v) || [, v])[1] : k === "st" ? stLabel(v) : k === "type" ? MEDIA_LAB[v] || v : k === "sub" ? { a: "アニメ映画", d: "実写映画" }[v] : k === "cour" ? courLabel(v) : k === "series" ? serLab(v) : k === "miss" ? (v === "*" ? "あり" : v) : v);
/* 項目の欄（バクラクの絞り込みフォームの形）：上に項目名、欄の中に選んだものを札で（✕で外せる）。何も選んでいなければ「全て」。
   欄の高さはいつも1行（入りきらない分は「+2」）なので、選んでもまわりが動かない */
const XS = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
function fdField([k, name]) {
  const sel = fdSel(k);
  const fix = FD_FIX(k);
  const open = !!(fd && fd.k === k);
  const chips = sel.length
    ? sel.map(v => (fix ? `<span class="fdtx">${esc(fdLab(k, v))}</span>` : `<span class="fdc"><span class="fdcl">${esc(fdLab(k, v))}</span><button type="button" class="fdcx" data-fdx="${k}" data-v="${esc(v)}" aria-label="${esc(fdLab(k, v))}を外す">${XS}</button></span>`)).join("")
    : '<span class="fdall">全て</span>';
  return `<div class="fdw"><span class="fdlab">${name}</span><div class="fdf${sel.length && !fix ? " on" : ""}${open ? " open" : ""}" data-fdk="${k}" role="button" tabindex="0" aria-haspopup="listbox" aria-expanded="${open}" aria-label="${name}"><span class="fdcs">${chips}<b class="fdmore" hidden></b></span><i class="fdsep"></i>${ICS.cv}</div></div>`;
}
/* 欄に入りきらない札は隠して「+2」と出す */
function fdFit() {
  document.querySelectorAll("#main .fdcs").forEach(c => {
    const cs = [...c.querySelectorAll(".fdc")];
    const more = c.querySelector(".fdmore");
    if (!cs.length) return;
    cs.forEach(x => (x.hidden = false));
    more.hidden = true;
    c.classList.add("fit");
    let n = 0;
    for (let i = cs.length - 1; i > 0 && c.scrollWidth > c.clientWidth + 1; i--) {
      cs[i].hidden = true;
      n++;
      more.hidden = false;
      more.textContent = "+" + n;
    }
    c.classList.remove("fit");
  });
}
addEventListener("resize", fdFit);
let fd = null; // 開いているプルダウン { k }
function fdRender() {
  let box = document.getElementById("fdBox");
  if (!box) {
    box = document.createElement("div");
    box.id = "fdBox";
    document.body.appendChild(box);
  }
  const pill = fd && document.querySelector(`#main [data-fdk="${fd.k}"]`);
  document.documentElement.classList.toggle("fdopen", !!(fd && pill));
  if (!fd || !pill) return (box.innerHTML = "");
  const old = box.querySelector(".fd-list"),
    sc = old ? old.scrollTop : 0,
    oq = box.querySelector("#fdq"),
    qv = oq ? oq.value : "";
  const [, name] = FD_CATS().find(c => c[0] === fd.k) || [, ""];
  const sel = fdSel(fd.k);
  const one = FD_ONE(fd.k);
  const all = FD_FIX(fd.k) ? "" : `<button type="button" class="fd-row fd-all${sel.length ? "" : " on"}" role="option" aria-selected="${!sel.length}" data-fdclr="1"><i class="fd-box${one ? " rad" : ""}">${sel.length ? "" : ICS.ck}</i><span class="fd-l">全て</span></button>`;
  const rows = all + fdOpts(fd.k)
    .filter(o => FD_FIX(fd.k) || fd.k === "st" || fd.k === "sub" || o.n || sel.includes(o.v))
    .map(o => {
      const on = sel.includes(o.v);
      return `<button type="button" class="fd-row${on ? " on" : ""}" role="option" aria-selected="${on}" data-fdv="${esc(o.v)}" data-lab="${esc(norm(o.lab))}"><i class="fd-box${one ? " rad" : ""}">${on ? ICS.ck : ""}</i>${o.dot || ""}<span class="fd-l">${esc(o.lab)}</span>${o.n == null ? "" : `<small>${o.n.toLocaleString()}</small>`}</button>`;
    })
    .join("");
  box.innerHTML = `<div class="fd-bg" data-fdclose="1"></div><div class="fd" role="dialog" aria-label="${esc(name)}">
    <div class="fd-hd"><b>${esc(name)}</b><small>${one ? "1つ選べます" : "いくつでも選べます"}</small></div>
    ${AD().srch[fd.k] ? `<input class="u-input fd-q" id="fdq" type="search" autocomplete="off" placeholder="${AD().srch[fd.k]}" aria-label="探す" value="${esc(qv)}">` : ""}
    <div class="fd-list" role="listbox" aria-multiselectable="${!one}">${rows || '<p class="fd-none">選べるものがありません</p>'}</div>
    <div class="fd-ft"><button type="button" class="fd-go" data-fdclose="1">${fdGoLab()}</button></div></div>`;
  fdPlace(box.querySelector(".fd"));
  const l = box.querySelector(".fd-list");
  l.scrollTop = sc;
  if (qv) fdFilter(qv);
}
/* 下のボタン：一覧の上と同じ件数 */
const fdGoLab = () => `${(document.querySelector("#main .lhcnt b") || {}).textContent || "0"}${AD().unit}を表示`;
function fdSync() {
  const box = document.getElementById("fdBox");
  const el = box && box.querySelector(".fd");
  if (!fd || !el) return fdRender();
  const sel = fdSel(fd.k);
  box.querySelectorAll(".fd-row").forEach(b => {
    const on = b.classList.contains("fd-all") ? !sel.length : sel.includes(b.dataset.fdv);
    b.classList.toggle("on", on);
    b.setAttribute("aria-selected", on);
    b.querySelector(".fd-box").innerHTML = on ? ICS.ck : "";
  });
  box.querySelector(".fd-go").textContent = fdGoLab();
  fdPlace(el);
}
/* プルダウンの位置：開いた項目のボタンのすぐ下 */
function fdPlace(el) {
  const pill = document.querySelector(`#main [data-fdk="${fd.k}"]`);
  if (!pill) return;
  const r = pill.getBoundingClientRect();
  const w = Math.min(Math.max(r.width, 260), 340, innerWidth - 24);
  el.style.width = w + "px";
  el.style.left = Math.max(12, Math.min(r.left, innerWidth - w - 12)) + "px";
  const nav = !IS_PC() && document.querySelector(".tbwrap");
  const bottom = nav ? nav.getBoundingClientRect().top - 12 : innerHeight - 16;
  el.style.top = r.bottom + 6 + "px";
  el.style.maxHeight = Math.max(260, bottom - r.bottom - 6) + "px";
}
const fdFilter = v => {
  const q = norm(v || "");
  document.querySelectorAll("#fdBox .fd-row:not(.fd-all)").forEach(b => (b.hidden = !!q && !b.dataset.lab.includes(q)));
};
document.addEventListener("input", e => e.target.id === "fdq" && fdFilter(e.target.value));
addEventListener("resize", () => fd && fdSync());

/* ---------- ジャンルごとの中身（ライブラリ・YouTube・シリーズ・主題歌で同じ形の箱とタブを使う） ---------- */
const AD_L = {
  cats: FD_CATS_L,
  sel: fdSelL,
  opts: fdOptsL,
  toggle: fdToggleL,
  clear: fdClearL,
  lab: fdLabL,
  one: FD_ONE_L,
  fix: FD_FIX_L,
  snap: tabSnapL,
  apply: tabApplyL,
  desc: tabDescL,
  clearAll: () => TAB_F.forEach(k => (state[k] = cp(TAB_BLANK[k]))),
  q: () => state.q,
  setQ: v => (state.q = v),
  qid: "q",
  qph: "タイトルで検索",
  unit: "件",
  srch: { series: "シリーズ名で探す", cour: "例：2025" },
  view: () => state.view,
  vattr: "data-lview",
  persist: saveUI,
};
/* 項目の決まり（F：key → { name, get, set, opts, one, fix, lab, def }）から、箱・タブに要る動きを作る */
function mkAD(o) {
  const F = o.F;
  const keys = Object.keys(F);
  const lab = (k, v) => (F[k].lab ? F[k].lab(v) : ((F[k].list || []).find(x => x[0] === v) || [, v])[1]);
  const ad = {
    ...o,
    cats: () => keys.filter(k => !F[k].hide || !F[k].hide()).map(k => [k, F[k].name]),
    sel: k => F[k].get(),
    opts: k => (F[k].fix ? F[k].list.map(([v, l]) => ({ v, lab: l })) : F[k].opts()),
    toggle: (k, v) => {
      const s = F[k].get();
      F[k].set(F[k].fix ? [v] : F[k].one ? (s.includes(v) ? [] : [v]) : s.includes(v) ? s.filter(x => x !== v) : [...s, v]);
      state.limit = 200;
    },
    clear: k => F[k].set([]),
    lab,
    one: k => !!(F[k].one || F[k].fix),
    fix: k => !!F[k].fix,
    snap: () => ({ ...Object.fromEntries(keys.map(k => [k, [...F[k].get()]])), q: o.q() }),
    apply: f => {
      keys.forEach(k => F[k].set(Array.isArray(f[k]) ? [...f[k]] : F[k].def ? [...F[k].def] : []));
      o.setQ(f.q || "");
      state.limit = 200;
    },
    clearAll: () => keys.forEach(k => !F[k].fix && F[k].set([])),
    desc: f =>
      [...keys.filter(k => !F[k].fix && (f[k] || []).length).map(k => (f[k] || []).map(v => lab(k, v)).join("・")), f.q ? `「${f.q}」` : ""].filter(Boolean).join("・") ||
      "条件なし（全部）",
  };
  return ad;
}
/* 端末に覚えた選択（文字の配列だけ受け付ける） */
const lsArrs = (key, ks) => {
  const o = ls.get(key) || {};
  return Object.fromEntries(ks.map(k => [k, Array.isArray(o[k]) ? o[k].filter(v => typeof v === "string") : []]));
};
/* 選んだ値の数（その項目だけ外して数える） */
const cntBy = (pass, k, l, f) => l.filter(x => pass(x, k) && f(x)).length;

/* ===== YouTube ===== */
const yx = lsArrs("adb.v3.ytx", ["au", "cat", "grp"]);
const ytGk = x => ytCat(x) + "|" + (ytCat(x) ? ytGrp(x) : "");
const ytGkLab = k => {
  const [c, g] = k.split("|");
  return !c ? "ジャンル未設定" : g ? `${c}・${g}` : `${c}（分類なし）`;
};
const ytQOk = x => {
  const qs = yst.q ? yst.q.split(/[\s　]+/).map(norm).filter(Boolean) : [];
  return !qs.length || (h => qs.every(q => h.includes(q)))(norm(x.t + " " + x.a + " " + x.g + " " + ytCat(x)));
};
const ytMissOk = x => !yst.missOnly || (l => (yst.missKey ? l.some(m => m.k === yst.missKey) : l.length > 0))(ytMissingOf(x));
const ytPass = (x, skip) =>
  (skip === "au" || !yx.au.length || yx.au.includes(x.a)) &&
  (skip === "cat" || !yx.cat.length || yx.cat.includes(ytCat(x))) &&
  (skip === "grp" || !yx.grp.length || yx.grp.includes(ytGk(x))) &&
  (skip === "st" || !yst.pri.length || yst.pri.includes(ytSt(x) || UNSEEN)) &&
  (skip === "miss" || ytMissOk(x)) &&
  ytQOk(x);
const ADS = {};
ADS.yt = mkAD({
  q: () => yst.q,
  setQ: v => (yst.q = v),
  qid: "ytq",
  qph: "動画タイトル・投稿者で検索",
  unit: "本",
  srch: {},
  view: () => yst.view,
  vattr: "data-yview",
  persist: () => (saveYtUI(), ls.set("adb.v3.ytx", yx)),
  F: {
    st: {
      name: "ステータス",
      get: () => yst.pri,
      set: l => (yst.pri = l),
      lab: stLabel,
      opts: () => [UNSEEN, ...YT_STATUS].map(v => ({ v, lab: stLabel(v), n: cntBy(ytPass, "st", ytItems, x => (ytSt(x) || UNSEEN) === v), dot: `<i class="fst-dot s-${esc(v)}"></i>` })),
    },
    au: {
      name: "投稿者",
      get: () => yx.au,
      set: l => (yx.au = l),
      opts: () => [...new Set([...ytAuthors(), ...ytItems.map(x => x.a).filter(Boolean)])].map(v => ({ v, lab: (EMO[v] ? EMO[v] + " " : "") + v, n: cntBy(ytPass, "au", ytItems, x => x.a === v) })),
    },
    cat: {
      name: "ジャンル",
      get: () => yx.cat,
      set: l => (yx.cat = l),
      opts: () => [SOLO, COLLAB].map(v => ({ v, lab: v, n: cntBy(ytPass, "cat", ytItems, x => ytCat(x) === v) })),
    },
    grp: {
      name: "分類",
      get: () => yx.grp,
      set: l => (yx.grp = l),
      lab: ytGkLab,
      opts: () => {
        const ks = [...M("soloGroups").map(g => SOLO + "|" + g), SOLO + "|", ...ytSubs().map(g => COLLAB + "|" + g), COLLAB + "|", "|"];
        ytItems.forEach(x => !ks.includes(ytGk(x)) && ks.push(ytGk(x)));
        return ks.map(v => ({ v, lab: ytGkLab(v), n: cntBy(ytPass, "grp", ytItems, x => ytGk(x) === v) }));
      },
    },
    miss: {
      name: "要確認",
      one: true,
      get: () => (yst.missOnly ? [yst.missKey || "*"] : []),
      set: l => ((yst.missOnly = !!l[0]), (yst.missKey = l[0] && l[0] !== "*" ? l[0] : "")),
      lab: v => (v === "*" ? "あり" : v),
      opts: () => {
        const base = ytItems.filter(x => ytPass(x, "miss"));
        const mc = {};
        base.forEach(x => ytMissingOf(x).forEach(m => (mc[m.k] = (mc[m.k] || 0) + 1)));
        return [{ v: "*", lab: "要確認のある動画（全部）", n: base.filter(x => ytMissingOf(x).length).length }, ...YT_MISS_KEYS.map(v => ({ v, lab: v, n: mc[v] || 0 }))];
      },
    },
    sort: { name: "並び順", fix: true, list: YT_SORTS, get: () => [yst.sort], set: l => (yst.sort = l[0] || "new"), def: ["new"] },
    ygrp: { name: "グループ", fix: true, list: YT_GRPS, get: () => [yst.grp], set: l => (yst.grp = l[0] || "genre"), def: ["genre"] },
  },
});
/* 見出しの「すべて閉じる・開く」の印を取り出して、タブの行の右端のボタンにする */
function gallOf(body) {
  const gm = /<span class="gbulk" data-keys="([^"]*)" data-all="([^"]*)"><\/span>/.exec(body);
  if (!gm) return [body, ""];
  const cl = gm[2] === "closed";
  return [
    body.replace(gm[0], ""),
    `<button type="button" class="gall" data-gall="${cl ? "open" : "close"}" data-keys="${gm[1]}" aria-label="見出しをすべて${cl ? "開く" : "閉じる"}" title="見出しをすべて${cl ? "開く" : "閉じる"}">${cl ? GALL_OPEN_IC : GALL_CLOSE_IC}<span>すべて${cl ? "開く" : "閉じる"}</span></button>`,
  ];
}
/* YouTube の一覧：ジャンル別（見出しは一人実況・シリーズ など）か年別（初回投稿日の年）。タイトル順・追加した順は見出しなし */
function renderYt() {
  tabSync();
  if (!lhOpen) fd = null;
  const list = ytItems.filter(x => ytPass(x)).sort(ytSortFn());
  const n = list.length;
  let body = "";
  if (!n) body = '<p class="empty">条件に合う動画はありません。</p>';
  else if (yst.grp !== "year") body = ytGenreGroups(list);
  else if (yst.sort === "title" || yst.sort === "added") body = `<section class="cgroup">${ytBox(list)}</section>`;
  else {
    const by = new Map();
    list.forEach(x => {
      const y = String(x.up || "").slice(0, 4) || "?";
      if (!by.has(y)) by.set(y, []);
      by.get(y).push(x);
    });
    const asc = yst.sort === "old";
    const years = [...by.keys()].sort((a, b) => (a === "?" ? 1 : b === "?" ? -1 : asc ? a - b : b - a));
    body =
      bulkBtns(years.map(y => "yt:" + y)) +
      years
        .map(y => {
          const key = "yt:" + y;
          const l = by.get(y);
          return `<section class="cgroup">${gHead(key, y === "?" ? "初回投稿日不明" : `${y}年`, l.length + "本")}${collapsed.has(key) ? "" : ytBox(l)}</section>`;
        })
        .join("");
  }
  const [b2, gall] = gallOf(body);
  return lhTopHtml(n, n, gall) + (lhOpen ? lhPanelHtml() : "") + b2;
}

/* ===== シリーズ ===== */
const srx = lsArrs("adb.v3.srx", ["kind", "cat", "g", "prog"]);
const SR_KL = [
  ["ser", "シリーズ"],
  ["single", "単発"],
  ["unset", "未登録"],
];
const SR_GL = [
  ["a", "アニメ"],
  ["d", "ドラマ・実写"],
];
const SR_PL = [
  ["left", "未視聴あり"],
  ["done", "見終わった"],
];
const srLeft = x => x.want + x.now > 0;
const srDone = x => x.want + x.now === 0 && x.done > 0;
let srEnts = [];
const srBuild = () => {
  const one = (i, type) => ({ type, it: i, name: i.t || "", main: i.k === "a" ? "a" : "d", cat: "", done: i.s === "視聴済み" ? 1 : 0, now: i.s === "視聴中" ? 1 : 0, want: !i.s || i.s === "未視聴" || i.s === NEXT ? 1 : 0, drop: i.s === "見ない" ? 1 : 0, last: String(i.from || "") });
  return [...seriesStats().map(x => ({ ...x, type: "ser" })), ...items.filter(i => !i.series).map(i => one(i, nofHas(i, "ser") ? "single" : "unset"))];
};
const srPass = (x, skip) =>
  (skip === "kind" || !srx.kind.length || srx.kind.includes(x.type)) &&
  (skip === "cat" || !srx.cat.length || (x.type === "ser" && srx.cat.includes(x.cat || "none"))) &&
  (skip === "g" || !srx.g.length || srx.g.includes(x.main)) &&
  (skip === "prog" || !srx.prog.length || srx.prog.some(p => (p === "left" ? srLeft(x) : srDone(x)))) &&
  (!lui.q || norm(x.name + " " + (x.cat || "")).includes(norm(lui.q)));
const srOpts = (k, list, f) => list.map(([v, lab]) => ({ v, lab, n: cntBy(srPass, k, srEnts, x => f(x, v)) }));
ADS.sr = mkAD({
  q: () => lui.q,
  setQ: v => (lui.q = v),
  qid: "lq",
  qph: "シリーズ名で検索",
  unit: "件",
  srch: { cat: "大分類で探す" },
  persist: () => (saveLists(), ls.set("adb.v3.srx", srx)),
  F: {
    kind: { name: "種類", get: () => srx.kind, set: l => (srx.kind = l), list: SR_KL, opts: () => srOpts("kind", SR_KL, (x, v) => x.type === v) },
    cat: {
      name: "大分類",
      hide: () => !M("seriesCats").length,
      get: () => srx.cat,
      set: l => (srx.cat = l),
      lab: v => (v === "none" ? "未分類" : v),
      opts: () => srOpts("cat", [...M("seriesCats").map(c => [c, c]), ["none", "未分類"]], (x, v) => x.type === "ser" && (x.cat || "none") === v),
    },
    g: { name: "ジャンル", get: () => srx.g, set: l => (srx.g = l), list: SR_GL, opts: () => srOpts("g", SR_GL, (x, v) => x.main === v) },
    prog: { name: "見た作品", get: () => srx.prog, set: l => (srx.prog = l), list: SR_PL, opts: () => srOpts("prog", SR_PL, (x, v) => (v === "left" ? srLeft(x) : srDone(x))) },
    sort: { name: "並び順", fix: true, list: SR_SORTS, get: () => [lst.sr.sort], set: l => (lst.sr.sort = l[0] || "count"), def: ["count"] },
    sgrp: { name: "グループ", fix: true, list: SR_GRPS, get: () => [lst.sr.grp], set: l => (lst.sr.grp = l[0] || "none"), def: ["none"] },
  },
});
function renderSeries() {
  tabSync();
  srEnts = srBuild();
  const f = lst.sr;
  const cats = M("seriesCats");
  const S = { count: (a, b) => (b.l ? b.l.length : 1) - (a.l ? a.l.length : 1), name: (a, b) => a.name.localeCompare(b.name, "ja"), new: (a, b) => b.last.localeCompare(a.last), left: (a, b) => b.want + b.now - (a.want + a.now) };
  const TO = { ser: 0, single: 1, unset: 2 };
  const list = srEnts.filter(x => srPass(x)).sort((a, b) => TO[a.type] - TO[b.type] || (S[f.sort] || S.count)(a, b) || a.name.localeCompare(b.name, "ja"));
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
  const cardOf = x => (x.type === "ser" ? card(x) : singleCard(x));
  const shown = list.slice(0, state.limit);
  const sec = (lab, l, all, unit) => (l.length ? `<section class="mugrp"><h3 class="muh">${esc(lab)}<small>${all.length}${unit}</small></h3><div class="srlist">${l.map(cardOf).join("")}</div></section>` : "");
  const typeSecs = (l, all, flat) => {
    const types = [...new Set(all.map(x => x.type))];
    if (flat && types.length === 1) return `<div class="srlist">${l.map(cardOf).join("")}</div>`;
    return [
      ["ser", flat ? "シリーズ" : "", "シリーズ"],
      ["single", "単発作品", "作品"],
      ["unset", "未登録の作品", "作品"],
    ]
      .map(([t, lab, unit]) => {
        const a = l.filter(x => x.type === t);
        if (!a.length) return "";
        return lab ? sec(lab, a, all.filter(x => x.type === t), unit) : `<div class="srlist">${a.map(cardOf).join("")}</div>`;
      })
      .join("");
  };
  let body = "";
  if (f.grp === "cat") {
    const ser = shown.filter(x => x.type === "ser");
    body =
      [...cats.map(c => [c, c]), ["", "未分類"]].map(([c, lab]) => sec(lab, ser.filter(x => (x.cat || "") === c), list.filter(x => x.type === "ser" && (x.cat || "") === c), "シリーズ")).join("") +
      typeSecs(
        shown.filter(x => x.type !== "ser"),
        list.filter(x => x.type !== "ser"),
        false,
      );
  } else if (f.grp === "genre") {
    body = SR_GL.map(([g, lab]) => sec(lab, shown.filter(x => x.main === g), list.filter(x => x.main === g), "件")).join("");
  } else body = typeSecs(shown, list, true);
  const n = list.length;
  const more = n > state.limit ? `<button type="button" class="u-btn wide more" id="more">さらに表示（残り${n - state.limit}件）</button>` : "";
  if (!lhOpen) fd = null;
  return lhTopHtml(n, n) + (lhOpen ? lhPanelHtml() : "") + (n ? body + more : `<p class="empty">${srEnts.length ? "条件に合う作品・シリーズはありません。" : "シリーズ・単発が設定された作品はまだありません。"}</p>`);
}

/* ===== 主題歌 ===== */
const mux = lsArrs("adb.v3.mux", ["t", "dl", "k"]);
const MU_DL = [
  ["no", "未DL"],
  ["yes", "DL済み"],
];
const MU_KL = [
  ["a", "アニメ"],
  ["d", "ドラマ・そのほか"],
];
const muQOk = r => !lui.q || norm(r.st + " " + r.ar + " " + r.it.t).includes(norm(lui.q));
const muPass = (r, skip) =>
  (skip === "t" || !mux.t.length || mux.t.includes(r.type)) &&
  (skip === "dl" || !mux.dl.length || mux.dl.includes(r.dl ? "yes" : "no")) &&
  (skip === "k" || !mux.k.length || mux.k.includes(r.it.k === "a" ? "a" : "d")) &&
  muQOk(r);
let muAll = [];
const muOpts = (k, list, f) => list.map(([v, lab]) => ({ v, lab, n: cntBy(muPass, k, muAll, r => f(r, v)) }));
ADS.mu = mkAD({
  q: () => lui.q,
  setQ: v => (lui.q = v),
  qid: "lq",
  qph: "曲名・アーティスト・作品名で検索",
  unit: "曲",
  srch: {},
  persist: () => (saveLists(), ls.set("adb.v3.mux", mux)),
  F: {
    t: { name: "種類", get: () => mux.t, set: l => (mux.t = l), opts: () => muOpts("t", MU_TYPES.map(t => [t, t]), (r, v) => r.type === v) },
    dl: { name: "ダウンロード", get: () => mux.dl, set: l => (mux.dl = l), list: MU_DL, opts: () => muOpts("dl", MU_DL, (r, v) => (v === "yes") === r.dl) },
    k: { name: "ジャンル", get: () => mux.k, set: l => (mux.k = l), list: MU_KL, opts: () => muOpts("k", MU_KL, (r, v) => (r.it.k === "a" ? "a" : "d") === v) },
    ord: { name: "並び順", fix: true, list: MU_ORDS, get: () => [lst.mu.ord], set: l => (lst.mu.ord = l[0] || "old"), def: ["old"] },
    mgrp: { name: "グループ", fix: true, list: MU_GRPS, get: () => [lst.mu.grp], set: l => (lst.mu.grp = l[0] || "ar"), def: ["ar"] },
  },
});
/* 主題歌の一覧：アーティスト別・作品別・種類別・分けない。並びは古い順（放送が古い作品から）・新しい順・曲名順 */
function renderSongs() {
  tabSync();
  if (!lhOpen) fd = null;
  muAll = songRows();
  const f = lst.mu;
  const TO = t => (MU_TYPES.indexOf(t) + 9) % 9;
  const dt = r => String(r.it.from || "");
  const dtOld = r => String(r.it.from || "9");
  const ORD = {
    old: (a, b) => dtOld(a).localeCompare(dtOld(b)) || a.it.t.localeCompare(b.it.t, "ja") || TO(a.type) - TO(b.type) || a.a - b.a,
    new: (a, b) => dt(b).localeCompare(dt(a)) || a.it.t.localeCompare(b.it.t, "ja") || TO(a.type) - TO(b.type) || a.a - b.a,
    name: (a, b) => a.st.localeCompare(b.st, "ja"),
  };
  const list = muAll.filter(r => muPass(r)).sort(ORD[f.ord] || ORD.old);
  const n = list.length;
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
    /* 見出しの並び：アーティストは名前順、種類はOP→ED→主題歌→挿入歌、作品は上の並び順どおり */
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
  const more = n > state.limit ? `<button type="button" class="u-btn wide more" id="more">さらに表示</button>` : "";
  return lhTopHtml(n, n) + (lhOpen ? lhPanelHtml() : "") + (n ? body + more : `<p class="empty">${muAll.length ? "条件に合う曲はありません。" : "まだ曲が登録されていません。"}</p>`);
}

const AD = () => ADS[state.mode] || AD_L;
const FD_CATS = () => AD().cats();
const fdSel = k => AD().sel(k);
const fdOpts = k => AD().opts(k);
const fdToggle = (k, v) => AD().toggle(k, v);
const fdClear = k => AD().clear(k);
const fdLab = (k, v) => AD().lab(k, v);
const FD_ONE = k => AD().one(k);
const FD_FIX = k => AD().fix(k);
const tabSnap = () => AD().snap();
const tabApply = f => AD().apply(f);
const tabDesc = f => AD().desc(f);

function lhTopHtml(rows, n, gall = "") {
  const cur = curTab();
  const dirty = tabDirty();
  const ad = AD();
  const extra = FD_CATS().filter(([k]) => !FD_FIX(k) && fdSel(k).length).length + (ad.q() ? 1 : 0);
  /* たたんでも検索の言葉は消さない（数字の札で「かかっている」ことが分かる） */
  const open = lhOpen;
  const cnt = `<span class="lhcnt"><b>${rows.toLocaleString()}</b>${ad.unit}${(ad === AD_L ? state.bund !== false : rows < n) ? `<small>（${n.toLocaleString()}作品）</small>` : ""}</span>`;
  const tog = `<button type="button" class="lhtog${open ? " open" : ""}" data-lhtog="1" aria-expanded="${open}" aria-label="絞り込み・検索" title="絞り込み・検索">${ICS.q}${ICS.f}<span class="lhtl">絞り込み・検索</span>${extra ? `<b class="lhtn">${extra}</b>` : ""}${ICS.cv}</button>`;
  const tabs = tabsOf()
    .map(t => `<button type="button" class="vt${t.id === cur.id ? " on" : ""}" data-vt="${esc(t.id)}" aria-pressed="${t.id === cur.id}" title="${esc(tabDesc(t.f))}"><span>${esc(t.name)}</span>${t.id === cur.id ? `<i class="vtdot${dirty ? "" : " off"}"${dirty ? ' aria-label="変更あり"' : ""}></i>` : ""}</button>`)
    .join("");
  /* グリッドを選んでいるときにもう一度押すと、大→中→小→大と切り替わる */
  const g = ad.view && ad.view() === "grid",
    gs = gsz(),
    va = ad.vattr;
  const gn = { m: "s", s: "xs", xs: "m" }[gs] || "m";
  const glab = g ? `グリッド（${GSZ_L[gs]}・押すと${GSZ_L[gn]}）` : "グリッド";
  const vseg = !va ? "" : `<span class="vseg" role="group" aria-label="表示"><button type="button" class="vsg${g ? " on" : ""}" ${va}="grid" data-gsz="${g ? gn : gs}" aria-pressed="${g}" aria-label="${glab}" title="${glab}">${VM_IC[gs] || VM_IC.m}</button><button type="button" class="vsg${g ? "" : " on"}" data-lview="list" aria-pressed="${!g}" aria-label="リスト" title="リスト">${VM_IC.l}</button></span>`.replace('data-lview="list"', `${va}="list"`);
  const bar = dirty && !open
    ? `<div class="tdirty"><span><i class="vtdot"></i>「${esc(cur.name)}」の条件を変えています</span><span class="tdb"><button type="button" class="u-btn sm txt" data-tabreset="1">元に戻す</button><button type="button" class="u-btn sm" data-tabadd="1">新しいタブに</button><button type="button" class="u-btn sm pri" data-tabsave="1">保存</button></span></div>`
    : "";
  return `<div class="lhtop"><div class="lhrow1${(MODE_NAME[state.mode] || "").length > 5 ? " lhlong" : ""}">${libHead()}${cnt}<span class="lhr">${tog}${vseg}</span></div>
    <div class="vtabs" role="group" aria-label="タブ（保存した検索）">${tabs}${
      cur
        ? `<button type="button" class="vt vtadd" data-tabadd="1" aria-label="タブを追加" title="今の条件で新しいタブ">${ICS.plus}</button><button type="button" class="vt vtedit" data-qedit="1" aria-label="タブを編集" title="タブの名前・並び・削除">${ICS.pen}</button>`
        : `<button type="button" class="vt vtadd vtadd1" data-tabadd="1" title="今の条件をタブにして、あとで1回で呼び出せるようにする">${ICS.plus}<span>今の条件をタブに</span></button>`
    }${gall}</div>${bar}</div>`;
}
/* 保存していない変更：箱を開いているときは箱の下に出す（上の項目のボタンが動かないように） */
const tdirtyIn = () => {
  if (!tabDirty()) return "";
  return `<span class="tdin"><span class="tdmsg" title="「${esc(curTab().name)}」の条件を変えています"><i class="vtdot"></i>変更あり</span><span class="tdb"><button type="button" class="u-btn sm txt" data-tabreset="1">元に戻す</button><button type="button" class="u-btn sm" data-tabadd="1">新しいタブに</button><button type="button" class="u-btn sm pri" data-tabsave="1">保存</button></span></span>`;
};
function lhPanelHtml() {
  const ad = AD();
  const any = FD_CATS().some(([k]) => !FD_FIX(k) && fdSel(k).length) || ad.q();
  const dirty = tabDirty();
  return `<div class="lhq">${ICS.q}<input class="u-input" id="${ad.qid}" type="search" enterkeyhint="search" autocomplete="off" placeholder="${ad.qph}" value="${esc(ad.q())}" aria-label="${ad.qph}">${ad.q() ? '<button type="button" class="lhqx" data-lhqx="1" aria-label="検索の文字を消す">✕</button>' : ""}</div>
    <div class="lhpan"><p class="lhsec">絞り込み</p><div class="lhgrid">${FD_CATS().filter(([k]) => !FD_FIX(k)).map(fdField).join("")}<div class="fdw fdclrw"><button type="button" class="lhclr" data-lhclr="1" ${any ? "" : "disabled"}>条件をすべて解除</button></div></div>
    <p class="lhsec">並び替え・表示</p><div class="lhgrid">${FD_CATS().filter(([k]) => FD_FIX(k)).map(fdField).join("")}</div>
    ${dirty ? `<div class="lhopt">${tdirtyIn()}</div>` : ""}</div>`;
}
/* ライブラリの一覧。件数は「まとめたシリーズを1件」と数えた数。シリーズをまとめているときは、作品の数もかっこの中にいつも出す */
function renderList() {
  /* コレクションの「おすすめ」は別の画面（season.js） */
  if (state.mode === "rc") return renderRc();
  if (!state.xser) tabSync();
  const list = filtered();
  const body = list.length ? groupedHtml(list) : "";
  const rows = list.length ? state._rows || list.length : 0;
  const empty = `<p class="empty">${state.q ? `「${esc(state.q)}」に一致する作品はありません。` : "条件に合う作品はありません。"}</p>`;
  /* シリーズをまたいで見ているとき（作品の詳細のシリーズ名から）は今までの形 */
  if (state.xser) {
    const sortHtml = sortSteps([
      { h: "グループ", attr: "data-grp", cur: state.grp, opts: GROUPS },
      { h: "並び替え", attr: "data-sort", cur: state.sort, opts: SORTS },
    ]);
    const panel = { st: () => `<div class="dd-list">${fSubBody("st")}</div>`, sort: () => sortHtml }[state.fOpen];
    const searching = state.qOpen || !!state.q;
    return `${searching ? fSearchHtml() : ""}<div class="fwrap">${searching ? "" : fBarHtml()}${fPopHtml(panel ? panel() : "")}</div>${fSumHtml()}${fshCount(list.length, "件", state.q)}<div id="fshBox">${fSheetHtml()}</div>${list.length ? body : empty}`;
  }
  const open = lhOpen;
  if (!open) fd = null;
  const [b2, gall] = gallOf(body);
  return `${lhTopHtml(rows, list.length, gall)}${open ? lhPanelHtml() : ""}${list.length ? b2 : empty}`;
}
document.addEventListener(
  "click",
  e => {
    const t = e.target.closest && e.target.closest("[data-vt],[data-lhtog],[data-lhqx],[data-lhclr],[data-tabadd],[data-tabsave],[data-tabreset],[data-fdx],[data-fdk],[data-fdv],[data-fdclr],[data-fdclose],[data-sertog]");
    if (!t) return;
    e.stopPropagation();
    e.preventDefault();
    const d = t.dataset;
    /* 条件を変えたら端末に覚えてから描き直す（タブがないときも、次に開いたとき同じ条件で出るように） */
    const redraw = () => (AD().persist(), render());
    if (d.sertog) serOpen.has(d.sertog) ? serOpen.delete(d.sertog) : serOpen.add(d.sertog);
    else if (d.fdclose) {
      /* 外を押して閉じたとき、押した所が別の項目の欄なら、そのままその欄を開く */
      let next = null;
      if (t.classList.contains("fd-bg")) {
        t.style.pointerEvents = "none";
        const u = document.elementFromPoint(e.clientX, e.clientY);
        t.style.pointerEvents = "";
        const f = u && u.closest && u.closest("#main [data-fdk]");
        if (f && !u.closest("[data-fdx]")) next = f.dataset.fdk;
      }
      fd = next ? { k: next } : null;
      render();
      return fdRender();
    } else if (d.fdx) {
      /* 欄の中の札の✕（プルダウンは開いたまま、数字だけ変える） */
      fdToggle(d.fdx, d.v);
      redraw();
      return fd && fdSync();
    } else if (d.fdk) {
      fd = fd && fd.k === d.fdk ? null : { k: d.fdk };
      state.fOpen = "";
      render();
      return fdRender();
    } else if ((d.fdv != null || d.fdclr) && fd) {
      /* 押したらすぐ一覧に反映。プルダウンは作り直さず、印と数字だけ変える（ちらつかないように） */
      d.fdclr ? fdClear(fd.k) : fdToggle(fd.k, d.fdv);
      /* 1つだけ選ぶ項目は、選んだら閉じる */
      if (FD_ONE(fd.k) && !d.fdclr) fd = null;
      redraw();
      return fd ? fdSync() : fdRender();
    } else if (d.tabsave) {
      const cur = curTab();
      if (cur) {
        tabsSet(tabsOf().map(x => (x.id === cur.id ? { ...x, f: tabSnap() } : x)));
        toast(`「${cur.name}」に保存しました`);
      }
    } else if (d.tabreset) {
      const cur = curTab();
      if (cur) tabApply(cur.f);
      fd = null;
    } else if (d.lhtog) {
      /* 開く・たたむだけ（たたんでも検索の言葉・絞り込みは消さない） */
      lhOpen = !lhOpen;
      state.fOpen = "";
      fd = null;
      redraw();
      if (lhOpen && IS_PC()) setTimeout(() => $("#" + AD().qid)?.focus({ preventScroll: true }), 0);
      return;
    } else if (d.lhqx) {
      AD().setQ("");
      redraw();
      return $("#" + AD().qid)?.focus();
    } else if (d.lhclr) {
      AD().clearAll();
      fd = null;
    } else if (d.tabadd) {
      const l = tabsOf();
      const id = "c" + Date.now().toString(36);
      tabsSet([...l, { id, name: `新しいタブ${l.length + 1}`, f: tabSnap() }]);
      tabCur[state.mode] = id;
      ls.set("adb.v3.tabCur", tabCur);
      qe = { l: tabsOf().map(x => ({ ...x })), focus: id };
      render();
      return qeRender();
    } else if (d.vt) {
      tabGo(d.vt);
      fd = null;
      state.fOpen = "";
    }
    redraw();
  },
  true,
);
/* 検索窓に入力している間は、検索窓だけ残してまわりを入れかえる（入力中の文字・変換が消えないように）。入れかえたら true（view.js の setMain から呼ぶ） */
function keepSearchBox(main, html) {
  const oq = main.querySelector(":scope > .lhq");
  if (!oq || document.activeElement !== oq.querySelector("input") || !html.includes('<div class="lhq">')) return false;
  const t = document.createElement("template");
  t.innerHTML = html;
  const nq = [...t.content.children].find(n => n.classList.contains("lhq"));
  if (!nq) return false;
  const before = [],
    after = [];
  let seen = false;
  [...t.content.childNodes].forEach(n => (n === nq ? (seen = true) : (seen ? after : before).push(n)));
  [...main.childNodes].forEach(n => n !== oq && n.remove());
  oq.before(...before);
  oq.after(...after);
  const ox = oq.querySelector(".lhqx"),
    nx = nq.querySelector(".lhqx");
  if (ox && !nx) ox.remove();
  if (!ox && nx) oq.appendChild(nx);
  return true;
}

/* ===== タブの編集：名前・並び替え・削除 ===== */
const QE_DEL = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>';
let qe = null; // 編集中：{ l: タブの並び, focus: 名前の欄にカーソルを置くタブ }
function qeHtml() {
  if (!qe) return "";
  const rows = qe.l
    .map(
      (t, i) => `<div class="qerow" data-sortrow data-qi="${i}">${GRIP("qc")}
      <div class="qeinfo"><input class="qename" data-qename="${i}" maxlength="20" value="${esc(t.name)}" aria-label="タブの名前" autocomplete="off"><small>条件：${esc(tabDesc(t.f).replace("条件なし", "なし"))}</small></div>
      <button type="button" class="qedel" data-qedel="${i}" aria-label="${esc(t.name)}を削除" title="削除">${QE_DEL}</button>
    </div>`,
    )
    .join("");
  return `<div class="qe-bg" data-qeclose="1"></div><section class="qe" role="dialog" aria-modal="true" aria-label="タブの編集">
    <div class="qe-hd"><h2>タブの編集（${MODE_NAME[state.mode]}）</h2><button type="button" class="qebtn pri" data-qedone="1">完了</button></div>
    <p class="qe-note">名前を押すと変えられます。⠿を上下に動かすと並び替えます。</p>
    <div class="qe-list">${rows}</div>
    <div class="qe-ft"><button type="button" class="qeadd" data-tabadd="1">＋ 今の条件で新しいタブ</button></div></section>`;
}
function qeRender() {
  let box = document.getElementById("qeBox");
  if (!box) {
    box = document.createElement("div");
    box.id = "qeBox";
    document.body.appendChild(box);
  }
  const sc = box.querySelector(".qe-list")?.scrollTop || 0;
  box.innerHTML = qeHtml();
  const l = box.querySelector(".qe-list");
  if (l) l.scrollTop = sc;
  document.documentElement.classList.toggle("qeopen", !!qe);
  if (qe && qe.focus) {
    const i = qe.l.findIndex(t => t.id === qe.focus);
    const inp = box.querySelector(`[data-qename="${i}"]`);
    qe.focus = null;
    if (inp) {
      inp.focus();
      inp.select();
      inp.closest(".qerow").scrollIntoView({ block: "nearest" });
    }
  }
}
SORT_DONE.qc = (box, rows) => {
  qe.l = rows.map(r => qe.l[+r.dataset.qi]);
  tabsSet(qe.l);
  qeRender();
  render();
};
/* 名前：打っている間は手元だけ変え、欄を離れたとき（Enter・完了でも）に保存する（1文字ごとに保存しないように） */
document.addEventListener("input", e => {
  const i = e.target.dataset && e.target.dataset.qename;
  if (i == null || !qe) return;
  qe.l[+i].name = e.target.value.trim() || qe.l[+i].name;
});
const qeSave = () => qe && JSON.stringify(qe.l) !== JSON.stringify(tabsOf()) && (tabsSet(qe.l.map(x => ({ ...x }))), render());
document.addEventListener("change", e => {
  const i = e.target.dataset && e.target.dataset.qename;
  if (i == null || !qe) return;
  e.target.value = qe.l[+i].name;
  qeSave();
});
document.addEventListener(
  "click",
  e => {
    const t = e.target.closest && e.target.closest("[data-qedit],[data-qeclose],[data-qedone],[data-qedel]");
    if (!t) return;
    e.stopPropagation();
    e.preventDefault();
    const d = t.dataset;
    if (d.qedit) qe = { l: tabsOf().map(x => ({ ...x })) };
    else if (d.qeclose || d.qedone) {
      qeSave();
      qe = null;
    } else if (d.qedel && qe) {
      /* 今のタブを消したら、残りの先頭のタブの条件にする（タブが1つもなくなったら条件はそのまま） */
      const wasCur = (curTab() || {}).id === qe.l[+d.qedel].id;
      qe.l.splice(+d.qedel, 1);
      tabsSet(qe.l.map(x => ({ ...x })));
      const t = curTab();
      if (wasCur && t) tabApply(t.f);
    }
    render();
    qeRender();
  },
  true,
);
document.addEventListener("keydown", e => {
  if (e.key !== "Escape") return;
  if (fd) {
    fd = null;
    render();
    fdRender();
  } else if (qe) {
    qeSave();
    qe = null;
    qeRender();
    render();
  }
});
/* 項目の欄は Enter・スペースでも開く */
document.addEventListener("keydown", e => {
  if ((e.key === "Enter" || e.key === " ") && e.target.classList && e.target.classList.contains("fdf")) {
    e.preventDefault();
    e.target.click();
  }
});
/* 編集画面の中で Enter を押したら確定（フォームの送信はしない）。日本語の変換を確定する Enter では何もしない（途中で欄を離れると文字が2重に入るため） */
document.addEventListener("keydown", e => isEnter(e) && e.target.dataset && e.target.dataset.qename != null && e.target.blur());

/* ---------- ジャンル名の見出し：ジャンルはメニューの「ライブラリ」「コレクション」から選ぶ。画面の左上に今のジャンル名（押しても選べる） ---------- */
const GP_IC = {
  ...LIB_IC,
  sr: '<path d="M12 3 3 7.5 12 12l9-4.5z"/><path d="m3 12 9 4.5 9-4.5M3 16.5 12 21l9-4.5"/>',
  mu: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  rc: '<path d="M11 3.5l1.9 5.1 5.1 1.9-5.1 1.9L11 17.5l-1.9-5.1L4 10.5l5.1-1.9z"/><path d="M18.5 15v5M16 17.5h5"/>',
};
const GP_CV = '<svg class="lhcv" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
const libHead = () =>
  `<button type="button" class="lhd" data-gpick="head" aria-haspopup="menu" aria-expanded="${!!gpk}" aria-label="${MODE_NAME[state.mode]}（押すと切り替え）" title="切り替え"><svg class="lhic" viewBox="0 0 24 24" aria-hidden="true">${GP_IC[state.mode]}</svg><span class="lhn">${MODE_NAME[state.mode]}</span>${GP_CV}</button>`;
/* 「表示」メニュー：グリッド・リストと見出しの開閉を、アイコン付きの切り替えボタンに */
const VM_IC = {
  m: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/></svg>',
  s: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><rect x="4" y="4" width="4" height="4" rx="1"/><rect x="10" y="4" width="4" height="4" rx="1"/><rect x="16" y="4" width="4" height="4" rx="1"/><rect x="4" y="10" width="4" height="4" rx="1"/><rect x="10" y="10" width="4" height="4" rx="1"/><rect x="16" y="10" width="4" height="4" rx="1"/><rect x="4" y="16" width="4" height="4" rx="1"/><rect x="10" y="16" width="4" height="4" rx="1"/><rect x="16" y="16" width="4" height="4" rx="1"/></svg>',
  l: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.2" fill="currentColor"/><circle cx="4.5" cy="12" r="1.2" fill="currentColor"/><circle cx="4.5" cy="18" r="1.2" fill="currentColor"/></svg>',
  xs: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><rect x="4" y="4" width="3" height="3" rx=".7"/><rect x="8.5" y="4" width="3" height="3" rx=".7"/><rect x="13" y="4" width="3" height="3" rx=".7"/><rect x="17.5" y="4" width="3" height="3" rx=".7"/><rect x="4" y="8.5" width="3" height="3" rx=".7"/><rect x="8.5" y="8.5" width="3" height="3" rx=".7"/><rect x="13" y="8.5" width="3" height="3" rx=".7"/><rect x="17.5" y="8.5" width="3" height="3" rx=".7"/><rect x="4" y="13" width="3" height="3" rx=".7"/><rect x="8.5" y="13" width="3" height="3" rx=".7"/><rect x="13" y="13" width="3" height="3" rx=".7"/><rect x="17.5" y="13" width="3" height="3" rx=".7"/><rect x="4" y="17.5" width="3" height="3" rx=".7"/><rect x="8.5" y="17.5" width="3" height="3" rx=".7"/><rect x="13" y="17.5" width="3" height="3" rx=".7"/><rect x="17.5" y="17.5" width="3" height="3" rx=".7"/></svg>',
};
const VM_LAB = { "グリッド（ふつう）": ["大", VM_IC.m], "グリッド（小さめ）": ["中", VM_IC.s], "グリッド（小）": ["小", VM_IC.xs], リスト: ["リスト", VM_IC.l], すべて開く: ["すべて開く", GALL_OPEN_IC], すべて閉じる: ["すべて閉じる", GALL_CLOSE_IC] };
const vmRestyle = body =>
  body
    .replace(/<button type="button" class="vm-row( on)?" role="menuitemradio" aria-checked="(true|false)" ([^>]*)><span>([^<]*)<\/span>(?:<svg[\s\S]*?<\/svg>)?<\/button>/g, (m, on, ck, at, lab) => {
      const [l, ic] = VM_LAB[lab] || [lab, ""];
      return `<button type="button" class="vm-seg${on || ""}" role="menuitemradio" aria-checked="${ck}" ${at}>${ic}<span>${l}</span></button>`;
    })
    .replace(/(<p class="vm-h">[^<]*<\/p>)((?:<button type="button" class="vm-seg[\s\S]*?<\/button>)+)/g, '$1<span class="vm-segs">$2</span>')
    .replace('<span class="vmenu" role="menu"', '<span class="vmenu vm2" role="menu"');
/* 上の部分を新しい形にしていない画面（次に見る・シリーズをまたぐ表示）：表示メニューの見た目をそろえ、ジャンル名の見出しを入れる（view.js の render から呼ぶ） */
function libHeadPlace(body) {
  body = vmRestyle(body);
  const g = NAV_OF(state.mode);
  if (g === "w" || g === "set" || state.xser || body.includes('class="lhtop"')) return body;
  if (body.includes('<div class="fbar">')) return body.replace('<div class="fbar">', `<div class="fbar lhrow${MODE_NAME[state.mode].length > 5 ? " lhlong" : ""}">${libHead()}<span class="lhsp"></span>`);
  if (body.includes('<div class="nx-bar">')) return body.replace('<div class="nx-bar">', `<div class="nx-bar lhrow">${libHead()}`);
  /* 検索中は見出しを出さない（検索欄を作り直さないため） */
  if (/^\s*<div class="ftools">/.test(body)) return body;
  return `<div class="lhrow solo">${libHead()}</div>` + body;
}
/* ジャンルを選ぶメニュー（PC：レールの横／見出しの下。スマホ：ドックの上／見出しの下） */
let gpk = null; // 開いている：{ from: "nav" | "head", g: "lib" | "col" }
const GP_CK = '<svg class="gpck" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
function gpRender() {
  let box = document.getElementById("gpBox");
  if (!box) {
    box = document.createElement("div");
    box.id = "gpBox";
    document.body.appendChild(box);
  }
  document.querySelectorAll("[data-gpick]").forEach(b => b.setAttribute("aria-expanded", String(!!gpk)));
  if (!gpk) return (box.innerHTML = "");
  const row = m =>
    `<button type="button" class="gprow${state.mode === m ? " on" : ""}" role="menuitemradio" aria-checked="${state.mode === m}" data-gpm="${m}"><svg class="gpic" viewBox="0 0 24 24" aria-hidden="true">${GP_IC[m]}</svg><span class="gpn">${MODE_NAME[m]}</span><b class="gpc">${modeCount(m).toLocaleString()}</b>${state.mode === m ? GP_CK : '<i class="gpck"></i>'}</button>`;
  /* コレクション：次に見る・おすすめ ／ シリーズ・主題歌 */
  /* 番組表：今週・来クール */
  const wrow = v =>
    `<button type="button" class="gprow${wkx.cour === v ? " on" : ""}" role="menuitemradio" aria-checked="${wkx.cour === v}" data-gpw="${v}"><svg class="gpic" viewBox="0 0 24 24" aria-hidden="true">${WK_IC[v]}</svg><span class="gpn">${v === "now" ? "今週" : "来クール"}</span><b class="gpc">${(n => (n == null ? "" : n.toLocaleString()))(v === "now" ? weekPool().length : ncList() && ncList().filter(x => !x.hid).length)}</b>${wkx.cour === v ? GP_CK : '<i class="gpck"></i>'}</button>`;
  const inner = gpk.g === "w" ? ["now", "next"].map(wrow).join("") : gpk.g === "col" ? `${["nx", "rc"].map(row).join("")}<div class="gp-sep"></div>${["sr", "mu"].map(row).join("")}` : LIB_MODES.map(row).join("");
  box.innerHTML = `<div class="gp-bg" data-gpclose="1"></div><div class="gp" role="menu" aria-label="${NAV_NAME[gpk.g]}"><p class="gp-h">${NAV_NAME[gpk.g]}</p>${inner}</div>`;
  const gp = box.querySelector(".gp");
  const anc = gpk.from === "head" ? document.querySelector("#main .lhd") : document.querySelector(`${IS_PC() ? "#sb" : "#bnav"} [data-nav="${gpk.g}"]`);
  if (!anc) return;
  const r = anc.getBoundingClientRect();
  gp.classList.toggle("up", gpk.from === "nav" && !IS_PC());
  if (gpk.from === "nav" && IS_PC()) {
    gp.style.left = r.right + 10 + "px";
    gp.style.top = Math.max(8, Math.min(r.top - 8, innerHeight - gp.offsetHeight - 8)) + "px";
  } else if (gpk.from === "nav") {
    const nav = document.querySelector(".tbwrap").getBoundingClientRect();
    gp.style.left = Math.max(12, Math.min(r.left + r.width / 2 - gp.offsetWidth / 2, innerWidth - gp.offsetWidth - 12)) + "px";
    gp.style.top = nav.top - gp.offsetHeight - 26 + "px";
  } else {
    gp.style.left = Math.max(12, Math.min(r.left, innerWidth - gp.offsetWidth - 12)) + "px";
    gp.style.top = r.bottom + 6 + "px";
  }
  (gp.querySelector(".gprow.on") || gp.querySelector(".gprow")).focus({ preventScroll: true });
}
const gpOpen = (from, g = NAV_OF(state.mode)) => {
  gpk = { from, g };
  gpRender();
};
const gpClose = () => {
  if (!gpk) return;
  gpk = null;
  gpRender();
};
addEventListener("resize", () => gpk && gpRender());
addEventListener("scroll", () => gpk && gpk.from === "head" && gpClose(), { passive: true });
document.addEventListener(
  "click",
  e => {
    const t = e.target.closest && e.target.closest('[data-nav="w"],[data-nav="lib"],[data-nav="col"],[data-gpick],[data-gpm],[data-gpw],[data-gpclose]');
    if (!t) return;
    e.stopPropagation();
    e.preventDefault();
    const d = t.dataset;
    if (d.gpclose) return gpClose();
    if (d.gpm) {
      gpClose();
      const wasX = leaveXser();
      if (!wasX && state.mode === d.gpm) return scrollTo({ top: 0, behavior: "smooth" });
      lhOpen = false;
      setMode(d.gpm);
      return goVT();
    }
    if (d.gpw) {
      gpClose();
      const wasX = leaveXser();
      if (!wasX && wkx.cour === d.gpw) return scrollTo({ top: 0, behavior: "smooth" });
      wkx.cour = d.gpw;
      wkxSave();
      return goVT();
    }
    if (d.gpick) return gpk ? gpClose() : gpOpen("head");
    /* メニューの「番組表」「ライブラリ」「コレクション」：ほかの画面からなら前に見ていたもの（ジャンル・今週／来クール）を開くだけ。もう一度押すと選ぶメニュー */
    if (gpk) return gpClose();
    const g = d.nav;
    if ($("#layer").innerHTML) close();
    closeDD();
    const wasX = leaveXser();
    if (wasX || NAV_OF(state.mode) !== g) {
      lhOpen = false;
      setMode(g === "w" ? "w" : navLast[g]);
      goVT();
    } else gpOpen("nav", g);
  },
  true,
);
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && gpk) gpClose();
});
/* プルダウンが出ている間は、後ろの一覧が動かないように（一覧の中だけ動かせる） */
const fdBlock = e => {
  if (fd && !(e.target.closest && e.target.closest(".fd-list"))) e.preventDefault();
};
document.addEventListener("wheel", fdBlock, { passive: false });
document.addEventListener("touchmove", fdBlock, { passive: false });
