/* ===== ライブラリ改善（テスト）：①シリーズでまとめる ②よく使う絞り込みの札 ③視聴済みは最初は隠す ===== */
/* 札の設定（並び・表示・最初からON）。本番ではマスタ（master.qchips）に保存して端末をまたいで同じにする */
const QC_BASE = [
  { id: "視聴中", kind: "st", def: true },
  { id: "次に見る", kind: "st", def: true },
  { id: "未視聴", kind: "st", def: true },
  { id: "視聴済み", kind: "st", def: false, show: false },
  { id: "見ない", kind: "st", def: false, show: false },
  { id: "今クール", kind: "cour", def: false },
  { id: "要確認", kind: "miss", def: false },
];
const qcList = () => {
  const saved = Array.isArray(master.qchips) ? master.qchips : [];
  const out = saved.filter(c => c.kind === "custom" || QC_BASE.some(b => b.id === c.id));
  QC_BASE.forEach(b => out.some(c => c.id === b.id) || out.push({ show: true, ...b }));
  return out.map(c => ({ show: true, ...c }));
};
const qcSave = l => {
  master = { ...master, qchips: l };
  saveMaster();
};
const qNowCour = () => {
  const d = new Date();
  return d.getFullYear() + SEASONS[Math.floor(d.getMonth() / 3)];
};
const qcDefSf = () => qcList().filter(c => c.kind === "st" && c.def).map(c => c.id);
/* メニューを切り替えたときの初期の絞り込み＝「最初からON」の札 */
Object.defineProperty(FEMPTY, "sf", { get: () => qcDefSf(), enumerable: true });
Object.defineProperty(FEMPTY, "cour", { get: () => (qcList().some(c => c.kind === "cour" && c.def) ? [qNowCour()] : []), enumerable: true });
Object.defineProperty(FEMPTY, "missOnly", { get: () => qcList().some(c => c.kind === "miss" && c.def), enumerable: true });
const serOpen = new Set();
/* 札ごとの「選ばれているか」「押したとき」 */
const qcOn = c =>
  c.kind === "st" ? state.sf.includes(c.id) : c.kind === "cour" ? state.cour.includes(qNowCour()) : c.kind === "miss" ? state.missOnly : svMatch(c.f);
function qcTog(c) {
  if (c.kind === "st") state.sf = state.sf.includes(c.id) ? state.sf.filter(s => s !== c.id) : [...state.sf, c.id];
  else if (c.kind === "cour") state.cour = state.cour.includes(qNowCour()) ? state.cour.filter(x => x !== qNowCour()) : [...state.cour, qNowCour()];
  else if (c.kind === "miss") state.missOnly = !state.missOnly;
  else if (qcOn(c)) Object.assign(state, FEMPTY, { sort: "new" });
  else svApply(c.f);
}
const qcDesc = c => (c.kind === "st" ? `ステータス：${stLabel(c.id)}` : c.kind === "cour" ? `放送クール：${courLabel(qNowCour())}` : c.kind === "miss" ? "要確認のある作品" : svDesc(c.f) || "条件なし");
const baseOk = i => ofKind(i) && vodOk(i) && slotOk(i) && typeOk(i) && courOk(i) && seriesOk(i) && eraOk(i) && missOk(i);
/* 札：「表示するステータス」（どれかに当てはまる作品を出す）と「さらにしぼる」（当てはまる作品だけに減らす）、★保存した条件 を分けて並べる。
   選んでいる札は ✓、選んでいない札は ＋（押すと加わる） */
const QC_CK = '<svg class="qck" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const QC_PL = '<svg class="qck" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg>';
function qchipsHtml() {
  const kind = items.filter(baseOk);
  const cnt = st => kind.filter(i => i.s === st).length;
  const chip = c => {
    const on = qcOn(c);
    const name = c.kind === "custom" ? c.name : stLabel(c.id);
    const n = c.kind === "st" ? `<b class="qn">${cnt(c.id)}</b>` : "";
    const dot = c.kind === "custom" ? '<i class="qstar">★</i>' : "";
    const how = c.kind === "st" ? (on ? `「${name}」の作品を表示中。押すとかくす` : `押すと「${name}」の作品も表示`) : c.kind === "custom" ? (on ? "この条件で表示中。押すと解除" : "押すとこの条件で表示") : on ? `「${name}」だけにしぼり中。押すと解除` : `押すと「${name}」だけにしぼる`;
    return `<button type="button" class="qchip k-${c.kind}${on ? " on" : ""}" data-qchip="${esc(c.id)}" aria-pressed="${on}" title="${esc(how)}">${on ? QC_CK : QC_PL}${dot}<span class="qnm">${esc(name)}</span>${n}</button>`;
  };
  const shown = qcList().filter(c => c.show);
  const grp = (lab, l) => (l.length ? `<span class="qgrp"><span class="qlab">${lab}</span>${l.map(chip).join("")}</span>` : "");
  return `<div class="qchips" role="group" aria-label="よく使う絞り込み">${grp("表示する", shown.filter(c => c.kind === "st"))}${grp("しぼる", shown.filter(c => c.kind === "cour" || c.kind === "miss"))}${grp("保存", shown.filter(c => c.kind === "custom"))}<button type="button" class="qchip edit" data-qedit="1" aria-label="札を編集" title="札を編集"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg></button></div>`;
}
/* 件数の行：「476件」＋小さく「シリーズは1つにまとめています（全1155作品）」、右に「視聴済み 270作品はかくしています 表示」 */
function hiddenNoteHtml() {
  if (state.q || !state.sf.length) return "";
  const doneChip = qcList().find(c => c.id === "視聴済み");
  if (state.sf.includes("視聴済み")) return doneChip && doneChip.show ? "" : `<span class="hid2">視聴済みも表示中<button type="button" data-hidedone="1">かくす</button></span>`;
  const n = items.filter(i => baseOk(i) && i.s === "視聴済み").length;
  if (!n) return "";
  return `<span class="hid2">視聴済み ${n.toLocaleString()}作品はかくしています<button type="button" data-showdone="1">表示する</button></span>`;
}
function countHtml(n, rows) {
  const main = `${state.q ? `「${esc(state.q)}」` : ""}<span class="cn"><b>${rows.toLocaleString()}</b>件</span>`;
  const sub = rows < n ? `<small class="csub">シリーズは1件にまとめて表示・全${n.toLocaleString()}作品</small>` : "";
  return `<div class="count cline"><span class="cnt">${main}${sub}</span>${hiddenNoteHtml()}</div>`;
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
renderList = function () {
  const list = filtered();
  const sortHtml = sortSteps([
    { h: "グループ", attr: "data-grp", cur: state.grp, opts: GROUPS },
    { h: "並び替え", attr: "data-sort", cur: state.sort, opts: SORTS },
  ]);
  const panel = { st: () => `<div class="dd-list">${fSubBody("st")}</div>`, sort: () => sortHtml }[state.fOpen];
  const searching = state.qOpen || !!state.q;
  const body = list.length ? groupedHtml(list) : "";
  const rows = list.length ? state._rows || list.length : 0;
  return `${searching ? fSearchHtml() : ""}
    <div class="fwrap">${searching ? "" : fBarHtml()}${fPopHtml(panel ? panel() : "")}</div>
    ${(sf => ((state.sf = []), (h => ((state.sf = sf), h))(fSumHtml())))(state.sf)}
    ${searching ? "" : qchipsHtml()}
    ${countHtml(list.length, rows)}
    <div id="fshBox">${fSheetHtml()}</div>
    ${list.length ? body : `<p class="empty">${state.q ? `「${esc(state.q)}」に一致する作品はありません。` : "条件に合う作品はありません。"}</p>`}`;
};
document.addEventListener(
  "click",
  e => {
    const t = e.target.closest && e.target.closest("[data-qchip],[data-showdone],[data-hidedone],[data-sertog]");
    if (!t) return;
    e.stopPropagation();
    e.preventDefault();
    if (t.dataset.sertog) {
      const n = t.dataset.sertog;
      serOpen.has(n) ? serOpen.delete(n) : serOpen.add(n);
    } else if (t.dataset.showdone) state.sf = [...state.sf, "視聴済み"];
    else if (t.dataset.hidedone) state.sf = state.sf.filter(x => x !== "視聴済み");
    else {
      const c = qcList().find(x => x.id === t.dataset.qchip);
      if (c) qcTog(c);
      state.limit = 200;
    }
    render();
  },
  true,
);

/* ===== 札の編集 ===== */
let qe = null; // 編集中：{ l: 札の並び, name: 追加する名前 or null }
const TGL = (on, attr, lab) => `<button type="button" class="qtg${on ? " on" : ""}" ${attr} role="switch" aria-checked="${on}" aria-label="${esc(lab)}"><i></i></button>`;
function qeHtml() {
  if (!qe) return "";
  const canAdd = !svEmpty() && !qe.l.some(c => c.kind === "custom" && svMatch(c.f));
  const rows = qe.l
    .map(
      (c, i) => `<div class="qerow${c.show ? "" : " off"}" data-sortrow data-qi="${i}">${GRIP("qc")}
      <div class="qeinfo"><strong>${c.kind === "custom" ? "★ " + esc(c.name) : esc(stLabel(c.id))}</strong><small>${esc(qcDesc(c))}</small></div>
      ${TGL(c.show, `data-qeshow="${i}"`, `${c.name || c.id}を札に出す`)}
      ${c.kind === "custom" ? `<button type="button" class="qedel" data-qedel="${i}" aria-label="${esc(c.name)}を削除">✕</button>` : TGL(c.def, `data-qedef="${i}"`, `${c.id}を最初からON`)}
    </div>`,
    )
    .join("");
  const add =
    qe.name != null
      ? `<form class="qeadd-f" data-qeform="1"><input id="qeName" maxlength="20" value="${esc(qe.name)}" placeholder="札の名前" aria-label="札の名前" autocomplete="off"><button type="submit" class="qebtn pri">追加</button><button type="button" class="qebtn" data-qecancel="1">やめる</button><p>${esc(svDesc(state))}</p></form>`
      : `<button type="button" class="qeadd" data-qenew="1" ${canAdd ? "" : "disabled"}>＋ 今の絞り込みを札にする</button>${canAdd ? "" : `<p class="qehint">${svEmpty() ? "絞り込みを選ぶと、その条件を札にできます" : "今の条件はもう札になっています"}</p>`}`;
  return `<div class="qe-bg" data-qeclose="1"></div><section class="qe" role="dialog" aria-modal="true" aria-label="札の編集">
    <div class="qe-hd"><h2>札の編集</h2><button type="button" class="qebtn pri" data-qedone="1">完了</button></div>
    <p class="qe-note">⠿を押さえて上下に動かすと並び替えできます。「最初からON」にした札は、開いたときに選ばれた状態になります。</p>
    <div class="qe-cols"><span>表示</span><span>最初からON</span></div>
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
      if (d.qedef) qe.l[+d.qedef].def = !qe.l[+d.qedef].def;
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
  qe.l.push({ id: "c" + Date.now().toString(36), kind: "custom", name, f, show: true });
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

/* ===== ① ジャンルの大きなボタンをやめる：ジャンルはメニューの「ライブラリ」から選ぶ。
   画面の左上に今のジャンル名の見出し（押しても選べる）、同じ行に「絞り込み」「新しい順」など ===== */
const _navTabs = navTabsHtml;
navTabsHtml = function () {
  return NAV_OF(state.mode) === "lib" ? "" : _navTabs();
};
const GP_CV = '<svg class="lhcv" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
const libHead = () =>
  `<button type="button" class="lhd" data-gpick="head" aria-haspopup="menu" aria-expanded="${!!gpk}" aria-label="ジャンル：${MODE_NAME[state.mode]}（押すと切り替え）" title="ジャンルを切り替え"><svg class="lhic" viewBox="0 0 24 24" aria-hidden="true">${LIB_IC[state.mode]}</svg><span class="lhn">${MODE_NAME[state.mode]}</span>${GP_CV}</button>`;
const _vmp = vmenuPlace;
vmenuPlace = function (body) {
  body = _vmp(body);
  if (NAV_OF(state.mode) !== "lib" || state.xser) return body;
  if (body.includes('<div class="fbar">')) return body.replace('<div class="fbar">', `<div class="fbar lhrow${MODE_NAME[state.mode].length > 5 ? " lhlong" : ""}">${libHead()}<span class="lhsp"></span>`);
  if (body.includes('<div class="nx-bar">')) return body.replace('<div class="nx-bar">', `<div class="nx-bar lhrow">${libHead()}`);
  /* 検索中は見出しを出さない（検索欄を作り直さないため） */
  if (/^\s*<div class="ftools">/.test(body)) return body;
  return `<div class="lhrow solo">${libHead()}</div>` + body;
};
/* ジャンルを選ぶメニュー（PC：レールの横／見出しの下。スマホ：ドックの上／見出しの下） */
let gpk = null; // 開いている：{ from: "nav" | "head" }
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
    `<button type="button" class="gprow${state.mode === m ? " on" : ""}" role="menuitemradio" aria-checked="${state.mode === m}" data-gpm="${m}"><svg class="gpic" viewBox="0 0 24 24" aria-hidden="true">${LIB_IC[m]}</svg><span class="gpn">${MODE_NAME[m]}</span><b class="gpc">${modeCount(m).toLocaleString()}</b>${state.mode === m ? GP_CK : '<i class="gpck"></i>'}</button>`;
  box.innerHTML = `<div class="gp-bg" data-gpclose="1"></div><div class="gp" role="menu" aria-label="ジャンルを選ぶ"><p class="gp-h">ライブラリ</p>${LIB_MODES.filter(m => m !== "nx").map(row).join("")}<div class="gp-sep"></div>${row("nx")}</div>`;
  const gp = box.querySelector(".gp");
  const anc = gpk.from === "head" ? document.querySelector("#main .lhd") : document.querySelector(IS_PC() ? '#sb [data-nav="lib"]' : '#bnav [data-nav="lib"]');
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
const gpOpen = from => {
  gpk = { from };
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
    const t = e.target.closest && e.target.closest('[data-nav="lib"],[data-gpick],[data-gpm],[data-gpclose]');
    if (!t) return;
    e.stopPropagation();
    e.preventDefault();
    const d = t.dataset;
    if (d.gpclose) return gpClose();
    if (d.gpm) {
      gpClose();
      const wasX = leaveXser();
      if (!wasX && state.mode === d.gpm) return scrollTo({ top: 0, behavior: "smooth" });
      setMode(d.gpm);
      return goVT();
    }
    if (d.gpick) return gpk ? gpClose() : gpOpen("head");
    /* メニューの「ライブラリ」：ほかの画面からなら前に見ていたジャンルを開き、ジャンルを選ぶメニューも出す */
    if (gpk) return gpClose();
    if ($("#layer").innerHTML) close();
    closeDD();
    const wasX = leaveXser();
    if (wasX || NAV_OF(state.mode) !== "lib") {
      setMode(navLast.lib);
      goVT();
      setTimeout(() => gpOpen("nav"), 60);
    } else gpOpen("nav");
  },
  true,
);
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && gpk) gpClose();
});
