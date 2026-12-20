/* テスト環境だけで試す改修（本番の関数を上書きして試す）。番組表から開くと次に見る話へ は detail.js の nextEpOn で切り替え */

/* ---------- 検証中：作品の登録・編集の「放送日」の欄で、日付と時刻を一緒に選ぶ（OS の日付と時刻の選択 datetime-local） ---------- */
/* 放送時間の欄がある作品（TV・TV SP・配信など）だけ。選んだ時刻が0〜4時なら前の日の24〜28時にする（金曜 1:30 → 木曜 25:30）。
   開くときは今の放送日と放送時間を入れておく（木曜 25:30 → 金曜 1:30）。打ち込み・放送時間の欄だけを押すのは今までどおり。
   helpers.js の日付の選択（.osd-pk）の型を変え、値の出し入れだけをここで受け持つ */
const DTL = {
  on: () => !!($("#f-from") && $("#f-time") && !$("#f-time").closest(".fchk")?.querySelector(".nof:checked")),
  pk: () => $("#f-from")?.parentElement.querySelector(".osd-pk"),
  /* 放送日・放送時間 → 選択の値（2026-12-24 と 25:30 → 2026-12-25T01:30） */
  seed(pk) {
    const d = normDate($("#f-from").value);
    if (!d) return (pk.value = "");
    const m = String($("#f-time").value || "").match(/(\d{1,2})\D?(\d{2})/);
    let h = m ? +m[1] : 0;
    const mi = m ? m[2] : "00";
    const dt = new Date(d + "T00:00:00");
    if (h >= 24) {
      h -= 24;
      dt.setDate(dt.getDate() + 1);
    }
    const ymd = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
    pk.value = `${ymd}T${String(h).padStart(2, "0")}:${mi}`;
  },
};
/* 欄ができたら・放送形態が変わったら選択の型を合わせる */
new MutationObserver(() => {
  const pk = DTL.pk();
  if (!pk) return;
  const t = DTL.on() ? "datetime-local" : "date";
  if (pk.type !== t) pk.type = t;
}).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["checked"] });
document.addEventListener("change", e => e.target.classList?.contains("nof") && DTL.pk() && (DTL.pk().type = DTL.on() ? "datetime-local" : "date"));
/* スマホ：押したとき今の値を入れる（helpers.js が日付だけを入れたあとに入れ直す） */
document.addEventListener("touchstart", e => {
  const pk = e.target.closest && e.target.closest(".osd-pk");
  if (pk && pk === DTL.pk() && pk.type === "datetime-local") DTL.seed(pk);
}, { passive: true, capture: true });
/* PC：押したら日付と時刻の選択を開く（helpers.js の日付だけの選択より先に受ける） */
addEventListener("click", e => {
  const t = e.target.closest && e.target.closest("#f-from");
  const pk = t && !U.TOUCH && DTL.pk();
  if (!pk || pk.type !== "datetime-local") return;
  e.stopPropagation();
  DTL.seed(pk);
  try {
    pk.showPicker();
  } catch (_) {}
}, true);
/* 選んだ値を放送日・放送時間の欄へ（0〜4時は前の日の24〜28時） */
addEventListener("change", e => {
  const pk = e.target.closest && e.target.closest(".osd-pk");
  if (!pk || pk !== DTL.pk() || pk.type !== "datetime-local" || !pk.value) return;
  e.stopPropagation();
  const [d, tm] = pk.value.split("T");
  let [h, mi] = tm.split(":").map(Number);
  const dt = new Date(d + "T00:00:00");
  if (h < 5) {
    h += 24;
    dt.setDate(dt.getDate() - 1);
  }
  const put = (el, v) => {
    el.value = v;
    el.dataset.prev = "";
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  };
  put($("#f-from"), `${dt.getFullYear()}/${String(dt.getMonth() + 1).padStart(2, "0")}/${String(dt.getDate()).padStart(2, "0")}`);
  put($("#f-time"), `${h}:${String(mi).padStart(2, "0")}`);
}, true);
addEventListener("input", e => e.target.closest?.(".osd-pk") === DTL.pk() && DTL.pk()?.type === "datetime-local" && e.stopPropagation(), true);

/* ---------- 検証中：作品の詳細の上を「作品・放送・評価」の3つに。detail.js の infoCards を上書き ----------
   作品＝つながった札「✦ アニメ｜📺 TV」と、その下に放送局・全◯話（放送局の行はなくす）
   放送＝毎週の作品（TV・配信）だけ。「毎週 日曜 16:30」（途中で曜日・時刻が変わった作品は「◯話から」と、たためる「これまでの放送枠」）、
         その下にクールの札と「開始日 〜 終了日」（終了日は同じ年なら年を省く）。放送日時・放送期間の2行をまとめる
   評価＝AniList の点数とリスト数（上の見出しの行から移す）。見出しの行のジャンル・クールは上に移したので出さない
   要確認の「!」・未設定の札はそのまま元の行から持ってくる */
/* 放送日時のアイコン：カレンダーに時計（編集の「放送日時」の欄で使う） */
DI_IC.air = DI_SVG('<path d="M20.5 11V8a3 3 0 0 0-3-3h-11a3 3 0 0 0-3 3v9a3 3 0 0 0 3 3H11"/><path d="M3.5 10h17M8 3v4M16 3v4"/><circle cx="17.5" cy="17.5" r="4"/><path d="M17.5 15.8v1.8l1.2.8"/>');
/* ---------- 検証中：放送枠の変更を話数ではなく日付で見せる・入れる（保存は今と同じ「a＝その話から」。入れた日付も d に残す） ----------
   日付 → その日より後で最初の話の番号。話がまだないときは開始日からの週数で数える */
const SD = {
  /* a話の放送日（話数の並びから。28時までは前の日） */
  dayOf(l, a) {
    const e = l.find(e => e.t && !e.na && epNum(e.n) === a);
    return e ? jst(e.t).day : "";
  },
  aOf(it, l, d) {
    if (!d) return null;
    for (const e of l) {
      const n = epNum(e.n);
      if (n != null && e.t && !e.na && jst(e.t).day >= d) return Math.ceil(n);
    }
    const ns = l.map(e => epNum(e.n)).filter(n => n != null);
    if (ns.length) return Math.floor(Math.max(...ns)) + 1;
    const f = normDate(it.from || "");
    return f && d > f ? Math.floor((dayNo(d) - dayNo(f)) / 7) + 1 : 1;
  },
  /* 2010/03/30（同じ年の終わりの日は 03/30） */
  ymd: (d, same) => (same && same.slice(0, 4) === d.slice(0, 4) ? d.slice(5) : d).replace(/-/g, "/"),
  md: d => d.slice(5).split("-").map(Number).join("/"),
  /* 今の話の並び（話数の編集中は編集中のもの） */
  list: it => (epEdit && epEdit.list) || episodes(it),
  it: null,
};
const WK = {
  tag: DI_SVG('<path d="M3 12V5a2 2 0 0 1 2-2h7l9 9-9 9z"/><circle cx="8" cy="8" r="1.5"/>'),
  star: DI_SVG('<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>'),
  /* 大分類のアイコン */
  K: {
    a: DI_SVG('<path d="M12 3l1.8 4.7L18.5 9l-4.7 1.8L12 15.5l-1.8-4.7L5.5 9l4.7-1.3z"/><path d="M18 15l.8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8z"/>'),
    d: DI_SVG('<rect x="3" y="9" width="18" height="11" rx="2"/><path d="M3 9l3-5 4 4 4-4 4 4"/>'),
    f: DI_SVG('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>'),
    r: DI_SVG('<circle cx="12" cy="12" r="9"/><path d="M8 14a5 5 0 0 0 8 0M9 9.5h.01M15 9.5h.01"/>'),
  },
  /* 放送形態のアイコン（mediaLabOf の2つ目） */
  M: {
    tv: DI_IC.st,
    sp: DI_IC.st,
    stream: DI_SVG('<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M10 9l4 2-4 2z"/><path d="M8 21h8"/>'),
    movie: DI_SVG('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16"/>'),
    ova: DI_SVG('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/>'),
    reg: DI_SVG('<path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3"/><path d="M18 3v4h-4M6 21v-4h4"/>'),
  },
  row: (ic, cls, k, v, c) => `<div class="dinfo-row wkrow ${c}"><i class="dinfo-ic ${cls}" aria-hidden="true">${ic}</i><span class="dinfo-k">${k}</span><div class="dinfo-v">${v}</div></div>`,
  /* 放送枠の移り変わり [{a, d（その枠の最初の放送日）, e（最後の放送日）, dow, time}]（1つ目は開始日から） */
  hist(it) {
    const f = normDate(it.from || "");
    const l = episodes(it);
    const h = [{ a: 1, d: f, dow: it.dow >= 0 ? it.dow : f ? (dayNo(f) + 3) % 7 : -1, time: it.time || "" }];
    slotsOf(it).forEach(r => {
      const p = h[h.length - 1];
      h.push({ a: r.a, d: SD.dayOf(l, r.a) || r.d || "", dow: r.dow >= 0 ? r.dow : p.dow, time: r.time || p.time });
    });
    /* 終わりの日＝次の枠の前の、日付のある最後の話 */
    h.forEach((r, i) => {
      const nx = h[i + 1];
      if (!nx) return;
      const pv = l.filter(e => e.t && !e.na && epNum(e.n) != null && epNum(e.n) < nx.a).pop();
      r.e = pv ? jst(pv.t).day : "";
    });
    return h;
  },
};
{
  const _infoCards = infoCards;
  infoCards = function (it, o) {
    const r = _infoCards(it, o);
    const t = document.createElement("template");
    t.innerHTML = r.bc;
    const card = t.content.querySelector(".ibc"),
      list = card?.querySelector(".dinfo-list"),
      ich = card?.querySelector(".ich");
    if (!list) return r;
    const rowOf = ic => list.querySelector(`:scope>.dinfo-row>.ic-${ic}`)?.parentElement;
    const valOf = el => el?.querySelector(".dinfo-v");
    const cour = ich?.querySelector(".di-cour")?.outerHTML.replace("di-cour", "wk-cour") || "";
    /* 作品 */
    const ml = mediaLabOf(it);
    const kn = KIND_LAB[it.k] || "ドラマ";
    const pill = `<span class="wkj"><b>${WK.K[it.k] || ""}${esc(kn)}</b>${ml ? `<span>${WK.M[ml[1]] || ""}${esc(ml[0])}</span>` : ""}</span>`;
    const stRow = rowOf("st");
    const st = valOf(stRow)?.innerHTML || "";
    stRow?.remove();
    const l2 = st ? `<div class="wk-l2"><span class="wk-st">${st}</span></div>` : "";
    const rows = [WK.row(WK.tag, "ic-ser", "作品", `<div class="wk-col"><div class="wk-l1">${pill}</div>${l2}</div>`, "r-work")];
    /* 放送（毎週の TV・配信） */
    const tmRow = rowOf("time"),
      prRow = rowOf("per");
    let courUsed = false;
    if (["tv", "stream"].includes(o.md) && !o.ns && (tmRow || prRow)) {
      const tv = valOf(tmRow),
        pv = valOf(prRow);
      /* 元の行の要確認の「!」・未設定の札 */
      const tx = tv ? (tv.querySelector(".di-time")?.remove(), tv.innerHTML) : "";
      const bs = pv ? [...pv.querySelectorAll(".di-per b")].map(b => b.textContent) : [];
      pv?.querySelector(".di-per")?.remove();
      const px = pv?.innerHTML || "";
      const h = WK.hist(it),
        cur = h[h.length - 1];
      const big = cur.dow >= 0 || cur.time ? `<b class="inum wk-big nw">毎週${cur.dow >= 0 ? ` ${DOW[cur.dow]}曜` : ""}${cur.time ? ` ${esc(cur.time)}` : ""}</b>` : "";
      const f = normDate(it.from || "");
      const s1 = f ? fmtDW(f) : bs[0] || "";
      let s2 = bs[1] || "";
      if (s2 && s1 && s2.slice(0, 5) === s1.slice(0, 5)) s2 = s2.slice(5);
      const per = s1 ? `<span class="inum nw">${esc(s1)}</span><span class="inum nw"><span class="wk-tl">〜</span>${s2 ? esc(s2) : "未定"}</span>` : "";
      courUsed = !!cour;
      const sl =
        h.length > 1
          ? `<details class="wk-sl"><summary>${FOLD_IC}これまでの放送枠 ${h.length - 1}回変更</summary><div class="wk-slh">${h
              .slice()
              .reverse()
              .map((x, i) => `<div class="${i ? "" : "now"}"><b>${x.dow >= 0 ? DOW[x.dow] : ""} ${esc(x.time)}</b><span class="inum">${x.d ? SD.ymd(x.d) : `${x.a}話`}〜${x.e ? SD.ymd(x.e, x.d) : ""}</span></div>`)
              .join("")}</div></details>`
          : "";
      const l1 = big || tx ? `<div class="wk-l1">${big}${tx}</div>` : "";
      const l2b = cour || per || px ? `<div class="wk-l2">${cour}${per}${px}</div>` : "";
      rows.push(WK.row(DI_IC.time, "ic-time", o.md === "stream" ? "配信" : "放送", `<div class="wk-col">${l1}${l2b}${sl}</div>`, "r-air"));
      tmRow?.remove();
      prRow?.remove();
    }
    /* 評価（放送・公開日などの日付の行のあと） */
    const ast = ich?.querySelector(".ast-d");
    let rate = "";
    if (ast) {
      const b = ast.querySelector("b"),
        s = ast.querySelector("span");
      rate = (WK.row(WK.star, "ic-lnk", "評価", `<div class="wk-col">${b ? `<div class="wk-l1"><span class="wk-sc">${esc(b.textContent)}</span></div>` : ""}${s ? `<div class="wk-sub">${esc(s.textContent)}</div>` : ""}</div>`, "r-rate"));
      ast.remove();
    }
    /* 見出しの行：ジャンルは作品へ、クールは放送へ（放送の行がない作品は見出しに残す） */
    ich?.querySelector(".dcat")?.remove();
    if (courUsed) ich?.querySelector(".di-cour")?.remove();
    if (ich && !ich.children.length) ich.remove();
    list.insertAdjacentHTML("afterbegin", rows.join(""));
    if (rate) (rowOf("per") || rowOf("time") || [...list.querySelectorAll(":scope>.wkrow")].pop()).insertAdjacentHTML("afterend", rate);
    list.classList.add("wk");
    return { ...r, bc: t.innerHTML };
  };
}

/* ---------- 検証中：作品の編集のジャンルを「大分類（アニメ・ドラマ・映画・バラエティ）→ 中分類（TV・TV SP・配信・映画館・OVA・毎週…）」の1つのプルダウンに ---------- */
/* 上のジャンルの札（「アニメ › TV」）を押すと dropdown.js の一覧（km）。開くと今の大分類の中。作品情報の「放送形態」「公開」の欄は出さない。
   選んだときの決まりは今と同じ（映画は放送形態も映画、バラエティは TV・配信・毎週） */
const KM = {
  cat: null,
  K: [
    ["a", "アニメ", "ka"],
    ["d", "ドラマ", "kd"],
    ["f", "映画", "kf"],
    ["r", "バラエティ", "kr"],
  ],
  /* 中分類：値は「放送形態|公開」 */
  subs: k =>
    k === "f"
      ? [["movie|", "映画館"], ["movie|stream", "配信"]]
      : k === "r"
        ? [["tv|", "TV"], ["stream|", "配信"], ["reg|", "毎週"]]
        : [["tv|", "TV"], ["sp|", "TV SP"], ["stream|", "配信"], ["movie|", "映画館"], ["movie|stream", "映画（配信）"], ["ova|", "OVA"]],
  cur: f => `${f.media}|${f.media === "movie" && f.rel === "stream" ? "stream" : ""}`,
  lab: f => {
    const s = KM.subs(f.k).find(x => x[0] === KM.cur(f));
    return (KM.K.find(x => x[0] === f.k) || KM.K[0])[1] + (s ? ` › ${s[1]}` : "");
  },
};
DD_TITLE.km = "ジャンル";
{
  const _formHtml = formHtml;
  formHtml = function () {
    let h = _formHtml();
    const f = form;
    const ck = KM.K.find(x => x[0] === f.k) || KM.K[0];
    h = h.replace(/<button type="button" class="u-chip fchip [^"]*" data-fx="kind"[\s\S]*?<\/button>/, `<button type="button" class="u-chip fchip ${ck[2]}" data-fdd="km" aria-haspopup="listbox" aria-expanded="${ddOpen === "km"}" aria-label="ジャンル：${esc(KM.lab(f))}">${esc(KM.lab(f))}${DD_CHEV}</button>`);
    h = h.replace(/<div class="field"(?: id="fMedia")?><span>公開<\/span>[\s\S]*?<\/div><\/div>/, "");
    h = h.replace(/<div class="field" id="fMedia"><span>放送形態<\/span>[\s\S]*?<\/button><\/div>/, "");
    return edWk(dtOne(h.replace(/<div class="frow3 full">\s*<\/div>/g, ""), f), f);
  };
  const _ddRows = ddRows;
  ddRows = function (k, q) {
    if (k !== "km") return _ddRows(k, q);
    const row = (v, lab, on) => `<button type="button" class="dd-row${on ? " on" : ""}" role="option" aria-selected="${on}" data-ddpick="${esc(v)}"><span class="dd-l">${lab}</span>${on ? DD_CHECK : ""}</button>`;
    if (KM.cat == null) return KM.K.map(([c, l]) => `<button type="button" class="dd-row dd-go${form.k === c ? " on" : ""}" role="option" aria-selected="${form.k === c}" data-kmcat="${c}"><span class="dd-l">${l}</span>${DD_NEXT}</button>`).join("");
    const l = KM.K.find(x => x[0] === KM.cat)[1];
    return `<button type="button" class="dd-row dd-back" data-kmtop="1"><span class="dd-l">‹ 大分類</span><span class="dd-bc">${l}</span></button>` + KM.subs(KM.cat).map(([v, lab]) => row(`${KM.cat}|${v}`, lab, form.k === KM.cat && KM.cur(form) === v)).join("");
  };
  const _openDD = openDD;
  openDD = function (k, btn) {
    if (k === "km") KM.cat = form.k;
    _openDD(k, btn);
  };
  const _ddPick = ddPick;
  ddPick = function (v, none) {
    if (ddOpen !== "km") return _ddPick(v, none);
    readForm();
    const [k, media, rel] = v.split("|");
    form.k = k;
    form.media = media;
    form.rel = media === "movie" ? rel : "";
    closeDD();
    redrawForm();
    if (!TOUCH) ddBtnOf("km")?.focus();
  };
  /* 大分類 ⇄ 中分類の行き来（一覧は閉じない） */
  addEventListener(
    "click",
    e => {
      const b = e.target.closest && e.target.closest("#ddPop [data-kmcat],#ddPop [data-kmtop]");
      if (!b) return;
      e.stopPropagation();
      e.preventDefault();
      KM.cat = b.dataset.kmcat || null;
      $("#ddList").innerHTML = ddRows("km");
      $("#ddList").scrollTop = 0;
    },
    true,
  );
}

/* ---------- 検証中：作品の編集で、放送日と放送時間を1つの枠に（「放送日時」のタイル。左が日付・右が時刻の1つの枠） ---------- */
/* 放送時間の欄がある作品だけ。日付を押すと日付と時刻を一緒に選ぶ（上の DTL）、時刻だけを押すと時刻だけ。「なし」は時刻の「なし」 */
function dtOne(h, f) {
  if (!h.includes('class="ftile ft-time"') || !h.includes('id="f-from"')) return h;
  const t = document.createElement("template");
  t.innerHTML = h;
  const d = t.content;
  const tt = d.querySelector(".ftile.ft-time"), tp = d.querySelector(".ftile.ft-per");
  const fromL = d.querySelector("#f-from")?.closest("label.field"), tf = d.querySelector("#f-time")?.closest(".field");
  if (!tt || !tp || !fromL || !tf) return h;
  const lab = f.media === "stream" ? "配信日時" : "放送日時";
  const box = document.createElement("div");
  box.className = "field fchk fdt";
  box.innerHTML = `<label class="field" for="f-from"><span>${f.media === "sp" ? "放送日" : "初回"}</span></label><div class="dtpair"></div>`;
  box.querySelector(".dtpair").append(fromL.querySelector(".dtw"), d.querySelector("#f-time"));
  tf.querySelectorAll(":scope>.nofl").forEach(n => box.append(n));
  fromL.replaceWith(box);
  tt.remove();
  tp.querySelector(".ftile-h").textContent = lab;
  tp.querySelector(".dinfo-ic").innerHTML = DI_IC.air;
  return t.innerHTML;
}

/* ---------- 検証中：話数の編集をシンプルに（「その他」をなくし、便利な操作は使う場面にだけ出す） ---------- */
/* ・上の段は「編を編集」「放送枠」「貼り付け」だけ（放送枠は登録の数を出す）
   ・日付を直した直後：その行の下に「後のN話も [1週間ずらす] [同じ日にする]」。話数を直した直後：「[連番にする]」。ほかを押すと消える・押したら「元に戻す」
   ・番号順になっていないときだけ上に「番号順になっていません [並べ替え]」、曜日のずれが続くときは「◯話から◯曜になっています [放送枠に登録]」
   ・追加の段に「毎週｜一挙」（一挙は前の話と同じ日付。配信の作品は一挙から）。日付の横に曜日
   ・作品の登録（formEpsHtml）も同じ。話がないときは「話数を作る」 */
const ER = {
  hint: null, // {c:"e"（話数の編集）|"f"（登録・全体編集の話数タブ）, i, k:"d"|"n"}
  mode: {}, // 作品ごと：追加の日付 w 毎週 / b 一挙
  adding: false,
  ctx(c) {
    if (c === "e") {
      const it = items.find(x => x.id === openId);
      return epEdit && it ? { c, it, l: epEdit.list, set: l => (epEdit.list = l), draw: () => refreshEditor(), row: i => `.er[data-er="${i}"]`, mv: true } : null;
    }
    return form && form.eps ? { c, it: form, l: form.eps, set: l => ((form.eps = l), (form.epsDirty = true)), draw: () => redrawForm(), row: i => `.fer[data-fer="${i}"]` } : null;
  },
  key: it => it.id || "new",
  modeOf: it => ER.mode[ER.key(it)] || (mediaOf(it).media === "stream" ? "b" : "w"),
  segHtml: it => `<div class="u-seg ermode" role="group" aria-label="追加する話の日付">${[["w", "毎週"], ["b", "一挙"]].map(([v, l]) => `<button type="button" data-ermode="${v}" aria-pressed="${ER.modeOf(it) === v}">${l}</button>`).join("")}</div>`,
  dow: t => "日月火水木金土"[new Date(jst(t).day.slice(0, 10)).getUTCDay()],
  isNum: e => !e.sp && Number.isInteger(epNum(e.n)),
  /* 話数を直したあと：後の数字の話を続きの番号に（直した話が数字でなければ、その前の数字の話から） */
  renum(l, i) {
    let base = 0;
    for (let k = i; k >= 0; k--)
      if (ER.isNum(l[k])) {
        base = epNum(l[k].n);
        break;
      }
    const out = [];
    for (let k = i + 1; k < l.length; k++) {
      if (!ER.isNum(l[k])) continue;
      base += 1;
      if (epNum(l[k].n) !== base) out.push([k, base]);
    }
    return out;
  },
  /* 放送枠の候補：編集中の話の並び（l）で、曜日が途中から変わってそのまま続いているところ（登録済みの放送枠の曜日と比べる。登録済みと同じなら出さない） */
  sug(it, l) {
    const f = normDate(it.from || "");
    if (!f || !l.length || noSched(mediaOf(it).media)) return null;
    const md = d => (dayNo(d) + 3) % 7; // 月＝0
    const sm = epSlotMap(it, l);
    const exp = l.map((e, i) => (sm[i] && sm[i].dow >= 0 ? sm[i].dow : null));
    let base = md(f);
    const ds = l.map(e => (e.t && !e.na ? md(jst(e.t).day) : null));
    let i0 = -1;
    for (let i = 0; i < l.length; i++) {
      if (exp[i] != null) base = exp[i];
      if (ds[i] != null && ds[i] !== base) {
        i0 = i;
        break;
      }
    }
    if (i0 < 0) return null;
    const w = ds[i0];
    for (let i = i0; i < l.length; i++) if (ds[i] != null && ds[i] !== w) return null;
    const a = epNum(l[i0].n);
    if (a == null) return null;
    const j = jst(l[i0].t);
    const tm = j && !l[i0].nt ? j.hm : "";
    return { a, d: j ? j.day : "", dow: w, time: mins(tm) === mins(it.time) ? "" : tm };
  },
  sugTx: s => `${s.d ? SD.md(s.d) : `${s.a}話`}から${DOW[s.dow]}曜${s.time ? ` ${s.time}` : ""}`,
  /* 放送枠の編集を、候補を入れて開く */
  openSlot(it, s) {
    slotEdit = slotsOf(it).map(r => ({ ...r }));
    if (s && !slotEdit.some(r => r.a === s.a)) slotEdit.push({ a: s.a, d: s.d, dow: s.dow, time: s.time });
    if (!slotEdit.length) slotEdit.push({ a: null, dow: -1, time: "" });
    refreshSheet();
  },
  later: (l, i) => l.slice(i + 1).filter(e => !e.na).length,
  hintHtml(x, l) {
    const close = `<button type="button" class="u-btn icon sm txt" data-erh="x" aria-label="閉じる">✕</button>`;
    if (x.k === "d") {
      const n = ER.later(l, x.i);
      return n && l[x.i] && l[x.i].t ? `<div class="erhint"><span>↳ 後の${n}話も</span><button type="button" class="u-btn sm" data-erh="wk">1週間ずらす</button><button type="button" class="u-btn sm" data-erh="same">同じ日にする</button>${close}</div>` : "";
    }
    const r = ER.renum(l, x.i);
    return r.length ? `<div class="erhint"><span>↳ 後の話を連番に（${r[0][1]}話〜）</span><button type="button" class="u-btn sm" data-erh="seq">連番にする</button>${close}</div>` : "";
  },
  notes(c, it, l) {
    const o = [];
    if (l.length > 1 && epSorted(l).some((e, k) => e !== l[k])) o.push(`<div class="ernote"><span>⚠ 番号順になっていません</span><button type="button" class="u-btn sm" data-erh="sort">並べ替え</button></div>`);
    if (c === "e") {
      const s = ER.sug(it, l);
      if (s) o.push(`<div class="ernote"><span>⚠ ${ER.sugTx(s)}になっています</span><button type="button" class="u-btn sm" data-erh="slot">放送枠に登録</button></div>`);
    }
    return o.join("");
  },
  /* 描いた HTML に、曜日・直した直後の補助・上の注意・毎週｜一挙を入れる */
  dress(c, it, l, h) {
    const t = document.createElement("template");
    t.innerHTML = h;
    const d = t.content;
    const rs = c === "e" ? "[data-er]" : "[data-fer]",
      ds = c === "e" ? ".er-d" : ".fer-d";
    d.querySelectorAll(rs).forEach(r => {
      const e = l[+(r.dataset.er ?? r.dataset.fer)];
      const di = r.querySelector(ds);
      if (di) di.insertAdjacentHTML("afterend", `<span class="er-dow" aria-hidden="true">${e && e.t ? ER.dow(e.t) : ""}</span>`);
    });
    if (ER.hint && ER.hint.c === c) d.querySelector(c === "e" ? `[data-er="${ER.hint.i}"]` : `[data-fer="${ER.hint.i}"]`)?.insertAdjacentHTML("afterend", ER.hintHtml(ER.hint, l));
    const nt = ER.notes(c, it, l);
    if (nt) d.querySelector(c === "e" ? ".eped" : ".fep-rows")?.insertAdjacentHTML("beforebegin", `<div class="ernotes">${nt}</div>`);
    d.querySelector(c === "e" ? ".edaddb .edt-in" : ".fep-add .edt-in")?.insertAdjacentHTML("afterend", ER.segHtml(it));
    return t;
  },
  /* 補助のボタン */
  act(a) {
    const x = ER.hint;
    const c = ER.ctx(a === "sort" || a === "slot" ? (epEdit ? "e" : "f") : x && x.c);
    if (!c) return;
    if (c.c === "f") readForm();
    const l = c.l;
    const snap = l.map(e => ({ ...e }));
    const undo = () => {
      const cc = ER.ctx(c.c);
      if (!cc) return;
      cc.set(snap.map(e => ({ ...e })));
      cc.draw();
    };
    ER.hint = null;
    if (a === "x") return c.draw();
    if (a === "slot") return ER.openSlot(c.it, ER.sug(c.it, l));
    if (a === "sort") {
      c.set(epSorted(l));
      c.draw();
      return toastUndo("番号順に並べ替えました", undo);
    }
    const i = x.i,
      f = l[i];
    let msg = "";
    if (a === "seq") {
      const r = ER.renum(l, i);
      r.forEach(([k, v]) => {
        Object.assign(l[k], parseEpIn(String(v)));
        if (c.mv) l[k].moved = true;
      });
      msg = `${r.length}話の番号を直しました`;
    } else {
      const hm = jst(f.t).hm;
      let wk = 1,
        n = 0;
      for (let k = i + 1; k < l.length; k++) {
        const e = l[k];
        if (e.na) continue;
        if (a === "same") {
          e.t = f.t;
          e.nt = !!f.nt;
        } else {
          const keep = e.t && !e.nt ? jst(e.t).hm : hm;
          if (!e.t) e.nt = !!f.nt;
          e.t = f.t + WEEK * wk++ - (mins(hm) - mins(keep));
        }
        if (c.mv) e.moved = true;
        n++;
      }
      msg = a === "same" ? `後の${n}話を同じ日にしました` : `後の${n}話を1週間おきにずらしました`;
    }
    c.set(l);
    c.draw();
    toastUndo(msg, undo);
  },
};
{
  const _epEditorHtml = epEditorHtml;
  epEditorHtml = function (it) {
    erPanel = null;
    const t = ER.dress("e", it, epEdit.list, _epEditorHtml(it));
    const d = t.content;
    const misc = d.querySelector('[data-erpanel="misc"]');
    const ns = slotsOf(it).length;
    if (misc) {
      misc.insertAdjacentHTML("beforebegin", `<button type="button" class="u-btn sm edact" id="erSlot">放送枠${ns ? ` <small>${ns}</small>` : ""}</button>`);
      misc.remove();
    }
    d.querySelector(".edpan")?.remove();
    return t.innerHTML;
  };
  const _formEpsHtml = formEpsHtml;
  formEpsHtml = function (f) {
    if ((f.eps || []).length) return ER.dress("f", f, f.eps, _formEpsHtml(f)).innerHTML;
    const n = ["a", "d"].includes(f.k) && !noSched(f.media) ? 12 : 1;
    const from = normDate(f.from || "");
    return `<div id="fEpList" class="fep-wrap"><div class="epmake"><b class="epmake-h">話数を作る</b>
      <div class="epmake-r"><span class="edt-in"><input id="fEpAddN" type="number" min="1" max="200" value="${n}" inputmode="numeric" aria-label="作る話数"><span>話</span></span>${ER.segHtml(f)}<button type="button" class="u-btn pri" id="fEpAddGo">作る</button></div>
      <p class="epmake-s">1話の日付：${from ? `開始日（${fmtDW(from)}${hasTime(f) ? ` ${esc(f.time)}` : ""}）から` : "開始日を入れると入ります"}</p></div></div>`;
  };
  /* 話数を保存したあと：曜日が途中から変わったのに放送枠がないときは、知らせに「放送枠に登録」 */
  const _saveEps = saveEps;
  saveEps = async function (it, list, msg, undo) {
    const before = ER.sug(it, episodes(it));
    const r = await _saveEps(it, list, msg, undo);
    const s = ER.sug(it, list);
    if (s && !(before && before.a === s.a && before.dow === s.dow))
      setTimeout(() => {
        U.toast(`${ER.sugTx(s)}に変わりました`, { undo: () => {}, ms: 8000 });
        const b = document.querySelector(".u-toast button");
        if (!b) return;
        b.textContent = "放送枠に登録";
        b.onclick = ev => {
          ev.stopPropagation();
          U.toastClose();
          const cur = items.find(x => x.id === it.id) || it;
          if (openId !== cur.id) openDetail(cur.id);
          if (typeof setDTab === "function") setDTab("ep");
          ER.openSlot(cur, s);
          /* スマホの半分のシートは全部の高さにしてから、放送枠の欄まで送る */
          const sh = $("#layer>.sheet");
          if (sh && sh.classList.contains("ios-half")) {
            sh.classList.remove("ios-half");
            sh.style.transition = "transform .4s ease";
            sh.style.transform = "translateY(0)";
          }
          setTimeout(() => $("#epArea") && scrollInSheet($("#epArea"), { block: "start" }), 420);
        };
      }, 600);
    return r;
  };
  const _nextEp = nextEp;
  nextEp = function (it, list) {
    const e = _nextEp(it, list);
    const last = list[list.length - 1];
    if (ER.adding && last && last.t && ER.modeOf(it) === "b") {
      e.t = last.t;
      e.nt = !!last.nt;
    }
    return e;
  };
  /* 追加のボタン：一挙のときだけ前の話と同じ日付（貼り付け・抜けた話の追加は今のまま） */
  addEventListener(
    "click",
    e => {
      const b = e.target.closest && e.target.closest("#erAddGo,#fEpAddGo");
      if (b) {
        ER.adding = true;
        setTimeout(() => (ER.adding = false));
      }
      /* 直した直後の補助は、ほかを押したら消す */
      if (ER.hint && !(e.target.closest && e.target.closest(".erhint"))) {
        ER.hint = null;
        document.querySelectorAll(".erhint").forEach(x => x.remove());
      }
    },
    true,
  );
  addEventListener("click", e => {
    const m = e.target.closest && e.target.closest("[data-ermode]");
    if (m) {
      const c = ER.ctx(epEdit ? "e" : "f");
      if (!c) return;
      ER.mode[ER.key(c.it)] = m.dataset.ermode;
      m.parentElement.querySelectorAll("[data-ermode]").forEach(b => b.setAttribute("aria-pressed", b === m));
      return;
    }
    const h = e.target.closest && e.target.closest("[data-erh]");
    if (h) ER.act(h.dataset.erh);
  });
  /* 日付・話数を直したら（欄を離れたとき）その行の下に補助を出す。次の欄へ移ったフォーカスは描き直したあとも保つ */
  addEventListener("change", e => {
    const t = e.target;
    const cl = t.classList;
    if (!cl) return;
    const c = cl.contains("er-d") || cl.contains("er-n") ? "e" : cl.contains("fer-d") || cl.contains("fer-n") ? "f" : "";
    if (!c) return;
    const r = t.closest(c === "e" ? "[data-er]" : "[data-fer]");
    if (!r) return;
    const i = +(r.dataset.er ?? r.dataset.fer);
    setTimeout(() => {
      const cc = ER.ctx(c);
      if (!cc) return;
      if (c === "f") readForm();
      ER.hint = { c, i, k: cl.contains("er-d") || cl.contains("fer-d") ? "d" : "n" };
      if (!ER.hintHtml(ER.hint, cc.l)) ER.hint = null;
      const a = document.activeElement;
      const ar = a && a.closest && a.closest("[data-er],[data-fer]");
      const sel = ar && a.className ? `${ar.dataset.er != null ? `[data-er="${ar.dataset.er}"]` : `[data-fer="${ar.dataset.fer}"]`} .${a.classList[0]}` : "";
      cc.draw();
      if (sel) document.querySelector(sel)?.focus();
    });
  });
}

/* ---------- 検証中：放送枠の編集（詳細・編集画面の「放送枠」）を「◯話から」ではなく「変わった日から」で入れる（SD） ---------- */
slotEditHtml = function (it) {
  SD.it = it;
  const l = SD.list(it);
  const sug = !slotsOf(it).length && !slotEdit.some(r => r.a != null) ? slotSuggest(it) : null;
  const sd = sug && SD.dayOf(l, sug.a);
  const dv = r => (r.a != null && SD.dayOf(l, r.a)) || r.d || "";
  const row = (r, i) => `<div class="slr" data-sl="${i}">
      <span class="sl-dw"><input class="sl-d" type="date" value="${esc(dv(r))}" aria-label="変わった日"><span>から</span></span>
      <select class="sl-dow" aria-label="放送曜日"><option value="-1"${r.dow == null || r.dow < 0 ? " selected" : ""}>曜日は同じ</option>${DOW.map((d, k) => `<option value="${k}"${r.dow === k ? " selected" : ""}>${d}曜</option>`).join("")}</select>
      <input class="sl-time" type="text" inputmode="numeric" autocomplete="off" value="${esc(r.time || "")}" placeholder="時刻は同じ" aria-label="放送時刻（例：23:00）">
      <button type="button" class="u-btn icon sm txt del" data-sldel="${i}" aria-label="この変更を削除">✕</button></div>`;
  return `<div class="spaste arced sled">
    <p class="hint" style="margin:0 0 8px">途中で放送の曜日・時間が変わった作品に。変わった日から後の話の枠を変えます（曜日チェックと、時刻の自動入力に使います）。</p>
    ${sug ? `<div class="slsug"><p>日付を見ると、<b>${sd ? SD.md(sd) : `${sug.a}話`}から${DOW[sug.dow]}曜</b>に変わっているようです。</p><button type="button" class="u-btn sm" id="slotSugGo">この内容で入れる</button></div>` : ""}
    <div class="sll">${slotEdit.length ? slotEdit.map(row).join("") : `<p class="empty" style="padding:10px 0;text-align:left">まだ変更がありません。下のボタンで追加してください。</p>`}</div>
    <button type="button" class="u-btn sm" id="slotAdd">＋ 枠の変更を追加</button>
    ${ffootHtml('id="slotCancel"', 'type="button" id="slotSave"', "保存")}</div>`;
};
slotSync = function () {
  if (!slotEdit) return;
  const it = SD.it;
  document.querySelectorAll("[data-sl]").forEach(el => {
    const r = slotEdit[+el.dataset.sl];
    if (!r) return;
    const d = el.querySelector(".sl-d").value;
    r.d = d;
    r.a = it ? SD.aOf(it, SD.list(it), d) : null;
    r.dow = +el.querySelector(".sl-dow").value;
    r.time = el.querySelector(".sl-time").value.trim();
  });
};
{
  const sv = SLOT_ACTIONS.find(x => x[0] === "#slotSave");
  const f = sv[1];
  sv[1] = (el, it) => {
    slotSync();
    if (slotEdit.some(r => !r.d && (r.dow >= 0 || r.time))) return toast("変わった日を入れてください");
    return f(el, it);
  };
}

/* ---------- 検証中：作品の編集も詳細と同じ並びに（WK）。上のタイル「作品」にジャンル（つながった札）と放送局（ドラマは放送枠も）、
   次に「放送」（放送日時・クール）、「配信・公式サイト」。見出しの行のジャンルの札と、放送局だけのタイルはなくす ---------- */
function edWk(h, f) {
  if (!h.includes('class="ftiles"')) return h;
  const t = document.createElement("template");
  t.innerHTML = h;
  const d = t.content;
  const tiles = d.querySelector(".ftiles"),
    km = d.querySelector('[data-fdd="km"]');
  if (!tiles || !km) return h;
  const s = KM.subs(f.k).find(x => x[0] === KM.cur(f));
  const mk = f.media === "movie" ? "movie" : f.media;
  const kn = (KM.K.find(x => x[0] === f.k) || KM.K[0])[1];
  const pill = `<span class="wkj"><b>${WK.K[f.k] || ""}${esc(kn)}</b>${s ? `<span>${WK.M[mk] || ""}${esc(s[1])}</span>` : ""}</span>`;
  const st = d.querySelector(".ftile.ft-st");
  const stF = st ? [...st.querySelectorAll(".fgrid>.field, .fgrid>.frow3>.field")].map(x => x.outerHTML).join("") : "";
  st?.remove();
  km.remove();
  const work = document.createElement("div");
  work.className = "ftile ft-ser";
  work.innerHTML = `<i class="dinfo-ic ic-ser" aria-hidden="true">${WK.tag}</i><div class="ftile-b"><b class="ftile-h">作品</b><div class="fgrid"><div class="field"><span>ジャンル</span><button type="button" class="fdd wkjb" data-fdd="km" aria-haspopup="listbox" aria-expanded="${ddOpen === "km"}" aria-label="ジャンル：${esc(KM.lab(f))}">${pill}${DD_CHEV}</button></div>${stF}</div></div>`;
  tiles.prepend(work);
  /* 放送のタイル：アイコンは詳細と同じ時計（オレンジ） */
  const air = d.querySelector(".ftile.ft-per");
  if (air && air.querySelector(".fdt")) {
    const ic = air.querySelector(".dinfo-ic");
    ic.classList.replace("ic-per", "ic-time");
    ic.innerHTML = DI_IC.time;
    air.querySelector(".ftile-h").textContent = f.media === "stream" ? "配信" : "放送";
  }
  /* 中が空になったタイル（映画の「公開」など）は出さない */
  d.querySelectorAll(".ftile").forEach(x => !x.querySelector(".fgrid")?.children.length && x.remove());
  return t.innerHTML;
}
