/* ===================== 画面：メニュー（PCのレール・スマホのドック）・番組表・ライブラリ一覧 ===================== */

/* ---------- 表示の部品：アイコン・左メニュー・上の切り替え・ラベル ---------- */
/* YouTubeの投稿者の絵文字（左メニュー・上の帯の切り替え） */
const EMO = { キヨ: "🐱", 牛沢: "🐮", レトルト: "🦀" };
/* ---------- メニュー：番組表・ライブラリ（アニメ／ドラマ／映画／バラエティ／YouTube）・コレクション（次に見る／おすすめ／シリーズ／主題歌）・設定
   画面は今までどおり state.mode で切り替え、メニューはそのまとまり（NAV_OF）で見せる ---------- */
const LIB_MODES = ["a", "d", "m", "s", "yt"];
const COL_MODES = ["nx", "rc", "sr", "mu"];
const NAV_OF = m => (LIB_MODES.includes(m) ? "lib" : COL_MODES.includes(m) ? "col" : m === "set" ? "set" : "w");
const NAV_NAME = { w: "番組表", lib: "ライブラリ", col: "コレクション" };
const NAV_IC = {
  w: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6.5" width="18" height="13" rx="2.5"/><path d="m8.5 2.5 3.5 4 3.5-4"/></svg>',
  lib: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/></svg>',
  col: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 3 7.5 12 12l9-4.5z"/><path d="m3 12 9 4.5 9-4.5M3 16.5 12 21l9-4.5"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  add: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
};
/* ライブラリ・コレクションを開いたとき：前に見ていたタブ（端末に覚える） */
const navLast = Object.assign({ lib: "a", col: "sr" }, ls.get("adb.v3.navLast") || {});
if (!COL_MODES.includes(navLast.col)) navLast.col = "sr";
if (!LIB_MODES.includes(navLast.lib)) navLast.lib = "a"; // 次に見るはコレクションへ移した
/* 年表はなくした（前に年表を開いていた端末はシリーズに） */
if (state.mode === "tl") state.mode = "sr";
function rememberNav() {
  const g = NAV_OF(state.mode);
  if (g === "w" || g === "set" || navLast[g] === state.mode) return;
  navLast[g] = state.mode;
  ls.set("adb.v3.navLast", navLast);
}
const navBtn = (g, cls) => `<button type="button" class="${cls}" data-nav="${g}"${NAV_OF(state.mode) === g ? ' aria-current="page"' : ""} title="${NAV_NAME[g]}">${NAV_IC[g].replace("<svg ", '<svg aria-hidden="true" ')}<span>${NAV_NAME[g]}</span></button>`;
/* ドック・レールは中身が前と同じなら書き換えない（話のチェックなどのたびに作り直すと、詳細を開いている間もドックがちらつくため） */
const putNav = (el, h) => {
  if (el._h === h) return;
  el._h = h;
  el.innerHTML = h;
};
/* スマホ：画面から浮いたドック。今夜・ライブラリ・真ん中に＋（追加）・コレクション・設定 */
function renderBnav() {
  const nav = $("#bnav");
  if (!nav) return;
  putNav(nav, `${navBtn("w", "dk-it")}${navBtn("lib", "dk-it")}<button type="button" class="dk-add" id="bnAdd" aria-label="追加">${NAV_IC.add}</button>${navBtn("col", "dk-it")}<button type="button" class="dk-it" data-gear="1" title="設定"${state.mode === "set" ? ' aria-current="page"' : ""}>${NAV_IC.gear}<span>設定</span></button>`);
}
/* メニューごとの対象（ライブラリのタブの件数用。ofKind と同じ考え方） */
const inMode = (m, i) =>
  m === "a" ? i.k === "a" : m === "d" ? i.k === "d" : m === "m" ? mediaOf(i).media === "movie" : m === "s" ? i.k === "r" : false;
const modeCount = m => (m === "yt" ? ytItems.length : m === "rc" ? (typeof alNotes === "function" ? alNotes().filter(x => x.seq && !x.own).length : 0) : m === "nx" ? items.filter(i => i.s === NEXT).length : m === "sr" ? new Set(items.map(i => i.series).filter(Boolean)).size + items.filter(i => !i.series && nofHas(i, "ser")).length : m === "mu" ? songRows().length : m === "tl" ? items.filter(i => (i.k === "a" || i.k === "d" || i.k === "f") && tlSpans(i).length).length : items.filter(i => inMode(m, i)).length);
/* ライブラリのタブのアイコン（丸いアイコンを並べ、選んでいるタブだけ名前と件数を出す） */
const LIB_IC = {
  nx: '<path d="M7 4h10v16l-5-3.5L7 20z"/>',
  a: '<path d="M12 3l2.2 5.6L20 9.5l-4.4 3.9L17 19l-5-3-5 3 1.4-5.6L4 9.5l5.8-.9z"/>',
  d: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M8 3l4 3 4-3"/>',
  m: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 9h16M8 5v4M12 5v4M16 5v4"/>',
  s: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M6 11a6 6 0 0012 0M12 17v4"/>',
  yt: '<rect x="3" y="6" width="18" height="12" rx="4"/><path d="M10.5 9.5v5l4-2.5z"/>',
};
/* PC：左の細いアイコンのレール。ロゴ・＋（追加）・今夜／ライブラリ／コレクション・下に設定と保存の状態 */
function renderSidebar() {
  const sb = $("#sb");
  if (!sb) return;
  putNav(sb, `<svg class="sb-logo" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="var(--u-accent)"/><rect x="7" y="9" width="18" height="12.5" rx="2.5" fill="#fff"/><path d="M14.2 12.3v6l5-3z" fill="var(--u-accent)"/><rect x="11.5" y="23.5" width="9" height="1.8" rx=".9" fill="#fff"/></svg>
    <button type="button" class="sb-add" id="sbAdd" aria-label="追加" title="追加">${NAV_IC.add}</button>
    ${["w", "lib", "col"].map(g => navBtn(g, "sb-it")).join("")}
    <div class="sb-foot"><button type="button" class="sb-it" data-gear="1" title="設定"${state.mode === "set" ? ' aria-current="page"' : ""}>${NAV_IC.gear}<span>設定</span></button><div class="sb-st" id="sbSave"></div></div>`);
  /* 保存の状態は変わりやすいので、そこだけ書き換える */
  putNav($("#sbSave"), saveNoteHtml());
}
/* 映画タブ：アニメ・ドラマの「種別＝映画」をまとめて出す（データは1件のまま、アニメ／ドラマ側にも出る） */
/* バラエティタブ：ジャンル「バラエティ」（k="r"、恋愛リアリティなど）だけ。配信オリジナルのアニメ・ドラマはそれぞれの側で放送形態「配信」として出る */
/* 作品詳細のシリーズ名から開いたときは、アニメ・ドラマ・映画・バラエティをまたいでそのシリーズを全部出す（xser） */
const ofKind = i =>
  (state.xser && state.series.length && state.mode !== "w" && state.mode !== "yt") ||
  ((state.mode !== "w" || i.k === "a" || i.k === "d") &&
  ((k => k === "all" || i.k === k || (state.mode === "m" && k === "d" && i.k === "f") || (k === "x" && i.k !== "a"))(curKind())) &&
  (state.mode !== "m" || mediaOf(i).media === "movie") &&
  (state.mode !== "s" || i.k === "r"));
/* 絞り込みの「配信」（Netflix など）。配信オリジナルの配信元と、見られるサイトの両方を見る */
const vodsOf = i => [...new Set([...(i.plat || []), ...(i.vods || [])])];
/* 配信サイト・放送枠は複数選べる（"Netflix|U-NEXT" の形で持つ） */
const splitV = v => (v ? String(v).split("|") : []);
const joinV = l => [...new Set(l)].sort().join("|");
const vodOk = i => !state.vod || splitV(state.vod).some(v => vodsOf(i).includes(v));
/* 放送枠（ドラマだけ）：月9・日曜劇場など */
const slotOk = i => !state.slot || splitV(state.slot).includes(i.slot);
/* ジャンル：a=アニメ d=ドラマ f=映画（ドラマと関係ない実写映画） r=バラエティ（恋愛リアリティなど、アニメでもドラマでもない配信番組） */
const KIND_LAB = { a: "アニメ", d: "ドラマ", f: "映画", r: "バラエティ" };
const kindTag = i => `<span class="kind ${i.k}">${KIND_LAB[i.k] || "ドラマ"}</span>`;
const SEASON_CLS = { 冬: "wi", 春: "sp", 夏: "su", 秋: "au" };
const stPill = i =>
  `<span class="pill s-${esc(i.s)}" ${i.s ? "" : "style='background:var(--u-chip);color:var(--u-sub)'"}>${esc(stLabel(i.s || "未設定"))}</span>`;
const fmtD = d => (d ? d.slice(0, 10).replace(/-/g, "/") : "");
/* 日付＋曜日：「1979/04/07（土）」（詳細の放送期間・関連作品で使う） */
const fmtDW = d => {
  if (!d) return "";
  const [y, m, dd] = d.slice(0, 10).split("-").map(Number);
  return y && m && dd ? `${fmtD(d)}（${DOW[(new Date(Date.UTC(y, m - 1, dd)).getUTCDay() + 6) % 7]}）` : fmtD(d);
};
function periodOf(it) {
  if (mediaOf(it).media === "movie" || mediaOf(it).media === "sp") return fmtDW(it.from || "");
  const eps = episodes(it).filter(e => e.t);
  const last = eps.length ? jst(eps[eps.length - 1].t).day : it.to;
  const first = it.from || (eps.length ? jst(eps[0].t).day : "");
  if (!first) return "";
  /* 全話が同じ日（まとめて配信など）・開始日と終了日が同じなら、日付だけ（「〜」を付けない） */
  if (last && last === first) return fmtDW(first);
  /* OVAで話数の日付も終了日もないときは、発売日だけ（「〜」を付けない） */
  if (!last && mediaOf(it).media === "ova") return fmtDW(first);
  return fmtDW(first) + " 〜 " + (last ? fmtDW(last) : "");
}

setInterval(() => {
  const c = $("#wkhd");
  /* 放送が終わった番組を翌週へ移すため、並びが変わるときだけ描き直す */
  if (c && state.mode === "w" && !$("#layer").innerHTML) {
    const old = weekSig;
    renderWeek();
    if (weekSig !== old) render();
  }
}, 30000);

/* ---------- ライブラリの一覧と、画面全体の描画 ---------- */
/* ライブラリ一覧のラベル：見られる配信サイト名、そのあとに放送枠（ドラマ）・シリーズ（PCのみ） */
function libLabels(i) {
  const m = mediaOf(i);
  const cc = contCours(i);
  const pc =
    (i.series ? `<span class="lab s pconly">${esc(i.series)}</span>` : "") +
    (cc >= 2 ? `<span class="lab cc pconly">${cc}クール連続</span>` : "");
  const sites = [...new Set([...(m.media === "stream" ? m.plat : []), ...m.vods])];
  /* 並び：配信サイト → シリーズ・クール連続（ドラマの放送枠は一覧・番組表には出さない。詳細・編集画面だけ） */
  return sites.map(v => `${vlab(v)}`).join("") + pc;
}
/* ライブラリ一覧でタイトルの前に出す種別（TV・映画・OVA・配信）。シリーズや配信サイトのラベルとは別の形・色 */
const mediaTag = i => {
  const l = mediaLabOf(i);
  return l ? `<span class="mtag m-${l[1]}">${l[0]}</span>` : "";
};
/* PCの一覧に出す追加の情報（放送クール・放送期間・OP/ED） */
function contCours(i) {
  const cs = coursOf(i)
    .filter(c => /^\d{4}/.test(c))
    .map(c => +c.slice(0, 4) * 4 + SEASONS.indexOf(c.slice(4)))
    .filter(n => n >= 0)
    .sort((a, b) => a - b);
  let best = cs.length ? 1 : 0,
    run = 1;
  for (let k = 1; k < cs.length; k++) {
    run = cs[k] === cs[k - 1] + 1 ? run + 1 : 1;
    if (run > best) best = run;
  }
  return best;
}
/* ライブラリの1行 */
function slotRow(i) {
  return `<div class="row${i.s === "視聴済み" ? " done" : ""} lst thr ls-${esc(i.s || "none")}"><button class="slot" type="button" data-id="${i.id}">
    <span class="time">${i.from ? `${+i.from.slice(5, 7)}/${+i.from.slice(8, 10)}` : "—"}${mediaTag(i)}${curKind() === "all" || (state.xser && state.series.length) ? kindTag(i) : ""}</span>${thumbHtml(i)}
    <span class="ttl"><strong class="jbr">${jbr(i.t)}</strong><span class="meta">${typeof alStList === "function" ? alStList(i) : ""}<span class="pmob">${stPill(i)}</span>${libLabels(i)}${missBadge(i)}</span></span>
    <span class="pwide">${stPill(i)}</span></button></div>`;
}
/* 放送の長さ（分）：アニメ30分・ドラマ60分。ON AIR の表示と、番組表で翌週へ移すときに使う */
const airLen = i => (i.k === "d" ? 60 : 30);
/* 番組表：放送が終わった番組は、翌週の同じ曜日へ移す（深夜25時台などは前日の枠のまま） */
function nextSlotDay(i, now) {
  const t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const m = mins(i.time);
  const hasT = m < 9999;
  for (let k = -1; k <= 7; k++) {
    const day = new Date(t0);
    day.setDate(t0.getDate() + k);
    if ((day.getDay() + 6) % 7 !== i.dow) continue;
    const start = new Date(day.getTime() + (hasT ? m : 0) * 60000);
    const cut = hasT ? start.getTime() + airLen(i) * 60000 : day.getTime() + 24 * 3600000;
    if (cut > now.getTime()) return day;
  }
  return null;
}
let weekSig = "";
const dkey = d =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/* その日の枠で放送される話が最終回か */
function isFinOn(i, day) {
  const fi = finIdx(i);
  if (fi < 0) return false;
  const e = episodes(i)[fi];
  const j = jst(e.t);
  return !!j && j.day === day;
}
/* ---------- 番組表（アニメ・ドラマ）：作品が少ないので1作品を大きいカードで。PCは1週間を曜日ごとに2列、スマホは上の曜日タブで1日ずつ ---------- */
/* 番組表に出すのは「視聴中」で、今が放送期間の中の作品だけ（昔の作品は出さない）
   ・放送期間（開始日〜終了日）で判断：開始日の1週間前〜終了日の14日後（見逃した分を追いかける猶予）。話数の日付は使わない
   ・終了日がない作品は開始日から半年まで。ただし話数リストの最後の放送日が半年より後なら、そこまで延ばす（2クール以上の作品）。開始日がない作品は出さない
   ・TV SP は放送日（開始日）の1日だけの放送として同じように判断
   ・通年の作品は、視聴中ならいつでも出す */
const AIR_GRACE = 14 * 1440,
  AIR_SOON = 7 * 1440;
function onAirNow(i) {
  if (coursOf(i).includes(ALLYEAR)) return true;
  const now = NOWMIN();
  const dm = d => (d ? Math.floor(new Date(d.slice(0, 10) + "T00:00:00+09:00").getTime() / 60000) : null);
  const f = dm(i.from);
  let t = isSp(i) ? f : dm(i.to);
  if (f == null) return false;
  /* 終了日がない作品は、放送開始から半年（2クール）か、話数リストの最後の放送日の遅いほうまでを放送中とみなす */
  if (t == null) {
    const last = Math.max(-Infinity, ...episodes(i).filter(e => e.t).map(e => dm(jst(e.t).day)));
    t = Math.max(f + 183 * 1440 - AIR_GRACE - 1440, last);
  }
  return f <= now + AIR_SOON && t + 1440 >= now - AIR_GRACE;
}
/* TV SP：番組表では放送日（開始日）に1回だけ出す。spT＝放送の時刻（分）、spDay＝放送日（端末の日付の0時） */
const isSp = i => mediaOf(i).media === "sp";
const spT = i => (i.from ? dayTimeToT(i.from.slice(0, 10), hasTime(i) ? i.time : "0:00") : 0);
const spDay = i => {
  const [y, m, d] = String(i.from || "").slice(0, 10).split("-").map(Number);
  return y && m && d ? new Date(y, m - 1, d) : null;
};
/* TV SP で話数を登録していない作品は、ステータスで見たかどうかを決める（放送後で視聴中なら「見た」ボタン） */
const spUnseen = i => isSp(i) && !episodes(i).length && i.s === "視聴中" && spT(i) && spT(i) <= NOWMIN();
function weekPool() {
  return items.filter(i => ofKind(i) && i.s === "視聴中" && onAirNow(i));
}
/* 日ごとにまとめる：[{k:その日0時のms or "free", day:Date, list:[作品]}]（今日から7日分はいつも。曜日なしは最後に「その他」） */
function weekGroups() {
  const pool = weekPool();
  const now = new Date();
  const by = new Map();
  const free = pool.filter(i => i.dow < 0 && !isSp(i));
  /* TV SP：これからの放送（今日を含む）はその日に、放送が過ぎたものは「その他」に */
  pool.filter(isSp).forEach(i => {
    const d = spDay(i);
    if (!d || d.getTime() < t0Today()) return free.push(i);
    const k = d.getTime();
    if (!by.has(k)) by.set(k, []);
    by.get(k).push(i);
  });
  pool
    .filter(i => i.dow >= 0 && !isSp(i))
    .forEach(i => {
      const d = nextSlotDay(i, now);
      if (!d) return;
      /* 今日の放送が終わった作品は来週へ送らず、今日のまま（NOWの線より上に出す） */
      if (d.getTime() >= t0Today() + 7 * 86400e3) d.setDate(d.getDate() - 7);
      const k = d.getTime();
      if (!by.has(k)) by.set(k, []);
      by.get(k).push(i);
    });
  /* 今日から7日分はいつも出す（放送のない日も） */
  const t0 = t0Today();
  for (let k = 0; k < 7; k++) {
    const d = new Date(t0);
    d.setDate(d.getDate() + k);
    if (!by.has(d.getTime())) by.set(d.getTime(), []);
  }
  const g = [...by.keys()]
    .sort((a, b) => a - b)
    .map(k => ({ k: String(k), day: new Date(k), list: by.get(k).sort((a, b) => mins(a.time) - mins(b.time)) }));
  if (free.length) g.push({ k: "free", day: null, list: free.sort((a, b) => a.t.localeCompare(b.t, "ja")) });
  return g;
}
/* 番組表の「今日」は朝5時で切りかえる（0〜5時は前の日のまま。木曜25:30の深夜アニメが、金曜0時を過ぎても「今日」に出るように。話数の日付と同じ区切り） */
const DAY_CUT_H = 5;
const t0Today = () => {
  const n = new Date(Date.now() - DAY_CUT_H * 3600e3);
  return new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime();
};
const dayName = g => {
  if (!g.day) return "その他";
  const diff = Math.round((g.day.getTime() - t0Today()) / 86400e3);
  return diff === 0 ? "今日" : diff === 1 ? "明日" : diff === -1 ? "昨日" : DOW[(g.day.getDay() + 6) % 7] + "曜日";
};
/* 選んでいる日（なければ今日） */
const weekCur = g => g.find(x => x.k === state.wday) || g.find(x => x.k === String(t0Today())) || g[0];
/* 曜日タブ（放送がある日は点） */
function weekDayTabs(g) {
  const cur = weekCur(g).k;
  return g.map(x => {
    const lab = x.day ? DOW[(x.day.getDay() + 6) % 7] : "他";
    const sub = x.day ? (x.day.getTime() === t0Today() ? "今日" : `${x.day.getDate()}`) : "";
    return [x.k, x.k === cur, `<b>${lab}</b>${sub ? `<small>${sub}</small>` : ""}`];
  });
}
/* 番組表の札：新作・続編のお知らせ */
/* 番組表の見出し：ライブラリのジャンル名と同じく、押すと「今週の番組表／来クールの番組表」を選ぶメニュー（browse.js の gpRender）。
   メニューの「番組表」を番組表でもう一度押しても同じメニュー */
const WK_NAME = { now: "今週の番組表", next: "来クールの番組表" };
/* 見出しの文字：来クールはスマホで右のアニメ／ドラマと1行に収めるため「の番組表」を出さない（browse.css の .lhn-x） */
const WK_LAB = { now: "今週の番組表", next: '来クール<span class="lhn-x">の番組表</span>' };
const WK_IC = {
  now: '<rect x="3" y="6.5" width="18" height="13" rx="2.5"/><path d="m8.5 2.5 3.5 4 3.5-4"/>',
  next: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4M10 15h5m-2-2 2 2-2 2"/>',
};
/* r：見出しの右に置くもの（来クールのアニメ／ドラマの切り替え） */
const weekHead = (r = "") => {
  const c = wkx.cour === "next" ? "next" : "now";
  return `<div class="lhrow solo${r ? " lhlong" : ""}" id="wkhd"><button type="button" class="lhd" data-gpick="head" aria-haspopup="menu" aria-expanded="false" aria-label="${WK_NAME[c]}（押すと切り替え）" title="切り替え"><svg class="lhic" viewBox="0 0 24 24" aria-hidden="true">${WK_IC[c]}</svg><span class="lhn">${WK_LAB[c]}</span>${GP_CV}</button>${r ? `<span class="lhr">${r}</span>` : ""}</div>`;
};
/* カード1枚：時間（左の列）、ラベル（状態・ジャンル・配信サイト・放送局）、タイトル、その日の話、進み具合、視聴ボタン
   v＝"row"：スマホのタイムライン・PCの曜日の列の1件 ／ "hero"：放送中・次の放送を大きく（上に1枚） */
function weekEp(i, dayKey) {
  const eps = episodes(i);
  const { back, up } = nextInfo(i);
  return (
    (dayKey &&
      eps.find(x => {
        const j = jst(x.t);
        return j && j.day === dayKey;
      })) ||
    up ||
    back[0]
  );
}
/* 話の1行：「次回：7話「サブタイトル」」の形（放送中・未視聴・放送済も同じ形） */
function weekEpLine(i, e, onAir) {
  const eps = episodes(i);
  if (!e && isSp(i) && !eps.length) {
    const j = jst(spT(i));
    return `<span class="wc-ep">${j ? `<em class="p-${spT(i) <= NOWMIN() ? "放送済" : "次回"}">${spT(i) <= NOWMIN() ? "放送済" : "放送日"}：</em>${j.md}(${j.dow})` : "放送日未設定"}</span>`;
  }
  if (!e) return `<span class="wc-ep">${eps.length ? "放送予定の話はありません" : "話数未登録"}</span>`;
  const pre = onAir ? "放送中" : !aired(e) ? "次回" : e.w ? "放送済" : "未視聴";
  return `<span class="wc-ep"><em class="p-${pre}">${pre}：</em>${esc(e.n)}</span>`;
}
function weekCard(i, dayKey, isNext, onAir) {
  const eps = episodes(i);
  const { back } = nextInfo(i);
  /* 進み具合は見ない話（配信にない総集編など）と名前の話（番外編など）を除いて数える */
  const w = countable(eps).filter(e => e.w).length,
    wn = countable(eps).length;
  const e = weekEp(i, dayKey);
  const m = mediaOf(i);
  const fin = dayKey && isFinOn(i, dayKey);
  /* 番組表ではシリーズ・放送局は出さない。配信サイトの札だけ下の段に */
  const sites = [...new Set([...(m.media === "stream" ? m.plat : []), ...m.vods])].map(vlab).join("");
  const time = i.dow < 0 ? (m.media === "sp" && i.time ? esc(i.time) : ONE_LAB[m.media] || "配信") : esc(i.time || "--:--");
  /* 右上の斜めのシール：放送中・次の放送（PCと同じ。「見た」は出さない） */
  const seal = onAir ? `<span class="wc-seal live">ON AIR</span>` : isNext ? `<span class="wc-seal nx">NEXT</span>` : "";
  /* 視聴ボタン：未視聴があれば「✓ ○話」（タイトルの幅を空けるため短く） */
  const CK = `<svg class="ck" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const tick = back[0]
    ? `<button type="button" class="u-btn pri wc-tick" data-tick="${i.id}" aria-label="${esc(i.t)} ${esc(epVal(back[0].n) ? epVal(back[0].n) + "話" : back[0].n)}を視聴済にする">${CK}${esc(epVal(back[0].n) ? epVal(back[0].n) + "話" : back[0].n)}</button>`
    : spUnseen(i)
      ? `<button type="button" class="u-btn pri wc-tick" data-spdone="${i.id}" aria-label="${esc(i.t)}を視聴済にする">${CK}見た</button>`
      : "";
  /* 線のタイムライン：時刻・線と点・縦長の画像（ポスター。左下にジャンルの札）・情報（PC・スマホとも画像の右に、画像の高さに収める）。
     情報は上から タイトル → 進み具合のバー（横いっぱい）→「7/13話」と次の話 → 下の段に配信サイト・最終回の札と「見た」ボタン */
  const img = posterTag(i, "s", "wc-imgi") || `<span class="wc-noimg">${IMG_ICON}</span>`;
  return `<div class="wcard v-tl${onAir ? " live" : isNext ? " nx" : ""}">${seal}
    <span class="wc-time">${time}</span>
    <span class="wc-line" aria-hidden="true"><i></i></span>
    <button type="button" class="wc-img" data-id="${i.id}" tabindex="-1" aria-hidden="true">${img}<span class="wc-kind">${kindTag(i)}</span></button>
    <div class="wc-body">
      <button type="button" class="wc-main" data-id="${i.id}">
        <span class="wc-ttl jbr">${jbr(i.t)}</span>
        ${eps.length ? `<span class="wc-bar"><i style="width:${Math.round((w / (wn || 1)) * 100)}%"></i></span>` : ""}
        <span class="wc-sub">${eps.length ? `<span class="wc-cnt">${w}/${wn}話</span>` : ""}${weekEpLine(i, e, onAir)}</span>
      </button>
      <div class="wc-foot2"><span class="wc-tags">${fin ? FIN : ""}${sites}</span>${tick}</div>
    </div>
  </div>`;
}
/* PC・iPad横（幅1024px以上）の番組表：今日から7日分を7列の表に（1週間を一目で）。スマホ・iPad縦・狭い画面は1日ずつ（曜日タブ）。
   どちらも描いておき、どちらを出すかは画面の幅で CSS が決める（窓の幅を変えても描き直さずに切りかわる）。
   横幅はライブラリと同じで、7列はライブラリのグリッドの7列と重なる。カードもライブラリと同じ形（ポスター・タイトル・進み具合）。
   番組表だけのもの：画像の下の文字の段に時刻と放送済みで見ていない話数の札（タイトルの上）、右上に NEXT／ON AIR、左上に見た話数／全話数。ステータス・放送形態は出さない */
function weekCell(x, i, isNext, onAir, past) {
  const dayKey = x.day ? dkey(x.day) : null;
  const e = weekEp(i, dayKey);
  const m = mediaOf(i);
  const time = i.dow < 0 ? (m.media === "sp" && i.time ? esc(i.time) : ONE_LAB[m.media] || "配信") : esc(i.time || "--:--");
  const seal = onAir ? `<span class="wc-seal live">ON AIR</span>` : isNext ? `<span class="wc-seal nx">NEXT</span>` : "";
  const nb = nextInfo(i).back.length;
  const back = nb ? `<span class="k7b">未 ${nb}話</span>` : spUnseen(i) ? `<span class="k7b">未視聴</span>` : "";
  const img = posterTag(i, "s", "pimgi") || `<span class="wc-noimg">${IMG_ICON}</span>`;
  return `<div class="k7c${onAir ? " live" : isNext ? " nx" : ""}${past ? " past" : ""}${nb ? " back" : ""}">
    <button type="button" class="pcell k7p" data-id="${i.id}">${seal}${gridEps(i)}<span class="pimg">${img}${gridCap(i.t, `<span class="pcr"><span class="k7t">${time}</span>${back}</span>`)}</span></button></div>`;
}
/* スマホの3日ずつの表：ページごとの最初の日（今日から何日目か）と、矢印のアイコン */
const K3_START = [0, 3, 4];
const K3_IC = {
  l: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg>',
  r: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>',
};
/* ページ（0〜2）は表ごとに覚える：w＝今週、n＝来クール */
const K3P = { w: 0, n: 0 };
/* ページを変える：描き直さず、表の data-p と上の日付・矢印だけ変える */
function wk3Go(d) {
  const t = document.querySelector("[data-k3k]");
  if (!t) return;
  const k = t.dataset.k3k;
  const p = Math.max(0, Math.min(2, K3P[k] + d));
  if (p === K3P[k]) return;
  K3P[k] = p;
  t.dataset.p = p;
  t.querySelector(".k7rng").textContent = (t.dataset.rng || "").split("|")[p] || "";
  t.querySelector('[data-k3="-1"]').disabled = !p;
  t.querySelector('[data-k3="1"]').disabled = p >= 2;
}
/* 表の上の「‹ 範囲 ›」 */
function k3Nav(k, rng, unit) {
  const p = K3P[k];
  return `<div class="k7nav"><button type="button" data-k3="-1" aria-label="前の${unit}"${p ? "" : " disabled"}>${K3_IC.l}</button><b class="k7rng">${rng.split("|")[p] || ""}</b><button type="button" data-k3="1" aria-label="次の${unit}"${p < 2 ? "" : " disabled"}>${K3_IC.r}</button></div>`;
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-k3]");
  if (b) wk3Go(+b.dataset.k3);
});
/* 左右にスワイプ（指で横に大きく動かしたとき）でも次・前の3日 */
let wk3x = null;
document.addEventListener("touchstart", e => (wk3x = e.target.closest && e.target.closest("[data-k3k]") && e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null), { passive: true });
document.addEventListener(
  "touchend",
  e => {
    if (!wk3x) return;
    const t = e.changedTouches[0],
      dx = t.clientX - wk3x[0],
      dy = t.clientY - wk3x[1];
    wk3x = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) wk3Go(dx < 0 ? 1 : -1);
  },
  { passive: true },
);
function weekTable(g, liveIds, nxId, nowMs) {
  const t0 = t0Today();
  const days = g.filter(x => x.day && x.day.getTime() < t0 + 7 * 86400e3);
  const rest = g.filter(x => !days.includes(x) && x.list.length);
  const cell = x => i => {
    const key = i.id + "@" + x.k;
    const st = x.day && mins(i.time) < 9999 ? x.day.getTime() + mins(i.time) * 60000 : null;
    return weekCell(x, i, key === nxId, liveIds.has(key), st != null && x.k === String(t0) && st + airLen(i) * 60000 <= nowMs && !liveIds.has(key));
  };
  /* 曜日の見出しは1つの行にまとめて上で止める（列ごとだと、短い列の見出しだけ先に流れてしまうため） */
  const heads = days
    .map(x => {
      const today = x.k === String(t0);
      return `<h2 class="k7h k7d${days.indexOf(x)}${today ? " today" : ""}"><b>${DOW[(x.day.getDay() + 6) % 7]}</b><small>${today ? "今日" : `${x.day.getMonth() + 1}/${x.day.getDate()}`}</small>${x.list.length ? `<i>${x.list.length}本</i>` : ""}</h2>`;
    })
    .join("");
  /* 列（曜日）の中身は表の升目に直接置き、同じ段のカードは高さをそろえる（.k7col は display:contents）。c列目・r段目を指定する */
  const at = (c, r) => `style="grid-column:${c + 1};grid-row:${r + 1}" `;
  const cols = days.map((x, c) => `<section class="k7col" aria-label="${dayName(x)}">${x.list.length ? x.list.map((i, r) => cell(x)(i).replace('<div class="k7c', `<div ${at(c, r)}class="k7d${c} k7c`)).join("") : `<p ${at(c, 0)}class="k7d${c} k7e">放送なし</p>`}</section>`).join("");
  const more = rest.map(x => `<section class="k7more"><h2 class="k7h"><b>${x.day ? `${x.day.getMonth() + 1}/${x.day.getDate()}（${DOW[(x.day.getDay() + 6) % 7]}）` : "その他"}</b><i>${x.list.length}本</i></h2><div class="k7mg">${x.list.map(cell(x)).join("")}</div></section>`).join("");
  /* スマホは3日ずつ：上に「‹ 12/13〜12/15 ›」。ページ（K3P.w）は 0：今日から、1：4日目から、2：5日目から（最後の3日） */
  const md = d => `${d.getMonth() + 1}/${d.getDate()}`;
  const rng = K3_START.map(s => days[s] && `${md(days[s].day)}〜${md(days[Math.min(s + 2, days.length - 1)].day)}`).join("|");
  const nav = k3Nav("w", rng, "3日");
  return `<div class="wk7 wk7p" data-k3k="w" data-p="${K3P.w}" data-rng="${rng}"><div class="k7top">${nav}<div class="k7g k7hd">${heads}</div></div><div class="k7g">${cols}</div>${more}</div>`;
}
function renderWeek() {
  /* 右上の切り替えで「来クール」を選んでいるときは来クールの番組表（season.js） */
  if (wkx.cour === "next") return renderNextCour();
  /* 来クールの新作のため：12時間に1回だけ AniList に確認 */
  if (typeof alRefresh === "function" && isSynced()) setTimeout(() => alRefresh(), 0);
  const g = weekGroups();
  const nowMs = Date.now();
  const startOf = (x, i) => x.day.getTime() + mins(i.time) * 60000;
  const hasT = i => mins(i.time) < 9999;
  /* 放送中（開始から放送の長さの間）は ON AIR、その次に始まる枠を NEXT（どちらも今日以降の枠でいちばん近いもの） */
  let liveIds = new Set(),
    nxId = null;
  for (const x of g) {
    if (!x.day) continue;
    for (const i of x.list) {
      if (!hasT(i)) continue;
      const st = startOf(x, i);
      if (st <= nowMs && nowMs < st + airLen(i) * 60000) liveIds.add(i.id + "@" + x.k);
      else if (st > nowMs && !nxId) nxId = i.id + "@" + x.k;
    }
    if (nxId) break;
  }
  const card = (x, i) => {
    const key = i.id + "@" + x.k;
    return weekCard(i, x.day ? dkey(x.day) : null, key === nxId, liveIds.has(key));
  };
  const cur = weekCur(g);
  /* 今の時刻が次の作品の始まりを過ぎたら描き直す（表の「放送済み」を薄くするため） */
  const isToday = cur.day && cur.k === String(t0Today());
  const nowAt = isToday ? (k => (k < 0 ? cur.list.length : k))(cur.list.findIndex(i => hasT(i) && startOf(cur, i) > nowMs)) : -1;
  weekSig = g.map(x => x.k + ":" + x.list.map(i => i.id).join(",")).join("|") + "#" + [...liveIds].join(",") + "#" + nxId + "#" + nowAt;
  /* 見出し（今週の番組表）の行の右端に、今週／来クールの切り替え。その下に1日のタイムライン（PC・スマホ共通） */
  const head = weekHead();
  const wrap = body => head + body;
  if (!g.some(x => x.list.length)) {
    return wrap(`<p class="empty">放送中の視聴中の作品はありません。アニメ・ドラマのライブラリで作品を開き「視聴中」にすると、放送期間中はここに曜日ごとに並びます。</p>`);
  }
  const tabs = `<div class="wtabs" role="tablist" aria-label="曜日">${weekDayTabs(g)
    .map(([v, on, html]) => `<button type="button" role="tab" data-tb="${esc(v)}" aria-selected="${on}">${html}</button>`)
    .join("")}</div>`;
  const rows = cur.list.map(i => card(cur, i));
  return wrap(
    `${tabs}${weekTable(g, liveIds, nxId, nowMs)}<section class="wday"><div class="wdayhd"><h2>${dayName(cur)}</h2>${cur.day ? `<span>${cur.day.getMonth() + 1}/${cur.day.getDate()}（${DOW[(cur.day.getDay() + 6) % 7]}）</span>` : `<span>曜日が決まっていない作品</span>`}<small>${cur.list.length}本</small></div>${cur.list.length ? `<div class="wline">${rows.join("")}</div>` : `<p class="empty">この日の放送はありません</p>`}</section>`,
  );
}
function filtered() {
  let list = items.filter(i => ofKind(i) && vodOk(i) && slotOk(i) && typeOk(i) && courOk(i) && seriesOk(i) && sfOk(i) && eraOk(i) && missOk(i));
  if (state.q) {
    /* 全角・半角、ひらがな・カタカナ、大文字・小文字、記号のゆれをそろえて探す。空白で区切ると「どれも含む」 */
    const qs = state.q.split(/[\s　]+/).map(norm).filter(Boolean);
    list = list.filter(i => {
      /* 探すのはタイトルだけ（放送局・主題歌などは絞り込みや専用メニューで探す） */
      const h = norm(i.t || "");
      return qs.every(q => h.includes(q));
    });
  }
  const S = {
    time: (a, b) => (a.dow < 0 ? 9 : a.dow) - (b.dow < 0 ? 9 : b.dow) || mins(a.time) - mins(b.time),
    new: (a, b) => String(b.from || "").localeCompare(String(a.from || "")),
    old: (a, b) => String(a.from || "9").localeCompare(String(b.from || "9")),
    title: (a, b) => a.t.localeCompare(b.t, "ja"),
  };
  return list.sort(S[state.sort] || S.new);
}
/* ライブラリはクールごとに見出しを付けて並べる。2クール作品は両方のクールに出す。
   クール未設定の作品（過去作・映画など）は放送年ごと（見出しは「2027年」だけ。クールがないのは要確認で分かる）、日付もなければ「時期不明」 */
const SI = { 冬: 0, 春: 1, 夏: 2, 秋: 3 };
function groupKeysOf(i) {
  const g = state.grp;
  const f = String(i.from || "");
  if (g === "none") return ["*"];
  if (g === "year") return [yearOf(i) ? `Y${yearOf(i)}` : "?"];
  if (g === "month") return [/^\d{4}-\d{2}/.test(f) ? `M${f.slice(0, 7)}` : "?"];
  /* 年代別：5年ごと（2021〜2025年など） */
  if (g === "era5") return [yearOf(i) ? `E${Math.floor((yearOf(i) - 1) / 5) * 5 + 1}` : "?"];
  if (g === "series") return [i.series ? `S${i.series}` : "S"];
  let cs = coursOf(i);
  if (state.cour.length) cs = cs.filter(c => state.cour.includes(c));
  if (cs.length) return cs;
  const y = yearOf(i);
  return [y ? `Y${y}` : "?"];
}
const groupRank = k =>
  k[0] === "E"
    ? +k.slice(1) * 4
    : k === ALLYEAR
    ? 1e9
    : k === "?"
      ? -1e9
      : k[0] === "Y"
        ? +k.slice(1) * 4 - 0.5
        : k[0] === "M"
          ? +k.slice(1, 5) * 12 + +k.slice(6, 8)
          : +k.slice(0, 4) * 4 + SI[k.slice(4)];
const groupTitle = k =>
  k[0] === "E"
    ? `${k.slice(1)}〜${+k.slice(1) + 4}年`
    : k === "*"
    ? "すべて"
    : k[0] === "S"
      ? k.length > 1
        ? esc(k.slice(1))
        : "シリーズなし"
      : k[0] === "M"
        ? `${k.slice(1, 5)}年 ${+k.slice(6, 8)}月`
        : state.grp === "year" && k[0] === "Y"
          ? `${k.slice(1)}年`
          : k === ALLYEAR
    ? "通年"
    : k === "?"
      ? "時期不明"
      : k[0] === "Y"
        ? `${k.slice(1)}年`
        : `${k.slice(0, 4)}年 <span class="sea ${SEASON_CLS[k.slice(4)] || ""}">${k.slice(4)}</span><small>${["1〜3月", "4〜6月", "7〜9月", "10〜12月"][SI[k.slice(4)]]}</small>`;
/* 見出しを押すと折りたたむ。開閉は端末に覚えておく */
const collapsed = new Set(ls.get("adb.v3.col") || []);
const saveCol = () => ls.set("adb.v3.col", [...collapsed]);
const gHead = (key, title, count) => {
  const c = collapsed.has(key);
  /* 見出しの行のどこを押しても開け閉めできる（右の件数も含めてボタン） */
  return `<h2 class="ghd"><button type="button" class="gtog" data-gtog="${esc(key)}" aria-expanded="${!c}"><span class="chev">${FOLD_IC}</span>${title}<span class="gcnt">${count}</span></button></h2>`;
};
const GALL_OPEN_IC =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m7 9 5-5 5 5"/><path d="m7 15 5 5 5-5"/></svg>';
const GALL_CLOSE_IC =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m7 4 5 5 5-5"/><path d="m7 20 5-5 5 5"/></svg>';
const bulkBtns = keys => {
  if (keys.length <= 1) return "";
  const allClosed = keys.every(k => collapsed.has(k));
  return `<span class="gbulk" data-keys="${esc(JSON.stringify(keys))}" data-all="${allClosed ? "closed" : keys.every(k => !collapsed.has(k)) ? "open" : ""}"></span>`;
};
/* ツールバー右端の「表示」メニュー（今の表示のアイコン＋▾）。中にグリッド／リストと、見出しのすべて開く／閉じる。
   描いた中身の印（viewTog の .vtog、bulkBtns の .gbulk）から作り、.fbar-r（なければ .fbar の末尾）に置く。選ぶと描き直して閉じる */
const VM_CHECK = '<svg class="vm-ck" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
function vmenuPlace(body) {
  const vt = /<span class="vtog" data-attr="([^"]+)" data-cur="([^"]+)"><\/span>/.exec(body);
  const gb = /<span class="gbulk" data-keys="([^"]*)" data-all="([^"]*)"><\/span>/.exec(body);
  if (vt) body = body.replace(vt[0], "");
  if (gb) body = body.replace(gb[0], "");
  if (!vt && !gb) return body;
  const row = (attrs, lab, on) => `<button type="button" class="vm-row${on ? " on" : ""}" role="menuitemradio" aria-checked="${!!on}" ${attrs}><span>${lab}</span>${on ? VM_CHECK : ""}</button>`;
  let menu = "";
  if (vt) {
    const [, a, cur] = vt;
    menu += `<p class="vm-h">表示</p>${row(`${a}="grid"`, "グリッド", cur === "grid")}${row(`${a}="list"`, "リスト", cur === "list")}`;
  }
  if (gb) {
    const [, keys, all] = gb;
    menu += `<p class="vm-h">見出し</p>${row(`data-gall="open" data-keys="${keys}"`, "すべて開く", all === "open")}${row(`data-gall="close" data-keys="${keys}"`, "すべて閉じる", all === "closed")}`;
  }
  const ic = vt ? VIEW_IC[vt[2] === "grid" ? "grid" : "list"] : GALL_CLOSE_IC;
  const html = `<span class="vmenu-w"><button type="button" class="u-btn fb vm-b" data-vmenu="1" aria-haspopup="menu" aria-expanded="false" aria-label="表示" title="表示">${ic}<span class="vm-cv" aria-hidden="true">▾</span></button><span class="vmenu" role="menu" aria-label="表示" hidden>${menu}</span></span>`;
  const fr = body.indexOf('<span class="fbar-r">');
  if (fr >= 0) {
    const pos = fr + '<span class="fbar-r">'.length;
    return body.slice(0, pos) + html + body.slice(pos);
  }
  const fi = body.indexOf('<div class="fbar');
  const fe = fi >= 0 ? body.indexOf("</div>", fi) : -1;
  return fe >= 0 ? body.slice(0, fe) + `<span class="fbar-r">${html}</span>` + body.slice(fe) : body;
}
/* 「表示」メニューを開く・閉じる（外を押したら閉じる。Escでも閉じる） */
const vmenuClose = () =>
  document.querySelectorAll(".vmenu:not([hidden])").forEach(m => {
    m.hidden = true;
    m.previousElementSibling?.setAttribute("aria-expanded", "false");
  });
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-vmenu]");
  if (!b) {
    if (!(e.target.closest && e.target.closest(".vmenu"))) vmenuClose();
    return;
  }
  const m = b.nextElementSibling;
  const open = m.hidden;
  vmenuClose();
  m.hidden = !open;
  b.setAttribute("aria-expanded", String(open));
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape") vmenuClose();
});
/* 一覧の中身（見出しごと・シリーズをまとめる）は browse.js の groupedHtml */
/* シリーズの画面（xser）に並ぶ作品のid（画面と同じ古い順）。xser でなければ null */
function xserAllIds() {
  if (!(state.xser && state.series.length && state.mode !== "w" && state.mode !== "yt")) return null;
  return serPageList(state.series[0]).map(i => i.id);
}
let loaded = false;
/* 検索欄は作り直さない（作り直すと入力中の文字・日本語変換・カーソルが壊れるため） */
/* 絞り込みのパネルを「絞り込み」ボタンのすぐ下に置く。高さは固定して、項目を切り替えても下が見切れないように
   （下に十分な空きがないときは上に寄せる） */
function placeFsh() {
  const sh = document.querySelector(".fsh");
  if (!sh) return;
  const b = document.querySelector(".fsh-b");
  if (!b) return;
  const r = b.getBoundingClientRect();
  let top = Math.max(6, r.bottom + 6);
  if (IS_PC()) {
    const want = 560;
    if (innerHeight - 16 - top < 360) top = Math.max(minTop, innerHeight - 16 - want);
    sh.style.top = top + "px";
    sh.style.left = Math.max(8, Math.min(r.left, innerWidth - sh.offsetWidth - 8)) + "px";
    sh.style.maxHeight = "none";
    sh.style.height = Math.min(want, innerHeight - 16 - top) + "px";
  } else {
    /* スマホ：幅いっぱい、下メニューの上まで */
    sh.style.removeProperty("left");
    const nav = document.querySelector(".tbwrap");
    const nr = nav && nav.getBoundingClientRect();
    const bottom = nr && nr.height ? nr.top - 20 : innerHeight - 20;
    if (bottom - top < 360) top = Math.max(minTop, bottom - 360);
    sh.style.top = top + "px";
    sh.style.height = "";
    /* 長くなりすぎないように、画面の6割くらいまで */
    sh.style.maxHeight = Math.min(bottom - top, Math.round(innerHeight * 0.6)) + "px";
  }
}
addEventListener("resize", () => placeFsh());
/* 一覧を描き直すとき、もう表示している画像はそのまま使い回す（作り直すと読み直しのあいだ一瞬消えて、画像がちらつくため。
   同期などで何も操作していないときに描き直されても、見た目が変わらないように） */
function setMain(html) {
  const main = $("#main");
  const pool = new Map();
  main.querySelectorAll("img[src]").forEach(el => el.complete && el.naturalWidth && (pool.get(el.src) || pool.set(el.src, []).get(el.src)).push(el));
  setMainHtml(main, html);
  if (pool.size)
    main.querySelectorAll("img[src]").forEach(el => {
      const l = pool.get(el.src);
      const i = l ? l.findIndex(o => o.className === el.className && !o.isConnected) : -1;
      if (i >= 0) el.replaceWith(l.splice(i, 1)[0]);
    });
}
function setMainHtml(main, html) {
  if (keepSearchBox(main, html)) return;
  /* スマホで絞り込みシートを開いたまま選んだときは、シートの中だけ描き直す（後ろの一覧まで作り直すと画面が揺れるため。PCは後ろの一覧が見えるのでそのまま更新） */
  const fb = main.querySelector("#fshBox");
  if (!IS_PC() && fb && fb.firstElementChild && html.includes('<div id="fshBox"><div class="fsh-scrim"')) {
    const t = document.createElement("template");
    t.innerHTML = html;
    const nb = t.content.querySelector("#fshBox");
    if (nb) {
      const sc = fb.querySelector(".fsh-body")?.scrollTop || 0;
      fb.innerHTML = nb.innerHTML;
      const b = fb.querySelector(".fsh-body");
      if (b) b.scrollTop = sc;
      /* 上の「絞り込み 数」のボタン・条件ラベル・件数だけ合わせる */
      const ow = main.querySelector(".fwrap"),
        nw = t.content.querySelector(".fwrap");
      if (ow && nw) {
        main.querySelector(".fsum")?.remove();
        const ns = t.content.querySelector(".fsum");
        ow.outerHTML = nw.outerHTML + (ns ? ns.outerHTML : "");
      }
      const oc = main.querySelector(".count .cnt"),
        nc = t.content.querySelector(".count .cnt");
      if (oc && nc) oc.innerHTML = nc.innerHTML;
      placeFsh();
      return;
    }
  }
  /* 上の道具の行（検索窓）は残して、下の一覧（#results）だけ入れかえる（検索中に入力欄が作り直されて、続けて打てなくなるのを防ぐ）。
     道具の行の前にある大きな文字のタブ（.gtabs）も道具の行と一緒に扱う */
  const m = /^(\s*<div class="gtabs[^"]*"[\s\S]*?<\/div>)?\s*<div class="ftools">[\s\S]*?<\/div>/.exec(html);
  const box = main.querySelector(":scope > .ftools");
  const res = main.querySelector(":scope > #results");
  if (m && box && res) {
    const nid = (/id="([^"]+)"/.exec(m[0].slice((m[1] || "").length)) || [])[1];
    const cur = box.querySelector("input");
    if (cur && cur.id === nid) {
      res.innerHTML = html.slice(m.index + m[0].length);
      return;
    }
  }
  main.innerHTML = m ? m[0] + `<div id="results">${html.slice(m.index + m[0].length)}</div>` : html;
}
/* シリーズをまたいで見る表示（xser）に入る前の一覧の状態（絞り込み・並び順・見出しの開閉・スクロール位置） */
let xserBack = null;
/* シリーズの絞り込みを外したら、入る前の一覧の状態に戻す */
function restoreXser() {
  const b = xserBack;
  xserBack = null;
  state.xser = false;
  if (!b || b.mode !== state.mode) return;
  Object.assign(state, b.st);
  collapsed.clear();
  b.col.forEach(k => collapsed.add(k));
  saveCol();
  xserY = b.y;
  xserId = b.id || "";
}
let xserY = null,
  xserId = "";
/* シリーズをまたいで見る表示（xser）をやめる（左メニューなどを押したとき）。入る前の一覧の状態に戻す。やめたら true */
function leaveXser() {
  if (!state.xser) return false;
  state.series = [];
  restoreXser();
  xserY = null;
  xserId = "";
  return true;
}
let mainStale = false;
function render() {
  /* 配信サイトは配信URLから決める（前の形で入れた配信サイトも、URLにそろえる） */
  items.forEach(vodSync);
  /* シリーズの絞り込みを外したら、ジャンルをまたぐ表示（アニメ・ドラマのラベルも）も終わり */
  if (state.xser && !state.series.length) restoreXser();
  const yt = state.mode === "yt";
  /* YouTubeは「すべて」をなくし、投稿者ごとのタブだけ。今の投稿者がいなければ先頭にする */
  const al = ytAuthors();
  /* YouTubeは最初「すべて」。投稿者は絞り込みで選ぶ（消えた投稿者が選ばれたままなら「すべて」に戻す） */
  if (yst.author !== "すべて" && !al.includes(yst.author)) yst.author = "すべて";
  rememberNav();
  renderSidebar();
  renderBnav();
  document.documentElement.classList.toggle("fshopen", state.mode === "yt" ? yst.fp === "all" : state.mode === "sr" || state.mode === "mu" ? lui.fp === "all" : state.fOpen === "all");
  if (!loaded) return;
  /* 作品の詳細を開いている間は、後ろの一覧は描き直さず、閉じたときに描く（PCでは後ろが見えていて、話のチェックのたびに画面全体がちらつくため） */
  if (openId && $("#sheetIn")) return void (mainStale = true);
  mainStale = false;
  /* 登録済みのアニメの AniList の点数・リスト数（1週間に1回。新しく登録した作品の分はすぐ） */
  if (typeof alStatsRefresh === "function" && isSynced()) setTimeout(() => alStatsRefresh(), 0);
  const y = U.lockY ?? scrollY;
  const mainEl = $("#main");
  const prevH = mainEl ? mainEl.offsetHeight : 0;
  if (mainEl && prevH && xserY == null && U.lockY === null) mainEl.style.minHeight = prevH + "px";
  let body = yt ? renderYt() : state.mode === "w" ? renderWeek() : state.mode === "nx" ? renderNext() : state.mode === "sr" ? (state.xser ? renderList() : renderSeries()) : state.mode === "mu" ? renderSongs() : state.mode === "tl" ? renderTimeline() : state.mode === "set" ? renderSettings() : renderList();
  setMain(libHeadPlace(vmenuPlace(body)));
  fdFit();
  navResync();
  if (xserY != null) {
    const ty = xserY,
      tid = xserId;
    xserY = null;
    xserId = "";
    scrollTo(0, ty);
    requestAnimationFrame(() => {
      const card = tid && document.querySelector(`#main [data-id="${CSS.escape(tid)}"]`);
      if (card) {
        const r = card.getBoundingClientRect();
        const want = Math.max(0, scrollY + r.top - (innerHeight - r.height) / 2);
        scrollTo(0, want);
      } else scrollTo(0, ty);
    });
  } else if (U.lockY === null) {
    const seq = ++renderSeq;
    scrollTo(0, y);
    requestAnimationFrame(() => {
      if (seq === renderSeq && U.lockY === null) scrollTo(0, y);
      if (mainEl && mainEl.style.minHeight) mainEl.style.minHeight = "";
    });
  } else if (mainEl && mainEl.style.minHeight) mainEl.style.minHeight = "";
  placeFsh();
  if (typeof markStuck === "function") markStuck();
  saveUI();
}
/* 画面の切り替え：左メニュー（番組表・アニメ…）を選ぶ。絞り込みとシリーズは外す */
/* 絞り込みはメニューごとに別々に覚える（アニメの条件はアニメだけ。メニューを移っても引き継がない） */
const FKEEP = ["sf", "era", "cour", "series", "type", "vod", "slot", "missOnly", "missKey", "sub"];
const FEMPTY = { sf: [], era: [], cour: [], series: [], type: [], vod: "", slot: "", missOnly: false, missKey: "", sub: "all" };
function setMode(m) {
  if (state.mode === m) return;
  Object.assign(lui, { q: "", qOpen: false, fp: "", fSub: "" });
  if (!state.xser && !["w", "nx", "yt", "sr", "mu", "tl", "set"].includes(state.mode)) state.fm[state.mode] = Object.fromEntries(FKEEP.map(k => [k, state[k]]));
  const saved = state.fm[m] || {};
  Object.assign(state, FEMPTY, Object.fromEntries(FKEEP.filter(k => k in saved).map(k => [k, Array.isArray(saved[k]) ? [...saved[k]] : saved[k]])));
  state.mode = m;
  state.wday = "";
  state.xser = false;
  state.fOpen = "";
  state.fSub = "";
  state.qOpen = false;
  state.q = "";
  if (m === "tl") tlJump = true;
  if (!["w", "nx", "yt", "sr", "mu", "tl", "set"].includes(m)) {
    if (m === "m" || m === "s") state.type = [];
    state.limit = 200;
  }
  /* 開いた画面と、ジャンルごとの絞り込み（fm）を端末に覚える（開き直したときに同じ画面・条件で出るように） */
  saveUI();
}
/* 画面を変えて先頭から表示 */
let renderSeq = 0;
const go = () => {
  render();
  renderSeq++;
  scrollTo(0, 0);
};
/* 画面（メニュー・上のタブ）を切り替えるとき：中身をふわっと入れかえる（View Transitions。使えないブラウザ・動きを減らす設定では今までどおり） */
/* シリーズの作品一覧を開く（アニメ・ドラマ・映画・バラエティをまたいで出す）。g＝番組表・YouTubeから開いたときに使うメニュー */
function showSeries(name, g) {
  const prevY = U.lockY ?? scrollY,
    prevId = openId || "",
    from = state.xser && xserBack ? xserBack.from : state.mode;
  close();
  /* コレクションのシリーズから開いたときはコレクションのまま。ほかの画面からはライブラリへ */
  if (!["a", "d", "m", "s", "sr"].includes(state.mode)) setMode(g === "d" ? "d" : "a");
  if (!state.xser)
    xserBack = { from, mode: state.mode, st: Object.fromEntries([...FKEEP, "sort", "limit"].map(k => [k, Array.isArray(state[k]) ? [...state[k]] : state[k]])), col: [...collapsed], y: prevY, id: prevId };
  Object.assign(state, { series: [name], xser: true, sf: [], era: [], cour: [], type: [], vod: "", slot: "", missOnly: false, missKey: "", sub: "all", limit: 200 });
  go();
}

/* ===== 押したあと画面が動く（上のほうへ飛ぶ）のを防ぐ =====
   一覧を描き直すとき（見出しの開閉・シリーズを開く・すべて開く／閉じるなど）、押したものが画面の同じ位置に残るようにする。
   iPhone の Safari は描き直したときに位置を合わせてくれないので、ここで合わせる */
const ancKey = el => {
  const a = [...el.attributes].filter(x => x.name.startsWith("data-") && x.name !== "data-iv");
  return a.length ? "#main " + el.tagName.toLowerCase() + a.map(x => `[${x.name}="${CSS.escape(x.value)}"]`).join("") : "";
};
let anc = null;
/* ほかの「押したとき」の処理より先に覚える（window で先に受ける） */
addEventListener(
  "click",
  e => {
    const el = e.target.closest && e.target.closest("#main button, #main a, #main [data-id]");
    const k = el && ancKey(el);
    anc = k ? { k, top: el.getBoundingClientRect().top, t: Date.now() } : null;
  },
  true,
);
const ancFix = a => {
  if (U.lockY !== null) return;
  /* 同じ印のものが隠れた場所（スマホで隠している PC の表など）にもあるので、見えているものを使う */
  const el = [...document.querySelectorAll(a.k)].find(e => e.getClientRects().length);
  if (!el) return;
  const d = el.getBoundingClientRect().top - a.top;
  if (Math.abs(d) > 1) scrollTo(0, Math.max(0, scrollY + d));
};
const _renderA = render;
render = function (...x) {
  const a = anc && Date.now() - anc.t < 1500 ? anc : null;
  const r = _renderA.apply(this, x);
  if (a) {
    ancFix(a);
    requestAnimationFrame(() => ancFix(a));
  }
  return r;
};
