/* テスト環境だけで試す改修（本番の関数を上書きして試す） */
/* ===== 試し中：iOS らしい動き（④下から出るシート ⑧ばね ⑩スイッチ）。見た目は lib-plus.css ===== */
(() => {
  const mq = matchMedia("(max-width:899px)");
  const html = document.documentElement;
  const SPRING = "cubic-bezier(.25,1.3,.45,1)";
  let sh = null,
    pos = 0,
    state = "half";
  const H = () => (sh ? sh.offsetHeight : innerHeight);
  const HALF = () => Math.round(H() * 0.45);
  /* うしろの画面を少し小さくする（見えている所の真ん中を中心に） */
  function bg(on) {
    const m = document.getElementById("main");
    if (m && on) m.style.transformOrigin = `50% ${innerHeight / 2 - m.getBoundingClientRect().top}px`;
    html.classList.toggle("ios-sh", on);
  }
  function setY(y, tr) {
    pos = y;
    sh.style.transition = tr ? `transform ${tr}` : "none";
    sh.style.transform = `translateY(${y}px)`;
  }
  function snap(to) {
    state = to;
    sh.classList.toggle("ios-half", to === "half");
    setY(to === "full" ? 0 : HALF(), `.5s ${SPRING}`);
  }
  function closeSheet() {
    const s = sh;
    setY(H(), ".28s ease-in");
    bg(false);
    setTimeout(() => s.isConnected && document.querySelector("#layer>.scrim[data-close]")?.click(), 260);
  }
  function attach(s) {
    sh = s;
    if (!s.querySelector(":scope>.ios-grab")) s.insertAdjacentHTML("afterbegin", '<i class="ios-grab" aria-hidden="true"></i>');
    setY(H());
    void s.offsetHeight;
    snap("half");
    bg(true);
    let y0 = 0,
      p0 = 0,
      drag = false,
      last = [];
    s.addEventListener("touchstart", e => {
      y0 = e.touches[0].clientY;
      p0 = pos;
      drag = false;
      last = [[y0, performance.now()]];
    }, { passive: true });
    s.addEventListener("touchmove", e => {
      const y = e.touches[0].clientY,
        dy = y - y0;
      last.push([y, performance.now()]);
      if (last.length > 5) last.shift();
      if (!drag) {
        if (Math.abs(dy) < 6) return;
        /* 半分のときはどちらへでもシートを動かす。全部のときは、いちばん上で下へ引いたときだけ */
        if (state === "half" || (s.scrollTop <= 0 && dy > 0)) {
          drag = true;
          y0 = y;
          p0 = pos;
        } else return;
      }
      e.preventDefault();
      let p = p0 + (y - y0);
      if (p < 0) p = p / 4;
      setY(p);
    }, { passive: false });
    s.addEventListener("touchend", () => {
      if (!drag) return;
      drag = false;
      const [a, b] = [last[0], last[last.length - 1]];
      const v = b && a && b[1] > a[1] ? (b[0] - a[0]) / (b[1] - a[1]) : 0;
      const proj = pos + v * 180;
      const cand = [["full", 0], ["half", HALF()], ["close", H()]];
      const [to] = cand.reduce((m, c) => (Math.abs(c[1] - proj) < Math.abs(m[1] - proj) ? c : m));
      to === "close" ? closeSheet() : snap(to);
    });
  }
  const layer = document.getElementById("layer");
  if (layer)
    new MutationObserver(() => {
      const s = layer.querySelector(":scope>.sheet:not(.form)");
      if (s && s !== sh && mq.matches) attach(s);
      if (!s && sh) {
        sh = null;
        bg(false);
      }
    }).observe(layer, { childList: true });

  /* ⑩ オン・オフのチェックの四角をスイッチに */
  const SW = 'input[type=checkbox]:not([switch])';
  const mark = root => root.querySelectorAll && root.querySelectorAll(SW).forEach(el => el.setAttribute("switch", ""));
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => n.nodeType === 1 && (n.matches(SW) ? n.setAttribute("switch", "") : mark(n))))).observe(document.documentElement, { childList: true, subtree: true });
  mark(document);
})();
