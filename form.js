/* ===================== 作品の追加・編集（詳細の中でその項目だけ編集するときも） ===================== */
let form = null;
/* シリーズのジャンル（画面には出さない。候補の並び・シリーズを開く画面に使う）：a=アニメ、d=ドラマ・実写。使っている作品で多い方 → アニメ */
const serGroup = k => (k === "a" ? "a" : "d");
function seriesMainMap() {
  const cnt = {};
  items.forEach(i => {
    if (!i.series) return;
    const c = (cnt[i.series] = cnt[i.series] || { a: 0, d: 0 });
    c[serGroup(i.k)]++;
  });
  const map = {};
  M("series").forEach(n => {
    const c = cnt[n];
    map[n] = c && (c.a || c.d) ? (c.a >= c.d ? "a" : "d") : "a";
  });
  return { map, cnt };
}
/* 編集画面の曲：種類ごとの区切り（色の帯・見出し・＋追加・なし）に曲のカードを並べる */
const SONG_MAIN = ["OP", "ED", "主題歌"];
/* OP・ED・主題歌の「なし」：見出しのすぐ右に置く（曲が1曲もないときだけ） */
const sgNoneBox = () =>
  form.songs.some(x => songTA(x).st.trim() || songTA(x).ar.trim()) ? "" : `<label class="nofl sgno sghno"><input type="checkbox" class="nos" ${(form.noSongs || []).length ? "checked" : ""} aria-label="OP・ED・主題歌 なし"><span>なし</span></label>`;
/* 編集画面でたたんでいる曲（番号）。たためるのは同じ種類に2曲以上あるときだけ。ふだんは全部開いている */
/* 開いている曲（同じ種類に2曲以上のときは、最初はすべてたたむ） */
let sgOpen = new Set();
let sgAddK = -1;
/* TVはOP・EDを自動で開いた状態、それ以外は主題歌を開いた状態にする */
const sgTabOrder = f => (f.media === "tv" ? ["OP", "ED", "挿入歌", "主題歌"] : ["主題歌", "挿入歌", "OP", "ED"]);
/* その種類の曲が1曲もなければ、空の曲を1つ足す（入力欄を出すため） */
const sgEnsure = (f, t) => f.songs.some(x => x.type === t) || f.songs.push({ type: t, s: "", st: "", ar: "", a: null, b: null });
function ensureDefaultSongs(f) {
  if (!f || (f.noSongs || []).length) return;
  const want = f.media === "tv" ? ["OP", "ED"] : ["主題歌"];
  want.forEach(t => sgEnsure(f, t));
}
function songRowsHtml() {
  const f = form;
  const tabs = sgTabOrder(f);
  const curT = tabs.includes(f.sgTab) ? f.sgTab : tabs[0];
  const list = f.songs.map((x, k) => [x, k]).filter(([x]) => x.type === curT);
  const tabBar = `<div class="sgtabs" role="tablist" aria-label="主題歌の種類">${tabs
    .map(t => {
      const n = f.songs.filter(x => x.type === t && (songTA(x).st.trim() || songTA(x).ar.trim())).length;
      const on = t === curT;
      return `<button type="button" role="tab" class="sgtab ${SG_CLS[t]}${on ? " on" : ""}" data-sgtab="${t}" aria-selected="${on}">${t}${n ? `<small>${n}</small>` : ""}</button>`;
    })
    .join("")}</div>`;
  const row = (x, k, idx) => {
    const one = !!x.one;
    const { st, ar } = songTA(x);
    const rOpen = sgOpen.has(k);
    const sp = !one && f.span;
    const va = x.a ?? (sp ? sp[0] : ""),
      vb = x.b ?? (sp ? sp[1] : "");
    const rt = [rangeTxt(sp ? { a: va, b: vb } : x), ...exOf(x).map(exTxt)].filter(Boolean).join("・") || "全話";
    return `<div class="sg sgc-item${idx ? " sgc-div" : ""}${rOpen ? " open" : ""}" data-sg="${k}">
      <div class="sgc-top">
        <span class="sgc-badge ${SG_CLS[x.type] || ""}">${esc(x.type)}</span>
        <button type="button" class="sgc-rng" data-sgrtog="${k}" aria-expanded="${rOpen}">${esc(rt)} <span>${rOpen ? "▴" : "▾"}</span></button>
        <button type="button" class="u-btn sm txt danger del" data-sgdel="${k}" aria-label="この曲を削除">削除</button>
      </div>
      <div class="sg-f2"><input class="sg-st" value="${esc(st)}" placeholder="曲名" aria-label="曲名" autocomplete="off"><input class="sg-ar" value="${esc(ar)}" placeholder="アーティスト" aria-label="アーティスト" autocomplete="off"></div>
      ${
        rOpen
          ? `<div class="sgc-ext">
              <div class="sg-r"><input class="sg-a" type="number" min="0" inputmode="numeric" value="${va}" placeholder="最初" aria-label="使われた最初の話"><span class="sg-bw${one ? " inv" : ""}" ${one ? 'aria-hidden="true"' : ""}><span>〜</span><input class="sg-b" type="number" min="0" inputmode="numeric" value="${vb}" placeholder="最後" aria-label="使われた最後の話"></span><span>話</span>
                <label class="sg-onew"><input type="checkbox" class="sg-one" data-sgone="${k}" ${one ? "checked" : ""}>1話だけ</label></div>
              ${(x.ex || [])
                .map(
                  (r, j) =>
                    `<div class="sg-r sg-x" data-sgx="${j}"><input class="sg-xa" type="number" min="0" inputmode="numeric" value="${r.a ?? ""}" placeholder="最初" aria-label="ほかに使われた最初の話"><span>〜</span><input class="sg-xb" type="number" min="0" inputmode="numeric" value="${r.b ?? ""}" placeholder="最後" aria-label="ほかに使われた最後の話（1話だけなら空）"><span>話</span><span class="sg-sp"></span><button type="button" class="u-btn icon sm txt sg-xdel" data-sgxdel="${k}:${j}" aria-label="このほかの話を消す">×</button></div>`,
                )
                .join("")}
              <div class="sg-ft"><button type="button" class="u-chip add sg-exadd" data-sgex="${k}">＋ 別範囲を追加</button><select class="sg-t" aria-label="種類を変える" title="種類を変える">${SONG_TYPES.map(t => `<option value="${t}" ${t === x.type ? "selected" : ""}>${t}</option>`).join("")}</select></div>
            </div>`
          : ""
      }
    </div>`;
  };
  return `${tabBar}<div class="sgc-list">${list.map(([x, k], i) => row(x, k, i)).join("")}</div><div class="sgc-foot"><button type="button" class="u-chip add sgc-add" data-sgadd="${curT}">＋ ${curT}をもう1曲追加</button></div>`;
}
const dowOfDate = d => {
  if (!d) return -1;
  const [y, m, dd] = d.split("-").map(Number);
  if (!y) return -1;
  return (new Date(Date.UTC(y, m - 1, dd)).getUTCDay() + 6) % 7;
};
const courOfDate = d => {
  const y = +String(d || "").slice(0, 4);
  if (!y) return "";
  return `${y}${SEASONS[Math.floor(((+d.slice(5, 7) || 1) - 1) / 3)]}`;
};
function schedText() {
  const f = form;
  if (f.media === "movie") return f.from ? `${fmtD(f.from)} 公開` : "公開日を入れてください";
  if (f.media === "sp") return f.from ? `${fmtD(f.from)}${(f.time || "").trim() ? " <b>" + esc(f.time.trim()) + "</b>" : ""} 放送（TV SP）` : "放送日を入れてください";
  if (f.media === "ova") return f.from ? `${fmtD(f.from)}から発売` : "発売日を入れてください";
  if (f.media === "reg") {
    if (!f.from) return "記録を始める日（見始めた回の放送日）を入れると、放送曜日が自動で決まります";
    const t = (f.time || "").trim();
    return `毎週 <b>${DOW[dowOfDate(f.from)]}曜${t ? " " + esc(t) : ""}</b> 放送　${fmtD(f.from)}の回から記録`;
  }
  if (!f.from) return "開始日を入れると、放送曜日が自動で決まります";
  /* 放送時間なし＝毎週の放送ではない（一挙配信・不定期など）：曜日を決めない */
  if ((f.noF || []).includes("time")) return `${fmtD(f.from)}から ${f.media === "stream" ? "配信" : "放送"}（曜日・時間なし）`;
  const d = dowOfDate(f.from);
  const t = (f.time || "").trim();
  return `毎週 <b>${DOW[d]}曜${t ? " " + esc(t) : ""}</b> ${f.media === "stream" ? "配信" : "放送"}　${fmtD(f.from)}〜`;
}
const ONLY_A = {
  fSeries: ["シリーズ", ["series"]],
  "f-time": ["放送時間", ["time"]],
  fMedia: ["放送局・配信", ["media", "vurl"]],
  "f-from": ["放送日", ["from"]],
  coursBox: ["放送クール", ["cours"]],
  sgList: ["主題歌", ["songs"]],
  relb: ["関連作品", ["relb"]],
  onair: ["作品情報", ["media", "vurl", "from", "time", "cours", "series", "url"]],
  "f-url": ["公式サイト", ["url"]],
  "f-vurl": ["配信サイトURL", ["vurl"]],
};
/* 日付の入力欄（yyyy/MM/dd・カレンダー付き）。開始日と同じ作り */
const dtField = (id, lab, v) =>
  `<label class="field"><span>${lab}</span><span class="dtw"><input id="${id}" class="dtx" type="text" inputmode="numeric" autocomplete="off" placeholder="2018/08/25" value="${esc(dtShow(v || ""))}"></span></label>`;
/* 新規追加・全体編集の「話数」タブの中身 */
function formEpsHtml(f) {
  const l = f.eps || [],
    A = f.k === "a";
  const rows = l
    .map((e, i) => {
      const d = e.t ? dtShow(jst(e.t).day) : "";
      return `<div class="fer${A ? "" : " nosub"}" data-fer="${i}">
        <input class="fer-n" type="text" autocomplete="off" value="${esc(e.n || "")}" placeholder="${i + 1}話" aria-label="話数">
        ${A ? `<input class="fer-s" type="text" autocomplete="off" value="${esc(e.sub || "")}" placeholder="サブタイトル" aria-label="サブタイトル">` : ""}
        <input class="fer-d" type="text" inputmode="numeric" autocomplete="off" value="${esc(d)}" placeholder="2026/10/02" aria-label="放送日">
        <button type="button" class="u-btn icon sm txt del" data-fepdel="${i}" aria-label="この話を削除">✕</button>
      </div>`;
    })
    .join("");
  /* 話がないときは「話数を作る」（アニメ・ドラマは12話から。1話の日付は開始日から） */
  if (!l.length) {
    const n = ["a", "d"].includes(f.k) && !noSched(f.media) ? 12 : 1;
    const from = normDate(f.from || "");
    return `<div id="fEpList" class="fep-wrap"><div class="epmake"><b class="epmake-h">話数を作る</b>
      <div class="epmake-r"><span class="edt-in"><input id="fEpAddN" type="number" min="1" max="200" value="${n}" inputmode="numeric" aria-label="作る話数"><span>話</span></span>${ER.segHtml(f)}<button type="button" class="u-btn pri" id="fEpAddGo">作る</button></div>
      <p class="epmake-s">1話の日付：${from ? `開始日（${fmtDW(from)}${hasTime(f) ? ` ${esc(f.time)}` : ""}）から` : "開始日を入れると入ります"}</p></div></div>`;
  }
  return ER.dress(
    "f",
    f,
    l,
    `<div id="fEpList" class="fep-wrap">
    <div class="fep-rows">${rows}</div>
    <div class="fep-add">
      <span class="edt-in"><input id="fEpAddN" type="number" min="1" max="200" value="1" inputmode="numeric" aria-label="追加する話数"><span>話</span></span>
      <button type="button" class="u-btn pri" id="fEpAddGo">＋ 話を追加</button>
    </div>
  </div>`,
  ).innerHTML;
}
/* 配信URLの下の説明：入れたURLから分かった配信サイト（そのボタンになる）。空のときは何も出さない */
const vurlHint = u => {
  const s = String(u || "").trim();
  if (!s) return "";
  const n = vurlSiteName(s);
  return n ? `${logoImg(n)}<b>${esc(n)}</b> のボタンになります` : "どの配信サイトか分かりませんでした";
};
document.addEventListener(
  "input",
  e => {
    if (e.target.id !== "f-vurl") return;
    const h = e.target.parentNode.querySelector(".vurl-hint");
    if (h) h.innerHTML = vurlHint(e.target.value);
  },
  true,
);
/* 作品の追加：探す → 選ぶ → 確かめて追加。細かい入力欄は「くわしく入力」「手で入力」を押したとき（addAll）だけ */
let addAll = false;
const addMedia = k => (k === "f" ? "movie" : k === "r" ? "stream" : "tv");
const ADD_KINDS = [
  ["a", "アニメ"],
  ["d", "ドラマ"],
  ["f", "映画"],
  ["r", "バラエティ"],
];
/* 種類の切り替え・検索に戻るだけでは「入力中」とみなさない */
const formClean = () => {
  readForm();
  form.init = JSON.stringify({ ...form, init: 0 });
};
function addHtml(f) {
  const top = back => `<div class="hdrow">${back}<h3>作品を追加</h3><button class="u-btn icon close" type="button" data-close aria-label="閉じる">✕</button></div>`;
  if (!alS.got)
    return `<div class="ad ad-find">${top("")}
    <div class="u-seg ad-kind" role="group" aria-label="種類">${ADD_KINDS.map(([k, l]) => `<button type="button" data-addk="${k}" aria-pressed="${f.k === k}" aria-selected="${f.k === k}">${l}</button>`).join("")}</div>
    ${alBoxHtml()}<button type="button" class="ad-hand" data-addall>見つからないときは手で入力</button><form id="titleF" hidden novalidate></form></div>`;
  const row = (l, v, need) => (v || need ? `<div><dt>${l}</dt><dd${v ? "" : ' class="no"'}>${v ? esc(v) : "未入力"}</dd></div>` : "");
  /* 押すとその場で選べる行（一覧は dropdown.js の openDD） */
  const pick = (l, k, v) => `<div><dt>${l}</dt><dd class="ad-dd"><button type="button" class="fdd" data-fdd="${k}" aria-haspopup="listbox" aria-expanded="${ddOpen === k}" aria-label="${l}を選ぶ：${esc(v || "未入力")}"><span class="fdd-v${v ? "" : " no"}">${esc(v || "未入力")}</span>${DD_CHEV}</button></dd></div>`;
  const stv = (f.noF || []).includes("st") ? "なし" : (f.stations || []).join("・");
  const cv = f.al && f.al.cover;
  return `<div class="ad ad-ok">${top('<button type="button" class="ad-back" data-addback aria-label="検索に戻る">‹</button>')}
    <div class="ad-top"><span class="ad-im">${cv ? `<img src="${esc(cv)}" alt="">` : ""}</span><div><h4>${esc(f.t)}</h4><small>${esc(KM.lab(f))}</small></div></div>
    <div class="ad-box"><dl>${pick("ステータス", "status", stLabel(f.s))}${row(f.media === "movie" ? "公開日" : "開始日", dtShow(f.from), 1)}${f.media === "tv" || f.media === "sp" ? pick("放送局", "st", stv) : ""}${hasAirT(f.media) ? row(f.media === "stream" ? "配信時間" : "放送時間", f.time, 1) : ""}${row("シリーズ", f.series)}${row("配信URL", f.vurl, 1)}</dl>
    <button type="button" class="ad-more" data-addall>${f.media === "reg" ? "" : "話数・主題歌・シリーズなど、"}くわしく入力<span aria-hidden="true">›</span></button></div>
    <form id="titleF" novalidate>${ffootHtml("data-close", 'type="submit"', "追加する")}</form></div>`;
}
function formHtml() {
  if (!form.id && !form.only && !form.full && !addAll) return (vodSync(form), addHtml(form));
  const f = form;
  vodSync(f);
  const y = new Date().getFullYear();
  const years = [];
  for (let k = y + 1; k >= 1960; k--) years.push(k);
  const sug = courOfDate(f.from);
  /* 新しく追加するときは要確認（⚠・主題歌タブの「!」）を出さない（form の fnew。まだ何も入れていないのに並ぶため。保存したあと編集で出る）
     要確認の項目は項目名を⚠付きの色にする。入力中の内容で判定し、入れたら消える（「なし」にチェックを入れても消える）
     文字の欄（開始日・放送時間・公式サイト・配信URL）は空かどうかを画面側（CSS の fchk）で見る。選ぶ項目・曲・ずれはここで判定（fmiss） */
  const nf = k => (f.noF || []).includes(k);
  const ta = (f.songs || []).filter(x => (x.s || x.st || x.ar || "").trim()).map(songTA);
  const MS = {
    st: hasSt(f.media) && !f.stations.length && !nf("st"),
    cours: courOn(f.media, f.from) && !epSingle(f) && ((!f.cours.length && !nf("cours")) || (!!f.from && courMismatch({ from: f.from, cours: f.cours }))),
    songs: (!ta.length && !(f.noSongs || []).length) || ta.some(x => !x.st.trim() !== !x.ar.trim()),
  };
  const fm = k => (MS[k] ? " fmiss" : "");
  const P = {
    title: `<label class="field full"><span>タイトル</span><input id="f-t" autocomplete="off" placeholder="タイトル" value="${esc(f.t)}"></label>`,
    kind: `<div class="field"><span>ジャンル</span><div class="u-seg segc" role="group" aria-label="ジャンル">${seg(
      "data-fk",
      [
        ["a", "アニメ", "ka"],
        ["d", "ドラマ", "kd"],
        ["f", "映画", "kf"],
        ["r", "バラエティ", "kr"],
      ],
      f.k,
    )}</div></div>`,
    status: `<div class="field"><span>ステータス</span><div class="u-seg segc" role="group" aria-label="ステータス">${seg(
      "data-fs",
      STATUSES.map(s => [s, stLabel(s)]),
      f.s,
    )}</div></div>`,
    series: `<div class="field full" id="fSeries"><span>シリーズ</span><div class="fser-row"><button type="button" class="u-chip fser-single${(f.noF || []).includes("ser") ? " on" : ""}" data-fsingle="1" aria-pressed="${(f.noF || []).includes("ser")}">単発</button>${ddBtn("ser")}</div></div>`,
    /* ジャンル：大分類（アニメ・ドラマ・映画・バラエティ）→ 中分類（TV・TV SP・配信・映画館・OVA・毎週…）の1つのプルダウン（dropdown.js の km） */
    mtype: `<div class="field full"><span>ジャンル</span><button type="button" class="fdd" data-fdd="km" aria-haspopup="listbox" aria-expanded="${ddOpen === "km"}" aria-label="ジャンル：${esc(KM.lab(f))}"><span class="fdd-v"><span class="fdd-c">${esc(KM.lab(f))}</span></span>${DD_CHEV}</button></div>`,
    mst: `${hasSt(f.media) ? `<div class="field full${fm("st")}"><span>放送局</span>${ddBtn("st")}</div>` : ""}${f.k === "d" ? `<div class="field full" id="fSlot"><span>放送枠</span>${ddBtn("slot")}</div>` : ""}`,
    /* 配信：配信サイトは入れず、配信URLから決める（URLの欄をいつも出し、分かったサイトを下に出す） */
    mvod: `<div class="field full fchk vurl-one"><label class="field" for="f-vurl"><span>配信URL</span></label><input id="f-vurl" type="url" inputmode="url" autocomplete="off" placeholder="https://" value="${esc(f.vurl || "")}">${nofBox("vurl")}<small class="vurl-hint">${vurlHint(f.vurl)}</small></div>`,
    from: `<label class="field fchk"><span>${epSingle(f) ? "配信日" : { movie: "公開日", ova: "発売日<small class=\"fl-sub\">（第1話）</small>", sp: "放送日", reg: "記録開始日" }[f.media] || "開始日<small class=\"fl-sub\">（第1話）</small>"}</span><span class="dtw"><input id="f-from" class="dtx" type="text" inputmode="numeric" autocomplete="off" placeholder="2018/08/25" value="${esc(dtShow(f.from))}"></span></label>`,
    time:
      !hasAirT(f.media)
        ? ""
        : `<div class="field fchk"><label class="field" for="f-time"><span>${f.media === "stream" ? "配信時間" : "放送時間"}</span></label><input id="f-time" placeholder="23:30" inputmode="numeric" autocomplete="off" value="${esc(f.time)}">${nofBox("time", f.media === "stream" ? "配信時間" : "放送時間")}</div>`,
    sched: `<div class="field full"><div class="sched" id="schedHint">${schedText()}</div>
        </div>`,
    cours:
      !courOn(f.media, f.from) || epSingle(f)
        ? ""
        : `<div class="field full${fm("cours")}"><span>放送クール</span>
        <div class="cours" id="coursBox"><div class="cours-l">${f.cours.map(c => `<button type="button" class="u-chip tag" data-courdel="${c}" aria-label="${courLabel(c)}を外す">${courLabel(c)}</button>`).join("")}${!f.cours.length ? `<span class="none">未選択</span>` : ""}
          ${sug && !f.cours.includes(sug) ? `<button type="button" class="u-chip add sugbtn" data-courkey="${sug}">＋ ${courLabel(sug)}</button>` : ""}
          </div>
          <button type="button" class="fdd cour-dd" data-fdd="cour" aria-haspopup="listbox" aria-expanded="${ddOpen === "cour"}" aria-label="ほかのクールを選ぶ">${DD_CHEV}</button></div>${nofBox("cours")}</div>`,
    songs: `<div class="field full"><div class="sglist" id="sgList">${songRowsHtml()}</div></div>`,
    /* 関連作品（旧作・再放送など）：タイトル・放送開始と終了・主題歌。主題歌の行は作品の主題歌と同じ作り */
    relb: `<label class="field full"><span>タイトル</span><input id="f-rbt" type="text" autocomplete="off" placeholder="旧作・再放送・派生作品などのタイトル" value="${esc(f.rbT || "")}"></label>
        <div class="field full"><span>放送形態</span><div class="u-seg segc" role="group" aria-label="放送形態">${seg("data-frbm", ["tv", "sp", "movie", "ova", "stream"].map(k => [k, MEDIA_LAB[k]]), f.rbM || "")}</div></div>
        ${dtField("f-rbf", "放送開始", f.rbF)}${dtField("f-rbto", "放送終了", f.rbTo)}
        <div class="field full"><span>主題歌</span><div class="sglist" id="sgList">${songRowsHtml()}</div></div>`,
    url: `<div class="field full fchk"><label class="field" for="f-url"><span>公式サイト</span></label><input id="f-url" type="url" inputmode="url" autocomplete="off" placeholder="https://" value="${esc(f.url)}">${nofBox("url")}</div>`,
  };
  /* 配信URLだけを編集するときは配信の欄。ほかは配信の欄（mvod）に入っているので出さない */
  P.vurl = f.only === "f-vurl" ? P.mvod : "";
  /* 放送日時：放送時間の欄がある作品は、日付｜時刻を1つの枠に（日付を押すと日付と時刻を一緒に選ぶ。下の DTL） */
  P.dt = !hasAirT(f.media) || epSingle(f)
    ? ""
    : `<div class="field fchk fdt"><label class="field" for="f-from"><span>${f.media === "sp" ? "放送日" : "初回"}</span></label><div class="dtpair"><span class="dtw"><input id="f-from" class="dtx" type="text" inputmode="numeric" autocomplete="off" placeholder="2018/08/25" value="${esc(dtShow(f.from))}"></span><input id="f-time" placeholder="23:30" inputmode="numeric" autocomplete="off" value="${esc(f.time)}" aria-label="${f.media === "stream" ? "配信時間" : "放送時間"}（深夜は 25:00）"></div>${nofBox("time", f.media === "stream" ? "配信時間" : "放送時間")}</div>`;
  P.media = P.mst + P.mvod;
  if (f.only && ONLY_A[f.only]) {
    let [lab, keys] = ONLY_A[f.only];
    /* OP・ED・主題歌の「なし」は見出しの行の右に（曲が1曲もないときだけ） */
    const sgNone = f.only === "sgList" ? sgNoneBox() : "";
    /* 作品情報の編集は、全体編集の「作品情報」タブと同じ表形式（ON AIR 見出しは置かない） */
    const body =
      f.only === "onair"
        ? `<div class="fsec ftbl"><div class="fgrid">${P.mtype + P.mst + P.from + P.time + P.cours + P.mvod + P.vurl + P.series + P.url}</div></div>`
        : `<div class="fgrid only">${keys.map(k => P[k]).join("")}</div>`;
    return `<div class="hdrow"><h3 class="onlyh"><small>${esc(f.t)}</small>${lab}を編集</h3>${sgNone}<button class="u-btn icon close" type="button" data-back="1" aria-label="戻る">✕</button></div>
    <form id="titleF"${upcoming(f) ? ' class="fup"' : ""} novalidate>${body}
    <div class="ffoot">${f.only === "relb" && f.rbK !== "new" ? `<button type="button" class="u-btn sm txt danger delsm" id="rbDel" aria-label="この関連作品を削除">削除</button>` : ""}<button type="button" class="u-btn" data-back="1">キャンセル</button><button class="u-btn pri primary" type="submit">保存する</button></div></form>`;
  }
  /* 作品情報の入力：詳細と同じ並び・色つきアイコンのタイル（作品＝ジャンル・放送局（ドラマは放送枠も）、放送＝放送日時・クール、配信・公式サイト）。中が空のタイルは出さない */
  const tile = (cl, ic, h, body) => (body.trim() ? `<div class="ftile ft-${cl}"><i class="dinfo-ic ic-${ic}" aria-hidden="true">${DI_IC[ic === "ser" ? "tag" : ic]}</i><div class="ftile-b"><b class="ftile-h">${h}</b><div class="fgrid">${body}</div></div></div>` : "");
  const infoTiles = (P, f) =>
    `<div class="ftiles">${tile("ser", "ser", "作品", P.mtype + P.mst)}${P.dt ? tile("per", "time", f.media === "stream" ? "配信" : "放送", P.dt + P.cours) : tile("per", "per", f.media === "movie" ? "公開日" : epSingle(f) ? "配信" : "期間", P.from + P.cours)}${tile("lnk", "lnk", "配信・公式サイト", P.mvod + P.vurl + P.url)}</div>`;
  /* 上：タイトル、その下にステータス（色付きの札。押すと選択肢が開く）。ジャンルは作品情報の「作品」のプルダウン */
  const head = `<div class="fhead"><textarea id="f-t" class="ftitle" rows="1" autocomplete="off" enterkeyhint="done" placeholder="タイトル" aria-label="タイトル">${esc(f.t)}</textarea>
    <div class="fchips"><button type="button" class="u-chip fchip s-${esc(f.s)}" data-fx="status" aria-expanded="${f.fx === "status"}" aria-label="ステータス：${esc(stLabel(f.s))}">${esc(stLabel(f.s))}${DD_CHEV}</button></div>
    ${f.fx === "status" ? `<div class="u-seg segc fxopt fxst" role="group" aria-label="ステータス">${seg("data-fs", STATUSES.map(x => [x, stLabel(x), "s-" + x]), f.s)}</div>` : ""}</div>`;
  /* 作品の詳細の中での全体の編集（詳細と同じ並び）：タイトル・ジャンル・ステータス、作品情報（タブの外）、
     話数（話数の編集。貼り付けもここ）・主題歌・シリーズのタブ、いちばん下に削除。保存・キャンセルは下に固定（編・放送枠・貼り付けの編集を開いている間は、そちらのボタンだけ出す） */
  if (f.full) {
    const it = items.find(x => x.id === f.id);
    const info = infoTiles(P, f);
    const mu = `<div class="fnote-mu">${sgNoneBox() ? `<div class="fnote-top">${sgNoneBox()}</div>` : ""}<div class="fgrid">${P.songs}</div><div class="links"><button type="button" class="u-chip add epadd" data-relbadd="1">＋ 関連作品を追加</button></div></div>`;
    const ep = `<div id="epArea">${!it ? "" : subPaste ? subPasteHtml(it) : arcEdit ? arcEditHtml() : slotEdit ? slotEditHtml(it) : epEdit ? epEditorHtml(it) : ""}</div>`;
    const epCnt = epEdit ? epEdit.list.length : 0;
    return `<form id="titleF"${upcoming(f) ? ' class="fup"' : ""} novalidate>${head}
    <div class="dinfo dp-info">${info}</div>
    ${f.media === "reg" ? "" : `<div class="dnote-wrap">
      <div class="dtabs dnote-tabs" role="tablist">
        <button type="button" role="tab" data-dtab="ep">話数${epCnt ? ` <small>${epCnt}</small>` : ""}</button>
        <button type="button" role="tab" data-dtab="mu">主題歌${ta.length ? ` <small>${ta.length}</small>` : ""}${MS.songs ? `<span class="wnt" aria-label="要確認あり">!</span>` : ""}</button>
        <button type="button" role="tab" data-dtab="sr">シリーズ${f.series ? ` <small>✓</small>` : (f.noF || []).includes("ser") ? ` <small>単発</small>` : ""}</button>
      </div>
      <div class="dnote">
        <div class="dpane dp-ep">${ep}</div>
        <div class="dpane dp-mu">${mu}</div>
        <div class="dpane dp-sr"><div class="fsec ftbl"><div class="fgrid">${P.series}</div></div></div>
      </div>
    </div>`}
    <div class="fdel"><button type="button" class="fdel-b" id="delItem">この作品を削除</button><small>30日間はゴミ箱から戻せます</small></div>
    ${ffootHtml('id="dedCancel"', 'type="button" id="dedSave"', "保存する").replace('class="ffoot"', 'class="ffoot dedft"')}
    </form>`;
  }
  return `<div class="hdrow"><h3>${f.id ? "作品を編集" : "作品を追加"}</h3><button class="u-btn icon close" type="button" data-close aria-label="閉じる">✕</button></div>
    ${alBoxHtml()}
    <form id="titleF"${(c => (c.length ? ` class="${c.join(" ")}"` : ""))([upcoming(f) && "fup", !f.id && "fnew"].filter(Boolean))} novalidate>
    ${head}
    ${(() => {
      /* 毎週の番組は作品情報だけ（話数・主題歌・シリーズは持たない） */
      const reg = f.media === "reg";
      const ftab = reg ? "info" : f.tab || "info";
      const songCnt = ta.length;
      const epCnt = (f.eps || []).length;
      const fPane =
        ftab === "ep"
          ? formEpsHtml(f)
          : ftab === "mu"
            ? `<div class="fnote-mu">${sgNoneBox() ? `<div class="fnote-top">${sgNoneBox()}</div>` : ""}<div class="fgrid">${P.songs}</div>${f.id ? `<div class="links"><button type="button" class="u-chip add epadd" data-relbadd="1">＋ 関連作品を追加</button></div>` : ""}</div>`
            : ftab === "sr"
              ? `<div class="fsec ftbl"><div class="fgrid">${P.series}</div></div>`
              : infoTiles(P, f);
      return `<div class="dnote-wrap fnote-wrap">
        ${reg ? "" : `<div class="dtabs dnote-tabs fnote-tabs" role="tablist">
          <button type="button" role="tab" data-ftab="info" aria-selected="${ftab === "info"}">作品情報</button>
          <button type="button" role="tab" data-ftab="ep" aria-selected="${ftab === "ep"}">話数${epCnt ? ` <small>${epCnt}</small>` : ""}</button>
          <button type="button" role="tab" data-ftab="mu" aria-selected="${ftab === "mu"}">主題歌${songCnt ? ` <small>${songCnt}</small>` : ""}${MS.songs && f.id ? `<span class="wnt" aria-label="要確認あり">!</span>` : ""}</button>
          <button type="button" role="tab" data-ftab="sr" aria-selected="${ftab === "sr"}">シリーズ${f.series ? ` <small>✓</small>` : (f.noF || []).includes("ser") ? ` <small>単発</small>` : ""}</button>
        </div>`}
        <div class="dnote fnote">${fPane}</div>
      </div>`;
    })()}
    ${f.id ? `<div class="fdel"><button type="button" class="fdel-b" id="delItem">この作品を削除</button><small>30日間はゴミ箱から戻せます</small></div>` : ""}
    ${ffootHtml("data-close", 'type="submit"', f.id ? "保存する" : "追加する")}
    </form>`;
}
function seg(attr, opts, cur) {
  return opts
    .map(
      ([v, l, c]) =>
        `<button type="button" ${attr}="${v}" class="${c || ""}" aria-pressed="${String(cur) === String(v)}">${l}</button>`,
    )
    .join("");
}
function readForm() {
  if (!$("#titleF")) return;
  const g = id => $(id)?.value;
  const v = (id, key) => {
    const x = g(id);
    if (x !== undefined) form[key] = x;
  };
  v("#f-t", "t");
  if ($("#f-t")) form.t = form.t.replace(/\s*\n\s*/g, " ");
  v("#f-time", "time");
  if ($("#f-from")) form.from = normDate($("#f-from").value) || "";
  v("#f-url", "url");
  v("#f-vurl", "vurl");
  v("#f-rbt", "rbT");
  vodSync(form); // 保存する配信サイトを配信URLとそろえる
  if ($("#f-rbf")) form.rbF = normDate($("#f-rbf").value) || "";
  if ($("#f-rbto")) form.rbTo = normDate($("#f-rbto").value) || "";
  document.querySelectorAll("#titleF .nof").forEach(c => {
    const l = (form.noF || []).filter(x => x !== c.value);
    form.noF = c.checked ? [...l, c.value] : l;
  });
  if ($("#fEpList") && form.eps) {
    document.querySelectorAll("#fEpList .fer").forEach(r => {
      const e = form.eps[+r.dataset.fer];
      if (!e) return;
      const nv = r.querySelector(".fer-n")?.value.trim() || "";
      if (nv && nv !== e.n) {
        Object.assign(e, parseEpIn(nv));
        form.epsDirty = true;
      }
      const sv = r.querySelector(".fer-s");
      if (sv && sv.value.trim() !== (e.sub || "")) {
        e.sub = sv.value.trim();
        form.epsDirty = true;
      }
      const dv = r.querySelector(".fer-d")?.value.trim() || "";
      const prevD = e.t ? dtShow(jst(e.t).day) : "";
      if (dv !== prevD) {
        const nd = normDate(dv);
        if (!dv) {
          e.t = 0;
          form.epsDirty = true;
        } else if (nd) {
          const hm = e.t && !e.nt ? jst(e.t).hm : hasTime(form) ? form.time : "";
          e.t = dayTimeToT(nd, hm || "9:00");
          e.nt = !hm;
          form.epsDirty = true;
        }
      }
    });
  }
  if ($("#sgList")) {
    const nos = document.querySelector("#titleF .nos");
    if (nos) form.noSongs = nos.checked ? [...SONG_MAIN] : [];
  }
  if ($("#sgList"))
    document.querySelectorAll("#sgList [data-sg]").forEach(r => {
      const idx = +r.dataset.sg;
      const old = form.songs[idx];
      if (!old) return;
      const st = r.querySelector(".sg-st").value;
      const ar = r.querySelector(".sg-ar").value;
      const typeEl = r.querySelector(".sg-t");
      const aEl = r.querySelector(".sg-a");
      const bEl = r.querySelector(".sg-b");
      const oneEl = r.querySelector(".sg-one");
      const one = oneEl ? !!oneEl.checked : !!old.one;
      let a = old.a ?? null,
        b = old.b ?? null;
      if (aEl) {
        let av = aEl.value,
          bv = one ? av : bEl ? bEl.value : "";
        if (!one && form.span) {
          if (av !== "" && +av === form.span[0]) av = "";
          if (bv !== "" && +bv === form.span[1]) bv = "";
        }
        a = av === "" ? null : +av;
        b = bv === "" ? null : +bv;
      }
      const ex = aEl
        ? r.querySelector(".sg-x")
          ? [...r.querySelectorAll(".sg-x")].map(e => {
              const xa = e.querySelector(".sg-xa").value,
                xb = e.querySelector(".sg-xb").value;
              return { a: xa === "" ? null : +xa, b: xb === "" ? null : +xb };
            })
          : undefined
        : old.ex;
      form.songs[idx] = {
        type: typeEl ? typeEl.value : old.type,
        st,
        ar,
        s: songJoin(st, ar),
        a,
        b,
        ...(ex && ex.length ? { ex } : {}),
        ...(one ? { one: 1 } : {}),
      };
    });
}
function redrawForm() {
  const sh = $("#formIn")?.closest(".sheet") || $(".sheet.form") || $("#layer .sheet");
  const y = sh ? sh.scrollTop : 0;
  $("#formIn").innerHTML = formHtml();
  if (sh) sh.scrollTop = y;
}
/* 編集画面の一部だけ描き直す（sels に合う所を、今の form で作った中身と入れかえる） */
function redrawParts(sels) {
  const box = $("#formIn");
  if (!box) return;
  const t = document.createElement("template");
  t.innerHTML = formHtml();
  sels.forEach(s => {
    const a = box.querySelector(s),
      b = t.content.querySelector(s);
    if (a && b) a.replaceWith(b);
  });
}
/* 作品の追加・編集画面を開く。it＝編集する作品（なければ追加）、target・el＝詳細で押した項目（その項目だけ詳細の中で編集） */
function openForm(it, target, el) {
  epEdit = null;
  const y = new Date().getFullYear();
  if (it) {
    const m = mediaOf(it);
    form = {
      id: it.id,
      k: it.k,
      t: it.t,
      s: it.s || "未視聴",
      dow: it.dow ?? -1,
      time: it.time || "",
      from: it.from || "",
      media: m.media,
      rel: it.rel || "",
      stations: [...m.stations],
      plat: [...m.plat],
      vods: [...m.vods],
      songs: songsOf(it).map(x => ({ ...x })),
      eps: episodes(it).map(x => ({ ...x })),
      epsDirty: false,
      span: epSpan(it),
      noSongs: [...(it.noSongs || [])],
      noF: [...(it.noF || [])],
      series: it.series || "",
      slot: it.slot || "",
      url: it.url || "",
      vurl: it.vurl || "",
      cours: [...coursOf(it)],
      cy: yearOf(it) || y,
    };
  } else {
    alReset();
    addAll = false;
    form = {
      id: null,
      k: state.mode === "s" ? "r" : state.mode === "m" ? (state.sub === "a" ? "a" : "f") : state.mode === "d" ? "d" : "a",
      t: "",
      s: "未視聴",
      dow: -1,
      time: "",
      from: "",
      media: state.mode === "m" ? "movie" : state.mode === "s" ? "stream" : "tv",
      stations: [],
      plat: [],
      vods: [],
      songs: [],
      eps: [],
      epsDirty: false,
      noF: state.series.length === 1 && state.series[0] === SER_SINGLE ? ["ser"] : [],
      series: state.series.length === 1 && state.series[0] !== SER_SINGLE && state.series[0] !== SER_UNSET ? state.series[0] : "",
      slot: "",
      url: "",
      vurl: "",
      cours: [],
      cy: y,
    };
  }
  /* 関連作品の編集：主題歌の欄はその関連作品の曲に入れ替えて開く（保存も関連作品にだけ書く） */
  if (it && target === "relb") {
    const k = el && el.dataset && el.dataset.rbk != null ? el.dataset.rbk : "new";
    const r = k === "new" ? {} : (it.relb || [])[+k] || {};
    Object.assign(form, { rbK: k, rbT: r.t || "", rbM: r.md || "", rbF: r.from || "", rbTo: r.to || "", songs: (r.songs || []).map(x => ({ ...x })) });
  }
  sgOpen = new Set();
  form.sgTab = form.media === "tv" ? "OP" : "主題歌";
  ensureDefaultSongs(form);
  /* 1話だけの曲（最初＝最後）は「1話だけ」にチェックを入れて開く */
  form.songs.forEach(x => {
    if (x.a != null && x.b === x.a) x.one = 1;
  });
  /* 使われた話が空の曲は空のまま開く（空＝全話。開いて保存しただけで範囲が入らないように） */
  /* 項目を指定したときは、作品の詳細の中でその項目だけ編集する */
  if (it && ONLY_A[target]) return openInlineForm(target, el);
  if (it && target === "full") return startFullEdit(it);
  form.fromDetail = !!it && openId === it.id; // 詳細から開いたか（戻るときに前・次の並びを引き継ぐ）
  openId = null;
  const html = `<div class="scrim" data-close></div><div class="sheet form" role="dialog" aria-modal="true" aria-label="${form.id ? "作品を編集" : "作品を追加"}"><div class="wrap" id="formIn">${formHtml()}</div></div>`;
  dTabBack = form.fromDetail && $("#layer .sheet") ? curDTab($("#layer .sheet")) : "";
  $("#layer").innerHTML = html;
  readForm();
  form.init = JSON.stringify({ ...form, init: 0 });
  pcFocus($("#f-t") || $("#alQ"));
}
/* 作品の詳細の「編集」：別の窓を開かず、詳細の画面をそのまま編集画面にする（話数の編集も同じ画面の話数タブで） */
function startFullEdit(it) {
  const sh = $("#layer .sheet");
  if (!sh || openId !== it.id) return;
  const tab = curDTab(sh);
  form.full = true;
  subPaste = null;
  arcEdit = null;
  slotEdit = null;
  erArcFold = new Map();
  /* 毎週の番組は放送回を日付から作るので、話数の編集は持たない */
  epEdit = isReg(it) ? null : { list: episodes(it).map(x => ({ ...x })) };
  if (epEdit) epEdit.init = JSON.stringify(epEdit.list);
  stMenu = false;
  refreshSheet();
  readForm();
  form.init = JSON.stringify({ ...form, init: 0 });
  setDTab(tab);
  sh.scrollTop = 0;
  U.sheetFull();
}
/* 全体の編集を終える（保存しないで戻る・保存したあと） */
function endFullEdit() {
  closeDD();
  form = null;
  epEdit = null;
  subPaste = null;
  arcEdit = null;
  slotEdit = null;
  const sh = $("#layer .sheet");
  const tab = sh ? curDTab(sh) : "info";
  refreshSheet();
  setDTab(tab);
}
/* 保存する：作品情報・主題歌・シリーズと話数をまとめて保存 */
function saveFullEdit() {
  if (!form || !form.full) return;
  readForm();
  if (epEdit) {
    const l = epEdit.list.map(({ moved, ...x }) => x);
    if (JSON.stringify(l) !== epEdit.init) {
      form.eps = l;
      form.epsDirty = true;
    }
  }
  submitForm();
}
function inlinePane(target) {
  if (target === "sgList" || target === "relb") return ["mu", $("#sheetIn .dp-mu")];
  if (target === "fSeries") {
    const sr = $("#sheetIn .dp-sr");
    if (sr) return ["sr", sr];
  }
  return ["info", $("#sheetIn .dp-info")];
}
function openInlineForm(target, el) {
  const [tab, pane] = inlinePane(target);
  if (!pane) {
    form = null;
    return;
  }
  form.only = target;
  form.inline = true;
  inPopClear();
  U.sheetFull();
  setDTab(tab);
  [...pane.children].forEach(c => (c.hidden = true));
  pane.insertAdjacentHTML("beforeend", `<div class="ined inpane${target === "onair" ? " insec" : ""}" id="formIn">${formHtml()}</div>`);
  readForm();
  form.init = JSON.stringify({ ...form, init: 0 });
  const box = $("#formIn");
  const i = box.querySelector(".fgrid input:not([type=date]):not([type=checkbox]):not([type=file])");
  pcFocus(i);
}
function closeInlineForm() {
  closeDD();
  form = null;
  inPopClear();
}
/* 前面に出す編集・タブ内編集（作品・YouTubeの詳細で共通）：消す */
function inPopClear() {
  document.querySelectorAll("#layer .ined").forEach(x => x._popRO && x._popRO.disconnect());
  document.querySelectorAll("#layer .ined, #layer .inpop-bg").forEach(x => x.remove());
  document.querySelectorAll("#layer .dpane > [hidden], #layer .icard[hidden]").forEach(x => (x.hidden = false));
}
/* 変更があれば保存、なければ閉じるだけ */
function commitInlineForm() {
  if (!form || !form.inline) return;
  readForm();
  if (JSON.stringify({ ...form, init: 0 }) === form.init) closeInlineForm();
  else submitForm();
}
/* 編集画面の中身から、保存する項目を作る */
function buildPatch(f) {
  const t = (f.t || "").trim();
  const songs = f.songs
    .map(({ ex, one, ...x }) => {
      /* 飛び飛びの話：「最初」が空の行は保存しない。最後が最初より小さいときは入れ替える */
      const e = (ex || []).filter(r => r && r.a != null).map(r => (r.b != null && r.b < r.a ? { a: r.b, b: r.a } : r.b === r.a ? { a: r.a, b: null } : r));
      return { ...x, ...(e.length ? { ex: e } : {}), st: (x.st ?? x.s ?? "").trim(), ar: (x.ar || "").trim(), s: (x.s || "").trim() };
    })
    .filter(x => x.s);
  const isMovie = noSched(f.media);
  const patch = {
    k: f.k,
    t,
    s: f.s,
    dow: isMovie || epSingle(f) || (f.noF || []).includes("time") || !f.from ? -1 : dowOfDate(f.from),
    time: !hasAirT(f.media) ? "" : (normHM(f.time) ?? (f.time || "").trim()),
    from: f.from || "",
    media: f.media,
    rel: f.media === "movie" && f.rel === "stream" ? "stream" : "",
    stations: hasSt(f.media) ? f.stations : [],
    plat: f.media === "stream" ? f.plat : [],
    vods: f.media === "stream" ? [] : f.vods,
    cours: courOn(f.media, f.from) && !epSingle(f) ? f.cours : [],
    songs,
    noSongs: songs.length ? [] : f.noSongs || [],
    noF: [],
    series: (f.series || "").trim(),
    /* 放送枠はドラマだけ（ほかのジャンルにしたら外す） */
    slot: f.k === "d" ? (f.slot || "").trim() : "",
    url: (f.url || "").trim(),
    vurl: normVurl(f.vurl),
  };
  /* 入力した項目の「なし」は自動で外す */
  /* 「なし」にした項目は入力欄を隠しているので、残っている値は消して「なし」を優先 */
  const clr = {
    time: () => (patch.time = ""),
    st: () => (patch.stations = []),
    plat: () => (patch.plat = []),
    vods: () => (patch.vods = []),
    cours: () => (patch.cours = []),
    url: () => (patch.url = ""),
    vurl: () => (patch.vurl = ""),
    ser: () => (patch.series = ""),
    slot: () => (patch.slot = ""),
    eps: () => {}, // 単発の配信（話数なし）
  };
  patch.noF = [...new Set(f.noF || [])].filter(k => k in clr && (k !== "eps" || f.media === "stream"));
  patch.noF.forEach(k => clr[k]());
  return patch;
}
/* 関連作品を保存（k＝何番目か。null で削除） */
async function saveRelb(f, del) {
  const it = items.find(x => x.id === f.id);
  if (!it) return;
  const l = (it.relb || []).map(x => ({ ...x }));
  const k = f.rbK === "new" ? -1 : +f.rbK;
  if (del) {
    if (k >= 0) l.splice(k, 1);
  } else {
    const r = { t: (f.rbT || "").trim(), md: f.rbM || "", from: f.rbF || "", to: f.rbTo || "", songs: buildPatch(f).songs };
    if (!r.t && !r.md && !r.from && !r.to && !r.songs.length) {
      closeInlineForm();
      return;
    }
    if (k >= 0 && l[k].al) r.al = l[k].al; // AniList の作品番号（おすすめから入れたもの）
    if (k >= 0) l[k] = r;
    else l.push(r);
  }
  closeInlineForm();
  await saveTitle(f.id, { relb: l }, del ? "関連作品を削除しました" : "保存しました");
}
async function submitForm() {
  readForm();
  const f = form;
  if (f.only === "relb") return saveRelb(f);
  const t = (f.t || "").trim();
  if (!t) {
    $("#f-t").focus();
    toast("タイトルを入れてください");
    return;
  }
  /* 放送時間：「1900」なども「19:00」にそろえる。読めない入力は保存しない（「なし」のときはスキップ） */
  if (hasAirT(f.media) && !epSingle(f) && !(f.noF || []).includes("time") && normHM(f.time) === null) {
    if (f.full) setDTab("info");
    else if (!f.id && !addAll) {
      addAll = true;
      redrawForm();
    } else if (!f.only && (f.tab || "info") !== "info") {
      f.tab = "info";
      redrawForm();
    }
    $("#f-time")?.focus();
    toast("時刻は 24:30 のように入力してください");
    return;
  }
  const patch = buildPatch(f);
  const epsChangedInForm = !f.only && !!(f.epsDirty || (!f.id && (f.eps || []).length));
  const epsToSave = epsChangedInForm ? (f.eps || []).map(x => ({ ...x })) : null;
  /* 開いたときから変わった項目だけ保存する（触っていない項目で、ほかの端末の変更を消さないため） */
  if (f.id && f.init) {
    const base = buildPatch(JSON.parse(f.init));
    Object.keys(patch).forEach(key => JSON.stringify(patch[key]) === JSON.stringify(base[key]) && delete patch[key]);
    if (!Object.keys(patch).length && !epsToSave) {
      if (f.full) endFullEdit();
      else if (f.inline) closeInlineForm();
      else closeKeepY(null, () => openDetail(f.id, 0, f.fromDetail));
      return;
    }
  }
  /* 変えた項目と話数を保存（話数も保存するときは「保存しました」を1回だけ出す） */
  const saveChanged = async id => {
    if (Object.keys(patch).length) await saveTitle(id, patch, epsToSave ? "" : "保存しました");
    if (epsToSave) {
      const sit = items.find(x => x.id === id);
      if (sit) await saveEps(sit, epsToSave, "保存しました");
    }
  };
  if (f.id && f.full) {
    const id = f.id;
    form = null;
    epEdit = null;
    await saveChanged(id);
    if (openId === id) endFullEdit();
    return;
  }
  if (f.id && f.inline) {
    closeInlineForm();
    await saveTitle(f.id, patch, "保存しました");
    return;
  }
  if (f.id) {
    const id = f.id;
    await closeKeepY(
      () => saveChanged(id),
      () => openDetail(id, 0, f.fromDetail),
    );
    return;
  }
  const id = "u" + Date.now().toString(36);
  patch.added = Date.now();
  /* AniListから入れたとき：AniListの作品番号も持つ（続編のお知らせで使う）。話数と画像は追加したあとに保存 */
  const al = f.al;
  if (al) patch[al.src === "tm" ? "tm" : "al"] = al.id;
  await closeKeepY(
    async () => {
      await saveTitle(id, patch, "追加しました");
      if (epsToSave) {
        const sit = items.find(x => x.id === id);
        if (sit) await saveEps(sit, epsToSave, "");
      }
      if (al) alAfterAdd(id, al);
    },
    /* 追加したら一覧に戻らず、その作品の詳細を開く */
    () => openDetail(id),
  );
}
/* ポップアップ表示中は背景を固定する（共通部品 U.lock） */
const lockScroll = U.lock;
let keepLock = false;
/* 編集画面を閉じて詳細を開く：閉じても後ろの一覧の位置とスクロールの止めをそのままにする。
   work（保存など。なくてもよい）が終わってから open。open の直後に keepLock を戻す（open で中身が変わった知らせを受けて画面を止めるため） */
async function closeKeepY(work, open) {
  const keepY = U.lockY;
  keepLock = keepY !== null;
  try {
    close();
    if (keepY !== null) {
      scrollTo(0, keepY);
      U.lock(true);
    }
    if (work) await work();
    open();
  } finally {
    keepLock = false;
  }
}
/* ポップアップ表示中は後ろの画面を固定（PC・スマホ共通） */
new MutationObserver(() => !keepLock && lockScroll(!!$("#layer").firstElementChild)).observe($("#layer"), { childList: true });
/* 作品の追加・編集画面：入力中の内容を読み取ってから変えて、描き直す */
let sgExK = -1; // 飛び飛びの話を足した曲（足したあとその入力欄へ移るため）
const formEdit = (fn, after) => el => {
  readForm();
  fn(el);
  redrawForm();
  if (after) after();
};
const FORM_ACTIONS = [
  /* 全体の編集（詳細の中）：キャンセル・保存する */
  ["#dedCancel", () => endFullEdit()],
  ["#dedSave", () => saveFullEdit()],
  /* 作品の削除（編集画面のいちばん下）：もう一度押すとゴミ箱へ（30日間は設定のゴミ箱から戻せる） */
  [
    "#delItem",
    el => {
      const it = form && form.id && items.find(x => x.id === form.id);
      if (!it) return;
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
      toastUndo("ゴミ箱に移しました", () => trashRestore("titles", id, true));
    },
  ],
  /* 関連作品を追加：編集中の内容を保存して詳細に戻り、関連作品の入力欄を開く（タイトル未入力などで保存できなければ編集画面のまま） */
  [
    "[data-relbadd]",
    async () => {
      if (!form || !form.id) return;
      const id = form.id;
      await submitForm();
      if ($("#titleF")) return;
      const it = items.find(x => x.id === id);
      if (it && openId === id) openForm(it, "relb");
    },
  ],
  [
    "#rbDel",
    el => {
      if (!form) return;
      /* 1回目は確認（もう1回押すと削除） */
      if (!el.classList.contains("armed")) {
        el.classList.add("armed");
        el.textContent = "もう一度押す";
        return;
      }
      saveRelb(form, true);
    },
  ],
  ["[data-ftab]", formEdit(el => (form.tab = el.dataset.ftab))],
  [
    "#fEpAddGo",
    formEdit(
      () => {
        const cnt = Math.min(200, Math.max(1, +($("#fEpAddN") || {}).value || 1));
        if (!form.eps) form.eps = [];
        for (let k = 0; k < cnt; k++) form.eps.push(nextEp(form, form.eps));
        form.epsDirty = true;
      },
      () => {
        const last = document.querySelector(`#fEpList .fer[data-fer="${(form.eps || []).length - 1}"]`);
        if (last) scrollInSheet(last, { block: "nearest" });
      },
    ),
  ],
  [
    "[data-fepdel]",
    formEdit(el => {
      if (!form.eps) return;
      form.eps.splice(+el.dataset.fepdel, 1);
      form.epsDirty = true;
    }),
  ],
  ["[data-frel]", formEdit(el => (form.rel = el.dataset.frel))],
  /* 関連作品の放送形態：もう一度押すと外す */
  ["[data-frbm]", formEdit(el => (form.rbM = form.rbM === el.dataset.frbm ? "" : el.dataset.frbm))],
  [
    "[data-fdd]",
    el => {
      const k = el.dataset.fdd;
      if (ddOpen === k) return closeDD(true);
      openDD(k, el);
    },
  ],
  /* シリーズ：別のジャンルのシリーズからも探す */
  /* 曲を追加：前の曲の続きの話から最後の話まで */
  [
    "[data-sgadd]",
    formEdit(
      el => {
        const tp = el.dataset.sgadd;
        const same = form.songs.filter(x => x.type === tp);
        const last = same[same.length - 1];
        const sp = form.span;
        let nu;
        /* 前の曲が「1話だけ」なら、次の曲もその次の1話だけ（例：1話→2話→3話…） */
        if (last && last.one && last.a != null) nu = { a: last.a + 1, b: last.a + 1, one: 1 };
        /* 前の曲の範囲の続き（例：1〜6話の次は7〜最後）。それ以外は空（＝全話） */
        else if (last && last.b != null && sp && last.b < sp[1]) nu = { a: last.b + 1, b: sp[1] };
        else nu = { a: null, b: null };
        /* 同じ種類の最後の曲のすぐ後ろに入れる（種類ごとの並びを保つ） */
        const at = last ? form.songs.lastIndexOf(last) + 1 : form.songs.length;
        form.songs.splice(at, 0, { type: tp, s: "", st: "", ar: "", ...nu });
        sgOpen = new Set([...sgOpen].map(k => (k >= at ? k + 1 : k)));
        form.sgTab = tp;
        sgAddK = at;
      },
      () => {
        const c = document.querySelector(`.sg[data-sg="${sgAddK}"]`);
        if (!c) return;
        pcFocus(c.querySelector(".sg-st"));
        scrollInSheet(c, { block: "nearest" });
      },
    ),
  ],
  [
    "[data-fsingle]",
    formEdit(() => {
      const on = (form.noF || []).includes("ser");
      if (on) form.noF = (form.noF || []).filter(x => x !== "ser");
      else {
        form.series = "";
        form.noF = [...new Set([...(form.noF || []), "ser"])];
      }
    }),
  ],
  [
    "[data-sgtab]",
    formEdit(el => {
      const tp = el.dataset.sgtab;
      form.sgTab = tp;
      sgEnsure(form, tp);
    }),
  ],
  [
    "[data-sgrtog]",
    formEdit(el => {
      const k = +el.dataset.sgrtog;
      if (sgOpen.has(k)) sgOpen.delete(k);
      else sgOpen.add(k);
    }),
  ],
  [
    "[data-sgdel]",
    formEdit(el => {
      const d = +el.dataset.sgdel;
      const tp = form.songs[d]?.type || form.sgTab;
      form.songs.splice(d, 1);
      sgOpen = new Set([...sgOpen].filter(k => k !== d).map(k => (k > d ? k - 1 : k)));
      sgEnsure(form, tp);
    }),
  ],
  /* 1話だけ：チェックで「最後」の欄を出したり隠したり */
  ["[data-sgone]", formEdit(() => {})],
  /* 曲をたたむ／開く（同じ種類に2曲以上あるときだけ） */
  /* 飛び飛びの話：行を足す／消す */
  [
    "[data-sgex]",
    formEdit(
      el => {
        sgExK = +el.dataset.sgex;
        const x = form.songs[sgExK];
        if (x) x.ex = [...(x.ex || []), { a: null, b: null }];
      },
      () => {
        const l = document.querySelectorAll(`.sg[data-sg="${sgExK}"] .sg-xa`);
        pcFocus(l[l.length - 1]);
      },
    ),
  ],
  [
    "[data-sgxdel]",
    formEdit(el => {
      const [k, j] = el.dataset.sgxdel.split(":").map(Number);
      const x = form.songs[k];
      if (x && x.ex) x.ex.splice(j, 1);
    }),
  ],
  /* ジャンル・ステータス。映画は放送形態も映画に、配信番組は配信に */
  [
    "[data-fk],[data-fs]",
    formEdit(el => {
      if (el.dataset.fk) {
        form.k = el.dataset.fk;
        if (form.k === "f") form.media = "movie";
        if (form.k === "r" && form.media !== "tv" && form.media !== "stream") form.media = "stream";
      }
      if (el.dataset.fs) form.s = el.dataset.fs;
      form.fx = null;
    }),
  ],
  /* 作品の追加：種類を選ぶ */
  [
    "[data-addk]",
    el => {
      const k = el.dataset.addk;
      if (alS.busy || k === form.k) return;
      Object.assign(form, { k, media: addMedia(k), rel: "" });
      Object.assign(alS, { q: $("#alQ")?.value ?? alS.q, res: null, err: "", src: "" });
      redrawForm();
      formClean();
      pcFocus($("#alQ"));
    },
  ],
  /* 作品の追加：くわしく入力・手で入力 */
  [
    "[data-addall]",
    () => {
      if (alS.busy) return;
      const q = $("#alQ")?.value ?? alS.q;
      readForm();
      if (!alS.got && !form.t) form.t = q.trim();
      addAll = true;
      redrawForm();
      const sh = $("#layer .sheet");
      if (sh) sh.scrollTop = 0;
      pcFocus($("#f-t"));
    },
  ],
  /* 作品の追加：検索に戻る（さっきの検索結果をそのまま出す） */
  [
    "[data-addback]",
    () => {
      const { k, s } = form,
        { q, res, src } = alS;
      openForm(null);
      Object.assign(form, { k, s, media: addMedia(k) });
      Object.assign(alS, { q, res, src });
      redrawForm();
      formClean();
    },
  ],
  /* ジャンル・ステータスの札：押すと選択肢を開く／閉じる */
  ["[data-fx]", formEdit(el => (form.fx = form.fx === el.dataset.fx ? null : el.dataset.fx))],
  /* 放送クール */
  [
    "[data-courkey]",
    formEdit(el => {
      if (!form.cours.includes(el.dataset.courkey)) form.cours.push(el.dataset.courkey);
      form.cours.sort();
    }),
  ],
  ["[data-courdel]", formEdit(el => (form.cours = form.cours.filter(c => c !== el.dataset.courdel)))],
];
/* 詳細の中でその場で編集しているとき：✕で取り消し、外を押したら保存して閉じる（別の項目を押したらそのまま次を編集） */
function onTitleFormClick(e) {
  if (form && form.inline) {
    if (e.target.closest(".ined [data-back]")) {
      closeInlineForm();
      return true;
    }
    /* 描き直しで消えた場所へのクリックは「外を押した」ではない */
    if (!e.target.isConnected) return true;
    if (!e.target.closest(".ined")) {
      const jp = e.target.closest("#sheetIn [data-jump]");
      const tgt = jp && jp.dataset.jump;
      commitInlineForm();
      if (form && form.inline) return true; // 入力エラーなどで保存できなかったときは閉じずにとどめる
      if (!tgt || e.target.closest("a,button:not([data-jump])")) return false; // ほかのボタン（閉じる・タブなど）はそのまま動かす
      const it = items.find(x => x.id === openId);
      if (it) openForm(it, tgt, jp);
      return true;
    }
  }
  return !!form && runActions(FORM_ACTIONS, e);
}

/* 曲の並び替え：⠿を押さえたまま上下に動かす（同じ種類の中だけ）。
   画面の並び＝保存する並びなので、入力内容を読み直してたたみ状態だけ番号を付けかえる */
SORT_DONE.sg = () => {
  if (!form) return;
  const old = [...document.querySelectorAll("#sgList [data-sg]")].map(c => +c.dataset.sg);
  readForm();
  sgOpen = new Set(old.map((k, i) => (sgOpen.has(k) ? i : -1)).filter(i => i >= 0));
  redrawForm();
};

document.addEventListener("input", e => {
  /* 作品の編集：開始日を未来日にしたら⚠を消す（fup。入力中の欄は描き直さない） */
  if (form && e.target && e.target.id === "f-from") $("#titleF")?.classList.toggle("fup", upcoming({ from: e.target.value }));
  /* 作品の編集：ずれのアラート（配信URLなど）が出ている欄は、文字を入れたら消す */
  const fl = e.target && e.target.closest && e.target.closest("#titleF .fmiss");
  if (fl && e.target.matches("input:not([type=checkbox])")) fl.classList.remove("fmiss");
});
