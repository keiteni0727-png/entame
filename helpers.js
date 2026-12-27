/* ===================== 操作の補助：見出しの固定・詳細のスワイプ・矢印キーでの移動・日付と配信URLの入力 ===================== */
/* 一覧のグループ見出し：画面の上に貼りついている見出しに下線を付け、下を流れる作品との境目をはっきりさせる */
function markStuck() {
  document.querySelectorAll(".ghd").forEach(el => {
    const nx = el.nextElementSibling;
    const r = el.getBoundingClientRect();
    el.classList.toggle("stuck", !!nx && nx.getBoundingClientRect().top < r.bottom - 1 && nx.getBoundingClientRect().bottom > r.bottom);
  });
}
let ghdRaf = 0;
addEventListener(
  "scroll",
  () => {
    if (!ghdRaf)
      ghdRaf = requestAnimationFrame(() => {
        ghdRaf = 0;
        markStuck();
      });
  },
  { passive: true },
);
/* 作品・YouTubeの詳細：← → キーで前・次の作品へ（入力欄・選択肢にカーソルがないとき） */
document.addEventListener("keydown", e => {
  if ((e.key !== "ArrowLeft" && e.key !== "ArrowRight") || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  const yt = ytOpen && $("#layer .sheet:not(.form) #ytIn");
  if (!yt && (!openId || !$("#layer .sheet:not(.form) #sheetIn") || subAsk)) return;
  /* AniList・TMDBの確認画面を重ねているときは、後ろの詳細を切り替えない */
  if (alC) return;
  const t = e.target;
  if (t && t.closest && t.closest("input,textarea,select,[contenteditable]")) return;
  e.preventDefault();
  (yt ? ytDetailNav : detailNav)(e.key === "ArrowLeft" ? -1 : 1);
});
/* 作品の詳細：スマホは左右にスワイプして前・次の作品へ（縦のスクロールや入力欄の操作とは区別する） */
let dSw = null;
document.addEventListener(
  "touchstart",
  e => {
    dSw = null;
    const sh = e.target.closest && e.target.closest("#layer .sheet:not(.form)");
    if (!sh || !(openId || ytOpen) || e.touches.length !== 1 || e.target.closest("input,textarea,select,.sp-list,.stmenu")) return;
    const p = e.touches[0];
    dSw = { x: p.clientX, y: p.clientY, t: Date.now() };
  },
  { passive: true },
);
document.addEventListener(
  "touchend",
  e => {
    if (!dSw) return;
    const p = e.changedTouches[0],
      dx = p.clientX - dSw.x,
      dy = p.clientY - dSw.y;
    const ok = Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 2 && Date.now() - dSw.t < 700;
    dSw = null;
    if (ok) (ytOpen ? ytDetailNav : detailNav)(dx < 0 ? 1 : -1);
  },
  { passive: true },
);
/* 矢印キーで入力欄を移る（PC）
   話数の編集・編の登録（表の形）：↑↓＝上下の行の同じ欄、←→＝カーソルが文字の端にあるときだけ隣の欄
   作品・YouTubeの編集画面：↑↓＝前・次の入力欄（数字の欄も増減ではなく移動）。1話だけ編集：↑↓・端の←→で前・次の欄 */
const ARROWS = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
const navOk = el =>
  el.tagName === "INPUT" &&
  !["checkbox", "radio", "hidden", "date", "range", "file", "color", "button", "submit"].includes(el.type) &&
  !el.classList.contains("osd-pk") &&
  !el.disabled &&
  !el.readOnly &&
  el.offsetParent !== null;
const navInputs = box => [...box.querySelectorAll("input")].filter(navOk);
function navGo(e, el) {
  if (!el) return false;
  e.preventDefault();
  el.focus({ preventScroll: true });
  navScroll(el);
  if (!isDt(el))
    try {
      el.select();
    } catch (_) {}
  return true;
}
/* 移った欄が見えるようにスクロール。上に固定の見出し（作品名・タブ）、下に固定のボタン（保存など）があるので、
   その下・上に隠れないよう、さらに1行分の余白をとって先回りしてスクロールする */
function navScroll(el) {
  const sc = el.closest(".sheet");
  if (!sc) return el.scrollIntoView({ block: "nearest" });
  const box = sc.getBoundingClientRect(),
    r = el.getBoundingClientRect();
  const vis = x => x && x.offsetParent !== null && getComputedStyle(x).position === "sticky";
  const ft = [...sc.querySelectorAll(".ffoot")].find(vis);
  const top = box.top + stickH(sc),
    bot = box.bottom - (ft ? ft.getBoundingClientRect().height : 0);
  const row = el.closest("[data-er],[data-ar],.sg,.field,label") || el;
  const pad = Math.min(64, row.getBoundingClientRect().height + 8);
  if (r.top < top + pad) sc.scrollTop -= top + pad - r.top;
  else if (r.bottom > bot - pad) sc.scrollTop += r.bottom - (bot - pad);
}
/* カーソルが文字の左端・右端にあるか（数字の欄など、カーソル位置が取れない欄は端とみなす） */
const atEdge = (t, left) => {
  let s;
  try {
    s = t.selectionStart;
  } catch (_) {
    s = null;
  }
  if (s == null) return true;
  if (s === 0 && t.selectionEnd === t.value.length) return true; // 全部選んだ状態（移ってきた直後）も端とみなす
  if (s !== t.selectionEnd) return false;
  return left ? s === 0 : s === t.value.length;
};
document.addEventListener("keydown", e => {
  if (!ARROWS.includes(e.key) || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || imeEnter(e)) return;
  const t = e.target;
  if (!t || !navOk(t)) return;
  const up = e.key === "ArrowUp",
    down = e.key === "ArrowDown",
    left = e.key === "ArrowLeft";
  /* 表の形：話数の編集の行・編の行 */
  const row = t.closest("[data-er],[data-ar]");
  if (row) {
    const cells = navInputs(row),
      c = cells.indexOf(t);
    if (up || down) {
      let r = row;
      do r = up ? r.previousElementSibling : r.nextElementSibling;
      while (r && !r.matches("[data-er],[data-ar]"));
      if (!navGo(e, r && navInputs(r)[Math.min(c, navInputs(r).length - 1)]) && t.type === "number") e.preventDefault();
      return;
    }
    if (atEdge(t, left)) navGo(e, cells[c + (left ? -1 : 1)]);
    return;
  }
  /* 作品／YouTubeの編集画面：前・次の入力欄 */
  const box = t.closest("#titleF,#ytF");
  if (!box) return;
  const l = navInputs(box),
    i = l.indexOf(t);
  if (up || down) {
    if (!navGo(e, l[i + (up ? -1 : 1)]) && t.type === "number") e.preventDefault();
  }
});

/* 日付の入力：20180825・2018/8/25・2018.8.25・2018年8月25日・8/25（今年）を打ち込むと 2018-08-25 に直す。
   8けたの数字は打ち終わった時点で、それ以外は入力欄を離れたときに変換。正しくない日付は元に戻す */
function normDate(v, ref) {
  v = zen(String(v || ""))
    .trim()
    .replace(/\s+/g, "");
  if (!v) return "";
  let y, m, d, x;
  if ((x = /^(\d{4})(\d{2})(\d{2})$/.exec(v))) [, y, m, d] = x;
  else if ((x = /^(\d{4})(\d)(\d)$/.exec(v))) [, y, m, d] = x; // 201845 → 2018/4/5
  else if ((x = /^(\d{4})(\d{3})$/.exec(v))) {
    /* 2018415 → 4/15、2018105 → 10/5（ありえる方。どちらもありえるときは月1けたを優先） */
    y = x[1];
    const a = [x[2][0], x[2].slice(1)],
      b = [x[2].slice(0, 2), x[2][2]];
    const ok = ([mm, dd]) => +mm >= 1 && +mm <= 12 && +dd >= 1 && +dd <= 31;
    [m, d] = ok(a) && !(a[1][0] === "0" && ok(b)) ? a : b; // 日が0始まり（2018105）なら10/5と読む
  }
  else if ((x = /^(\d{4})[\/.\-年](\d{1,2})[\/.\-月](\d{1,2})日?$/.exec(v))) [, y, m, d] = x;
  else if ((x = /^(\d{1,2})[\/.\-月](\d{1,2})日?$/.exec(v)) || (ref && (x = /^(\d{2})(\d{2})$/.exec(v)))) {
    /* 年なし：ref（直前の話の日付）があればその年。直前の話より前の日付になるときは翌年。なければ今年 */
    [, m, d] = x;
    const r = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ref || "");
    y = r ? +r[1] : new Date().getFullYear();
    if (r && `${String(m).padStart(2, "0")}${String(d).padStart(2, "0")}` < r[2] + r[3]) y++;
  } else return null;
  const dt = new Date(+y, +m - 1, +d);
  if (dt.getFullYear() !== +y || dt.getMonth() !== +m - 1 || dt.getDate() !== +d) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}
/* 日付は yyyy/MM/dd で表示する（保存は 2018-08-25 のまま。読むときは normDate を通す） */
const dtShow = d => (d ? String(d).replace(/-/g, "/") : "");
const isDt = el => !!(el && el.classList && (el.classList.contains("dtx") || el.classList.contains("dto")));
const DT_FULL = /^\d{4}\/\d{2}\/\d{2}$/;
const dtFmt = s => s.slice(0, 4) + (s.length > 4 ? "/" + s.slice(4, 6) : "") + (s.length > 6 ? "/" + s.slice(6, 8) : "");
const dtSend = el => {
  el.dataset.sent = el.value;
  el.dispatchEvent(new Event("change", { bubbles: true }));
};
/* 入力欄に入ったとき：カーソルは押した位置のまま（ふつうの入力欄と同じ） */
document.addEventListener("focusin", e => {
  const el = e.target;
  if (!isDt(el)) return;
  el.dataset.prev = el.value;
  el.dataset.sent = el.value;
});
/* 数字を打つ：空・末尾に足すときは打った順に yyyy/MM/dd の形で入る（/ は自動）。
   途中にカーソルを置いて打つ・消すのはふつうの入力欄と同じ。最後の数字まで打つか、入力欄を離れたら確定 */
document.addEventListener(
  "beforeinput",
  e => {
    const el = e.target;
    if (!isDt(el)) return;
    const t = e.inputType,
      v = el.value,
      p = el.selectionStart ?? v.length,
      q = el.selectionEnd ?? p;
    const set = (val, c) => {
      el.value = val;
      try {
        el.setSelectionRange(c, c);
      } catch (_) {}
    };
    if (t === "insertText" || t === "insertReplacementText") {
      const ds = zen(e.data || "").replace(/\D/g, "");
      if (!ds || ds.length !== (e.data || "").length) return;
      const all = p === 0 && q === v.length;
      /* 途中にカーソルがある・一部を選んでいるときは、ふつうに入力（離れたときに日付の形に直す） */
      if (!all && (p !== q || p !== v.length)) return;
      if (!all && DT_FULL.test(v)) return;
      /* 空・末尾（全部選んで打ち直すときも）：後ろに足していく */
      const base = all ? "" : v;
      /* 「1/」のように自分で / を打っている途中は、ふつうに入力（離れたときに日付の形に直す） */
      if (!/^[\d/]*$/.test(base) || base !== dtFmt(base.replace(/\D/g, ""))) return;
      e.preventDefault();
      const s = (base.replace(/\D/g, "") + ds).slice(0, 8);
      set(dtFmt(s), dtFmt(s).length);
      if (s.length === 8) dtSend(el);
      return;
    }
  },
  true,
);
/* 途中まで上書きして離れたときも確定する */
document.addEventListener("focusout", e => {
  const el = e.target;
  if (!isDt(el) || !el.isConnected) return;
  if (el.value.endsWith("/")) el.value = el.value.replace(/\/+$/, "");
  if (el.value !== el.dataset.sent) dtSend(el);
});
document.addEventListener(
  "input",
  e => {
    const el = e.target;
    if (!el.classList || !el.classList.contains("dtx")) return;
    if (/^[0-9０-９]{8}$/.test(el.value.trim())) {
      const n = normDate(el.value);
      if (n) {
        el.value = dtShow(n);
        el.dataset.prev = el.value;
        dtSend(el);
      }
    }
  },
  true,
);
document.addEventListener(
  "change",
  e => {
    const el = e.target;
    if (!el.classList || !el.classList.contains("dtx")) return;
    const n = normDate(el.value, el.dataset.ref);
    if (n === null) {
      e.stopImmediatePropagation();
      toast("日付は 2018/08/25 のように入力してください");
      el.value = el.dataset.prev || "";
      return;
    }
    const sh = dtShow(n);
    if (sh !== el.value) el.value = sh;
    el.dataset.sent = sh;
    if (sh === el.dataset.prev && e.isTrusted === false) return;
    el.dataset.prev = sh;
  },
  true,
);
/* 日付・時刻の欄：押すと OS のカレンダー・時刻の選択（スマホは欄の上に透明の日付・時刻の入力を重ねる。PC は押すと選択を開き、打ち込みもできる）。
   時刻は 0〜4時を選ぶと 24〜28時（深夜）にして入れる */
const OSD = "input.dtx, input.dto, #f-time";
const osdTime = t => t.id === "f-time";
const osdWrap = t => {
  if (t.parentElement.classList.contains("osd-w")) return;
  const w = document.createElement("span");
  w.className = "osd-w";
  t.replaceWith(w);
  w.append(t);
  w.insertAdjacentHTML("beforeend", `<input type="${osdTime(t) ? "time" : "date"}" class="osd-pk" tabindex="-1" aria-hidden="true">`);
};
const osdScan = () => document.querySelectorAll(OSD).forEach(osdWrap);
new MutationObserver(osdScan).observe(document.documentElement, { childList: true, subtree: true });
osdScan();
const osdTxt = pk => pk.parentElement.querySelector("input:not(.osd-pk)");
/* 開く前に、いまの値を入れておく */
const osdSeed = pk => {
  const t = osdTxt(pk);
  if (osdTime(t)) {
    const m = String(t.value || "").match(/(\d{1,2})\D?(\d{2})/);
    pk.value = m ? `${String(+m[1] % 24).padStart(2, "0")}:${m[2]}` : "";
  } else pk.value = normDate(t.value, t.dataset.ref) || "";
};
const osdPk = e => e.target.closest && e.target.closest(".osd-pk");
document.addEventListener("touchstart", e => osdPk(e) && osdSeed(osdPk(e)), { passive: true, capture: true });
document.addEventListener("click", e => {
  const t = e.target.closest && e.target.closest(OSD);
  const pk = t && !U.TOUCH && t.parentElement.querySelector(".osd-pk");
  if (!pk) return;
  osdSeed(pk);
  try {
    pk.showPicker();
  } catch (_) {}
});
/* 選んだ値を欄へ（日付は 2018/08/25 の形） */
document.addEventListener(
  "change",
  e => {
    const pk = osdPk(e);
    if (!pk) return;
    e.stopPropagation();
    const t = osdTxt(pk);
    let v = "";
    if (pk.value && osdTime(t)) {
      let [h, m] = pk.value.split(":").map(Number);
      if (h < 5) h += 24;
      v = `${h}:${String(m).padStart(2, "0")}`;
    } else if (pk.value) v = dtShow(pk.value);
    t.value = v;
    t.dataset.prev = "";
    t.dispatchEvent(new Event("input", { bubbles: true }));
    t.dispatchEvent(new Event("change", { bubbles: true }));
  },
  true,
);
document.addEventListener("input", e => osdPk(e) && e.stopPropagation(), true);
/* 作品の登録・編集の「放送日時」で、日付を押すと日付と時刻を一緒に選ぶ（OS の日付と時刻の選択 datetime-local） */
/* 放送時間の欄がある作品（TV・TV SP・配信など）だけ。選んだ時刻が0〜4時なら前の日の24〜28時にする（金曜 1:30 → 木曜 25:30）。
   開くときは今の放送日と放送時間を入れておく（木曜 25:30 → 金曜 1:30）。打ち込み・放送時間の欄だけを押すのは今までどおり。
   上の日付の選択（.osd-pk）の型を変え、値の出し入れだけをここで受け持つ */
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
/* スマホ：押したとき今の値を入れる（上の osdSeed が日付だけを入れたあとに入れ直す） */
document.addEventListener("touchstart", e => {
  const pk = e.target.closest && e.target.closest(".osd-pk");
  if (pk && pk === DTL.pk() && pk.type === "datetime-local") DTL.seed(pk);
}, { passive: true, capture: true });
/* PC：押したら日付と時刻の選択を開く（上の日付だけの選択より先に受ける） */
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
/* 7つ以上の選ぶ箱（スマホ・.ios-sheet）：上（持ち手・見出し）を下に引くと閉じる */
let iosDg = null;
addEventListener(
  "touchstart",
  e => {
    iosDg = null;
    const s = e.target.closest && e.target.closest(".ios-sheet");
    if (!s || e.touches.length > 1) return;
    const y = e.touches[0].clientY;
    if (y - s.getBoundingClientRect().top <= 56) iosDg = { s, y0: y, dy: 0 };
  },
  { passive: true },
);
addEventListener(
  "touchmove",
  e => {
    if (!iosDg) return;
    iosDg.dy = Math.max(0, e.touches[0].clientY - iosDg.y0);
    if (iosDg.dy < 4) return;
    e.preventDefault();
    iosDg.s.classList.remove("ios-in");
    iosDg.s.style.transition = "none";
    iosDg.s.style.transform = `translateY(${iosDg.dy}px)`;
  },
  { passive: false },
);
addEventListener("touchend", () => {
  const g = iosDg;
  iosDg = null;
  if (!g || g.dy < 4) return;
  if (g.dy > 90) {
    g.s.style.transition = "transform .22s ease-in";
    g.s.style.transform = "translateY(calc(100% + 120px))";
    setTimeout(() => g.s.parentElement?.querySelector("[data-ddclose],[data-pkclose],[data-fdclose]")?.click(), 200);
  } else {
    g.s.style.transition = "transform .4s cubic-bezier(.25,1.3,.45,1)";
    g.s.style.transform = "";
  }
});
/* 配信URL：共有の文からURLを取り出し、NetflixのURLは作品ページ（/title/番号）の形に直す
   browse・検索・ジャンル画面の ?jbv=番号（PCで作品を開いたとき）・title/番号?…（共有リンク）を変換。watch/番号は1話分なのでそのまま */
function normVurl(u) {
  u = String(u || "").trim();
  /* 共有した文（「〇〇」をU-NEXTで視聴 https://…）からURLだけを取り出す。U-NEXT の共有用アドレス（video-share.unext.jp）も読めるように */
  const sh = /https?:\/\/\S+/.exec(u);
  if (sh && sh.index > 0) u = sh[0];
  u = u.replace(/^(https?:\/\/)?video-share\.unext\.jp\/video\//i, "https://video.unext.jp/");
  const m = /^(?:https?:\/\/)?(?:www\.)?netflix\.com\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(?:title\/(\d+)|[^?#]*\?(?:.*&)?jbv=(\d+))/i.exec(u);
  if (m) return `https://www.netflix.com/title/${m[1] || m[2]}`;
  /* U-NEXT：作品はSID番号。作品ページ（/title/SID…）・再生画面（/play/SID…/ED…）・後ろに ?… が付いた共有リンクを作品ページの形に */
  const un = /^(?:https?:\/\/)?video\.unext\.jp\/.*?\b(SID\d+)/i.exec(u);
  if (un) return `https://video.unext.jp/title/${un[1].toUpperCase()}`;
  /* プライムビデオ：作品は gti（amzn1.dv.gti.…）か ASIN（B0…）。watch.amazon.co.jp・primevideo.com の形や ?ref_=… 付きも作品ページの形に */
  const pv = /^(?:https?:\/\/)?(?:www\.|watch\.)?(?:amazon\.co\.jp|primevideo\.com).*?(amzn1\.dv\.gti\.[0-9a-f-]{36}|\/(?:dp|detail)\/(B0[0-9A-Z]{8}))/i.exec(u);
  if (pv) return `https://www.amazon.co.jp/gp/video/detail/${pv[2] || pv[1].toLowerCase()}`;
  /* TVer：番組（series/sr…）・各話（episodes/ep…）の後ろの ?utm_… などを外す */
  const tv = /^(?:https?:\/\/)?tver\.jp\/(series\/sr[0-9a-z]+|episodes\/ep[0-9a-z]+)/i.exec(u);
  if (tv) return `https://tver.jp/${tv[1]}`;
  return u;
}
document.addEventListener("input", e => {
  if (e.target.id !== "f-vurl") return;
  const v = normVurl(e.target.value);
  if (v !== e.target.value.trim()) {
    e.target.value = v;
    toast("配信URLを作品ページの形に直しました");
  }
});


/* ================= 起動 ================= */
/* トップへ戻る: 画面1枚分以上スクロールしたら右下に出す */
(() => {
  const btn = $("#toTop");
  let raf = 0;
  const upd = () => {
    raf = 0;
    const show = U.lockY === null && scrollY > innerHeight * 0.9;
    btn.hidden = false;
    btn.classList.toggle("hide", !show);
    btn.tabIndex = show ? 0 : -1;
    btn.setAttribute("aria-hidden", String(!show));
  };
  addEventListener(
    "scroll",
    () => {
      if (!raf) raf = requestAnimationFrame(upd);
    },
    { passive: true },
  );
  btn.addEventListener("click", () => {
    scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  });
  btn.hidden = false;
  btn.classList.add("hide");
  btn.tabIndex = -1;
})();

/* 詳細の上に固定している部分（上の段・タブ）の高さの合計。スクロールで目的の場所を固定部分の下に合わせるときに使う */
function stickH(sc) {
  let h = 0;
  sc.querySelectorAll(".dhead,.dtabs").forEach(x => {
    if (x.offsetParent !== null && getComputedStyle(x).position === "sticky") h += x.getBoundingClientRect().height;
  });
  return h;
}
/* シート（.sheet）の中だけをスクロールさせる（scrollIntoView が後ろのライブラリ一覧まで動かしてしまうのを防ぐ） */
function scrollInSheet(el, { block = "nearest", behavior = "auto" } = {}) {
  if (!el) return;
  const sc = el.closest(".sheet");
  if (!sc) return el.scrollIntoView({ block, behavior });
  /* 下に止まっているボタンの段には隠さない */
  const ft = [...sc.querySelectorAll(".ffoot,.dbar2")].find(x => x.offsetParent !== null && !x.contains(el) && getComputedStyle(x).position === "sticky");
  const sr = sc.getBoundingClientRect(),
    er = el.getBoundingClientRect(),
    top = sr.top + stickH(sc) + 12,
    bot = sr.bottom - 12 - (ft ? ft.offsetHeight : 0);
  let dy = 0;
  if (block === "center") dy = er.top + er.height / 2 - (top + (bot - top) / 2);
  else if (er.top < top) dy = er.top - top;
  else if (er.bottom > bot) dy = er.bottom - bot;
  if (Math.abs(dy) > 1) sc.scrollTo({ top: Math.max(0, sc.scrollTop + dy), behavior });
}

/* ===== iOS らしい動き（スマホ）：作品・動画の詳細は下から出るシート、左の端から引いて戻る。見た目は app.css（#layer>.sheet・.ios-grab・.ios-edge） ===== */
(() => {
  const mq = matchMedia("(max-width:899px)");
  const html = document.documentElement;
  const SPRING = "cubic-bezier(.25,1.3,.45,1)";
  const layer = document.getElementById("layer");

  /* ---------- 下から出るシート：半分で開く。上に引くと全部、下に引くと閉じる。全部のときは、いちばん上で下に引くと閉じる ---------- */
  let sh = null,
    pos = 0,
    state = "half",
    gone = { at: 0, state: "half" },
    bypass = false;
  const H = () => (sh ? sh.offsetHeight : innerHeight);
  /* 閉じた位置：ドックの下まで（ドックのうしろへ隠れる） */
  const OUT = () => H() + 6 + Math.max(0, innerHeight - layer.getBoundingClientRect().bottom);
  const HALF = () => Math.round(H() * 0.45);
  function setY(y, tr) {
    pos = y;
    sh.style.transition = tr ? `transform ${tr}` : "none";
    sh.style.transform = `translateY(${y}px)`;
    /* 詳細の下の段（見る・前後）は、シートが下がった分だけ上げて画面の同じ場所に置く（半分より下へ引いたら一緒に下がる） */
    const w = sh.querySelector("#sheetIn,#ytIn");
    if (!w) return;
    w.style.setProperty("--by", `${-Math.max(0, Math.min(y, HALF()))}px`);
    w.style.setProperty("--bt", tr || "0s");
  }
  function snap(to, tr = `.5s ${SPRING}`) {
    state = to;
    sh.classList.toggle("ios-half", to === "half");
    setY(to === "full" ? 0 : HALF(), tr);
  }
  /* 半分のときに全部へ広げる（タブを押した・編集を始めた・入力欄を押したとき） */
  U.sheetFull = () => sh && state === "half" && snap("full");
  /* 閉じる：下へ動かしてから、いつもの閉じる（幕を押したのと同じ） */
  function closeSheet() {
    const s = sh;
    setY(OUT(), ".25s ease-in");
    setTimeout(() => {
      if (!s.isConnected) return;
      bypass = true;
      layer.querySelector(":scope>.scrim[data-close]")?.click();
      bypass = false;
    }, 230);
  }
  function attach(s) {
    sh = s;
    if (!s.querySelector(":scope>.ios-grab")) s.insertAdjacentHTML("afterbegin", '<i class="ios-grab" aria-hidden="true"></i>');
    /* 編集から戻ったときなど、閉じてすぐ開き直したときは、前の高さのまま出す。次に見る話へ送るとき（data-full）は全部で開く */
    const to = s.dataset.full ? "full" : "";
    if (performance.now() - gone.at < 1500) return snap(to || gone.state, "");
    setY(OUT());
    void s.offsetHeight;
    snap(to || "half");
  }
  /* 詳細を開いたまま iPad の向きを変えたとき：横（PCの形）では位置の指定を外し、縦では下から出る箱に戻す */
  mq.addEventListener("change", () => {
    const s = layer?.querySelector(":scope>.sheet:not(.form)");
    if (!s) return;
    if (mq.matches) {
      gone = { at: performance.now(), state: state || "half" };
      return attach(s);
    }
    s.style.transform = s.style.transition = "";
    s.classList.remove("ios-half");
    s.querySelector(":scope>.ios-grab")?.remove();
    sh = null;
  });
  let y0 = 0,
    p0 = 0,
    drag = false,
    last = [];
  layer?.addEventListener("touchstart", e => {
    if (!sh || !sh.contains(e.target)) return;
    y0 = e.touches[0].clientY;
    p0 = pos;
    drag = false;
    last = [[y0, performance.now()]];
  }, { passive: true });
  layer?.addEventListener("touchmove", e => {
    if (!sh || !sh.contains(e.target) || edge) return;
    const y = e.touches[0].clientY,
      dy = y - y0;
    last.push([y, performance.now()]);
    if (last.length > 5) last.shift();
    if (!drag) {
      if (Math.abs(dy) < 6) return;
      /* 半分のときはどちらへでもシートを動かす。全部のときは、いちばん上で下へ引いたときだけ */
      if (state === "half" || (sh.scrollTop <= 0 && dy > 0)) {
        drag = true;
        y0 = y;
        p0 = pos;
      } else return;
    }
    e.preventDefault();
    let p = p0 + (y - y0);
    if (p < 0) p /= 4;
    setY(p);
  }, { passive: false });
  layer?.addEventListener("touchend", () => {
    if (!drag) return;
    drag = false;
    const a = last[0],
      b = last[last.length - 1];
    const v = b[1] > a[1] ? (b[0] - a[0]) / (b[1] - a[1]) : 0;
    const proj = pos + v * 180;
    const [to] = [["full", 0], ["half", HALF()], ["close", OUT()]].reduce((m, c) => (Math.abs(c[1] - proj) < Math.abs(m[1] - proj) ? c : m));
    to === "close" ? closeSheet() : snap(to);
  });
  /* ✕・うしろの幕で閉じるときも下へ動かしてから */
  document.addEventListener("click", e => {
    if (bypass || !sh || !e.target.closest("#layer>.scrim[data-close], #layer>.sheet:not(.form) .close")) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    closeSheet();
  }, true);
  if (layer)
    new MutationObserver(() => {
      const s = layer.querySelector(":scope>.sheet:not(.form)");
      if (s && s !== sh && mq.matches) attach(s);
      if (!s && sh) {
        gone = { at: performance.now(), state };
        sh = null;
      }
    }).observe(layer, { childList: true });

  /* ---------- キーボード（指で押す端末）：入力中は、箱を見えている所だけに縮め（app.css の --kb・--vvt）、押した欄を見える所へ ---------- */
  const vv = window.visualViewport;
  if (U.TOUCH && vv) {
    const TYPE = "input:not([type=checkbox],[type=radio],[type=file],[type=date]),textarea";
    let was = "";
    const fit = () => {
      const a = document.activeElement,
        on = !!a && a.matches(TYPE) && vv.scale < 1.05 && innerHeight - vv.height > 120;
      const top = on ? Math.max(0, Math.round(vv.offsetTop)) : 0,
        kb = on ? Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop)) : 0,
        now = `${top}/${kb}`;
      if (now === was) return on;
      was = now;
      html.style.setProperty("--vvt", `${top}px`);
      html.style.setProperty("--kb", `${kb}px`);
      /* iPad 横：欄のそばに出した一覧（探す欄つき）がキーボードにかかるときは上へ */
      document.querySelectorAll("#ddPop.popmode .dd-box,#fdBox .fd:not(.ios-sheet)").forEach(b => {
        b.style.translate = "";
        if (!on) return;
        const r = b.getBoundingClientRect(),
          vis = vv.offsetTop + vv.height - 8;
        if (r.bottom > vis) b.style.translate = `0 ${-Math.min(r.bottom - vis, Math.max(0, r.top - vv.offsetTop - 8))}px`;
      });
      return on;
    };
    const show = () => {
      if (!fit()) return;
      requestAnimationFrame(() => {
        const a = document.activeElement;
        if (!a || !a.matches(TYPE)) return;
        if (a.closest(".sheet")) scrollInSheet(a);
        else if (a.closest(".qe")) a.scrollIntoView({ block: "nearest" });
      });
    };
    vv.addEventListener("resize", show);
    vv.addEventListener("scroll", fit);
    document.addEventListener("focusin", e => {
      if (!e.target.matches(TYPE)) return;
      if (sh && sh.contains(e.target)) U.sheetFull();
      show();
    });
    document.addEventListener("focusout", () => setTimeout(fit, 60));
  }

  /* ---------- 左の端から右へ引いて戻る（スマホ）：設定の中の画面・シリーズの画面・編集の中の画面 ---------- */
  let edge = null;
  const backOf = () => {
    if (layer && layer.querySelector(".sheet")) {
      const b = [...layer.querySelectorAll("[data-back]")].pop();
      return b ? { btn: b, el: b.closest(".wrap") || b.closest(".sheet") } : null;
    }
    const b = document.querySelector("#main .setback, #main .srx-back");
    return b ? { btn: b, el: document.getElementById("main") } : null;
  };
  addEventListener("touchstart", e => {
    edge = null;
    const t = e.touches[0];
    if (!mq.matches || e.touches.length > 1 || t.clientX > 24) return;
    const k = backOf();
    if (k) edge = { ...k, x0: t.clientX, y0: t.clientY, on: false, last: [[t.clientX, performance.now()]] };
  }, { passive: true, capture: true });
  addEventListener("touchmove", e => {
    if (!edge) return;
    const t = e.touches[0],
      dx = t.clientX - edge.x0,
      dy = t.clientY - edge.y0;
    if (!edge.on) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (dx <= Math.abs(dy)) return (edge = null);
      edge.on = true;
      edge.el.classList.add("ios-edge");
    }
    e.preventDefault();
    edge.last.push([t.clientX, performance.now()]);
    if (edge.last.length > 5) edge.last.shift();
    edge.el.style.transition = "none";
    edge.el.style.transform = `translateX(${Math.max(0, dx)}px)`;
  }, { passive: false, capture: true });
  addEventListener("touchend", e => {
    const g = edge;
    edge = null;
    if (!g || !g.on) return;
    const a = g.last[0],
      b = g.last[g.last.length - 1];
    const v = b[1] > a[1] ? (b[0] - a[0]) / (b[1] - a[1]) : 0;
    const dx = b[0] - g.x0;
    const el = g.el;
    if (dx > innerWidth / 3 || v > 0.5) {
      el.style.transition = "transform .2s ease-out";
      el.style.transform = "translateX(100%)";
      setTimeout(() => {
        el.classList.remove("ios-edge");
        g.btn.click();
        /* 戻った先の画面は、左から少しずれて入ってくる */
        const n = el.isConnected ? el : backOf()?.el || document.getElementById("main");
        n.style.transition = "none";
        n.style.transform = "translateX(-24%)";
        void n.offsetWidth;
        n.style.transition = `transform .35s ${SPRING}`;
        n.style.transform = "";
        setTimeout(() => (n.style.transition = ""), 400);
      }, 190);
    } else {
      el.style.transition = `transform .35s ${SPRING}`;
      el.style.transform = "";
      setTimeout(() => el.classList.remove("ios-edge"), 350);
    }
  }, { capture: true });
})();
