/* ===================== AniList の画面：作品の追加画面の「AniListから探す」・登録済みの作品の「AniListで確認」・番組表の「新作・続編のお知らせ」 =====================
   取り出しは anilist.js（AL）。ここは画面と、作品データへの当てはめだけ。
   AniList から入れる項目：タイトル・放送形態・開始日・放送時間・放送クール・画像・公式サイト・配信サイト（Netflix とそのURLだけ）・シリーズ
   ドラマ・映画・バラエティは同じ画面で TMDB（tmdb.js・TM）から。入れる項目は放送時間・NetflixのURLのかわりに放送局 */

/* ---------- 共通：AniList の値 → アプリの値 ---------- */
/* 絞り込みのボタンの ▾ */
const FST_CHEV = '<svg class="fst-cv" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
const AL_FMT = { TV: "TV", TV_SHORT: "TV（ショート）", MOVIE: "映画", SPECIAL: "TV SP", OVA: "OVA", ONA: "配信", MUSIC: "MV" };
const AL_MEDIA = { TV: "tv", TV_SHORT: "tv", MOVIE: "movie", SPECIAL: "sp", OVA: "ova", ONA: "stream" };
const AL_SEASON = { WINTER: "冬", SPRING: "春", SUMMER: "夏", FALL: "秋" };
const alTitle = m => (m.title && (m.title.native || m.title.romaji || m.title.english)) || "";
const alYmd = d => (d && d.year ? `${d.year}-${String(d.month || 1).padStart(2, "0")}-${String(d.day || 1).padStart(2, "0")}` : "");
/* 作品に入れる日付：年月日がそろっているときだけ（「1月中」「2027年春」に1日・1月1日を入れて、違う曜日にしないため） */
const alYmdFull = d => (d && d.year && d.month && d.day ? alYmd(d) : "");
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
  const from = first && sch[0].episode === 1 ? first.day : alYmdFull(m.startDate) || (first ? first.day : "");
  const weekly = media === "tv" || media === "stream";
  const time = weekly && first ? first.hm : "";
  const lastS = sch[sch.length - 1] && jst(Math.floor(sch[sch.length - 1].airingAt / 60));
  const to = m.status === "FINISHED" || (m.episodes && sch.length >= m.episodes) ? (lastS ? lastS.day : alYmdFull(m.endDate)) : "";
  const links = m.externalLinks || [];
  const off = links.find(l => l.site === "Official Site" && (l.language === "Japanese" || !l.language)) || links.find(l => l.site === "Official Site");
  const nf = links.find(l => l.site === "Netflix");
  return {
    t: alTitle(m),
    media,
    from,
    time,
    /* 最初のクールは AniList の季節（9月末に先行放送した秋アニメなどを「夏」にしないため） */
    cours: weekly && courOn(media, from) ? alCours(from, to, m.season && m.seasonYear ? `${m.seasonYear}${AL_SEASON[m.season]}` : "") : [],
    url: off ? off.url : "",
    netflix: !!nf,
    vurl: nf ? nf.url : "",
    series: alGuessSeries(m),
    /* 保存する画像は一番大きいもの（詳細の大きなポスターでぼやけないように） */
    cover: m.coverImage?.extraLarge || m.coverImage?.large || m.coverImage?.medium || "",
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
  return `<div class="alx" id="alBox"><div class="alx-row"><input id="alQ" class="u-input" type="search" enterkeyhint="search" autocomplete="off" placeholder="作品名を入れる" aria-label="作品名" value="${esc(alS.q)}"><button type="button" class="u-btn sm pri" data-alsearch>${alS.busy === "q" ? "検索中…" : "検索"}</button></div><p class="alx-msg ad-src">${S.name}から探します</p>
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
  return runActions(AL_FORM_ACTIONS, e) || runActions(AL_REC_ACTIONS, e) || runActions(AL_NOTE_ACTIONS, e) || runActions(AL_CHK_ACTIONS, e);
}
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
    if ((id === "alQ" || id === "alCQ") && e.key === "Enter" && !imeEnter(e)) {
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
    ["time", "放送時間", it.time || "", hasAirT(v.media) ? v.time : "", "time"],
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
    <div class="hdrow"><h3><small>${esc(it.t)}</small>${N}で確認</h3><button class="u-btn icon close" type="button" data-alc="back" aria-label="戻る">✕</button></div>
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
    if (!hasAirT(v.media)) patch.time = "";
    if (!courOn(v.media, v.from)) patch.cours = [];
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
  /* 編集中に開いたときは、編集の欄にも同じ値を入れる（あとの「保存する」で前の値に戻さない） */
  const ed = form && form.full && form.id === id ? form : null;
  if (ed) readForm();
  alChkBack();
  const relink = !!it[S.idKey] && String(it[S.idKey]) !== String(patch[S.idKey]);
  const saving = saveTitle(id, patch, on.size ? `${S.name}から${on.size}項目を更新しました` : relink ? `${S.name}の作品をつなぎ直しました` : `${S.name}とつなぎました`);
  if (ed && form === ed) {
    Object.entries(patch).forEach(([k, v]) => k in form && (form[k] = Array.isArray(v) ? [...v] : v));
    redrawForm();
  }
  await saving;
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
   アニメは AniList、日本のドラマは TMDB（APIキーがあるときだけ）から、今日から半年以内に始まる作品と、開始日が未定のアニメを取る。
   おすすめの切り替えは3つ：「関連作品」＝登録済みの作品とつながる、まだ登録していない作品（これから始まるもの＋過去の作品。下の「関連作品」）、
   「今期の話題作」「名作」＝登録済みの作品とつながらない作品だけ。同じ作品が2つの一覧に出ないようにする。
   カード・小窓は3つとも同じ形（左上のシール・タイトル・つながり／話数／リスト数・札・時期）。
   つながりは、アニメは AniList のつながり、ドラマ（TMDB にはつながりがない）は同じ番組のシーズンか、登録済みのドラマのタイトルとの一致で見る。
   取りに行くのは12時間に1回で、この端末に控える。「表示しない」は設定（master.alHide）に保存して、どの端末でも出さない */
const K_AL = "entame.al.feed.v3";
const K_ALUI = "entame.al.ui.v1";
/* 新作の側から見たつながり → 登録済みの作品の側から見たつながり（SIDE_STORY はタイトルだけが似た作品にも使うので、種類なし） */
const AL_REL = { PREQUEL: "SEQUEL", PARENT: "SIDE_STORY", SIDE_STORY: "", ALTERNATIVE: "ALTERNATIVE" };
const AL_GENRE = { Action: "アクション", Adventure: "冒険", Comedy: "コメディ", Drama: "ドラマ", Ecchi: "お色気", Fantasy: "ファンタジー", Horror: "ホラー", "Mahou Shoujo": "魔法少女", Mecha: "ロボット", Music: "音楽", Mystery: "ミステリー", Psychological: "サイコ", Romance: "恋愛", "Sci-Fi": "SF", "Slice of Life": "日常", Sports: "スポーツ", Supernatural: "超常", Thriller: "サスペンス" };
/* AniList の配信サイトのリンク → 日本で見られる配信サイトの名前 */
const AL_SITE = { Netflix: "Netflix", "Amazon Prime Video": "Prime Video", "Disney Plus": "Disney+", Hulu: "Hulu", "U-NEXT": "U-NEXT", ABEMA: "ABEMA", "d Anime Store": "dアニメストア", "Bandai Channel": "バンダイチャンネル", Niconico: "ニコニコ", Lemino: "Lemino", FOD: "FOD", TVer: "TVer" };
try {
  ["entame.al.feed.v1", "entame.al.feed.v2"].forEach(k => localStorage.removeItem(k)); // 前の形の控え（v1＝クールごとに取っていたころ、v2＝点数・話数・リスト数がないころ）
} catch (e) {}
let alFeed = ls.get(K_AL) || null,
  alFeedBusy = false,
  alFeedFail = 0; // AniList につながらなかった時刻（10分は聞き直さない。番組表を描くたび・30秒ごとに問い合わせないように）
let alUI = Object.assign({ when: "all", recap: false }, ls.get(K_ALUI) || {}),
  alFold = new Map(); // 見出しを開いているか（"rel:up" → true。アプリを開いている間だけ覚える）
/* 名前を比べる形にそろえる（「第2期」なども残す。完全一致・前方一致で見る） */
/* 括弧・記号も外して比べる（【推しの子】と「推しの子」を同じに） */
const alNorm = t => norm(t).replace(/[【】「」『』()（）\[\]＜＞〈〉《》<>:：/／.,，．'"’”]/g, "");
const alNames = m => [m.title?.native, m.title?.romaji, m.title?.english, ...(m.synonyms || [])].filter(Boolean).map(alNorm).filter(Boolean);
const alSame = (a, b) => !!a && !!b && (a === b || (Math.min(a.length, b.length) >= 4 && (a.startsWith(b) || b.startsWith(a))));
/* 配信サイトのリンク → 日本の配信サイトの名前（3つまで） */
const alNets = m => [...new Set((m.externalLinks || []).filter(l => l.type === "STREAMING" && AL_SITE[l.site]).map(l => AL_SITE[l.site]))].slice(0, 3);
/* 控えに残す分だけにする（端末の容量を使いすぎないように） */
const alSlim = m => ({
  k: "a",
  id: m.id,
  title: m.title,
  synonyms: (m.synonyms || []).slice(0, 6),
  format: m.format,
  status: m.status,
  episodes: m.episodes,
  duration: m.duration,
  season: m.season,
  seasonYear: m.seasonYear,
  startDate: m.startDate,
  endDate: m.endDate,
  score: m.averageScore || 0,
  popularity: m.popularity || 0,
  cover: m.coverImage?.large || m.coverImage?.medium || "",
  genres: (m.genres || []).map(g => AL_GENRE[g]).filter(Boolean).slice(0, 3),
  nets: alNets(m),
  relations: { edges: (m.relations?.edges || []).filter(e => e.node.type === "ANIME" && e.relationType in AL_REL).map(e => ({ relationType: e.relationType, node: { id: e.node.id, type: e.node.type, title: e.node.title, synonyms: (e.node.synonyms || []).slice(0, 6) } })) },
});
const tmSlim = m => ({ k: "d", id: m.id, title: m.title, synonyms: (m.synonyms || []).slice(0, 3), format: "TV", startDate: m.startDate, cover: m.coverImage?.large || m.coverImage?.medium || "", genres: (m.genres || []).slice(0, 3) });
/* 日付（YYYY-MM-DD）の nか月後。月末は丸める */
const alAddM = (ymd, n) => {
  const [y, m, d] = ymd.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
};
/* 取る範囲：今日・3か月後（新作）・半年後（続編） */
const alRange = () => {
  const t = todayStr();
  return { t, t3: alAddM(t, 3), t6: alAddM(t, 6) };
};
const alNum = s => +s.replace(/-/g, "");
async function alRefresh(force) {
  if (alFeedBusy || typeof AL === "undefined" || (!force && Date.now() - alFeedFail < 10 * 60e3)) return;
  const tmOn = typeof TM !== "undefined" && TM.hasKey();
  if (!force && alFeed && alFeed.tmOn === tmOn && Date.now() - alFeed.at < 12 * 3600e3) return;
  alFeedBusy = true;
  aluTick();
  const r = alRange();
  let al = null,
    tm = null;
  try {
    /* AniList の範囲は「より後・より前」なので、昨日より後・半年後の翌日より前。air＝次の放送の日時（来クールの番組表の曜日・時刻） */
    const y = new Date(Date.parse(r.t) - 86400e3).toISOString().slice(0, 10);
    al = (await AL.upcoming(alNum(y), alNum(r.t6) + 1)).filter(m => m.format !== "MUSIC").map(m => ({ ...alSlim(m), air: (m.nextAiringEpisode && m.nextAiringEpisode.airingAt) || 0 }));
  } catch (e) {
    console.warn("AniList", e);
    alFeedFail = Date.now();
  }
  if (tmOn)
    try {
      /* 新しい番組と、前からある番組の新しいシーズン（続編） */
      const own = items.filter(i => i.k === "d" && /^tv:/.test(i.tm || "")).map(i => i.tm.split(":")[1]);
      tm = [...(await TM.upcoming(r.t, r.t6)), ...(await TM.newSeasons(r.t, r.t6, own))].map(tmSlim);
    } catch (e) {
      console.warn("TMDB", e);
    }
  if (al) {
    alFeed = { at: Date.now(), tmOn, al, tm: tm || [], nets: (alFeed && alFeed.nets) || {}, airV: 2 };
    ls.set(K_AL, alFeed);
  }
  alFeedBusy = false;
  aluTick();
  /* 来クール・おすすめを開いていれば描き直す（つながらなかったときも「もう一度」を出すため） */
  if ((al || !alFeed) && ((state.mode === "w" && wkx.cour === "next") || rcOn())) render();
  alNotesRedraw();
}
/* AniList につながらなかった（控えもない）ときの表示 */
const alFailing = () => !alFeed && !alFeedBusy && !!alFeedFail;
const alFailHtml = () => `<div class="al-fail" role="status"><p><b>AniListにつながりませんでした</b><small>電波の良いところで、もう一度ためしてください</small></p><button type="button" class="u-btn sm" data-alretry>もう一度</button></div>`;
/* 前の形の控え（放送の日時・ドラマの新しいシーズンがない）は読み直す */
if (alFeed && alFeed.airV !== 2) alFeed.at = 0;
/* 開始日の並びのキーと、入るタブ（YYYY-MM／未定は "tbd"）。範囲の外・今日より前に始まったものは null */
function alSlot(m, r) {
  const s = m.startDate || {};
  if (!s.year || !s.month) return { tab: "tbd", key: `${s.year || m.seasonYear || 9999}-${String((["WINTER", "SPRING", "SUMMER", "FALL"].indexOf(m.season) + 1) * 3 || 13).padStart(2, "0")}` };
  const ym = `${s.year}-${String(s.month).padStart(2, "0")}`;
  const day = s.day ? `${ym}-${String(s.day).padStart(2, "0")}` : "";
  if (day ? day < r.t || day > r.t6 : ym < r.t.slice(0, 7) || ym > r.t6.slice(0, 7)) return null;
  return { tab: ym, key: day || `${ym}-99`, day, near: day ? day <= r.t3 : ym <= r.t3.slice(0, 7) };
}
/* お知らせの中身：[{ m, k, tab, key, seq: { base: 登録済みの作品, why, tag } | null, own: 登録済み, r: 人気の順位（0〜1） }] */
/* 計算した結果を覚えておき、控え・作品のタイトルと番号・表示しない設定・日付が変わったときだけ計算し直す
   （番組表を描き直すたびに数百件の新作と全作品のタイトルを比べ直して重くならないように） */
let alNotesMemo = null;
function alNotes() {
  if (!alFeed || !alFeed.al) return [];
  const key = [alFeed, relVer, items.filter(i => i.k === "a" || i.k === "d").map(i => `${i.id}\t${i.k}\t${i.al || ""}\t${i.tm || ""}\t${i.t}\t${i.series || ""}`).join("\n"), (master.alHide || []).join(","), todayStr()];
  if (alNotesMemo && alNotesMemo.key.every((v, i) => v === key[i])) return alNotesMemo.out;
  const out = alNotesCalc();
  alNotesMemo = { key, out };
  return out;
}
function alNotesCalc() {
  const r = alRange();
  const hide = new Set((master.alHide || []).map(String));
  const own = k => items.filter(i => i.k === k).map(i => ({ i, n: alNorm(i.t) }));
  const anime = own("a"),
    drama = own("d");
  const haveAl = new Set(anime.map(o => o.i.al).filter(Boolean));
  const tmShow = v => String(v || "").split(":").slice(0, 2).join(":");
  /* ドラマが登録済みか：TMDB の番号で見る（「tv:123:2」はシーズンまで同じか、同じ番組で開始日が同じ）。
     番号のない登録済みの作品だけ、タイトルで見る（続編が前作と同じ名前でも、登録済みにしない） */
  const tmOwn = (m, mine) => {
    const id = String(m.id),
      sn = id.split(":")[2];
    const day = alYmd(m.startDate || {});
    if (items.some(i => i.tm && (sn ? String(i.tm) === id || (tmShow(i.tm) === tmShow(id) && !!day && i.from === day) : tmShow(i.tm) === id))) return true;
    const names = sn ? [alNorm(m.title.native)] : mine;
    return drama.some(o => !o.i.tm && names.includes(o.n));
  };
  const out = [];
  const add = (m, rank, seqOf, isOwn) => {
    if (hide.has(String(m.id))) return;
    const sl = alSlot(m, r);
    if (!sl) return;
    const seq = seqOf();
    out.push({ m, k: m.k, ...sl, seq, own: isOwn, r: rank });
  };
  const al = alFeed.al;
  al.forEach((m, n) => {
    const mine = alNames(m);
    const isOwn = haveAl.has(m.id) || anime.some(o => mine.includes(o.n));
    add(m, n / al.length, () => {
      for (const e of m.relations.edges) {
        const ns = alNames(e.node);
        const o = anime.find(o => o.i.al === e.node.id || ns.some(x => alSame(x, o.n)));
        if (o) return { base: o.i, rel: e.relationType };
      }
      /* つながりが未登録の新作：タイトルが登録済みの作品名で始まる */
      const o = anime.find(o => o.n.length >= 4 && mine.some(x => x !== o.n && x.includes(o.n)));
      return o ? { base: o.i, rel: "SIDE_STORY" } : null;
    }, isOwn);
  });
  const tm = alFeed.tm || [];
  tm.forEach((m, n) => {
    const mine = alNames(m);
    const isOwn = tmOwn(m, mine);
    add(m, n / tm.length, () => {
      /* 同じ番組の前のシーズンか、同じ名前の別の番組が登録済み */
      const prev = !isOwn && (drama.find(o => o.i.tm && tmShow(o.i.tm) === tmShow(m.id)) || drama.find(o => o.n && mine.includes(o.n)));
      if (prev) return { base: prev.i, rel: "PREQUEL" };
      /* ドラマ：シーズンの番号を外すと登録済みのタイトルになる（相棒 season25 → 相棒）か、登録済みのタイトルで始まる */
      const o = drama.find(o => o.n && mine.some(x => x !== o.n && (alNorm(TM.splitSeason(x).base) === o.n || (o.n.length >= 4 && x.startsWith(o.n)))));
      return o ? { base: o.i, rel: "PREQUEL" } : null;
    }, isOwn);
  });
  /* 札の呼び方は、おすすめの「関連作品」と同じ（控えたつながりが先、なければ新作の情報から） */
  const walk = relWalk();
  out.forEach(x => {
    const w = x.k === "a" && walk.get(x.m.id);
    if (w && !x.own) x.seq = { ...x.seq, base: w.base, rel: (x.seq && x.seq.rel) || "SIDE_STORY", tag: relTag(w.rel), why: relWhy(w) };
    else if (x.seq) Object.assign(x.seq, { tag: relTag(AL_REL[x.seq.rel]), why: relWhy({ rel: AL_REL[x.seq.rel] }) });
  });
  return out.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : a.r - b.r));
}
const AL_DOW = "日月火水木金土";
/* 開始日：12/5（金）〜／1月中／2027年春／未定。short＝ポスターの下の短い形（12/5・1月） */
function alStart(x, short) {
  if (x.grp) return relWhen(x);
  const s = x.m.startDate || {};
  if (x.tab === "tbd") return x.m.season && (x.m.seasonYear || s.year) ? `${x.m.seasonYear || s.year}年${AL_SEASON[x.m.season]}` : s.year ? `${s.year}年` : "未定";
  if (!s.day) return short ? `${s.month}月` : `${s.month}月中`;
  return short ? `${s.month}/${s.day}` : `${s.month}/${s.day}（${AL_DOW[new Date(Date.UTC(s.year, s.month - 1, s.day)).getUTCDay()]}）〜`;
}
const AL_KIND = { a: "アニメ", d: "ドラマ" };
const alImg = (m, cls) => `<span class="${cls}">${m.cover ? `<img src="${esc(m.cover)}" alt="" loading="lazy" onerror="this.remove()">` : ""}</span>`;
/* 種類・形式・ジャンル・放送局／配信の札 */
/* 札：種類・形式・放送局（ジャンルの札は出さない） */
function alLabs(x, nG = 2, nN = 2) {
  const m = x.m;
  const nets = x.k === "a" ? m.nets || [] : alFeed.nets[m.id] || [];
  return [AL_KIND[x.k], m.format && m.format !== "TV" ? AL_FMT[m.format] || m.format : "", ...nets.slice(0, nN)].filter(Boolean);
}
const alMeta = (x, nG, nN) => `<span class="alc-meta">${alLabs(x, nG, nN).map(t => `<span class="alc-lab">${esc(t)}</span>`).join("")}<span class="alc-when">${esc(alStart(x))}</span></span>`;
/* 押せる作品（押すと概要の小窓） */
const alHit = (x, cls) => `class="${cls}" role="button" tabindex="0" data-alnote="info" data-alid="${esc(x.m.id)}" aria-label="「${esc(alTitle(x.m))}」の概要"`;
/* 左上のシール：続編などはつながり（続編・外伝…）、それ以外は点数（まだないアニメ・ドラマは「新作」） */
const alTagOf = x => (x.seq ? { t: x.seq.tag } : x.m.score ? { t: `★${x.m.score}` } : { t: "新作", none: true });
const alTagHtml = (x, cls) => {
  const g = alTagOf(x);
  return `<span class="${cls}${g.none ? " none" : ""}">${esc(g.t)}</span>`;
};
/* 小窓の上のシール（つながり・新作） */
const alpTag = t => (t ? `<span class="alp-tag${t.none ? " none" : ""}">${esc(t.t)}</span>` : "");
/* 小窓のタイトルのすぐ下：★と、その横にリスト数 */
const alpRate = (score, pop) => (score || pop ? `<span class="alp-rate">${score ? `<span class="wk-sc">★${score}</span>` : ""}${pop ? `<span>リスト ${alPopFmt(pop)}</span>` : ""}</span>` : "");
/* 小窓のタイトルの下：「〇〇」の続編／全12話 を1行ずつ（映画は札に出るので、話数の行はなし） */
const alpLines = l => l.filter(Boolean).map(t => `<small>${esc(t)}</small>`).join("");
/* カード（3つの一覧で同じ形）：ポスター・左上のシール・タイトル・2行目・札・開始日（登録済みは札） */
/* グリッドの1作品（ライブラリ・来クールと同じ枠）：左上につながり・点数の札、右上に登録済、画像の下にいつからとタイトル。くわしくは押すと出る小窓 */
const alOwnSt = own => (own ? `<span class="ptr"><span class="ncg-st">登録済</span></span>` : "");
const alCard = x => `<div ${alHit(x, "pcell alg")}>${alTagHtml(x, "pseal alg-tag")}<span class="pimg">${alImg(x.m, "ncg-im")}${alOwnSt(x.own)}${gridCap(alTitle(x.m), `<span class="pcr ncg-w">${esc(relYm(x.m))}</span>`)}</span></div>`;
/* 「関連作品に入れる」を出すか：おすすめの、もう始まっている別版だけ（これから始まるものは、見る作品として登録する） */
const relbCan = x => !x.own && !!x.grp && x.grp !== "up" && x.seq.rel === "ALTERNATIVE";
/* 概要の小窓：大きめのポスター・シール・タイトル・2行目・札・開始日・あらすじ（ドラマだけ。AniList は英語しかないので出さない）・登録する／非表示 */
let alPop = "";
const alOv = new Map(); // TMDB の作品番号 → あらすじ／"busy"／"err"
function alPopHtml(x) {
  const m = x.m;
  let ov = "";
  if (x.k === "d") {
    const v = alOv.get(m.id);
    if (v === undefined) alOvLoad(x);
    ov = !v || v === "busy" ? `<p class="alp-ov sub">あらすじを読み込み中…</p>` : v === "err" ? `<p class="alp-ov sub">あらすじを読み込めませんでした</p>` : `<p class="alp-ov">${esc(v)}</p>`;
    if (v === "") ov = `<p class="alp-ov sub">あらすじはまだありません</p>`;
  }
  return `<div class="alp" data-alid="${esc(m.id)}" data-alk="${x.k}"><div class="alp-scrim" data-alnote="pclose"></div>
    <div class="alp-box" role="dialog" aria-modal="true" aria-label="「${esc(alTitle(m))}」の概要">
      <div class="alp-hd">${alImg(m, "alc-im alp-im")}<div class="alc-tx">${alpTag(x.seq || !m.score ? alTagOf(x) : null)}<b>${esc(alTitle(m))}</b>${alpRate(m.score, m.popularity)}${alpLines([x.seq && `「${x.seq.base.t}」の${x.seq.why}`, x.k === "a" && m.format !== "MOVIE" && recEps(m, true)])}${alMeta(x, 3, 3)}</div>
        <button class="u-btn icon close alp-x" type="button" data-alnote="pclose" aria-label="閉じる">✕</button></div>
      ${x.grp ? relPosHtml(x) : ""}
      ${ov}
      ${x.k === "a" || (x.k === "d" && typeof TM !== "undefined" && TM.hasKey()) ? alMoreHtml(x.m.id) : ""}
      <div class="alp-btns">${x.own ? `<span class="al-own big">登録済み</span>` : `<button type="button" class="alp-add" data-alnote="add">登録する</button>`}<button type="button" class="alp-hide" data-alnote="hide">非表示</button>${relbCan(x) ? `<button type="button" class="alp-in" data-alnote="relb">関連作品に入れる</button>` : ""}</div>
    </div></div>`;
}
/* 小窓の作品（開いていない・もうない作品なら null） */
function alPopItem() {
  const pop = alPop ? relAll().find(x => String(x.m.id) === alPop) : null;
  if (!pop) alPop = "";
  return pop;
}
/* 小窓だけ描き直す（開く・閉じるたびに一覧ぜんぶを作り直すと、ポスターの画像が一瞬消えるため） */
function alDrawPop() {
  const w = $(".alsheet:not(.rec) .aln-popwrap");
  if (!w) return alOpenNotes();
  const had = !!w.firstElementChild;
  const fc = had && document.activeElement?.closest?.(".alp") ? document.activeElement.classList[0] : "";
  const pop = alPopItem();
  w.innerHTML = pop ? alPopHtml(pop) : "";
  if (pop) (fc && w.querySelector(`.${fc}`) || (!had && w.querySelector(".alp-box button:not(.alp-x)")) || null)?.focus();
}
/* ドラマのあらすじ・放送局・配信を TMDB から（あらすじはアプリを開いている間だけ覚える） */
async function alOvLoad(x) {
  alOv.set(x.m.id, "busy");
  try {
    const d = await TM.detail(x.m.id);
    alOv.set(x.m.id, d.overview || "");
    if (!(x.m.id in alFeed.nets)) {
      alFeed.nets[x.m.id] = tmNetsOf(d);
      ls.set(K_AL, alFeed);
    }
  } catch (e) {
    console.warn("TMDB", e);
    alOv.set(x.m.id, "err");
  }
  if ($(".alsheet:not(.rec)")) alDrawPop();
  if (ncPopId) ncDrawPop(); // 来クールの小窓
}
/* おすすめの一覧：seq＝関連作品／up＝今期の話題作／rec＝名作 */
const alView = () => (["seq", "up", "rec"].includes(alUI.view) ? alUI.view : "seq");
/* おすすめの仕組みで出す一覧か（今期の話題作・名作） */
const alRecOn = () => alView() !== "seq";
/* お知らせのデータが届いたとき：控えから出す一覧を開いているときだけ描き直す */
const alNotesRedraw = () => $(".alsheet") && !alRecOn() && alOpenNotes();
/* ---------- おすすめ：関連作品 ----------
   登録済みの作品とつながる、まだ登録していない作品を1つの一覧に出す。もとは3つ：
   1. お知らせ（alNotes）の続編 … これから始まるアニメ・ドラマ
   2. AniList のつながり（relScan）… 登録済みのアニメのつながりを50件ずつまとめて聞き、この端末に控える。
      見つかった作品の続編・前の作品も、つながりが切れるまでたどる（1期だけ登録していても3期・4期が出る）
   3. 名作・今期の話題作を読んだときに見つかった、シリーズ名だけが同じ作品など（relAddExtra）
   並びは「放送中・これから」「見た・見ているシリーズ」「まだ見ていないシリーズ」。総集編は最初は出さない */
const K_REL = "entame.al.related.v1";
const REL_TTL = 14, // 控えたつながりを聞き直すまでの日数（おととし以降の作品・始まる日が分からない作品）
  REL_TTL_OLD = 30, // それより古い作品（続編が増えることが少ない）
  REL_PAGE = 60; // 1つの見出しに一度に出す数
/* at＝聞いた日 / ed＝{ 番号: [[つながり, 相手の番号], …] } / n＝{ 番号: 作品の情報 } / x＝{ 番号: 登録済みの作品のid }（上の3） */
let relDb = Object.assign({ at: {}, ed: {}, n: {}, x: {} }, ls.get(K_REL) || {}),
  relVer = 0,
  relBusy = false,
  relFail = 0,
  relNew = false, // 調べて増えた分を、まだ一覧に出していない
  relRetry = false, // つながらず、1分おいて聞き直すのを待っている間
  relProg = { n: 0, of: 0 }, // 調べた数／全部（更新中のお知らせに出す）
  relStale = 200; // 1回開いている間に聞き直す、古い控えの数
const relDay = () => Math.floor(Date.now() / 86400e3);
const relSave = () => (relVer++, ls.set(K_REL, relDb));
const relSlim = n => ({ k: "a", id: n.id, title: { native: alTitle(n) }, format: n.format, status: n.status, episodes: n.episodes, duration: n.duration, season: n.season, seasonYear: n.seasonYear, startDate: n.startDate, endDate: n.endDate, score: n.averageScore || 0, popularity: n.popularity || 0, cover: n.coverImage?.large || n.coverImage?.medium || "" });
const REL_RECAP = { SUMMARY: 1, COMPILATION: 1 };
/* 同じ作品に登録済みの作品がいくつもつながるときに、先に使うつながり */
const REL_ORDER = ["SUMMARY", "COMPILATION", "SEQUEL", "PREQUEL", "SIDE_STORY", "SPIN_OFF", "PARENT", "ALTERNATIVE"];
/* 登録済みのアニメからつながりをたどる → Map(番号 → { base: 登録済みの作品, rel: つながり, far: 間に未登録の作品がある }) */
let relWalkMemo = null;
function relWalk() {
  const own = items.filter(i => i.k === "a" && i.al);
  const key = [relVer, own.map(i => `${i.id}:${i.al}`).join()];
  if (relWalkMemo && relWalkMemo.key.every((v, i) => v === key[i])) return relWalkMemo.out;
  const have = new Set(own.map(i => i.al));
  const byId = new Map(items.map(i => [i.id, i]));
  const out = new Map();
  own.forEach(i =>
    (relDb.ed[i.al] || []).forEach(([rel, id]) => {
      if (have.has(id) || !relDb.n[id]) return;
      const old = out.get(id);
      if (!old || REL_ORDER.indexOf(rel) < REL_ORDER.indexOf(old.rel)) out.set(id, { base: i, rel, far: false });
    }),
  );
  /* その先は続編・前の作品だけ（外伝や別バージョンまでたどると、コラボ作品から別のシリーズ全体に広がるため） */
  for (const [id, v] of out) {
    if (REL_RECAP[v.rel]) continue;
    (relDb.ed[id] || []).forEach(([rel, to]) => {
      if ((rel === "SEQUEL" || rel === "PREQUEL") && !have.has(to) && relDb.n[to] && !out.has(to)) out.set(to, { base: v.base, rel, far: true });
    });
  }
  Object.entries(relDb.x).forEach(([id, b]) => {
    if (!out.has(+id) && !have.has(+id) && relDb.n[id] && byId.has(b)) out.set(+id, { base: byId.get(b), rel: "", far: true });
  });
  relWalkMemo = { key, out };
  return out;
}
/* つながりをまだ聞いていない作品（登録済み → 見つかった作品の順）。なければ、古い控えを少しだけ */
function relNeed() {
  const ids = [...new Set(items.filter(i => i.k === "a" && i.al).map(i => i.al))];
  relWalk().forEach((v, id) => REL_RECAP[v.rel] || ids.push(id));
  const miss = ids.filter(id => !relDb.ed[id]);
  if (miss.length) return { all: ids.length, ids: miss };
  /* 聞き直す日：古い作品は間を長くする */
  const own = new Map(items.filter(i => i.k === "a" && i.al).map(i => [i.al, yearOf(i)])),
    from = new Date().getFullYear() - 2;
  const due = id => {
    const n = relDb.n[id],
      y = own.get(id) || (n && ((n.startDate && n.startDate.year) || n.seasonYear)) || 0;
    return (relDb.at[id] || 0) + (y && y < from ? REL_TTL_OLD : REL_TTL) + 1;
  };
  return { all: ids.length, ids: [], next: ids.reduce((a, id) => Math.min(a, due(id)), Infinity), old: ids.filter(id => due(id) <= relDay()).slice(0, relStale) };
}
const relSleep = ms => new Promise(r => setTimeout(r, ms));
async function relScan() {
  if (relBusy || typeof AL === "undefined" || !AL.relsOf || Date.now() - relFail < 10 * 60e3) return;
  let q = relNeed();
  if (!q.ids.length && !q.old.length) return;
  relBusy = true;
  relProg = q.ids.length ? { n: q.all - q.ids.length, of: q.all } : { n: 0, of: q.old.length };
  aluTick();
  relDrawMsg();
  for (let err = 0, n = 1; q.ids.length || q.old.length; ) {
    const old = !q.ids.length,
      ids = (old ? q.old : q.ids).slice(0, 50);
    try {
      const d = await AL.relsOf(ids);
      const have = new Set(items.map(i => i.al).filter(Boolean));
      ids.forEach(id => {
        const l = (d[id] || []).filter(e => AL_REL_LAB[e.rel] && !e.node.isAdult && e.node.format !== "MUSIC" && e.node.status !== "CANCELLED");
        relDb.ed[id] = l.map(e => [e.rel, e.node.id]);
        relDb.at[id] = relDay();
        l.forEach(e => have.has(e.node.id) || (relDb.n[e.node.id] = relSlim(e.node)));
      });
      if (old) relStale -= ids.length;
      relSave();
      relNew = true;
      relFail = 0;
      err = 0;
    } catch (e) {
      /* つながらないときは、1分おいて3回まで聞き直す（回数の制限で断られたときは、AL の順番待ちが先に聞き直す） */
      console.warn("AniList", e);
      if (++err > 3) {
        relFail = Date.now();
        break;
      }
      relRetry = true;
      aluTick();
      await relSleep(61e3);
      relRetry = false;
      continue;
    }
    q = relNeed();
    relProg = q.ids.length ? { n: q.all - q.ids.length, of: q.all } : { n: relProg.n + (old ? ids.length : 0), of: relProg.of };
    aluTick();
    if (n++ % 4 === 0) relRedraw();
    else relDrawMsg();
  }
  relBusy = false;
  if (!relFail) {
    relDb.last = Date.now();
    relSave();
  }
  aluTick();
  relRedraw();
}
/* 調べた分を一覧に出す。下まで見ている途中・小窓や詳細を開いているときは、勝手に並びを変えずに「一覧を更新」を出す */
function relRedraw() {
  if (!rcOn()) return void (rec = null);
  if (scrollY > 120 || $(".alp") || $("#layer").innerHTML || recFOpen) return relDrawMsg();
  if (alRecOn()) {
    if (relBusy) return;
    rec = null; // 名作・今期の話題作：つながりが分かった作品を外して描き直す
  }
  render();
}
function relMsgHtml() {
  if (relBusy) {
    const q = relNeed();
    return q.ids.length ? `登録済みの作品とのつながりを調べています（${q.all - q.ids.length}／${q.all}件）` : "";
  }
  if (relFail) return `つながりを最後まで調べられませんでした<button type="button" class="u-btn sm" data-alnote="relretry">もう一度</button>`;
  return relNew ? `調べ終わりました<button type="button" class="u-btn sm" data-alnote="reload">一覧を更新</button>` : "";
}
const relDrawMsg = () => $(".rel-msg") && ($(".rel-msg").innerHTML = relMsgHtml());
/* AniList ではつながっていないが、タイトルにアプリのシリーズ名が入っている作品 → そのシリーズの登録済みの作品 */
function relBySeries(m) {
  const raw = v => String(v).normalize("NFKC").toLowerCase();
  const t = alNorm(alTitle(m)),
    r = raw(alTitle(m));
  const s = M("series").find(s => {
    const n = alNorm(s),
      w = raw(s);
    if (n.length < 4) return false;
    /* 英字だけの名前（Free!・Fate など）は、先頭にあって単語の切れ目で終わるときだけ（別の作品に当てないため） */
    return /^[\x20-\x7e]+$/.test(w) ? r.startsWith(w) && !/^[a-z0-9]/.test(r.slice(w.length)) : t.includes(n);
  });
  return (s && items.find(i => i.k === "a" && i.series === s)) || null;
}
function relAddExtra(m, base) {
  if (relDb.x[m.id]) return;
  relDb.x[m.id] = base.id;
  relDb.n[m.id] = relDb.n[m.id] || relSlim(m);
  relSave();
}
/* 左上のシールと、小窓の「〇〇」の続編 */
/* つながりの名前は AniList のまま（映画・OVA などの形式は小窓の札に出す） */
const REL_TAG = { SEQUEL: "続編", PREQUEL: "前作", PARENT: "本編", SIDE_STORY: "外伝", SPIN_OFF: "スピンオフ", ALTERNATIVE: "別版", SUMMARY: "総集編", COMPILATION: "総集編" };
const relTag = rel => REL_TAG[rel] || "関連";
const relWhy = v => (v.far ? "シリーズ" : AL_REL_LAB[v.rel] || "関連作品");
/* 時期：もう始まった作品か（放送中は「これから」に入れる）。控えは最大で半月ほど前のものなので、日付も見る */
function relPhase(m) {
  const s = m.startDate || {},
    t = todayStr(),
    d = alYmd(s),
    e = alYmdFull(m.endDate);
  if (m.status === "FINISHED") return "past";
  if (!d || (!s.month && m.status === "NOT_YET_RELEASED")) return "up";
  if (d > t || (!s.day && d.slice(0, 7) === t.slice(0, 7))) return "up";
  if (e && e < t) return "past";
  return m.status === "RELEASING" || Date.parse(t) - Date.parse(d) < 90 * 86400e3 ? "up" : "past";
}
/* [{ m, k, grp: up／seen／past, key, seq: { base, why, tag, rel }, own: false }] 登録済み・非表示は入れない */
let relAllMemo = null;
function relAll() {
  const notes = alNotes(),
    walk = relWalk(),
    hideS = (master.alHide || []).join(),
    st = items.map(i => (i.series || i.id) + i.s + (i.relb || []).map(b => `${b.al || ""}${b.t}${b.from}`)).join();
  const key = [notes, walk, hideS, st, todayStr()];
  if (relAllMemo && relAllMemo.key.every((v, i) => v === key[i])) return relAllMemo.out;
  const hide = new Set((master.alHide || []).map(String));
  /* 1話でも見た作品があるシリーズ */
  const serOf = i => i.series || i.id;
  const seen = new Set(items.filter(i => i.s === "視聴済み" || i.s === "視聴中").map(serOf));
  const noAl = new Set(items.filter(i => i.k === "a" && !i.al).map(i => alNorm(i.t)));
  const inRelb = relbHas();
  const out = new Map();
  const put = (m, k, v, own) => {
    if (own || (k === "a" && inRelb(m)) || hide.has(String(m.id)) || out.has(`${k}${m.id}`)) return;
    const up = k === "d" || relPhase(m) === "up";
    const s = m.startDate || {};
    out.set(`${k}${m.id}`, { m, k, tab: s.year && s.month ? "" : "tbd", key: alYmd(s) || (m.seasonYear ? `${m.seasonYear}-99` : "9999"), grp: up ? "up" : seen.has(serOf(v.base)) ? "seen" : "past", seq: { base: v.base, rel: v.rel, why: relWhy(v), tag: relTag(v.rel) }, own: false });
  };
  /* お知らせ（12時間ごとに新しくなる）の情報を先に使う */
  notes.forEach(x => {
    const w = x.k === "a" && walk.get(x.m.id);
    if (w || x.seq) put(x.m, x.k, w || { base: x.seq.base, rel: AL_REL[x.seq.rel], far: false }, x.own);
  });
  const known = new Set(notes.filter(x => x.own).map(x => String(x.m.id)));
  walk.forEach((v, id) => {
    const m = relDb.n[id];
    put(m, "a", v, known.has(String(id)) || noAl.has(alNorm(alTitle(m))));
  });
  const l = [...out.values()];
  /* これから：始まるのが近い順（未定は最後）。過去：シリーズでまとめず、放送が古い順（時期の分からない作品は最後） */
  const by = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  l.sort((a, b) => by(a.grp, b.grp) || (a.grp === "up" ? (a.tab === "tbd") - (b.tab === "tbd") : 0) || by(a.key, b.key));
  relAllMemo = { key, out: l };
  return l;
}
/* 時期の文字：カードは 2027年4月／2027年春／時期未定。小窓は日付と、終わった日まで */
function relYm(m) {
  const s = m.startDate || {};
  if (s.year && s.month) return `${s.year}年${s.month}月`;
  const y = m.seasonYear || s.year;
  return y ? `${y}年${AL_SEASON[m.season] || ""}` : "時期未定";
}
function relWhen(x) {
  const s = x.m.startDate || {};
  if (!s.day) return relYm(x.m);
  if (x.grp === "up") return `${s.year}/${s.month}/${s.day}（${AL_DOW[new Date(Date.UTC(s.year, s.month - 1, s.day)).getUTCDay()]}）${x.m.format === "MOVIE" ? "" : "〜"}`;
  return recSpan(x.m);
}
/* 小窓：シリーズの中の位置（すぐ前とすぐ後ろの、登録済みの作品） */
function relPosHtml(x) {
  const b = x.seq.base;
  const l = (b.series ? items.filter(i => i.series === b.series && i.k === b.k) : [b]).map(i => [serKeyOf(i), i]).sort((a, c) => (a[0] < c[0] ? -1 : a[0] > c[0] ? 1 : 0));
  const key = alKeyOf(x.m);
  const pre = l.filter(o => o[0] <= key).pop(),
    nxt = l.find(o => o[0] > key);
  const row = o => (o ? serAppRow(o[1], x.m, true) : "");
  const sub = [x.k === "d" ? "ドラマ" : AL_FMT[x.m.format] || "", relYm(x.m)].filter(Boolean).join("・");
  return `<div class="alp-pos"><h5>シリーズの中の位置</h5><div class="sertl">${row(pre)}<div class="serit cur">${alImg(x.m, "serim")}<span class="sertx"><b>${esc(alTitle(x.m))}</b><small>${esc(sub)}</small></span><span class="serr"><span class="sertag cur">未登録</span></span></div>${row(nxt)}</div></div>`;
}
const relWhenSel = () => (["up", "past"].includes(alUI.when) ? alUI.when : "all");
const relLim = new Map(); // 見出しごとに出す数（アプリを開いている間だけ覚える）
const relLimOf = g => relLim.get(g) || REL_PAGE;
const REL_GRP = [
  ["up", "放送中・これから"],
  ["seen", "過去の作品：見た・見ているシリーズ"],
  ["past", "過去の作品：まだ見ていないシリーズ"],
];
/* 一覧の中身。up＝いま出しているこれからの作品（ドラマの放送局を聞くため） */
function relBodyHtml() {
  if (!relBusy) relNew = false;
  const w = relWhenSel();
  const all = relAll().filter(x => (alUI.recap || !REL_RECAP[x.seq.rel]) && (w === "all" || (w === "up") === (x.grp === "up")));
  let up = [];
  const secs = REL_GRP.map(([g, h]) => {
    const l = all.filter(x => x.grp === g);
    if (!l.length) return "";
    const open = alFold.get(`rel:${g}`) !== false,
      show = l.slice(0, relLimOf(g)),
      rest = l.length - show.length;
    if (g === "up" && open) up = show;
    const more = rest ? `<button type="button" class="u-btn wide more" data-alnote="more" data-algrp="${g}">さらに表示（残り${rest}件）</button>` : "";
    /* 見出しはライブラリのまとまりの見出し（gHead）と同じ形 */
    return `<section class="cgroup"><h2 class="ghd"><button type="button" class="gtog" data-alnote="fold" data-alfold="rel:${g}" aria-expanded="${open}"><span class="chev">${FOLD_IC}</span>${h}${gCnt(l.length + "件")}</button></h2>${open ? `<div class="pgrid">${show.map(alCard).join("")}</div>${more}` : ""}</section>`;
  }).join("");
  const none = secs ? "" : alFailing() ? alFailHtml() : `<p class="alx-msg">${!alFeed || relBusy || relNeed().ids.length ? "AniListから読み込み中…" : "登録済みの作品とつながる、まだ登録していない作品はありません"}</p>`;
  return { body: `<div><div class="alx-msg rel-msg" role="status">${relMsgHtml()}</div>${secs}${none}</div>`, up };
}
/* 一覧は、ライブラリの「おすすめ」の画面（season.js の renderRc）に出す。中身が変わったら画面ごと描き直す */
function alOpenNotes() {
  if (rcOn()) render();
}
/* TMDB の作品の情報から、放送局・配信を3つまで */
const tmNetsOf = d => [...new Set([...(d.networks || []).map(n => TM_NET[n] || n), ...(d.providers || [])])].slice(0, 3);
/* ドラマの放送局・配信を TMDB に1件ずつ聞く（控えに残す）。busy は呼ぶ画面ごとの「聞いている途中」の印、max は1回に聞く数。
   全部そろってから1回だけ done で描き直す（1件ごとに描き直すと、そのたびに画像が一瞬消えるため） */
function tmNetsLoad(l, busy, max, done) {
  if (!alFeed || typeof TM === "undefined" || !TM.hasKey()) return;
  const need = l.filter(x => x.k === "d" && !(x.m.id in (alFeed.nets || {})) && !busy.has(x.m.id)).slice(0, max);
  if (!need.length) return;
  Promise.all(
    need.map(async x => {
      busy.add(x.m.id);
      let v = [];
      try {
        v = tmNetsOf(await TM.detail(x.m.id));
      } catch (e) {
        console.warn("TMDB", e);
      }
      (alFeed.nets = alFeed.nets || {})[x.m.id] = v;
    }),
  ).then(() => {
    ls.set(K_AL, alFeed);
    done();
  });
}
/* 新作・続編のお知らせ：ドラマの続編だけ */
const alNetBusy = new Set();
const alNetsLoad = l => tmNetsLoad(l, alNetBusy, 12, alNotesRedraw);
const alSaveUI = () => ls.set(K_ALUI, alUI);
const alRowOf = el => el.closest("[data-alid]");
const AL_NOTE_ACTIONS = [
  [
    '[data-alnote="when"]',
    el => {
      alUI.when = el.dataset.alwhen;
      alSaveUI();
      alOpenNotes();
    },
  ],
  [
    '[data-alnote="recap"]',
    () => {
      alUI.recap = !alUI.recap;
      alSaveUI();
      alOpenNotes();
    },
  ],
  [
    '[data-alnote="more"]',
    el => {
      relLim.set(el.dataset.algrp, relLimOf(el.dataset.algrp) + REL_PAGE);
      alOpenNotes();
    },
  ],
  ['[data-alnote="reload"]', () => alOpenNotes()],
  [
    '[data-alnote="relretry"]',
    () => {
      relFail = 0;
      relScan();
      relDrawMsg();
    },
  ],
  [
    '[data-alnote="info"]',
    el => {
      alPop = el.dataset.alid;
      alDrawPop();
    },
  ],
  [
    '[data-alnote="view"]',
    el => {
      if (alView() === el.dataset.alview) return;
      rec = null; // 控えから読み直す（その間に登録した作品・つながりが分かった作品を外すため）
      alUI.view = el.dataset.alview;
      alSaveUI();
      alPop = "";
      recPop = 0;
      recFOpen = "";
      alOpenNotes();
    },
  ],
  ['[data-alnote="pclose"]', () => alPopClose()],
  [
    '[data-alnote="fold"]',
    el => {
      alFold.set(el.dataset.alfold, el.getAttribute("aria-expanded") !== "true");
      alOpenNotes();
      $(`.gtog[data-alfold="${CSS.escape(el.dataset.alfold)}"]`)?.focus({ preventScroll: true });
    },
  ],
  [
    '[data-alnote="add"]',
    el => {
      const row = alRowOf(el);
      const x = relAll().find(n => String(n.m.id) === row.dataset.alid);
      alPop = "";
      if ($(".alsheet:not(.rec) .aln-popwrap")) alDrawPop(); // 小窓を画面からも消す（追加画面の上に残るため）
      close();
      openForm(null);
      form.k = row.dataset.alk;
      form.s = "未視聴";
      alReset();
      redrawForm();
      alPick(alPid(row.dataset.alid), { series: x && x.seq && x.seq.base.series });
    },
  ],
  [
    '[data-alnote="relb"]',
    el => {
      const id = alRowOf(el).dataset.alid;
      const x = relAll().find(n => String(n.m.id) === id);
      alPop = "";
      if (x) relbAdd(x);
    },
  ],
  [
    '[data-alnote="hide"]',
    el => {
      /* 非表示：設定（master.alHide）に保存して、どの端末でももう出さない */
      const id = alPid(alRowOf(el).dataset.alid);
      master.alHide = [...new Set([...(master.alHide || []), id])];
      saveMaster();
      alPop = "";
      alOpenNotes();
      toast("この作品を非表示にしました（もう出しません）");
    },
  ],
];
function alPopClose() {
  if (ncPopId) return ncPopClose(); // 来クールの小窓
  if (alRecOn()) return recPopClose();
  const id = alPop;
  alPop = "";
  alDrawPop();
  $(`.aln-body [data-alid="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
}
/* 概要の小窓が開いているときの Esc は、小窓だけ閉じる */
document.addEventListener(
  "keydown",
  e => {
    if (e.key === "Escape" && $(".alsheet.rec .alr-pop")) {
      e.preventDefault();
      e.stopPropagation();
      return recFClose();
    }
    if (e.key === "Escape" && $(".alp")) {
      e.preventDefault();
      e.stopPropagation();
      alPopClose();
    }
  },
  true,
);

/* ---------- おすすめ：今期の話題作・名作 ----------
   AniList の日本のアニメを、基準ごとに20件ずつ並べる（名作＝75点以上・3万人以上がリストに入れた作品を点数順。年代で絞り込める。
   今期の話題作＝今のクールで75点以上・1万人以上を点数順）。
   登録済みの作品（AniList の番号 → 番号のない作品はタイトル）は出さず、減った分は次のページから足す。
   登録済みの作品とつながる作品（recRel）は「関連作品」に出すので、ここには出さない。
   ほかの続編・外伝（AniList のつながりに前の作品・本編がある作品）も出さない（見ていない作品の2期を勧めないため）。
   行を押すと話数・リスト数・放送期間の小窓（AniList のあらすじは英語しかないので出さない）。新作・続編と同じく「登録する」（追加画面）・「非表示」（master.alHide）。
   並び・絞り込みはこの端末に覚える。
   読んだ一覧も条件ごとにこの端末に控え、1週間は AniList に聞き直さずに使い回す（直近の6つの条件まで） */
const K_REC = "entame.al.rec.v1";
const K_RECC = "entame.al.rec.cache.v6";
try {
  ["entame.al.rec.cache.v1", "entame.al.rec.cache.v2", "entame.al.rec.cache.v3", "entame.al.rec.cache.v4", "entame.al.rec.cache.v5"].forEach(k => localStorage.removeItem(k)); // 前の形の控え（v1＝ジャンル・形態の絞り込みがあったころ、v2＝放送終了日・1話の長さがないころ、v3＝前の作品がないころ、v4＝配信サイトがないころ、v5＝つながりが前の作品だけのころ）
} catch (e) {}
const REC_TTL = 7 * 86400e3,
  REC_KEEP = 6;
/* 一覧：AniList の並び・基準（scoreMin／popMin は AniList で絞る、minScore は取ったあとに外す）・見出し・見出しの横の説明 */
const REC_TABS = {
  best: { sort: "SCORE_DESC", scoreMin: 75, popMin: 30000, h: "名作アニメ", sub: "75点以上・3万人以上" },
  season: { sort: "SCORE_DESC", scoreMin: 75, minScore: 75, popMin: 10000, h: "放送中のアニメ", sub: "75点以上・1万人以上" },
};
const REC_FMT = ["TV", "MOVIE", "SPECIAL", "OVA", "ONA"];
const REC_SEASON = { 冬: "WINTER", 春: "SPRING", 夏: "SUMMER", 秋: "FALL" };
/* 年代：今の年代〜1990年代と「1980年代以前」。era＝年代の最初の年（1980 は1989年以前すべて） */
const REC_ERA_MIN = 1980;
const recEras = () => {
  const l = [];
  for (let y = Math.floor(new Date().getFullYear() / 10) * 10; y >= REC_ERA_MIN; y -= 10) l.push(y);
  return l;
};
const recEraLab = e => (e <= REC_ERA_MIN ? `${REC_ERA_MIN}年代以前` : `${e}年代`);
/* 年代 → AniList の開始日の範囲（「〜より後・〜より前」の YYYYMMDD） */
const recEraRange = e => ({ startA: e > REC_ERA_MIN ? (e - 1) * 10000 + 1231 : 0, startB: (e + 10) * 10000 + 101 });
const recUI0 = ls.get(K_REC) || {};
let recUI = { era: recUI0.era || 0 };
/* 前の形（1年ずつ）で覚えていた放送年は、その年代にする */
if (!recUI.era && recUI0.year) recUI.era = Math.max(REC_ERA_MIN, Math.floor(recUI0.year / 10) * 10);
const recSort = () => (alView() === "up" ? "season" : "best");
const recTab = () => REC_TABS[recSort()];
/* 今のクール（日本時間）：{ season: "FALL", seasonYear: 2026, lab: "2026年秋" } */
const recCour = () => {
  const c = nowCour();
  return { season: REC_SEASON[c.slice(4)], seasonYear: +c.slice(0, 4), lab: `${c.slice(0, 4)}年${c.slice(4)}` };
};
/* 今期は年代の絞り込みを使わない（今のクールで決まるため） */
const recYearOn = () => recSort() !== "season" && !!recUI.era;
let rec = null; // { key, at, list, buf, page, more, busy, err }
let recFOpen = ""; // 開いている絞り込み（year＝年代）
let recPop = 0; // 情報の小窓を開いている作品
let recIO = null;
/* 基準（sub）も入れる：基準を変えたら、端末の控えにある前の基準の一覧は使わない */
const recKey = () => JSON.stringify([recSort(), recYearOn() ? recUI.era : 0, recSort() === "season" ? recCour().lab : "", recTab().sub]);
const recSave = () => ls.set(K_REC, recUI);
/* 登録済みか：AniList の番号が同じアニメ → 番号のないアニメはタイトルが同じ */
function recOwnSets() {
  const anime = items.filter(i => i.k === "a");
  return { ids: new Set(items.map(i => String(i.al || "")).filter(Boolean)), names: new Set(anime.filter(i => !i.al).map(i => alNorm(i.t)).filter(Boolean)), hide: new Set((master.alHide || []).map(String)), relb: relbHas() };
}
const recIsOwn = (m, o) => o.ids.has(String(m.id)) || alNames(m).some(n => o.names.has(n)) || o.relb(m);
/* 登録済みの作品とつながる作品か（関連作品に出すもの）。
   AniList のつながりを調べて見つかるもの → true／見つからないもの（番号のない登録作品とのつながり・シリーズ名だけが同じ）→ その登録済みの作品／つながらない → null */
function recRel(m, o) {
  if (relWalk().has(m.id) || (m.rl || []).some(l => o.ids.has(String(l[0])))) return true;
  const hit = (m.rl || []).find(l => o.names.has(l[1]));
  if (hit) return items.find(i => i.k === "a" && !i.al && alNorm(i.t) === hit[1]) || null;
  return relBySeries(m);
}
/* 一覧に出さない：登録済み・非表示・登録済みの作品とつながる作品と、ほかの続編・外伝。
   つながりを調べても見つからない関連作品は、ここで関連作品に加える（どの一覧にも出ない作品を作らないため） */
function recSkip(m, o) {
  if (o.hide.has(String(m.id)) || recIsOwn(m, o)) return true;
  const r = recRel(m, o);
  if (r && r !== true) relAddExtra(m, r);
  return !!r || !!m.pre;
}
/* 取った作品を控える形に：つながりは作品番号と名前だけ（rl）。pre＝前の作品・本編があるか */
const recSlimM = m => {
  const { relations, ...x } = m;
  x.nets = alNets(m);
  delete x.externalLinks;
  const e = (relations?.edges || []).filter(e => e.node.type === "ANIME" && AL_REL_LAB[e.relationType]);
  x.pre = e.some(e => e.relationType === "PREQUEL" || e.relationType === "PARENT");
  x.rl = e.map(e => [e.node.id, alNorm(alTitle(e.node))]);
  return x;
};
/* 続編のカードと同じ形：左上のシールにスコア、2行目に話数、札（アニメ・形式・ジャンル・配信）、右端に放送時期 */
const recScore = m => (m.averageScore ? `★${m.averageScore}` : "★—");
const recEps = (m, dur) => (m.format === "MOVIE" ? "映画" : m.episodes ? `全${m.episodes}話${dur && m.duration ? `（1話${m.duration}分）` : ""}` : m.status === "RELEASING" ? "放送中（全話数は未定）" : m.status === "NOT_YET_RELEASED" ? "" : "話数不明");
/* リスト数（AniList でリストに入れている人数）：12.3万人／8,500人 */
const alPopFmt = n => (!n ? "" : n >= 10000 ? `${+(n / 10000).toFixed(n >= 1e6 ? 0 : 1)}万人` : `${n.toLocaleString()}人`);
const recWhen = m => (m.season && m.seasonYear ? `${m.seasonYear}年${AL_SEASON[m.season]}` : m.seasonYear || m.startDate?.year ? `${m.seasonYear || m.startDate.year}年` : "時期不明");
const recMeta = (m, nG, when) =>
  `<span class="alc-meta">${["アニメ", m.format && m.format !== "TV" ? AL_FMT[m.format] || m.format : "", ...(m.nets || []).slice(0, nG)]
    .filter(Boolean)
    .map(t => `<span class="alc-lab">${esc(t)}</span>`)
    .join("")}<span class="alc-when">${esc(when)}</span></span>`;
const recImg = (m, cls) => {
  const u = m.coverImage?.large || m.coverImage?.medium;
  return `<span class="${cls}">${u ? `<img src="${esc(u)}" alt="" loading="lazy" onerror="this.remove()">` : ""}</span>`;
};
/* グリッドの1作品（続編の一覧と同じ形）：左上に点数、右上に登録済、画像の下に時期とタイトル */
const recRowHtml = (m, o) =>
  `<div class="pcell alg" role="button" tabindex="0" data-alrec="info" data-alid="${m.id}" aria-label="「${esc(alTitle(m))}」の概要"><span class="pseal alg-tag${m.averageScore ? "" : " none"}">${recScore(m)}</span><span class="pimg">${recImg(m, "ncg-im")}${alOwnSt(recIsOwn(m, o))}${gridCap(alTitle(m), `<span class="pcr ncg-w">${esc(recWhen(m))}</span>`)}</span></div>`;
/* 絞り込みの札（年代） */
const recFBtn = k => {
  const on = recYearOn();
  return `<button type="button" class="alr-fb${on ? " on" : ""}" data-alrec="fopen" data-alrecf="${k}" aria-haspopup="dialog" aria-expanded="${recFOpen === k}"><span>${esc(on ? recEraLab(recUI.era) : "年代")}</span>${FST_CHEV}</button>`;
};
function recFPop() {
  if (recFOpen !== "year") return "";
  const chip = (v, lab, on) => `<button type="button" data-alrecy="${v}" aria-pressed="${on}">${esc(lab)}</button>`;
  const body = chip(0, "指定なし", !recUI.era) + recEras().map(e => chip(e, recEraLab(e), recUI.era === e)).join("");
  return `<div class="fpop-scrim alr-scrim" data-alrec="fclose"></div><div class="fsdrop fpop alr-pop k-year" role="dialog" aria-label="年代"><div class="fpop-h"><b>年代</b><button type="button" class="u-btn sm" data-alrec="fclose">完了</button></div><div class="fgroup"><h5>年代</h5><div class="chips">${body}</div></div></div>`;
}
const recNF = () => (recYearOn() ? 1 : 0);
/* 上の段：名作は年代の絞り込み。今期は出さない */
function recTopHtml() {
  if (recSort() === "season") return "";
  return `<div class="aln-bar"><div class="aln-filt"><span class="aln-seg" role="group" aria-label="絞り込み">${recFBtn("year")}</span>${recNF() ? `<button type="button" class="alr-clr" data-alrec="clear">解除</button>` : ""}</div>${recFPop()}</div>`;
}
/* 一覧の見出し：ライブラリのまとまりの見出し（.ghd）と同じ形。開閉はない。小さい字に並び順と絞り込みの条件 */
function recHeadHtml() {
  const t = recTab();
  const h = recSort() === "season" ? `${recCour().lab}に放送中のアニメ` : t.h,
    sub = t.sub;
  const cond = recYearOn() ? [recEraLab(recUI.era)] : [];
  return `<h2 class="ghd rec-h">${h}<span class="gcnt">${esc([sub, ...cond, "登録済みのシリーズを除く"].join("・"))}</span></h2>`;
}
/* 下の段：読み込み中・エラー・0件・最後まで（新作・続編と同じ小さなお知らせ） */
function recFootHtml() {
  if (!rec) return "";
  if (rec.err) return `<p class="alx-msg err">${esc(rec.err)}</p><button type="button" class="u-btn sm alr-retry" data-alrec="retry">もう一度</button>`;
  if (rec.busy) return `<p class="alx-msg" role="status">${rec.list.length ? "続きを読み込み中…" : "AniListから読み込み中…"}</p>`;
  if (!rec.list.length) return `<p class="alx-msg">${recNF() ? "条件に合う作品はありません" : "表示できる作品はありません"}</p>`;
  if (!recMore()) return `<p class="alx-msg">これで全部です（${rec.list.length}件）</p>`;
  return "";
}
/* 情報の小窓 */
const recYmd = d => (d && d.year ? `${d.year}/${d.month || "?"}${d.month && d.day ? `/${d.day}` : ""}` : "");
function recSpan(m) {
  const a = recYmd(m.startDate),
    b = recYmd(m.endDate);
  if (!a) return m.status === "NOT_YET_RELEASED" ? "未定（これから）" : "不明";
  if (m.format === "MOVIE" || (b && a === b)) return a;
  return `${a}〜${b || (m.status === "RELEASING" ? "放送中" : "")}`;
}
/* 概要の小窓：新作・続編の小窓と同じ形（シール・タイトル・話数・リスト数・札・放送期間・登録する／非表示）。
   一覧で取った情報だけで出す（AniList のあらすじは英語しかないので出さない） */
function recPopHtml() {
  const m = recPop && rec && rec.list.find(x => x.id === recPop);
  if (!m) return "";
  const own = recIsOwn(m, recOwnSets());
  return `<div class="alp" data-alid="${m.id}"><div class="alp-scrim" data-alrec="pclose"></div>
    <div class="alp-box" role="dialog" aria-modal="true" aria-label="「${esc(alTitle(m))}」の概要">
      <div class="alp-hd">${recImg(m, "alc-im alp-im")}<div class="alc-tx"><b>${esc(alTitle(m))}</b>${alpRate(m.averageScore, m.popularity)}${alpLines([m.format !== "MOVIE" && recEps(m, true)])}${recMeta(m, 3, recSpan(m))}</div>
        <button class="u-btn icon close alp-x" type="button" data-alrec="pclose" aria-label="閉じる">✕</button></div>
      ${alMoreHtml(recPop)}
      <div class="alp-btns">${own ? `<span class="al-own big">登録済み</span>` : `<button type="button" class="alp-add" data-alrec="add">登録する</button>`}<button type="button" class="alp-hide" data-alrec="hide">非表示</button></div>
    </div></div>`;
}
/* 描画：全体（開いたとき・並びや絞り込みを変えたとき）／上の段だけ／続きの行を足す／1行だけ／小窓だけ */
function recOpen() {
  if (rcOn()) render();
}
const recDrawTop = () => $(".alsheet.rec .aln-top") && ($(".alsheet.rec .aln-top").innerHTML = recTopHtml());
function recDrawList() {
  const box = $(".alsheet.rec .alr-list");
  if (!box) return;
  const n = +box.dataset.n || 0;
  const o = recOwnSets();
  if (n > rec.list.length) box.innerHTML = "";
  box.insertAdjacentHTML("beforeend", rec.list.slice(n > rec.list.length ? 0 : n).map(m => recRowHtml(m, o)).join(""));
  box.dataset.n = rec.list.length;
  $(".alsheet.rec .alr-foot").innerHTML = recFootHtml();
  recWatch();
}
function recDrawPop() {
  const w = $(".alsheet.rec .alr-popwrap");
  if (!w) return;
  const had = !!w.firstElementChild;
  w.innerHTML = recPopHtml();
  if (!had) w.querySelector(".alp-box button:not(.alp-x),.alp-box a")?.focus();
}
/* 一番下が近づいたら続きを読む */
function recWatch() {
  if (recIO) recIO.disconnect();
  /* おすすめの画面：画面のスクロールで続きを読む */
  if (rcOn()) {
    const f = $(".rc-host .alr-foot");
    if (!f || typeof IntersectionObserver === "undefined") return;
    recIO = new IntersectionObserver(es => es.some(x => x.isIntersecting) && rec && !rec.busy && !rec.err && recMore() && recLoad(), { rootMargin: "0px 0px 600px 0px" });
    return recIO.observe(f);
  }
  const el = $(".alsheet.rec .alr-foot"),
    root = $(".alsheet.rec .alr-body");
  if (!el || !root || typeof IntersectionObserver === "undefined") return;
  recIO = new IntersectionObserver(es => es.some(x => x.isIntersecting) && rec && !rec.busy && !rec.err && recMore() && recLoad(), { root, rootMargin: "0px 0px 600px 0px" });
  recIO.observe(el);
}
/* 控え：{ 条件のキー: { at: 1ページ目を読んだ時刻, list, buf, page, more } } */
const recCacheAll = () => ls.get(K_RECC) || {};
const recFresh = c => !!c && Date.now() - c.at < REC_TTL;
/* 今の一覧を控える（古いもの・多すぎる分は消す） */
function recStore() {
  if (!rec || !rec.at) return;
  const all = recCacheAll();
  all[rec.key] = { at: rec.at, list: rec.list, buf: rec.buf, page: rec.page, more: rec.more };
  const keep = Object.entries(all)
    .filter(([, c]) => recFresh(c))
    .sort((a, b) => b[1].at - a[1].at)
    .slice(0, REC_KEEP);
  ls.set(K_RECC, Object.fromEntries(keep));
}
/* 条件が変わった・控えが古くなった：控えがあればそこから、なければ空から（登録済み・非表示にした作品は外す） */
function recReset() {
  const key = recKey(),
    c = recCacheAll()[key];
  if (recFresh(c)) {
    const o = recOwnSets(),
      ok = m => !recSkip(m, o);
    rec = { key, at: c.at, list: c.list.filter(ok), buf: c.buf.filter(ok), page: c.page, more: c.more, busy: false, err: "" };
  } else rec = { key, at: 0, list: [], buf: [], page: 0, more: true, busy: false, err: "" };
}
/* まだ続きがあるか（読んだページの残り＝buf か、AniList の次のページ） */
const recMore = () => !!rec && (rec.more || rec.buf.length > 0);
/* 20件そろうまで次のページ（50件ずつ）を読む（登録済み・前を見ていない続編を外した分を足す。あふれた分は次に回す）。AniList の回数制限があるので1回で4ページまで */
async function recLoad() {
  if (!rec || rec.busy || !recMore() || typeof AL === "undefined") return;
  const r = rec;
  r.busy = true;
  r.err = "";
  recDrawList();
  const o = recOwnSets();
  const ids = new Set([...r.list, ...r.buf].map(m => m.id));
  let got = 0;
  /* 前に読んだページの残りから（その後に登録した作品は外す） */
  while (got < 20 && r.buf.length) {
    const m = r.buf.shift();
    if (recSkip(m, o)) continue;
    r.list.push(m);
    got++;
  }
  try {
    for (let n = 0; n < 4 && got < 20 && r.more; n++) {
      const t = recTab();
      const d = await AL.recommend({ page: r.page + 1, sort: t.sort, scoreMin: t.scoreMin, popMin: t.popMin, ...(recSort() === "season" ? recCour() : recYearOn() ? recEraRange(recUI.era) : {}), formats: REC_FMT });
      if (rec !== r) return;
      if (!r.page) r.at = Date.now();
      r.page++;
      r.more = d.more;
      d.list.map(recSlimM).forEach(m => {
        /* 今期：点数がまだない作品は出す。点数があって基準より低い作品は外す */
        if (ids.has(m.id) || recSkip(m, o) || (t.minScore && m.averageScore && m.averageScore < t.minScore)) return;
        ids.add(m.id);
        if (got < 20) {
          r.list.push(m);
          got++;
        } else r.buf.push(m);
      });
    }
  } catch (e) {
    console.warn("AniList", e);
    if (rec !== r) return;
    r.err = AL_ERR;
  }
  r.busy = false;
  recStore();
  recDrawList();
}
/* 並び・絞り込みを変えた：最初から読み直す */
function recChanged() {
  recSave();
  recReset();
  recPop = 0;
  recOpen();
  $(".alr-body") && ($(".alr-body").scrollTop = 0);
}
function recFClose() {
  const k = recFOpen;
  recFOpen = "";
  if (rec && rec.key !== recKey()) recChanged();
  else recDrawTop();
  $(`.alsheet.rec [data-alrecf="${k}"]`)?.focus({ preventScroll: true });
}
function recPopClose() {
  const id = recPop;
  recPop = 0;
  recDrawPop();
  $(`.alsheet.rec .alr-list [data-alid="${id}"]`)?.focus({ preventScroll: true });
}
const AL_REC_ACTIONS = [
  [
    '[data-alrec="add"]',
    el => {
      /* 登録する：新作・続編と同じく、AniList の情報を入れた追加画面を開く（ステータスは未視聴） */
      const id = +alRowOf(el).dataset.alid;
      recPop = 0;
      recDrawPop(); // 小窓を画面からも消す（追加画面の上に残るため）
      close();
      openForm(null);
      form.k = "a";
      form.s = "未視聴";
      alReset();
      redrawForm();
      alPick(id);
    },
  ],
  [
    '[data-alrec="hide"]',
    el => {
      /* 非表示：新作・続編と同じ設定（master.alHide）。おすすめ・新作・続編・SERIES のどこにももう出さない */
      const id = +alRowOf(el).dataset.alid;
      master.alHide = [...new Set([...(master.alHide || []), id])];
      saveMaster();
      recPop = 0;
      if (rec) rec.list = rec.list.filter(m => m.id !== id);
      const row = $(`.alsheet.rec .alr-list [data-alid="${id}"]`),
        box = $(".alsheet.rec .alr-list");
      if (row) row.remove();
      if (box) box.dataset.n = rec.list.length;
      recStore();
      recDrawPop();
      recDrawList();
      toast("この作品を非表示にしました（もう出しません）");
    },
  ],
  [
    '[data-alrec="info"]',
    el => {
      recPop = +el.dataset.alid;
      recDrawPop();
    },
  ],
  ['[data-alrec="pclose"]', () => recPopClose()],
  [
    '[data-alrec="fopen"]',
    el => {
      const k = el.dataset.alrecf;
      if (recFOpen === k) return recFClose();
      recFOpen = k;
      recDrawTop();
      $(".alr-pop [aria-pressed]")?.focus({ preventScroll: true });
    },
  ],
  ['[data-alrec="fclose"]', () => recFClose()],
  /* 年代は1つだけ（選んだら閉じる） */
  [
    "[data-alrecy]",
    el => {
      recUI.era = +el.dataset.alrecy || 0;
      recFClose();
    },
  ],
  [
    '[data-alrec="clear"]',
    () => {
      recUI.era = 0;
      recFOpen = "";
      recChanged();
    },
  ],
  [
    '[data-alrec="retry"]',
    () => {
      if (rec) rec.err = "";
      recLoad();
    },
  ],
];

/* ---------- 登録済みのアニメ：AniList の点数・リスト数 ----------
   AniList の番号がある作品の点数・リスト数を、1週間に1回まとめて取ってこの端末に控える（新しく登録した作品の分は、そのときに足す）。
   ライブラリのグリッド（ポスターの右下に星）・リスト（タイトルの下に星と人数）・作品の詳細（タイトルとボタンの下）に出す。
   いつ確認したかは設定の「連携」に出す */
const K_ALST = "entame.al.stats.v1";
const ALST_TTL = 7 * 86400e3;
let alSt = ls.get(K_ALST) || { at: 0, m: {} },
  alStBusy = false,
  alStProg = { n: 0, of: 0 },
  alStFail = 0;
const alStIds = () => [...new Set(items.filter(i => i.k === "a" && /^\d+$/.test(String(i.al || ""))).map(i => String(i.al)))];
async function alStatsRefresh() {
  if (alStBusy || typeof AL === "undefined" || Date.now() - alStFail < 10 * 60e3) return;
  const ids = alStIds();
  const old = Date.now() - alSt.at >= ALST_TTL;
  /* 週1回の聞き直しは1分ほどかかるので、50件ごとに控える（run＝今回もう聞いた番号）。途中でアプリを閉じても、次は続きから */
  const done = new Set(old ? alSt.run || [] : []);
  const need = ids.filter(id => (old ? !done.has(id) : !(id in alSt.m)));
  if (!need.length && !old) return;
  alStBusy = true;
  alStProg = { n: old ? done.size : 0, of: old ? done.size + need.length : need.length };
  aluTick();
  try {
    for (let n = 0; n < need.length; n += 50) {
      const l = need.slice(n, n + 50);
      const got = await AL.stats(l.map(Number));
      /* 取れなかった番号（AniList から消えた作品など）も、空で覚えて聞き直さない */
      l.forEach(id => ((alSt.m[id] = got[id] || [0, 0]), done.add(id)));
      if (old) alSt.run = [...done];
      ls.set(K_ALST, alSt);
      alStProg.n += l.length;
      aluTick();
    }
    const now = new Set(alStIds());
    alSt = { at: old ? Date.now() : alSt.at || Date.now(), m: Object.fromEntries(Object.entries(alSt.m).filter(([id]) => now.has(id))) };
    ls.set(K_ALST, alSt);
    renderSoon({ sheet: 1 });
  } catch (e) {
    console.warn("AniList", e);
    alStFail = Date.now();
  }
  alStBusy = false;
  aluTick();
}
/* その作品の [点数, リスト数]（ないときは null） */
const alStOf = i => {
  if (!i || i.k !== "a" || !i.al) return null;
  const v = alSt.m[String(i.al)];
  return v && (v[0] || v[1]) ? v : null;
};
/* 前に使っていた「詳細の上の帯（横長の画像）」の控えを消す（機能はやめた） */
try {
  localStorage.removeItem("entame.al.bnr.v1");
} catch (e) {}
/* ---------- AniList の更新：設定の「連携」の一覧と、更新中の小さなお知らせ ----------
   自動で取りに行くものごとに、最後に取った日・次に取る日・進み具合を出す。
   「次」はその日に勝手に動くのではなく、その日を過ぎてから画面を開いたときに取る */
function aluRows() {
  const c = Object.entries(recCacheAll());
  const recAt = k => Math.max(0, ...c.filter(([key, v]) => key.startsWith(`["${k}"`) && v).map(([, v]) => v.at || 0));
  const days = Object.values(relDb.at);
  const need = relNeed();
  return [
    { t: "新作・来クール", s: "新作", at: alFeed ? alFeed.at : 0, next: alFeed ? alFeed.at + 12 * 3600e3 : 0, hm: true, where: "番組表かおすすめ", busy: alFeedBusy, fail: alFeedFail },
    { t: "★とリスト数", s: "★", at: alSt.at, next: alSt.at + ALST_TTL, where: "アプリ", busy: alStBusy, p: alStProg, fail: alStFail },
    { t: "今期の話題作", s: "話題作", at: recAt("season"), next: recAt("season") + REC_TTL, where: "話題作", busy: false },
    { t: "名作", s: "名作", at: recAt("best"), next: recAt("best") + REC_TTL, where: "名作", busy: false },
    { t: "関連作品", s: "関連作品", at: relDb.last || days.reduce((a, b) => Math.max(a, b), 0) * 86400e3, d: !relDb.last, next: need.ids.length || !need.all ? 0 : need.next * 86400e3, where: "おすすめ", busy: relBusy, retry: relRetry, p: relProg, fail: relFail },
  ];
}
const aluPct = p => (p && p.of ? Math.min(99, Math.floor((p.n / p.of) * 100)) : null);
const aluMd = t => {
  const d = new Date(t);
  return `${d.getFullYear() !== new Date().getFullYear() ? d.getFullYear() + "/" : ""}${d.getMonth() + 1}/${d.getDate()}`;
};
function aluListHtml() {
  const now = Date.now();
  const l = aluRows();
  const rows = l
    .map(r => {
      const pct = aluPct(r.p);
      /* つながらなかったあとは10分あけて聞き直す */
      const ng = !r.busy && r.fail && now - r.fail < 10 * 60e3;
      const next = !r.at || r.next <= now ? `次に${r.where}を開いたとき` : `${r.hm ? fmtAt(r.next) : aluMd(r.next)}以降`;
      const st = r.busy ? (r.retry ? "1分後にもう一度" : AL.waiting() ? "順番待ち" : `更新中${pct == null ? "" : ` ${pct}%`}`) : ng ? "つながりませんでした" : "";
      const sub = r.busy && r.p && r.p.of ? `${r.p.of.toLocaleString()}件中 ${r.p.n.toLocaleString()}件まで完了` : `最後：${r.at > 1 ? (r.d ? aluMd(r.at) : fmtAt(r.at)) : "まだ"}　次：${ng ? "10分ほどあとに自動で" : next}`;
      return `<div class="alu-r"><b>${r.t}</b>${st ? `<i>${st}</i>` : ""}<small>${esc(sub)}</small></div>`;
    })
    .join("");
  const busy = l.some(r => r.busy);
  return `${rows}<button type="button" class="u-btn sm" data-aluall${busy || !isSynced() ? " disabled" : ""}>${busy ? "更新しています…" : "いま全部更新する"}</button>`;
}
/* 設定の一覧に出すいまの様子。くわしい一覧は「更新の状況」を押した中の画面（setPage = "alu"） */
function aluSum() {
  const l = aluRows();
  if (l.some(r => r.busy)) return "更新中";
  return l.some(r => r.fail && Date.now() - r.fail < 10 * 60e3) ? "つながりませんでした" : `${l.length}項目`;
}
const alStSetRow = () => `<div class="setrow static">${setIc("star")}<span class="setl">AniList<small class="setsm">アニメの情報（★・新作・関連作品など）の取得</small></span></div>`;
/* 更新中のお知らせ：1秒より長くかかるときだけ出し、終わったら消す。つながらなかったときは、そのことを8秒出す。
   設定の画面では一覧に出るので出さない。関連作品の一覧を見ているときは、その画面に進み具合が出るので、関連作品の分は出さない */
let aluTm = 0,
  aluSince = 0,
  aluNg = 0, // 知らせた失敗の時刻（同じ失敗を2回知らせない）
  aluNgTil = 0;
function aluChipHtml() {
  if (state.mode === "set") return "";
  const l = aluRows().filter(r => r.busy && !(r.s === "関連作品" && rcOn() && !alRecOn()));
  if (l.length && AL.waiting()) return "AniListの順番待ち（1分ほど）";
  if (Date.now() < aluNgTil) return "AniListにつながりませんでした";
  if (!l.length) return "";
  if (l.every(r => r.retry)) return "AniListにつながりません（1分後にもう一度）";
  const p = l.filter(r => r.p && r.p.of);
  const pct = p.length === l.length ? aluPct({ n: p.reduce((a, r) => a + r.p.n, 0), of: p.reduce((a, r) => a + r.p.of, 0) }) : null;
  return `${l.map(r => r.s).join("・")}を更新中${pct == null ? "" : ` ${pct}%`}`;
}
function aluTick() {
  clearTimeout(aluTm);
  const now = Date.now();
  const box = $(".alu");
  if (box) {
    const h = aluListHtml();
    if (box._h !== h) box.innerHTML = box._h = h; // 同じ中身なら触らない（押している途中のボタンを消さない）
  }
  const sum = $("#aluSum");
  if (sum && sum.textContent !== aluSum()) sum.textContent = aluSum();
  const busy = alFeedBusy || alStBusy || relBusy;
  aluSince = busy ? aluSince || now : 0;
  const ng = Math.max(alFeedFail, alStFail, relFail);
  if (ng > aluNg) {
    aluNg = ng;
    aluNgTil = now + 8e3;
  }
  /* 動いている間は、画面を移ったときもすぐ出るように見直し続ける */
  if (busy || now < aluNgTil) aluTm = setTimeout(aluTick, 500);
  const t = now < aluNgTil || (busy && (AL.waiting() || now - aluSince >= 1000)) ? aluChipHtml() : "";
  let el = $("#aluChip");
  if (!t) return void el?.remove();
  if (!el) {
    el = document.createElement("div");
    el.id = "aluChip";
    el.setAttribute("role", "status");
    document.body.append(el);
  }
  if (el.textContent !== t) el.textContent = t;
}
/* いま全部更新する：控えの日付を古くして、ふだんと同じ取り方で取り直す（途中で閉じても続きから）。話題作・名作は、次に開いたときに取り直す */
function aluAll() {
  if (navigator.onLine === false) return toast("インターネットにつながっていません");
  alFeedFail = alStFail = relFail = aluNgTil = 0;
  alSt.at = 1;
  delete alSt.run;
  ls.set(K_ALST, alSt);
  Object.keys(relDb.at).forEach(id => (relDb.at[id] = 0));
  relStale = 1e6;
  relSave();
  ls.set(K_RECC, {});
  rec = null;
  alRefresh(true);
  alStatsRefresh();
  relScan();
  toast("更新を始めました（3分ほど）");
}
document.addEventListener("click", e => e.target.closest("[data-aluall]") && aluAll());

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
/* 登録済みの作品の「関連作品」（旧作・別版など）に入れてある作品か → 調べる関数。
   作品番号が同じ／番号がなければ、タイトルが同じで年も同じ・タイトルの始まりが同じで開始日も同じ */
function relbHas() {
  const l = items.filter(i => i.k === "a").flatMap(i => (i.relb || []).map(b => ({ al: b.al, n: alNorm(b.t || ""), from: b.from || "" })));
  return m =>
    l.some(b => {
      if (b.al) return b.al === m.id;
      if (!b.n) return false;
      const d = alYmdFull(m.startDate),
        y = String(m.startDate?.year || m.seasonYear || ""),
        ns = alNames(m);
      return (d && d === b.from && ns.some(x => alSame(x, b.n))) || (ns.includes(b.n) && (!b.from || !y || b.from.slice(0, 4) === y));
    });
}
/* 別版を、つながっている登録済みの作品の「関連作品」に入れる（タイトル・放送形態・放送期間。主題歌は詳細で入れる） */
function relbAdd(x) {
  const m = x.m,
    id = x.seq.base.id,
    from = alYmdFull(m.startDate),
    to = alYmdFull(m.endDate);
  const cur = () => (items.find(i => i.id === id) || {}).relb || [];
  saveTitle(id, { relb: [...cur(), { t: alTitle(m), md: AL_MEDIA[m.format] || "", from, to: to === from ? "" : to, songs: [], al: m.id }] });
  toastUndo(`「${x.seq.base.t}」の関連作品に入れました`, () => saveTitle(id, { relb: cur().filter(b => b.al !== m.id) }));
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
  const isSingle = !ser && nofHas(it, "ser");
  /* アプリの作品（同じシリーズ。シリーズがなければこの作品だけ） */
  const mine = ser ? items.filter(i => i.series === ser) : [];
  if (!mine.some(i => i.id === it.id)) mine.push(it);
  /* シリーズ専用タブ：SERIESロゴは省き、見出し行にシリーズ名・「シリーズを見る」・編集ボタンをそろえる */
  const head = `<div class="ich">${
    ser ? `<b class="sern">${esc(ser)}</b>` : isSingle ? `<span class="di-single">単発</span>` : `<span class="tk-chip miss">シリーズ 未登録</span><button type="button" class="tk-yb" data-cardgo="fSeries">シリーズを登録</button>`
  }${ser ? `<button type="button" class="u-btn sm iser-go" data-series="${esc(ser)}">シリーズを見る</button>` : ""}</div><div class="sersub static"><span>${ser ? "シリーズの作品" : isSingle ? "単発作品" : "この作品"}</span><small>${mine.length}作品</small><span class="u-seg vtx" role="group" aria-label="AniListのつながり"><button type="button" data-seral="0" aria-pressed="${!serUI.al}">アプリ</button><button type="button" data-seral="1" aria-pressed="${serUI.al}">AniList</button></span></div>`;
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
        const hide = new Set([...(master.alHide || []), ...(it.alHide || [])]),
          inRelb = relbHas();
        r.list
          .filter(n => AL_REL_LAB[n.rel] && !alOwnOf(n) && !inRelb(n))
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
/* アプリの作品の行（押すとその作品の詳細。開いている作品は「この作品」。plain＝関連作品の小窓：押せない） */
function serAppRow(i, it, plain) {
  const cur = i.id === it.id;
  const sub = [MEDIA_LAB[mediaOf(i).media] || "", serWhen(i)].filter(Boolean).join("・");
  const im = posterTag(i, "s", "serimi");
  return `<div class="serit${cur ? " cur" : " has"}"${cur || plain ? "" : ` role="button" tabindex="0" data-relopen="${esc(i.id)}"`}><span class="serim">${im}</span><span class="sertx"><b>${esc(i.t)}</b><small>${esc(sub)}</small></span><span class="serr">${cur ? `<span class="sertag cur">この作品</span>` : stPill(i)}</span></div>`;
}
/* AniList の未登録の作品の行（押すと新規登録の画面。「非表示」でこの作品の詳細には出さない） */
function serAlRow(n) {
  const yr = n.seasonYear || n.startDate?.year;
  const sub = [AL_FMT[n.format] || n.format, yr ? `${yr}年` : "", AL_REL_LAB[n.rel] || ""].filter(Boolean).join("・");
  const im = n.coverImage?.medium ? `<img src="${esc(n.coverImage.medium)}" alt="" loading="lazy" onerror="this.remove()">` : "";
  return `<div class="serit al" role="button" tabindex="0" data-alreladd="${n.id}"><span class="serim">${im}</span><span class="sertx"><b>${esc(alTitle(n))}</b><small>${esc(sub)}</small></span><span class="serr"><span class="sertag">未登録</span><button type="button" class="serbtn" data-alhide="${n.id}" data-altitle="${esc(alTitle(n))}">非表示</button></span></div>`;
}
