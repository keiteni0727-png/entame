/* テスト環境だけで試す改修（本番の関数を上書きして試す） */

/* ===== お試し：スマホ・iPad の標準プルダウン（2026-12-22） =====
   1. 作品の編集・追加の「ジャンル」：大分類を見出しにした、1つだけ選ぶ標準のプルダウン
   2. ライブラリの絞り込みの「放送形態」：いくつでも選べる標準のプルダウン
   今の欄の上に、見えない select を重ねる（欄の見た目は変えない）。data-native＝アプリの選ぶ一覧（U.pick）を出さない印。PC は今のまま */
(() => {
  if (!U.TOUCH) return;

  /* 欄を包んで、その上に select を重ねる */
  const cover = (el, attr, label, opts) => {
    const w = document.createElement("div");
    w.className = "ntw";
    el.before(w);
    w.append(el);
    el.tabIndex = -1;
    w.insertAdjacentHTML("beforeend", `<select class="nts" data-native ${attr} aria-label="${label}">${opts}</select>`);
  };
  const opt = (v, lab, on) => `<option value="${esc(v)}"${on ? " selected" : ""}>${esc(lab)}</option>`;

  const kmOpts = () =>
    KM.K.map(([c, l]) => `<optgroup label="${esc(l)}">${KM.subs(c).map(([v, lab]) => opt(`${c}|${v}`, lab, form.k === c && KM.cur(form) === v)).join("")}</optgroup>`).join("");
  const typeOpts = () => {
    const sel = fdSel("type");
    return fdOpts("type")
      .filter(o => o.n || sel.includes(o.v))
      .map(o => opt(o.v, `${o.lab}（${o.n.toLocaleString()}）`, sel.includes(o.v)))
      .join("");
  };

  function put() {
    const km = form && document.querySelector('.fdd[data-fdd="km"]');
    if (km && !km.closest(".ntw")) cover(km, 'data-ntkm="1"', "ジャンル", kmOpts());
    const ty = AD() === AD_L && document.querySelector('#main .fdf[data-fdk="type"]');
    if (ty && !ty.closest(".ntw")) cover(ty, 'data-nttype="1" multiple size="1"', "放送形態", typeOpts());
  }
  new MutationObserver(put).observe(document.body, { childList: true, subtree: true });

  /* 複数選ぶほう：選んでいる途中で画面を描き直すと標準の一覧が閉じるので、欄の札だけ変え、閉じたら一覧に反映する */
  let wait = false;
  const flush = () => {
    if (!wait) return;
    wait = false;
    AD().persist();
    render();
  };
  document.addEventListener(
    "change",
    e => {
      const s = e.target;
      if (!s.matches || !s.matches(".nts")) return;
      e.stopPropagation();
      if (s.dataset.ntkm) {
        ddOpen = "km";
        return ddPick(s.value, false);
      }
      const now = [...s.selectedOptions].map(o => o.value);
      const old = fdSel("type");
      [...old.filter(v => !now.includes(v)), ...now.filter(v => !old.includes(v))].forEach(v => fdToggle("type", v));
      const t = document.createElement("template");
      t.innerHTML = fdField(["type", "放送形態"]);
      const f = s.parentElement.querySelector(".fdf");
      f.className = t.content.querySelector(".fdf").className;
      f.querySelector(".fdcs").innerHTML = t.content.querySelector(".fdcs").innerHTML;
      fdFit();
      wait = true;
    },
    true,
  );
  document.addEventListener("focusout", e => e.target.matches && e.target.matches("[data-nttype]") && setTimeout(flush, 0), true);
  /* 閉じた合図が来ない端末のために、次にほかの場所を触ったときにも反映する */
  document.addEventListener("touchend", e => wait && !e.target.closest("[data-nttype]") && setTimeout(flush, 0), { capture: true, passive: true });
})();
