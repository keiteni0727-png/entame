/* ===================== シリーズ・主題歌（メニューの「コレクション」） ===================== */

/* ---------- 共通：並び順・グループ（端末に覚える）と検索の文字 ---------- */
const lst = Object.assign(
  { sr: { kind: "all", cat: "all", g: "all", prog: "all", sort: "count", grp: "none" }, mu: { t: "all", dl: "all", k: "all", grp: "ar", ord: "old" } },
  ls.get("adb.v3.lists") || {},
);
lst.sr = Object.assign({ kind: "all", cat: "all", g: "all", prog: "all", sort: "count", grp: "none", view: "list" }, lst.sr);
lst.mu = Object.assign({ t: "all", dl: "all", k: "all", grp: "ar", ord: "old" }, lst.mu);
const lui = { q: "", qOpen: false, fp: "", fSub: "" }; // 端末に覚えない
const saveLists = () => ls.set("adb.v3.lists", { sr: lst.sr, mu: lst.mu });
/* 上の部分（タブ・絞り込み・検索の箱）と一覧は browse.js の renderSeries・renderSongs */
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
/* シリーズの画面（コレクションのシリーズ・作品の詳細のシリーズ名から開く）：
   上にシリーズ名・作品数・視聴済み・進み具合、中にシリーズの作品を古い順の年表（TV・映画などの札・時期・ステータス。押すと作品の詳細）、下にそのシリーズの主題歌 */
const serPageList = name => items.filter(i => i.series === name).sort((a, b) => (serKeyOf(a) < serKeyOf(b) ? -1 : serKeyOf(a) > serKeyOf(b) ? 1 : 0));
function seriesPageHtml(name) {
  const l = serPageList(name);
  const c = s => l.filter(i => i.s === s).length;
  const d = c("視聴済み"),
    pct = l.length ? Math.round((d / l.length) * 100) : 0;
  const rows = l.map(i => serAppRow(i, {}).replace(/data-relopen=/, "data-id=")).join("");
  const TO = t => (MU_TYPES.indexOf(t) + 9) % 9;
  const songs = songRows()
    .filter(r => r.it.series === name)
    .sort((a, b) => serKeyOf(a.it).localeCompare(serKeyOf(b.it)) || TO(a.type) - TO(b.type) || a.a - b.a)
    .map(r => muRow(r, `${esc(r.ar || "アーティスト未入力")}・${esc(r.it.t)}`))
    .join("");
  const meta = [`${l.length}作品`, `視聴済み ${d}`, c("視聴中") ? `視聴中 ${c("視聴中")}` : ""].filter(Boolean).join("・");
  return `<div class="srx"><button type="button" class="u-btn sm srx-back" data-srback="1">← 戻る</button>
    <div class="srx-hd"><h2 class="srx-t">${esc(name)}</h2><p class="srx-m">${meta}</p><span class="srx-bar" aria-label="視聴済み ${pct}%"><i style="width:${pct}%"></i></span></div>
    <section class="srx-sec"><h3 class="muh">作品<small>古い順</small></h3>${l.length ? `<div class="sertl srx-tl">${rows}</div>` : `<p class="empty">このシリーズの作品はありません。</p>`}</section>
    ${songs ? `<section class="srx-sec"><h3 class="muh">主題歌<small>${songRows().filter(r => r.it.series === name).length}曲</small></h3><div class="mulist">${songs}</div></section>` : ""}</div>`;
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
/* ---------- 操作 ---------- */
const LIST_ACTIONS = [
  /* シリーズの画面の「戻る」：開く前の画面へ */
  [
    "[data-srback]",
    () => {
      const from = xserBack && xserBack.from;
      leaveXser();
      if (from && from !== state.mode) setMode(from);
      go();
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
    },
  ],
];

