/* テスト環境だけで試す改修（本番の関数を上書きして試す）。いまは入っていない */

/* ===== 試し中：iOS らしい選ぶ画面（①プルダウン ②時刻のホイール）。見た目は lib-plus.css ===== */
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

  /* ---------- ② 放送時間の欄：右に時計のボタン。スマホは押すと iPhone の時刻のホイール。深夜（0〜4時）は 24〜28時に直して入れる ---------- */
  const CLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
  const addClock = () => {
    const t = document.getElementById("f-time");
    if (!t || t.closest(".tmw")) return;
    const w = document.createElement("span");
    w.className = "tmw";
    t.replaceWith(w);
    w.append(t);
    w.insertAdjacentHTML("beforeend", `<button type="button" class="tmcal" data-tmcal="1" aria-label="時刻を選ぶ">${CLOCK}</button><input type="time" class="tmpick" tabindex="-1" aria-hidden="true" data-tmfor="f-time">`);
  };
  new MutationObserver(addClock).observe(document.documentElement, { childList: true, subtree: true });
  /* 開く前に今の時刻を入れておく（25:30 → 01:30） */
  const seed = pk => {
    const m = String(document.getElementById("f-time")?.value || "").match(/(\d{1,2})\D?(\d{2})/);
    pk.value = m ? `${String(+m[1] % 24).padStart(2, "0")}:${m[2]}` : "";
  };
  const pkOf = e => e.target.closest && e.target.closest("[data-tmfor]");
  document.addEventListener("touchstart", e => pkOf(e) && seed(pkOf(e)), { passive: true, capture: true });
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("[data-tmcal]");
    if (!b) return;
    const pk = b.parentElement.querySelector("[data-tmfor]");
    seed(pk);
    try {
      pk.showPicker();
    } catch (_) {
      pk.focus();
    }
  });
  const take = e => {
    const pk = pkOf(e);
    if (!pk || !pk.value) return;
    const t = document.getElementById(pk.dataset.tmfor);
    let [h, m] = pk.value.split(":").map(Number);
    if (h < 5) h += 24;
    t.value = `${h}:${String(m).padStart(2, "0")}`;
    t.dispatchEvent(new Event("input", { bubbles: true }));
    t.dispatchEvent(new Event("change", { bubbles: true }));
  };
  document.addEventListener("change", take, true);
})();
