/* テスト環境だけで試す改修（本番の関数を上書きして試す） */
/* ===== 試し中：iOS らしい動き（④下から出るシート ⑤ばね ⑦左の端から引いて戻る）。見た目は lib-plus.css ===== */
(() => {
  const mq = matchMedia("(max-width:899px)");
  const html = document.documentElement;
  const SPRING = "cubic-bezier(.25,1.3,.45,1)";
  const layer = document.getElementById("layer");

  /* ---------- ④ 下から出るシート：半分で開く。上に引くと全部、下に引くと閉じる。全部のときは、いちばん上で下に引くと閉じる ---------- */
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
  }
  function snap(to, tr = `.5s ${SPRING}`) {
    state = to;
    sh.classList.toggle("ios-half", to === "half");
    setY(to === "full" ? 0 : HALF(), tr);
  }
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
    /* 編集から戻ったときなど、閉じてすぐ開き直したときは、前の高さのまま出す */
    if (performance.now() - gone.at < 1500) return snap(gone.state, "");
    setY(OUT());
    void s.offsetHeight;
    snap("half");
  }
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

  /* ---------- ⑦ 左の端から右へ引いて戻る（スマホ）：設定の中の画面・シリーズの画面・編集の中の画面 ---------- */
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
