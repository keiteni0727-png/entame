/* ===================== 設定：各種マスタの追加・名前変更・削除・並び替え、ログアウト ===================== */
/* 設定の一覧：表示／作品の分類（シリーズ・放送局と放送枠）／YouTube（投稿者・グループ）／データ／連携／アカウント（保存・使用量）。放送枠は放送局ごとにまとめる */
/* 並び順の切り替えのアイコン（シリーズの管理） */
const SORT_IC =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4"/></svg>';
/* 放送枠の放送局：設定で決めたもの（master.slotSt）、なければその枠の作品にいちばん多い放送局 */
function slotStOf(name) {
  const sv = master.slotSt && master.slotSt[name];
  if (sv !== undefined) return sv;
  const c = {};
  items.forEach(i => i.slot === name && mediaOf(i).stations.forEach(s => (c[s] = (c[s] || 0) + 1)));
  return Object.keys(c).sort((a, b) => c[b] - c[a])[0] || "";
}
/* 放送局ごとの放送枠（放送局の並び → 放送局なし） */
function slotGroups(names = M("slots")) {
  const st = M("stations");
  const g = new Map(st.map(x => [x, []]));
  const none = [];
  names.forEach(n => {
    const s = slotStOf(n);
    (g.has(s) ? g.get(s) : none).push(n);
  });
  return [...[...g].filter(([, l]) => l.length), ...(none.length ? [["", none]] : [])];
}
let setGrp = "soloGroups";
let setKey = "series",
  setQ = "",
  setDel = null,
  setRen = null,
  setRenK = ""; // 名前を変えているもの（大分類・放送局の見出しはその種類、ほかは setKey）
function commitRename(cancel) {
  const i = $(".mren");
  const from = setRen;
  const key = setRenK || setKey;
  setRen = null;
  setRenK = "";
  if (!i || cancel) {
    refreshSettings();
    return;
  }
  const to = i.value.trim();
  if (!to || to === from) {
    refreshSettings();
    return;
  }
  const l = M(key);
  /* シリーズのメインのジャンルと大分類も新しい名前に引き継ぐ */
  if (key === "series") {
    const patchM = {};
    if (master.seriesMain && master.seriesMain[from]) {
      const sm = { ...master.seriesMain };
      if (!sm[to]) sm[to] = sm[from];
      delete sm[from];
      patchM.seriesMain = sm;
    }
    if (master.seriesCat && master.seriesCat[from]) {
      const sc = { ...master.seriesCat };
      if (!sc[to]) sc[to] = sc[from];
      delete sc[from];
      patchM.seriesCat = sc;
    }
    if (Object.keys(patchM).length) master = { ...master, ...patchM };
  }
  if (key === "slots" && master.slotSt && from in master.slotSt) {
    const ss = { ...master.slotSt };
    if (!(to in ss)) ss[to] = ss[from];
    delete ss[from];
    master = { ...master, slotSt: ss };
  }
  if (key === "stations" && master.slotSt) master = { ...master, slotSt: Object.fromEntries(Object.entries(master.slotSt).map(([k, v]) => [k, v === from ? to : v])) };
  const k = propagate(key, from, to);
  const nl = l.includes(to) ? l.filter(x => x !== from) : l.map(x => (x === from ? to : x));
  setMasterList(key, nl);
  toast(
    `「${from}」を「${to}」に変えました${k ? `（${k}件）` : ""}${l.includes(to) ? "・同じ名前とまとめました" : ""}`,
  );
}
/* 設定のシリーズ：数が多いので並び替えはせず、ジャンル・大分類で分けて五十音順／作品数順。名前を押すとその作品一覧、✎で名前の変更 */
let setSerG = "all",
  setSerCat = "all",
  setSerSort = "kana";
/* 設定の見出しの開閉（端末に覚える。シリーズは最初たたむ、放送枠は最初開く） */
const K_SETFOLD = "entame.setfold.v1";
let setFold = ls.get(K_SETFOLD) || {};
const setOpen = (k, def) => (k in setFold ? setFold[k] : def);
/* まとまりの見出し（押すと開閉）と中身 */
const setGroup = (k, def, lab, n, unit, body, force, cls = "mlist") => {
  const open = force || setOpen(k, def);
  return `<div class="slg${open ? " open" : ""}"><button type="button" class="slgh" data-setfold="${esc(k)}" data-def="${def ? 1 : 0}" aria-expanded="${open}">${FOLD_IC}<span>${lab}</span><small>${n}${unit}</small></button>${open ? `<div class="${cls}">${body}</div>` : ""}</div>`;
};
/* 名前の欄・名前のボタン・削除のボタン（k＝種類。大分類・放送局の見出しは data-mk） */
const renIn = n => `<input class="mren" data-mold="${esc(n)}" value="${esc(n)}" autocomplete="off" aria-label="新しい名前">`;
const mkA = k => (k ? ` data-mk="${k}"` : "");
const delBtn = (n, c, k = "") => {
  const on = setDel === (k ? k + ":" : "") + n;
  return `<button type="button" class="u-btn sm txt danger delsm${on ? " pri armed" : ""}" data-mdel="${esc(n)}"${mkA(k)}>${on ? (c ? `${c}件から外して削除` : "もう一度押すと削除") : "削除"}</button>`;
};
/* 大分類・放送局のまとまり（gk＝その種類のマスタ、k＝名前、""は未分類・放送局なし）。
   編集のときは見出しで ⠿並び替え・名前の変更・削除。ふだんは押すと開閉 */
function groupHtml(gk, k, lab, n, unit, body, def, force, cls, dc = n) {
  const fk = gk + ":" + k;
  if (!setEdit || !k) return setGroup(fk, def, lab, n, unit, body, force, cls);
  const open = force || setOpen(fk, def);
  const nm = setRen === k && setRenK === gk ? renIn(k) : `<button type="button" class="mname ed" data-mrename="${esc(k)}"${mkA(gk)} aria-label="${esc(k)}の名前を変更">${esc(k)}</button>`;
  return `<div class="slg ed${open ? " open" : ""}" data-sortrow data-gi="${M(gk).indexOf(k)}" data-gk="${gk}"><div class="slgh">${GRIP("grp")}<button type="button" class="u-btn icon sm txt slgf" data-setfold="${esc(fk)}" data-def="${def ? 1 : 0}" aria-expanded="${open}" aria-label="開閉">${FOLD_IC}</button>${nm}<small>${n}${unit}</small>${delBtn(k, dc, gk)}</div>${open ? `<div class="${cls}">${body}</div>` : ""}</div>`;
}
/* 上の欄：探す・追加を1つに。名前が一致しなければ「＋ 追加」（a＝項目、g＝まとまり） */
function qaddHtml(ph, a, g) {
  const v = setQ.trim();
  const has = v && (M(a[0]).includes(v) || M(g[0]).includes(v));
  return `<div class="ftools mqbox"><input id="mq" type="search" class="u-input mq" enterkeyhint="done" placeholder="${ph}" value="${esc(setQ)}" autocomplete="off" aria-label="${ph}">${setQ ? `<button type="button" class="u-btn txt fq-x" data-mqclr="1">キャンセル</button>` : ""}</div>
    ${v && !has ? `<div class="qadd"><button type="button" class="u-btn sm pri" data-qadd="${a[0]}">＋ 「${esc(v)}」を${a[1]}に追加</button><button type="button" class="u-btn sm" data-qadd="${g[0]}">${g[1]}に追加</button></div>` : ""}`;
}
/* シリーズの管理：大分類ごとのまとまり（押すと開閉）。上にジャンル・並び順と、探す・追加の欄。名前を押すと作品一覧。
   右上の「編集」で、シリーズの大分類・ジャンル・名前・削除と、大分類の並び替え・名前・削除（見出し） */
function seriesSettingsHtml() {
  const cnt = usedNames("series");
  const smap = seriesMainMap().map;
  const cats = M("seriesCats");
  const ccnt = usedNames("seriesCats");
  const q = norm(setQ);
  const all = M("series");
  const nG = g => all.filter(n => g === "all" || smap[n] === g).length;
  const hitCat = k => q && norm(k).includes(q);
  let rows = all.filter(n => setSerG === "all" || smap[n] === setSerG);
  rows.sort(setSerSort === "count" ? (a, b) => (cnt[b] || 0) - (cnt[a] || 0) || a.localeCompare(b, "ja") : (a, b) => a.localeCompare(b, "ja"));
  const row = n => {
    const c = cnt[n] || 0;
    const curCat = serCatOf(n);
    const kind = smap[n] === "a" ? "a" : "d";
    const name = setRen === n && !setRenK ? renIn(n) : setEdit ? `<button type="button" class="sname ed" data-mrename="${esc(n)}" aria-label="${esc(n)}の名前を変更">${esc(n)}</button>` : `<button type="button" class="sname" data-seropen="${esc(n)}" title="作品一覧を開く">${esc(n)}</button>`;
    if (!setEdit) return `<div class="srow${c ? "" : " zero"}">${name}${setSerG === "all" ? `<span class="kind ${kind}">${kind === "a" ? "アニメ" : "ドラマ"}</span>` : ""}<small class="mcnt">${c}作品</small></div>`;
    const catSel = `<select class="sercat-sel${curCat ? " on" : ""}" data-sercat="${esc(n)}" aria-label="${esc(n)}の大分類"><option value="">未分類</option>${cats.map(k => `<option value="${esc(k)}"${curCat === k ? " selected" : ""}>${esc(k)}</option>`).join("")}</select>`;
    return `<div class="srow ed${c ? "" : " zero"}">${name}${catSel}<button type="button" class="kind ${kind} kindsw" data-sermain="${esc(n)}" aria-label="ジャンルを切り替え">${kind === "a" ? "アニメ" : "ドラマ"} ⇄</button>${kind === "d" ? `<button type="button" class="u-btn sm txt toslot" data-toslot="${esc(n)}" title="このシリーズの作品をまとめて放送枠に移します">放送枠へ</button>` : ""}${delBtn(n, c)}</div>`;
  };
  /* 探しているときは、名前が合うシリーズと、名前が合う大分類のシリーズ全部 */
  const pick = (k, l) => (q && !hitCat(k) ? l.filter(n => norm(n).includes(q)) : l);
  const groups = [...cats.map(k => [k, pick(k, rows.filter(n => serCatOf(n) === k))]), ["", pick("", rows.filter(n => !serCatOf(n) || !cats.includes(serCatOf(n))))]].filter(([k, l]) => l.length || (setEdit && k && (!q || hitCat(k))));
  return `<div class="smbar">
      <div class="sseg" role="radiogroup" aria-label="ジャンル">${[["all", "すべて"], ["a", "アニメ"], ["d", "ドラマ"]].map(([v, l]) => `<button type="button" role="radio" data-serg="${v}" aria-checked="${setSerG === v}">${l}<small>${nG(v)}</small></button>`).join("")}</div>
      <button type="button" class="smsort" data-sersort="${setSerSort === "count" ? "name" : "count"}" aria-label="並び順を切り替え">${SORT_IC}<span>${setSerSort === "count" ? "作品数" : "名前"}</span></button>
    </div>
    ${qaddHtml("シリーズ・大分類を探す／追加", ["series", "シリーズ"], ["seriesCats", "大分類"])}
    ${groups.length ? `<div class="slgs">${groups.map(([k, l]) => groupHtml("seriesCats", k, k ? esc(k) : "未分類", l.length, "", l.map(row).join(""), false, !!q, "mlist slist", ccnt[k] || 0)).join("")}</div>` : `<p class="hint" style="padding:10px">${q ? "一致するものはありません" : "まだありません"}</p>`}`;
}
/* 放送局・放送枠：放送局ごとのまとまり（押すと開閉）に放送枠。⠿で並び替え。上に探す・追加の欄。
   右上の「編集」で、放送枠の放送局・名前・削除と、放送局の並び替え・名前・削除（見出し） */
function slotSettingsHtml() {
  const cnt = usedNames("slots");
  const scnt = usedNames("stations");
  const all = M("slots");
  const st = M("stations");
  const q = norm(setQ);
  const hitSt = k => q && norm(k).includes(q);
  const row = n => {
    const i = all.indexOf(n);
    const cur = slotStOf(n);
    const name = setRen === n && !setRenK ? renIn(n) : setEdit ? `<button type="button" class="mname ed" data-mrename="${esc(n)}" aria-label="${esc(n)}の名前を変更">${esc(n)}</button>` : `<span class="mname">${esc(n)}</span>`;
    const ed = setEdit
      ? `<select class="sercat-sel${cur ? " on" : ""}" data-slotst="${esc(n)}" aria-label="${esc(n)}の放送局"><option value="">放送局なし</option>${st.map(k => `<option value="${esc(k)}"${cur === k ? " selected" : ""}>${esc(k)}</option>`).join("")}</select>${delBtn(n, cnt[n] || 0)}`
      : `<small class="mcnt">${cnt[n] || 0}作品</small>`;
    return `<div class="mrow2" data-mi="${i}" data-sortrow>${GRIP("master")}${name}${ed}</div>`;
  };
  const g = new Map(slotGroups().map(([k, l]) => [k, l]));
  const groups = [...st.map(k => [k, g.get(k) || []]), ["", g.get("") || []]]
    .map(([k, l]) => [k, q && !hitSt(k) ? l.filter(n => norm(n).includes(q)) : l])
    .filter(([k, l]) => l.length || (setEdit && k && (!q || hitSt(k))));
  return `${qaddHtml("放送局・放送枠を探す／追加", ["slots", "放送枠"], ["stations", "放送局"])}
    ${groups.length ? `<div class="slgs">${groups.map(([k, l]) => groupHtml("stations", k, k ? esc(k) : "放送局なし", l.length, "枠", l.map(row).join(""), true, !!q, "mlist", scnt[k] || 0)).join("")}</div>` : `<p class="hint">${q ? "一致するものはありません" : "まだありません"}</p>`}`;
}
/* 設定のシリーズ以外（シリーズ大分類・放送局・配信サイト・投稿者・グループ）：⠿で並び替え、名前を押すと変更 */
function masterListHtml() {
  const cnt = usedNames(setKey);
  const unit = setKey === "seriesCats" ? "シリーズ" : setKey === "authors" || setKey === "groups" || setKey === "soloGroups" ? "本" : "作品";
  const rows = M(setKey);
  return `<p class="hint" style="margin:8px 0">⠿で並び替え。名前の変更・削除は右上の「編集」から</p>
    <div class="mlist">${
      rows.length
        ? rows
            .map(
              (n, i) => `<div class="mrow2" data-mi="${i}" data-sortrow>
      ${GRIP("master")}
      ${setRen === n ? `<input class="mren" data-mold="${esc(n)}" value="${esc(n)}" autocomplete="off" aria-label="新しい名前">` : setEdit ? `<button type="button" class="mname ed" data-mrename="${esc(n)}" aria-label="${esc(n)}の名前を変更">${esc(n)}</button>` : `<span class="mname">${esc(n)}</span>`}
      <small class="mcnt">${cnt[n] || 0}${unit}</small>
      ${setEdit ? `<button type="button" class="u-btn sm txt danger delsm${setDel === n ? " pri armed" : ""}" data-mdel="${esc(n)}">${setDel === n ? (cnt[n] ? `${cnt[n]}件から外して削除` : "もう一度押すと削除") : "削除"}</button>` : ""}</div>`,
            )
            .join("")
        : `<p class="hint">まだありません</p>`
    }</div>`;
}
/* 設定は「表示・選択肢の管理・データ・アカウント」の一覧。項目を押すとその中身の画面へ（setPage） */
let setPage = "",
  setEdit = false; // 「編集」を押したときだけ削除ボタンを出す
const SET_IC = {
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m10.8 12.2 9.2-9.2M17 6l3 3M15 8l2 2"/>',
  theme: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  series: '<path d="M12 3 3 7.5 12 12l9-4.5z"/><path d="m3 12 9 4.5 9-4.5M3 16.5 12 21l9-4.5"/>',
  seriesCats: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  stations: '<path d="M4 10a8 8 0 0 1 16 0M7.5 11a4.5 4.5 0 0 1 9 0"/><circle cx="12" cy="12" r="1.5"/><path d="M12 13.5V21"/>',
  slots: '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M7 14h4"/>',
  vods: '<rect x="3" y="5" width="18" height="13" rx="2"/><path d="m10 9 5 2.5-5 2.5z"/>',
  authors: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  soloGroups: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  groups: '<circle cx="9" cy="8" r="3.5"/><circle cx="17" cy="9" r="2.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M15 14.5a5 5 0 0 1 6.5 4.5"/>',
  bk: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  save: '<path d="M7 18a5 5 0 1 1 .9-9.9A6 6 0 0 1 19.5 10 4 4 0 0 1 18 18z"/><path d="m9.5 13.5 2 2 3.5-4"/>',
  size: '<ellipse cx="12" cy="5.5" rx="8" ry="2.5"/><path d="M4 5.5v13c0 1.4 3.6 2.5 8 2.5s8-1.1 8-2.5v-13M4 12c0 1.4 3.6 2.5 8 2.5s8-1.1 8-2.5"/>',
  dev: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  speed: '<path d="M4 18a8 8 0 1 1 16 0"/><path d="m12 18 4-5"/>',
  out: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11"/>',
};
SET_IC.grp = SET_IC.groups;
SET_IC.usage = SET_IC.size;
const setIc = k => `<svg class="seti" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SET_IC[k]}</svg>`;
const SET_TITLE = { bk: "バックアップ", trash: "ゴミ箱", usage: "使用量", grp: "グループ", ...Object.fromEntries(MKEYS), slots: "放送局・放送枠" };
/* 中の画面から戻る先（グループの種類は、グループの画面へ） */
const SET_BACK = { soloGroups: "grp", groups: "grp" };
function settingsHtml() {
  const th = U.theme();
  if (setPage) {
    const isM = MKEYS.some(([k]) => k === setPage) || setPage === "grp";
    const head = `<div class="whd sethd"><button type="button" class="u-btn icon txt setback" data-setpg="${SET_BACK[setPage] || ""}" aria-label="戻る"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg></button><div class="whd-t"><h1>${esc(SET_TITLE[setPage] || "設定")}</h1></div>${isM ? `<button type="button" class="u-btn sm setedit${setEdit ? " pri" : ""}" data-setedit="1">${setEdit ? "完了" : "編集"}</button>` : ""}</div>`;
    if (setPage === "bk") return head + backupHtml() + backupImgHtml();
    if (setPage === "trash") return head + trashHtml();
    if (setPage === "usage") return head + `<div class="setgrp">${usageRows()}</div>`;
    const ser = setPage === "series";
    const grpSeg = setPage === "grp" ? `<div class="u-seg setgseg" role="radiogroup" aria-label="グループの種類">${[["soloGroups", "一人実況"], ["groups", "コラボ"]].map(([v, l]) => `<button type="button" role="radio" data-setgrp="${v}" aria-checked="${setKey === v}" aria-selected="${setKey === v}">${l}<small>${M(v).length}</small></button>`).join("")}</div>` : "";
    if (ser) return head + seriesSettingsHtml();
    if (setPage === "slots") return head + slotSettingsHtml();
    return `${head}${grpSeg}${masterListHtml()}
    <div class="sernew madd2"><input id="maddIn" autocomplete="off" placeholder="追加する名前"><button type="button" class="u-btn sm" data-madd="1">＋ 追加</button></div>`;
  }
  const row = (k, lab, val, attr = `data-setpg="${k}"`) => `<button type="button" class="setrow" ${attr}>${setIc(k)}<span class="setl">${lab}</span><span class="setv">${val}</span><svg class="setcv" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button>`;
  const tl = trashList().length;
  return `<div class="whd"><div class="whd-t"><h1><span class="lhd lhd-st"><svg class="lhic" viewBox="0 0 24 24" aria-hidden="true">${NAV_IC.gear.replace(/^<svg[^>]*>|<\/svg>$/g, "")}</svg><span class="lhn">設定</span></span></h1></div>${topGear()}</div>
    <div class="setsec">表示</div>
    <div class="setgrp"><div class="setrow static">${setIc("theme")}<span class="setl">テーマ</span><div class="u-seg hseg3 setthm3" role="radiogroup" aria-label="テーマ">${[["auto", "自動"], ["light", "ライト"], ["dark", "ダーク"]].map(([v, l]) => `<button type="button" role="radio" data-setthm="${v}" aria-selected="${th === v}" aria-checked="${th === v}">${l}</button>`).join("")}</div></div></div>
    <div class="setsec">作品の分類</div>
    <div class="setgrp">${row("series", "シリーズ", `${M("series").length}・大分類${M("seriesCats").length}`)}${row("slots", "放送局・放送枠", `${M("stations").length}局・${M("slots").length}枠`)}</div>
    <div class="setsec">YouTube</div>
    <div class="setgrp">${row("authors", "投稿者", M("authors").length)}${row("grp", "グループ", `一人実況${M("soloGroups").length}・コラボ${M("groups").length}`)}</div>
    <div class="setsec">データ</div>
    <div class="setgrp">${row("bk", "バックアップ", "書き出す・戻す")}${row("trash", "ゴミ箱", tl ? `${tl}件` : "空")}</div>
    <div class="setsec">連携</div>
    <div class="setgrp"><div class="setrow static">${setIc("key")}<span class="setl">TMDB APIキー<small class="setsm">ドラマ・映画の情報取得</small></span><input id="tmKey" class="u-input setkey" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" data-1p-ignore data-lpignore="true" placeholder="貼り付け" value="${esc(master.tmdbKey || "")}" aria-label="TMDB APIキー"></div>${alStSetRow()}</div>
    <div class="setsec">アカウント</div>
    <div class="setgrp"><div class="setrow static">${setIc("save")}<span class="setl">保存</span><span class="setv">${saveNoteHtml()}</span></div>${row("usage", "使用量", "データ・保存量・起動")}<button type="button" class="setrow danger" data-logout="1">${setIc("out")}<span class="setl">ログアウト</span></button></div>`;
}
/* ---------- 使用量（設定のアカウント）：データ量・端末の保存容量・起動の速さ ---------- */
const fmtB = b => (b >= 1048576 ? `${(b / 1048576).toFixed(1)}MB` : `${Math.max(1, Math.round(b / 1024))}KB`);
function usageRows() {
  const live = o => Object.values(o || {}).filter(x => x && !x.deleted);
  const ti = live(over),
    yt = live(ytOver);
  const epN = Object.values(prog).reduce((a, p) => a + (Array.isArray(p && p.eps) ? p.eps.length : 0), 0);
  const imgN = [...ti, ...yt].filter(x => x.img).length;
  /* 作品・話数・YouTube の文字データの大きさ（画像は別に保存していて、ここには入らない） */
  const bytes = new Blob([JSON.stringify([over, prog, ytOver])]).size;
  const sec = t => (t ? `${(t / 1000).toFixed(1)}秒` : "—");
  /* 端末の保存容量は読み取りに少しかかるので、出してから書き込む */
  if (navigator.storage && navigator.storage.estimate)
    navigator.storage
      .estimate()
      .then(e => {
        const el = $("#setDev");
        if (el) el.textContent = fmtB(e.usage || 0);
      })
      .catch(() => {});
  /* Firebase の無料枠の目安：全部読むときの件数（ゴミ箱の作品も1件ずつ。ふだんは変わった分だけ読む。core.js の dsSync）と、保存量（文字データ＋画像） */
  const reads = Object.keys(over).length + Object.keys(prog).length + Object.keys(ytOver).length + 1;
  fbUsageLoad(bytes, imgN);
  return `<div class="setrow static">${setIc("size")}<span class="setl">データ</span><span class="setv">作品${ti.length + yt.length}・${epN}話・画像${imgN}枚／${fmtB(bytes)}</span></div><div class="setrow static">${setIc("speed")}<span class="setl">読み込み<small class="setsm">新しい端末の初回だけ約${reads.toLocaleString()}回</small></span><span class="setv">変わった分だけ</span></div><div class="setrow static">${setIc("size")}<span class="setl">保存量<small class="setsm">無料枠は1GB（画像は推定）</small></span><span class="setv" id="setFb">—</span></div><div class="setrow static">${setIc("dev")}<span class="setl">端末の保存容量</span><span class="setv" id="setDev">—</span></div><div class="setrow static">${setIc("speed")}<span class="setl">起動</span><span class="setv">表示 ${sec(bootT.show)}・最新 ${sec(bootT.sync)}</span></div>`;
}
/* Firebase に保存している量の目安：画像は端末に控えた分（一覧用 s・詳細用 l）の大きさの平均で見積もる（控えがなければ s 30KB・l 70KB）。
   Firebase には画像を文字（base64）にして入れているので、4/3倍 */
async function fbUsageLoad(textBytes, imgN) {
  await null; // 設定の画面を書き込んでから数える
  const sum = { s: 0, l: 0 },
    n = { s: 0, l: 0 };
  try {
    const c = await caches.open(IMG_CACHE);
    for (const r of await c.keys()) {
      const m = /\/__img\/([sl])\//.exec(r.url);
      const res = m && (await c.match(r));
      if (!res) continue;
      sum[m[1]] += (await res.blob()).size;
      n[m[1]]++;
    }
  } catch (e) {}
  const per = (n.s ? sum.s / n.s : 30 * 1024) + (n.l ? sum.l / n.l : 70 * 1024);
  const total = textBytes + (per * imgN * 4) / 3;
  const el = $("#setFb");
  if (el) el.textContent = `約${fmtB(total)}・${((total / 1073741824) * 100).toFixed(1)}%`;
}
/* ---------- ゴミ箱：削除した作品（アニメ・ドラマなどとYouTube）。30日間は戻せる ---------- */
let trashOpen = false,
  trashArm = "";
function trashList() {
  const a = Object.entries(over)
    .filter(([, o]) => o && o.deleted && typeof o.t === "string")
    .map(([id, o]) => ({ col: "titles", id, t: o.t, at: +o.deleted, tag: kindTag({ k: "a", ...o }) }));
  const b = Object.entries(ytOver)
    .filter(([, o]) => o && o.deleted && o.t)
    .map(([id, o]) => ({ col: "yt", id, t: o.t, at: +o.deleted, tag: `<span class="kind yauth">YouTube</span>` }));
  return [...a, ...b].sort((x, y) => y.at - x.at);
}
function trashHtml() {
  const l = trashList();
  const row = x => {
    const key = `${x.col}/${x.id}`,
      d = new Date(x.at),
      left = Math.max(1, Math.ceil((x.at + TRASH_DAYS * 864e5 - Date.now()) / 864e5)),
      arm = trashArm === key;
    return `<div class="trrow"><span class="trk">${x.tag}</span><span class="trt"><b>${esc(x.t)}</b><small>${d.getMonth() + 1}/${d.getDate()} に削除・あと${left}日で完全に削除</small></span><span class="trb"><button type="button" class="u-btn sm" data-trback="${esc(key)}">戻す</button><button type="button" class="u-btn sm${arm ? " armed" : ""}" data-trdel="${esc(key)}">${arm ? "もう一度押すと完全に削除" : "完全に削除"}</button></span></div>`;
  };
  return `<div class="bkbox bkdata trash"><div class="bkhd"><b>ゴミ箱</b><span class="trn">${l.length ? `${l.length}件` : "空です"}</span>${
    l.length ? `<span class="bkrow"><button type="button" class="u-btn sm" data-trtog="1" aria-expanded="${trashOpen}">${trashOpen ? "閉じる" : "中を見る"}${FOLD_IC}</button></span>` : ""
  }</div>
    <p class="hint">${TRASH_DAYS}日間はここから戻せます</p>
    ${trashOpen && l.length ? `<div class="trlist">${l.map(row).join("")}</div>` : ""}</div>`;
}
/* ゴミ箱から戻す（fromToast＝削除した直後の「元に戻す」から） */
function trashRestore(col, id, fromToast) {
  const src = col === "yt" ? ytOver : over;
  if (!src[id]) return;
  src[id] = { ...src[id], deleted: null };
  if (col === "yt") ytRebuild();
  else rebuild();
  render();
  refreshSettings();
  mergeDoc(col, id, { deleted: null }).catch(fail);
  if (!fromToast) toast(`「${String(src[id].t || "").slice(0, 18)}」を戻しました`);
}
/* ---------- バックアップ：全データ（作品・話数・マスタ・YouTube）を1つのファイルに書き出す／ファイルから戻す ---------- */
let bkPending = null; // 読み込んだファイルの中身（戻す前の確認中）
let bkArm = false;
const BK_COLS = [
  ["titles", "作品", () => over],
  ["progress", "話数", () => prog],
  ["master", "マスタ", () => ({ all: master })],
  ["yt", "YouTube", () => ytOver],
];
function backupHtml() {
  const p = bkPending;
  const cnt = d => BK_COLS.map(([k, l]) => `${l} ${Object.keys(d[k] || {}).length}件`).join("・");
  return `<div class="bkbox bkdata"><div class="bkhd"><b>データのバックアップ</b><span class="bkrow"><button type="button" class="u-btn sm" data-bkout="1">ファイルに書き出す</button><label class="u-btn sm bkin">ファイルから戻す<input type="file" id="bkFile" accept="application/json,.json" hidden></label></span></div>
    
    ${
      p
        ? `<div class="bkconf"><p><b>${esc(p.name)}</b>（${esc(p.at)}）<br>${cnt(p.data)}</p><p class="hint">ファイルにある作品などを、ファイルの内容で上書きします。ファイルにない作品はそのまま残ります。</p><div class="bkrow"><button type="button" class="u-btn sm" data-bkcancel="1">やめる</button><button type="button" class="u-btn sm pri${bkArm ? " armed" : ""}" data-bkgo="1">${bkArm ? "もう一度押すと戻す" : "このファイルで戻す"}</button></div></div>`
        : ""
    }</div>`;
}
function backupOut() {
  const data = {};
  BK_COLS.forEach(([k, , f]) => (data[k] = f()));
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const blob = new Blob([JSON.stringify({ app: "entame", v: 1, at: d.toISOString(), data })], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `entame-backup-${ymd}.json`;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 1000);
  toast("バックアップのファイルを書き出しました");
}
async function backupRead(file) {
  try {
    const j = JSON.parse(await file.text());
    if (!j || j.app !== "entame" || !j.data || typeof j.data.titles !== "object") throw new Error("形式が違います");
    const at = j.at ? new Date(j.at) : null;
    bkPending = { name: file.name, at: at ? `${at.getFullYear()}/${at.getMonth() + 1}/${at.getDate()} ${at.getHours()}:${String(at.getMinutes()).padStart(2, "0")} に書き出し` : "日時不明", data: j.data };
  } catch (e) {
    bkPending = null;
    toast("このファイルは読み込めませんでした（エンタメ管理のバックアップではありません）");
  }
  bkArm = false;
  refreshSettings();
}
async function backupRestore() {
  const d = bkPending && bkPending.data;
  if (!d || !db) return;
  const list = [];
  BK_COLS.forEach(([k]) => Object.entries(d[k] || {}).forEach(([id, v]) => v && typeof v === "object" && list.push([`${k}/${id}`, v])));
  bkPending = null;
  bkArm = false;
  refreshSettings();
  toast(`${list.length}件を戻しています…`);
  try {
    for (let i = 0; i < list.length; i += 400) await db.setMany(list.slice(i, i + 400));
    toast(`${list.length}件をバックアップから戻しました`);
  } catch (e) {
    fail(e);
  }
}
/* 画像のバックアップ：データのファイルとは別の1つのファイルに、大きい画像（詳細用）を全部書き出す。
   戻すときは大きい画像から一覧用の小さい画像も作り直す。今の作品の画像の版と同じものだけ戻す（あとで変えた画像は上書きしない） */
let bkImg = { busy: false, pend: null, msg: "" };
const bkImgKeys = () => [
  ...items.filter(i => i.img).map(i => [i.id, i.img]),
  ...Object.entries(ytOver || {}).filter(([, x]) => x && x.img && !x.deleted).map(([id, x]) => [YT_PRE + id, x.img]),
];
const blobToData = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
const bkImgSay = m => { bkImg.msg = m; const el = document.getElementById("bkImgMsg"); if (el) el.textContent = m; };
const bkMB = n => (n / 1048576).toFixed(n < 10485760 ? 1 : 0) + "MB";
function backupImgHtml() {
  const p = bkImg.pend, n = bkImgKeys().length;
  return `<div class="bkbox bkdata bkimg"><div class="bkhd"><b>画像のバックアップ</b><span class="bkrow"><button type="button" class="u-btn sm" data-bkimg="out"${bkImg.busy ? " disabled" : ""}>画像を書き出す</button><label class="u-btn sm bkin${bkImg.busy ? " is-off" : ""}">画像を戻す<input type="file" id="bkImgFile" accept="application/json,.json" hidden${bkImg.busy ? " disabled" : ""}></label></span></div>
    <p class="hint">画像 ${n}枚を、データとは別のファイルに書き出します（大きいファイルになります）</p>
    ${p ? `<div class="bkconf"><p><b>${esc(p.name)}</b><br>画像 ${p.n}枚（このうち今の作品の画像と同じもの ${p.ok}枚を戻します）</p><div class="bkrow"><button type="button" class="u-btn sm" data-bkimg="cancel">やめる</button><button type="button" class="u-btn sm pri" data-bkimg="go">この画像で戻す</button></div></div>` : ""}
    <p class="hint bkimg-msg" id="bkImgMsg" role="status">${esc(bkImg.msg)}</p></div>`;
}
async function bkImgPool(list, n, f) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, list.length) }, async () => { while (i < list.length) await f(list[i++]); }));
}
async function bkImgOut() {
  if (bkImg.busy || !db) return;
  const keys = bkImgKeys();
  if (!keys.length) return toast("書き出す画像がありません");
  bkImg.busy = true;
  refreshSettings();
  const parts = [];
  let done = 0, miss = 0;
  try {
    await bkImgPool(keys, 6, async ([k, v]) => {
      let d = "";
      const b = await imgDiskGet("l", k, v);
      if (b) d = await blobToData(b);
      else {
        const s = await db.doc(`imgl/${k}`).get().catch(() => null);
        const x = s && s.exists && s.data();
        if (x && x.d) d = x.d;
      }
      if (d) { const t = JSON.stringify(k) + ":" + JSON.stringify({ v, d }); parts.push(t); } else miss++;
      bkImgSay(`画像を集めています… ${++done}/${keys.length}`);
    });
    const body = [];
    parts.forEach((t, i) => body.push(i ? "," : "", t));
    const blob = new Blob([`{"app":"entame-img","v":1,"at":${JSON.stringify(new Date().toISOString())},"imgs":{`, ...body, "}}"], { type: "application/json" });
    const dt = new Date(), ymd = `${dt.getFullYear()}${String(dt.getMonth() + 1).padStart(2, "0")}${String(dt.getDate()).padStart(2, "0")}`;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `entame-images-${ymd}.json`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    bkImg.msg = `画像 ${parts.length}枚を書き出しました（${bkMB(blob.size)}）${miss ? `・読めなかった画像 ${miss}枚` : ""}`;
  } catch (e) {
    bkImg.msg = "";
    fail(e);
  } finally {
    bkImg.busy = false;
    refreshSettings();
  }
}
async function bkImgRead(file) {
  bkImgSay("ファイルを読み込んでいます…");
  try {
    const j = JSON.parse(await file.text());
    if (!j || j.app !== "entame-img" || !j.imgs || typeof j.imgs !== "object") throw new Error("形式が違います");
    const all = Object.entries(j.imgs).filter(([, x]) => x && x.d && x.v);
    const ok = all.filter(([k, x]) => { const o = imgObj(k); return o && o.img === x.v; });
    bkImg.pend = { name: file.name, n: all.length, ok: ok.length, list: ok };
    bkImg.msg = "";
  } catch (e) {
    bkImg.pend = null;
    bkImg.msg = "";
    toast("このファイルは読み込めませんでした（エンタメ管理の画像のバックアップではありません）");
  }
  refreshSettings();
}
const dataToImg = d => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error("画像を読み込めませんでした")); im.src = d; });
async function bkImgRestore() {
  const p = bkImg.pend;
  if (!p || !db || bkImg.busy) return;
  bkImg.pend = null;
  bkImg.busy = true;
  refreshSettings();
  let done = 0, bad = 0;
  try {
    await bkImgPool(p.list, 3, async ([k, x]) => {
      try {
        const small = shrink(await dataToImg(x.d), 360, 0.8, 60e3);
        await Promise.all([db.doc(`imgl/${k}`).set({ d: x.d, v: x.v }), db.doc(`imgs/${k}`).set({ d: small, v: x.v })]);
      } catch (e) {
        bad++;
      }
      bkImgSay(`画像を戻しています… ${++done}/${p.list.length}`);
    });
    bkImg.msg = `画像 ${done - bad}枚を戻しました${bad ? `・戻せなかった画像 ${bad}枚` : ""}`;
  } finally {
    bkImg.busy = false;
    refreshSettings();
  }
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-bkimg]");
  if (!b) return;
  const k = b.dataset.bkimg;
  if (k === "out") bkImgOut();
  else if (k === "go") bkImgRestore();
  else if (k === "cancel") { bkImg.pend = null; refreshSettings(); }
});
document.addEventListener("change", e => {
  if (e.target.id === "bkImgFile" && e.target.files[0]) bkImgRead(e.target.files[0]);
  if (e.target.id === "tmKey") {
    const v = e.target.value.trim();
    if (v === (master.tmdbKey || "")) return;
    master.tmdbKey = v;
    saveMaster();
    toast(v ? "TMDBのAPIキーを保存しました" : "TMDBのAPIキーを消しました");
  }
  if (e.target.id === "bkFile" && e.target.files[0]) backupRead(e.target.files[0]);
  if (e.target.id === "setSerCatSel") {
    setSerCat = e.target.value;
    refreshSettings(false);
  }
  if (e.target.matches("[data-slotst]")) {
    const name = e.target.dataset.slotst;
    const v = e.target.value;
    master = { ...master, slotSt: { ...(master.slotSt || {}), [name]: v } };
    saveMaster();
    refreshSettings();
    toast(v ? `「${name}」を「${v}」の放送枠にしました` : `「${name}」の放送局を外しました`);
  }
  if (e.target.matches("[data-sercat]")) {
    const name = e.target.dataset.sercat;
    const cat = e.target.value;
    const sc = { ...(master.seriesCat || {}) };
    if (cat) sc[name] = cat;
    else delete sc[name];
    master = { ...master, seriesCat: sc };
    saveMaster();
    render();
    refreshSettings();
    toast(cat ? `「${name}」を「${cat}」に入れました` : `「${name}」の大分類を外しました`);
  }
});
/* 探す・追加の欄：Enter で、一致するものがなければ最初の「＋ 追加」 */
document.addEventListener("keydown", e => {
  if (e.target.id === "mq" && isEnter(e) && $("[data-qadd]")) {
    e.preventDefault();
    $("[data-qadd]").click();
  }
});
/* 設定の一覧：⠿を押さえたまま上下に動かして並び替え（しくみは core.js の GRIP） */
SORT_DONE.master = (box, rows) => {
  /* 表示中の行（絞り込み中はその一部）の新しい順番を、全体の並びの同じ位置に当てはめる */
  const l = M(setKey);
  const shown = rows.map(x => +x.dataset.mi);
  const slots = [...shown].sort((a, b) => a - b);
  const nl = [...l];
  slots.forEach((pos, k) => (nl[pos] = l[shown[k]]));
  if (nl.some((x, k) => x !== l[k])) {
    setDel = null;
    setMasterList(setKey, nl);
  } else refreshSettings();
};
/* 大分類・放送局の見出しの⠿：その種類の並びを変える（表示中のまとまりだけを、全体の同じ位置に当てはめる） */
SORT_DONE.grp = (box, rows) => {
  const gk = rows[0] && rows[0].dataset.gk;
  if (!gk) return refreshSettings();
  const l = M(gk);
  const shown = rows.map(x => +x.dataset.gi);
  const slots = [...shown].sort((a, b) => a - b);
  const nl = [...l];
  slots.forEach((pos, k) => (nl[pos] = l[shown[k]]));
  if (nl.some((x, k) => x !== l[k])) {
    setDel = null;
    setMasterList(gk, nl);
  } else refreshSettings();
};
function openSettings(page = "") {
  setPage = page || "";
  setEdit = false;
  if (MKEYS.some(([k]) => k === setPage)) setKey = setPage;
  bkPending = null;
  trashOpen = setPage === "trash";
  trashArm = "";
  bkArm = false;
  closeDD();
  openId = null;
  ytOpen = null;
  yform = null;
  epEdit = null;
  form = null;
  {
    alC = null;
    if ($("#alLayer")) $("#alLayer").innerHTML = "";
  }
  setQ = "";
  setDel = null;
  setRen = null;
  setRenK = "";
  /* 設定はポップアップではなく、番組表・ライブラリと同じ1つの画面（state.mode = "set"）。開いている詳細・編集は閉じる */
  if ($("#layer").innerHTML) close();
  if (state.mode !== "set") {
    setMode("set");
    go();
  } else go();
}
/* 設定の画面の中身（render から呼ぶ） */
const renderSettings = () => `<div class="setpage form" id="setIn">${settingsHtml()}</div>`;
function refreshSettings(keepScroll = true) {
  const el = $("#setIn");
  if (!el || gDrag) return;
  const sh = el.closest(".sheet");
  const y = sh ? sh.scrollTop : scrollY;
  const ly = el.querySelector(".mlist")?.scrollTop || 0;
  const f = document.activeElement && document.activeElement.id;
  el.innerHTML = settingsHtml();
  if (keepScroll) {
    if (sh) sh.scrollTop = y;
    else if (Math.abs(scrollY - y) > 1) scrollTo(0, y);
    const l = el.querySelector(".mlist");
    if (l) l.scrollTop = ly;
  }
  if (f === "mq") {
    const q = $("#mq");
    if (q) {
      q.focus({ preventScroll: true });
      q.setSelectionRange(q.value.length, q.value.length);
    }
  }
}
function setMasterList(key, list) {
  master = { ...master, [key]: list };
  saveMaster();
  render();
  refreshSettings();
}
/* 名前の変更・削除を作品にも反映する（to=""で外す） */
function propagate(key, from, to) {
  if (key === "seriesCats") {
    const sc = { ...(master.seriesCat || {}) };
    let n = 0;
    Object.keys(sc).forEach(s => {
      if (sc[s] === from) {
        if (to) sc[s] = to;
        else delete sc[s];
        n++;
      }
    });
    if (n) master = { ...master, seriesCat: sc };
    return n;
  }
  if (key === "authors" || key === "groups" || key === "soloGroups") {
    const ids = ytItems
      .filter(x => (key === "authors" ? x.a === from : key === "groups" ? ytSub(x) === from : ytSolo(x) === from))
      .map(x => x.id);
    ids.forEach(id => {
      const p = key === "authors" ? { a: to } : key === "groups" ? { g: to || COLLAB } : { sg: to };
      ytOver[id] = { ...(ytOver[id] || {}), ...p };
    });
    if (ids.length) {
      ytRebuild();
      ids.forEach(id => saveDoc("yt", id, ytOver[id]).catch(fail));
    }
    return ids.length;
  }
  const ch = [];
  items.forEach(i => {
    if (key === "series") {
      if (i.series === from) ch.push([i.id, { series: to }]);
      return;
    }
    if (key === "slots") {
      if (i.slot === from) ch.push([i.id, { slot: to }]);
      return;
    }
    const m = mediaOf(i);
    const sw = l => [...new Set(l.map(v => (v === from ? to : v)).filter(Boolean))];
    if (key === "stations" && m.stations.includes(from)) {
      const st = sw(m.stations);
      ch.push([
        i.id,
        { media: m.media, stations: st, plat: m.plat, vods: m.vods },
      ]);
    }
    if (key === "vods" && (m.plat.includes(from) || m.vods.includes(from))) {
      const pl = sw(m.plat),
        vd = sw(m.vods);
      ch.push([
        i.id,
        { media: m.media, stations: m.stations, plat: pl, vods: vd },
      ]);
    }
  });
  ch.forEach(([id, p]) => {
    over[id] = { ...(over[id] || {}), ...p };
  });
  if (ch.length) {
    rebuild();
    ch.forEach(([id, p]) => mergeDoc("titles", id, p).catch(fail));
  }
  return ch.length;
}
function close() {
  closeDD();
  lockScroll(false);
  ytOpen = null;
  yform = null;
  openId = null;
  epEdit = null;
  form = null;
  {
    alC = null;
    if ($("#alLayer")) $("#alLayer").innerHTML = "";
  }
  closeSub();
  document.querySelectorAll(".imgview").forEach(e => e.remove());
  $("#layer").innerHTML = "";
  if (mainStale) render();
}
/* 通知は共通部品（U.toast） */
function toastUndo(m, undo) {
  U.toast(stLabel(m), {
    undo: () => {
      undo();
      toast("元に戻しました");
    },
  });
}
const toast = m => U.toast(stLabel(m));
/* 設定画面の中の操作 */
const SETTINGS_ACTIONS = [
  /* 名前変更中に別の場所やボタンを押したときは、先に名前の変更を確定させる */
  [
    null,
    (el, x, e) => {
      if (setRen && !e.target.closest(".mren")) commitRename();
      return false;
    },
  ],
  [
    "[data-setedit]",
    () => {
      setEdit = !setEdit;
      setDel = null;
      refreshSettings();
    },
  ],
  /* まとまりの見出しを押して開閉（端末に覚える） */
  [
    "[data-setfold]",
    el => {
      const k = el.dataset.setfold;
      setFold = { ...setFold, [k]: el.getAttribute("aria-expanded") !== "true" };
      ls.set(K_SETFOLD, setFold);
      refreshSettings();
    },
  ],
  /* グループの種類（一人実況・コラボ）の切り替え */
  [
    "[data-setgrp]",
    el => {
      setGrp = setKey = el.dataset.setgrp;
      setEdit = false;
      setDel = null;
      setRen = null;
      setRenK = "";
      refreshSettings(false);
    },
  ],
  /* 設定の中の画面を移る（data-setpg="" は一覧に戻る） */
  [
    "[data-setpg]",
    el => {
      setPage = el.dataset.setpg;
      setEdit = false;
      if (setPage === "soloGroups" || setPage === "groups") setPage = "grp";
      if (MKEYS.some(([k]) => k === setPage)) setKey = setPage;
      if (setPage === "grp") setKey = setGrp;
      setQ = "";
      setDel = null;
      setRen = null;
      setRenK = "";
      trashOpen = setPage === "trash";
      refreshSettings(false);
      scrollTo(0, 0);
    },
  ],
  /* 表示：自動・ライト・ダーク（スマホは上の帯の月マークをなくしたので、ここで切り替える） */
  [
    "[data-setthm]",
    el => {
      U.setTheme(el.dataset.setthm);
      refreshSettings();
    },
  ],
  /* シリーズの検索：キャンセルで消す（ライブラリの検索と同じ） */
  [
    "[data-mqclr]",
    () => {
      setQ = "";
      refreshSettings(false);
    },
  ],
  ["[data-logout]", () => doLogout()],
  [
    "[data-trtog]",
    () => {
      trashOpen = !trashOpen;
      trashArm = "";
      refreshSettings();
    },
  ],
  [
    "[data-trback]",
    el => {
      const [col, id] = el.dataset.trback.split("/");
      trashArm = "";
      trashRestore(col, id);
    },
  ],
  [
    "[data-trdel]",
    el => {
      const key = el.dataset.trdel;
      if (trashArm !== key) {
        trashArm = key;
        refreshSettings();
        return;
      }
      const [col, id] = key.split("/");
      const src = col === "yt" ? ytOver : over;
      const t = String((src[id] || {}).t || "").slice(0, 18);
      trashArm = "";
      trashGone(col, id);
      refreshSettings();
      toast(`「${t}」を完全に削除しました`);
    },
  ],
  ["[data-bkout]", () => backupOut()],
  [
    "[data-bkcancel]",
    () => {
      bkPending = null;
      bkArm = false;
      refreshSettings();
    },
  ],
  [
    "[data-bkgo]",
    () => {
      if (!bkArm) {
        bkArm = true;
        refreshSettings();
        return;
      }
      backupRestore();
    },
  ],
  /* シリーズ：ジャンルで分ける・並び順 */
  [
    "[data-serg]",
    el => {
      setSerG = el.dataset.serg;
      refreshSettings(false);
    },
  ],
  [
    "[data-sersort]",
    el => {
      setSerSort = el.dataset.sersort;
      refreshSettings(false);
    },
  ],
  /* シリーズ名：その作品一覧を開く */
  ["[data-seropen]", el => showSeries(el.dataset.seropen, seriesMainMap().map[el.dataset.seropen])],
  /* シリーズに入れていた放送枠（月9など）を、放送枠に移す：そのシリーズの作品は放送枠をその名前にしてシリーズを外し、シリーズの一覧から消す */
  [
    "[data-toslot]",
    el => {
      const n = el.dataset.toslot;
      const ch = items.filter(i => i.series === n).map(i => [i.id, { series: "", slot: n }]);
      ch.forEach(([id, p]) => (over[id] = { ...(over[id] || {}), ...p }));
      const sm = { ...(master.seriesMain || {}) };
      delete sm[n];
      const sc = { ...(master.seriesCat || {}) };
      delete sc[n];
      master = { ...master, series: M("series").filter(x => x !== n), seriesMain: sm, seriesCat: sc, slots: M("slots").includes(n) ? M("slots") : [...M("slots"), n] };
      rebuild();
      ch.forEach(([id, p]) => mergeDoc("titles", id, p).catch(fail));
      saveMaster();
      render();
      refreshSettings();
      toast(`「${n}」を放送枠に移しました${ch.length ? `（${ch.length}作品）` : ""}`);
    },
  ],
  /* シリーズのメインのジャンルを切り替え */
  [
    "[data-sermain]",
    el => {
      const n = el.dataset.sermain;
      const cur = seriesMainMap().map[n] || "a";
      master = { ...master, seriesMain: { ...(master.seriesMain || {}), [n]: cur === "a" ? "d" : "a" } };
      saveMaster();
      refreshSettings();
    },
  ],
  /* 名前の変更（入力欄を出す） */
  [
    "[data-mrename]",
    el => {
      setRen = el.dataset.mrename;
      setRenK = el.dataset.mk || "";
      setDel = null;
      refreshSettings();
      const i = $(".mren");
      if (i && !TOUCH) {
        i.focus();
        i.select();
      }
    },
  ],
  /* 削除：もう一度押すと削除。使っている作品からも外す（大分類・放送局の見出しは data-mk の種類） */
  [
    "[data-mdel]",
    el => {
      const n = el.dataset.mdel;
      const key = el.dataset.mk || setKey;
      const id = (el.dataset.mk ? key + ":" : "") + n;
      if (setDel !== id) {
        setDel = id;
        refreshSettings();
        return;
      }
      setDel = null;
      if (key === "series") {
        const sm = { ...(master.seriesMain || {}) },
          sc = { ...(master.seriesCat || {}) };
        delete sm[n];
        delete sc[n];
        master = { ...master, seriesMain: sm, seriesCat: sc };
      }
      if (key === "slots" && master.slotSt && n in master.slotSt) {
        const ss = { ...master.slotSt };
        delete ss[n];
        master = { ...master, slotSt: ss };
      }
      if (key === "stations" && master.slotSt) master = { ...master, slotSt: Object.fromEntries(Object.entries(master.slotSt).filter(([, v]) => v !== n)) };
      const k = propagate(key, n, "");
      setMasterList(
        key,
        M(key).filter(x => x !== n),
      );
      toast(`「${n}」を削除しました${k ? `（${k}件から外しました）` : ""}`);
    },
  ],
  /* 上の欄の「＋ 追加」：シリーズ・大分類・放送枠・放送局。追加したものをそのまま探した形で出す */
  [
    "[data-qadd]",
    el => {
      const key = el.dataset.qadd;
      const v = setQ.trim();
      if (!v) return;
      const l = M(key);
      if (l.includes(v)) return toast(`「${v}」はすでにあります`);
      setMasterList(key, [...l, v]);
      toast(`「${v}」を追加しました`);
    },
  ],
  [
    "[data-madd]",
    () => {
      const v = ($("#maddIn")?.value || "").trim();
      if (!v) return $("#maddIn")?.focus({ preventScroll: true });
      const l = M(setKey);
      if (l.includes(v)) return toast(`「${v}」はすでにあります`);
      setMasterList(setKey, [...l, v]);
      toast(`「${v}」を追加しました`);
      setTimeout(() => $("#maddIn")?.focus({ preventScroll: true }), 0);
    },
  ],
  /* ほかの場所を押したら、名前の変更を確定 */
  [
    null,
    (el, x, e) => {
      if (!e.target.closest(".mren") && setRen) commitRename();
    },
  ],
];
/* 設定画面の中のクリックは、ここで全部受ける（✕・外側は閉じる） */
function onSettingsClick(e) {
  if (!$("#setIn") || !e.target.closest("#setIn") || e.target.closest("[data-close]")) return false;
  runActions(SETTINGS_ACTIONS, e);
  return true;
}
