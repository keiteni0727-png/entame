/* 番組表の来クール・コレクションの「おすすめ」・小窓の原作／制作会社／PV・上の操作の固定（2026-12-10〜）
   ① 番組表の右上の「今週／来クール」で来クールを選ぶと、アニメ・ドラマそれぞれ曜日ごとの番組表（押すと小窓で「見る」「見ない」）
   ② 続編・今期・名作のおすすめは、コレクションの「おすすめ」の画面（中身は al-ui.js の部品）
   ③ 未登録の作品の小窓に原作・制作会社・PV
   ④ 下にスクロールしても、各画面の上の操作部分を固定する
   ほかのファイルの関数は上書きしない（呼ばれる側の部品だけ）。browse.js のあと・boot.js の前に読む */

/* ========== ① 来クールの番組表 ========== */
const K_WKX = "adb.v3.wkx";
const wkx = Object.assign({ cour: "now", k: "a", day: "", hid: false }, ls.get(K_WKX) || {});
const wkxSave = () => ls.set(K_WKX, wkx);

/* 来クール：今のクールの次（12月なら翌年の冬＝1〜3月）。番組表と同じく朝5時で日付を切りかえる（元日の0〜5時はまだ前の年の秋） */
const AL_SEAS_EN = ["WINTER", "SPRING", "SUMMER", "FALL"];
function ncCour() {
  const d = new Date(Date.now() + (540 - 300) * 60000),
    y = d.getUTCFullYear(),
    s = Math.floor(d.getUTCMonth() / 3);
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
/* 一覧のカード：小さく（見る・見ないは押したときの小窓だけに）。1画面に多く出す */
function ncCard(x) {
  const m = x.m;
  const nets = ncNets(x);
  const top = x.k === "a" ? x.sl.hm || "時間未定" : nets[0] || "放送局 確認中";
  const tag = x.seq ? x.seq.tag : m.score ? `★${m.score}` : "新作";
  const why = x.seq ? `「${x.seq.base.t}」の${x.seq.why}` : "";
  const sub = [why, ncStart(m), ...(x.k === "a" ? nets.slice(0, 1) : [])].filter(Boolean);
  const st = x.own ? `<span class="nc-st own">登録済み</span>` : x.hid ? `<span class="nc-st">見ない</span>` : "";
  return `<div class="nc-c nc2${x.own ? " own" : ""}${x.hid ? " hid" : ""}" data-alid="${esc(m.id)}" data-alk="${x.k}" data-nc="info" role="button" tabindex="0" aria-label="「${esc(alTitle(m))}」のくわしい情報">
    ${alImg(m, "nc-i")}<span class="nc-x"><span class="nc-tr"><span class="nc-t${x.k === "d" ? " net" : ""}">${esc(top)}</span><span class="nc-tag${x.seq ? " seq" : m.score ? "" : " none"}">${esc(tag)}</span>${m.popularity ? `<span class="nc-pop">リスト${esc(alPopFmt(m.popularity))}</span>` : ""}${st}</span><b class="jbr">${jbr(alTitle(m))}</b>${sub.length ? `<small>${sub.map(t => `<span>${esc(t)}</span>`).join("")}</small>` : ""}</span></div>`;
}
/* PC の表のカード：ライブラリのグリッド（小）と同じ形。上に開始日と時刻、ポスターに新作・続編の札、下にタイトルだけ */
function ncCell(x) {
  const m = x.m;
  const tag = x.seq ? x.seq.tag : "新作";
  const st = x.own ? `<span class="ncg-st own">登録済み</span>` : x.hid ? `<span class="ncg-st">見ない</span>` : "";
  return `<div class="ncg${x.own ? " own" : ""}${x.hid ? " hid" : ""}" data-alid="${esc(m.id)}" data-alk="${x.k}" data-nc="info" role="button" tabindex="0" aria-label="「${esc(alTitle(m))}」のくわしい情報">
    <span class="ncg-w">${esc(ncStart(m))}${x.sl.hm ? `<b>${esc(x.sl.hm)}</b>` : ""}</span><span class="ncg-p"><span class="ncg-tag${x.seq ? " seq" : ""}">${esc(tag)}</span><span class="pimg">${alImg(m, "ncg-im")}${st}</span></span><span class="pttl jbr">${jbr(alTitle(m))}</span></div>`;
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
  const head = weekHead();
  const all = ncList();
  if (!all) return head + (alFailing() ? alFailHtml() : `<p class="empty">AniListから来クールの番組を読み込み中…</p>`);
  const kOf = k => all.filter(x => x.k === k && (wkx.hid || !x.hid));
  const hidN = all.filter(x => x.k === wkx.k && x.hid).length;
  const seg = [
    ["a", "アニメ"],
    ["d", "ドラマ"],
  ]
    .map(([k, t]) => `<button type="button" data-nck="${k}" aria-pressed="${wkx.k === k}">${t}<b>${kOf(k).filter(x => !x.hid).length}</b></button>`)
    .join("");
  const bar = `<div class="nc-bar"><span class="aln-seg nc-seg" role="group" aria-label="種類">${seg}</span>${hidN ? `<button type="button" class="aln-own nc-hidt" data-nchid="1" aria-pressed="${!!wkx.hid}">見ないも出す<b>${hidN}</b></button>` : ""}</div>`;
  const note = `<p class="nc-note">${esc(ncLab(c))}スタート</p>`;
  const l = kOf(wkx.k);
  if (wkx.k === "d" && !alFeed.tmOn && !l.length) return head + bar + note + `<p class="empty">ドラマも出すには、設定の「TMDB APIキー」を入れてください</p>`;
  if (!l.length) return head + bar + note + `<p class="empty">来クールに始まる作品はまだありません</p>`;
  const by = d => l.filter(x => x.sl.d === d).sort(ncSort);
  const days = DOW.map((t, d) => ({ d, t, l: by(d) }));
  const tbd = by(-1);
  const cnt = x => x.l.filter(y => !y.hid).length;
  /* PC：月〜日と曜日未定の8列（横幅はライブラリと同じ） */
  const col = (t, cl, n, lab) => `<section class="k7col nc-col" aria-label="${lab}"><h2 class="k7h"><b>${t}</b>${n ? `<i>${n}本</i>` : ""}</h2>${cl.length ? cl.map(ncCell).join("") : `<p class="k7e">なし</p>`}</section>`;
  const cols = days.map(x => col(x.t, x.l, cnt(x), `${x.t}曜日`)).join("") + col("未定", tbd, tbd.filter(y => !y.hid).length, "曜日・時間未定");
  /* スマホ・iPad：アニメ／ドラマの切り替えと曜日のタブを1つの箱（nc-top）にまとめて上に固定。その下にその曜日の一覧 */
  const tabsL = [...days.map(x => [String(x.d), x.t, cnt(x)]), ...(tbd.length ? [["-1", "未定", tbd.filter(y => !y.hid).length]] : [])];
  const today = String((new Date().getDay() + 6) % 7);
  const cur = tabsL.some(t => t[0] === wkx.day) ? wkx.day : today;
  const tabs = `<div class="wtabs nc-tabs" role="tablist" aria-label="曜日">${tabsL.map(([v, t, n]) => `<button type="button" role="tab" data-ncd="${v}" aria-selected="${v === cur}"><b>${t}</b><small>${n}本</small></button>`).join("")}</div>`;
  const curL = cur === "-1" ? tbd : by(+cur);
  const ph = `<div class="nc-top">${bar}${tabs}</div><section class="nc-day"><div class="wdayhd"><h2>${cur === "-1" ? "曜日・時間未定" : `${DOW[+cur]}曜日`}</h2><small>${curL.filter(y => !y.hid).length}本</small></div>${curL.length ? `<div class="nc-list">${curL.map(ncCard).join("")}</div>` : `<p class="empty">この曜日に始まる番組はありません</p>`}</section>`;
  setTimeout(() => ncNetsLoad(l), 0);
  return head + bar + note + `<div class="nc-popwrap">${ncPopHtml()}</div><div class="nc-pc"><div class="wk7"><div class="k7g">${cols}</div></div></div><div class="nc-ph">${ph}</div>`;
}
function ncHide(id, on) {
  const rest = (master.alHide || []).filter(v => String(v) !== String(id));
  master.alHide = on ? [...rest, alPid(String(id))] : rest;
  saveMaster();
  render();
}
function ncClick(e) {
  const t = e.target.closest && e.target.closest("[data-nck],[data-ncd],[data-nchid],[data-nc]");
  if (t && t.dataset.nc === "info" && e.target.closest("a")) return false;
  if (!t) return false;
  const d = t.dataset;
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
  const seg = `<div class="u-seg aln-mode rc-mode" role="tablist" aria-label="おすすめの一覧">${RC_VIEWS.map(([k, t]) => `<button type="button" role="tab" data-alnote="view" data-alview="${k}" aria-selected="${v === k}">${t}</button>`).join("")}</div>`;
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
    const body = alFeed ? alSec("続編・新シーズン", l.length, l.length ? alMonHtml(l, "seq") : noTm || `<p class="alx-msg">登録済みの作品につながる、これから始まる作品はありません</p>`, "始まるのが近い順") : alFailing() ? alFailHtml() : `<p class="alx-msg">AniListから読み込み中…</p>`;
    const kseg = [["all", "すべて"], ["a", "アニメ"], ["d", "ドラマ"]].map(([k, t]) => `<button type="button" data-alnote="kind" data-alkind="${k}" aria-pressed="${alUI.kind === k}">${t}</button>`).join("");
    const pop = alPopItem();
    host = `<div class="alsheet rc-host"><div class="aln-top">
      <div class="aln-bar"><div class="aln-filt"><span class="aln-seg" role="group" aria-label="種類">${kseg}</span><button type="button" class="aln-own" data-alnote="own" aria-pressed="${!!alUI.hideOwn}">登録済みを隠す</button></div></div></div>
      <div class="aln-body">${body}</div><div class="aln-popwrap">${pop ? alPopHtml(pop) : ""}</div></div>`;
    setTimeout(() => alNetsLoad(l.filter(x => alFold.get(`seq:${x.tab}`) !== false)), 0);
  }
  return `<div class="rc-page">${seg}${host}</div>`;
}

/* ========== 小窓：原作・制作会社・PV（AniList のアニメ。来クール・続編・今期・名作の小窓で共通） ==========
   小窓を開いたときに1作品ずつ AniList に聞いて、この端末に控える（2週間。最近の300件まで） */
const K_ALMORE = "entame.al.more.v3";
const AL_SRC = { ORIGINAL: "オリジナル", MANGA: "マンガ", LIGHT_NOVEL: "ライトノベル", NOVEL: "小説", WEB_NOVEL: "Web小説", VISUAL_NOVEL: "ノベルゲーム", VIDEO_GAME: "ゲーム", GAME: "ゲーム", COMIC: "コミック", MULTIMEDIA_PROJECT: "メディアミックス", PICTURE_BOOK: "絵本", LIVE_ACTION: "実写", ANIME: "アニメ", DOUJINSHI: "同人誌", OTHER: "その他" };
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
  [...document.querySelectorAll(`[data-alid="${CSS.escape(id)}"][data-nc]`)].find(e => e.offsetParent)?.focus({ preventScroll: true });
}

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
addEventListener("scroll", () => { document.documentElement.classList.toggle("stk-down", scrollY > 4); stkOn(); }, { passive: true });
addEventListener("resize", stkUpd);
new MutationObserver(() => requestAnimationFrame(stkUpd)).observe(document.getElementById("main") || document.body, { childList: true, subtree: true });

/* AniList につながらなかったときの「もう一度」 */
document.addEventListener("click", e => {
  if (!e.target.closest("[data-alretry]")) return;
  alFeedFail = 0;
  render();
});
