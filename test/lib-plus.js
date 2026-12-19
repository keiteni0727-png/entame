/* テスト環境だけで試す改修（本番の関数を上書きして試す）。いまは入っていない */

/* ===== 試し中：iOS らしい選ぶ画面（①プルダウン ②日付・時刻は OS の選択 ③上の帯は名前・件数だけ止める）。見た目は lib-plus.css ===== */
(() => {
  const mq = matchMedia("(max-width:899px)");
  const nOpt = s => (s.match(/role="option"/g) || []).length;
  /* ---------- ① 編集のプルダウン・選ぶ一覧（U.popBox / U.popPlace）：7つ以上はドックの上から出る箱、6つまでは欄のそばのメニュー ---------- */
  const popBox0 = U.popBox,
    popPlace0 = U.popPlace;
  U.popBox = (id, sheet, ck, title, sub, inner) => {
    if (!mq.matches) return popBox0(id, sheet, ck, title, sub, inner);
    const big = nOpt(inner) > 6;
    const box = popBox0(id, big || sheet, ck, title, sub, inner);
    const b = box.querySelector(".dd-box");
    if (big) {
      box.className = "popmode ios-big";
      b.classList.add("ios-sheet", "ios-in");
    } else b.classList.add("ios-menu");
    return box;
  };
  U.popPlace = (b, r, o) => {
    if (b.classList.contains("ios-sheet")) return;
    popPlace0(b, r, o);
    if (b.classList.contains("ios-menu")) {
      b.style.transformOrigin = b.style.top ? "50% 0" : "50% 100%";
      b.classList.add("ios-in");
    }
  };
  /* ---------- ① ライブラリの絞り込みのプルダウン（fdPlace） ---------- */
  let fdIn = false;
  const fdPlace0 = fdPlace;
  fdPlace = el => {
    if (!mq.matches) return fdPlace0(el);
    const big = el.querySelectorAll('[role="option"]').length > 6;
    if (big) el.classList.add("ios-sheet");
    else {
      fdPlace0(el);
      el.classList.add("ios-menu");
      el.style.transformOrigin = "50% 0";
    }
    /* 開いたときだけ動かす（選ぶたびに描き直すので、2回目からは動かさない） */
    if (!fdIn) el.classList.add("ios-in");
    fdIn = true;
  };
  const fdBoxObs = () => {
    const box = document.getElementById("fdBox");
    if (!box) return setTimeout(fdBoxObs, 500);
    new MutationObserver(() => !box.querySelector(".fd") && (fdIn = false)).observe(box, { childList: true });
  };
  fdBoxObs();
  /* ---------- 箱の上（持ち手・見出し）を下に引くと閉じる ---------- */
  let dg = null;
  addEventListener("touchstart", e => {
    dg = null;
    const s = e.target.closest && e.target.closest(".ios-sheet");
    if (!s || e.touches.length > 1) return;
    const y = e.touches[0].clientY;
    if (y - s.getBoundingClientRect().top > 56) return;
    dg = { s, y0: y, dy: 0 };
  }, { passive: true });
  addEventListener("touchmove", e => {
    if (!dg) return;
    dg.dy = Math.max(0, e.touches[0].clientY - dg.y0);
    if (dg.dy < 4) return;
    e.preventDefault();
    dg.s.classList.remove("ios-in");
    dg.s.style.transition = "none";
    dg.s.style.transform = `translateY(${dg.dy}px)`;
  }, { passive: false });
  addEventListener("touchend", () => {
    const g = dg;
    dg = null;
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

  /* ---------- ② 日付・時刻の欄：押すと OS のカレンダー・時刻の選択（スマホは欄の上に透明の日付・時刻の入力を重ねる。PC は押すと選択を開き、打ち込みもできる）。
     時刻は 0〜4時を選ぶと 24〜28時（深夜）にして入れる ---------- */
  const OSD = "input.dtx, input.dto, #f-time";
  const isTime = t => t.id === "f-time";
  const wrapOne = t => {
    if (t.parentElement.classList.contains("osd-w")) return;
    const w = document.createElement("span");
    w.className = "osd-w";
    t.replaceWith(w);
    w.append(t);
    w.insertAdjacentHTML("beforeend", `<input type="${isTime(t) ? "time" : "date"}" class="osd-pk" tabindex="-1" aria-hidden="true">`);
  };
  const scan = () => document.querySelectorAll(OSD).forEach(wrapOne);
  new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
  scan();
  const txtOf = pk => pk.parentElement.querySelector("input:not(.osd-pk)");
  const seed = pk => {
    const t = txtOf(pk);
    if (isTime(t)) {
      const m = String(t.value || "").match(/(\d{1,2})\D?(\d{2})/);
      pk.value = m ? `${String(+m[1] % 24).padStart(2, "0")}:${m[2]}` : "";
    } else pk.value = normDate(t.value, t.dataset.ref) || "";
  };
  const pkOf = e => e.target.closest && e.target.closest(".osd-pk");
  document.addEventListener("touchstart", e => pkOf(e) && seed(pkOf(e)), { passive: true, capture: true });
  /* PC：欄を押したら選択を開く（打ち込みもそのままできる） */
  document.addEventListener("click", e => {
    const t = e.target.closest && e.target.closest(OSD);
    if (!t || U.TOUCH) return;
    const pk = t.parentElement.querySelector(".osd-pk");
    if (!pk) return;
    seed(pk);
    try {
      pk.showPicker();
    } catch (_) {}
  });
  const take = e => {
    const pk = pkOf(e);
    if (!pk) return;
    e.stopPropagation();
    const t = txtOf(pk);
    let v = "";
    if (pk.value && isTime(t)) {
      let [h, m] = pk.value.split(":").map(Number);
      if (h < 5) h += 24;
      v = `${h}:${String(m).padStart(2, "0")}`;
    } else if (pk.value) v = dtShow(pk.value);
    t.value = v;
    t.dataset.prev = "";
    t.dispatchEvent(new Event("input", { bubbles: true }));
    t.dispatchEvent(new Event("change", { bubbles: true }));
  };
  document.addEventListener("change", take, true);
  document.addEventListener("input", e => pkOf(e) && e.stopPropagation(), true);

  /* ---------- 上の帯（スマホ）：止めるのは名前・件数の行だけ（タブなどはスクロールで流れる） ---------- */
  const mqS = matchMedia("(max-width:899px)");
  const stkEl = () => [...document.querySelectorAll(mqS.matches ? "main>.lhtop>.lhrow1, main>.rc-top" : "main>.lhtop, main>.rc-top")].find(e => e.offsetHeight && getComputedStyle(e).position === "sticky");
  stkOn = function () {
    const el = stkEl();
    let on = false;
    if (el) on = scrollY > 0 && el.getBoundingClientRect().top <= (parseFloat(getComputedStyle(el).top) || 0) + 0.5;
    document.documentElement.classList.toggle("stk-on", on);
  };
  stkUpd = function () {
    const el = stkEl();
    document.documentElement.style.setProperty("--stk", (el ? el.offsetHeight : 0) + "px");
    document.documentElement.classList.toggle("stk-down", scrollY > 4);
    stkOn();
  };
})();

/* ===== 試し中：放送枠のプルダウン（作品の編集）を放送局ごとに分ける。いま選んでいる放送局のまとまりを先に（test/settings.js の slotGroups） ===== */
(() => {
  const ddRows0 = ddRows;
  let slotAll = false;
  /* 放送枠の一覧：ほかの放送局の枠も出す／選んだ放送局の枠だけ */
  document.addEventListener("click", e => {
    if (!e.target.closest("[data-slotall]")) return;
    e.stopPropagation();
    slotAll = !slotAll;
    const l = $("#ddList");
    if (l) l.innerHTML = ddRows("slot");
  }, true);
  /* 一覧を開き直したら、選んだ放送局の枠だけに戻す */
  const openDD0 = openDD;
  openDD = (k, btn) => {
    if (k === "slot") slotAll = false;
    return openDD0(k, btn);
  };
  ddRows = (k, q = "") => {
    if (k !== "slot" || norm(q)) return ddRows0(k, q);
    const cnt = usedNames("slots");
    const row = n => {
      const on = form.slot === n;
      return `<button type="button" class="dd-row${on ? " on" : ""}" role="option" aria-selected="${on}" data-ddpick="${esc(n)}"><span class="dd-l">${esc(n)}<small>${cnt[n] || 0}</small></span>${on ? DD_CHECK : ""}</button>`;
    };
    const noneOn = (form.noF || []).includes("slot");
    /* 放送局を選んでいたら、その放送局の枠だけ（選んでいる枠はほかの局でも残す）。下の「ほかの放送局の枠も出す」で全部 */
    const mine = form.stations || [];
    const all = slotAll || !mine.length;
    let gs = slotGroups().sort((a, b) => mine.includes(b[0]) - mine.includes(a[0]));
    if (!all) gs = gs.map(([st, l]) => [st, mine.includes(st) ? l : l.filter(n => n === form.slot)]).filter(([, l]) => l.length);
    return (
      `<button type="button" class="dd-row none${noneOn ? " on" : ""}" role="option" aria-selected="${noneOn}" data-ddnone="1"><span class="dd-l">${DD_NONE.slot}</span>${noneOn ? DD_CHECK : ""}</button>` +
      (gs.length ? gs.map(([st, l]) => `<p class="dd-gh">${st ? esc(st) : "放送局なし"}</p>${l.map(row).join("")}`).join("") : `<p class="dd-hint">${esc(mine.join("・"))}の放送枠はまだありません</p>`) +
      (mine.length ? `<button type="button" class="dd-row dd-more" data-slotall="1"><span class="dd-l">${slotAll ? `${esc(mine.join("・"))}の枠だけにする` : "ほかの放送局の枠も出す"}</span></button>` : "") +
      `<p class="dd-hint">名前を入れると、なければ新しく作れます（月9・日曜劇場など）</p>`
    );
  };
})();

