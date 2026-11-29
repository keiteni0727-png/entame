/* ===================== 作品の詳細：基本情報のカード・前後の作品への移動・ステータス・保存 =====================
   話数（視聴チェック・話数の編集・〇〇編）は episodes.js、各話リストの貼り付けは epaste.js */
let dTabBack = ""; // 編集画面から詳細に戻るときに開くタブ（close で控える）
let openId = null, // 開いている作品
  epEdit = null; // 話数の編集中の下書き
let stMenu = false; // 視聴ステータスの選択肢を開いているか
let navIds = []; // 詳細を開いた画面に出ていた作品の並び（前・次の作品へ移る順）
/* 一覧・番組表に出ている作品を、画面の上から順に（同じ作品は1回）
   シリーズの一覧（xser）は、見出しを閉じているクールや「さらに表示」の先の作品も含めて、シリーズの作品を全部たどれるようにする */
function screenIds() {
  const seen = new Set();
  const ids = xserAllIds() || [...document.querySelectorAll("#main [data-id]")].map(el => el.dataset.id);
  return ids.filter(id => !seen.has(id) && seen.add(id) && items.some(x => x.id === id));
}
/* 詳細を開いたまま一覧が変わったとき（シリーズの絞り込みの解除・絞り込みや並び替えの変更など）：
   開いている作品が新しい一覧にあれば、前・次の並びを新しい一覧にそろえ、矢印の押せる／押せないも直す */
function navResync() {
  const nav = (ids, cur, set, busy) => {
    if (!cur || !ids.includes(cur)) return;
    set(ids);
    const i = ids.indexOf(cur);
    document.querySelectorAll("#layer .dnav").forEach(b => (b.disabled = busy || !ids[+b.dataset.dnav < 0 ? i - 1 : i + 1]));
  };
  if (openId && $("#sheetIn")) nav(screenIds(), openId, l => (navIds = l), !!(epEdit || arcEdit || slotEdit || subPaste || epOne != null || (form && form.inline)));
  else if (typeof ytOpen !== "undefined" && ytOpen && $("#ytIn")) nav(ytScreenIds(), ytOpen, l => (ytNavIds = l), !!(yform && yform.inline));
}
function navNeighbors(id) {
  const i = navIds.indexOf(id);
  return i < 0 ? [null, null] : [navIds[i - 1] || null, navIds[i + 1] || null];
}
/* 基本情報：放送・主題歌・リンクのカード。カードの「編集」ボタンで、そのカードの項目をその場で編集 */
/* 配信ボタンの名前：配信サイトが1つだけならその名前、それ以外は「配信」 */
function vodName(it) {
  const m = mediaOf(it);
  const l = [...new Set(m.media === "stream" ? m.plat : m.vods)];
  return l.length === 1 ? l[0] : "配信";
}
/* 詳細のMUSICでたたんでいる種類（OP・EDなど）。作品をまたいで同じ状態を保つ */
const musFold = new Set();
/* 関連作品の小見出し（OP・EDなど）で開いている種類。最初はたたんだ状態 */
const rbUnfold = new Set();
/* 外部リンクのアイコン（公式サイト＝外に開く、配信＝再生） */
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
  const tx = x.k === "ステータスのずれ" ? (it.s === "視聴中" ? "視聴中ですが、チェックした話がありません" : "未視聴ですが、チェックした話があります") : WN_TX[x.k] || `${x.k}が未入力です`;
  const go = x.j ? `<button type="button" data-jump="${x.j}">入力する</button>` : "";
  const nb = x.ns ? `<button type="button" data-nosong="all">なし</button>` : x.n ? `<button type="button" data-nof="${x.n}">なし</button>` : "";
  return `<p>${esc(tx)}${go}${nb}</p>`;
}
function infoCards(it, { md, ns, mv, stv, cs, songRows }) {
  const eps = episodes(it);
  const un = t => `<span class="unset">${t}</span>`;
  const nn = t => `<span class="nosong">${t}</span>`;
  const per = periodOf(it);
  const cour = cs.map(courLabel).join("・");
  /* ON AIR：「項目名　内容」を1行ずつ */
  const m = mediaOf(it);
  /* 中身を押しても編集画面は出さない（編集は見出しの右の「編集」ボタンから） */
  /* ks＝この行に出す要確認の項目名。あれば項目名の横に「!」、押すと下に補足 */
  const ms = missingOf(it);
  /* ON AIR（チケットの形）：項目名は出さず、大きな時刻・期間・札で見せる。
     未入力は点線の札、要確認は「!」（押すとカードの中に補足）。ks＝その場所に出す要確認の項目名 */
  const notes = [];
  const mk = (key, ks) => {
    const l = ms.filter(x => ks.includes(x.k));
    if (!l.length) return "";
    notes.push(wnNote(key, l.map(x => wnText(it, x)).join("")));
    return wnMark(key);
  };
  const tkMiss = (t, key, ks) => `<span class="tk-chip miss">${t}${mk(key, ks)}</span>`;
  const tkChip = (lab, v) => `<span class="tk-chip"><small>${lab}</small>${v}</span>`;
  const TIMEK = ["放送時間", "配信時間", "放送クール", "クールのずれ"];
  const edB = (jump, lab) => `<button type="button" class="u-btn sm iedit" data-jump="${jump}" aria-label="${lab}を編集">編集</button>`;
  const lines = [];
  let tkStat = "";
  if (!ns) {
    const tLab = md === "stream" ? "配信時間" : "放送時間";
    const dowS = it.dow >= 0 ? DOW[it.dow] + "曜" : "";
    const big = it.time ? `${dowS ? `<span class="tk-dow">${dowS}</span>` : ""}<b class="tk-time">${esc(it.time)}</b>` : "";
    const t = big || (nofHas(it, "time") ? "" : `<span class="tk-chip miss">${tLab} 未設定</span>`);
    const c = cour ? `<span class="tk-cour">${esc(cour)}</span>` : "";
    const m2 = mk("r:時間", TIMEK);
    if (t || c || m2) lines.push(`<div class="tk-when">${t}${c}${m2}</div>`);
  }
  const perLab = mv ? "公開日" : md === "sp" ? "放送日" : md === "ova" ? "発売日" : md === "stream" ? "配信開始" : "放送開始";
  const dd = x => x.replace(/（.）/, "").trim();
  /* 放送期間：開始日と終了日の間をバーにして、今日の位置に丸（行は増やさない）。状態（放送中・放送終了・あと○日）と放送済みの話数は時刻の行の右端に */
  {
    const pm = mk("r:期間", ["開始日", "公開日", "発売日", "放送日"]);
    if (!per) lines.push(`<div class="tk-per">${tkMiss(perLab + " 未設定", "r:期間0", [])}${pm}</div>`);
    else if (per.includes(" 〜 ")) {
      const [p1, p2] = per.split(" 〜 ");
      const ms0 = x => (m => (m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN))(/(\d{4})\/(\d{1,2})\/(\d{1,2})/.exec(x || ""));
      const t1 = ms0(p1),
        t2 = ms0(p2),
        today = (j => Date.UTC(...j.day.split("-").map((v, k) => +v - (k === 1 ? 1 : 0))))(jst(NOWMIN()));
      const tot = eps.filter(e => !e.sp).length,
        airedN = eps.filter(e => !e.sp && e.t && aired(e)).length;
      const pre = today < t1,
        fin = (t2 && today > t2) || (tot && airedN >= tot && !(t2 && today <= t2));
      /* 丸の位置：日付で。終了日がなければ放送済みの話数の割合（話数もなければ真ん中） */
      const pct = pre ? 0 : fin ? 100 : t2 > t1 ? Math.round(((today - t1) / (t2 - t1)) * 100) : tot ? Math.round((airedN / tot) * 100) : 50;
      const st = pre ? `<span class="tk-st pre">あと${Math.ceil((t1 - today) / 864e5)}日</span>` : fin ? `<span class="tk-st end">放送終了</span>` : `<span class="tk-st on">放送中</span>`;
      /* 放送済みの話数は放送中だけ（終了・放送前は札だけにして、時刻の行に収める） */
      const cnt = tot && !pre && !fin ? `<span class="tk-cnt"><b>${airedN}</b>/${tot}話</span>` : "";
      tkStat = `<span class="tk-stat">${st}${cnt}</span>`;
      lines.push(`<div class="tk-per"><span>${esc(dd(p1))}</span><span class="tk-bar${fin ? " fin" : ""}" aria-hidden="true"><i style="width:${pct}%"></i>${pre || fin ? "" : `<b style="left:${pct}%"></b>`}</span><span${p2 ? "" : ' class="tk-open"'}>${p2 ? esc(dd(p2)) : "未定"}</span>${pm}</div>`);
    } else lines.push(`<div class="tk-per"><small class="tk-l">${perLab}</small><span>${esc(dd(per))}</span>${pm}</div>`);
  }
  /* 状態は時刻の行の右端に（時刻の行がない作品は期間の行のあと） */
  if (tkStat) {
    const k = lines.findIndex(l => l.startsWith('<div class="tk-when">'));
    if (k >= 0) lines[k] = lines[k].replace(/<\/div>$/, tkStat + "</div>");
    else lines.push(`<div class="tk-when">${tkStat}</div>`);
  }
  /* 札の行：放送局・放送枠（ドラマ）・配信サイト・シリーズ（アニメ以外）・未入力の公式サイト／配信URL */
  const chips = [];
  /* html は値があるときだけ作る（要確認の補足が2回出ないように） */
  const listChips = (lab, l, html, nofKey, ks) =>
    l.length ? html() : nofHas(it, nofKey) ? tkChip(lab, `<span class="nosong">なし</span>`) : tkMiss(`<small>${lab}</small>未設定`, "r:" + lab, ks);
  if (md === "stream") chips.push(listChips("配信", m.plat, () => m.plat.map(vlab).join("") + mk("r:配信", ["配信サイト"]), "plat", ["配信サイト"]));
  else {
    if (hasSt(md)) chips.push(listChips("放送局", m.stations, () => m.stations.map(x => `<span class="tk-chip st">${logoImg(x)}${esc(x)}</span>`).join("") + mk("r:放送局", ["放送局"]), "st", ["放送局"]));
    if (it.k === "d") chips.push(it.slot ? tkChip("放送枠", esc(it.slot)) : nofHas(it, "slot") ? "" : tkMiss("<small>放送枠</small>未設定", "r:放送枠", []));
    chips.push(listChips("配信", m.vods, () => m.vods.map(vlab).join("") + mk("r:配信", ["配信サイト"]), "vods", ["配信サイト"]));
  }
  /* アニメのシリーズは下の SERIES の枠に出す（AniListのつながりと一緒に） */
  /* ドラマはシリーズがないことが多いので、未設定の札は出さない */
  if (it.k !== "a")
    chips.push(it.series ? `<button type="button" class="tk-chip tk-go" data-series="${esc(it.series)}"><small>シリーズ</small>${esc(it.series)} ›</button>` : nofHas(it, "ser") || it.k === "d" ? "" : tkMiss("<small>シリーズ</small>未設定", "r:シリーズ", []));
  /* 公式サイト・配信URLはタイトルの下のボタンで開く。ここには要確認のときだけ札を出す */
  if (ms.some(x => x.k === "公式サイト")) chips.push(tkMiss("<small>公式サイト</small>未設定", "r:公式サイト", ["公式サイト"]));
  if (ms.some(x => x.k === "配信URL" || x.k === "配信URLのずれ")) chips.push(tkMiss(`<small>配信URL</small>${it.vurl ? "確認" : "未設定"}`, "r:配信URL", ["配信URL", "配信URLのずれ"]));
  lines.push(`<div class="tk-chips">${chips.join("")}</div>`);
  /* 見出しの横にジャンル・放送形態の札（押すと放送形態を編集） */
  const mlab = mediaLabOf(it);
  const tags = `<span class="meta dmeta ich-tags">${kindTag(it)}${mlab ? `<button type="button" class="dmt mtag m-${mlab[1]}" data-jump="fMedia" title="放送形態を変える">${mlab[0]}</button>` : ""}</span>`;
  const bc = `<div class="icard ibc"><div class="ich"><span class="ilamp onair">ON AIR</span>${tags}${edB("onair", "基本情報")}</div>${lines.join("")}${notes.join("")}</div>`;
  /* 曲の話数の要確認（core.js の「曲の話数」と同じ判定） */
  const sgMax = Math.max(0, ...episodes(it).filter(e => !e.sp).map(e => epNum(e.n)).filter(n => n != null));
  const sgOver = x => sgMax > 0 && [x.a, x.b, ...exOf(x).flatMap(r => [r.a, r.b])].some(v => v != null && +v > sgMax);
  /* MUSIC：種類ごとにまとめる。左に傾いた種類の札（押すとその種類をたたむ）、右にその種類の曲。
     曲は『曲名』（Mochiy）とアーティスト、右端に使われた話（範囲ごとの札。最後に見た話の範囲は塗る） */
  const epT = t => String(t).replace(/話$/, "").replace(/〜/g, "–");
  const types = [...new Set(songRows.map(r => r.k))];
  const songs = types
    .map(k => {
      const l = songRows.filter(r => r.k === k);
      const cls = SG_CLS[k] || "";
      if (musFold.has(k))
        return `<button type="button" class="tk-fold" data-imfold="${esc(k)}" aria-expanded="false"><span class="tk-tp ${cls}">${esc(k)}</span>${l.length}曲<span aria-hidden="true">›</span></button>`;
      const rows = l
        .map(r => {
          const { st, ar } = songTA(r.x);
          /* 曲ごとの要確認：曲名・アーティストのどちらかだけ／使われた話が登録されている話数を超えている */
          const sw = [];
          if (st.trim() && !ar.trim()) sw.push("アーティストが未入力です");
          if (!st.trim() && ar.trim()) sw.push("曲名が未入力です");
          if (sgOver(r.x)) sw.push(`使われた話が、登録されている話数（${sgMax}話）を超えています`);
          const sk = "s:" + r.i;
          const swHtml = sw.length ? wnNote(sk, `<p>${sw.map(esc).join("<br>")}<button type="button" data-jump="sgList">入力する</button></p>`) : "";
          const eps = r.rng.length ? `<span class="tk-eps">${r.rng.map((t, j) => `<span class="tk-ep${j === r.now ? " now" : ""}">${esc(epT(t))}</span>`).join("")}</span>` : "";
          return `<div class="tk-song${songRows.nowN == null ? "" : r.now >= 0 ? " isnow" : " notnow"}"><span class="tk-sn"><b>${st.trim() ? esc(st) : un("曲名 未設定")}</b>${ar.trim() ? `<small>${esc(ar)}</small>` : ""}</span>${eps}${sw.length ? wnMark(sk) : ""}</div>${swHtml}`;
        })
        .join("");
      return `<div class="tk-grp"><button type="button" class="tk-tp ${cls}" data-imfold="${esc(k)}" aria-expanded="true" aria-label="${esc(k)}をたたむ">${esc(k)}<small>${l.length}曲</small></button><div class="tk-gs">${rows}</div></div>`;
    })
    .join("");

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
  return bc + `<div class="icard imusic"><div class="ich"><span class="ilamp music">MUSIC</span>${songRows.nowN != null ? `<span class="inow">${songRows.nowN}話で流れた曲</span>` : ""}${edB("sgList", "OP・ED・主題歌")}</div>${songs || `<p class="inos">${noS}</p>${noSm ? wnNote("r:曲", wnText(it, noSm)) : ""}`}${relbBox}</div>${it.k === "a" && typeof seriesCardHtml === "function" ? seriesCardHtml(it) : ""}`;
}
/* 前・次の矢印（文字だと丸の中で上下左右にずれるので図形で描く） */
const CHEV = d => `<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="${d < 0 ? "M10 3 5 8l5 5" : "M6 3l5 5-5 5"}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
/* タブは上の段（ジャンル・ステータス・編集など）のすぐ下に固定する。上の段の高さを --dhh に入れておく */
function syncDhh() {
  const sh = $("#layer .sheet"),
    hd = sh && sh.querySelector(".dhead");
  fitTitle();
  if (hd) sh.style.setProperty("--dhh", hd.offsetHeight + "px");
}
/* 詳細のタイトルが長いとき：3行を超えたら文字を小さくして2行に収める。15px より小さくなるなら、13px までで3行に収める。
   言葉の切れ目だけでは入らないときは、言葉の途中でも折り返して（.jbrx）3行に詰める。それでも入りきらないときは 13px の3行で切る
   （全文はコピーのボタンで取れる）。作品の詳細・YouTube の詳細で共通 */
const TITLE_MIN2 = 15,
  TITLE_MIN3 = 13;
let fitMemo = null; // 前に合わせた結果 { key, fs, cls }（同じタイトル・同じ幅なら測り直さない）
function fitTitle() {
  const h = $("#layer .sheet .dhx h3");
  if (!h || !h.offsetParent) return;
  const key = `${h.textContent}|${innerWidth}|${document.documentElement.style.getPropertyValue("--pw")}|${document.fonts ? document.fonts.status : ""}`;
  if (fitMemo && fitMemo.key === key) {
    h.style.fontSize = fitMemo.fs;
    h.classList.remove("clamp3", "jbrx");
    if (fitMemo.cls) h.classList.add(...fitMemo.cls.split(" "));
    return;
  }
  fitTitleMeasure(h);
  fitMemo = { key, fs: h.style.fontSize, cls: ["clamp3", "jbrx"].filter(c => h.classList.contains(c)).join(" ") };
}
function fitTitleMeasure(h) {
  h.style.fontSize = "";
  h.classList.remove("clamp3", "jbrx");
  const lines = () => Math.round(h.getBoundingClientRect().height / (parseFloat(getComputedStyle(h).lineHeight) || 1));
  if (lines() <= 3) return;
  const base = Math.round(parseFloat(getComputedStyle(h).fontSize));
  const tries = [
    [2, TITLE_MIN2, false],
    [3, TITLE_MIN3, false],
    [3, TITLE_MIN3, true],
  ];
  for (const [max, min, any] of tries) {
    h.classList.toggle("jbrx", any);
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
function renderDetail(it) {
  const cs = coursOf(it);
  const stv = mediaLabels(it);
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
  const w = watchable(eps).filter(e => e.w).length;
  /* 映画・OVA・TV SPで話数が1話以下のときは話数タブを出さず、番組情報の下に目立たない「＋ 話数を追加」だけ置く */
  const noEp = ns && eps.length < 2 && !epEdit;
  /* 視聴ステータスはラベル1つ。押すと4つの選択肢が開く */
  const stBtn = `<span class="stw"><button type="button" class="pill dst ${it.s ? "s-" + esc(it.s) : "s-none"}" id="stOpen" aria-haspopup="true" aria-expanded="${stMenu}">${esc(stLabel(it.s || "未設定"))}<span class="stv" aria-hidden="true">▾</span></button>${stMenu ? `<span class="stmenu" role="menu">${STATUSES.map(s => `<button type="button" role="menuitemradio" data-set="${s}" aria-checked="${it.s === s}" class="s-${s}">${stLabel(s)}</button>`).join("")}</span>` : ""}</span>`;
  /* ステータスの要確認：ラベルの横に「!」、補足は上の段の下に出す */
  const stMs = upcoming(it) ? [] : missingOf(it).filter(x => x.k === "ステータス" || x.k === "ステータスのずれ");
  const epMs = missingOf(it).some(x => ["サブタイトル", "話数の表記", "話数の抜け", "話数の重複", "日付の確認", "未チェックの話"].includes(x.k));
  /* スマホ：ポスターの右（タイトルの下）に配信・公式サイトのボタン（PCは左の列） */
  /* 配信のボタンは配信サイトの色（URLからサイトが分かればそのサイト、分からなければ配信サイトが1つのときはその色） */
  const vsite = Object.keys(VOD_COLOR).find(k => normVod(k) === vurlSite(it.vurl)) || vodName(it);
  const lnk = [it.vurl ? `<a class="u-btn dtb vod${VOD_COLOR[vsite] ? " vc" : ""}"${vcStyle(vsite)} href="${esc(it.vurl)}" target="_blank" rel="noopener">${IC_PLAY}<span>${esc(vodName(it))}で見る</span></a>` : "", it.url ? `<a class="u-btn dtb" href="${esc(it.url)}" target="_blank" rel="noopener"><span>公式サイト</span>${IC_EXT}</a>` : ""].join("");
  const nv = navNeighbors(it.id),
    busy = !!(epEdit || arcEdit || slotEdit || subPaste || epOne != null);
  const navB = (d, lab, ic) => `<button type="button" class="u-btn icon sm dnav" data-dnav="${d}" aria-label="${lab}" title="${lab}${TOUCH ? "" : `（${d < 0 ? "←" : "→"}キー）`}" ${nv[d < 0 ? 0 : 1] && !busy ? "" : "disabled"}>${ic}</button>`;
  return `<div class="dmain"><div class="dhead"><div class="hdrow dnavrow"><div class="hdrow"><span class="meta dmeta dtop">${stBtn}${stMs.length ? wnMark("st") : ""}</span>${navB(-1, "前の作品", CHEV(-1))}${navB(1, "次の作品", CHEV(1))}<button type="button" class="u-btn sm" id="editItem" aria-label="作品を編集">編集</button><button class="u-btn icon sm soft close" type="button" data-close aria-label="閉じる">✕</button></div></div></div>
    <div class="dtit dhx"><div class="dhrow">${it.img ? `<button type="button" class="dtimg" data-imgview="1" aria-label="画像を大きく表示">${imgTag(it, "l", "dtimgi")}</button>` : `<button type="button" class="dtimg none" data-imgadd="1" aria-label="画像を貼り付け">${IMG_ICON}</button>`}<div class="dtc">${stMs.length ? wnNote("st", stMs.map(x => wnText(it, x)).join("")) : ""}<h3 class="jbr">${jbr(it.t)}<button type="button" class="tcopy" id="copyTitle" aria-label="タイトルをコピー" title="タイトルをコピー"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg></button></h3>
    ${lnk ? `<div class="dtbtns">${lnk}</div>` : ""}</div></div></div>
    ${noEp ? "" : `<div class="dtabs" role="tablist"><button type="button" role="tab" data-dtab="info">番組情報</button><button type="button" role="tab" data-dtab="ep">話数${eps.length ? ` <small>${w}/${watchable(eps).length}</small>` : ""}${epMs ? `<span class="wnt" aria-label="要確認あり">!</span>` : ""}</button></div>`}
    <div class="dpane dp-info">${infoCards(it, { md, ns, mv, stv, cs, songRows })}
    <div class="links">${typeof alChkOpen === "function" ? `<button type="button" class="u-chip add dlb" data-alcheck="1">${SRC[alSrcOf(it)].name}で確認</button>` : ""}${noEp ? `<button type="button" class="u-chip add dlb" id="epAddMv">＋ 話数を追加</button>` : ""}<button type="button" class="u-btn sm txt danger delsm" id="delItem">削除</button></div></div>
    <div class="dpane dp-ep"><h4><span class="h4l">話数</span>${eps.length && !epEdit ? `<span class="progrow"><span class="progn"><b>${w}</b> / ${watchable(eps).length}話</span><span class="prog"><i style="width:${Math.round((w / (watchable(eps).length || 1)) * 100)}%"></i></span></span>` : ""}${eps.length && it.k === "a" && !epEdit && !arcEdit && !slotEdit && !subPaste ? `<button type="button" class="u-btn sm hpaste" id="spOpen" aria-label="貼り付け" title="貼り付け">${PASTE_IC}</button>` : ""}${eps.length && !epEdit && !arcEdit && !slotEdit && !subPaste ? `<button type="button" class="u-btn sm iedit" id="epEditBtn">編集</button>` : ""}</h4>
    <div id="epArea">${subPaste ? subPasteHtml(it) : arcEdit ? arcEditHtml() : slotEdit ? slotEditHtml(it) : epEdit ? epEditorHtml(it) : epListHtml(it, eps)}</div></div></div>`;
}
/* 詳細のアラート：ふだんは1行に畳み、開くと項目ボタン。ボタンを押すとその項目だけの編集画面へ */
function refreshSheet() {
  if (form && form.inline) return;
  const it = items.find(x => x.id === openId);
  const el = $("#sheetIn");
  if (!it || !el) return;
  /* 前・次へ移ったときの横スライドは1回だけ。描き直した中身にまたかからないよう外す（保存のたびに揺れて見えるため） */
  el.classList.remove("dsl-l", "dsl-r");
  /* 描き直してもスクロール位置はそのまま */
  const sh = $("#layer .sheet");
  const pos = [el, sh].map(x => x && [x.scrollTop, x.scrollLeft]);
  const inner = [".gw", ".sp-list"].map(c => el.querySelector(c)).map((x, i) => x && [[".gw", ".sp-list"][i], x.scrollTop, x.scrollLeft]).filter(Boolean);
  el.innerHTML = renderDetail(it);
  syncDhh();
  [el, sh].forEach((x, i) => x && pos[i] && ((x.scrollTop = pos[i][0]), (x.scrollLeft = pos[i][1])));
  inner.forEach(([c, t, l]) => {
    const x = el.querySelector(c);
    if (x) (x.scrollTop = t), (x.scrollLeft = l);
  });
  noTabInfo();
}
/* 話数タブがない詳細（話数のない映画・OVA・TV SP）は、番組情報を表示する */
function noTabInfo() {
  const sh = $("#layer .sheet");
  if (sh && !sh.querySelector(".dtabs") && sh.classList.contains("t-ep")) setDTab("info");
}
function refreshEditor() {
  const it = items.find(x => x.id === openId);
  const a = $("#epArea");
  if (!(it && a && epEdit && !subPaste && !arcEdit && !slotEdit)) return;
  /* 作り直しの前後でスクロール位置を保つ（iOS Safariで一番上に飛ぶ対策） */
  const ss = [];
  for (let e = a.parentElement; e; e = e.parentElement) if (e.scrollTop) ss.push([e, e.scrollTop]);
  a.innerHTML = epEditorHtml(it);
  const back = () => ss.forEach(([e, v]) => { e.scrollTop = v; });
  back();
  requestAnimationFrame(back);
}
function openDetail(id, dir, keepNav) {
  const it = items.find(x => x.id === id);
  if (!it) return;
  /* 前・次の作品へ移るときはシートを作り直さず中身だけ入れかえ、今のタブもそのまま */
  const sh = dir && $("#layer .sheet");
  /* 並びは今の画面のもの。編集画面から戻ったときに、編集で絞り込みから外れて画面にない作品なら前の並びのまま（前・次へ移れるように） */
  if (!dir) {
    const ids = screenIds();
    if (ids.includes(id) || !(keepNav && navIds.includes(id))) navIds = ids;
  }
  openId = id;
  stMenu = false;
  epEdit = null;
  subPaste = null;
  epOne = null;
  arcEdit = null;
  slotEdit = null;
  arcFold = new Map();
  wnOpen.clear();
  if (sh) {
    const tab = sh.classList.contains("t-ep") ? "ep" : "info";
    sh.setAttribute("aria-label", it.t);
    const w = $("#sheetIn");
    w.innerHTML = renderDetail(it);
    syncDhh();
    w.classList.remove("dsl-l", "dsl-r");
    void w.offsetWidth;
    w.classList.add(dir > 0 ? "dsl-r" : "dsl-l");
    setDTab(tab);
    noTabInfo();
    markSel();
    return;
  }
  $("#layer").innerHTML =
    `<div class="scrim" data-close></div><div class="dp-grip" title="ドラッグで幅を変える（ダブルクリックで元の幅）" aria-hidden="true"></div><div class="sheet dpanel" role="dialog" aria-modal="true" aria-label="${esc(it.t)}"><div class="wrap" id="sheetIn">${renderDetail(it)}</div></div>`;
  syncDhh();
  setDTab(dTabBack || "info");
  dTabBack = "";
  markSel();
  /* スクロールしたら上の段に地の色を付ける（スクロール前は透明で、ポスターが上の段の横まで上がる） */
  const sh2 = $("#layer .sheet");
  sh2.addEventListener("scroll", () => sh2.classList.toggle("scrolled", sh2.scrollTop > 4), { passive: true });
  if (!TOUCH) $(".sheet .close").focus({ preventScroll: true });
}
/* 編集画面を出す。PCで右の詳細を開いているときは、詳細を押せない状態（.dbg）で後ろに残して、その上に重ねる（閉じると詳細に戻る） */
function openOverDetail(html) {
  const sh = IS_PC() && $("#layer .sheet.dpanel");
  if (!sh) {
    $("#layer").innerHTML = html;
    return;
  }
  sh.inert = true;
  sh.classList.add("dbg");
  $("#layer").replaceChildren(sh);
  sh.insertAdjacentHTML("afterend", html);
  markSel();
}
/* 詳細を「基本情報／話数」タブで切り替え（PC・スマホ共通）（タブの状態はシート自体のクラスで持つ） */
function setDTab(t) {
  const sh = $("#layer .sheet");
  if (!sh) return;
  sh.classList.toggle("t-info", t === "info");
  sh.classList.toggle("t-ep", t === "ep");
  sh.scrollTop = 0;
  if (t === "ep")
    requestAnimationFrame(() => {
      const n = sh.querySelector(".dp-ep .tl.next");
      if (n) {
        const sr = sh.getBoundingClientRect(),
          nr = n.getBoundingClientRect();
        if (nr.bottom > sr.bottom - 20) sh.scrollTop += nr.top - sr.top - stickH(sh) - 110;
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
  if (patch.s === "視聴済み" || patch.s === "未視聴") {
    const sit = items.find(x => x.id === id);
    if (sit && prevS !== patch.s) syncWatchToStatus(sit, patch.s, prevS);
  }
  render();
  if (openId === id && !epEdit) refreshSheet();
  if (msg) toast(msg);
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
/* 視聴チェックからステータスを自動で決める：全話✓→視聴済み、1話でも✓→視聴中（「見ない」はそのまま） */
function autoStatus(it, list) {
  if (it.s === "見ない" || !list.length) return null;
  const all = list.every(done),
    any = list.some(e => e.w);
  if (all) return it.s !== "視聴済み" ? "視聴済み" : null;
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
  if (!ch.length) return;
  saveWatch(it, l, ch, "", true);
  /* 誤タップでも戻せるように「元に戻す」を出す（チェックとステータスの両方を戻す） */
  toastUndo(on ? `放送済みの${ch.length}話をチェックしました` : `チェックを${ch.length}話外しました（見た日時も消えます）`, () => {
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
}
/* 作品の詳細画面（it＝開いている作品） */
const DETAIL_ACTIONS = [
  ["#editItem", (el, it) => openForm(it)],
  [
    "[data-imfold]",
    el => {
      const k = el.dataset.imfold;
      if (musFold.has(k)) musFold.delete(k);
      else musFold.add(k);
      refreshSheet();
    },
  ],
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
        if (state.mode === "w" && $("#clock")) $("#clock").innerHTML = weekTopHtml();
      };
      /* 行だけ消す（全体を描き直すとスクロール位置がずれて画面が動くため。元に戻すときは描き直して行を戻す） */
      master.alHide = [...new Set([...prev, id])];
      saveMaster();
      const row = el.closest(".serit");
      if (row) row.remove();
      else refreshSheet();
      if (state.mode === "w" && $("#clock")) $("#clock").innerHTML = weekTopHtml();
      toastUndo(`「${el.dataset.altitle}」を表示しないようにしました（新作・続編のお知らせにも出しません）`, () => set(prev));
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
  /* SERIES：アプリだけ／AniListのつながりも出す（切り替え）・作品の一覧をたたむ（この端末で覚える）。切り替えはたたむ行の中にあるので先に受ける */
  [
    "[data-sertog]",
    el => {
      serUI.al = el.dataset.sertog === "1";
      saveSerUI();
      refreshSheet();
    },
  ],
  [
    "[data-serfold]",
    () => {
      serUI.fold = !serUI.fold;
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
  ["#copyTitle", (el, it) => U.copy(it.t).then(ok => toast(ok ? "タイトルをコピーしました" : "コピーできませんでした"))],
  /* 未入力アラートの「なし」 */
  [
    "[data-nof]",
    (el, it) => {
      const k = el.dataset.nof;
      saveTitle(it.id, { noF: [...new Set([...(it.noF || []), k])] }, `${NOF_LAB[k]}を「なし」にしました`);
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
  ["[data-dtab]", el => setDTab(el.dataset.dtab)],
  /* 1話だけ編集 */
  [
    "[data-epone]",
    (el, it) => {
      epOne = +el.dataset.epone;
      refreshSheet();
      const r = $(".e1");
      /* スマホでは自動でキーボードを出さない（入力欄を押したときだけ） */
      if (r && !TOUCH) (r.querySelector(".e1-s") || r.querySelector(".e1-n")).focus({ preventScroll: true });
    },
  ],
  [
    "#e1Cancel",
    () => {
      epOne = null;
      refreshSheet();
    },
  ],
  ["#e1Save", (el, it) => saveEpOne(it)],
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
    "[data-gapnok]",
    (el, it) => {
      const k = el.dataset.gapnok;
      const ok = [...new Set([...(it.gapOk || []), k])];
      saveTitle(it.id, { gapOk: ok }, `${k.split("-")[0] === k.split("-")[1] ? k.split("-")[0] : k.replace("-", "〜")}話の抜けを問題なしにしました`);
    },
  ],
  /* 1話だけ削除：誤タップ防止のため、1回目で「本当に削除」に変わり、2回目で削除 */
  [
    "#e1Del",
    (el, it) => {
      if (!el.classList.contains("arm")) {
        el.classList.add("arm");
        el.textContent = "本当に削除";
        return;
      }
      const l = episodes(it);
      const x = l[epOne];
      epOne = null;
      if (!x) return refreshSheet();
      l.splice(l.indexOf(x), 1);
      saveEps(it, l, `${x.n}を削除しました`);
    },
  ],
  [
    "[data-set]",
    (el, it) => {
      stMenu = false;
      if (it.s === el.dataset.set) return refreshSheet();
      setStatus(it, el.dataset.set);
      refreshSheet();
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
      toggleEp(it, i, !episodes(it)[i].w);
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
      requestAnimationFrame(() => document.getElementById("epr-" + i)?.scrollIntoView({ block: "center", behavior: "smooth" }));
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
  /* 話数の編集 */
  [
    "#epEditBtn",
    (el, it) => {
      subPaste = null;
      epOne = null;
      erPanel = null;
      erArcFold = new Map();
      erShiftOn = false;
      erSeqOn = false;
      epEdit = { list: episodes(it).map(x => ({ ...x })) };
      refreshSheet();
    },
  ],
  /* 話数のない映画・OVA・TV SP：番組情報の下の「＋ 話数を追加」から話数の編集を開く */
  [
    "#epAddMv",
    (el, it) => {
      subPaste = null;
      epOne = null;
      erPanel = null;
      erArcFold = new Map();
      erShiftOn = false;
      erSeqOn = false;
      epEdit = { list: episodes(it).map(x => ({ ...x })) };
      refreshSheet();
      setDTab("ep");
    },
  ],
  [null, (el, it, e) => !!epEdit && runActions(EPEDIT_ACTIONS, e, it)],
  /* 削除：もう一度押すとゴミ箱へ（30日間は設定のゴミ箱から戻せる） */
  [
    "#delItem",
    (el, it) => {
      if (!el.dataset.c) {
        el.dataset.c = "1";
        el.textContent = "もう一度押すと削除";
        el.classList.add("armed");
        return;
      }
      const id = it.id,
        at = Date.now();
      over[id] = { ...(over[id] || {}), deleted: at };
      rebuild();
      close();
      render();
      mergeDoc("titles", id, { deleted: at }).catch(fail);
      toastUndo(`「${it.t.slice(0, 18)}」をゴミ箱に移しました`, () => trashRestore("titles", id, true));
    },
  ],
];
/* 横スライドが終わったらクラスを外す（その後に項目をその場で編集したときなどに、またスライドしないように） */
document.addEventListener("animationend", e => {
  if (e.animationName === "dslr" || e.animationName === "dsll") e.target.parentElement?.classList.remove("dsl-l", "dsl-r");
});
/* 前・次の作品へ（話数の編集などの途中は移らない） */
function detailNav(d) {
  if (!openId || epEdit || arcEdit || slotEdit || subPaste || epOne != null || (form && form.inline)) return;
  const id = navNeighbors(openId)[d < 0 ? 0 : 1];
  if (id) openDetail(id, d);
}
function onDetailClick(e) {
  const it = openId && items.find(x => x.id === openId);
  return !!it && runActions(DETAIL_ACTIONS, e, it);
}

/* ---------- PC：右の詳細パネルの幅（左の境目をドラッグ。最小は今の幅、最大はアプリの部分（左のレールを除く）の真ん中まで。ダブルクリックで元の幅。この端末で覚える） ---------- */
const PW_MIN = 470,
  K_PW = "adb.v3.pw";
const pwZoom = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--z")) || 1;
/* 最大：左のレールを除いたアプリの部分の真ん中まで */
/* パネルの右端（スクロールバーの分を除いた画面の右端） */
const pwRight = () => ($("#layer .sheet.dpanel") ? $("#layer .sheet.dpanel").getBoundingClientRect().right : document.documentElement.clientWidth);
const pwMax = () => {
  const rail = $("#sb") ? $("#sb").getBoundingClientRect().width : 0;
  return Math.max(PW_MIN, Math.floor((pwRight() - rail) / 2 / pwZoom()));
};
function pwApply(w) {
  const r = document.documentElement.style;
  if (!w || w <= PW_MIN) r.removeProperty("--pw");
  else r.setProperty("--pw", Math.min(w, pwMax()) + "px");
}
pwApply(+ls.get(K_PW) || 0);
addEventListener("resize", () => pwApply(+ls.get(K_PW) || 0));
document.addEventListener("pointerdown", e => {
  const g = e.target.closest && e.target.closest(".dp-grip");
  if (!g || e.button > 0) return;
  e.preventDefault();
  try {
    g.setPointerCapture(e.pointerId);
  } catch (_) {}
  document.documentElement.classList.add("pwdrag");
  const R = pwRight();
  const move = ev => pwApply(Math.round((R - ev.clientX) / pwZoom()));
  const up = ev => {
    g.removeEventListener("pointermove", move);
    g.removeEventListener("pointerup", up);
    g.removeEventListener("pointercancel", up);
    document.documentElement.classList.remove("pwdrag");
    const w = parseFloat(document.documentElement.style.getPropertyValue("--pw")) || 0;
    ls.set(K_PW, w > PW_MIN ? w : 0);
    syncDhh();
  };
  g.addEventListener("pointermove", move);
  g.addEventListener("pointerup", up);
  g.addEventListener("pointercancel", up);
});
document.addEventListener("dblclick", e => {
  if (!(e.target.closest && e.target.closest(".dp-grip"))) return;
  pwApply(0);
  ls.set(K_PW, 0);
});
/* 境目を押しても「外を押した」扱いにしない（詳細の中の編集を閉じない） */
document.addEventListener(
  "click",
  e => {
    if (e.target.closest && e.target.closest(".dp-grip")) e.stopImmediatePropagation();
  },
  true,
);
/* パネルの幅・一覧の幅に合わせて印を付ける（パネルが広い＝.pwide、一覧が狭い＝html.nlist） */
const pwRO =
  "ResizeObserver" in window
    ? new ResizeObserver(() => {
        const sh = $("#layer .sheet.dpanel"),
          m = $("#main");
        if (sh) sh.classList.toggle("pwide", IS_PC() && sh.clientWidth >= 760);
        document.documentElement.classList.toggle("nlist", !!(IS_PC() && sh && m && m.clientWidth < 640));
      })
    : null;
if (pwRO) {
  pwRO.observe($("#main"));
  new MutationObserver(() => {
    const sh = $("#layer .sheet.dpanel");
    if (sh) pwRO.observe(sh);
    else document.documentElement.classList.remove("nlist");
  }).observe($("#layer"), { childList: true });
}
