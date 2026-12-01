/* ===================== 操作の受け付け（クリック・入力・キー）。補助は helpers.js、起動は boot.js ===================== */

/* ---------- クリック ----------
   画面ごとの「割り当て表」（[ボタンの目印, 押したときの処理]）を上から順に試し、処理したところで止める（runActions は core.js） */

/* 設定の歯車 */
const SHELL_ACTIONS = [["[data-gear]", el => openSettings(el.dataset.gear === "1" ? "" : el.dataset.gear)]];
/* メニュー・ライブラリのタブ・番組表の曜日・見出しの開閉 */
const NAV_ACTIONS = [
  /* 番組表の曜日タブ（スマホ） */
  [
    "[data-tb]",
    el => {
      state.wday = el.dataset.tb;
      go();
    },
  ],
  /* メニュー（PCのレール・スマホのドック）：今夜・ライブラリ・コレクション。ライブラリ・コレクションは前に見ていたタブを開く */
  [
    "[data-nav]",
    el => {
      const g = el.dataset.nav;
      /* 詳細・編集を開いていたら閉じてから移る */
      if ($("#layer").innerHTML) close();
      closeDD();
      const wasX = leaveXser();
      /* 今のメニューをもう一度押したら先頭へ */
      if (!wasX && NAV_OF(state.mode) === g) return scrollTo({ top: 0, behavior: "smooth" });
      setMode(g === "w" ? "w" : navLast[g]);
      go();
    },
  ],
  /* ライブラリ・コレクションの上のタブ（アニメ・ドラマ…／シリーズ・主題歌） */
  [
    "[data-mode]",
    el => {
      const m = el.dataset.mode;
      const wasX = leaveXser();
      if (!wasX && state.mode === m) return scrollTo({ top: 0, behavior: "smooth" });
      setMode(m);
      go();
    },
  ],
  /* 見出しの開閉・すべて開く／閉じる */
  [
    "[data-gtog]",
    el => {
      const k = el.dataset.gtog;
      collapsed.has(k) ? collapsed.delete(k) : collapsed.add(k);
      saveCol();
      render();
    },
  ],
  [
    "[data-gall]",
    el => {
      JSON.parse(el.dataset.keys || "[]").forEach(k => (el.dataset.gall === "close" ? collapsed.add(k) : collapsed.delete(k)));
      saveCol();
      render();
    },
  ],
];
/* フィルタ・ソートの折りたたみは、外を押したら閉じる */
function closeDropdownOnOutsideClick(e) {
  if (e.target.closest(".fsdrop,.fsbar,.frow,.fbar,.fsh,.fsum,#layer,#subPop,.u-toast") || !e.target.isConnected) return false;
  if ((state.mode === "sr" || state.mode === "mu") && lui.fp) {
    lui.fp = "";
    lui.fSub = "";
  } else if (state.mode === "yt" && yst.fp) {
    yst.fp = "";
    yst.fSub = "";
    saveYtUI();
  } else if (state.mode !== "yt" && state.fOpen) {
    state.fOpen = "";
    state.fSub = "";
    state.svMode = "";
    state.svName = null;
    saveUI();
  } else return false;
  render();
  return !e.target.closest("header");
}
/* サブタイトル入力の小さな画面 */
function onSubPopClick(e) {
  if (!e.target.closest("#subPop")) return false;
  if (e.target.closest("[data-spopok]")) saveSub();
  else if (e.target.closest("[data-spopx]")) closeSub();
  return true;
}
/* 番組表・ライブラリの行：✓ボタンで次の話を視聴済にする、行を押すと詳細 */
const ROW_ACTIONS = [
  [
    "[data-tick]",
    el => {
      const it = items.find(x => x.id === el.dataset.tick);
      if (!it) return;
      const l = episodes(it);
      const i = l.findIndex(x => !done(x) && aired(x));
      if (i < 0) return;
      el.classList.add("is-chk");
      l[i].w = true;
      l[i].wt = Date.now();
      saveWatch(it, l, [i], `${it.t.slice(0, 14)} ${l[i].n}を視聴済みにしました`);
      askSub(it, i);
    },
  ],
  [
    "[data-spdone]",
    el => {
      const it = items.find(x => x.id === el.dataset.spdone);
      if (it) setStatus(it, "視聴済み");
    },
  ],
  ["[data-id]", el => openDetail(el.dataset.id)],
];
/* もっと見る・戻る・閉じる・追加 */
const COMMON_ACTIONS = [
  [
    "#more",
    () => {
      state.limit += 300;
      render();
    },
  ],
  [
    "[data-back]",
    () => {
      const id = form && form.id,
        yid = yform && yform.id;
      close();
      if (id) openDetail(id);
      else if (yid) ytOpenDetail(yid);
    },
  ],
  /* 閉じる：詳細から開いた「作品を編集」「再生リストを編集」は、閉じたら詳細に戻る */
  [
    "[data-close]",
    () => closeBack(),
  ],
  ["#sbAdd,#bnAdd", () => (state.mode === "yt" ? ytOpenForm(null) : openForm(null))],
];
/* 閉じる（✕・キャンセル・外・Esc）。詳細から開いた編集画面は、閉じたら詳細に戻る */
function closeBack() {
  const back = form && !form.inline && form.fromDetail && form.id ? ["t", form.id] : yform && !yform.inline && yform.fromDetail && yform.id ? ["y", yform.id] : null;
  close();
  if (back) back[0] === "t" ? openDetail(back[1], 0, true) : ytOpenDetail(back[1]);
}
/* スワイプ（共通部品 u-swipe.js）：スマホの番組表で、曜日の見出しと作品カード（.wday）だけを指に合わせて横に動かし、離すと隣の曜日へ。曜日タブなどは動かさない */
const segBtns = () => [...document.querySelectorAll("#main .wtabs [data-tb]")];
const segIdx = () => segBtns().findIndex(b => b.getAttribute("aria-selected") === "true");
uSwipe({
  blocked: () => !!($("#layer").innerHTML || state.fOpen || yst.fp),
  pager: {
    el: "#main",
    move: "#main .wday",
    block: "input,select,textarea,#ddPop,.fpop,.frow,.fbar,.fsh,.fsum,.bnav,.chips,#subPop,.u-toast",
    can: dir => {
      const i = segIdx();
      return i >= 0 && i + dir >= 0 && i + dir < segBtns().length;
    },
    go: dir => {
      const b = segBtns()[segIdx() + dir];
      if (b) b.click();
    },
  },
});
matchMedia("(max-width:899px)").addEventListener("change", () => {
  renderSidebar();
  /* 番組表はPCとスマホで形が違うので、幅が変わったら描き直す */
  if (state.mode === "w" || state.mode === "tl") render();
});
const CLICK_HANDLERS = [
  e => typeof onAlClick === "function" && onAlClick(e),
  onDDClick,
  e => runActions(SHELL_ACTIONS, e),
  onSettingsClick,
  e => runActions(NAV_ACTIONS, e),
  closeDropdownOnOutsideClick,
  e => state.mode !== "yt" && runActions(SHEET_ACTIONS, e),
  onSubPopClick,
  e => state.mode === "yt" && runActions(YT_ACTIONS, e),
  e => (state.mode === "sr" || state.mode === "mu") && runActions(LIST_ACTIONS, e),
  e => state.mode === "nx" && runActions(NX_ACTIONS, e),
  e => state.mode === "tl" && runActions(TL_ACTIONS, e),
  e => runActions(ROW_ACTIONS, e),
  e => state.mode !== "yt" && runActions(SAVED_FILTER_ACTIONS, e),
  e => runActions(FILTER_ACTIONS, e),
  onTitleFormClick,
  onDetailClick,
  e => runActions(COMMON_ACTIONS, e),
];
document.addEventListener("click", e => {
  for (const h of CLICK_HANDLERS) if (h(e)) return;
});
/* ---------- 入力欄 ----------
   [入力欄のセレクタ, 処理(入力欄, イベント)] を上から順に試し、当てはまって処理した最初の1つで止める（null は毎回試す。false を返したら次へ） */
function runInputs(table, e) {
  const t = e.target;
  if (!t || !t.matches) return;
  for (const [sel, fn] of table) if ((!sel || t.matches(sel)) && fn(t, e) !== false) return;
}
const updSched = () => {
  const h = $("#schedHint");
  if (h) h.innerHTML = schedText();
};
document.addEventListener("submit", e => {
  const f = { svF: svSubmit, ytF: ytSubmit, titleF: submitForm }[e.target.id];
  if (!f) return;
  e.preventDefault();
  f();
});
/* 値を決めたとき（選択・チェック・日付・入力欄を離れたとき） */
const CHANGE_ACTIONS = [
  /* 話数の編集：日付を変えたとき、後の話も1週間おきにずらすか */
  [
    "#erShift",
    t => {
      erShiftOn = !!t.checked;
    },
  ],
  /* 話数の編集：話数を変えたとき、後の話も連番にするか */
  [
    "#erSeq",
    t => {
      erSeqOn = !!t.checked;
    },
  ],
  /* 話数の編集：話数を変えたら、その後の数字の話を連番にする（名前の話はそのまま・数えない） */
  [
    ".er-n",
    t => {
      if (!epEdit) return false;
      /* 連番スイッチがオフのときは、この話だけ変える */
      if (!erSeqOn) return;
      const i = +t.closest("[data-er]").dataset.er;
      const l = epEdit.list;
      const nv = epVal(l[i].n);
      if (nv === "" || epVal(t.dataset.orig || "") === nv) return;
      let nx = +nv;
      for (let k = i + 1; k < l.length; k++) {
        if (epVal(l[k].n) === "") continue;
        nx += 1;
        l[k].n = String(Math.round(nx * 100) / 100);
      }
    },
  ],
  /* 編へ移動：その編を開いて先頭までスクロール */
  [
    "#arcJump",
    t => {
      const it = items.find(x => x.id === openId);
      const k = +t.value;
      const r = it && arcsOf(it)[k];
      if (!r) return;
      arcFold.set(arcKey(r), true);
      refreshSheet();
      const sh = $("#layer .sheet"),
        h = $("#arc-" + k);
      if (sh && h) {
        sh.scrollTop += h.getBoundingClientRect().top - sh.getBoundingClientRect().top - stickH(sh) - 8;
      }
    },
  ],
  /* 保存したフィルタの名前を変更 */
  [
    "[data-svren]",
    t => {
      const id = t.dataset.svren,
        name = t.value.trim();
      const f = svList().find(x => x.id === id);
      if (!f) return;
      if (!name || svList().some(x => x.id !== id && x.name === name)) {
        t.value = f.name;
        return toast(name ? `「${name}」はすでにあります` : "名前を入れてください");
      }
      if (name === f.name) return;
      setSv(svList().map(x => (x.id === id ? { ...x, name } : x)));
      render();
      toast("名前を変更しました");
    },
  ],
  /* 編集画面：開始日（放送クールの候補が変わる）・「なし」・曲の種類（その種類の区切りへ移す）・クールの年 */
  /* 開始日：入力中の欄を消さないよう、日付で変わる所（放送曜日の案内・放送クールの候補）だけ描き直す
     （全体を作り直すと、iPhoneでキーボードが閉じて画面が上に戻ってしまうため） */
  [
    "#f-from",
    () => {
      if (!form) return false;
      readForm();
      redrawParts(["#schedHint", "#coursBox"]);
    },
  ],
  [
    ".sg-t",
    el => {
      if (!form) return false;
      readForm();
      if (el && el.value) form.sgTab = el.value;
      redrawForm();
    },
  ],
  [
    ".nof",
    () => {
      if (!form) return false;
      readForm();
      updSched();
    },
  ],
  /* 1話だけ編集：「未放送」を付けたら放送日・時刻の欄を消す */
  [
    ".e1-nac",
    t => {
      t.closest(".e1")?.classList.toggle("na", t.checked);
    },
  ],
  /* 話数の編集：日付を変えたら、その後の話も1週間おきにずらす（時刻はそれぞれのまま） */
  [
    ".er-d",
    t => {
      if (!epEdit) return false;
      const it = items.find(x => x.id === openId);
      const i = +t.closest("[data-er]").dataset.er;
      const l = epEdit.list;
      const day = normDate(t.value);
      if (!day) {
        l[i].t = 0;
        return refreshEditor();
      }
      const hm = l[i].t ? jst(l[i].t).hm : hasTime(it) ? it.time : "9:00";
      if (!l[i].t) l[i].nt = !hasTime(it);
      const t0 = dayTimeToT(day, hm);
      l.forEach(x => (x.moved = false));
      /* ずらすスイッチがオフのときは、この話だけ変える */
      if (!erShiftOn) {
        l[i].t = t0;
        return refreshEditor();
      }
      /* 未放送の話は飛ばす（日付を入れず、週も数えない） */
      for (let k = i, wk = 0; k < l.length; k++) {
        if (l[k].na) continue;
        const keep = l[k].t ? jst(l[k].t).hm : hm;
        l[k].t = t0 + WEEK * wk++ - (mins(hm) - mins(keep));
        l[k].moved = k > i;
      }
      refreshEditor();
    },
  ],
];
document.addEventListener("change", e => runInputs(CHANGE_ACTIONS, e));
/* 1文字打つごと */
const INPUT_ACTIONS = [
  ["#svName", t => void (state.svName = t.value)],
  [
    "#f-time,#f-from",
    t => {
      if (!form) return false;
      if (t.id === "f-time") form.time = t.value;
      else form.from = normDate(t.value) || "";
      updSched();
    },
  ],
  /* シリーズのプルダウンの検索欄：入れた文字で一覧を絞る */
  [
    "#ddq",
    t => {
      const l = $("#ddList");
      if (l && ddOpen) l.innerHTML = ddRows(ddOpen, t.value);
    },
  ],
  [
    "#spText",
    t => {
      if (!subPaste) return false;
      subPaste.text = t.value;
    },
  ],
  [
    "#seriesQ",
    t => {
      const b = $("#serSug");
      if (b) b.innerHTML = seriesSugHtml(t.value);
    },
  ],
  [
    "#y-up",
    t => {
      const m = $("#yUpMsg");
      if (m) m.textContent = t.value.trim() && parseDay(t.value) === null ? "日付を読み取れません（例：2024/03/08）" : "";
    },
  ],
  [
    "#y-dur",
    t => {
      const m = $("#yDurMsg");
      if (!m) return;
      const v = parseDur(t.value);
      m.textContent = v && v !== t.value.trim() ? "→ " + v : "";
    },
  ],
  /* 検索窓：どれも同じ動き（下の SEARCHES）。シリーズ検索と同じく、変換の途中でも一覧を絞る（入力欄は描き直しで残る作りなので変換は邪魔されない）。設定の検索だけは入力欄が作り直されるため、変換が確定してから絞る */
  [
    "#q,#ytq,#lq,#mq",
    (t, e) => {
      const s = SEARCHES[t.id];
      s.set(t.value);
      if (t.id !== "mq" || !e.isComposing) s.run();
    },
  ],
  /* 話数の編集：話数・サブタイトル */
  [
    "[data-er] input",
    t => {
      if (!epEdit) return false;
      const i = +t.closest("[data-er]").dataset.er;
      if (t.classList.contains("er-n")) {
        const x = epEdit.list[i];
        if (t.value.trim()) Object.assign(x, parseEpIn(t.value));
        else x.n = t.dataset.orig || x.n;
        t.classList.remove("epbad");
      }
      if (t.classList.contains("er-s")) epEdit.list[i].sub = t.value;
    },
  ],
];
document.addEventListener("input", e => runInputs(INPUT_ACTIONS, e));
/* 話数の編集：話数を変えたら（欄を離れたとき）抜け・重複の表示を描き直す */
document.addEventListener("change", e => {
  if (epEdit && e.target.classList && e.target.classList.contains("er-n")) refreshEditor();
});
/* 検索窓の共通の動き：set＝入れた文字を覚える、run＝少し待って描き直す、clear＝消して閉じる（キャンセル・Esc） */
const SEARCHES = {
  q: { set: v => ((state.q = v), (state.limit = 200)), run: () => searchSoon(), clear: () => $("[data-qtog='0']")?.click() },
  ytq: { set: v => (yst.q = v), run: () => searchSoon(), clear: () => $("[data-ytqtog='0']")?.click() },
  lq: { set: v => ((lui.q = v), (state.limit = 200)), run: () => searchSoon(), clear: () => $("[data-lqtog='0']")?.click() },
  mq: { set: v => (setQ = v), run: () => searchSoon(() => refreshSettings(false)), clear: () => $("[data-mqclr]")?.click() },
};
let sTimer = 0;
function searchSoon(fn = render) {
  clearTimeout(sTimer);
  sTimer = setTimeout(fn, 120);
}
/* 変換を確定した直後の時刻。Safari などは確定の Enter が「変換中ではない Enter」として届くので、その Enter を見分ける */
let compEndAt = 0;
document.addEventListener("compositionend", e => {
  compEndAt = Date.now();
  /* 検索窓：変換を確定したら絞り込む（確定のあとに文字の入力が届かないブラウザがあるため） */
  const s = SEARCHES[e.target.id];
  if (s) {
    s.set(e.target.value);
    s.run();
  }
});
/* キー：Enter（日本語の変換中は除く）で決定、Escで取り消し・閉じる */
/* 変換の確定の Enter：変換中フラグ・keyCode 229（Safari）・確定の直後に届いた Enter のどれか */
const imeEnter = e => e.isComposing || e.keyCode === 229 || Date.now() - compEndAt < 60;
const isEnter = e => e.key === "Enter" && !imeEnter(e);
/* 編集画面の入力欄で、変換の確定の Enter によってフォームが送信（保存）されないようにする */
document.addEventListener(
  "keydown",
  e => {
    if (e.key !== "Enter" || e.isComposing || !imeEnter(e)) return;
    const t = e.target;
    if (t && t.tagName === "INPUT" && t.form) e.preventDefault();
  },
  true,
);
/* Enter／Esc で別々の処理をする入力欄 */
const enterEsc = (onEnter, onEsc) => (t, e) => {
  if (isEnter(e)) {
    e.preventDefault();
    onEnter(t);
  } else if (e.key === "Escape") {
    e.preventDefault();
    onEsc(t);
  }
};
/* Enter で、そのボタンを押したことにする */
const enterClick = sel => (t, e) => {
  if (!isEnter(e)) return false;
  e.preventDefault();
  document.querySelector(sel)?.click();
};
const KEY_ACTIONS = [
  /* プルダウンを開いているとき：Escで閉じる・検索欄でEnterなら一番上の候補を選ぶ */
  [null, (t, e) => (e.key === "Escape" && ddOpen ? (e.preventDefault(), closeDD(true), true) : false)],
  ["#ddq", enterClick("#ddList [data-ddpick],#ddList [data-ddsernew],#ddList [data-ddslotnew]")],
  [
    "[data-svren]",
    (t, e) => {
      if (!isEnter(e)) return false;
      e.preventDefault();
      t.blur();
    },
  ],
  [".mren", enterEsc(() => commitRename(), () => commitRename(true))],
  ["#maddIn", enterClick("[data-madd]")],
  ["#spopIn", enterEsc(saveSub, closeSub)],
  [null, (t, e) => (e.key === "Escape" && subAsk ? closeSub() : false)],
  /* 絞り込みシート：Escで選択肢 → シートの順に閉じる。検索欄はEscでキャンセル */
  [
    null,
    (t, e) => {
      const open = state.mode === "yt" ? yst.fp === "all" : state.mode === "sr" || state.mode === "mu" ? lui.fp === "all" : state.fOpen === "all";
      if (e.key !== "Escape" || !open || $("#layer").innerHTML) return false;
      e.preventDefault();
      /* スマホは項目の中から一覧へ戻る。PCは左右に並べていて「戻る」が隠れているので、そのまま閉じる */
      const back = document.querySelector(".fsh-sub .fsh-back");
      (back && back.offsetParent ? back : document.querySelector(".fsh-x"))?.click();
      return true;
    },
  ],
  /* 並び替え・保存フィルタの小さな画面：Esc で「完了」と同じく閉じる（入力中の保存フィルタ名は Esc で取り消しのまま） */
  [
    null,
    (t, e) => {
      const done = e.key === "Escape" && !$("#layer").innerHTML && !t.closest("input") && $(".fsdrop.fpop .fpop-h .u-btn");
      if (!done) return false;
      e.preventDefault();
      done.click();
      return true;
    },
  ],
  /* 検索窓：Esc でキャンセル（消して閉じる） */
  ["#q,#ytq,#lq,#mq", (t, e) => (e.key === "Escape" && !imeEnter(e) && (t.id !== "mq" || t.value) ? (SEARCHES[t.id].clear(), true) : false)],
  [".e1 input", enterEsc(() => $("#e1Save")?.click(), () => $("#e1Cancel")?.click())],
  [null, (t, e) => (e.key === "Escape" && form && form.inline ? closeInlineForm() : false)],
  [null, (t, e) => (e.key === "Escape" && yform && yform.inline ? ytCloseInline() || true : false)],
  [null, (t, e) => (e.key === "Escape" ? closeBack() : false)],
  ["#seriesQ", enterClick("#serSug [data-seradd]")],
];
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && (e.isComposing || e.keyCode === 229)) return;
  runInputs(KEY_ACTIONS, e);
});

/* 14. プルトゥリフレッシュ（先頭で下に引っ張って最新化）＆ 15. ボトムシートの下スワイプ閉じ */
(() => {
  /* 14. Pull-to-refresh */
  let ptrY0 = null,
    ptrPull = 0,
    ptrBusy = false;
  const ptrEl = () => $("#ptr");
  document.addEventListener(
    "touchstart",
    e => {
      if (ptrBusy || e.touches.length !== 1 || scrollY > 2) return;
      if ($("#layer").innerHTML || document.querySelector(".fsh,.fpop-scrim")) return;
      ptrY0 = e.touches[0].clientY;
      ptrPull = 0;
    },
    { passive: true },
  );
  document.addEventListener(
    "touchmove",
    e => {
      if (ptrY0 == null || ptrBusy) return;
      const dy = e.touches[0].clientY - ptrY0;
      if (dy <= 0 || scrollY > 2) {
        if (ptrPull > 0) {
          const el = ptrEl();
          if (el) {
            el.style.transform = "translate(-50%,-72px)";
            el.style.opacity = "0";
            el.classList.remove("ready");
          }
          ptrPull = 0;
        }
        return;
      }
      ptrPull = Math.min(110, dy * 0.52);
      const el = ptrEl();
      if (!el || ptrPull < 14) return;
      el.style.transform = `translate(-50%,${Math.round(ptrPull - 66)}px)`;
      el.style.opacity = String(Math.min(1, (ptrPull - 12) / 36));
      const ok = ptrPull >= 62;
      el.classList.toggle("ready", ok);
      const tx = el.querySelector(".ptr-tx");
      if (tx) tx.textContent = ok ? "離して更新" : "引っ張って更新";
    },
    { passive: true },
  );
  document.addEventListener(
    "touchend",
    () => {
      if (ptrY0 == null) return;
      const el = ptrEl(),
        go = ptrPull >= 62 && !ptrBusy;
      ptrY0 = null;
      ptrPull = 0;
      if (!el) return;
      if (!go) {
        el.style.transform = "translate(-50%,-72px)";
        el.style.opacity = "0";
        el.classList.remove("ready");
        return;
      }
      ptrBusy = true;
      el.classList.remove("ready");
      el.classList.add("spin");
      el.style.transform = "translate(-50%,4px)";
      el.style.opacity = "1";
      const ic = el.querySelector(".ptr-ic"),
        tx = el.querySelector(".ptr-tx");
      if (ic) ic.textContent = "↻";
      if (tx) tx.textContent = "更新中…";
      setTimeout(() => {
        if (typeof render === "function") render();
        el.classList.remove("spin");
        el.style.transform = "translate(-50%,-72px)";
        el.style.opacity = "0";
        if (ic) ic.textContent = "↓";
        if (tx) tx.textContent = "引っ張って更新";
        ptrBusy = false;
        toast("最新の状態にしました");
      }, 360);
    },
    { passive: true },
  );

  /* 15. Bottom sheet swipe-down to close (スマホ絞り込みシート) */
  let bsY0 = null,
    bsDy = 0,
    bsEl = null;
  document.addEventListener(
    "touchstart",
    e => {
      if (innerWidth >= 900 || e.touches.length !== 1) return;
      const h = e.target.closest(".fsh-grip,.fsh-h");
      if (!h || e.target.closest("button")) return;
      bsEl = h.closest(".fsh");
      if (!bsEl) return;
      bsY0 = e.touches[0].clientY;
      bsDy = 0;
      bsEl.classList.remove("snap");
      bsEl.classList.add("dragging");
    },
    { passive: true },
  );
  document.addEventListener(
    "touchmove",
    e => {
      if (!bsEl || bsY0 == null) return;
      bsDy = Math.max(0, e.touches[0].clientY - bsY0);
      bsEl.style.transform = bsDy ? `translateY(${Math.round(bsDy)}px)` : "";
    },
    { passive: true },
  );
  document.addEventListener(
    "touchend",
    () => {
      if (!bsEl || bsY0 == null) return;
      const sh = bsEl,
        dy = bsDy;
      bsEl = null;
      bsY0 = null;
      bsDy = 0;
      sh.classList.remove("dragging");
      if (dy >= 90) {
        sh.classList.add("snap");
        sh.style.transform = "translateY(100%)";
        setTimeout(() => sh.querySelector(".fsh-x")?.click(), 180);
      } else {
        sh.classList.add("snap");
        sh.style.transform = "";
      }
    },
    { passive: true },
  );
})();
