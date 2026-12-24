/* ===================== 作品の詳細：基本情報のカード・前後の作品への移動・ステータス・保存 =====================
   話数（視聴チェック・話数の編集・〇〇編）は episodes.js、各話リストの貼り付けは epaste.js */
let dTabBack = ""; // 編集画面から詳細に戻るときに開くタブ（close で控える）
let muTab = ""; // 詳細画面の主題歌タブ内で選択中の種類（""＝すべて）
let openId = null, // 開いている作品
  epEdit = null; // 話数の編集中の下書き
let stMenu = false; // 視聴ステータスの選択肢を開いているか
let navIds = []; // 詳細を開いた画面に出ていた作品の並び（前・次の作品へ移る順）
/* 前・次の作品の並び：一覧・番組表に出ている順に（同じ作品は1回、list にない id は除く）
   シリーズの一覧（xser）は、見出しを閉じているクールや「さらに表示」の先の作品も含めて、シリーズの作品を全部たどれるようにする */
function uniqIds(ids, list) {
  const seen = new Set();
  return ids.filter(id => !seen.has(id) && seen.add(id) && list.some(x => x.id === id));
}
const domIds = k => [...document.querySelectorAll(`#main [data-${k}]`)].map(el => el.dataset[k]);
const screenIds = () => uniqIds(xserAllIds() || domIds("id"), items);
const ytScreenIds = () => uniqIds(domIds("yt"), ytItems);
function neighbors(ids, id) {
  const i = ids.indexOf(id);
  return i < 0 ? [null, null] : [ids[i - 1] || null, ids[i + 1] || null];
}
/* 話数の編集などの途中か（途中は前・次の作品へ移らない） */
const epBusy = () => !!(epEdit || arcEdit || slotEdit || subPaste);
const detailBusy = () => epBusy() || !!(form && (form.inline || form.full));
const ytBusy = () => !!(yform && yform.inline);
/* 詳細の見出しの「前の作品」「次の作品」ボタン */
const navBtns = (nv, busy) =>
  [-1, 1].map(d => {
    const lab = d < 0 ? "前の作品" : "次の作品";
    return `<button type="button" class="u-btn icon sm dnav" data-dnav="${d}" aria-label="${lab}" title="${lab}${TOUCH ? "" : `（${d < 0 ? "←" : "→"}キー）`}" ${nv[d < 0 ? 0 : 1] && !busy ? "" : "disabled"}>${CHEV(d)}</button>`;
  }).join("");
/* 詳細を開いたまま一覧が変わったとき（シリーズの絞り込みの解除・絞り込みや並び替えの変更など）：
   開いている作品が新しい一覧にあれば、前・次の並びを新しい一覧にそろえ、矢印の押せる／押せないも直す */
function navResync() {
  const nav = (ids, cur, set, busy) => {
    if (!cur || !ids.includes(cur)) return;
    set(ids);
    const i = ids.indexOf(cur);
    document.querySelectorAll("#layer .dnav").forEach(b => (b.disabled = busy || !ids[+b.dataset.dnav < 0 ? i - 1 : i + 1]));
  };
  if (openId && $("#sheetIn")) nav(screenIds(), openId, l => (navIds = l), detailBusy());
  else if (ytOpen && $("#ytIn")) nav(ytScreenIds(), ytOpen, l => (ytNavIds = l), ytBusy());
}
/* 基本情報：放送・主題歌・リンクのカード。カードの「編集」ボタンで、そのカードの項目をその場で編集 */
/* 配信ボタンの名前：配信サイトが1つだけならその名前、それ以外は「配信」 */
function vodName(it) {
  const m = mediaOf(it);
  const l = [...new Set(m.media === "stream" ? m.plat : m.vods)];
  return l.length === 1 ? l[0] : "配信";
}
/* 関連作品の小見出し（OP・EDなど）で開いている種類。最初はたたんだ状態 */
const rbUnfold = new Set();
/* 公式サイトを Safari で開く：ホーム画面に入れたアプリ（iPhone・iPad）だけ。ふつうに開くとアプリの中の画面で開くため。
   x-safari-https:// は Apple の説明にない開き方なので、開かなかったら知らせて、次に押したときはふつうに開く */
let safariNg = 0;
document.addEventListener("click", e => {
  const a = e.target.closest?.("a[data-safari]");
  if (!a || navigator.standalone !== true || !/^https?:/.test(a.href)) return;
  if (Date.now() - safariNg < 20e3) return void (safariNg = 0);
  e.preventDefault();
  let left = false;
  const go = () => (left = true);
  addEventListener("blur", go, { once: true });
  addEventListener("pagehide", go, { once: true });
  document.addEventListener("visibilitychange", go, { once: true });
  location.href = "x-safari-" + a.href;
  setTimeout(() => {
    removeEventListener("blur", go);
    removeEventListener("pagehide", go);
    document.removeEventListener("visibilitychange", go);
    if (left) return;
    safariNg = Date.now();
    toast("Safariで開けませんでした。もう一度押すと、アプリの中で開きます");
  }, 1500);
});
/* 外部リンクのアイコン（公式サイト＝外に開く、配信＝再生）。YouTubeの詳細でも使う */
const IC_EXT = `<svg class="iic" viewBox="0 0 16 16" aria-hidden="true"><path d="M9.5 2.5h4v4M13.5 2.5 7.5 8.5M12 9.5v3a1 1 0 0 1-1 1H3.5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const IC_PLAY = `<svg class="iic ply" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="currentColor"/><path d="M6.5 5.2v5.6L11 8z" fill="#fff"/></svg>`;
/* 要確認の「!」：押すとその下に補足が開く（もう一度押すと閉じる）。開いた補足は作品を開いている間だけ覚える */
const wnOpen = new Set();
const wnMark = key => `<button type="button" class="wnm${wnOpen.has(key) ? " on" : ""}" data-wn="${esc(key)}" aria-expanded="${wnOpen.has(key)}" aria-label="要確認の補足">!</button>`;
const wnNote = (key, html) => (wnOpen.has(key) && html ? `<div class="wnn">${html}</div>` : "");
/* 要確認の項目ごとの補足の文（入力・「なし」のボタン付き） */
const WN_TX = {
  クールのずれ: "最初のクールが開始日の季節と合っていません",
  配信URLのずれ: "配信URLのサイトが配信サイトに入っていません",
  ステータス: "視聴ステータスが未設定です",
  "OP・ED・主題歌": "曲が登録されていません",
};
function wnText(it, x) {
  const tx = x.k === "ステータスのずれ" ? (it.s === "視聴中" ? "視聴中ですが、チェックした話がありません" : `${stLabel(it.s || "未視聴")}ですが、チェックした話があります`) : WN_TX[x.k] || `${x.k}が未入力です`;
  const go = x.j ? `<button type="button" data-jump="${x.j}">入力する</button>` : "";
  const nb = x.ns ? `<button type="button" data-nosong="all">なし</button>` : x.n === "eps" && !epNofOk(it) ? "" : x.n ? `<button type="button" data-nof="${x.n}">なし</button>` : "";
  return `<p>${esc(tx)}${go}${nb}</p>`;
}
/* 作品情報の各行のアイコン（作品・時刻・期間・放送局・シリーズ・評価・リンク） */
const DI_SVG = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const DI_IC = {
  tag: DI_SVG('<path d="M3 12V5a2 2 0 0 1 2-2h7l9 9-9 9z"/><circle cx="8" cy="8" r="1.5"/>'),
  time: DI_SVG('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  per: DI_SVG('<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
  st: DI_SVG('<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M8 3l4 3 4-3"/>'),
  ser: DI_SVG('<path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5"/>'),
  star: DI_SVG('<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>'),
  lnk: DI_SVG('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
};
/* 作品の札「✦ アニメ｜📺 TV」の大分類・放送形態（mediaLabOf の2つ目）のアイコン */
const KIND_IC = {
  a: DI_SVG('<path d="M12 3l1.8 4.7L18.5 9l-4.7 1.8L12 15.5l-1.8-4.7L5.5 9l4.7-1.3z"/><path d="M18 15l.8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8z"/>'),
  d: DI_SVG('<rect x="3" y="9" width="18" height="11" rx="2"/><path d="M3 9l3-5 4 4 4-4 4 4"/>'),
  f: DI_SVG('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>'),
  r: DI_SVG('<circle cx="12" cy="12" r="9"/><path d="M8 14a5 5 0 0 0 8 0M9 9.5h.01M15 9.5h.01"/>'),
};
const MEDIA_IC = {
  tv: DI_IC.st,
  sp: DI_IC.st,
  stream: DI_SVG('<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M10 9l4 2-4 2z"/><path d="M8 21h8"/>'),
  movie: DI_SVG('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16"/>'),
  ova: DI_SVG('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/>'),
  reg: DI_SVG('<path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3"/><path d="M18 3v4h-4M6 21v-4h4"/>'),
};
/* 放送枠の移り変わり [{a, d（その枠の最初の放送日）, e（最後の放送日）, dow, time}]（1つ目は開始日から） */
function slotHist(it) {
  const f = normDate(it.from || "");
  const l = episodes(it);
  const h = [{ a: 1, d: f, dow: it.dow >= 0 ? it.dow : f ? (dayNo(f) + 3) % 7 : -1, time: it.time || "" }];
  slotsOf(it).forEach(r => {
    const p = h[h.length - 1];
    h.push({ a: r.a, d: slotDayOf(l, r.a) || r.d || "", dow: r.dow >= 0 ? r.dow : p.dow, time: r.time || p.time });
  });
  /* 終わりの日＝次の枠の前の、日付のある最後の話 */
  h.forEach((r, i) => {
    const nx = h[i + 1];
    if (!nx) return;
    const pv = l.filter(e => e.t && !e.na && epNum(e.n) != null && epNum(e.n) < nx.a).pop();
    r.e = pv ? jst(pv.t).day : "";
  });
  return h;
}
/* 2010/03/30（同じ年の終わりの日は 03/30） */
const ymdShow = (d, same) => (same && same.slice(0, 4) === d.slice(0, 4) ? d.slice(5) : d).replace(/-/g, "/");
function infoCards(it, { md, ns, mv, stv, cs, songRows, lnk }) {
  const un = t => `<span class="unset">${t}</span>`;
  const nn = t => `<span class="nosong">${t}</span>`;
  const per = periodOf(it);
  const cour = cs.map(courLabel).join("・");
  const m = mediaOf(it);
  /* 中身を押しても編集画面は出さない（編集は見出しの右の「編集」ボタンから） */
  /* ks＝この行に出す要確認の項目名。あれば項目名の横に「!」、押すと下に補足 */
  const ms = missingOf(it);
  /* 未入力は点線の札、要確認は「!」（押すとカードの中に補足）。ks＝その場所に出す要確認の項目名 */
  const notes = [];
  const mk = (key, ks) => {
    const l = ms.filter(x => ks.includes(x.k));
    if (!l.length) return "";
    notes.push(wnNote(key, l.map(x => wnText(it, x)).join("")));
    return wnMark(key);
  };
  const tkMiss = (t, key, ks) => `<span class="tk-ms"><span class="tk-chip miss">${t}</span>${mk(key, ks)}</span>`;
  const TIMEK = ["放送時間", "配信時間", "放送クール", "クールのずれ"];
  const rows = [];
  /* 1行＝色つきの丸アイコン（ic＝種類）＋小さな項目名＋中身。c＝行の種類（PCの列の幅） */
  const addRow = (lab, val, ic, c) => rows.push(`<div class="dinfo-row${c ? ` ${c}` : ""}"><i class="dinfo-ic ic-${ic}" aria-hidden="true">${DI_IC[ic]}</i><span class="dinfo-k">${lab}</span><div class="dinfo-v">${val}</div></div>`);
  const dd = x => x.replace(/（.）/, "").trim();
  const listVal = (l, html, nofKey, lab, ks) =>
    l.length ? html() : nofHas(it, nofKey) ? `<span class="nosong">なし</span>` : tkMiss("未設定", "r:" + lab, ks);

  /* 1. 作品：つながった札「✦ アニメ｜📺 TV」と、その下に放送局（ドラマは放送枠も） */
  const mlab = mediaLabOf(it);
  const kName = KIND_LAB[it.k] || "ドラマ";
  const pill = `<span class="wkj"><b>${KIND_IC[it.k] || ""}${esc(kName)}</b>${mlab ? `<span>${MEDIA_IC[mlab[1]] || ""}${esc(mlab[0])}</span>` : ""}</span>`;
  let st = "";
  if (md !== "stream" && hasSt(md) && !(!m.stations.length && nofHas(it, "st") && !(it.k === "d" && it.slot))) {
    st =
      listVal(m.stations, () => m.stations.map(x => `<span class="di-stchip">${logoImg(x)}${esc(x)}</span>`).join("") + mk("r:放送局", ["放送局"]), "st", "放送局", ["放送局"]) +
      (it.k === "d" ? (it.slot ? `<span class="di-slot">${esc(it.slot)}</span>` : nofHas(it, "slot") ? "" : tkMiss("枠 未設定", "r:放送枠", [])) : "");
  }
  addRow("作品", `<div class="wk-col"><div class="wk-l1">${pill}</div>${st ? `<div class="wk-l2"><span class="wk-st">${st}</span></div>` : ""}</div>`, "tag", "r-work");

  /* 2. 放送：毎週の作品（TV・配信）は「毎週 日曜 16:30」、その下に「開始日 〜 終了日」（同じ年なら終了日の年を省く）、その下にクール。
     放送枠が変わった作品は、たためる「これまでの放送枠」（曜日・時刻と、その枠の日付） */
  const one = epSingle(it);
  const airRow = ["tv", "stream"].includes(md) && !ns && !one;
  const perLab = mv ? "公開日" : one ? "配信日" : md === "sp" ? "放送日" : md === "ova" ? "発売日" : md === "stream" ? "配信期間" : md === "reg" ? "記録開始" : "放送期間";
  const perKs = ["開始日", "公開日", "発売日", "放送日", ...(md === "sp" ? ["放送時間"] : [])];
  if (airRow) {
    const h = slotHist(it),
      cur = h[h.length - 1];
    const big = cur.dow >= 0 || cur.time ? `<b class="inum wk-big nw">毎週${cur.dow >= 0 ? ` ${DOW[cur.dow]}曜` : ""}${cur.time ? ` ${esc(cur.time)}` : ""}</b>` : "";
    const tx = (it.time || nofHas(it, "time") ? "" : `<span class="tk-chip miss">未設定</span>`) + mk("r:時間", TIMEK);
    const [p1, p2] = per ? per.split(" 〜 ") : [];
    const f = normDate(it.from || "");
    const s1 = f ? fmtDW(f) : p1 ? dd(p1) : "";
    let s2 = p2 ? dd(p2) : "";
    if (s2 && s1 && s2.slice(0, 5) === s1.slice(0, 5)) s2 = s2.slice(5);
    const pm = mk("r:期間", perKs);
    const pv = s1 ? `<span class="inum nw">${esc(s1)}</span><span class="inum nw"><span class="wk-tl">〜</span>${s2 ? esc(s2) : "未定"}</span>${pm}` : `${tkMiss("未設定", "r:期間0", [])}${pm}`;
    const sl =
      h.length > 1
        ? `<details class="wk-sl"><summary>${FOLD_IC}これまでの放送枠 ${h.length - 1}回変更</summary><div class="wk-slh">${h
            .slice()
            .reverse()
            .map((x, i) => `<div class="${i ? "" : "now"}"><b>${x.dow >= 0 ? DOW[x.dow] : ""} ${esc(x.time)}</b><span class="inum">${x.d ? ymdShow(x.d) : `${x.a}話`}〜${x.e ? ymdShow(x.e, x.d) : ""}</span></div>`)
            .join("")}</div></details>`
        : "";
    /* スマホ・iPad縦は、放送クールを曜日・時刻の横に */
    const cr = cour ? `<span class="wk-cour">${esc(cour)}</span>` : "",
      crUp = !IS_PC() && (big || tx) ? cr : "";
    addRow(md === "stream" ? "配信" : "放送", `<div class="wk-col">${big || tx ? `<div class="wk-l1">${big}${tx}${crUp}</div>` : ""}<div class="wk-l2">${pv}</div>${cr && !crUp ? `<div class="wk-l2">${cr}</div>` : ""}${sl}</div>`, "time", "r-air");
  } else if (md !== "reg") {
    /* 毎週でない作品：放送日・公開日などの1行（毎週の番組は放送回の一覧があるので、記録を始めた日は出さない） */
    const sp = md === "sp";
    const pm = mk("r:期間", perKs);
    /* TV SP：放送日の横に放送時間（1回だけの放送なので曜日はなし） */
    const spT = !sp ? "" : it.time ? ` <b class="inum">${esc(it.time)}</b>` : nofHas(it, "time") ? "" : ` <span class="tk-ms"><span class="tk-chip miss">時間 未設定</span>${pm}</span>`;
    if (!per) addRow(perLab, `${tkMiss("未設定", "r:期間0", [])}${pm}`, "per");
    else if (per.includes(" 〜 ")) {
      const [p1, p2] = per.split(" 〜 ");
      addRow(perLab, `<span class="di-per"><b class="inum">${esc(dd(p1))}</b><span class="di-tilde">〜</span><b class="inum${p2 ? "" : " tk-open"}">${p2 ? esc(dd(p2)) : "未定"}</b></span>${pm}`, "per");
    } else addRow(perLab, `<span class="di-per"><b class="inum">${esc(dd(per))}</b>${spT}</span>${spT.includes("tk-ms") ? "" : pm}`, "per");
  }

  /* 3. 評価：AniList の点数とリスト数 */
  const av = alStOf(it);
  if (av) addRow("評価", `<div class="wk-col">${av[0] ? `<div class="wk-l1"><span class="wk-sc">★${av[0]}</span></div>` : ""}${av[1] ? `<div class="wk-sub">リスト ${alPopFmt(av[1])}</div>` : ""}</div>`, "star", "r-rate");

  /* 配信サイトの行は出さない（配信URLから決まる。上の「〇〇で見る」ボタンだけにする） */

  /* 4. シリーズ（アニメは専用タブにあるため、アニメ以外のみ表示。毎週の番組は持たない） */
  if (it.k !== "a" && md !== "reg") {
    const serHtml = it.series
      ? `<button type="button" class="tk-chip tk-go" data-series="${esc(it.series)}">${esc(it.series)} ›</button>`
      : nofHas(it, "ser")
        ? `<span class="di-single">単発</span>`
        : it.k === "d"
          ? ""
          : tkMiss("未設定", "r:シリーズ", []);
    if (serHtml) addRow("シリーズ", serHtml, "ser");
  }

  /* 5. 公式サイト・配信URLの要確認があるときだけ行を追加 */
  const missLnk = [];
  if (ms.some(x => x.k === "公式サイト")) missLnk.push(tkMiss("公式サイト 未設定", "r:公式サイト", ["公式サイト"]));
  if (ms.some(x => x.k === "配信URL" || x.k === "配信URLのずれ")) missLnk.push(tkMiss(`配信URL ${it.vurl ? "確認" : "未設定"}`, "r:配信URL", ["配信URL", "配信URLのずれ"]));
  /* 横に並べると幅が足りず隣と重なるので、下の段に分ける */
  const main = rows.splice(0);
  if (missLnk.length) addRow("リンク確認", missLnk.join(""), "lnk");

  /* 見出しの行：クールだけ（放送の行がない作品）。ジャンルは作品の行、評価は評価の行 */
  const hdCour = !airRow && !ns && cour && md !== "reg" ? `<span class="di-cour">${esc(cour)}</span>` : "";
  /* 配信・公式サイトのボタンは、作品情報の上 */
  const bc = `<div class="icard ibc">${hdCour ? `<div class="ich">${hdCour}</div>` : ""}${lnk ? `<div class="dtbtns ilnk">${lnk}</div>` : ""}<div class="dinfo-list">${main.join("")}</div>${rows.length ? `<div class="dinfo-list dinfo-l2">${rows.join("")}</div>` : ""}${notes.join("")}</div>`;
  /* 曲の話数の要確認（core.js の「曲の話数」と同じ判定） */
  const sgMax = Math.max(0, ...episodes(it).filter(e => !e.sp).map(e => epNum(e.n)).filter(n => n != null));
  const sgOver = x => sgMax > 0 && [x.a, x.b, ...exOf(x).flatMap(r => [r.a, r.b])].some(v => v != null && +v > sgMax);
  /* 主題歌：案Cテイスト（種類ミニタブ＋色バッジ＋点線区切りでスッキリ表示） */
  const epT = t => String(t).replace(/話$/, "").replace(/〜/g, "–");
  const types = [...new Set(songRows.map(r => r.k))];
  const curMu = muTab && types.includes(muTab) ? muTab : "";
  const muTabs =
    types.length > 1
      ? `<div class="sgtabs dmu-tabs" role="tablist" aria-label="主題歌の種類">${[["", "すべて", songRows.length], ...types.map(k => [k, k, songRows.filter(r => r.k === k).length])]
          .map(([v, lab, n]) => `<button type="button" role="tab" class="sgtab ${v ? SG_CLS[v] || "" : "all"}${curMu === v ? " on" : ""}" data-mutab="${esc(v)}" aria-selected="${curMu === v}">${esc(lab)}<small>${n}</small></button>`)
          .join("")}</div>`
      : "";
  const shownSongs = curMu ? songRows.filter(r => r.k === curMu) : songRows;
  const songs = shownSongs.length
    ? `${muTabs}<div class="dmu-list">${shownSongs
        .map((r, idx) => {
          const { st, ar } = songTA(r.x);
          const sw = [];
          if (st.trim() && !ar.trim()) sw.push("アーティストが未入力です");
          if (!st.trim() && ar.trim()) sw.push("曲名が未入力です");
          if (sgOver(r.x)) sw.push(`使われた話が、登録されている話数（${sgMax}話）を超えています`);
          const sk = "s:" + r.i;
          const swHtml = sw.length ? wnNote(sk, `<p>${sw.map(esc).join("<br>")}<button type="button" data-jump="sgList">入力する</button></p>`) : "";
          const eps = r.rng.length ? `<span class="tk-eps">${r.rng.map((t, j) => `<span class="tk-ep${j === r.now ? " now" : ""}">${esc(epT(t))}</span>`).join("")}</span>` : "";
          return `<div class="dmu-row${idx ? " dmu-div" : ""}${songRows.nowN == null ? "" : r.now >= 0 ? " isnow" : " notnow"}"><div class="dmu-top"><span class="sgc-badge ${SG_CLS[r.k] || ""}">${esc(r.k)}</span>${eps}${sw.length ? wnMark(sk) : ""}</div><div class="dmu-main"><b>${st.trim() ? esc(st) : un("曲名 未設定")}</b>${ar.trim() ? `<small>${esc(ar)}</small>` : ""}</div></div>${swHtml}`;
        })
        .join("")}</div>`
    : "";

  /* 関連作品（旧作・再放送など）：MUSICの中に点線で区切って、タイトルと放送期間の下に曲を並べる */
  const rbRng = x => (x.a == null ? "" : x.b == null || x.b === x.a ? `${x.a}話${x.b == null && x.a !== 1 ? "〜" : ""}` : `${x.a}〜${x.b}話`);
  /* 関連作品：見出し（タイトル・放送期間）の下に、OP・EDなどの小見出し。小見出しは最初たたんだ状態で、押すと開く（開いた種類はアプリを開いている間覚える） */
  const relb = (it.relb || [])
    .map((r, k) => {
      /* 終了日がなければ開始日だけ（「〜」は付けない） */
      const per = r.from && !r.to ? fmtDW(r.from) : r.from || r.to ? `${r.from ? fmtDW(r.from) : ""}〜${fmtDW(r.to)}` : "";
      const name = esc(r.t || "関連作品");
      const hd = `<div class="irbh"><span class="irbtx"><span class="irbn">${MEDIA_LAB[r.md] ? `<span class="mtag m-${r.md}">${MEDIA_LAB[r.md]}</span>` : ""}${name}</span>${per ? `<span class="irbd inum">${esc(per)}</span>` : ""}</span><button type="button" class="u-btn sm iedit" data-jump="relb" data-rbk="${k}" aria-label="${name}を編集">編集</button></div>`;
      const sl = r.songs || [];
      const rows = sl
        .map((x, j) => {
          const t = x.type || "";
          const cnt = sl.filter(q => (q.type || "") === t).length;
          const fk = "rb:" + t,
            fold = !rbUnfold.has(fk);
          const head =
            j === 0 || (sl[j - 1].type || "") !== t
              ? `<button type="button" class="imt ${SG_CLS[t] || ""}" data-rbtfold="${esc(fk)}" aria-expanded="${!fold}"><b>${esc(t)}</b><small>${cnt}曲</small>${FOLD_IC}</button>`
              : "";
          if (fold) return head;
          const { st, ar } = songTA(x);
          const rg = rbRng(x);
          return `${head}<div class="imsg ${SG_CLS[t] || ""}"><span class="imn">${st.trim() ? `『${esc(st)}』` : un("曲名 未設定")}${ar.trim() ? `<span class="iarn">${esc(ar)}</span>` : ""}</span>${rg ? `<span class="ima"><span class="ieps"><span class="iep inum">${esc(rg)}</span></span></span>` : ""}</div>`;
        })
        .join("");
      return `<div class="irb">${hd}${rows}</div>`; // 曲がなければタイトル・放送期間だけ
    })
    .join("");
  /* 関連作品は小見出しの下に、1作品ずつ薄い背景の枠で囲む */
  const relbBox = relb ? `<div class="irbs"><div class="irbl">関連作品</div>${relb}</div>` : "";
  /* 曲が1曲もなくてもカードは出す（「編集」ボタンから登録できるように） */
  const noSm = ms.find(x => x.k === "OP・ED・主題歌");
  const noS = !songs && ((it.noSongs || []).length ? nn("OP・ED・主題歌 なし") : `${un("未登録")}${noSm ? wnMark("r:曲") : ""}`);
  const mu = `<div class="icard imusic"><div class="ich">${songRows.nowN != null ? `<span class="inow">${songRows.nowN}話で流れた曲</span>` : `<span class="ich-sub">${songRows.length ? `全${songRows.length}曲` : "主題歌"}</span>`}</div>${songs || `<p class="inos">${noS}</p>${noSm ? wnNote("r:曲", wnText(it, noSm)) : ""}`}${relbBox}</div>`;
  const sr = it.k === "a" ? seriesCardHtml(it) : "";
  return { bc, mu, sr };
}
/* 前・次の矢印（文字だと丸の中で上下左右にずれるので図形で描く） */
const CHEV = d => `<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="${d < 0 ? "M10 3 5 8l5 5" : "M6 3l5 5-5 5"}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
/* タブは上の段（ジャンル・ステータス・編集など）のすぐ下に固定する。上の段の高さを --dhh に入れておく */
function syncDhh() {
  const sh = $("#layer .sheet"),
    hd = sh && sh.querySelector(".dhead");
  fitTitle();
  if (hd) sh.style.setProperty("--dhh", hd.offsetHeight + "px");
  /* 作品の詳細：下にスクロールしても上（ポスター・タイトル・配信ボタン・タブ）を残す。上の部分の高さを --dth に、
     もともとある位置（スクロールしていないとき）を --dtx に入れて、タブをその真下に止める（YouTube の詳細は前のまま） */
  const hx = sh && sh.querySelector(".dhx:not(.yhx)");
  if (!hx) return;
  if (!sh.scrollTop) sh.style.setProperty("--dtx", Math.round(hx.getBoundingClientRect().top - sh.getBoundingClientRect().top - sh.clientTop) + "px");
  sh.style.setProperty("--dth", hx.offsetHeight + "px");
}
/* 詳細のタイトルが長いとき：3行を超えたら文字を小さくして2行に収める。15px より小さくなるなら、13px までで3行に収める。
   それでも入りきらないときは 13px の3行で切る
   （全文はコピーのボタンで取れる）。作品の詳細・YouTube の詳細で共通 */
const TITLE_MIN2 = 15,
  TITLE_MIN3 = 13;
let fitMemo = null; // 前に合わせた結果 { key, fs, cls }（同じタイトル・同じ幅なら測り直さない）
function fitTitle() {
  const h = $("#layer .sheet .dhx h3");
  if (!h || !h.offsetParent) return;
  const key = `${h.textContent}|${innerWidth}|${document.fonts ? document.fonts.status : ""}`;
  if (fitMemo && fitMemo.key === key) {
    h.style.fontSize = fitMemo.fs;
    h.classList.remove("clamp3");
    if (fitMemo.cls) h.classList.add(...fitMemo.cls.split(" "));
    return;
  }
  fitTitleMeasure(h);
  fitMemo = { key, fs: h.style.fontSize, cls: h.classList.contains("clamp3") ? "clamp3" : "" };
}
function fitTitleMeasure(h) {
  h.style.fontSize = "";
  h.classList.remove("clamp3");
  const lines = () => Math.round(h.getBoundingClientRect().height / (parseFloat(getComputedStyle(h).lineHeight) || 1));
  if (lines() <= 3) return;
  const base = Math.round(parseFloat(getComputedStyle(h).fontSize));
  const tries = [
    [2, TITLE_MIN2],
    [3, TITLE_MIN3],
  ];
  for (const [max, min] of tries) {
    for (let fs = base - 1; fs >= min; fs--) {
      h.style.fontSize = fs + "px";
      if (lines() <= max) return;
    }
  }
  h.style.fontSize = TITLE_MIN3 + "px";
  h.classList.add("clamp3");
}
addEventListener("resize", () => syncDhh());
/* 書体の読み込みが終わったら、タイトルの大きさを合わせ直す（読み込み前の書体で測るとずれるため） */
if (document.fonts) document.fonts.ready.then(() => syncDhh());
/* 作品詳細：左に縦の画像と配信・公式サイト、右に情報。ステータスは上の段（前後の矢印の左）。
   PC（幅1024px以上）は2列で、タブ（話数・主題歌・シリーズ）も右の列、左の列はスクロールしても付いてくる。
   それより狭いときは画像と情報を横に並べ、タブはその下に幅いっぱい */
/* 左の列の縦の画像：あれば押すと大きく表示（変更・外すはそこから）、なければ押すと追加 */
const dPoster = it =>
  it.img
    ? `<button type="button" class="dposter" data-imgview="1" aria-label="画像を大きく表示">${imgTag(it, "l", "dposti")}</button>`
    : `<button type="button" class="dposter none" data-imgadd="1">${IMG_ICON}<span>画像を追加</span></button>`;
function renderDetail(it) {
  /* 全体の編集中：同じ画面がそのまま編集画面になる（中身は form.js の formHtml） */
  if (form && form.full && form.id === it.id) return renderDEdit(it);
  const cs = coursOf(it);
  /* 最初・最後が空の曲は、話数リストの最初・最後の話を入れて出す（保存は空のまま。話数が増えると表示も変わる） */
  const sl = songsOf(it);
  /* 1曲1行：曲名／アーティスト・使われた話。同じ種類が複数ある作品だけ話数の列を出す */
  const byType = SONG_TYPES.map(tp => [tp, sl.map((x, k) => [x, k]).filter(([x]) => x.type === tp)]);
  /* 話数の列：話が2話以上ある作品は常に出す */
  const showRng = episodes(it).length > 1 || byType.some(([, l]) => l.length > 1 && l.some(([x]) => rangeList(x).length));
  /* 曲の行のデータ（種類の順・同じ種類の中は登録順）。rng＝使われた話 */
  /* 視聴中の作品は、最後に見た話（並びで一番後ろの視聴済みの話）で流れた曲を目立たせる。now＝塗るラベルの番号 */
  const lastW = it.s === "視聴中" ? [...episodes(it)].reverse().find(e => e.w) : null;
  const nowN = lastW ? epNum(lastW.n) : NaN;
  const hasNow = showRng && Number.isFinite(nowN) && nowN > 0;
  const songRows = byType.flatMap(([tp, l]) =>
    l.map(([x, k]) => {
      const rl = rangeList(x, epSpan(it));
      const rng = showRng ? (rl.length ? rl : ["全話"]) : [];
      const now = !hasNow || !rng.length ? -1 : rl.length ? rangeHit(x, nowN, epSpan(it)) : 0;
      return { k: tp, x, i: k, rng, now };
    }),
  );
  songRows.nowN = hasNow && songRows.some(r => r.now >= 0) ? nowN : null;
  const md = mediaOf(it).media,
    mv = md === "movie",
    ns = noSched(md);
  const eps = episodes(it);
  const w = countable(eps).filter(e => e.w).length;
  /* 映画・OVA・TV SPで話数が1話以下のときは話数タブを出さない（話数の追加は編集の話数タブから） */
  const noEp = ns && eps.length < 2 && !epEdit;
  /* 視聴ステータスはラベル1つ。押すと4つの選択肢が開く */
  const stBtn = `<span class="stw"><button type="button" class="pill dst ${it.s ? "s-" + esc(it.s) : "s-none"}" id="stOpen" aria-haspopup="true" aria-expanded="${stMenu}">${esc(stLabel(it.s || "未設定"))}<span class="stv" aria-hidden="true">▾</span></button>${stMenu ? `<span class="stmenu" role="menu">${STATUSES.map(s => `<button type="button" role="menuitemradio" data-set="${s}" aria-checked="${it.s === s}" class="s-${s}">${stLabel(s)}</button>`).join("")}</span>` : ""}</span>`;
  /* ステータスの要確認：ラベルの横に「!」、補足は上の段の下に出す */
  const stMs = upcoming(it) ? [] : missingOf(it).filter(x => x.k === "ステータス" || x.k === "ステータスのずれ");
  const epMs = missingOf(it).some(x => ["サブタイトル", "話数の表記", "話数の抜け", "話数の重複", "日付の確認", "未チェックの話"].includes(x.k));
  /* 配信・公式サイトのボタン（情報タブのカテゴリの行の下に出す） */
  /* 配信のボタンは配信サイトの色とロゴ（URLからサイトが分かればそのサイト、分からなければ配信サイトが1つのときはその色）。ロゴがないサイトは再生マーク */
  const vsite = Object.keys(VOD_COLOR).find(k => normVod(k) === vurlSite(it.vurl)) || vodName(it);
  const vodBtn = it.vurl ? `<a class="u-btn dtb vod${VOD_COLOR[vsite] ? " vc" : ""}"${vcStyle(vsite)} href="${esc(it.vurl)}" target="_blank" rel="noopener">${logoImg(vsite) ? `<span class="dtb-lg">${logoImg(vsite)}</span>` : IC_PLAY}<span>${esc(vodName(it))}<span class="dtb-de">で見る</span></span></a>` : "",
    urlBtn = it.url ? `<a class="u-btn dtb" href="${esc(it.url)}" target="_blank" rel="noopener" data-safari><span>公式サイト</span>${IC_EXT}</a>` : "";
  /* スマホ・iPad縦：上はステータス・編集・✕だけ。「〇〇で見る」・公式サイト・前後の移動は下に固定 */
  const sp = !IS_PC(),
    nav = navBtns(neighbors(navIds, it.id), epBusy());
  const stRow = `<span class="meta dmeta dtop">${stBtn}${stMs.length ? wnMark("st") : ""}</span>`;
  const hdr = `<div class="dhead"><div class="hdrow dnavrow"><div class="hdrow">${stRow}${sp ? "" : nav}<button type="button" class="u-btn sm" id="editItem" aria-label="作品を編集">編集</button><button class="u-btn icon close" type="button" data-close aria-label="閉じる">✕</button></div></div></div>
    <div class="dtit dhx"><div class="dhrow"><div class="dtc">${stMs.length ? wnNote("st", stMs.map(x => wnText(it, x)).join("")) : ""}<h3>${esc(it.t)}</h3></div></div></div>`;
  /* 配信・公式サイトは左の列（情報の中には出さない） */
  const cards = infoCards(it, { md, ns, mv, cs, songRows, lnk: "" });
  const muMs = missingOf(it).some(x => x.k === "OP・ED・主題歌" || x.k === "曲の話数");
  const hasSr = !!cards.sr;
  const info = cards.bc;
  const note = `<div class="dnote-wrap">
        <div class="dtabs dnote-tabs" role="tablist">
          ${noEp ? "" : isReg(it) ? `<button type="button" role="tab" data-dtab="ep">放送回${(n => (n ? ` <small>未視聴${n}</small>` : ""))(nextInfo(it).back.length)}</button>` : `<button type="button" role="tab" data-dtab="ep">話数${eps.length ? ` <small>${w}/${countable(eps).length}</small>` : ""}${epMs ? `<span class="wnt" aria-label="要確認あり">!</span>` : ""}</button>`}
          ${isReg(it) ? "" : `<button type="button" role="tab" data-dtab="mu">主題歌${sl.length ? ` <small>${sl.length}</small>` : ""}${muMs ? `<span class="wnt" aria-label="要確認あり">!</span>` : ""}</button>`}
          ${hasSr && !isReg(it) ? `<button type="button" role="tab" data-dtab="sr">シリーズ</button>` : ""}
        </div>
        <div class="dnote">
          <div class="dpane dp-ep">${eps.length && !isReg(it) && !arcEdit && !slotEdit && !subPaste ? `<div class="ich ep-ich"><span class="progrow"><span class="progn"><b>${w}</b> / ${countable(eps).length}話</span><span class="prog"><i style="width:${Math.round((w / (countable(eps).length || 1)) * 100)}%"></i></span></span></div>` : ""}
          <div id="epArea">${subPaste ? subPasteHtml(it) : arcEdit ? arcEditHtml() : slotEdit ? slotEditHtml(it) : epListHtml(it, eps)}</div></div>
          <div class="dpane dp-mu">${cards.mu}</div>
          ${hasSr ? `<div class="dpane dp-sr">${cards.sr}</div>` : ""}
        </div>
      </div>`;
  return `<div class="dmain dpc${sp ? " d2" : ""}"><aside class="dside">${dPoster(it)}${!sp && (vodBtn || urlBtn) ? `<div class="dtbtns dside-lk">${vodBtn}${urlBtn}</div>` : ""}</aside>
    <div class="dbody">${hdr}<div class="dnote dinfo dp-info">${info}</div>${note}</div>${sp ? `<div class="dbar2">${vodBtn}${urlBtn}${nav}</div>` : ""}</div>`;
}
/* 全体の編集中の画面：表示と同じ並び（PCは左に画像、右に作品情報とタブ）。上に「編集中」。キャンセル・保存は、追加の画面と同じく下に固定（form.js の formHtml） */
function renderDEdit(it) {
  const hdr = `<div class="dhead"><div class="hdrow dnavrow dedrow"><b class="dedb">編集中</b></div></div>`;
  const body = `${hdr}<div id="formIn" class="dfull">${formHtml()}</div>`;
  return `<div class="dmain dpc dedit"><aside class="dside">${dPoster(it)}<div class="dchg2"><button type="button" class="u-btn sm dimgchg" data-imgadd="1">${it.img ? "画像を変える" : "画像を追加"}</button><button type="button" class="u-btn sm" data-alcheck="1">${SRC[alSrcOf(it)].name}で確認${IC_EXT}</button></div></aside><div class="dbody">${body}</div></div>`;
}
/* 詳細のアラート：ふだんは1行に畳み、開くと項目ボタン。ボタンを押すとその項目だけの編集画面へ */
/* 中身を描き直すとき、変わったところだけを書き換える（話のチェックなどで全体を作り直すと、画像の読み直しで画面がちらつくため） */
const MORPH_KEEP = /^(src|data-ok|data-iw|aria-selected)$/;
function morphHtml(el, html) {
  const t = document.createElement("template");
  t.innerHTML = html;
  morphKids(el, t.content);
}
function morphKids(a, b) {
  const an = [...a.childNodes],
    bn = [...b.childNodes];
  if (an.length !== bn.length) return a.replaceChildren(...bn);
  an.forEach((x, i) => morphNode(x, bn[i]));
}
function morphNode(a, b) {
  if (a.isEqualNode(b)) return;
  if (a.nodeType === 3 && b.nodeType === 3) return void (a.nodeValue = b.nodeValue);
  /* 入力欄は打ちかけの値が残らないよう、前と同じく作り直す。
     変わった話の行も行ごと差し替える（Safariで丸の色が塗り直されず、押した枠も残るため） */
  if (a.nodeType !== 1 || a.nodeName !== b.nodeName || /^(INPUT|TEXTAREA|SELECT)$/.test(a.nodeName) || /^epr-/.test(a.id)) return a.replaceWith(b);
  /* 画像は、別の画像になったときだけ作り直す */
  if (a.nodeName === "IMG" && (a.dataset.img !== b.dataset.img || a.dataset.iv !== b.dataset.iv)) return a.replaceWith(b);
  /* 描いたあとで付く印（読み込んだ画像の src・読み込みの印、詳細のタブの選択）は残す。消すと画像が読み直しになり、ちらつくため */
  [...a.attributes].forEach(({ name }) => b.hasAttribute(name) || MORPH_KEEP.test(name) || a.removeAttribute(name));
  [...b.attributes].forEach(({ name, value }) => a.getAttribute(name) === value || a.setAttribute(name, value));
  morphKids(a, b);
}
function refreshSheet() {
  if (form && form.inline) return;
  /* 全体の編集中は、打ちかけの内容を下書き（form）に読んでから描き直す */
  if (form && form.full) readForm();
  const it = items.find(x => x.id === openId);
  const el = $("#sheetIn");
  if (!it || !el) return;
  /* 前・次へ移ったときの横スライドは1回だけ。描き直した中身にまたかからないよう外す（保存のたびに揺れて見えるため） */
  el.classList.remove("dsl-l", "dsl-r");
  /* 描き直してもスクロール位置はそのまま */
  const sh = $("#layer .sheet");
  const pos = [el, sh].map(x => x && [x.scrollTop, x.scrollLeft]);
  const inner = [".gw", ".sp-list"].map(c => el.querySelector(c)).map((x, i) => x && [[".gw", ".sp-list"][i], x.scrollTop, x.scrollLeft]).filter(Boolean);
  morphHtml(el, renderDetail(it));
  syncDhh();
  [el, sh].forEach((x, i) => x && pos[i] && ((x.scrollTop = pos[i][0]), (x.scrollLeft = pos[i][1])));
  inner.forEach(([c, t, l]) => {
    const x = el.querySelector(c);
    if (x) (x.scrollTop = t), (x.scrollLeft = l);
  });
  noTabInfo();
}
const DTABS = ["info", "ep", "mu", "sr"];
const curDTab = sh => (sh && DTABS.find(k => sh.classList.contains("t-" + k))) || "info";
/* 今の作品に存在しないタブ（話数なし映画の話数タブ、アニメ以外のシリーズタブなど）にいるときは基本タブへ戻す */
function noTabInfo() {
  const sh = $("#layer .sheet");
  if (!sh) return;
  const cur = curDTab(sh);
  if (!sh.querySelector(`.dtabs [data-dtab="${cur}"]`)) setDTab("info");
}
function refreshEditor(noRaf) {
  const it = items.find(x => x.id === openId);
  const a = $("#epArea");
  if (!(it && a && epEdit && !subPaste && !arcEdit && !slotEdit)) return;
  /* 作り直しの前後でスクロール位置を保つ（iOS Safariで一番上に飛ぶ対策） */
  const ss = [];
  for (let e = a.parentElement; e; e = e.parentElement) if (e.scrollTop) ss.push([e, e.scrollTop]);
  a.innerHTML = epEditorHtml(it);
  const back = () => ss.forEach(([e, v]) => { e.scrollTop = v; });
  back();
  if (!noRaf) requestAnimationFrame(back);
}
function openDetail(id, dir, keepNav) {
  const it = items.find(x => x.id === id);
  if (!it) return;
  closeDD();
  if (form && (form.inline || form.full)) {
    inPopClear("#sheetIn");
    form = null;
  }
  ytOpen = null;
  if (ytBusy()) yform = null;
  /* 前・次の作品へ移るときはシートを作り直さず中身だけ入れかえ、今のタブもそのまま */
  const sh = dir && $("#layer .sheet");
  /* 並びは今の画面のもの。編集画面から戻ったときに、編集で絞り込みから外れて画面にない作品なら前の並びのまま（前・次へ移れるように） */
  if (!dir) {
    const ids = screenIds();
    if (ids.includes(id) || !(keepNav && navIds.includes(id))) navIds = ids;
  }
  openId = id;
  muTab = "";
  stMenu = false;
  epEdit = null;
  subPaste = null;
  arcEdit = null;
  slotEdit = null;
  arcFold = new Map();
  wnOpen.clear();
  const goEp = !dTabBack && nextEpOpen(it);
  if (sh) {
    const tab = goEp ? "ep" : curDTab(sh);
    sh.setAttribute("aria-label", it.t);
    const w = $("#sheetIn");
    w.innerHTML = renderDetail(it);
    syncDhh();
    w.classList.remove("dsl-l", "dsl-r");
    void w.offsetWidth;
    w.classList.add(dir > 0 ? "dsl-r" : "dsl-l");
    setDTab(tab);
    noTabInfo();
    return;
  }
  $("#layer").innerHTML =
    `<div class="scrim" data-close></div><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(it.t)}"><div class="wrap" id="sheetIn">${renderDetail(it)}</div></div>`;
  syncDhh();
  setDTab(goEp ? "ep" : dTabBack || "info");
  dTabBack = "";
  /* スクロールしたら上の段に地の色を付ける（スクロール前は透明で、ポスターが上の段の横まで上がる） */
  const sh2 = $("#layer .sheet");
  if (goEp) sh2.dataset.full = "1";
  sh2.addEventListener("scroll", () => sh2.classList.toggle("scrolled", sh2.scrollTop > 4), { passive: true });
  pcFocus($(".sheet .close"));
}
/* 番組表から開いたときは次に見る話の編を開いておく（話数タブでその話まで送る） */
function nextEpOpen(it) {
  if (state.mode !== "w" || isReg(it)) return false;
  const eps = episodes(it),
    i = nextIdx(eps);
  if (i < 0) return false;
  const arcs = arcsOf(it),
    k = arcs.length ? arcKeys(arcs, eps)[i] : -1;
  if (k >= 0) arcFold.set(arcKey(arcs[k]), true);
  return true;
}
/* 詳細を「基本／話数／曲／シリーズ」の付箋タブで切り替え（タブの状態はシート自体のクラスで持つ） */
function setDTab(t) {
  const sh = $("#layer .sheet");
  if (!sh) return;
  let tab = DTABS.includes(t) ? t : "info";
  /* 情報はタブの外（いつも見える）。情報タブ・ないタブ（毎週の番組の話数など）を選んでいたら、あるタブの最初へ */
  if (tab === "info" || !sh.querySelector(`.dtabs [data-dtab="${tab}"]`)) tab = ["ep", "mu", "sr"].find(k => sh.querySelector(`.dtabs [data-dtab="${k}"]`)) || "mu";
  DTABS.forEach(k => sh.classList.toggle("t-" + k, k === tab));
  sh.querySelectorAll(".dtabs [data-dtab]").forEach(b => b.setAttribute("aria-selected", String(b.dataset.dtab === tab)));
  /* 画面は上へ戻さない。下へ送っていてタブが上に止まっているときだけ、選んだタブの中身の頭をタブの真下にそろえる */
  const bar = sh.querySelector(`.dtabs [data-dtab="${tab}"]`)?.closest(".dtabs"),
    body = bar?.nextElementSibling;
  if (body) {
    const gap = bar.getBoundingClientRect().bottom - body.getBoundingClientRect().top;
    if (gap > 1) sh.scrollTop -= gap;
  }
  /* 話数タブを選んだときは次に見る話まで送る（PCで開いたときに情報の代わりに話数タブになった場合は送らない） */
  if (tab === "ep" && t === "ep")
    requestAnimationFrame(() => {
      const n = sh.querySelector(".dp-ep .tl.next");
      if (n) {
        const sr = sh.getBoundingClientRect(),
          nr = n.getBoundingClientRect();
        if (nr.bottom > sr.bottom - 20) sh.scrollTop += nr.top - sr.top - stickH(sh) - 110;
        /* スマホ：下に固定した段（見る・前後）に隠れないところまで */
        const bar = sh.querySelector(".dbar2");
        /* 広がる途中は、段が上へずらしてある分（--by）を引いて、広がりきった所で比べる */
        const by = bar ? new DOMMatrix(getComputedStyle(bar).transform).m42 : 0;
        const over = bar && !sh.classList.contains("ios-half") ? n.getBoundingClientRect().bottom + 12 - bar.getBoundingClientRect().top + by : 0;
        if (over > 0) sh.scrollTop += over;
      }
    });
}
/* 保存できなかったとき：一時的なものは自動で保存し直す（U.sync）ので、知らせるだけ */
function fail(e) {
  toast(e && e.code && !["permission-denied", "invalid-argument", "failed-precondition"].includes(e.code) ? "保存できませんでした。自動で保存し直します" : "保存できませんでした。もう一度お試しください");
  console.warn(e);
}
async function saveTitle(id, patch, msg) {
  const prevS = (items.find(x => x.id === id) || {}).s;
  /* 「次に見る」にした日（次に見るリストの「〇/〇に追加」） */
  const o = { ...(over[id] || {}), ...patch };
  over[id] = o;
  rebuild();
  /* 放送時間を入れた・変えた：時刻が未入力の話に入れる */
  const it = "time" in patch && items.find(x => x.id === id);
  const l = it ? episodes(it) : null;
  const n = l ? fillEpTime(it, l) : 0;
  if (n) {
    saveEps(it, l, `${msg || "保存しました"}（${n}話に時刻を入れました）`);
    msg = "";
  }
  /* ステータスを視聴済み／未視聴に変えたら、視聴チェックもそろえる */
  let syncedWatch = false;
  if (patch.s === "視聴済み" || patch.s === "未視聴") {
    const sit = items.find(x => x.id === id);
    if (sit && prevS !== patch.s) syncedWatch = !!syncWatchToStatus(sit, patch.s, prevS);
  }
  if (!syncedWatch) {
    render();
    if (openId === id && !epEdit) refreshSheet();
    if (msg) toast(msg);
  }
  try {
    /* 変えた項目だけ保存（まるごと上書きすると、ほかの端末で入れた曲やクールが古いまま戻ってしまうため） */
    await mergeDoc("titles", id, patch);
  } catch (e) {
    fail(e);
  }
}
const setStatus = (it, s) => {
  if (it.s !== s) saveTitle(it.id, { s }, `「${s}」にしました`);
};
/* 視聴チェックからステータスを自動で決める：全話✓→視聴済み、1話でも✓→視聴中（未視聴・次に見るも。「見ない」はそのまま） */
function autoStatus(it, list) {
  if (it.s === "見ない" || !list.length) return null;
  const all = list.every(done),
    any = list.some(e => e.w);
  /* 毎週の番組は終わりがないので、全部見ても視聴済みにしない */
  if (all) return it.s !== "視聴済み" && !isReg(it) ? "視聴済み" : null;
  if (any && it.s !== "視聴中") return "視聴中";
  if (!any && it.s === "視聴済み") return "視聴中";
  return null;
}
/* 視聴チェックで作品のステータスが変わるときは、ステータスも保存してメッセージに足す */
function applyAutoStatus(it, list, msg) {
  const ns = autoStatus(it, list);
  if (!ns) return msg;
  over[it.id] = { ...(over[it.id] || {}), s: ns };
  rebuild();
  mergeDoc("titles", it.id, { s: ns }).catch(fail);
  return (msg ? msg + "・" : "") + `「${ns}」にしました`;
}
/* ステータスに合わせて視聴チェックをそろえる：視聴済み→全話チェック、未視聴→全部外す（自動ステータスは挟まない） */
function syncWatchToStatus(it, s, prevS) {
  if (s !== "視聴済み" && s !== "未視聴") return;
  const l = episodes(it);
  if (!l.length) return;
  const on = s === "視聴済み",
    ch = [],
    old = [];
  const now = Date.now();
  l.forEach((x, i) => {
    /* 視聴済み：放送済みの話だけ付ける（未放送・放送予定の話は付けない） */
    if (on && !done(x) && !x.na && aired(x)) {
      old.push([i, x.w, x.wt]);
      x.w = true;
      /* まとめて付けた印：押した日時に0.5を足して区別する */
      x.wt = now + 0.5;
      ch.push(i);
    } else if (!on && x.w) {
      old.push([i, x.w, x.wt]);
      x.w = false;
      x.wt = 0;
      ch.push(i);
    }
  });
  if (!ch.length) return false;
  saveWatch(it, l, ch, "", true);
  /* 誤タップでも戻せるように「元に戻す」を出す（チェックとステータスの両方を戻す） */
  toastUndo(on ? `${ch.length}話をチェック` : `${ch.length}話のチェックを外しました`, () => {
    const cur = items.find(x => x.id === it.id);
    if (!cur) return;
    const cl = episodes(cur);
    const idx = [];
    old.forEach(([i, w, wt]) => {
      if (!cl[i]) return;
      cl[i].w = w;
      cl[i].wt = wt;
      idx.push(i);
    });
    if (prevS !== undefined) {
      over[it.id] = { ...(over[it.id] || {}), s: prevS };
      rebuild();
      mergeDoc("titles", it.id, { s: prevS }).catch(fail);
    }
    saveWatch(cur, cl, idx, "", true);
    render();
    if (openId === it.id && !epEdit) refreshSheet();
  });
  return true;
}
/* 作品の詳細画面（it＝開いている作品） */
const DETAIL_ACTIONS = [
  ["#editItem", (el, it) => openForm(it, "full")],
  [
    "[data-rbtfold]",
    el => {
      const k = el.dataset.rbtfold;
      if (rbUnfold.has(k)) rbUnfold.delete(k);
      else rbUnfold.add(k);
      refreshSheet();
    },
  ],
  /* SERIES の「シリーズを登録」：本文のカードの「編集」と同じ場所で編集する */
  [
    "[data-cardgo]",
    (el, it) => {
      const t = el.dataset.cardgo;
      const b = [...document.querySelectorAll(`#sheetIn .dmain [data-jump="${t}"]`)].find(x => x.offsetParent !== null);
      if (b) b.click();
      else openForm(it, t);
    },
  ],
  /* SERIES：AniList の未登録の作品を出さない。番組表の「新作・続編のお知らせ」の「表示しない」と同じ設定（master.alHide）なので、
     同じシリーズのほかの作品の詳細にも、お知らせにも出なくなる（元に戻せる）。行を押したときの新規登録より先に受ける */
  [
    "[data-alhide]",
    el => {
      const id = +el.dataset.alhide,
        prev = master.alHide || [];
      const set = l => {
        master.alHide = l;
        saveMaster();
        refreshSheet();
      };
      /* 行だけ消す（全体を描き直すとスクロール位置がずれて画面が動くため。元に戻すときは描き直して行を戻す） */
      master.alHide = [...new Set([...prev, id])];
      saveMaster();
      const row = el.closest(".serit");
      if (row) row.remove();
      else refreshSheet();
      toastUndo("非表示にしました", () => set(prev));
    },
  ],
  /* SERIES：未登録の作品を AniList の情報で追加（シリーズは開いている作品と同じ） */
  [
    "[data-alreladd]",
    (el, it) => {
      const id = +el.dataset.alreladd;
      close();
      openForm(null);
      form.k = "a";
      alReset();
      redrawForm();
      alPick(id, { series: it.series || "" });
    },
  ],
  ["[data-relopen]", el => openDetail(el.dataset.relopen)],
  /* SERIES：アプリだけ／AniListのつながりも出す（切り替え） */
  [
    /* ライブラリのシリーズ束の開閉（data-sertog）とは別の印にする（あちらは押した時点で横取りするため） */
    "[data-seral]",
    el => {
      serUI.al = el.dataset.seral === "1";
      saveSerUI();
      refreshSheet();
    },
  ],
  [
    "[data-alrelre]",
    (el, it) => {
      alRelCache.delete(it.al);
      refreshSheet();
    },
  ],
  [
    "[data-wn]",
    el => {
      const k = el.dataset.wn;
      if (wnOpen.has(k)) wnOpen.delete(k);
      else wnOpen.add(k);
      refreshSheet();
    },
  ],
  /* 未入力アラートの「なし」 */
  [
    "[data-nof]",
    (el, it) => {
      const k = el.dataset.nof;
      saveTitle(it.id, { noF: [...new Set([...(it.noF || []), k])] }, `${NOF_LAB[k]}を「なし」にしました`);
    },
  ],
  /* 話数の「単発（話数なし）」の付け外し（配信の作品の話数タブ） */
  [
    "[data-epnof]",
    (el, it) => {
      const on = el.dataset.epnof === "1",
        l = (it.noF || []).filter(x => x !== "eps");
      saveTitle(it.id, { noF: on ? [...l, "eps"] : l }, on ? "単発（話数なし）にしました" : "単発を取り消しました");
    },
  ],
  [
    "[data-nosong]",
    (el, it) => {
      saveTitle(it.id, { noSongs: ["OP", "ED", "主題歌"] }, "OP・ED・主題歌を「なし」にしました");
    },
  ],
  /* 項目を押したら、その場で編集（作品の詳細では、その項目の入力欄を詳細の中に出す） */
  [
    "[data-jump]",
    (el, it, e) => {
      if (e.target.closest("a,button:not([data-jump])")) return false;
      openForm(it, el.dataset.jump, el);
    },
  ],
  ["[data-dtab]", el => (U.sheetFull(), setDTab(el.dataset.dtab))],
  /* 話数の抜けをそのまま登録（抜けた場所に足す） */
  [
    "[data-gapadd]",
    (el, it) => {
      const [a, b] = el.dataset.gapadd.split("-").map(Number);
      const l = episodes(it);
      gapFill(it, l, a, b);
      saveEps(it, l, `${a === b ? a : `${a}〜${b}`}話を追加しました`);
    },
  ],
  /* 話数の抜けを「問題なし」に（配信にない総集編など。その作品のその抜けは数えない） */
  [
    "[data-mutab]",
    el => {
      muTab = el.dataset.mutab || "";
      refreshSheet();
    },
  ],
  [
    "[data-gapnok]",
    (el, it) => {
      const k = el.dataset.gapnok;
      const ok = [...new Set([...(it.gapOk || []), k])];
      saveTitle(it.id, { gapOk: ok }, `${k.split("-")[0] === k.split("-")[1] ? k.split("-")[0] : k.replace("-", "〜")}話の抜けを問題なしにしました`);
    },
  ],
  [
    "[data-set]",
    (el, it) => {
      stMenu = false;
      if (it.s === el.dataset.set) return refreshSheet();
      setStatus(it, el.dataset.set);
    },
  ],
  /* 視聴ステータスのラベル：押すと選択肢を開く／閉じる。ほかの場所を押したら閉じる */
  [
    "#stOpen",
    () => {
      stMenu = !stMenu;
      refreshSheet();
    },
  ],
  [
    null,
    el => {
      if (stMenu && !el.closest(".stw")) {
        stMenu = false;
        refreshSheet();
      }
      return false;
    },
  ],
  /* 前・次の作品 */
  ["[data-dnav]", el => detailNav(+el.dataset.dnav)],
  /* 話の視聴チェック */
  [
    "[data-ep]",
    (el, it) => {
      const i = +el.dataset.ep;
      const e = episodes(it)[i];
      if (e) toggleEp(it, i, !e.w);
    },
  ],
  /* 毎週の番組：回を押すとメモ・休みの小窓 */
  ["[data-regmemo]", (el, it) => askSub(it, +el.dataset.regmemo, true)],
  /* サブタイトルが空の話：行を押すと入力の小窓（中の「!」や「問題なし」のボタンはそのまま） */
  [
    null,
    (el, it) => {
      const r = el.closest("[data-epsub]");
      if (!r || el.closest("button")) return false;
      askSub(it, +r.dataset.epsub);
      return true;
    },
  ],
  /* 編（〇〇編）の登録 */
  [null, (el, it, e) => !!arcEdit && runActions(ARC_ACTIONS, e, it)],
  /* 放送枠の変更の登録 */
  [null, (el, it, e) => !!slotEdit && runActions(SLOT_ACTIONS, e, it)],
  /* 編の見出し：開く／たたむ */
  /* 日付のアラート：日付の逆転・半年以上の空きが問題ない話を確認済みにする（その話の日付を変えるまで） */
  [
    "[data-gapok]",
    (el, it) => {
      const l = episodes(it);
      const e = l[+el.dataset.gapok];
      if (!e || !e.t) return;
      e.go = e.t;
      saveEps(it, l, `${epVal(e.n) ? epVal(e.n) + "話" : e.n}の日付を確認済みにしました`);
    },
  ],
  /* 要確認の最初の話へ（たたんだ編の中なら開いてから） */
  [
    "#epWarnGo",
    (el, it) => {
      const l = episodes(it),
        wo = epWarn(it);
      const i = l.findIndex((e, k) => warnAny(wo(e, k)));
      if (i < 0) return;
      const n = epNum(l[i].n);
      const r = arcsOf(it).find(r => n != null && n >= r.a && (r.b == null || n <= r.b));
      if (r && arcFold.get(arcKey(r)) !== true) {
        arcFold.set(arcKey(r), true);
        refreshSheet();
      }
      requestAnimationFrame(() => scrollInSheet(document.getElementById("epr-" + i), { block: "center", behavior: "smooth" }));
    },
  ],
  [
    "[data-arc]",
    el => {
      arcFold.set(el.dataset.arc, el.getAttribute("aria-expanded") !== "true");
      refreshSheet();
    },
  ],
  /* 各話リスト（サブタイトル）の貼り付け */
  ["#spOpen", (el, it) => openPaste(it)],
  [null, (el, it, e) => !!subPaste && runActions(PASTE_ACTIONS, e, it)],
  /* 話数のない映画・OVA・TV SP の「＋ 話数を追加」と、話数タブの「＋ 話数を登録」：全体の編集の話数タブを開く */
  [
    "[data-epadd]",
    (el, it) => {
      openForm(it, "full");
      setDTab("ep");
    },
  ],
  [null, (el, it, e) => !!epEdit && runActions(EPEDIT_ACTIONS, e, it)],
];
/* 横スライドが終わったらクラスを外す（その後に項目をその場で編集したときなどに、またスライドしないように） */
document.addEventListener("animationend", e => {
  if (e.animationName === "dslr" || e.animationName === "dsll") e.target.parentElement?.classList.remove("dsl-l", "dsl-r");
});
/* 前・次の作品へ（話数の編集などの途中は移らない） */
function detailNav(d) {
  if (!openId || detailBusy()) return;
  const id = neighbors(navIds, openId)[d < 0 ? 0 : 1];
  if (id) openDetail(id, d);
}
function onDetailClick(e) {
  const it = openId && items.find(x => x.id === openId);
  return !!it && runActions(DETAIL_ACTIONS, e, it);
}
