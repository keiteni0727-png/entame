/* ===== ライブラリ改善（テスト）：①シリーズでまとめる ②よく使う絞り込みをタブに（Notion のビューのように1つ選ぶ）
   ③絞り込み・検索は折りたたみ（開くと検索窓と今の条件） ===== */
/* タブの設定（並び・表示・最初に開くタブ）。本番ではマスタ（master.qchips）に保存して端末をまたいで同じにする */
const QC_BASE = [
  { id: "視聴中", kind: "st", def: true },
  { id: "次に見る", kind: "st" },
  { id: "未視聴", kind: "st" },
  { id: "視聴済み", kind: "st", show: false },
  { id: "見ない", kind: "st", show: false },
  { id: "今クール", kind: "cour" },
  { id: "要確認", kind: "miss" },
  { id: "すべて", kind: "all" },
];
const qcList = () => {
  const saved = Array.isArray(master.qchips) ? master.qchips : [];
  const out = saved.filter(c => c.kind === "custom" || QC_BASE.some(b => b.id === c.id)).map(c => ({ ...c, kind: c.kind === "custom" ? "custom" : QC_BASE.find(b => b.id === c.id).kind }));
  QC_BASE.forEach(b => out.some(c => c.id === b.id) || out.push({ show: true, ...b }));
  /* 最初に開くタブは1つだけ */
  const d = out.findIndex(c => c.def);
  return out.map((c, i) => ({ show: true, ...c, def: i === (d < 0 ? 0 : d) }));
};
const qcSave = l => {
  master = { ...master, qchips: l };
  saveMaster();
};
const qNowCour = () => {
  const d = new Date();
  return d.getFullYear() + SEASONS[Math.floor(d.getMonth() / 3)];
};
/* タブの条件 */
const qcF = c => (c.kind === "custom" ? c.f : c.kind === "st" ? { sf: [c.id] } : c.kind === "cour" ? { cour: [qNowCour()] } : c.kind === "miss" ? { missOnly: true } : {});
const qcName = c => (c.kind === "custom" ? c.name : c.kind === "st" ? stLabel(c.id) : c.id);
const qcIs = c => (c.kind === "custom" ? svMatch(c.f) : svMatch({ ...qcF(c), sort: state.sort })) && !state.slot && state.sub === "all";
const qcCur = () => qcList().find(c => c.show && qcIs(c)) || qcList().find(qcIs);
function qcApply(c) {
  state.slot = "";
  state.sub = "all";
  state.q = "";
  svApply(c.kind === "custom" ? c.f : { ...qcF(c), sort: state.sort });
}
/* メニューを切り替えたときの初期の絞り込み＝「最初に開く」タブ */
const defF = () => qcF(qcList().find(c => c.def) || {});
["sf", "era", "cour", "series", "type"].forEach(k => Object.defineProperty(FEMPTY, k, { get: () => [...arrOf(defF()[k])], enumerable: true }));
["vod", "missKey"].forEach(k => Object.defineProperty(FEMPTY, k, { get: () => defF()[k] || "", enumerable: true }));
Object.defineProperty(FEMPTY, "missOnly", { get: () => !!defF().missOnly, enumerable: true });
const serOpen = new Set();
const qcDesc = c => (c.kind === "st" ? `ステータス：${stLabel(c.id)}` : c.kind === "cour" ? `放送クール：${courLabel(qNowCour())}` : c.kind === "miss" ? "要確認のある作品" : c.kind === "all" ? "条件なし（全部の作品）" : svDesc(c.f) || "条件なし");
/* タブの件数（そのタブを選んだときの作品数） */
const QK = [...SVK, ...Object.keys(SVS), "sort", "slot", "sub", "q"];
function qcCount(c) {
  const keep = Object.fromEntries(QK.map(k => [k, state[k]]));
  qcApply(c);
  const n = filtered().length;
  Object.assign(state, keep);
  return n;
}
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
    <span class="sttl"><strong>${esc(name)}</strong><span class="smeta"><span class="stag">シリーズ</span>${m.n}作品・視聴済 ${m.d}<span class="sbar"><span style="width:${m.pct}%"></span></span></span></span>
    <span class="snow">${stPill(rep)}<small>${esc(rep.t.replace(name, "").trim() || rep.t)}</small></span>${SCHEV}</button>${kids}</div>`;
}
function serCell(name, shown, fset) {
  const all = serAll(name),
    m = serMeta(all),
    rep = serRep(name, shown),
    open = serOpen.has(name);
  const c = gridCell(rep)
    .replace(/^<button type="button" class="pcell/, `<button type="button" aria-expanded="${open}" class="pcell scell${open ? " open" : ""}`)
    .replace(/data-id="[^"]*"/, `data-sertog="${esc(name)}"`)
    .replace(/<span class="pttl jbr">[\s\S]*?<\/span>/, `<span class="pttl jbr">${esc(name)}</span><span class="sbadge"><span class="stag">シリーズ</span>${m.n}作品</span>`)
    .replace(/<span class="pprog">[\s\S]*<\/button>$/, "</button>")
    .replace(/<\/button>$/, `<span class="pprog"><span class="pbar"><i style="width:${m.pct}%"></i></span><b class="inum">${m.d}/${m.n}</b></span></button>`);
  const strip = open
    ? `<div class="sstrip"><div class="sshead"><b>${esc(name)}</b><span>${m.n}作品・視聴済 ${m.d}</span><button type="button" class="u-btn sm" data-sertog="${esc(name)}">閉じる</button></div><div class="pgrid">${all.map(i => gridCell(i).replace('class="pcell', `class="pcell${fset.has(i.id) ? "" : " dim"}`)).join("")}</div></div>`
    : "";
  return c + strip;
}
groupedHtml = function (list) {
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
    const x = gRank(a),
      y = gRank(b);
    if (a === "?" || b === "?") return a === "?" ? 1 : -1;
    if (a === ALLYEAR || b === ALLYEAR) return a === ALLYEAR ? -1 : 1;
    return asc ? x - y : y - x;
  });
  const bundle = !state.xser && state.grp !== "series";
  const fset = new Set(list.map(i => i.id));
  /* シリーズの行は、そのシリーズが最初に出てくる見出しの中に1つだけ置く */
  const home = {},
    members = {};
  if (bundle)
    keys.forEach(k =>
      g.get(k).forEach(i => {
        if (!i.series || serAll(i.series).length < 2) return;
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
  const unitHtml = u => (u.ser ? (grid ? serCell(u.ser, members[u.ser], fset) : serRow(u.ser, members[u.ser], fset)) : grid ? gridCell(u.it) : slotRow(u.it));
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
      out += `<section class="cgroup">${gHead(key, gTitle(k), us.length + "件")}</section>`;
      continue;
    }
    if (budget <= 0) {
      rest += us.length;
      continue;
    }
    const shown = us.slice(0, budget);
    budget -= shown.length;
    rest += us.length - shown.length;
    out += `<section class="cgroup">${gHead(key, gTitle(k), us.length + "件")}${box(shown)}</section>`;
  }
  state._rows = rows;
  return bulkBtns(ck) + out + (rest ? `<button type="button" class="u-btn wide more" id="more">さらに表示（残り${rest}件）</button>` : "");
};
/* ライブラリの上：1行目＝ジャンル名・件数・［絞り込み・検索］［表示］、2行目＝タブ、開いたときだけ検索窓と条件 */
let lhOpen = false;
const ICS = {
  q: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg>',
  f: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg>',
  cv: '<svg class="lhtcv" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
  pen: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
};
function lhTopHtml(rows, n) {
  const cur = qcCur();
  const extra = cur ? 0 : fConds().length;
  const open = lhOpen || !!state.q;
  const cnt = `<span class="lhcnt"><b>${rows.toLocaleString()}</b>件${rows < n ? `<small>（${n.toLocaleString()}作品）</small>` : ""}</span>`;
  const tog = `<button type="button" class="lhtog${open ? " open" : ""}${extra || state.q ? " on" : ""}" data-lhtog="1" aria-expanded="${open}" aria-label="絞り込み・検索" title="絞り込み・検索">${ICS.q}${ICS.f}<span class="lhtl">絞り込み・検索</span>${extra ? `<b class="lhtn">${extra}</b>` : ""}${ICS.cv}</button>`;
  const tabs = qcList()
    .filter(c => c.show)
    .map(c => {
      const on = cur && cur.id === c.id;
      return `<button type="button" class="vt${on ? " on" : ""}" data-vt="${esc(c.id)}" aria-pressed="${!!on}">${c.kind === "custom" ? '<i class="vtst">★</i>' : ""}<span>${esc(qcName(c))}</span><small>${qcCount(c).toLocaleString()}</small></button>`;
    })
    .join("");
  return `<div class="lhtop"><div class="lhrow1">${libHead()}${cnt}<span class="lhr">${tog}<span class="fbar-r">${viewTog(state.view, "data-lview")}</span></span></div>
    <div class="vtabs" role="group" aria-label="よく使う絞り込み">${tabs}<button type="button" class="vt vtedit" data-qedit="1" aria-label="タブを編集" title="タブを編集">${ICS.pen}</button></div></div>`;
}
function lhPanelHtml(pop) {
  const cur = qcCur();
  const conds = fConds();
  const canSave = !cur && !svEmpty();
  const [, srtOn] = fBtnLab("sort");
  const srtLab = SORTS.find(x => x[0] === state.sort)[1];
  return `<div class="lhq">${ICS.q}<input class="u-input" id="q" type="search" enterkeyhint="search" autocomplete="off" placeholder="タイトルで検索" value="${esc(state.q)}" aria-label="タイトルで検索">${state.q ? '<button type="button" class="lhqx" data-lhqx="1" aria-label="検索の文字を消す">✕</button>' : ""}</div>
    <div class="lhpan"><div class="fwrap"><div class="fbar lhfb">
      <button type="button" class="u-btn fb fsh-b${conds.length ? " on" : ""}" ${FA.sheet} aria-haspopup="dialog" aria-expanded="${state.fOpen === "all"}" title="条件を追加">${FSH_IC}<span class="fbl">条件を追加</span></button>
      <button type="button" class="u-btn fb srt${srtOn ? " on" : ""}" ${FA.sort} aria-expanded="${state.fOpen === "sort"}" aria-label="並び順：${esc(srtLab)}" title="並び替え">${SORT_IC}<span class="fbl">${esc(srtShort(srtLab))}</span></button>
      ${conds.map(t => `<button type="button" class="u-chip on fchip lhc" ${FA.sheet} title="${esc(t)}"><span>${esc(t)}</span></button>`).join("")}
      ${conds.length ? `<button type="button" class="u-btn sm txt clear lhclr" ${FA.reset}>解除</button>` : ""}
      ${canSave ? `<button type="button" class="u-btn sm lhsave" data-lhsave="1">＋ タブに保存</button>` : ""}
    </div>${pop}</div></div>`;
}
renderList = function () {
  const list = filtered();
  const sortHtml = sortSteps([
    { h: "グループ", attr: "data-grp", cur: state.grp, opts: GROUPS },
    { h: "並び替え", attr: "data-sort", cur: state.sort, opts: SORTS },
  ]);
  const panel = { st: () => `<div class="dd-list">${fSubBody("st")}</div>`, sort: () => sortHtml }[state.fOpen];
  const body = list.length ? groupedHtml(list) : "";
  const rows = list.length ? state._rows || list.length : 0;
  const empty = `<p class="empty">${state.q ? `「${esc(state.q)}」に一致する作品はありません。` : "条件に合う作品はありません。"}</p>`;
  /* シリーズをまたいで見ているとき（作品の詳細のシリーズ名から）は今までの形 */
  if (state.xser) {
    const searching = state.qOpen || !!state.q;
    return `${searching ? fSearchHtml() : ""}<div class="fwrap">${searching ? "" : fBarHtml()}${fPopHtml(panel ? panel() : "")}</div>${fSumHtml()}${fshCount(list.length, "件", state.q)}<div id="fshBox">${fSheetHtml()}</div>${list.length ? body : empty}`;
  }
  const open = lhOpen || !!state.q;
  return `${lhTopHtml(rows, list.length)}${open ? lhPanelHtml(fPopHtml(panel ? panel() : "")) : ""}<div id="fshBox">${fSheetHtml()}</div>${list.length ? body : empty}`;
};
document.addEventListener(
  "click",
  e => {
    const t = e.target.closest && e.target.closest("[data-vt],[data-lhtog],[data-lhqx],[data-lhsave],[data-sertog]");
    if (!t) return;
    e.stopPropagation();
    e.preventDefault();
    const d = t.dataset;
    if (d.sertog) serOpen.has(d.sertog) ? serOpen.delete(d.sertog) : serOpen.add(d.sertog);
    else if (d.lhtog) {
      lhOpen = !(lhOpen || state.q);
      state.fOpen = "";
      if (!lhOpen) state.q = "";
      render();
      if (lhOpen) setTimeout(() => $("#q")?.focus({ preventScroll: true }), 0);
      return;
    } else if (d.lhqx) {
      state.q = "";
      render();
      return $("#q")?.focus();
    } else if (d.lhsave) {
      qe = { l: qcList(), name: svDesc(state).slice(0, 20) };
      return qeRender();
    } else {
      const c = qcList().find(x => x.id === d.vt);
      if (c) qcApply(c);
      state.fOpen = "";
      state.limit = 200;
    }
    render();
  },
  true,
);
/* 検索窓に入力している間は、検索窓だけ残してまわりを描き直す（入力中の文字・変換が消えないように） */
const _setMain = setMain;
setMain = function (html) {
  const main = $("#main");
  const oq = main.querySelector(":scope > .lhq");
  if (!oq || document.activeElement !== oq.querySelector("input") || !html.includes('<div class="lhq">')) return _setMain(html);
  const t = document.createElement("template");
  t.innerHTML = html;
  const nq = [...t.content.children].find(n => n.classList.contains("lhq"));
  if (!nq) return _setMain(html);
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
};

/* ===== タブの編集 ===== */
let qe = null; // 編集中：{ l: 札の並び, name: 追加する名前 or null }
const TGL = (on, attr, lab) => `<button type="button" class="qtg${on ? " on" : ""}" ${attr} role="switch" aria-checked="${on}" aria-label="${esc(lab)}"><i></i></button>`;
function qeHtml() {
  if (!qe) return "";
  const canAdd = !svEmpty() && !qe.l.some(c => c.kind === "custom" && svMatch(c.f));
  const rows = qe.l
    .map(
      (c, i) => `<div class="qerow${c.show ? "" : " off"}" data-sortrow data-qi="${i}">${GRIP("qc")}
      <div class="qeinfo"><strong>${c.kind === "custom" ? "★ " : ""}${esc(qcName(c))}</strong><small>${esc(qcDesc(c))}</small></div>
      ${TGL(c.show, `data-qeshow="${i}"`, `${qcName(c)}をタブに出す`)}
      <button type="button" class="qerad${c.def ? " on" : ""}" data-qedef="${i}" role="radio" aria-checked="${c.def}" aria-label="${esc(qcName(c))}を最初に開く"><i></i></button>
      ${c.kind === "custom" ? `<button type="button" class="qedel" data-qedel="${i}" aria-label="${esc(c.name)}を削除">✕</button>` : "<span></span>"}
    </div>`,
    )
    .join("");
  const add =
    qe.name != null
      ? `<form class="qeadd-f" data-qeform="1"><input id="qeName" maxlength="20" value="${esc(qe.name)}" placeholder="タブの名前" aria-label="タブの名前" autocomplete="off"><button type="submit" class="qebtn pri">追加</button><button type="button" class="qebtn" data-qecancel="1">やめる</button><p>${esc(svDesc(state))}</p></form>`
      : `<button type="button" class="qeadd" data-qenew="1" ${canAdd ? "" : "disabled"}>＋ 今の条件をタブにする</button>${canAdd ? "" : `<p class="qehint">${svEmpty() ? "「絞り込み・検索」で条件を選ぶと、その条件をタブにできます" : "今の条件はもうタブになっています"}</p>`}`;
  return `<div class="qe-bg" data-qeclose="1"></div><section class="qe" role="dialog" aria-modal="true" aria-label="タブの編集">
    <div class="qe-hd"><h2>タブの編集</h2><button type="button" class="qebtn pri" data-qedone="1">完了</button></div>
    <p class="qe-note">⠿を押さえて上下に動かすと並び替えできます。「最初に開く」のタブが、ジャンルを開いたときに選ばれます。</p>
    <div class="qe-cols"><span>表示</span><span>最初に開く</span><span></span></div>
    <div class="qe-list">${rows}</div>
    <div class="qe-ft">${add}</div></section>`;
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
  const inp = document.getElementById("qeName");
  if (inp && document.activeElement !== inp) inp.focus();
}
SORT_DONE.qc = (box, rows) => {
  qe.l = rows.map(r => qe.l[+r.dataset.qi]);
  qcSave(qe.l);
  qeRender();
  render();
};
document.addEventListener(
  "click",
  e => {
    const t = e.target.closest && e.target.closest("[data-qedit],[data-qeclose],[data-qedone],[data-qeshow],[data-qedef],[data-qedel],[data-qenew],[data-qecancel]");
    if (!t) return;
    e.stopPropagation();
    e.preventDefault();
    const d = t.dataset;
    if (d.qedit) qe = { l: qcList(), name: null };
    else if (d.qeclose || d.qedone) qe = null;
    else if (d.qecancel) qe.name = null;
    else if (d.qenew) qe.name = svDesc(state).slice(0, 20);
    else {
      if (d.qeshow) qe.l[+d.qeshow].show = !qe.l[+d.qeshow].show;
      if (d.qedef) qe.l.forEach((c, i) => (c.def = i === +d.qedef));
      if (d.qedel) qe.l.splice(+d.qedel, 1);
      qcSave(qe.l);
      render();
    }
    qeRender();
  },
  true,
);
document.addEventListener("submit", e => {
  if (!e.target.matches("[data-qeform]")) return;
  e.preventDefault();
  const name = ($("#qeName").value || "").trim();
  if (!name) return toast("名前を入れてください");
  const f = Object.fromEntries([...SVK, ...Object.keys(SVS)].map(k => [k, Array.isArray(state[k]) ? [...state[k]] : state[k]]));
  f.sort = state.sort;
  qe.l.push({ id: "c" + Date.now().toString(36), kind: "custom", name, f, show: true, def: false });
  qe.name = null;
  qcSave(qe.l);
  render();
  qeRender();
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && qe) {
    qe = null;
    qeRender();
  }
});

/* ===== ⑥ グループに「年代別」（5年ごと：2016〜2020年、2021〜2025年…） ===== */
GROUPS.splice(GROUPS.findIndex(g => g[0] === "month") + 1, 0, ["era5", "年代別"]);
if ((ls.get(K_UI) || {}).grp === "era5") state.grp = "era5";
const era5Of = y => Math.floor((y - 1) / 5) * 5 + 1;
const _gk = groupKeysOf;
groupKeysOf = function (i) {
  if (state.grp !== "era5") return _gk(i);
  const y = yearOf(i);
  return [y ? `E${era5Of(y)}` : "?"];
};
const gRank = k => (k[0] === "E" ? +k.slice(1) * 4 : groupRank(k));
const gTitle = k => (k[0] === "E" ? `${k.slice(1)}〜${+k.slice(1) + 4}年` : groupTitle(k));

/* ===== ① ジャンルの大きなボタンをやめる：ジャンルはメニューの「ライブラリ」「コレクション」から選ぶ。
   画面の左上に今のジャンル名の見出し（押しても選べる）、同じ行に「絞り込み」など。コレクションの「年表」はなくす ===== */
COL_MODES.splice(COL_MODES.indexOf("tl"), 1);
if (navLast.col === "tl") navLast.col = "sr";
const GP_IC = {
  ...LIB_IC,
  sr: '<path d="M12 3 3 7.5 12 12l9-4.5z"/><path d="m3 12 9 4.5 9-4.5M3 16.5 12 21l9-4.5"/>',
  mu: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
};
const navTabsHtml_ = navTabsHtml;
navTabsHtml = function () {
  return NAV_OF(state.mode) === "w" ? navTabsHtml_() : "";
};
const GP_CV = '<svg class="lhcv" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
const libHead = () =>
  `<button type="button" class="lhd" data-gpick="head" aria-haspopup="menu" aria-expanded="${!!gpk}" aria-label="${MODE_NAME[state.mode]}（押すと切り替え）" title="切り替え"><svg class="lhic" viewBox="0 0 24 24" aria-hidden="true">${GP_IC[state.mode]}</svg><span class="lhn">${MODE_NAME[state.mode]}</span>${GP_CV}</button>`;
/* 「表示」メニュー：グリッド・リストと見出しの開閉を、アイコン付きの切り替えボタンに */
const VM_IC = {
  m: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/></svg>',
  s: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><rect x="4" y="4" width="4" height="4" rx="1"/><rect x="10" y="4" width="4" height="4" rx="1"/><rect x="16" y="4" width="4" height="4" rx="1"/><rect x="4" y="10" width="4" height="4" rx="1"/><rect x="10" y="10" width="4" height="4" rx="1"/><rect x="16" y="10" width="4" height="4" rx="1"/><rect x="4" y="16" width="4" height="4" rx="1"/><rect x="10" y="16" width="4" height="4" rx="1"/><rect x="16" y="16" width="4" height="4" rx="1"/></svg>',
  l: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.2" fill="currentColor"/><circle cx="4.5" cy="12" r="1.2" fill="currentColor"/><circle cx="4.5" cy="18" r="1.2" fill="currentColor"/></svg>',
};
const VM_LAB = { "グリッド（ふつう）": ["大きく", VM_IC.m], "グリッド（小さめ）": ["小さく", VM_IC.s], リスト: ["リスト", VM_IC.l], すべて開く: ["すべて開く", GALL_OPEN_IC], すべて閉じる: ["すべて閉じる", GALL_CLOSE_IC] };
const vmRestyle = body =>
  body
    .replace(/<button type="button" class="vm-row( on)?" role="menuitemradio" aria-checked="(true|false)" ([^>]*)><span>([^<]*)<\/span>(?:<svg[\s\S]*?<\/svg>)?<\/button>/g, (m, on, ck, at, lab) => {
      const [l, ic] = VM_LAB[lab] || [lab, ""];
      return `<button type="button" class="vm-seg${on || ""}" role="menuitemradio" aria-checked="${ck}" ${at}>${ic}<span>${l}</span></button>`;
    })
    .replace(/(<p class="vm-h">[^<]*<\/p>)((?:<button type="button" class="vm-seg[\s\S]*?<\/button>)+)/g, '$1<span class="vm-segs">$2</span>')
    .replace('<span class="vmenu" role="menu"', '<span class="vmenu vm2" role="menu"');
const _vmp = vmenuPlace;
vmenuPlace = function (body) {
  body = vmRestyle(_vmp(body));
  const g = NAV_OF(state.mode);
  if (g === "w" || state.xser || body.includes('class="lhtop"')) return body;
  if (body.includes('<div class="fbar">')) return body.replace('<div class="fbar">', `<div class="fbar lhrow${MODE_NAME[state.mode].length > 5 ? " lhlong" : ""}">${libHead()}<span class="lhsp"></span>`);
  if (body.includes('<div class="nx-bar">')) return body.replace('<div class="nx-bar">', `<div class="nx-bar lhrow">${libHead()}`);
  /* 検索中は見出しを出さない（検索欄を作り直さないため） */
  if (/^\s*<div class="ftools">/.test(body)) return body;
  return `<div class="lhrow solo">${libHead()}</div>` + body;
};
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
  const inner = gpk.g === "col" ? COL_MODES.map(row).join("") : `${LIB_MODES.filter(m => m !== "nx").map(row).join("")}<div class="gp-sep"></div>${row("nx")}`;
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
    const t = e.target.closest && e.target.closest('[data-nav="lib"],[data-nav="col"],[data-gpick],[data-gpm],[data-gpclose]');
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
    if (d.gpick) return gpk ? gpClose() : gpOpen("head");
    /* メニューの「ライブラリ」「コレクション」：ほかの画面からなら前に見ていたジャンルを開き、ジャンルを選ぶメニューも出す */
    if (gpk) return gpClose();
    const g = d.nav;
    if ($("#layer").innerHTML) close();
    closeDD();
    const wasX = leaveXser();
    if (wasX || NAV_OF(state.mode) !== g) {
      lhOpen = false;
      setMode(navLast[g]);
      goVT();
      setTimeout(() => gpOpen("nav", g), 60);
    } else gpOpen("nav", g);
  },
  true,
);
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && gpk) gpClose();
});
