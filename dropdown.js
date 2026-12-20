/* ===================== 編集画面のプルダウン（放送形態・放送局・配信サイト・シリーズ・ほかのクール） ===================== */
/* ===== 編集画面のプルダウン（1つだけ選ぶ。選んだらすぐ閉じる）=====
   一覧は詳細・編集のシートの外（body直下の #ddPop）に出す：シートの中だとはみ出して切れるため。
   スマホは下から出る一覧、PCはボタンのすぐ下（下に場所がなければ上）に小さく出す */
const DD_NOF = { st: "st", plat: "plat", vods: "vods", ser: "ser", slot: "slot" };
const DD_TITLE = { km: "ジャンル", cour: "ほかのクール", media: "放送形態", st: "放送局", plat: "配信サイト", vods: "配信サイト", ser: "シリーズ", slot: "放送枠" };
const DD_NONE = { st: "なし（放送局なし）", plat: "なし（配信なし）", vods: "なし（配信なし）", ser: "単発（シリーズなし）", slot: "なし（放送枠なし）" };
/* 大分類の行の右の印（押すと中へ） */
const DD_NEXT = `<svg class="dd-nx" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>`;
const DD_CHEV = `<svg class="fdd-cv" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`;
const DD_CHECK = U.IC.check;
let ddOpen = null; // 開いているプルダウン（media・st・plat・vods・ser）
const ddArr = k => (k === "st" ? form.stations : k === "plat" ? form.plat : form.vods);
const ddMedia = () => (form.k === "r" ? MEDIA.filter(([m]) => m === "tv" || m === "stream" || m === "reg") : MEDIA.filter(([m]) => m !== "reg"));
const ddChip = (v, vod) => (vod && VOD_COLOR[v] ? `<span class="fdd-c vc"${vcStyle(v)}>${esc(v)}</span>` : `<span class="fdd-c">${esc(v)}</span>`);
/* 閉じているときの中身：選んだもの（前に2つ以上入れた作品は「ほか○」）・なし・未選択
   まだ何も選んでいない欄は薄い文字の「未選択」（放送クールも同じ）。一覧の「なし」を選んだ欄は、ほかの値と同じ濃い文字の「なし」 */
function ddValue(k) {
  const ph = `<span class="fdd-ph">未選択</span>`;
  if (k === "media") return (MEDIA.find(([m]) => m === form.media) || [])[1] ? esc(MEDIA.find(([m]) => m === form.media)[1]) : ph;
  if ((form.noF || []).includes(DD_NOF[k])) return k === "ser" ? "単発" : "なし";
  if (k === "ser") return form.series ? esc(form.series) : ph;
  if (k === "slot") return form.slot ? esc(form.slot) : ph;
  const a = ddArr(k);
  if (!a.length) return ph;
  return ddChip(a[0], k !== "st") + (a.length > 1 ? `<span class="fdd-more">ほか${a.length - 1}</span>` : "");
}
const ddBtn = k =>
  `<button type="button" class="fdd" data-fdd="${k}" aria-haspopup="listbox" aria-expanded="${ddOpen === k}" aria-label="${DD_TITLE[k]}を選ぶ"><span class="fdd-v">${ddValue(k)}</span>${DD_CHEV}</button>`;
/* 一覧の行 */
/* q＝シリーズの検索欄に入れた文字（シリーズのプルダウンだけ） */
/* ジャンル（km）：大分類 → 中分類。中分類の値は「放送形態|公開」。選んだときの決まりは前と同じ（映画は放送形態も映画、バラエティは TV・配信・毎週） */
const KM = {
  cat: null, // 開いている大分類（null＝大分類の一覧）。開くときは今の大分類
  K: [
    ["a", "アニメ", "ka"],
    ["d", "ドラマ", "kd"],
    ["f", "映画", "kf"],
    ["r", "バラエティ", "kr"],
  ],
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
function ddRows(k, q = "") {
  const row = (v, lab, on, extra = "") =>
    `<button type="button" class="dd-row${on ? " on" : ""}" role="option" aria-selected="${on}" data-ddpick="${esc(v)}">${extra}<span class="dd-l">${lab}</span>${on ? DD_CHECK : ""}</button>`;
  const none = on => `<button type="button" class="dd-row none${on ? " on" : ""}" role="option" aria-selected="${on}" data-ddnone="1"><span class="dd-l">${DD_NONE[k]}</span>${on ? DD_CHECK : ""}</button>`;
  if (k === "km") {
    if (KM.cat == null) return KM.K.map(([c, l]) => `<button type="button" class="dd-row dd-go${form.k === c ? " on" : ""}" role="option" aria-selected="${form.k === c}" data-kmcat="${c}"><span class="dd-l">${l}</span>${DD_NEXT}</button>`).join("");
    const l = KM.K.find(x => x[0] === KM.cat)[1];
    return `<button type="button" class="dd-row dd-back" data-kmtop="1"><span class="dd-l">‹ 大分類</span><span class="dd-bc">${l}</span></button>` + KM.subs(KM.cat).map(([v, lab]) => row(`${KM.cat}|${v}`, lab, form.k === KM.cat && KM.cur(form) === v)).join("");
  }
  if (k === "media") return ddMedia().map(([v, l]) => row(v, esc(l), form.media === v)).join("");
  /* ほかのクール：上で年を切り替え、季節を選ぶと追加（付いているものを選ぶと外す）。下に「＋次のクール（2クール目）」と「通年」（めったに使わないので、ここだけに置く） */
  if (k === "cour") {
    const y = form.cy;
    /* 2クール目：付いている最後のクールの次を、下（通年の上）にワンタップで（前は編集画面の札だった） */
    const last = form.cours.filter(c => /^\d{4}/.test(c)).sort().pop();
    const si = last ? SEASONS.indexOf(last.slice(4)) : -1;
    const nx = si < 0 || form.cours.includes(ALLYEAR) ? "" : si === 3 ? `${+last.slice(0, 4) + 1}${SEASONS[0]}` : `${last.slice(0, 4)}${SEASONS[si + 1]}`;
    const nxRow = nx && !form.cours.includes(nx) ? row(`@${nx}`, `＋ ${courLabel(nx)}（続けて2クール目）`, false) : "";
    return `<div class="dd-year"><button type="button" class="dd-yb" data-ddcy="-1" aria-label="前の年">‹</button><b>${y}年</b><button type="button" class="dd-yb" data-ddcy="1" aria-label="次の年">›</button></div><div class="dd-seas">${SEASONS.map(x => row(x, x, form.cours.includes(`${y}${x}`)).replace('role="option"', `role="option" aria-label="${y}年${x}"`)).join("")}</div>${nxRow}${COUR24() ? "" : row(ALLYEAR, "通年", form.cours.includes(ALLYEAR))}`;
  }
  if (k === "ser") {
    const grp = serGroup(form.k);
    const { map, cnt } = seriesMainMap();
    const n0 = n => (cnt[n] ? cnt[n].a + cnt[n].d : 0);
    const nq = norm(q);
    const names = Object.keys(map).filter(n => !nq || norm(n + " " + serCatOf(n)).includes(nq));
    const sort = l => l.sort((x, y) => (nq ? norm(x).indexOf(nq) - norm(y).indexOf(nq) : 0) || n0(y) - n0(x));
    const mine = sort(names.filter(n => map[n] === grp)),
      other = sort(names.filter(n => map[n] !== grp));
    const r = n => {
      const cat = serCatOf(n);
      return row(n, `${esc(n)}<small>${n0(n)}</small>${cat ? `<em class="dd-cat">${esc(cat)}</em>` : ""}`, form.series === n);
    };
    const exact = names.some(n => norm(n) === nq);
    if (nq)
      return (
        [...mine, ...other].slice(0, 60).map(r).join("") +
        (!exact ? `<button type="button" class="dd-row add" data-ddsernew="${esc(q.trim())}"><span class="dd-l">＋「${esc(q.trim())}」を新しく作る</span></button>` : "")
      );
    /* 探していないときは 大分類 → 中のシリーズ（設定の大分類の並び、最後に未分類） */
    const cats = M("seriesCats");
    const catOf = n => (cats.includes(serCatOf(n)) ? serCatOf(n) : "");
    if (ddSerCat == null) {
      const curC = form.series ? catOf(form.series) : null;
      return (
        none((form.noF || []).includes("ser")) +
        [...cats, ""]
          .map(c => [c, names.filter(n => catOf(n) === c).length])
          .filter(([c, n]) => n || c)
          .map(([c, n]) => `<button type="button" class="dd-row dd-go${curC === c ? " on" : ""}" role="option" aria-selected="${curC === c}" data-ddsercat="${esc(c)}"><span class="dd-l">${c ? esc(c) : "未分類"}<small>${n}</small></span>${DD_NEXT}</button>`)
          .join("") +
        `<p class="dd-hint">名前を入れると、すべてから探せます。なければ新しく作れます</p>`
      );
    }
    const inC = sort(names.filter(n => catOf(n) === ddSerCat));
    return (
      `<button type="button" class="dd-row dd-back" data-ddsertop="1"><span class="dd-l">‹ 大分類</span><span class="dd-bc">${ddSerCat ? esc(ddSerCat) : "未分類"}</span></button>` +
      (inC.length ? inC.map(n => row(n, `${esc(n)}<small>${n0(n)}</small>`, form.series === n)).join("") : `<p class="dd-hint">この大分類のシリーズはまだありません</p>`)
    );
  }
  /* 放送枠（ドラマだけ）：放送局ごとの見出しで、選んだ放送局の枠だけ（選んでいる枠はほかの局でも残す）。下の「ほかの放送局の枠も出す」で全部。
     名前を入れたら全部から探し、なければ新しく作れる（シリーズと同じ） */
  if (k === "slot") {
    const nq = norm(q);
    const cnt = usedNames("slots");
    const r = n => row(n, `${esc(n)}<small>${cnt[n] || 0}</small>`, form.slot === n);
    if (nq) {
      const names = M("slots").filter(n => norm(n).includes(nq));
      const exact = names.some(n => norm(n) === nq);
      return names.map(r).join("") + (!exact ? `<button type="button" class="dd-row add" data-ddslotnew="${esc(q.trim())}"><span class="dd-l">＋「${esc(q.trim())}」を新しく作る</span></button>` : "");
    }
    const mine = form.stations || [];
    let gs = slotGroups().sort((a, b) => mine.includes(b[0]) - mine.includes(a[0]));
    if (!ddSlotAll && mine.length) gs = gs.map(([st, l]) => [st, mine.includes(st) ? l : l.filter(n => n === form.slot)]).filter(([, l]) => l.length);
    return (
      none((form.noF || []).includes("slot")) +
      (gs.length ? gs.map(([st, l]) => `<p class="dd-gh">${st ? esc(st) : "放送局なし"}</p>${l.map(r).join("")}`).join("") : `<p class="dd-hint">${esc(mine.join("・"))}の放送枠はまだありません</p>`) +
      (mine.length ? `<button type="button" class="dd-row dd-more" data-ddslotall="1"><span class="dd-l">${ddSlotAll ? `${esc(mine.join("・"))}の枠だけにする` : "ほかの放送局の枠も出す"}</span></button>` : "") +
      `<p class="dd-hint">名前を入れると、なければ新しく作れます（月9・日曜劇場など）</p>`
    );
  }
  const a = ddArr(k),
    nof = (form.noF || []).includes(DD_NOF[k]);
  const opts = [...new Set([...(k === "st" ? M("stations") : M("vods")), ...a])];
  const dot = v => (k !== "st" ? `<i class="dd-dot"${vcStyle(v)}></i>` : "");
  return none(nof) + (opts.length ? opts.map(v => row(v, esc(v), !nof && a[0] === v && a.length === 1 ? true : !nof && a.includes(v), dot(v))).join("") : "");
}
const ddTitle = k => DD_TITLE[k];
const ddBtnOf = k => document.querySelector(`[data-fdd="${k}"]`);
let ddSlotAll = false; // 放送枠の一覧：ほかの放送局の枠も出しているか（開くたびに戻す）
let ddSerCat = null; // シリーズの一覧：開いている大分類（null＝大分類の一覧、""＝未分類）。開くときは選んでいるシリーズの大分類
function openDD(k, btn) {
  closeDD();
  ddOpen = k;
  ddSlotAll = false;
  KM.cat = k === "km" ? form.k : null;
  ddSerCat = k === "ser" && form.series ? (M("seriesCats").includes(serCatOf(form.series)) ? serCatOf(form.series) : "") : null;
  btn.setAttribute("aria-expanded", "true");
  const sheet = U.sheetMode();
  const q = k === "ser" || k === "slot" ? `<label class="dd-q"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="ddq" type="search" autocomplete="off" placeholder="${k === "ser" ? "シリーズ名" : "放送枠"}で探す・新しく作る" aria-label="${ddTitle(k)}を探す"></label>` : "";
  const box = U.popBox("ddPop", sheet, "ddclose", ddTitle(k), k === "cour" ? "選ぶと追加・外す" : "選ぶと閉じます", `${q}<div class="dd-list" role="listbox" id="ddList">${ddRows(k)}</div>`);
  ddAt = Date.now();
  /* クールの ▾ は小さな右端のボタンなので、一覧の右端をボタンの右端にそろえる（右へはみ出さない） */
  if (!sheet) {
    const r = btn.getBoundingClientRect();
    U.popPlace(box.querySelector(".dd-box"), r, { minW: 300, maxH: 440, need: 260, left: k === "cour" ? w => r.right - w : null });
  }
  const sel = box.querySelector(".dd-row.on");
  if (sel) sel.scrollIntoView({ block: "center" });
  if (!TOUCH) (box.querySelector("#ddq") || sel || box.querySelector(".dd-row"))?.focus();
}
let ddAt = 0; // 開いた時刻（開いた直後の指の離れで下の項目を選ばないため）
function closeDD(refocus) {
  const k = ddOpen;
  ddOpen = null;
  $("#ddPop")?.remove();
  document.documentElement.classList.remove("pkopen");
  const b = k && ddBtnOf(k);
  if (b) {
    b.setAttribute("aria-expanded", "false");
    if (refocus && !TOUCH) b.focus();
  }
}
/* 選んだ：入力中の内容を読み取ってから値を入れ、閉じて描き直す */
function ddPick(v, none) {
  const k = ddOpen;
  if (!k || !form) return closeDD();
  readForm();
  if (k === "media") form.media = v;
  else if (k === "km") {
    const [kk, media, rel] = v.split("|");
    form.k = kk;
    form.media = media;
    form.rel = media === "movie" ? rel : "";
  } else if (k === "cour" && v === ALLYEAR) toggleAllYear();
  else if (k === "cour") {
    const key = v.startsWith("@") ? v.slice(1) : `${form.cy}${v}`;
    form.cours = form.cours.includes(key) ? form.cours.filter(c => c !== key) : [...form.cours.filter(c => c !== ALLYEAR), key].sort();
  } else if (k === "ser" || k === "slot") {
    /* シリーズ・放送枠の「なし」も印（noF の ser / slot）を付けて、未選択と分ける */
    if (k === "ser") form.series = none ? "" : v;
    else form.slot = none ? "" : v;
    const l = (form.noF || []).filter(x => x !== k);
    form.noF = none ? [...l, k] : l;
  } else {
    const nk = DD_NOF[k];
    const l = (form.noF || []).filter(x => x !== nk);
    form.noF = none ? [...l, nk] : l;
    const val = none ? [] : [v];
    if (k === "st") form.stations = val;
    else if (k === "plat") form.plat = val;
    else form.vods = val;
  }
  closeDD();
  redrawForm();
  if (!TOUCH) document.querySelector(`[data-fdd="${k}"]`)?.focus();
}
/* プルダウンの一覧の中のクリック（詳細の中の編集の「外を押した」にしないため、いちばん先に受ける） */
function onDDClick(e) {
  if (!e.target.closest("#ddPop")) return false;
  if (Date.now() - ddAt < 300 && !e.target.closest("[data-ddclose]")) return true;
  const p = e.target.closest("[data-ddpick]");
  if (p) ddPick(p.dataset.ddpick, false);
  else if (e.target.closest("[data-ddnone]")) ddPick("", true);
  else if (e.target.closest("[data-ddsercat],[data-ddsertop]")) {
    const c = e.target.closest("[data-ddsercat]");
    ddSerCat = c ? c.dataset.ddsercat : null;
    $("#ddList").innerHTML = ddRows("ser");
    $("#ddList").scrollTop = 0;
  }
  else if (e.target.closest("[data-kmcat],[data-kmtop]")) {
    /* ジャンル：大分類 ⇄ 中分類の行き来（一覧は閉じない） */
    KM.cat = e.target.closest("[data-kmcat]")?.dataset.kmcat || null;
    $("#ddList").innerHTML = ddRows("km");
    $("#ddList").scrollTop = 0;
  }
  else if (e.target.closest("[data-ddslotall]")) {
    ddSlotAll = !ddSlotAll;
    $("#ddList").innerHTML = ddRows("slot");
  }
  else if (e.target.closest("[data-ddcy]")) {
    form.cy = (+form.cy || new Date().getFullYear()) + +e.target.closest("[data-ddcy]").dataset.ddcy;
    $("#ddList").innerHTML = ddRows("cour");
  }
  else if (e.target.closest("[data-ddsernew]")) {
    /* シリーズの検索欄に入れた名前で、新しいシリーズを作って選ぶ */
    const n = e.target.closest("[data-ddsernew]").dataset.ddsernew;
    if (n && !M("series").includes(n)) toast(`シリーズ「${n}」を作りました`);
    ddPick(n, false);
  } else if (e.target.closest("[data-ddslotnew]")) {
    /* 放送枠の検索欄に入れた名前で、新しい放送枠を作って選ぶ（設定の放送枠の一覧の最後に足す） */
    const n = e.target.closest("[data-ddslotnew]").dataset.ddslotnew;
    if (n && !M("slots").includes(n)) {
      master = { ...master, slots: [...M("slots"), n] };
      saveMaster();
      toast(`放送枠「${n}」を作りました`);
    }
    ddPick(n, false);
  } else if (e.target.closest("[data-ddclose]")) closeDD(true);
  return true;
}
U.popAutoClose("#ddPop", () => ddOpen, () => closeDD());
