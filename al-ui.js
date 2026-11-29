/* ===================== AniList の画面：作品の追加画面の「AniListから探す」・登録済みの作品の「AniListで確認」・番組表の「新作・続編のお知らせ」 =====================
   取り出しは anilist.js（AL）。ここは画面と、作品データへの当てはめだけ。
   AniList から入れる項目：タイトル・放送形態・開始日・放送時間・放送クール・画像・公式サイト・配信サイト（Netflix とそのURLだけ）・シリーズ
   ドラマ・映画・バラエティは同じ画面で TMDB（tmdb.js・TM）から。入れる項目は放送時間・NetflixのURLのかわりに放送局 */

/* ---------- 共通：AniList の値 → アプリの値 ---------- */
const AL_FMT = { TV: "TV", TV_SHORT: "TV（ショート）", MOVIE: "映画", SPECIAL: "TV SP", OVA: "OVA", ONA: "配信", MUSIC: "MV" };
const AL_MEDIA = { TV: "tv", TV_SHORT: "tv", MOVIE: "movie", SPECIAL: "sp", OVA: "ova", ONA: "stream" };
const AL_SEASON = { WINTER: "冬", SPRING: "春", SUMMER: "夏", FALL: "秋" };
const alTitle = m => (m.title && (m.title.native || m.title.romaji || m.title.english)) || "";
const alYmd = d => (d && d.year ? `${d.year}-${String(d.month || 1).padStart(2, "0")}-${String(d.day || 1).padStart(2, "0")}` : "");
/* いつから：放送中／2027年1月〜／2027年〜／未定 */
function alWhen(m) {
  if (m.status === "RELEASING") return "放送中";
  const s = m.startDate || {};
  if (m.status === "FINISHED") return s.year ? `${s.year}年${s.month ? s.month + "月" : ""} 放送済` : "放送済";
  if (s.year && s.month) return `${s.year}年${s.month}月${s.day ? s.day + "日" : ""}〜`;
  if (m.season && m.seasonYear) return `${m.seasonYear}年${AL_SEASON[m.season]}〜`;
  return s.year ? `${s.year}年〜` : "放送日未定";
}
const alSub = m => [AL_FMT[m.format] || m.format, m.seasonYear ? `${m.seasonYear}年${AL_SEASON[m.season] || ""}` : m.startDate?.year ? `${m.startDate.year}年` : "", m.episodes ? `全${m.episodes}話` : ""].filter(Boolean).join("・");
/* 開始から終了までのクール（2クール以上もまとめて。わからなければ最初のクールだけ） */
function alCours(from, to, first) {
  const a = first || courOfDate(from);
  if (!a) return [];
  const ci = c => +c.slice(0, 4) * 4 + SEASONS.indexOf(c.slice(4));
  const b = courOfDate(to);
  const n = b && ci(b) >= ci(a) ? Math.min(ci(b) - ci(a), 7) : 0;
  return Array.from({ length: n + 1 }, (_, k) => {
    const v = ci(a) + k;
    return `${Math.floor(v / 4)}${SEASONS[v % 4]}`;
  });
}
/* 登録済みの作品から、この AniList の作品に合うシリーズを探す（つながりのある作品のシリーズ → タイトルにシリーズ名が入っている） */
function alGuessSeries(m) {
  const ids = new Set((m.relations?.edges || []).map(e => e.node.id));
  const hit = items.find(i => i.series && i.al && ids.has(i.al));
  if (hit) return hit.series;
  const names = alNames(m);
  const rel = (m.relations?.edges || []).filter(e => e.node.type === "ANIME").flatMap(e => alNames(e.node));
  const it = items.find(i => i.series && i.k === "a" && rel.some(n => alSame(n, alNorm(i.t))));
  if (it) return it.series;
  return M("series").find(s => alNorm(s).length >= 3 && names.some(n => n.includes(alNorm(s)))) || "";
}
/* AniList のくわしい情報 → アプリの値（入れる項目だけ） */
function alToForm(m) {
  const media = AL_MEDIA[m.format] || "tv";
  const sch = (m.airingSchedule?.nodes || []).filter(x => x.episode && x.airingAt).sort((a, b) => a.episode - b.episode);
  const first = sch[0] && jst(Math.floor(sch[0].airingAt / 60));
  /* 放送予定が1話からそろっていないとき（最初の数話がまとめて放送された・長い作品は最近の分だけ）は、開始日は AniList の開始日 */
  const from = first && sch[0].episode === 1 ? first.day : alYmd(m.startDate) || (first ? first.day : "");
  const weekly = media === "tv" || media === "stream";
  const time = weekly && first ? first.hm : "";
  const lastS = sch[sch.length - 1] && jst(Math.floor(sch[sch.length - 1].airingAt / 60));
  const to = m.status === "FINISHED" || (m.episodes && sch.length >= m.episodes) ? (lastS ? lastS.day : alYmd(m.endDate)) : "";
  const links = m.externalLinks || [];
  const off = links.find(l => l.site === "Official Site" && (l.language === "Japanese" || !l.language)) || links.find(l => l.site === "Official Site");
  const nf = links.find(l => l.site === "Netflix");
  return {
    t: alTitle(m),
    media,
    from,
    time,
    /* 最初のクールは AniList の季節（9月末に先行放送した秋アニメなどを「夏」にしないため） */
    cours: weekly ? alCours(from, to, m.season && m.seasonYear ? `${m.seasonYear}${AL_SEASON[m.season]}` : "") : [],
    url: off ? off.url : "",
    netflix: !!nf,
    vurl: nf ? nf.url : "",
    series: alGuessSeries(m),
    cover: m.coverImage?.large || m.coverImage?.medium || "",
  };
}
/* 画像を AniList から取って保存（貼り付けと同じ流れで縮小） */
async function alSaveCover(id, url) {
  if (!url || typeof setImage !== "function") return;
  try {
    const b = await AL.image(url);
    await setImage(id, new File([b], "cover.jpg", { type: b.type || "image/jpeg" }));
  } catch (e) {
    toast("画像は取得できませんでした（あとで貼り付けてください）");
  }
}
/* 検索結果の1行（追加画面・AniListで確認 で共通） */
const alResHtml = (res, attr) =>
  res.length
    ? `<div class="alx-res">${res
        .map(
          m => `<button type="button" class="alx-it" ${attr}="${m.id}"><span class="alx-im">${m.coverImage?.medium ? `<img src="${esc(m.coverImage.medium)}" alt="" loading="lazy" onerror="this.remove()">` : ""}</span>
        <span class="alx-tx"><b>${esc(alTitle(m))}</b>${m.title?.romaji && m.title.romaji !== alTitle(m) ? `<small>${esc(m.title.romaji)}</small>` : ""}<small class="alx-meta">${esc(alSub(m))}</small></span></button>`,
        )
        .join("")}</div>`
    : `<p class="alx-msg">見つかりませんでした。別の書き方（ローマ字・略さない名前など）でお試しください</p>`;
const AL_ERR = "AniListにつながりませんでした。少し時間をおいてお試しください";

/* ---------- 取り出し元：アニメは AniList、ドラマ・映画・バラエティは TMDB（tmdb.js）。画面は同じものを使う ---------- */
const TM_ERR = "TMDBにつながりませんでした。少し時間をおいてお試しください";
const TM_NOKEY = "TMDBから探すには、設定の「TMDB APIキー」を入れてください";
/* TMDB の放送局名（英語）→ 放送局の選択肢 */
const TM_NET = { "Fuji TV": "フジテレビ", "Fuji Television": "フジテレビ", "Nippon TV": "日本テレビ", NTV: "日本テレビ", "TV Asahi": "テレビ朝日", TBS: "TBS", "TBS Television": "TBS", "TV Tokyo": "テレビ東京", "Tokyo MX": "TOKYO MX", "TOKYO MX": "TOKYO MX", NHK: "NHK", "NHK General": "NHK", "NHK G": "NHK", "NHK BS": "NHK", "NHK BS Premium": "NHK", "NHK BS4K": "NHK", "NHK E": "NHK" };
function tmGuessSeries(m) {
  const names = alNames(m);
  return M("series").find(s => alNorm(s).length >= 2 && names.some(n => n.includes(alNorm(s)))) || "";
}
/* TMDB のくわしい情報 → アプリの値（alToForm と同じ形） */
function tmToForm(m) {
  const media = m.type === "movie" ? "movie" : "tv";
  const from = alYmd(m.startDate);
  const to = m.status === "FINISHED" ? alYmd(m.endDate) : "";
  const st = M("stations");
  const stations = [...new Set((m.networks || []).map(n => TM_NET[n] || n).filter(n => st.includes(n)))];
  const netflix = (m.providers || []).includes("Netflix");
  return { t: alTitle(m), media, from, time: "", cours: media === "tv" ? alCours(from, to) : [], url: m.homepage || "", netflix, vurl: "", stations, series: tmGuessSeries(m), cover: m.coverImage?.large || m.coverImage?.medium || "" };
}
const SRC = {
  al: { name: "AniList", api: () => AL, toForm: m => alToForm(m), idKey: "al", err: AL_ERR, ph: "AniListでアニメを検索（例：フリーレン）" },
  tm: { name: "TMDB", api: () => TM, toForm: m => tmToForm(m), idKey: "tm", err: TM_ERR, ph: "TMDBで作品を検索（例：アンナチュラル）" },
};
const srcOfK = k => (k === "a" ? "al" : "tm");
/* 登録済みの作品の確認先：アニメは AniList。AniList とつないでおらず TMDB とつないでいるアニメは TMDB */
const alSrcOf = it => (it.k === "a" && !it.al && it.tm ? "tm" : srcOfK(it.k));
/* アニメだけ、AniList ⇔ TMDB を切り替えられる（AniList にない作品用） */
const SWAP = { al: "tm", tm: "al" };
const srcErr = (e, S) => (e && e.noKey ? e.message || TM_NOKEY : S.err);
/* 検索結果の番号：AniList は数字、TMDB は「tv:123」 */
const alPid = v => (/^\d+$/.test(v) ? +v : v);

/* ---------- 作品の追加画面：AniList から探す ---------- */
let alS = { q: "", busy: "", res: null, err: "", got: null, src: "" };
const alReset = () => (alS = { q: "", busy: "", res: null, err: "", got: null, src: "" });
/* 追加画面で探す先（アニメは切り替えたときだけ TMDB） */
const alFormSrc = () => (form.k === "a" && alS.src ? alS.src : srcOfK(form.k));
/* アニメの検索結果の下：「TMDBで探す」／「AniListで探す」 */
const alSwapBtn = (cur, attr, verb) => `<button type="button" class="u-btn sm" ${attr}>${SRC[SWAP[cur]].name}で${verb}</button>`;
function alBoxHtml() {
  if (!form || form.id || form.only) return "";
  const S = SRC[alFormSrc()];
  const g = alS.got;
  if (g)
    return `<div class="alx done" id="alBox"><div class="alx-ok"><span class="alx-im">${g.cover ? `<img src="${esc(g.cover)}" alt="">` : ""}</span><span class="alx-tx"><b>${S.name}から入力しました</b><small>${esc(g.sum)}</small><small>違うところは下で直せます${form.al?.cover ? "。画像は「追加する」で一緒に保存します" : ""}</small></span><button type="button" class="u-btn sm txt" data-alclear>やめる</button></div></div>`;
  const swap = form.k === "a" ? `<div class="alx-swap">${alSwapBtn(S.idKey, "data-alswap", "探す")}</div>` : "";
  if (S.idKey === "tm" && !TM.hasKey()) return `<div class="alx" id="alBox"><p class="alx-msg">${TM_NOKEY}</p>${swap}</div>`;
  return `<div class="alx" id="alBox"><div class="alx-row"><input id="alQ" class="u-input" type="search" enterkeyhint="search" autocomplete="off" placeholder="${S.ph}" value="${esc(alS.q)}"><button type="button" class="u-btn sm pri" data-alsearch>${alS.busy === "q" ? "検索中…" : "検索"}</button></div>
    ${alS.busy === "p" ? `<p class="alx-msg">作品の情報を取得しています…</p>` : ""}${alS.err ? `<p class="alx-msg err">${esc(alS.err)}</p>` : ""}${alS.busy || !alS.res ? "" : alResHtml(alS.res, "data-alpick")}${alS.busy || !(alS.res || alS.err) ? "" : swap}</div>`;
}
function alRedrawBox() {
  const b = $("#alBox");
  if (!b) return;
  const t = document.createElement("template");
  t.innerHTML = alBoxHtml();
  b.replaceWith(t.content.firstElementChild || "");
}
async function alSearch() {
  const q = ($("#alQ")?.value || "").trim();
  if (!q || alS.busy) return;
  readForm();
  Object.assign(alS, { q, busy: "q", err: "", res: null });
  alRedrawBox();
  const S = SRC[alFormSrc()];
  try {
    alS.res = await S.api().search(q);
  } catch (e) {
    alS.err = srcErr(e, S);
  }
  alS.busy = "";
  alRedrawBox();
}
/* 作品を選んだ：くわしい情報を取って、編集画面に入れる。extra＝お知らせから開いたときのシリーズなど */
async function alPick(id, extra = {}) {
  if (alS.busy) return;
  if (form) readForm();
  Object.assign(alS, { busy: "p", err: "" });
  alRedrawBox();
  const S = SRC[alFormSrc()];
  try {
    const m = await S.api().detail(id);
    if (!form) return;
    const v = S.toForm(m);
    const sites = v.netflix ? ["Netflix"] : [];
    Object.assign(form, {
      t: v.t,
      k: S.idKey === "al" ? "a" : form.k,
      media: v.media,
      from: v.from,
      time: v.time,
      cours: v.cours,
      url: v.url,
      vods: v.media === "stream" ? [] : sites,
      plat: v.media === "stream" ? sites : [],
      vurl: v.vurl,
      series: v.series || extra.series || form.series || "",
      al: { id: m.id, cover: v.cover, src: S.idKey },
    });
    if (v.stations && v.stations.length) form.stations = v.stations;
    form.noF = (form.noF || []).filter(k => !(k === "url" && v.url));
    alS.got = { cover: m.coverImage?.medium || "", sum: alGotSum(v) };
  } catch (e) {
    alS.err = e && e.noKey ? srcErr(e, S) : "作品の情報を取得できませんでした。少し時間をおいてお試しください";
  }
  alS.busy = "";
  if (form) redrawForm();
}
const alGotSum = v =>
  [v.from && "開始日", v.time && "放送時間", v.stations?.length && "放送局", v.cours.length && "放送クール", v.url && "公式サイト", v.netflix && "Netflix", v.series && "シリーズ", v.cover && "画像"].filter(Boolean).join("・") || "タイトル・放送形態";
/* 追加したあと：画像を保存する */
function alAfterAdd(id, al) {
  if (al.cover) alSaveCover(id, al.cover);
}
const AL_FORM_ACTIONS = [
  ["[data-alsearch]", () => alSearch()],
  ["[data-alpick]", el => alPick(alPid(el.dataset.alpick))],
  [
    "[data-alswap]",
    () => {
      /* 探す先を切り替えて、入っている言葉で探し直す */
      readForm();
      const q = ($("#alQ")?.value || "").trim() || alS.q || form.t || "";
      Object.assign(alS, { src: SWAP[alFormSrc()], res: null, err: "", q });
      alRedrawBox();
      if (q && (alS.src !== "tm" || TM.hasKey())) alSearch();
    },
  ],
  [
    "[data-alclear]",
    () => {
      /* 入れた値を消して、空の追加画面に戻す */
      const k = form.k;
      openForm(null);
      form.k = k;
      alReset();
      redrawForm();
    },
  ],
];
function onAlClick(e) {
  if (!$("#alBox") && !e.target.closest("[data-alnote],[data-alcheck],.alsheet,#alLayer")) return false;
  return runActions(AL_FORM_ACTIONS, e) || runActions(AL_NOTE_ACTIONS, e) || runActions(AL_CHK_ACTIONS, e);
}
/* SERIES の行・たたむ行（押せる div）：Enter・スペースでも押せる */
document.addEventListener("keydown", e => {
  if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches('.serit[role="button"],.sersub[role="button"]')) {
    e.preventDefault();
    e.target.click();
  }
});
document.addEventListener(
  "keydown",
  e => {
    /* 確認画面を開いているときの Esc は確認画面だけ閉じる（下の詳細は開いたまま） */
    if (e.key === "Escape" && alC && !e.isComposing && !$("#pkPop,#ddPop")) {
      e.preventDefault();
      e.stopPropagation();
      return alChkBack();
    }
    const id = e.target && e.target.id;
    if ((id === "alQ" || id === "alCQ") && e.key === "Enter" && !(typeof imeEnter === "function" ? imeEnter(e) : e.isComposing || e.keyCode === 229)) {
      e.preventDefault();
      e.stopPropagation();
      if (id === "alQ") alSearch();
      else alChkSearch();
    }
  },
  true,
);

/* ---------- 登録済みの作品：AniListで確認 ----------
   作品の詳細の「AniListで確認」から。AniList の作品とつないで（未接続ならタイトルで探す）、今の値と AniList の値を並べる。
   チェックを付けた項目は更新しない。最初から付いているのは、入力済み・「なし」で、AniList と違う項目（空の項目は付けない＝入れる） */
let alC = null; // { id, step: "busy"|"pick"|"cmp", q, res, m, v, rows, msg, err }
const alDay = d => (d ? d.replace(/-/g, "/") : "");
const alSites = (media, it) => {
  const m = mediaOf(it);
  return media === "stream" ? m.plat : m.vods;
};
/* 比べる項目：[キー, 名前, 今の値（表示）, AniList の値（表示）, 「なし」のキー] */
function alRowsOf(it, v, S = SRC.al) {
  const nf = k => (it.noF || []).includes(k);
  const cm = mediaOf(it);
  const site = cm.media === "stream" ? "plat" : "vods";
  const has = alSites(cm.media, it);
  const rows = [
    ["t", "タイトル", it.t, v.t],
    ["media", "放送形態", MEDIA_LAB[cm.media] || "", MEDIA_LAB[v.media] || ""],
    ["from", "開始日", alDay(it.from), alDay(v.from)],
    ["time", "放送時間", it.time || "", noSched(v.media) ? "" : v.time, "time"],
    ["st", "放送局", (it.stations || []).join("・"), noSched(v.media) ? "" : (v.stations || []).join("・"), "st"],
    ["cours", "放送クール", coursOf(it).map(courLabel).join("・"), v.cours.map(courLabel).join("・"), "cours"],
    ["url", "公式サイト", it.url || "", v.url, "url"],
    ["vod", "配信サイト", has.join("・"), v.netflix ? (has.includes("Netflix") ? has.join("・") : [...has, "Netflix"].join("・")) : "", site],
    ["vurl", "NetflixのURL", it.vurl || "", v.vurl, "vurl"],
    ["series", "シリーズ", it.series || "", v.series, "ser"],
    ["img", "画像", it.img ? "あり" : "", v.cover ? (it.img ? `${S.name}の画像に差し替え` : `${S.name}の画像`) : ""],
  ];
  return rows
    .filter(([, , , nv]) => nv)
    .map(([k, lab, cur, nv, n]) => {
      const none = !!n && nf(n) && !cur;
      const same = k !== "img" && String(cur) === String(nv);
      /* 空なら入れる。入力済み・「なし」で違うものは、最初は「更新しない」 */
      return { k, lab, cur: none ? "なし" : cur, nv, n, same, skip: !same && (none || !!cur) };
    });
}
/* URLは「https://」を外して1行で（長い分は…） */
const alIsUrl = r => r.k === "url" || r.k === "vurl";
const alShow = (r, v) => (alIsUrl(r) && v !== "なし" ? String(v || "").replace(/^https?:\/\/(www\.)?/, "") : v);
function alChkHtml() {
  const it = items.find(x => x.id === alC.id);
  if (!it) return "";
  const S = SRC[alC.src],
    N = S.name;
  let body = "";
  if (alC.step === "busy") body = `<p class="alx-msg">${esc(alC.msg || `${N}で探しています…`)}</p>`;
  else if (alC.step === "pick")
    body = `<p class="aln-note">${N}の作品を選んでください</p>
      <div class="alx-row"><input id="alCQ" class="u-input" type="search" enterkeyhint="search" autocomplete="off" value="${esc(alC.q)}" aria-label="${N}で探す"><button type="button" class="u-btn sm pri" data-alc="search">検索</button></div>
      ${alC.res ? alResHtml(alC.res, "data-alcpick") : ""}${it.k === "a" ? `<div class="ffoot">${alSwapBtn(alC.src, 'data-alc="swap"', "確認")}</div>` : ""}`;
  else if (alC.step === "cmp") {
    const diff = alC.rows.filter(r => !r.same),
      same = alC.rows.filter(r => r.same);
    const m = alC.m;
    body = `<div class="alc-hit"><span class="alx-im">${m.coverImage?.medium ? `<img src="${esc(m.coverImage.medium)}" alt="" onerror="this.remove()">` : ""}</span><span class="alx-tx"><small>${N}の作品</small><b>${esc(alTitle(m))}</b><small class="alx-meta">${esc(alSub(m))}</small></span><button type="button" class="u-btn sm txt" data-alc="other">違う作品</button></div>
      ${
        diff.length
          ? `<div class="alc-tbl"><div class="alc-hd"><span>項目</span><span>今</span><span>${N}</span><span>更新する</span></div>${diff
              .map(
                r => `<label class="alc-r${r.skip ? " skip" : ""}"><span class="alc-k">${esc(r.lab)}</span><span class="alc-c${r.cur ? "" : " none"}${alIsUrl(r) ? " u" : ""}">${esc(alShow(r, r.cur) || "未入力")}</span><span class="alc-n${alIsUrl(r) ? " u" : ""}">${esc(alShow(r, r.nv))}</span><span class="alc-x"><input type="checkbox" data-alcskip="${r.k}" ${r.skip ? "" : "checked"} aria-label="${esc(r.lab)}を更新する"></span></label>`,
              )
              .join("")}</div>`
          : `<p class="alx-msg">${N}と違う項目はありません</p>`
      }
      ${same.length ? `<p class="alc-same">同じ：${same.map(r => esc(r.lab)).join("・")}</p>` : ""}`;
  }
  const n = alC.step === "cmp" ? alC.rows.filter(r => !r.same && !r.skip).length : 0;
  /* つないでいる作品と違う作品を選んだときは、更新する項目がなくても「つなぎ直す」を押せるように */
  const cur = it[S.idKey],
    relink = alC.step === "cmp" && !!cur && String(cur) !== String(alC.m.id);
  return `<div class="scrim alc-scrim" data-alc="back"></div><div class="sheet alchk" role="dialog" aria-modal="true" aria-label="${N}で確認"><div class="wrap">
    <div class="hdrow"><h3><small>${esc(it.t)}</small>${N}で確認</h3><button class="u-btn icon sm soft close" type="button" data-alc="back" aria-label="戻る">✕</button></div>
    ${alC.err ? `<p class="alx-msg err">${esc(alC.err)}</p>` : ""}${body}
    ${alC.step === "cmp" ? `<div class="ffoot"><button type="button" class="u-btn" data-alc="back">キャンセル</button><button type="button" class="u-btn pri primary" data-alc="apply"${n || !cur || relink ? "" : " disabled"}>${n ? `${n}項目を更新する` : relink ? "つなぎ直す" : cur ? "更新なし" : "つなぐだけ"}</button></div>` : ""}</div></div>`;
}
/* 確認画面は詳細とは別の場所（#alLayer）に出して、詳細の上に重ねる（閉じると詳細がそのまま残る） */
function alChkDraw() {
  if (!alC) return;
  let l = $("#alLayer");
  if (!l) {
    l = document.createElement("div");
    l.id = "alLayer";
    $("#layer").after(l);
  }
  const sh = l.querySelector(".sheet"),
    y = sh ? sh.scrollTop : 0;
  const q = $("#alCQ"),
    keep = q && document.activeElement === q;
  l.innerHTML = alChkHtml();
  const sh2 = l.querySelector(".sheet");
  if (sh2 && y) sh2.scrollTop = y;
  if (keep && $("#alCQ")) $("#alCQ").focus({ preventScroll: true });
}
/* 確認画面だけ閉じる。詳細が開いていなければ開く */
function alChkBack() {
  const id = alC && alC.id;
  alC = null;
  $("#alLayer")?.replaceChildren();
  if (id && (openId !== id || !$("#layer .sheet"))) openDetail(id);
}
async function alChkOpen(id, src) {
  const it = items.find(x => x.id === id);
  if (!it) return;
  const S = SRC[src || alSrcOf(it)];
  alC = { id, step: "busy", q: it.t, src: S.idKey };
  alChkDraw();
  if (it[S.idKey]) return alChkLoad(it[S.idKey]);
  try {
    const res = await S.api().search(it.t);
    if (!alC || alC.id !== id) return;
    /* 同じタイトル（括弧・記号の違いは無視）で、開始年も合うものが1つだけなら、それに決める */
    const n = alNorm(it.t),
      y = yearOf(it);
    const ok = res.filter(m => alNames(m).includes(n) && (!y || !m.startDate?.year || m.startDate.year === y));
    if (ok.length === 1) return alChkLoad(ok[0].id);
    Object.assign(alC, { step: "pick", res });
  } catch (e) {
    if (!alC || alC.id !== id) return;
    Object.assign(alC, { step: "pick", res: null, err: srcErr(e, S) });
  }
  alChkDraw();
}
async function alChkLoad(alId) {
  const c = alC;
  Object.assign(alC, { step: "busy", msg: "作品の情報を取得しています…", err: "" });
  alChkDraw();
  const S = SRC[alC.src];
  try {
    const m = await S.api().detail(alId);
    if (alC !== c) return;
    const it = items.find(x => x.id === alC.id);
    if (!it) return alChkBack();
    const v = S.toForm(m);
    Object.assign(alC, { step: "cmp", m, v, rows: alRowsOf(it, v, S) });
  } catch (e) {
    if (alC !== c) return;
    Object.assign(alC, { step: "pick", err: e && e.noKey ? srcErr(e, S) : "作品の情報を取得できませんでした。少し時間をおいてお試しください" });
  }
  alChkDraw();
}
/* q を渡したときはそれで探す（「違う作品」から開いたときは、まだ検索欄が画面にないため） */
async function alChkSearch(q0) {
  const q = (q0 ?? $("#alCQ")?.value ?? "").trim();
  if (!q) return alChkDraw();
  const S = SRC[alC.src];
  Object.assign(alC, { q, step: "busy", msg: `${S.name}で探しています…`, err: "" });
  alChkDraw();
  const c = alC;
  try {
    c.res = await S.api().search(q);
  } catch (e) {
    c.err = srcErr(e, S);
  }
  if (alC !== c) return;
  alC.step = "pick";
  alChkDraw();
}
/* 更新する：チェックを付けた違う項目だけ書きかえ、AniList の作品番号を持つ */
async function alChkApply() {
  const it = items.find(x => x.id === alC.id);
  if (!it) return;
  const v = alC.v,
    on = new Set(alC.rows.filter(r => !r.same && !r.skip).map(r => r.k));
  const S = SRC[alC.src];
  const patch = { [S.idKey]: alC.m.id };
  const cm = mediaOf(it);
  const media = on.has("media") ? v.media : cm.media;
  if (on.has("t")) patch.t = v.t;
  if (on.has("media")) {
    patch.media = v.media;
    /* 配信 ⇔ ほかの形態に変えたときは、配信サイトの入れ物（plat・vods）も移す */
    if ((v.media === "stream") !== (cm.media === "stream")) {
      const l = alSites(cm.media, it);
      patch.plat = v.media === "stream" ? l : [];
      patch.vods = v.media === "stream" ? [] : l;
    }
    if (noSched(v.media)) Object.assign(patch, { time: "", cours: [] });
  }
  if (on.has("from")) patch.from = v.from;
  if (on.has("time")) patch.time = v.time;
  if (on.has("st")) patch.stations = v.stations;
  if (on.has("cours")) patch.cours = v.cours;
  if (on.has("url")) patch.url = v.url;
  if (on.has("vurl")) patch.vurl = v.vurl;
  if (on.has("series")) patch.series = v.series;
  if (on.has("vod")) {
    const key = media === "stream" ? "plat" : "vods";
    const base = patch[key] || alSites(media, it);
    patch[key] = base.includes("Netflix") ? base : [...base, "Netflix"];
  }
  /* 入れた項目の「なし」は外す */
  const offN = alC.rows.filter(r => on.has(r.k) && r.n).map(r => r.n);
  if (offN.length) patch.noF = (it.noF || []).filter(k => !offN.includes(k));
  /* 曜日：開始日・放送時間・放送形態を変えたら決め直す（作品の編集と同じ考え方） */
  if (on.has("from") || on.has("time") || on.has("media")) {
    const from = patch.from ?? it.from,
      noT = (patch.noF || it.noF || []).includes("time");
    patch.dow = noSched(media) || noT || !from ? -1 : dowOfDate(from);
  }
  const id = it.id,
    cover = on.has("img") ? v.cover : "";
  alChkBack();
  const relink = !!it[S.idKey] && String(it[S.idKey]) !== String(patch[S.idKey]);
  await saveTitle(id, patch, on.size ? `${S.name}から${on.size}項目を更新しました` : relink ? `${S.name}の作品をつなぎ直しました` : `${S.name}とつなぎました`);
  if (cover) alSaveCover(id, cover);
}
const AL_CHK_ACTIONS = [
  /* data-alcheck="al"：AniList で開く（SERIES の「AniListで確認」。TMDB とつないだアニメでも AniList） */
  ["[data-alcheck]", el => alChkOpen(openId, el.dataset.alcheck === "al" ? "al" : "")],
  ["[data-alcpick]", el => alChkLoad(alPid(el.dataset.alcpick))],
  ['[data-alc="search"]', () => alChkSearch()],
  [
    '[data-alc="other"]',
    () => {
      const it = items.find(x => x.id === alC.id);
      Object.assign(alC, { step: "pick", res: null, err: "" });
      alChkSearch(alC.q || (it && it.t) || "");
    },
  ],
  ['[data-alc="apply"]', () => alChkApply()],
  [
    '[data-alc="swap"]',
    () => {
      /* アニメ：AniList ⇔ TMDB を切り替えて、同じ言葉で探し直す */
      const q = ($("#alCQ")?.value || "").trim() || alC.q;
      Object.assign(alC, { src: SWAP[alC.src], res: null, err: "" });
      if (alC.src === "tm" && !TM.hasKey()) {
        alC.err = TM_NOKEY;
        return alChkDraw();
      }
      alChkSearch(q);
    },
  ],
  ['[data-alc="back"]', () => alChkBack()],
];
document.addEventListener("change", e => {
  const k = e.target && e.target.dataset && e.target.dataset.alcskip;
  if (!k || !alC || !alC.rows) return;
  const r = alC.rows.find(x => x.k === k);
  /* チェックを付けた項目だけ更新する（skip＝チェックなし） */
  if (r) r.skip = !e.target.checked;
  alChkDraw();
});

/* ---------- 番組表：新作・続編のお知らせ ----------
   今のクール・次のクール・それより先に決まっている新作のうち、登録済みのアニメにつながるもの（続編・外伝・リメイクなど）。
   1日1回だけ取りに行き、この端末に控える。「表示しない」にしたものは設定（master.alHide）に保存して、どの端末でも出さない */
const K_AL = "entame.al.feed.v1";
const AL_REL = { PREQUEL: "続編", PARENT: "派生作品", SIDE_STORY: "関連作品", ALTERNATIVE: "別バージョン" };
let alFeed = (ls.get(K_AL) || null),
  alFeedBusy = false;
/* 名前を比べる形にそろえる（「第2期」なども残す。完全一致・前方一致で見る） */
/* 括弧・記号も外して比べる（【推しの子】と「推しの子」を同じに） */
const alNorm = t => norm(t).replace(/[【】「」『』()（）\[\]＜＞〈〉《》<>:：/／.,，．'"’”]/g, "");
const alNames = m => [m.title?.native, m.title?.romaji, m.title?.english, ...(m.synonyms || [])].filter(Boolean).map(alNorm).filter(Boolean);
const alSame = (a, b) => !!a && !!b && (a === b || (Math.min(a.length, b.length) >= 4 && (a.startsWith(b) || b.startsWith(a))));
/* 控えに残す分だけにする（端末の容量を使いすぎないように） */
const alSlim = m => ({
  id: m.id,
  title: m.title,
  synonyms: (m.synonyms || []).slice(0, 6),
  format: m.format,
  status: m.status,
  episodes: m.episodes,
  season: m.season,
  seasonYear: m.seasonYear,
  startDate: m.startDate,
  coverImage: { medium: m.coverImage?.medium || "" },
  relations: { edges: (m.relations?.edges || []).filter(e => e.node.type === "ANIME" && AL_REL[e.relationType]).map(e => ({ relationType: e.relationType, node: { id: e.node.id, type: e.node.type, title: e.node.title, synonyms: (e.node.synonyms || []).slice(0, 6) } })) },
});
async function alRefresh(force) {
  if (alFeedBusy || typeof AL === "undefined") return;
  if (!force && alFeed && Date.now() - alFeed.at < 12 * 3600e3) return;
  alFeedBusy = true;
  try {
    const l = await AL.upcoming();
    alFeed = { at: Date.now(), list: l.filter(m => m.format !== "MUSIC").map(alSlim) };
    ls.set(K_AL, alFeed);
  } catch (e) {
    console.warn("AniList", e);
  }
  alFeedBusy = false;
  if (state.mode === "w" && $("#clock")) $("#clock").innerHTML = weekTopHtml();
  if ($(".alsheet")) alOpenNotes();
}
/* お知らせの中身：[{ m, base: 登録済みの作品, why }] */
/* 計算した結果を覚えておき、お知らせ・アニメのタイトルとAniListの番号・表示しない設定が変わったときだけ計算し直す
   （番組表を描き直すたびに数百件の新作と全作品のタイトルを比べ直して重くなっていたため） */
let alNotesMemo = null;
function alNotes() {
  if (!alFeed) return [];
  const key = [alFeed, items.filter(i => i.k === "a").map(i => `${i.id}\t${i.al || ""}\t${i.t}`).join("\n"), (master.alHide || []).join(",")];
  if (alNotesMemo && alNotesMemo.key.every((v, i) => v === key[i])) return alNotesMemo.out;
  const out = alNotesCalc();
  alNotesMemo = { key, out };
  return out;
}
function alNotesCalc() {
  const hide = new Set(master.alHide || []);
  const anime = items.filter(i => i.k === "a");
  const have = new Set(anime.map(i => i.al).filter(Boolean));
  const own = anime.map(i => ({ i, n: alNorm(i.t) }));
  const out = [];
  alFeed.list.forEach(m => {
    if (hide.has(m.id) || have.has(m.id)) return;
    const mine = alNames(m);
    /* すでに登録してある（同じタイトル） */
    if (own.some(o => mine.includes(o.n))) return;
    let hit = null;
    for (const e of m.relations.edges) {
      const ns = alNames(e.node);
      const o = own.find(o => o.i.al === e.node.id || ns.some(n => alSame(n, o.n)));
      if (o) {
        hit = { base: o.i, why: AL_REL[e.relationType] };
        break;
      }
    }
    /* つながりが未登録の新作：タイトルが登録済みの作品名で始まる */
    if (!hit) {
      const o = own.find(o => o.n.length >= 4 && mine.some(n => n !== o.n && n.includes(o.n)));
      if (o) hit = { base: o.i, why: "関連作品" };
    }
    if (hit) out.push({ m, ...hit });
  });
  const rank = m => (m.status === "RELEASING" ? 0 : 1);
  const key = m => alYmd(m.startDate) || (m.seasonYear ? `${m.seasonYear}-${String(["WINTER", "SPRING", "SUMMER", "FALL"].indexOf(m.season) * 3 + 1).padStart(2, "0")}-01` : "9999");
  return out.sort((a, b) => rank(a.m) - rank(b.m) || (key(a.m) < key(b.m) ? -1 : key(a.m) > key(b.m) ? 1 : 0));
}
/* 番組表の上：お知らせがあるときだけ小さな札を出す */
function alNoteBtn() {
  const n = alNotes().length;
  if (!n) return "";
  return `<button type="button" class="wt-al" data-alnote="open"><span class="wt-l">新作・続編</span><b>${n}<small>件</small></b><span class="wt-go">見る ›</span></button>`;
}
function alNoteRow(x) {
  const m = x.m;
  return `<div class="aln" data-alid="${m.id}"><span class="alx-im">${m.coverImage?.medium ? `<img src="${esc(m.coverImage.medium)}" alt="" loading="lazy" onerror="this.remove()">` : ""}</span>
    <div class="aln-tx"><span class="aln-tags"><span class="aln-when${m.status === "RELEASING" ? " now" : ""}">${esc(alWhen(m))}</span>${m.format ? `<span class="aln-fmt">${esc(AL_FMT[m.format] || m.format)}</span>` : ""}</span>
      <b>${esc(alTitle(m))}</b><small>「${esc(x.base.t)}」の${esc(x.why)}</small>
      <span class="aln-btns"><button type="button" class="u-btn sm pri" data-alnote="add">登録する</button><button type="button" class="u-btn sm txt" data-alnote="hide">表示しない</button></span></div></div>`;
}
function alOpenNotes() {
  const l = alNotes();
  const body = l.length ? l.map(alNoteRow).join("") : `<p class="alx-msg">登録済みのアニメにつながる新作は、今のところありません</p>`;
  const at = alFeed ? fmtAt(alFeed.at) : "";
  $("#layer").innerHTML =
    `<div class="scrim" data-close></div><div class="sheet alsheet" role="dialog" aria-modal="true" aria-label="新作・続編のお知らせ"><div class="wrap">
    <div class="hdrow"><h3>新作・続編のお知らせ</h3><button class="u-btn icon sm soft close" type="button" data-close aria-label="閉じる">✕</button></div>
    <p class="aln-note">今のクール・次のクール・発表済みの新作から、登録済みのアニメにつながるものを出しています（AniListの情報・${esc(at)}に確認）</p>
    <div class="aln-list">${body}</div></div></div>`;
}
const AL_NOTE_ACTIONS = [
  ['[data-alnote="open"]', () => alOpenNotes()],
  [
    '[data-alnote="add"]',
    el => {
      const id = +el.closest("[data-alid]").dataset.alid;
      const x = alNotes().find(n => n.m.id === id);
      close();
      openForm(null);
      form.k = "a";
      alReset();
      redrawForm();
      alPick(id, { series: x && x.base.series });
    },
  ],
  [
    '[data-alnote="hide"]',
    el => {
      const id = +el.closest("[data-alid]").dataset.alid;
      master.alHide = [...new Set([...(master.alHide || []), id])];
      saveMaster();
      el.closest(".aln").remove();
      if (!document.querySelector(".aln")) alOpenNotes();
      if (state.mode === "w" && $("#clock")) $("#clock").innerHTML = weekTopHtml();
      toast("このお知らせを表示しないようにしました");
    },
  ],
];

/* ---------- 作品詳細：SERIES（アプリのシリーズ＋AniListのつながり） ----------
   開いた作品の AniList のつながり（直接つながっているアニメ）を放送順に並べ、
   アプリに登録済みの作品は、開いた作品と同じシリーズが付いているかを1作品ずつ見る。
   つながりは作品を開いたときに AniList から読み、アプリを開いている間だけ覚える（保存はしない） */
const AL_REL_LAB = { PREQUEL: "前の作品", SEQUEL: "続編", PARENT: "本編", SIDE_STORY: "外伝", ALTERNATIVE: "別バージョン", SPIN_OFF: "スピンオフ", SUMMARY: "総集編", COMPILATION: "総集編" };
const alRelCache = new Map(); // AniList の作品番号 → { cur, list } / "busy" / "err"
async function alRelLoad(id) {
  if (alRelCache.has(id)) return;
  alRelCache.set(id, "busy");
  try {
    alRelCache.set(id, await AL.rels(id));
  } catch (e) {
    console.warn("AniList", e);
    alRelCache.set(id, "err");
  }
  const it = openId && items.find(x => x.id === openId);
  if (it && it.al === id) refreshSheet();
}
/* AniList の作品 → アプリに登録済みのアニメ（作品番号が同じ → 番号のない作品はタイトルが同じ） */
function alOwnOf(n) {
  const anime = items.filter(i => i.k === "a");
  const byId = anime.find(i => i.al === n.id);
  if (byId) return byId;
  const ns = alNames(n);
  return anime.find(i => !i.al && ns.includes(alNorm(i.t))) || null;
}
const alKeyOf = n => alYmd(n.startDate) || (n.seasonYear ? `${n.seasonYear}-00-00` : "9999");
/* ---------- 作品の詳細の SERIES ----------
   同じシリーズのアプリの作品を放送順に並べる。押すとその作品の詳細へ。
   開いているときだけ「AniListのつながり」のトグルを出し、オンにすると AniList でつながっている未登録の作品を、AniList の日付で間に入れる
   （押すと AniList の情報で新規登録の画面へ。「非表示」は番組表の「新作・続編のお知らせ」の「表示しない」と同じ設定 master.alHide で、
   どの作品の詳細にもお知らせにも出さない。前に作品ごとに入れた alHide も見る）。
   たたむ・トグルの状態はこの端末で覚え、作品をまたいで同じ */
const K_SERUI = "entame.ser.ui.v1";
let serUI = Object.assign({ fold: false, al: false }, ls.get(K_SERUI) || {});
const saveSerUI = () => ls.set(K_SERUI, serUI);
/* 並びのキー（YYYY-MM-DD。月日が分からなければ 00、日付がなければ最後） */
const serKeyOf = i => {
  const f = String(i.from || "").slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(f) ? f : yearOf(i) ? `${yearOf(i)}-00-00` : "9999";
};
/* 時期：TV・配信はクール（2クール以上は「2023年秋〜2024年冬」）、それ以外は年月 */
function serWhen(i) {
  const cs = coursOf(i).filter(c => /^\d{4}/.test(c));
  if (cs.length) return cs.length > 1 ? `${courLabel(cs[0])}〜${courLabel(cs[cs.length - 1])}` : courLabel(cs[0]);
  const m = /^(\d{4})-(\d{2})/.exec(i.from || "");
  return m ? `${+m[1]}年${+m[2]}月` : "";
}
function seriesCardHtml(it) {
  const ser = it.series || "";
  const fold = serUI.fold;
  /* アプリの作品（同じシリーズ。シリーズがなければこの作品だけ） */
  const mine = ser ? items.filter(i => i.series === ser) : [];
  if (!mine.some(i => i.id === it.id)) mine.push(it);
  /* 見出し・編集はほかのカードと同じ。作品の一覧は前と同じ形の行（.sersub）でたたむ */
  const head = `<div class="ich"><span class="ilamp series">SERIES</span><button type="button" class="u-btn sm iedit" data-jump="fSeries" aria-label="シリーズを編集">編集</button></div><div class="tk-ser">${
    ser ? `<b class="sern">${esc(ser)}</b>` : `<span class="tk-chip miss">シリーズ 未登録</span><button type="button" class="tk-yb" data-cardgo="fSeries">シリーズを登録</button>`
  }</div><div class="sersub" role="button" tabindex="0" data-serfold="1" aria-expanded="${!fold}"><span>${ser ? "シリーズの作品" : "この作品"}</span><small>${mine.length}作品</small>${
    fold ? "" : `<span class="vtog vtx" role="group" aria-label="AniListのつながり"><button type="button" data-sertog="0" aria-pressed="${!serUI.al}">アプリ</button><button type="button" data-sertog="1" aria-pressed="${serUI.al}">AniList</button></span>`
  }${FOLD_IC}</div>`;
  if (fold) return `<div class="icard iser">${head}</div>`;
  const rows = mine.map(i => ({ key: serKeyOf(i), html: serAppRow(i, it) }));
  /* AniList のつながり（未登録だけ。非表示にしたものは出さない） */
  let msg = "",
    alN = 0;
  if (serUI.al) {
    if (!it.al) msg = `<p class="sermsg">AniListとまだつながっていません<button type="button" class="serbtn" data-alcheck="al">AniListで確認</button></p>`;
    else {
      const r = alRelCache.get(it.al);
      if (!r) alRelLoad(it.al);
      if (!r || r === "busy") msg = `<p class="sermsg">AniListから読み込み中…</p>`;
      else if (r === "err") msg = `<p class="sermsg">AniListから読み込めませんでした<button type="button" class="serbtn" data-alrelre="1">もう一度</button></p>`;
      else {
        const hide = new Set([...(master.alHide || []), ...(it.alHide || [])]);
        r.list
          .filter(n => AL_REL_LAB[n.rel] && !alOwnOf(n))
          .forEach(n => {
            if (hide.has(n.id)) return;
            alN++;
            rows.push({ key: alKeyOf(n), html: serAlRow(n) });
          });
        if (!alN) msg = `<p class="sermsg">AniListにある関連作品は、すべて登録済みです</p>`;
      }
    }
  }
  rows.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  return `<div class="icard iser">${head}${msg}<div class="sertl">${rows.map(x => x.html).join("")}</div></div>`;
}
/* アプリの作品の行（押すとその作品の詳細。開いている作品は「この作品」） */
function serAppRow(i, it) {
  const cur = i.id === it.id;
  const sub = [MEDIA_LAB[mediaOf(i).media] || "", serWhen(i)].filter(Boolean).join("・");
  const im = posterTag(i, "s", "serimi");
  return `<div class="serit${cur ? " cur" : " has"}"${cur ? "" : ` role="button" tabindex="0" data-relopen="${esc(i.id)}"`}><span class="serim">${im}</span><span class="sertx"><b class="jbr">${jbr(i.t)}</b><small>${esc(sub)}</small></span><span class="serr">${cur ? `<span class="sertag cur">この作品</span>` : stPill(i)}</span></div>`;
}
/* AniList の未登録の作品の行（押すと新規登録の画面。「非表示」でこの作品の詳細には出さない） */
function serAlRow(n) {
  const yr = n.seasonYear || n.startDate?.year;
  const sub = [AL_FMT[n.format] || n.format, yr ? `${yr}年` : "", AL_REL_LAB[n.rel] || ""].filter(Boolean).join("・");
  const im = n.coverImage?.medium ? `<img src="${esc(n.coverImage.medium)}" alt="" loading="lazy" onerror="this.remove()">` : "";
  return `<div class="serit al" role="button" tabindex="0" data-alreladd="${n.id}"><span class="serim">${im}</span><span class="sertx"><b class="jbr">${jbr(alTitle(n))}</b><small>${esc(sub)}</small></span><span class="serr"><span class="sertag">未登録</span><button type="button" class="serbtn" data-alhide="${n.id}" data-altitle="${esc(alTitle(n))}">非表示</button></span></div>`;
}
