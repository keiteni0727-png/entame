/* ===================== シリーズ・主題歌（メニューの「コレクション」） ===================== */

/* ---------- 共通：並び順・グループ（端末に覚える）と検索の文字 ---------- */
const lst = Object.assign(
  { sr: { kind: "all", cat: "all", g: "all", prog: "all", sort: "count", grp: "none" }, mu: { t: "all", dl: "all", k: "all", grp: "ar", ord: "old" } },
  ls.get("adb.v3.lists") || {},
);
lst.sr = Object.assign({ kind: "all", cat: "all", g: "all", prog: "all", sort: "count", grp: "none" }, lst.sr);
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

