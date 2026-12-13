/* ===================== 作品の追加・編集（詳細の中でその項目だけ編集するときも） ===================== */
let form = null;
/* シリーズのメインのジャンル（裏で持つ）：a=アニメ、d=ドラマ・実写（ドラマ・実写映画・配信番組）
   設定で決めたもの → 使っている作品で多い方 → アニメ */
const serGroup = k => (k === "a" ? "a" : "d");
const SER_GL = { a: "アニメ", d: "ドラマ・実写" };
function seriesMainMap() {
  const cnt = {};
  items.forEach(i => {
    if (!i.series) return;
    const c = (cnt[i.series] = cnt[i.series] || { a: 0, d: 0 });
    c[serGroup(i.k)]++;
  });
  const set = master.seriesMain || {};
  const map = {};
  M("series").forEach(n => {
    const c = cnt[n];
    map[n] = set[n] || (c && (c.a || c.d) ? (c.a >= c.d ? "a" : "d") : "a");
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
function ensureDefaultSongs(f) {
  if (!f || (f.noSongs || []).length) return;
  const want = f.media === "tv" ? ["OP", "ED"] : ["主題歌"];
  want.forEach(t => {
    if (!f.songs.some(x => x.type === t)) f.songs.push({ type: t, s: "", st: "", ar: "", a: null, b: null });
  });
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
  `<label class="field"><span>${lab}</span><span class="dtw"><input id="${id}" class="dtx" type="text" inputmode="numeric" autocomplete="off" placeholder="2018/08/25" value="${esc(dtShow(v || ""))}"><button type="button" class="dtcal" data-dtcal="${id}" aria-label="カレンダーから選ぶ"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg></button><input type="date" class="dtpick" tabindex="-1" aria-hidden="true" data-dtfor="${id}"></span></label>`;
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
  return `<div id="fEpList" class="fep-wrap">
    ${l.length ? `<div class="fep-rows">${rows}</div>` : `<div class="ep-empty"><p class="ep-empty-t">話数がまだ登録されていません</p><p class="ep-empty-s">下のボタンから話数を追加できます（開始日を入れておくと日付も自動入力されます）</p></div>`}
    <div class="fep-add">
      <span class="edt-in"><input id="fEpAddN" type="number" min="1" max="200" value="1" inputmode="numeric" aria-label="追加する話数"><span>話</span></span>
      <button type="button" class="u-btn pri" id="fEpAddGo">＋ 話を追加</button>
    </div>
  </div>`;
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
function formHtml() {
  const f = form;
  vodSync(f);
  const y = new Date().getFullYear();
  const years = [];
  for (let k = y + 1; k >= 1960; k--) years.push(k);
  const dyn = f.cours.filter(c => c !== ALLYEAR);
  const songTypes = f.k === "a" ? ["OP", "ED", "主題歌", "挿入歌"] : ["主題歌", "挿入歌"];
  const sug = courOfDate(f.from);
  /* 新しく追加するときは要確認（⚠・主題歌タブの「!」）を出さない（form の fnew。まだ何も入れていないのに並ぶため。保存したあと編集で出る）
     要確認の項目は項目名を⚠付きの色にする。入力中の内容で判定し、入れたら消える（「なし」にチェックを入れても消える）
     文字の欄（開始日・放送時間・公式サイト・配信URL）は空かどうかを画面側（CSS の fchk）で見る。選ぶ項目・曲・ずれはここで判定（fmiss） */
  const nf = k => (f.noF || []).includes(k);
  const ta = (f.songs || []).filter(x => (x.s || x.st || x.ar || "").trim()).map(songTA);
  const MS = {
    st: hasSt(f.media) && !f.stations.length && !nf("st"),
    cours: hasCour(f.media) && ((!f.cours.length && !nf("cours")) || (!!f.from && courMismatch({ from: f.from, cours: f.cours }))),
    songs: (!ta.length && !(f.noSongs || []).length) || ta.some(x => !x.st.trim() !== !x.ar.trim()),
  };
  const fm = k => (MS[k] ? " fmiss" : "");
  const sec = (title, body, note = "", side = "", cls = "") =>
    `<section class="fsec${cls ? " " + cls : ""}"><h4>${title}${side}${note ? `<span class="hint">${note}</span>` : ""}</h4><div class="fgrid">${body}</div></section>`;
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
    /* 放送形態：ジャンル映画は出さず「公開（映画館／配信）」だけ。バラエティは TV／配信 の2つ。どのジャンルでも映画なら公開を選べる */
    /* 放送形態・放送局：PCでは1行に横並び（スマホは縦） */
    mtype: `<div class="frow3 full">${f.k === "f" ? "" : `<div class="field" id="fMedia"><span>放送形態</span>${ddBtn("media")}</div>`}
      ${f.media === "movie" ? `<div class="field"${f.k === "f" ? ' id="fMedia"' : ""}><span>公開</span><div class="u-seg segc" role="group" aria-label="公開">${seg("data-frel", [["", "映画館"], ["stream", "配信"]], f.rel || "")}</div></div>` : ""}</div>`,
    mst: `<div class="frow3 full">
      ${hasSt(f.media) ? `<div class="field${fm("st")}"><span>放送局</span>${ddBtn("st")}</div>` : ""}
      ${f.k === "d" ? `<div class="field" id="fSlot"><span>放送枠</span>${ddBtn("slot")}</div>` : ""}</div>`,
    /* 配信：配信サイトは入れず、配信URLから決める（URLの欄をいつも出し、分かったサイトを下に出す） */
    mvod: `<div class="field full fchk vurl-one"><label class="field" for="f-vurl"><span>配信URL</span></label><input id="f-vurl" type="url" inputmode="url" autocomplete="off" placeholder="https://" value="${esc(f.vurl || "")}">${nofBox("vurl")}<small class="vurl-hint">${vurlHint(f.vurl)}</small></div>`,
    from: `<label class="field fchk"><span>${{ movie: "公開日", ova: "発売日<small class=\"fl-sub\">（第1話）</small>", sp: "放送日" }[f.media] || "開始日<small class=\"fl-sub\">（第1話）</small>"}</span><span class="dtw"><input id="f-from" class="dtx" type="text" inputmode="numeric" autocomplete="off" placeholder="2018/08/25" value="${esc(dtShow(f.from))}"><button type="button" class="dtcal" data-dtcal="f-from" aria-label="カレンダーから選ぶ"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg></button><input type="date" class="dtpick" tabindex="-1" aria-hidden="true" data-dtfor="f-from"></span></label>`,
    time:
      !hasAirT(f.media)
        ? ""
        : `<div class="field fchk"><label class="field" for="f-time"><span>${f.media === "stream" ? "配信時間" : "放送時間"}</span></label><input id="f-time" placeholder="23:30　深夜は 25:00" inputmode="numeric" autocomplete="off" value="${esc(f.time)}">${nofBox("time", f.media === "stream" ? "配信時間" : "放送時間")}</div>`,
    sched: `<div class="field full"><div class="sched" id="schedHint">${schedText()}</div>
        </div>`,
    cours:
      !hasCour(f.media)
        ? ""
        : `<div class="field full${fm("cours")}"><span>放送クール</span>
        <div class="cours" id="coursBox"><div class="cours-l">${f.cours.includes(ALLYEAR) ? `<span class="tag static">通年</span>` : ""}${dyn.map(c => `<button type="button" class="u-chip tag" data-courdel="${c}" aria-label="${courLabel(c)}を外す">${courLabel(c)}</button>`).join("")}${!f.cours.length ? `<span class="none">未選択</span>` : ""}
          ${sug && !f.cours.includes(sug) && !f.cours.includes(ALLYEAR) ? `<button type="button" class="u-chip add sugbtn" data-courkey="${sug}">＋ ${courLabel(sug)}</button>` : ""}
          ${(() => {
            /* 2クール目以降：選んだ最後のクールの次をワンタップで */
            const last = dyn.filter(c => /^\d{4}/.test(c)).sort().pop();
            if (!last || f.cours.includes(ALLYEAR)) return "";
            const si = SEASONS.indexOf(last.slice(4)),
              nx = si === 3 ? `${+last.slice(0, 4) + 1}${SEASONS[0]}` : `${last.slice(0, 4)}${SEASONS[si + 1]}`;
            return f.cours.includes(nx) ? "" : `<button type="button" class="u-chip add sugbtn" data-courkey="${nx}">＋ ${courLabel(nx)}</button>`;
          })()}
          <button type="button" class="u-chip ${f.cours.includes(ALLYEAR) ? "on" : "add"} sugbtn" data-courall="1" aria-pressed="${f.cours.includes(ALLYEAR)}">${f.cours.includes(ALLYEAR) ? "✓ 通年" : "＋ 通年"}</button>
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
  P.media = P.mtype + P.mst + P.mvod;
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
  /* 作品情報の入力：詳細と同じ色つきアイコンのタイルにまとめる（放送・期間・放送局・配信と公式サイト）。中が空のタイルは出さない */
  const tile = (ic, h, body) => (body.replace(/<div class="frow3 full">\s*<\/div>/g, "").trim() ? `<div class="ftile ft-${ic}"><i class="dinfo-ic ic-${ic}" aria-hidden="true">${DI_IC[ic]}</i><div class="ftile-b"><b class="ftile-h">${h}</b><div class="fgrid">${body}</div></div></div>` : "");
  const infoTiles = (P, f) =>
    `<div class="ftiles">${tile("time", f.media === "stream" ? "配信" : f.media === "movie" ? "公開" : "放送", P.mtype + P.time)}${tile("per", f.media === "movie" ? "公開日" : "期間", P.from + P.cours)}${tile("st", "放送局", P.mst)}${tile("lnk", "配信・公式サイト", P.mvod + P.vurl + P.url)}</div>`;
  /* 上：タイトル、その下にジャンル・ステータス（色付きの札。押すと選択肢が開く） */
  const KINDS = [
    ["a", "アニメ", "ka"],
    ["d", "ドラマ", "kd"],
    ["f", "映画", "kf"],
    ["r", "バラエティ", "kr"],
  ];
  const ck = KINDS.find(x => x[0] === f.k) || KINDS[0];
  const head = `<div class="fhead"><input id="f-t" class="ftitle" autocomplete="off" placeholder="タイトル" aria-label="タイトル" value="${esc(f.t)}">
    <div class="fchips"><button type="button" class="u-chip fchip ${ck[2]}" data-fx="kind" aria-expanded="${f.fx === "kind"}" aria-label="ジャンル：${ck[1]}">${ck[1]}${DD_CHEV}</button><button type="button" class="u-chip fchip s-${esc(f.s)}" data-fx="status" aria-expanded="${f.fx === "status"}" aria-label="ステータス：${esc(stLabel(f.s))}">${esc(stLabel(f.s))}${DD_CHEV}</button></div>
    ${f.fx === "kind" ? `<div class="u-seg segc fxopt" role="group" aria-label="ジャンル">${seg("data-fk", KINDS, f.k)}</div>` : ""}${f.fx === "status" ? `<div class="u-seg segc fxopt fxst" role="group" aria-label="ステータス">${seg("data-fs", STATUSES.map(x => [x, stLabel(x), "s-" + x]), f.s)}</div>` : ""}</div>`;
  /* 作品の詳細の中での全体の編集（詳細と同じ並び）：タイトル・ジャンル・ステータス、作品情報（タブの外）、
     話数（話数の編集。貼り付けもここ）・主題歌・シリーズのタブ、いちばん下に削除。保存・キャンセルは詳細の上の段 */
  if (f.full) {
    const it = items.find(x => x.id === f.id);
    const info = infoTiles(P, f);
    const mu = `<div class="fnote-mu">${sgNoneBox() ? `<div class="fnote-top">${sgNoneBox()}</div>` : ""}<div class="fgrid">${P.songs}</div><div class="links"><button type="button" class="u-chip add epadd" data-relbadd="1">＋ 関連作品を追加</button></div></div>`;
    const ep = `<div id="epArea">${!it ? "" : subPaste ? subPasteHtml(it) : arcEdit ? arcEditHtml() : slotEdit ? slotEditHtml(it) : epEdit ? epEditorHtml(it) : ""}</div>`;
    const epCnt = epEdit ? epEdit.list.length : 0;
    return `<form id="titleF"${upcoming(f) ? ' class="fup"' : ""} novalidate>${head}
    <div class="dinfo dp-info">${info}</div>
    <div class="dnote-wrap">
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
    </div>
    <div class="fdel"><button type="button" class="fdel-b" id="delItem">この作品を削除</button><small>30日間はゴミ箱から戻せます</small></div>
    </form>`;
  }
  return `<div class="hdrow"><h3>${f.id ? "作品を編集" : "作品を追加"}</h3><button class="u-btn icon close" type="button" data-close aria-label="閉じる">✕</button></div>
    ${typeof alBoxHtml === "function" ? alBoxHtml() : ""}
    <form id="titleF"${(c => (c.length ? ` class="${c.join(" ")}"` : ""))([upcoming(f) && "fup", !f.id && "fnew"].filter(Boolean))} novalidate>
    ${head}
    ${(() => {
      const ftab = f.tab || "info";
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
        <div class="dtabs dnote-tabs fnote-tabs" role="tablist">
          <button type="button" role="tab" data-ftab="info" aria-selected="${ftab === "info"}">作品情報</button>
          <button type="button" role="tab" data-ftab="ep" aria-selected="${ftab === "ep"}">話数${epCnt ? ` <small>${epCnt}</small>` : ""}</button>
          <button type="button" role="tab" data-ftab="mu" aria-selected="${ftab === "mu"}">主題歌${songCnt ? ` <small>${songCnt}</small>` : ""}${MS.songs && f.id ? `<span class="wnt" aria-label="要確認あり">!</span>` : ""}</button>
          <button type="button" role="tab" data-ftab="sr" aria-selected="${ftab === "sr"}">シリーズ${f.series ? ` <small>✓</small>` : (f.noF || []).includes("ser") ? ` <small>単発</small>` : ""}</button>
        </div>
        <div class="dnote fnote">${fPane}</div>
      </div>`;
    })()}
    ${f.id ? `<div class="fdel"><button type="button" class="fdel-b" id="delItem">この作品を削除</button><small>30日間はゴミ箱から戻せます</small></div>` : ""}
    <div class="ffoot"><button type="button" class="u-btn" data-close>キャンセル</button><button class="u-btn pri primary" type="submit">${f.id ? "保存する" : "追加する"}</button></div>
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
        ...(old.dl ? { dl: true } : {}),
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
    if (typeof alReset === "function") alReset();
    form = {
      id: null,
      /* 次に見るリストから追加：ステータスは「次に見る」、ジャンルは切り替えの種類 */
      k: state.mode === "s" ? "r" : state.mode === "m" ? (state.sub === "a" ? "a" : "f") : state.mode === "d" || (state.mode === "nx" && nxUI.k === "d") ? "d" : state.mode === "nx" && nxUI.k === "m" ? "f" : "a",
      t: "",
      s: state.mode === "nx" ? NEXT : "未視聴",
      dow: -1,
      time: "",
      from: "",
      media: state.mode === "m" || (state.mode === "nx" && nxUI.k === "m") ? "movie" : state.mode === "s" ? "stream" : "tv",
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
  if (!TOUCH) $("#f-t").focus({ preventScroll: true });
}
/* 作品の詳細の「編集」：別の窓を開かず、詳細の画面をそのまま編集画面にする（話数の編集も同じ画面の話数タブで） */
function startFullEdit(it) {
  const sh = $("#layer .sheet");
  if (!sh || openId !== it.id) return;
  const tab = curDTab(sh);
  form.full = true;
  subPaste = null;
  epOne = null;
  arcEdit = null;
  slotEdit = null;
  erPanel = null;
  erArcFold = new Map();
  erShiftOn = false;
  erSeqOn = false;
  epEdit = { list: episodes(it).map(x => ({ ...x })) };
  epEdit.init = JSON.stringify(epEdit.list);
  stMenu = false;
  refreshSheet();
  readForm();
  form.init = JSON.stringify({ ...form, init: 0 });
  setDTab(tab);
  sh.scrollTop = 0;
}
/* 全体の編集を終える（保存しないで戻る・保存したあと） */
function endFullEdit() {
  closeDD();
  form = null;
  epEdit = null;
  subPaste = null;
  arcEdit = null;
  slotEdit = null;
  epOne = null;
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
/* 作品の詳細画面で、押した項目をその場で編集する（編集画面は開かない）
   Enter・保存で保存、詳細の別の場所を押すと保存して閉じる、✕・キャンセル・Escで取り消し */
function inlineAnchor(target, el) {
  /* 押した場所の下に出す。押した場所が描き直しで消えていたら、見えている同じ項目を探す */
  if (!el || !el.isConnected) {
    const l = [...document.querySelectorAll(`#sheetIn [data-jump="${target}"]`)];
    el = l.find(x => x.offsetParent !== null) || l[0];
    /* 関連作品の追加（編集画面のボタンから）：MUSICの枠のすぐ下に出す */
    if (target === "relb" && (!el || !el.dataset.rbk || el.dataset.rbk !== "new")) {
      const m = [...document.querySelectorAll("#sheetIn .icard.imusic")].find(x => x.offsetParent !== null);
      if (m) return m;
    }
  }
  if (!el) return null;
  /* 未入力アラート（上に固定の見出しの中）から開いたときは、見出しの中ではなく見出しのすぐ下に出す。
     見出しの中に出すと、固定の見出しが伸びてスクロールや矢印キーでの移動がおかしくなるため */
  if (el.closest(".dhead")) return el.closest(".dhead");
  if (target === "relb" && el.closest(".links")) return el.closest(".links");
  return el.closest(".icard,.dmiss,.ilinks") || el;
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
  if (typeof setDTab === "function") setDTab(tab);
  [...pane.children].forEach(c => (c.hidden = true));
  pane.insertAdjacentHTML("beforeend", `<div class="ined inpane${target === "onair" ? " insec" : ""}" id="formIn">${formHtml()}</div>`);
  readForm();
  form.init = JSON.stringify({ ...form, init: 0 });
  const box = $("#formIn");
  const i = box.querySelector(".fgrid input:not([type=date]):not([type=checkbox]):not([type=file])");
  if (i && !TOUCH) i.focus({ preventScroll: true });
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
function inPopPlace(box) {
  /* position: fixed で画面中央に十分な幅・高さで出すため、JSでの座標上書きは不要 */
  if (!box) return;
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
    dow: isMovie || (f.noF || []).includes("time") || !f.from ? -1 : dowOfDate(f.from),
    time: !hasAirT(f.media) ? "" : (normHM(f.time) ?? (f.time || "").trim()),
    from: f.from || "",
    media: f.media,
    rel: f.media === "movie" && f.rel === "stream" ? "stream" : "",
    stations: hasSt(f.media) ? f.stations : [],
    plat: f.media === "stream" ? f.plat : [],
    vods: f.media === "stream" ? [] : f.vods,
    cours: hasCour(f.media) ? f.cours : [],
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
  };
  patch.noF = [...new Set(f.noF || [])].filter(k => k in clr);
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
  if (hasAirT(f.media) && !(f.noF || []).includes("time") && normHM(f.time) === null) {
    if (f.full) setDTab("info");
    else if (!f.only && (f.tab || "info") !== "info") {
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
      else {
        const keepY = U.lockY;
        keepLock = keepY !== null;
        try {
          close();
          if (keepY !== null) {
            scrollTo(0, keepY);
            U.lock(true);
          }
          openDetail(f.id, 0, f.fromDetail);
        } finally {
          keepLock = false;
        }
      }
      return;
    }
  }
  if (f.id && f.full) {
    const id = f.id;
    form = null;
    epEdit = null;
    if (Object.keys(patch).length) await saveTitle(id, patch, epsToSave ? "" : "保存しました");
    if (epsToSave) {
      const sit = items.find(x => x.id === id);
      if (sit) await saveEps(sit, epsToSave, "保存しました");
    }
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
    const keepY = U.lockY;
    keepLock = keepY !== null;
    try {
      close();
      if (keepY !== null) {
        scrollTo(0, keepY);
        U.lock(true);
      }
      if (Object.keys(patch).length) await saveTitle(id, patch, epsToSave ? "" : "保存しました");
      if (epsToSave) {
        const sit = items.find(x => x.id === id);
        if (sit) await saveEps(sit, epsToSave, "保存しました");
      }
      openDetail(id, 0, f.fromDetail);
    } finally {
      keepLock = false;
    }
    return;
  }
  const id = "u" + Date.now().toString(36);
  patch.added = Date.now();
  /* AniListから入れたとき：AniListの作品番号も持つ（続編のお知らせで使う）。話数と画像は追加したあとに保存 */
  const al = f.al;
  if (al) patch[al.src === "tm" ? "tm" : "al"] = al.id;
  const keepY = U.lockY;
  keepLock = keepY !== null;
  try {
    close();
    if (keepY !== null) {
      scrollTo(0, keepY);
      U.lock(true);
    }
    await saveTitle(id, patch, "追加しました");
    if (epsToSave) {
      const sit = items.find(x => x.id === id);
      if (sit) await saveEps(sit, epsToSave, "");
    }
    if (al && typeof alAfterAdd === "function") alAfterAdd(id, al);
    /* 追加したら一覧に戻らず、その作品の詳細を開く */
    openDetail(id);
  } finally {
    keepLock = false;
  }
}
/* ポップアップ表示中は背景を固定する（共通部品 U.lock） */
const TOUCH = U.TOUCH;
const lockScroll = U.lock;
let keepLock = false;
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
      toastUndo(`「${it.t.length > 18 ? it.t.slice(0, 18) + "…" : it.t}」をゴミ箱に移しました`, () => trashRestore("titles", id, true));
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
        if (!TOUCH) c.querySelector(".sg-st")?.focus({ preventScroll: true });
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
      if (!form.songs.some(x => x.type === tp)) form.songs.push({ type: tp, s: "", st: "", ar: "", a: null, b: null });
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
      if (!form.songs.some(x => x.type === tp)) form.songs.push({ type: tp, s: "", st: "", ar: "", a: null, b: null });
    }),
  ],
  /* 1話だけ：チェックで「最後」の欄を出したり隠したり */
  ["[data-sgone]", formEdit(() => {})],
  /* 曲をたたむ／開く（同じ種類に2曲以上あるときだけ） */
  [
    "[data-sgfold]",
    formEdit(el => {
      const k = +el.dataset.sgfold;
      if (sgOpen.has(k)) sgOpen.delete(k);
      else sgOpen.add(k);
    }),
  ],
  [
    "[data-sgfoldall]",
    formEdit(el => {
      const ks = form.songs.map((x, k) => [x, k]).filter(([x]) => x.type === el.dataset.sgfoldall);
      const anyOpen = ks.some(([, k]) => sgOpen.has(k));
      ks.forEach(([, k]) => (anyOpen ? sgOpen.delete(k) : sgOpen.add(k)));
    }),
  ],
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
        if (!TOUCH && l.length) l[l.length - 1].focus({ preventScroll: true });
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
  [
    "[data-courall]",
    formEdit(() => {
      const on = form.cours.includes(ALLYEAR);
      form.cours = form.cours.filter(c => c !== ALLYEAR);
      if (!on) form.cours.unshift(ALLYEAR);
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

/* 作品の編集：開始日を未来日にしたら⚠を消す（fup。入力中の欄は描き直さない） */
document.addEventListener("input", e => {
  if (form && e.target && e.target.id === "f-from") $("#titleF")?.classList.toggle("fup", upcoming({ from: e.target.value }));
});
/* 作品の編集：ずれのアラート（配信URLなど）が出ている欄は、文字を入れたら消す */
document.addEventListener("input", e => {
  const fl = e.target && e.target.closest && e.target.closest("#titleF .fmiss");
  if (fl && e.target.matches("input:not([type=checkbox])")) fl.classList.remove("fmiss");
});
