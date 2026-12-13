/* ===================== 絞り込み（ライブラリ） =====================
   絞り込みボタンの列・下から出す選択肢・保存したフィルタと、その操作 */

const SORT_IC =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4"/></svg>';
function seriesCounts() {
  const cnt = { [SER_SINGLE]: 0, [SER_UNSET]: 0 };
  items.forEach(i => {
    if (!ofKind(i)) return;
    if (i.series) cnt[i.series] = (cnt[i.series] || 0) + 1;
    else if (nofHas(i, "ser")) cnt[SER_SINGLE]++;
    else cnt[SER_UNSET]++;
  });
  return cnt;
}
let serCatOpen = new Set(); // 絞り込みシート「シリーズ」で開いている大分類（アコーディオン）
/* シリーズの候補：入力がなければ登録済みのシリーズをすべて（大分類があるときはアコーディオン）、入力があれば一致するもの */
function seriesSugHtml(q) {
  const nq = norm(q);
  const cnt = seriesCounts();
  let names = Object.keys(cnt).filter(n => n !== SER_SINGLE && n !== SER_UNSET && !state.series.includes(n));
  if (nq)
    names = names
      .filter(n => norm(n + " " + serCatOf(n)).includes(nq))
      .sort((a, b) => norm(a).indexOf(nq) - norm(b).indexOf(nq) || cnt[b] - cnt[a]);
  else names.sort((a, b) => cnt[b] - cnt[a] || a.localeCompare(b, "ja"));
  if (!names.length)
    return nq ? `<span class="hint">「${esc(q)}」に一致するシリーズはありません</span>` : `<span class="hint">登録されているシリーズはありません</span>`;
  const cats = M("seriesCats");
  const btn = n => `<button type="button" data-seradd="${esc(n)}">${esc(n)}<small>${cnt[n]}</small></button>`;
  if (!nq && cats.length && names.some(n => serCatOf(n))) {
    const grps = [...cats.map(c => [c, c]), ["", "未分類"]]
      .map(([c, lab]) => {
        const l = names.filter(n => serCatOf(n) === c);
        if (!l.length) return "";
        const key = c || "__none__";
        const isOpen = serCatOpen.has(key);
        return `<div class="seracc"><button type="button" class="seracc-hd${isOpen ? " open" : ""}" data-seracc="${esc(key)}" aria-expanded="${isOpen}"><span class="seracc-cv" aria-hidden="true">${isOpen ? "▾" : "▸"}</span><span class="seracc-l">${esc(lab)}</span><small class="seracc-n">${l.length}シリーズ</small></button>${isOpen ? `<div class="serbox">${l.map(btn).join("")}</div>` : ""}</div>`;
      })
      .join("");
    return `<span class="hint sershd">登録済みのシリーズ ${names.length}件（大分類をタップで開閉）</span><div class="seracc-list">${grps}</div>`;
  }
  return `<span class="hint sershd">${nq ? `一致するシリーズ ${names.length}件` : `登録済みのシリーズ ${names.length}件（作品数の多い順）`}</span><div class="serbox">${names.map(btn).join("")}</div>`;
}
/* ---------- 保存したフィルタ（アニメ・ドラマで別々。マスタに保存するので端末をまたいで同じ） ---------- */
const SVK = ["sf", "era", "type", "cour", "series"];
const svKey = () => (state.mode === "m" || state.mode === "s" ? state.mode : curKind());
const svList = () => {
  const all = master.savedFilters || {};
  return Array.isArray(all[svKey()]) ? all[svKey()] : [];
};
function setSv(l, k = svKey()) {
  master = { ...master, savedFilters: { ...(master.savedFilters || {}), [k]: l } };
  saveMaster();
}
const sameSet = (a, b) => {
  const x = [...arrOf(a)].sort(),
    y = [...arrOf(b)].sort();
  return x.length === y.length && x.every((v, i) => v === y[i]);
};
/* 配信・未入力ありも保存する（前に保存したものは「なし」として扱う） */
const SVS = { vod: "", missOnly: false, missKey: "" };
const svMatch = f => SVK.every(k => sameSet(f[k], state[k])) && Object.keys(SVS).every(k => (f[k] ?? SVS[k]) === state[k]) && (f.sort || "new") === state.sort;
const svEmpty = () => SVK.every(k => !state[k].length) && Object.keys(SVS).every(k => state[k] === SVS[k]) && state.sort === "new";
function svApply(f) {
  SVK.forEach(k => (state[k] = [...arrOf(f[k])]));
  Object.keys(SVS).forEach(k => (state[k] = f[k] ?? SVS[k]));
  state.sf = state.sf.filter(x => [...STATUSES, "未設定"].includes(x));
  state.sort = SORTS.some(([v]) => v === f.sort) ? f.sort : "new";
  const y = state.cour.find(c => /^\d{4}/.test(c));
  if (y) state.courY = +y.slice(0, 4);
  state.limit = 200;
}
/* 条件を短い文字に（保存名の候補・編集画面の説明） */
function svDesc(f) {
  const p = [];
  arrOf(f.sf).forEach(v => p.push(stLabel(v)));
  arrOf(f.series).forEach(v => p.push(serLab(v)));
  arrOf(f.type).forEach(v => p.push((TYPES.find(t => t[0] === v) || [, v])[1]));
  arrOf(f.era).forEach(v => p.push(v));
  arrOf(f.cour).forEach(v => p.push(courLabel(v)));
  if (f.vod) p.push(f.vod);
  if (f.missOnly) p.push(f.missKey ? `要確認：${f.missKey}` : "要確認あり");
  const so = f.sort && f.sort !== "new" ? (SORTS.find(x => x[0] === f.sort) || [, ""])[1] : "";
  return p.join("・") + (so ? `（${so}）` : "");
}
function svSubmit() {
  const inp = $("#svName");
  const name = (inp ? inp.value : "").trim();
  if (!name) return toast("名前を入れてください");
  if (svEmpty()) return toast("絞り込みか並び順を選んでから保存してください");
  if (svList().some(f => f.name === name)) return toast(`「${name}」はすでにあります`);
  const f = { id: Date.now().toString(36), name, sort: state.sort };
  SVK.forEach(k => (f[k] = [...state[k]]));
  Object.keys(SVS).forEach(k => (f[k] = state[k]));
  setSv([...svList(), f]);
  state.svMode = "";
  state.svName = null;
  render();
  toast(`「${name}」を保存しました`);
}
/* 保存したフィルタの操作 */
const SAVED_FILTER_ACTIONS = [
  /* ★の名前：その条件にする（今その条件ならもう一度押すと解除） */
  [
    "[data-svapply]",
    el => {
      const f = svList().find(x => x.id === el.dataset.svapply);
      if (!f) return;
      if (svMatch(f)) Object.assign(state, { sf: [], era: [], cour: [], series: [], type: [], ...SVS, sort: "new", limit: 200 });
      else svApply(f);
      render();
    },
  ],
  [
    "[data-svnew]",
    () => {
      state.svMode = "new";
      state.svName = null;
      render();
      const i = $("#svName");
      if (i && !TOUCH) {
        i.focus();
        i.select();
      }
    },
  ],
  [
    "[data-svedit]",
    () => {
      state.svMode = "edit";
      render();
    },
  ],
  [
    "[data-svcancel]",
    () => {
      state.svMode = "";
      state.svName = null;
      render();
    },
  ],
  /* 今の条件で上書き */
  [
    "[data-svover]",
    el => {
      const id = el.dataset.svover;
      const l = svList().map(x => {
        if (x.id !== id) return x;
        const n = { ...x, sort: state.sort };
        SVK.forEach(k => (n[k] = [...state[k]]));
        Object.keys(SVS).forEach(k => (n[k] = state[k]));
        return n;
      });
      setSv(l);
      render();
      toast(`「${(l.find(x => x.id === id) || {}).name}」を今の条件で上書きしました`);
    },
  ],
  [
    "[data-svdel]",
    el => {
      const key = svKey();
      const old = svList();
      const f = old.find(x => x.id === el.dataset.svdel);
      if (!f) return;
      setSv(old.filter(x => x !== f), key);
      if (!svList().length) state.svMode = "";
      render();
      toastUndo(`「${f.name}」を削除しました`, () => {
        setSv(old, key);
        render();
      });
    },
  ],
];
/* ライブラリの絞り込み・並び順 */
const FILTER_ACTIONS = [
  /* 絞り込みボタン：押すとその項目の選択肢を出す／閉じる */
  [
    "[data-fpop]",
    el => {
      const v = el.dataset.fpop;
      state.fOpen = state.fOpen === v ? "" : v;
      state.svMode = "";
      state.svName = null;
      render();
    },
  ],
  [
    "[data-couryear]",
    el => {
      const ks = SEASONS.map(se => el.dataset.couryear + se);
      const all = ks.every(k => state.cour.includes(k));
      state.cour = all ? state.cour.filter(c => !ks.includes(c)) : [...new Set([...state.cour, ...ks])];
      state.limit = 200;
      render();
    },
  ],
  [
    "[data-era]",
    el => {
      state.era = el.dataset.era === "すべて" ? [] : toggle(state.era, el.dataset.era);
      state.limit = 200;
      render();
    },
  ],
  [
    "[data-seracc]",
    el => {
      const k = el.dataset.seracc;
      if (serCatOpen.has(k)) serCatOpen.delete(k);
      else serCatOpen.add(k);
      const box = $("#serSug");
      if (box) box.innerHTML = seriesSugHtml($("#seriesQ")?.value || "");
    },
  ],
  [
    "[data-seradd]",
    el => {
      state.series = [...state.series, el.dataset.seradd];
      state.limit = 200;
      render();
      if (!TOUCH) $("#seriesQ")?.focus();
    },
  ],
  [
    "[data-serdel]",
    el => {
      state.series = state.series.filter(x => x !== el.dataset.serdel);
      state.limit = 200;
      render();
    },
  ],
  [
    "[data-cour]",
    el => {
      state.cour = el.dataset.cour === "すべて" ? [] : toggle(state.cour, el.dataset.cour);
      state.limit = 200;
      render();
    },
  ],
  /* 作品詳細の「シリーズ作品」 */
  [
    "[data-series]",
    el => {
      const it = items.find(x => x.id === openId);
      showSeries(el.dataset.series, it && it.k === "d" ? "d" : "a");
    },
  ],
  /* 一覧の上の視聴ステータス（1つだけ選ぶ。同じものをもう一度押すと「すべて」） */
  [
    "[data-stf]",
    el => {
      const v = el.dataset.stf;
      if (state.fSub === "st" && Date.now() - fSubOpenedAt < 300) return;
      state.sf = !v || (state.sf.length === 1 && state.sf[0] === v) ? [] : [v];
      if (state.fOpen === "st") state.fOpen = "";
      if (!IS_PC()) state.fSub = "";
      state.limit = 200;
      saveUI();
      render();
    },
  ],
  [
    "[data-grp]",
    el => {
      state.grp = el.dataset.grp;
      state.limit = 200;
      state.fOpen = "";
      render();
    },
  ],
  [
    "[data-sort]",
    el => {
      state.sort = el.dataset.sort;
      state.fOpen = "";
      render();
    },
  ],
  /* 条件をすべて解除 */
  [
    "[data-unset]",
    () => {
      Object.assign(state, { sf: [], era: [], cour: [], series: [], type: [], vod: "", slot: "", missOnly: false, missKey: "", fSub: "", limit: 200 });
      if (state.mode === "m") state.sub = "all";
      render();
    },
  ],
];

/* 保存したフィルタの並び替え：⠿を押さえたまま上下に動かす（しくみは core.js の GRIP） */
SORT_DONE.sv = (box, rows) => {
  const l = svList();
  const ids = rows.map(r => r.dataset.svid);
  const nl = ids.map(id => l.find(x => x.id === id)).filter(Boolean);
  if (nl.length === l.length && nl.some((x, k) => x !== l[k])) setSv(nl);
  render();
};

/* ===================== 絞り込みシート（2026-11 見直し） =====================
   一覧の上は「絞り込み 数」「★保存」「並び順」「検索」。YouTubeも同じ形（★保存はなし）。
   絞り込みを押すと、スマホは下から出るシート（下にスワイプで閉じる）、PCは右のパネル。
   項目を押すと選択肢が開く（スマホはシートの上に重ね、1つ選ぶと戻る。PCは項目のすぐ下） */
const FST_CHEV = '<svg class="fst-cv" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
/* 選んだ値を missOnly・missKey に */
const missSet = (st, v) => {
  st.missOnly = v !== "__off";
  st.missKey = v === "__off" ? "" : v;
};
/* 開いた直後の指の離れで、下に出てきた選択肢を押してしまわないように少し待つ */
let fSubOpenedAt = 0;
function fPicked(set) {
  if (Date.now() - fSubOpenedAt < 300) return;
  set();
  /* スマホは項目の一覧に戻る。PCは右の選択肢をそのまま出しておく */
  if (!IS_PC()) state.fSub = "";
  state.limit = 200;
  saveUI();
  render();
  if (!TOUCH) document.querySelector(".fsh-row.cur,.fsh-row[aria-expanded]")?.focus();
}
/* シートを開く・閉じる・項目を開く（アニメ・ドラマとYouTubeで共通の動き） */
function fshFocusAfter(prevSub) {
  if (TOUCH) return;
  const t = document.querySelector(".fsh-sub") ? document.querySelector(".fsh-sub .dd-row.on,.fsh-sub .dd-row,.fsh-sub #seriesQ,.fsh-sub button:not(.fsh-back)") : prevSub && document.querySelector(`.fsh-row[aria-expanded][data-fsub="${prevSub}"],.fsh-row[aria-expanded][data-ytfsub="${prevSub}"]`);
  t?.focus();
}
const SHEET_ACTIONS = [
  [
    "[data-fsheet]",
    () => {
      state.fOpen = state.fOpen === "all" ? "" : "all";
      state.fSub = "";
      state.svMode = "";
      render();
      if (state.fOpen && !TOUCH) document.querySelector(".fsh .fsh-row")?.focus();
    },
  ],
  [
    "[data-fshclose]",
    () => {
      state.fOpen = "";
      state.fSub = "";
      state.svMode = "";
      state.svName = null;
      saveUI();
      render();
      if (!TOUCH) document.querySelector(".fsh-b")?.focus();
    },
  ],
  [
    "[data-fsub]",
    el => {
      const k = el.dataset.fsub;
      const was = state.fSub;
      /* PCは右に選択肢を出したまま切り替えるだけ（同じ項目を押しても閉じない） */
      state.fSub = !k ? "" : IS_PC() || state.fSub !== k ? k : "";
      if (state.fSub !== "sv") {
        state.svMode = "";
        state.svName = null;
      }
      /* 放送クールを開いたら、選んでいるクールの年から見せる */
      const py = state.cour.filter(c => /^\d{4}/.test(c)).map(c => +c.slice(0, 4));
      if (k === "cour" && k !== was && py.length) state.courY = Math.max(...py);
      fSubOpenedAt = Date.now();
      render();
      fshFocusAfter(was);
      document.querySelector(".fsh-sub .dd-row.on")?.scrollIntoView({ block: "nearest" });
    },
  ],
  ["[data-ftype]", el => fPicked(() => (state.type = el.dataset.ftype ? [el.dataset.ftype] : []))],
  ["[data-fmk]", el => fPicked(() => (state.sub = el.dataset.fmk))],
  ["[data-fvod]", el => fPicked(() => (state.vod = el.dataset.fvod))],
  ["[data-fslot]", el => fPicked(() => (state.slot = el.dataset.fslot))],
  ["[data-fmiss]", el => fPicked(() => missSet(state, el.dataset.fmiss))],
  /* クールの年：登録のある年だけを順に（‹ 前の年・› 次の年） */
  [
    "[data-couryb]",
    el => {
      const ys = [...new Set(items.flatMap(i => coursOf(i)).filter(c => /^\d{4}/.test(c)).map(c => +c.slice(0, 4)))].sort((a, b) => b - a);
      const i = Math.max(0, ys.indexOf(+el.dataset.cy || state.courY));
      state.courY = ys[Math.min(ys.length - 1, Math.max(0, i + +el.dataset.couryb))] || state.courY;
      saveUI();
      render();
    },
  ],
  [
    "[data-qtog]",
    el => {
      const on = el.dataset.qtog === "1";
      state.qOpen = on;
      state.fOpen = "";
      state.fSub = "";
      if (!on) state.q = "";
      state.limit = 200;
      render();
      if (on) fshFocusQ("#q");
    },
  ],
];
function fshFocusQ(sel) {
  const i = $(sel);
  if (!i) return;
  i.focus();
  i.setSelectionRange(i.value.length, i.value.length);
}
