/* 番組表・おすすめ・次に見る（2026-12-10、テスト環境から本番へ）
   ① 番組表（メニューの「今夜」→「番組表」）に「今週／来クール」の切り替え。来クールはアニメ・ドラマそれぞれ曜日ごとの番組表で、「見る」「見ない」を決める
   ② 続編・今期・名作のおすすめは、コレクションの「おすすめ」へ（ジャンルの札は出さない）
   ③ 次に見るは、コレクションの専用画面へ（残りの話数と合計時間・今週見る印・見終わった作品の続きの候補）
   ④ 未登録の作品の小窓に原作・制作会社・PV ／ 詳細の「〇〇で見る」ボタンにそのサービスのロゴ
   ほかのファイルの関数を上書きしているので、browse.js のあと・boot.js の前に読む */

/* ========== ① 来クールの番組表 ========== */
const K_WKX = "adb.v3.wkx";
const wkx = Object.assign({ cour: "now", k: "a", day: "", hid: false }, ls.get(K_WKX) || {});
const wkxSave = () => ls.set(K_WKX, wkx);

/* 来クールの放送時間を取るため、新作の一覧に「次の放送の日時」も入れる（本番に移すときは anilist.js の upcoming に足す） */
AL.upcoming = async function (a, b) {
  const BASE = `id title{native romaji english} synonyms format status episodes duration season seasonYear
    startDate{year month day} endDate{year month day} coverImage{extraLarge large medium} countryOfOrigin isAdult`;
  const REL = `relations{edges{relationType node{id type format title{native romaji english} synonyms}}}`;
  const q = `query($p:Int,$a:FuzzyDateInt,$b:FuzzyDateInt,$st:MediaStatus){Page(page:$p,perPage:50){pageInfo{hasNextPage}
      media(type:ANIME,isAdult:false,countryOfOrigin:"JP",startDate_greater:$a,startDate_lesser:$b,status:$st,sort:POPULARITY_DESC){${BASE} averageScore popularity genres externalLinks{site type} nextAiringEpisode{airingAt episode} ${REL}}}}`;
  const out = new Map();
  const run = async (vars, pages) => {
    for (let p = 1; p <= pages; p++) {
      const d = await AL.gql(q, { ...vars, p });
      d.Page.media.forEach(m => out.set(m.id, m));
      if (!d.Page.pageInfo.hasNextPage) break;
    }
  };
  await run({ a, b }, 8);
  await run({ st: "NOT_YET_RELEASED" }, 3);
  return [...out.values()];
};
/* 前の形の控え（放送の日時がない）は読み直す */
if (alFeed && !alFeed.airV) alFeed.at = 0;
alRefresh = async function (force) {
  if (alFeedBusy || typeof AL === "undefined" || (!force && Date.now() - alFeedFail < 10 * 60e3)) return;
  const tmOn = typeof TM !== "undefined" && TM.hasKey();
  if (!force && alFeed && alFeed.tmOn === tmOn && Date.now() - alFeed.at < 12 * 3600e3) return;
  alFeedBusy = true;
  const r = alRange();
  let al = null,
    tm = null;
  try {
    const y = new Date(Date.parse(r.t) - 86400e3).toISOString().slice(0, 10);
    al = (await AL.upcoming(alNum(y), alNum(r.t6) + 1)).filter(m => m.format !== "MUSIC").map(m => ({ ...alSlim(m), air: (m.nextAiringEpisode && m.nextAiringEpisode.airingAt) || 0 }));
  } catch (e) {
    console.warn("AniList", e);
    alFeedFail = Date.now();
  }
  if (tmOn)
    try {
      tm = (await TM.upcoming(r.t, r.t6)).map(tmSlim);
    } catch (e) {
      console.warn("TMDB", e);
    }
  if (al) {
    alFeed = { at: Date.now(), tmOn, al, tm: tm || [], nets: (alFeed && alFeed.nets) || {}, airV: 1 };
    ls.set(K_AL, alFeed);
  }
  alFeedBusy = false;
  if (al && state.mode === "w" && wkx.cour === "next") render();
  else if (state.mode === "w" && $("#clock")) $("#clock").innerHTML = weekTopHtml();
  alNotesRedraw();
};

/* 見出しの右：今週／来クールの切り替え（前の「新作チェック」の札の場所） */
alNoteBtn = () =>
  `<span class="nc-sw" role="group" aria-label="表示する番組表">${[
    ["now", "今週"],
    ["next", "来クール"],
  ]
    .map(([v, t]) => `<button type="button" data-wkc="${v}" aria-pressed="${wkx.cour === v}">${t}</button>`)
    .join("")}</span>`;

/* 来クール：今のクールの次（12月なら翌年の冬＝1〜3月） */
const AL_SEAS_EN = ["WINTER", "SPRING", "SUMMER", "FALL"];
function ncCour() {
  const c = nowCour(),
    y = +c.slice(0, 4),
    s = SEASONS.indexOf(c.slice(4));
  return s === 3 ? { y: y + 1, s: 0 } : { y, s: s + 1 };
}
const ncLab = c => `${c.y}年${SEASONS[c.s]}（${c.s * 3 + 1}〜${c.s * 3 + 3}月）`;
/* 来クールに始まる作品：開始月が来クールの3か月のどれか、か AniList の放送クールが来クール */
function ncIn(m, c) {
  const s = m.startDate || {};
  if (m.season && m.seasonYear) return m.seasonYear === c.y && m.season === AL_SEAS_EN[c.s];
  return s.year === c.y && !!s.month && s.month > c.s * 3 && s.month <= c.s * 3 + 3;
}
/* 曜日（0＝月〜6＝日、-1＝未定）と時刻：アニメは AniList の放送日時（深夜は「25:30」で前の日）、ドラマは開始日の曜日だけ */
function ncSlot(m) {
  if (m.air) {
    const j = jst(Math.floor(m.air / 60));
    return { d: DOW.indexOf(j.dow), hm: j.hm, t: mins(j.hm) };
  }
  const s = m.startDate || {};
  if (s.year && s.month && s.day) return { d: (new Date(Date.UTC(s.year, s.month - 1, s.day)).getUTCDay() + 6) % 7, hm: "", t: 9999 };
  return { d: -1, hm: "", t: 9999 };
}
const NC_FMT = ["TV", "TV_SHORT", "ONA"];
const NC_NET = ["NHK", "日本テレビ", "テレビ朝日", "TBS", "テレビ東京", "フジテレビ", "TOKYO MX"];
const ncNets = x => (x.k === "a" ? x.m.nets || [] : (alFeed.nets || {})[x.m.id] || []);
/* 来クールの作品：[{ m, k, seq, own, hid, sl }]（見ないにした作品も hid で入れる） */
function ncList() {
  if (!alFeed || !alFeed.al) return null;
  const c = ncCour();
  const vis = alNotes();
  const hide = new Set((master.alHide || []).map(String));
  const hid = [...(alFeed.al || []), ...(alFeed.tm || [])].filter(m => hide.has(String(m.id))).map(m => ({ m, k: m.k, seq: null, own: false, hid: true, r: 1 }));
  return [...vis, ...hid]
    .filter(x => (x.k === "a" ? NC_FMT.includes(x.m.format) : true) && ncIn(x.m, c))
    .map(x => ({ ...x, sl: ncSlot(x.m) }));
}
const ncNetRank = x => {
  const n = NC_NET.indexOf(ncNets(x)[0]);
  return n < 0 ? 99 : n;
};
const ncSort = (a, b) => a.sl.t - b.sl.t || (a.k === "d" ? ncNetRank(a) - ncNetRank(b) : 0) || a.r - b.r;
/* 開始日：1/9（金）〜／1月〜／2027年冬 */
function ncStart(m) {
  const s = m.startDate || {};
  if (s.month && s.day) return `${s.month}/${s.day}〜`;
  if (s.month) return `${s.month}月〜`;
  return m.season ? `${m.seasonYear}年${AL_SEASON[m.season]}` : "未定";
}
function ncCard(x) {
  const m = x.m;
  const nets = ncNets(x);
  const top = x.k === "a" ? x.sl.hm || "時間未定" : nets[0] || "放送局 確認中";
  const tag = x.seq ? x.seq.tag : m.score ? `★${m.score}` : "新作";
  const why = x.seq ? `「${x.seq.base.t}」の${x.seq.why}` : "";
  const labs = x.k === "a" ? nets.slice(0, 1) : [];
  const btns = x.own
    ? `<span class="nc-own">✓ 登録済み</span>`
    : x.hid
      ? `<button type="button" class="nc-b nc-back" data-nc="back">戻す</button>`
      : `<button type="button" class="nc-b nc-yes" data-nc="add">見る</button><button type="button" class="nc-b nc-no" data-nc="hide">見ない</button>`;
  return `<div class="nc-c${x.own ? " own" : ""}${x.hid ? " hid" : ""}" data-alid="${esc(m.id)}" data-alk="${x.k}" data-nc="info" role="button" tabindex="0" aria-label="「${esc(alTitle(m))}」のくわしい情報">
    <span class="nc-t${x.k === "d" ? " net" : ""}">${esc(top)}${x.k === "d" ? `<small>時間未定</small>` : ""}</span>
    <span class="nc-r">${alImg(m, "nc-i")}<span class="nc-x"><span class="nc-tr"><span class="nc-tag${x.seq ? " seq" : m.score ? "" : " none"}">${esc(tag)}</span>${m.popularity ? `<span class="nc-pop">リスト${esc(alPopFmt(m.popularity))}</span>` : ""}</span><b class="jbr">${jbr(alTitle(m))}</b>
      <small>${why ? `<span>${esc(why)}</span>` : ""}<span>${esc(ncStart(m))}</span>${labs.map(t => `<span>${esc(t)}</span>`).join("")}</small></span></span>
    <span class="nc-bs">${btns}</span></div>`;
}
/* ドラマの放送局を TMDB に聞く（控えに残す）。届いたら描き直す */
const ncNetBusy = new Set();
function ncNetsLoad(l) {
  if (!alFeed || typeof TM === "undefined" || !TM.hasKey()) return;
  const need = l.filter(x => x.k === "d" && !(x.m.id in (alFeed.nets || {})) && !ncNetBusy.has(x.m.id)).slice(0, 20);
  if (!need.length) return;
  Promise.all(
    need.map(async x => {
      ncNetBusy.add(x.m.id);
      let v = [];
      try {
        const d = await TM.detail(x.m.id);
        v = [...new Set([...(d.networks || []).map(n => TM_NET[n] || n), ...(d.providers || [])])].slice(0, 3);
      } catch (e) {
        console.warn("TMDB", e);
      }
      (alFeed.nets = alFeed.nets || {})[x.m.id] = v;
    }),
  ).then(() => {
    ls.set(K_AL, alFeed);
    if (state.mode === "w" && wkx.cour === "next") render();
  });
}
function renderNextCour() {
  if (typeof alRefresh === "function" && isSynced()) setTimeout(() => alRefresh(), 0);
  const c = ncCour();
  const head = `<div class="whd"><div class="whd-t"><small>NEXT SEASON</small><h1>来クールの番組表</h1></div><span class="whd-al" id="clock">${weekTopHtml()}</span></div>`;
  const all = ncList();
  if (!all) return head + `<p class="empty">AniListから来クールの番組を読み込み中…</p>`;
  const kOf = k => all.filter(x => x.k === k && (wkx.hid || !x.hid));
  const hidN = all.filter(x => x.k === wkx.k && x.hid).length;
  const seg = [
    ["a", "アニメ"],
    ["d", "ドラマ"],
  ]
    .map(([k, t]) => `<button type="button" data-nck="${k}" aria-pressed="${wkx.k === k}">${t}<b>${kOf(k).filter(x => !x.hid).length}</b></button>`)
    .join("");
  const bar = `<div class="nc-bar"><span class="aln-seg nc-seg" role="group" aria-label="種類">${seg}</span>${hidN ? `<button type="button" class="aln-own nc-hidt" data-nchid="1" aria-pressed="${!!wkx.hid}">見ないにした作品も出す（${hidN}）</button>` : ""}</div>`;
  const note = `<p class="nc-note">${esc(ncLab(c))}スタート</p>`;
  const l = kOf(wkx.k);
  if (wkx.k === "d" && !alFeed.tmOn && !l.length) return head + bar + note + `<p class="empty">ドラマも出すには、設定の「TMDB APIキー」を入れてください</p>`;
  if (!l.length) return head + bar + note + `<p class="empty">来クールに始まる作品はまだありません</p>`;
  const by = d => l.filter(x => x.sl.d === d).sort(ncSort);
  const days = DOW.map((t, d) => ({ d, t, l: by(d) }));
  const tbd = by(-1);
  const cnt = x => x.l.filter(y => !y.hid).length;
  /* PC：月〜日の7列＋曜日未定 */
  const cols = days.map(x => `<section class="k7col nc-col" aria-label="${x.t}曜日"><h2 class="k7h"><b>${x.t}</b>${cnt(x) ? `<i>${cnt(x)}本</i>` : ""}</h2>${x.l.length ? x.l.map(ncCard).join("") : `<p class="k7e">なし</p>`}</section>`).join("");
  const more = tbd.length ? `<section class="k7more nc-more"><h2 class="k7h"><b>曜日・時間未定</b><i>${tbd.filter(y => !y.hid).length}本</i></h2><div class="k7mg">${tbd.map(ncCard).join("")}</div></section>` : "";
  /* スマホ：曜日のタブ＋その曜日の一覧 */
  const tabsL = [...days.map(x => [String(x.d), x.t, cnt(x)]), ...(tbd.length ? [["-1", "未定", tbd.filter(y => !y.hid).length]] : [])];
  const today = String((new Date().getDay() + 6) % 7);
  const cur = tabsL.some(t => t[0] === wkx.day) ? wkx.day : today;
  const tabs = `<div class="wtabs nc-tabs" role="tablist" aria-label="曜日">${tabsL.map(([v, t, n]) => `<button type="button" role="tab" data-ncd="${v}" aria-selected="${v === cur}"><b>${t}</b><small>${n}本</small></button>`).join("")}</div>`;
  const curL = cur === "-1" ? tbd : by(+cur);
  const ph = `${tabs}<section class="nc-day"><div class="wdayhd"><h2>${cur === "-1" ? "曜日・時間未定" : `${DOW[+cur]}曜日`}</h2><small>${curL.filter(y => !y.hid).length}本</small></div>${curL.length ? `<div class="nc-list">${curL.map(ncCard).join("")}</div>` : `<p class="empty">この曜日に始まる番組はありません</p>`}</section>`;
  setTimeout(() => ncNetsLoad(l), 0);
  return head + bar + note + `<div class="nc-popwrap">${ncPopHtml()}</div><div class="nc-pc"><div class="wk7"><div class="k7g">${cols}</div>${more}</div></div><div class="nc-ph">${ph}</div>`;
}
const _renderWeek = renderWeek;
renderWeek = function () {
  return wkx.cour === "next" ? renderNextCour() : _renderWeek();
};
function ncHide(id, on) {
  const rest = (master.alHide || []).filter(v => String(v) !== String(id));
  master.alHide = on ? [...rest, alPid(String(id))] : rest;
  saveMaster();
  render();
}
function ncClick(e) {
  const t = e.target.closest && e.target.closest("[data-wkc],[data-nck],[data-ncd],[data-nchid],[data-nc]");
  if (t && t.dataset.nc === "info" && e.target.closest("a")) return false;
  if (!t) return false;
  const d = t.dataset;
  if (d.wkc) {
    if (wkx.cour !== d.wkc) {
      wkx.cour = d.wkc;
      wkxSave();
      goVT();
    }
    return true;
  }
  if (d.nck) {
    wkx.k = d.nck;
    wkxSave();
    render();
    return true;
  }
  if (d.ncd) {
    wkx.day = d.ncd;
    wkxSave();
    render();
    return true;
  }
  if (d.nchid) {
    wkx.hid = !wkx.hid;
    wkxSave();
    render();
    return true;
  }
  const row = t.closest("[data-alid]");
  const id = row.dataset.alid,
    k = row.dataset.alk;
  const x = (ncList() || []).find(n => String(n.m.id) === id);
  if (d.nc === "info") return ncPopOpen(id), true;
  if (d.nc === "pclose") return ncPopClose(), true;
  ncPopId = "";
  if (d.nc === "add") {
    /* 見る：AniList（ドラマは TMDB）の情報を入れた追加画面を、ステータス「視聴中」で開く */
    openForm(null);
    form.k = k;
    form.s = "視聴中";
    alReset();
    redrawForm();
    alPick(alPid(id), { series: x && x.seq && x.seq.base.series });
  } else if (d.nc === "hide") {
    ncHide(id, true);
    toastUndo(`「${x ? alTitle(x.m) : ""}」を見ないにしました`, () => ncHide(id, false));
  } else if (d.nc === "back") ncHide(id, false);
  return true;
}
CLICK_HANDLERS.unshift(ncClick);

/* ========== メニュー：次に見るをライブラリ → コレクションへ。コレクションに「おすすめ」 ========== */
MODE_NAME.rc = "おすすめ";
GP_IC.rc = '<path d="M11 3.5l1.9 5.1 5.1 1.9-5.1 1.9L11 17.5l-1.9-5.1L4 10.5l5.1-1.9z"/><path d="M18.5 15v5M16 17.5h5"/>';
LIB_MODES.splice(LIB_MODES.indexOf("nx"), 1);
COL_MODES.splice(0, COL_MODES.length, "nx", "rc", "sr", "mu");
if (navLast.lib === "nx") navLast.lib = "a";
/* 件数：おすすめは未登録の続編の数 */
const gpCount = m => (m === "rc" ? (typeof alNotes === "function" ? alNotes().filter(x => x.seq && !x.own).length : 0) : modeCount(m));
gpRender = function () {
  let box = document.getElementById("gpBox");
  if (!box) {
    box = document.createElement("div");
    box.id = "gpBox";
    document.body.appendChild(box);
  }
  document.querySelectorAll("[data-gpick]").forEach(b => b.setAttribute("aria-expanded", String(!!gpk)));
  if (!gpk) return (box.innerHTML = "");
  const row = m =>
    `<button type="button" class="gprow${state.mode === m ? " on" : ""}" role="menuitemradio" aria-checked="${state.mode === m}" data-gpm="${m}"><svg class="gpic" viewBox="0 0 24 24" aria-hidden="true">${GP_IC[m]}</svg><span class="gpn">${MODE_NAME[m]}</span><b class="gpc">${gpCount(m).toLocaleString()}</b>${state.mode === m ? GP_CK : '<i class="gpck"></i>'}</button>`;
  const inner = gpk.g === "col" ? `${["nx", "rc"].map(row).join("")}<div class="gp-sep"></div>${["sr", "mu"].map(row).join("")}` : LIB_MODES.map(row).join("");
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
};

/* ========== ② コレクションの「おすすめ」：続編・今期・名作（前の新作チェックの3つの一覧を、画面として出す） ==========
   中身は前の新作チェックと同じ部品（alCard・recRowHtml など）。描き直しは画面ごと（render）にして、画像は使い回す */
const RC_VIEWS = [
  ["seq", "続編・新シーズン"],
  ["up", "今期の話題作"],
  ["rec", "名作"],
];
const rcOn = () => state.mode === "rc";
function renderRc() {
  if (typeof alRefresh === "function" && isSynced()) setTimeout(() => alRefresh(), 0);
  if (alView() === "up") alTab = "now";
  const v = alView();
  const seg = `<div class="aln-mode rc-mode" role="tablist" aria-label="おすすめの一覧">${RC_VIEWS.map(([k, t]) => `<button type="button" role="tab" data-alnote="view" data-alview="${k}" aria-selected="${v === k}">${t}</button>`).join("")}</div>`;
  let host;
  if (alRecOn()) {
    if (!rec || rec.key !== recKey() || (rec.at && !recFresh(rec) && !rec.busy)) recReset();
    const o = recOwnSets();
    host = `<div class="alsheet rec rc-host"><div class="aln-top">${recTopHtml()}</div>
      <div class="aln-body alr-body"><section class="aln-sec">${recHeadHtml()}<div class="aln-cards alr-list" data-n="${rec.list.length}">${rec.list.map(m => recRowHtml(m, o)).join("")}</div><div class="alr-foot">${recFootHtml()}</div></section></div><div class="alr-popwrap">${recPopHtml()}</div></div>`;
    setTimeout(() => {
      recWatch();
      if (rec && !rec.list.length && !rec.busy && !rec.err && recMore()) recLoad();
    }, 0);
  } else {
    const all = alShown();
    const tmOn = !!alFeed?.tmOn;
    const noTm = !tmOn && alUI.kind === "d" ? `<p class="alx-msg">ドラマも出すには、設定の「TMDB APIキー」を入れてください</p>` : "";
    const l = all.filter(x => x.seq).sort(alMonSort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : a.r - b.r)));
    const body = alFeed ? alSec("続編・新シーズン", l.length, l.length ? alMonHtml(l, "seq") : noTm || `<p class="alx-msg">登録済みの作品につながる、これから始まる作品はありません</p>`, "始まるのが近い順") : `<p class="alx-msg">AniListから読み込み中…</p>`;
    const kseg = [["all", "すべて"], ["a", "アニメ"], ["d", "ドラマ"]].map(([k, t]) => `<button type="button" data-alnote="kind" data-alkind="${k}" aria-pressed="${alUI.kind === k}">${t}</button>`).join("");
    const pop = alPopItem();
    host = `<div class="alsheet rc-host"><div class="aln-top">
      <div class="aln-bar"><div class="aln-filt"><span class="aln-seg" role="group" aria-label="種類">${kseg}</span><button type="button" class="aln-own" data-alnote="own" aria-pressed="${!!alUI.hideOwn}">登録済みを隠す</button></div></div></div>
      <div class="aln-body">${body}</div><div class="aln-popwrap">${pop ? alPopHtml(pop) : ""}</div></div>`;
    setTimeout(() => alNetsLoad(l.filter(x => alFold.get(`seq:${x.tab}`) !== false)), 0);
  }
  return `<div class="rc-page">${seg}${host}</div>`;
}
const _renderList = renderList;
renderList = function () {
  return rcOn() ? renderRc() : _renderList();
};
/* 一覧の描き直しは画面ごと（前は小窓の中だけ描き直していた） */
const _alOpenNotes = alOpenNotes;
alOpenNotes = function () {
  return rcOn() ? render() : _alOpenNotes();
};
const _recOpen = recOpen;
recOpen = function () {
  return rcOn() ? render() : _recOpen();
};
/* 上の段：画面では切り替え（続編・今期・名作）を外に出すので、閉じるボタン・「放送中／これから始まる」は出さない */
const _recTopHtml = recTopHtml;
recTopHtml = function () {
  if (!rcOn()) return _recTopHtml();
  const bar = recSort() === "season" ? "" : `<div class="aln-filt"><span class="aln-seg" role="group" aria-label="絞り込み">${recFBtn("year")}</span>${recNF() ? `<button type="button" class="alr-clr" data-alrec="clear">解除</button>` : ""}</div>${recFPop()}`;
  return bar ? `<div class="aln-bar">${bar}</div>` : "";
};
/* 続きの読み込み：画面では画面のスクロールで見る */
const _recWatch = recWatch;
recWatch = function () {
  if (!rcOn()) return _recWatch();
  if (recIO) recIO.disconnect();
  const el = $(".rc-host .alr-foot");
  if (!el || typeof IntersectionObserver === "undefined") return;
  recIO = new IntersectionObserver(es => es.some(x => x.isIntersecting) && rec && !rec.busy && !rec.err && recMore() && recLoad(), { rootMargin: "0px 0px 600px 0px" });
  recIO.observe(el);
};

/* ========== ③ 次に見る（コレクション）：残りの話数と合計時間・今週見る印・見終わったら次の候補 ========== */
/* 1話の長さの目安（分）：アニメ24分・ドラマ50分・映画120分・そのほか30分 */
const nxEpMin = i => (mediaOf(i).media === "movie" ? 120 : i.k === "a" ? 24 : i.k === "d" ? 50 : 30);
/* 残り：まだ見ていない話の数と合計の分。話数リストがない作品は全話数、映画は1本 */
function nxLeft(i) {
  if (mediaOf(i).media === "movie") return { n: 0, min: nxEpMin(i), movie: true };
  const l = countable(episodes(i));
  const n = l.filter(e => !done(e)).length;
  return { n, min: n * nxEpMin(i), none: !l.length };
}
const nxHm = min => (min >= 60 ? `約${Math.floor(min / 60)}時間${min % 60 ? `${min % 60}分` : ""}` : `約${min}分`);
const nxLeftLab = x => (x.movie ? `映画・${nxHm(x.min)}` : x.n ? `残り${x.n}話・${nxHm(x.min)}` : x.none ? "話数未登録" : "全話見た");
/* 今週見る：週（月曜はじまり・朝5時で切りかえ）ごとの印。master.nxWeek＝{ w: その週の月曜, ids }。週が変わると消える */
const nxWeekKey = () => {
  const d = new Date(t0Today());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return dkey(d);
};
const nxWeekIds = () => (master.nxWeek && master.nxWeek.w === nxWeekKey() ? master.nxWeek.ids || [] : []);
function nxWeekToggle(id) {
  const ids = nxWeekIds();
  master.nxWeek = { w: nxWeekKey(), ids: ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id] };
  saveMaster();
  render();
}
/* 見終わったら次の候補：シリーズで最後に見終わった作品のすぐ後の作品が「未視聴」なら出す（見終わったのが新しい順・6件まで） */
const nxLastSeen = i => Math.max(0, ...episodes(i).map(e => +e.wt || 0));
function nxCands() {
  const by = new Map();
  items.forEach(i => i.series && (by.get(i.series) || by.set(i.series, []).get(i.series)).push(i));
  const out = [];
  for (const [name, l] of by) {
    l.sort((a, b) => String(a.from || "9").localeCompare(String(b.from || "9")));
    let k = -1;
    l.forEach((i, n) => i.s === "視聴済み" && (k = n));
    const nx = k >= 0 && l[k + 1];
    if (nx && nx.s === "未視聴" && !upcoming(nx)) out.push({ done: l[k], next: nx, at: nxLastSeen(l[k]) || 0, name });
  }
  return out.sort((a, b) => b.at - a.at).slice(0, 6);
}
const NX_ADD_IC = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>`;
const NX_CK = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
nxRow = function (i, n) {
  const m = mediaOf(i);
  const sites = [...new Set([...(m.media === "stream" ? m.plat : []), ...m.vods])];
  const info = nxInfo(i);
  const left = nxLeft(i);
  const wk = nxWeekIds().includes(i.id);
  return `<li class="nxr${wk ? " wk" : ""}" data-nxid="${esc(i.id)}">
    <button type="button" class="nx-h" data-nxmv="${esc(i.id)}" aria-label="「${esc(i.t)}」を動かす（↑↓キーでも動かせます）">${NX_GRIP}</button>
    <span class="nx-n">${n}</span>
    <button type="button" class="nx-main" data-id="${esc(i.id)}"><span class="nx-im">${posterTag(i, "s", "nx-imi") || `<span class="wc-noimg">${IMG_ICON}</span>`}</span>
      <span class="nx-tx"><b class="nx-t">${esc(i.t || "（タイトルなし）")}</b><span class="nx-m">${kindTag(i)}${info ? `<span class="nx-y">${esc(info)}</span>` : ""}</span>
      <span class="nx-left">${esc(nxLeftLab(left))}</span>
      ${sites.length ? `<span class="nx-s">${sites.map(vlab).join("")}</span>` : ""}</span></button>
    <button type="button" class="nx-wk" data-nxwk="${esc(i.id)}" aria-pressed="${wk}" aria-label="「${esc(i.t)}」を今週見る">${wk ? NX_CK : ""}<span>今週</span></button></li>`;
};
renderNext = function () {
  const all = nxAll();
  const wkIds = nxWeekIds();
  const kOk = i => nxKindOk(i, nxUI.k) && (!nxUI.wk || wkIds.includes(i.id));
  const l = all.filter(kOk);
  const sum = list => list.reduce((a, i) => ((x => ({ n: a.n + x.n, min: a.min + x.min }))(nxLeft(i))), { n: 0, min: 0 });
  const s = sum(all),
    w = sum(all.filter(i => wkIds.includes(i.id)));
  const wn = all.filter(i => wkIds.includes(i.id)).length;
  const seg = NX_KINDS.map(([v, t]) => `<button type="button" data-nxk="${v}" aria-pressed="${nxUI.k === v}">${t}<b>${all.filter(i => nxKindOk(i, v)).length}</b></button>`).join("");
  const stat = `<div class="nx-stat"><div class="nx-st"><small>ぜんぶ見るまで</small><b>${all.length}<i>作品</i></b><span>${s.n ? `${s.n}話・` : ""}${nxHm(s.min)}</span></div>
    <div class="nx-st wk"><small>今週見る</small><b>${wn}<i>作品</i></b><span>${wn ? `${w.n ? `${w.n}話・` : ""}${nxHm(w.min)}` : "「今週」を押して印を付けます"}</span></div></div>`;
  const cands = nxCands();
  const candH = cands.length
    ? `<section class="nx-cand"><div class="nx-ch"><h3>見終わった作品の続き</h3></div><div class="nx-cl">${cands
        .map(
          c => `<div class="nx-cc"><button type="button" class="nx-ccm" data-id="${esc(c.next.id)}"><span class="nx-im">${posterTag(c.next, "s", "nx-imi") || `<span class="wc-noimg">${IMG_ICON}</span>`}</span>
        <span class="nx-tx"><small>「${esc(c.done.t)}」を見終わりました</small><b class="nx-t">${esc(c.next.t)}</b><span class="nx-m">${kindTag(c.next)}${nxInfo(c.next) ? `<span class="nx-y">${esc(nxInfo(c.next))}</span>` : ""}</span></span></button>
        <button type="button" class="nx-add" data-nxadd="${esc(c.next.id)}">${NX_ADD_IC}次に見るに入れる</button></div>`,
        )
        .join("")}</div></section>`
    : "";
  const body = !all.length
    ? `<div class="nx-empty"><b>まだ作品がありません</b><p>作品の詳細でステータスを「次に見る」にすると、ここに入ります。上から順に見る想定で、≡ で並べ替えられます。</p></div>`
    : !l.length
      ? `<p class="empty">${nxUI.wk ? "今週見る印を付けた作品はありません。" : "この種類の「次に見る」作品はありません。"}</p>`
      : `<ol class="nx-list" aria-label="次に見る作品（上から順に見る）">${l.map((i, n) => nxRow(i, n + 1)).join("")}</ol>`;
  const bar = `<div class="nx-bar"><span class="nx-seg" role="group" aria-label="種類">${seg}</span><button type="button" class="aln-own nx-wkf" data-nxwkf="1" aria-pressed="${!!nxUI.wk}">今週見るだけ（${wn}）</button></div>`;
  return all.length ? `${bar}${stat}${body}${candH}` : body + candH;
};
NX_ACTIONS.unshift(
  [
    "[data-nxwk]",
    el => nxWeekToggle(el.dataset.nxwk),
  ],
  [
    "[data-nxwkf]",
    () => {
      nxUI.wk = !nxUI.wk;
      ls.set(K_NX, nxUI);
      render();
    },
  ],
  [
    "[data-nxadd]",
    el => {
      const it = items.find(x => x.id === el.dataset.nxadd);
      if (it) saveTitle(it.id, { s: NEXT }, `「${it.t}」を次に見るに入れました`);
    },
  ],
);

/* 説明文は短く（おすすめの見出しの横） */
REC_TABS.best.sub = "75点以上・3万人以上";
REC_TABS.season.sub = "65点以上・2,000人以上";


/* ========== 小窓：原作・制作会社・PV（AniList のアニメ。来クール・続編・今期・名作の小窓で共通） ==========
   小窓を開いたときに1作品ずつ AniList に聞いて、この端末に控える（2週間。最近の300件まで） */
const K_ALMORE = "entame.al.more.v3";
const AL_SRC = { ORIGINAL: "オリジナル", MANGA: "マンガ", LIGHT_NOVEL: "ライトノベル", NOVEL: "小説", WEB_NOVEL: "Web小説", VISUAL_NOVEL: "ノベルゲーム", VIDEO_GAME: "ゲーム", GAME: "ゲーム", COMIC: "コミック", MULTIMEDIA_PROJECT: "メディアミックス", PICTURE_BOOK: "絵本", LIVE_ACTION: "実写", ANIME: "アニメ", DOUJINSHI: "同人誌", OTHER: "その他" };
AL.more = async id => {
  const d = await AL.gql(`query($id:Int){Media(id:$id){id source studios(isMain:true){nodes{name}} trailer{id site thumbnail} }}`, { id: +id });
  const m = d.Media || {};
  return { src: m.source || "", st: (m.studios?.nodes || []).map(n => n.name).slice(0, 2), tr: m.trailer && m.trailer.id ? { id: m.trailer.id, site: m.trailer.site, th: m.trailer.thumbnail || "" } : null };
};
let alMore = ls.get(K_ALMORE) || {};
const alMoreBusy = new Map(); // 番号 → "busy" / "err"
function alMoreGet(id) {
  const v = alMore[id];
  if (v && Date.now() - v.at < 14 * 86400e3) return v;
  if (!alMoreBusy.has(String(id))) alMoreLoad(id);
  return null;
}
async function alMoreLoad(id) {
  alMoreBusy.set(String(id), "busy");
  try {
    alMore[id] = { ...(await (/^\d+$/.test(String(id)) ? AL.more(id) : tmMore(id))), at: Date.now() };
    alMoreBusy.delete(String(id));
    const keep = Object.entries(alMore).sort((a, b) => b[1].at - a[1].at).slice(0, 300);
    alMore = Object.fromEntries(keep);
    ls.set(K_ALMORE, alMore);
  } catch (e) {
    console.warn("AniList", e);
    alMoreBusy.set(String(id), "err");
  }
  alMoreRedraw(id);
}
/* 届いたら、開いている小窓だけ描き直す */
function alMoreRedraw(id) {
  id = String(id);
  if (ncPopId === id) return ncDrawPop();
  if (String(recPop) === id && $(".alsheet.rec .alr-popwrap")) return recDrawPop();
  if (alPop === id && $(".alsheet:not(.rec) .aln-popwrap")) alDrawPop();
}
const trUrl = t => (t.site === "youtube" ? `https://www.youtube.com/watch?v=${encodeURIComponent(t.id)}` : t.site === "dailymotion" ? `https://www.dailymotion.com/video/${encodeURIComponent(t.id)}` : "");
const trImg = t => t.th || (t.site === "youtube" ? `https://i.ytimg.com/vi/${encodeURIComponent(t.id)}/hqdefault.jpg` : "");
function alMoreHtml(id) {
  const v = alMoreGet(id);
  const st = alMoreBusy.get(String(id));
  const what = /^\d+$/.test(String(id)) ? "原作・制作会社・PV" : "PV";
  if (!v) return `<div class="alm"><p class="alm-msg">${what}を${st === "err" ? "読み込めませんでした" : "読み込み中…"}</p></div>`;
  const row = (k, t) => `<div class="alm-r"><dt>${k}</dt><dd>${t ? esc(t) : `<span class="alm-no">不明</span>`}</dd></div>`;
  const u = v.tr && trUrl(v.tr);
  const pv = u
    ? `<a class="alm-pv" href="${esc(u)}" target="_blank" rel="noopener"><span class="alm-th">${trImg(v.tr) ? `<img src="${esc(trImg(v.tr))}" alt="" loading="lazy" onerror="this.remove()">` : ""}<i aria-hidden="true">▶</i></span><span>PVを見る</span></a>`
    : `<p class="alm-msg">PVはまだありません</p>`;
  const rows = v.src != null ? `<dl class="alm-l">${row("原作", AL_SRC[v.src] || v.src)}${row("制作会社", (v.st || []).join("・"))}</dl>` : "";
  return `<div class="alm">${rows}${pv}</div>`;
}
/* ドラマ（TMDB）：PV（YouTube の予告編） */
async function tmGet(path, params = {}) {
  const k = String(master.tmdbKey || "").trim();
  if (!k) throw new Error("TMDBのAPIキーが未設定です");
  const q = new URLSearchParams({ language: "ja-JP", ...params });
  const tok = k.length > 40;
  if (!tok) q.set("api_key", k);
  const r = await fetch(`https://api.themoviedb.org/3${path}?${q}`, { headers: tok ? { Authorization: `Bearer ${k}`, Accept: "application/json" } : { Accept: "application/json" } });
  if (!r.ok) throw new Error(`TMDB ${r.status}`);
  return r.json();
}
async function tmMore(id) {
  const [type, n] = String(id).split(":");
  const pick = l => (l || []).filter(v => v.site === "YouTube" && /Trailer|Teaser/.test(v.type)).sort((a, b) => (b.type === "Trailer") - (a.type === "Trailer"))[0];
  let v = pick((await tmGet(`/${type}/${n}/videos`)).results);
  if (!v) v = pick((await tmGet(`/${type}/${n}/videos`, { language: "en-US" })).results);
  return { tr: v ? { id: v.key, site: "youtube", th: "" } : null };
}
const _alPopHtml = alPopHtml;
alPopHtml = function (x) {
  const h = _alPopHtml(x);
  return x.k === "a" || (x.k === "d" && typeof TM !== "undefined" && TM.hasKey()) ? h.replace('<div class="alp-btns">', `${alMoreHtml(x.m.id)}<div class="alp-btns">`) : h;
};
const _recPopHtml = recPopHtml;
recPopHtml = function () {
  const h = _recPopHtml();
  return h && recPop ? h.replace('<div class="alp-btns">', `${alMoreHtml(recPop)}<div class="alp-btns">`) : h;
};

/* 来クールの小窓：中身は続編の小窓と同じ。ボタンは「見る／見ない」（見ないにした作品は「戻す」） */
let ncPopId = "";
function ncPopHtml() {
  const x = ncPopId && (ncList() || []).find(n => String(n.m.id) === ncPopId);
  if (!x) return (ncPopId = ""), "";
  return alPopHtml({ tab: "", ...x })
    .replace(/data-alnote="pclose"/g, 'data-nc="pclose"')
    .replace('data-alnote="add">登録する', 'data-nc="add">見る')
    .replace('data-alnote="hide">非表示', x.hid ? 'data-nc="back">戻す' : 'data-nc="hide">見ない');
}
function ncDrawPop() {
  const w = $(".nc-popwrap");
  if (!w) return;
  const had = !!w.firstElementChild;
  w.innerHTML = ncPopHtml();
  if (!had) w.querySelector(".alp-box button:not(.alp-x)")?.focus({ preventScroll: true });
}
function ncPopOpen(id) {
  ncPopId = id;
  ncDrawPop();
}
function ncPopClose() {
  const id = ncPopId;
  ncPopId = "";
  ncDrawPop();
  $(`.nc-c[data-alid="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
}
/* ドラマのあらすじが届いたとき・Esc で閉じるとき：来クールの小窓を開いていればそちら */
const _alOvLoad = alOvLoad;
alOvLoad = async function (x) {
  await _alOvLoad(x);
  if (ncPopId) ncDrawPop();
};
const _alPopClose = alPopClose;
alPopClose = function () {
  return ncPopId ? ncPopClose() : _alPopClose();
};

/* ========== メニューの「今夜」→「番組表」（アイコンはテレビ）。見出しは「今週の番組表」（右上の今週／来クールに合わせる） ========== */
NAV_NAME.w = "番組表";
NAV_IC.w = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6.5" width="18" height="13" rx="2.5"/><path d="m8.5 2.5 3.5 4 3.5-4"/></svg>';
const _renderWeek2 = renderWeek;
renderWeek = function () {
  return _renderWeek2().replace("<small>TONIGHT</small><h1>今夜の番組表</h1>", "<small>THIS WEEK</small><h1>今週の番組表</h1>");
};


/* ========== ジャンルの札（ファンタジーなど）は出さない（来クール・続編・今期・名作のカードと小窓） ========== */
const _alLabs = alLabs;
alLabs = (x, nG, nN) => _alLabs(x, 0, nN);
const NO_GENRE = new Set(Object.values(AL_GENRE));
const noGenre = html => html.replace(/<span class="alc-lab">([^<]*)<\/span>/g, (m, t) => (NO_GENRE.has(t) ? "" : m));
const noGenreDom = () => document.querySelectorAll(".alsheet.rec .alc-lab").forEach(el => NO_GENRE.has(el.textContent) && el.remove());
const _renderRc = renderRc;
renderRc = () => (alRecOn() ? noGenre(_renderRc()) : _renderRc());
const _recPopHtml2 = recPopHtml;
recPopHtml = () => noGenre(_recPopHtml2());
const _recDrawList = recDrawList;
recDrawList = function () {
  _recDrawList();
  noGenreDom();
};

/* ========== 詳細の「〇〇で見る」ボタン（自分で入れた配信URL）：再生マークの代わりに、そのサービスのロゴ（アプリに入っているロゴ）
   URLも色も自分で登録したもののまま。外から何も取ってこない ========== */
const _renderDetail = renderDetail;
renderDetail = function (it) {
  const h = _renderDetail(it);
  if (!it || !it.vurl) return h;
  const v = Object.keys(VOD_COLOR).find(k => normVod(k) === vurlSite(it.vurl)) || vodName(it);
  const lg = logoImg(v);
  return lg ? h.replace(/(<a class="u-btn dtb vod[^>]*>)[\s\S]*?(<span>)/, `$1<span class="dtb-lg">${lg}</span>$2`) : h;
};

/* スマホ・iPadの今週の番組表（小さいカード）：「見た」ボタンは「✓ 4話」と短く（タイトルの幅を空ける） */
const _weekCardS = weekCard;
weekCard = function (...a) {
  const h = _weekCardS.apply(this, a);
  return h.replace(/(class="u-btn pri wc-tick" data-tick="[^"]*"[^>]*>[\s\S]*?)を見た<\/button>/, "$1</button>");
};

/* 下にスクロールしても、各画面の上の操作部分を固定する（見た目は season.css）
   ・番組表（今週）：曜日のタブ。PC は7列の表の曜日の見出し
   ・来クール：アニメ／ドラマの切り替えと曜日のタブ。PC は曜日の見出し
   ・ライブラリ（アニメ・ドラマ・映画・バラエティ・YouTube）・シリーズ・主題歌：上の「名前・件数・検索・表示」とタブ。グループの見出しはその下に
   ・次に見る：種類の切り替えと「今週見るだけ」
   ・おすすめ：続編・新シーズン／今期の話題作／名作の切り替え
   固定した部分の高さを --stk に入れて、グループの見出しをその真下に止める。少しでも下にスクロールしたら下に線を出す */
const STK_SEL = "main>.lhtop, main>.wtabs, main>.nx-bar, .rc-page>.rc-mode, .nc-ph>.nc-top";
function stkUpd() {
  const el = document.querySelector(STK_SEL);
  const h = el && getComputedStyle(el).position === "sticky" ? el.offsetHeight : 0;
  document.documentElement.style.setProperty("--stk", h + "px");
  document.documentElement.classList.toggle("stk-down", scrollY > 4);
  stkOn();
}
/* 上に残す部分が本当に上で止まっているか（止まっているときだけ上側を背景で塗る） */
function stkOn() {
  const el = [...document.querySelectorAll(STK_SEL)].find(e => e.offsetHeight && getComputedStyle(e).position === "sticky");
  let on = false;
  if (el) on = scrollY > 0 && el.getBoundingClientRect().top <= (parseFloat(getComputedStyle(el).top) || 0) + 0.5;
  document.documentElement.classList.toggle("stk-on", on);
}
/* 来クール（スマホ・iPad）：アニメ／ドラマの切り替えと曜日のタブを1つの箱にまとめて固定（PC の7列は元の場所のまま） */
const _renderWeekS = renderWeek;
renderWeek = function () {
  const h = _renderWeekS();
  if (wkx.cour !== "next") return h;
  const a = h.indexOf('<div class="nc-bar">'), b = h.indexOf('<p class="nc-note">');
  if (a < 0 || b < 0) return h;
  const bar = h.slice(a, b);
  return h.replace('<div class="nc-ph"><div class="wtabs nc-tabs"', `<div class="nc-ph"><div class="nc-top">${bar}<div class="wtabs nc-tabs"`).replace(/(<div class="nc-top">[\s\S]*?<div class="wtabs nc-tabs"[\s\S]*?<\/div>)/, "$1</div>");
};
addEventListener("scroll", () => { document.documentElement.classList.toggle("stk-down", scrollY > 4); stkOn(); }, { passive: true });
addEventListener("resize", stkUpd);
new MutationObserver(() => requestAnimationFrame(stkUpd)).observe(document.getElementById("main") || document.body, { childList: true, subtree: true });

/* ===== 作品の詳細で、下にスクロールしても上（ポスター・タイトル・配信ボタン・4つのタブ）を残す（2026-12-12 本番へ）。
   中身（作品情報・話数・主題歌・シリーズ）だけが流れる。上の部分の高さを --dth に入れて、タブをその真下に止める（YouTube の詳細は前のまま） */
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

/* ===== 配信サイトと配信URLをまとめる：配信サイトは入力せず、配信URLから決める（2026-12-11〜） ===== */
const VSITE_NAME = { netflix: "Netflix", disney: "Disney＋", abema: "ABEMA", unext: "U-NEXT", amazon: "Prime Video", danime: "dアニメストア", lemino: "Lemino", tver: "TVer", youtube: "YouTube", apple: "Apple TV", crunchyroll: "Crunchyroll" };
/* 共有した文（「〇〇」をU-NEXTで視聴 https://…）からURLだけを取り出す。U-NEXT の共有用アドレス（video-share.unext.jp）も読めるように */
const _normVurlV = normVurl;
normVurl = function (u) {
  let s = String(u || "").trim();
  const m = /https?:\/\/\S+/.exec(s);
  if (m && m.index > 0) s = m[0];
  s = s.replace(/^(https?:\/\/)?video-share\.unext\.jp\/video\//i, "https://video.unext.jp/");
  return _normVurlV(s);
};
const vurlSiteName = u => VSITE_NAME[vurlSite(normVurl(u))] || "";
/* 作品の配信サイトを配信URLから決める（配信の番組は plat、それ以外は vods） */
const vodSync = i => {
  if (!i) return;
  const n = vurlSiteName(i.vurl), l = n ? [n] : [];
  if ((i.media || "tv") === "stream") { i.plat = l; i.vods = []; } else i.vods = l;
};
const _renderV = render;
render = function (...x) { items.forEach(vodSync); return _renderV.apply(this, x); };
/* 要確認：配信サイトの項目と「配信URLのずれ」はなくす。配信URLがない（「なし」も付いていない）ときだけ出す */
for (let k = MISS_CHECKS.length - 1; k >= 0; k--) {
  const c = MISS_CHECKS[k];
  if (c.k === "配信サイト" || c.k === "配信URLのずれ") MISS_CHECKS.splice(k, 1);
  else if (c.k === "配信URL") c.test = x => !(x.i.vurl || "").trim() && !["vurl", "vods", "plat"].some(k => nofHas(x.i, k));
}
/* 編集画面：配信サイトの欄をなくし、配信URLの欄をいつも出す。入れたURLから分かったサイトを下に出す */
const vurlHint = u => {
  const s = String(u || "").trim();
  if (!s) return "Netflix・U-NEXT などの作品ページのURL。URLが取れないときはサイトの入口のURL（例：https://www.disneyplus.com）";
  const n = vurlSiteName(s);
  return n ? `${logoImg(n)}<b>${esc(n)}</b> のボタンになります` : "どの配信サイトか分かりませんでした";
};
const _formHtmlV = formHtml;
formHtml = function () {
  if (form) vodSync(form);
  const t = document.createElement("template");
  t.innerHTML = _formHtmlV();
  const site = [...t.content.querySelectorAll(".field > span")].find(s => s.textContent === "配信サイト");
  const old = t.content.querySelector("#f-vurl");
  const oldF = old && old.closest(".field.full");
  const mine = document.createElement("div");
  mine.className = "field full fchk vurl-one";
  mine.innerHTML = `<label class="field" for="f-vurl"><span>配信URL</span></label><input id="f-vurl" type="url" inputmode="url" autocomplete="off" placeholder="https://" value="${esc(form ? form.vurl || "" : "")}">${nofBox("vurl")}<small class="vurl-hint">${vurlHint(form && form.vurl)}</small>`;
  const row = site && site.closest(".frow3");
  if (row) row.replaceWith(mine);
  else if (oldF) oldF.replaceWith(mine);
  if (row && oldF) oldF.remove();
  return t.innerHTML;
};
document.addEventListener("input", e => {
  if (e.target.id !== "f-vurl") return;
  const h = e.target.parentNode.querySelector(".vurl-hint");
  if (h) h.innerHTML = vurlHint(e.target.value);
}, true);
/* 詳細：「配信サイト」の行は出さない（上の「〇〇で見る」ボタンだけにする） */
const dropVodRow = () => document.querySelectorAll("#layer .dinfo-row").forEach(r => { const k = r.querySelector(".dinfo-k"); if (k && k.textContent.trim() === "配信サイト") r.remove(); });
new MutationObserver(dropVodRow).observe(document.getElementById("layer") || document.body, { childList: true, subtree: true });

/* ===== 来クール：一覧のカードを小さく（見る・見ないは押したときの小窓だけに）。1画面に多く出す（2026-12-11〜） ===== */
ncCard = function (x) {
  const m = x.m;
  const nets = ncNets(x);
  const top = x.k === "a" ? x.sl.hm || "時間未定" : nets[0] || "放送局 確認中";
  const tag = x.seq ? x.seq.tag : m.score ? `★${m.score}` : "新作";
  const why = x.seq ? `「${x.seq.base.t}」の${x.seq.why}` : "";
  const sub = [why, ncStart(m), ...(x.k === "a" ? nets.slice(0, 1) : [])].filter(Boolean);
  const st = x.own ? `<span class="nc-st own">登録済み</span>` : x.hid ? `<span class="nc-st">見ない</span>` : "";
  return `<div class="nc-c nc2${x.own ? " own" : ""}${x.hid ? " hid" : ""}" data-alid="${esc(m.id)}" data-alk="${x.k}" data-nc="info" role="button" tabindex="0" aria-label="「${esc(alTitle(m))}」のくわしい情報">
    ${alImg(m, "nc-i")}<span class="nc-x"><span class="nc-tr"><span class="nc-t${x.k === "d" ? " net" : ""}">${esc(top)}</span><span class="nc-tag${x.seq ? " seq" : m.score ? "" : " none"}">${esc(tag)}</span>${m.popularity ? `<span class="nc-pop">リスト${esc(alPopFmt(m.popularity))}</span>` : ""}${st}</span><b class="jbr">${jbr(alTitle(m))}</b>${sub.length ? `<small>${sub.map(t => `<span>${esc(t)}</span>`).join("")}</small>` : ""}</span></div>`;
};
const _renderNextCourT = renderNextCour;
renderNextCour = function () {
  return _renderNextCourT().replace(/>見ないにした作品も出す（(\d+)）</, (m, n) => `>見ないも出す<b>${n}</b><`);
};

/* ===== 絞り込み・検索をたたんでも、検索の言葉は消さない（たたむ＝隠すだけ。数字の札で「かかっている」ことが分かる）（2026-12-11〜） ===== */
const _lhPanelHtmlT = lhPanelHtml;
lhPanelHtml = function () { return lhOpen ? _lhPanelHtmlT() : ""; };
const _lhTopHtmlT = lhTopHtml;
lhTopHtml = function (...x) {
  const h = _lhTopHtmlT.apply(this, x);
  return lhOpen ? h : h.replace('class="lhtog open" data-lhtog="1" aria-expanded="true"', 'class="lhtog" data-lhtog="1" aria-expanded="false"');
};
addEventListener("click", e => {
  const t = e.target.closest && e.target.closest("[data-lhtog]");
  if (!t) return;
  e.stopPropagation();
  e.preventDefault();
  lhOpen = !lhOpen;
  state.fOpen = "";
  fd = null;
  AD().persist();
  render();
  if (lhOpen && IS_PC()) setTimeout(() => $("#" + AD().qid)?.focus({ preventScroll: true }), 0);
}, true);

/* 編集画面で読み取った内容も、配信URLから配信サイトを決め直す（保存する配信サイトをURLとそろえる） */
const _readFormV = readForm;
readForm = function (...x) { const r = _readFormV.apply(this, x); if (form) vodSync(form); return r; };
