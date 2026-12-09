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
function qchipsHtml() {
  const kind = items.filter(baseOk);
  const cnt = st => kind.filter(i => i.s === st).length;
  const chips = qcList()
    .filter(c => c.show)
    .map(c => {
      const on = qcOn(c);
      const n = c.kind === "st" ? `<b class="qn">${cnt(c.id)}</b>` : "";
      return `<button type="button" class="qchip${on ? " on" : ""}" data-qchip="${esc(c.id)}" aria-pressed="${on}">${c.kind === "custom" ? "★ " : ""}${esc(c.kind === "custom" ? c.name : stLabel(c.id))}${n}</button>`;
    })
    .join("");
  return `<div class="qchips">${chips}<button type="button" class="qchip edit" data-qedit="1" aria-label="札を編集" title="札を編集"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg></button></div>`;
}
function hiddenNoteHtml() {
  if (!state.sf.length || state.sf.includes("視聴済み") || state.q) return "";
  const n = items.filter(i => baseOk(i) && i.s === "視聴済み").length;
  if (!n) return "";
  return `<div class="hidnote"><span>視聴済み <b>${n.toLocaleString()}</b>件はかくしています</span><button type="button" data-showdone="1">表示する</button></div>`;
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
    const x = groupRank(a),
      y = groupRank(b);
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
  const rows = state._rows || list.length;
  return `${searching ? fSearchHtml() : ""}
    <div class="fwrap">${searching ? "" : fBarHtml()}${fPopHtml(panel ? panel() : "")}</div>
    ${(sf => ((state.sf = []), (h => ((state.sf = sf), h))(fSumHtml())))(state.sf)}
    ${searching ? "" : qchipsHtml()}
    ${hiddenNoteHtml()}
    <p class="count"><span class="cnt">${state.q ? `「${esc(state.q)}」` : ""}${list.length}作品${rows < list.length ? ` → <b>${rows}</b>件（シリーズでまとめ）` : ""}</span></p>
    <div id="fshBox">${fSheetHtml()}</div>
    ${list.length ? body : `<p class="empty">${state.q ? `「${esc(state.q)}」に一致する作品はありません。` : "条件に合う作品はありません。"}</p>`}`;
};
document.addEventListener(
  "click",
  e => {
    const t = e.target.closest && e.target.closest("[data-qchip],[data-showdone],[data-sertog]");
    if (!t) return;
    e.stopPropagation();
    e.preventDefault();
    if (t.dataset.sertog) {
      const n = t.dataset.sertog;
      serOpen.has(n) ? serOpen.delete(n) : serOpen.add(n);
    } else if (t.dataset.showdone) state.sf = [...state.sf, "視聴済み"];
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
