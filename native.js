/* ===================== スマホ・iPad の標準プルダウン =====================
   ・もともと select で作ってあるもの（ライブラリのタブ・編へ移動・放送曜日・曲の種類・設定の2つ）：アプリの選ぶ一覧（U.pick）を出さず、標準だけにする
   ・ボタンで作ってあるもの（編集画面のジャンル・放送局・放送クール、絞り込みと並び替えの欄、おすすめの年代）：今の欄の上に、見えない select を重ねる（欄の見た目は変えない）
   ・今のまま：編集画面のシリーズ・放送枠、絞り込みのシリーズ（探す・作るがいる）、画面の切り替えとステータス（アイコン・色がある）
   data-native＝U.pick を出さない印。PC は今のまま */
(() => {
  if (!U.TOUCH) return;

  /* 欄を包んで、その上に select を重ねる */
  const cover = (el, cls, attr, label, opts) => {
    const w = document.createElement("div");
    w.className = "ntw" + cls;
    el.before(w);
    w.append(el);
    el.tabIndex = -1;
    w.insertAdjacentHTML("beforeend", `<select class="nts" data-native ${attr} aria-label="${esc(label)}">${opts}</select>`);
  };
  const opt = (v, lab, on) => `<option value="${esc(v)}"${on ? " selected" : ""}>${esc(lab)}</option>`;
  /* まだ何も選んでいない欄：いちばん上の項目が選ばれている扱いにならないように */
  const blank = `<option value="" disabled hidden selected>未選択</option>`;

  /* 編集画面：ジャンル（大分類が見出し） */
  const kmOpts = () => {
    const h = KM.K.map(([c, l]) => `<optgroup label="${esc(l)}">${KM.subs(c).map(([v, lab]) => opt(`${c}|${v}`, lab, form.k === c && KM.cur(form) === v)).join("")}</optgroup>`).join("");
    return h.includes(" selected") ? h : blank + h;
  };
  /* 編集画面：放送局 */
  const stOpts = () => {
    const none = (form.noF || []).includes("st"),
      cur = none ? null : form.stations[0];
    const h = opt("-", DD_NONE.st, none) + [...new Set([...M("stations"), ...form.stations])].map(v => opt("=" + v, v, v === cur)).join("");
    return none || cur ? h : blank + h;
  };
  /* 作品の追加：ステータス */
  const statusOpts = () => STATUSES.map(v => opt(v, stLabel(v), form.s === v)).join("");
  /* 放送クールは年を見出しにする（新しい年が上、中は冬〜秋） */
  const byYear = (l, f) => [...new Set(l.map(v => v.slice(0, 4)))].sort().reverse().map(y => `<optgroup label="${y}年">${SEASONS.map(x => l.find(v => v === y + x)).filter(Boolean).map(f).join("")}</optgroup>`).join("");
  /* 編集画面：放送クール（クールを使うのは2024年から。来年の分まで） */
  const courOpts = () => {
    const l = new Set(form.cours);
    for (let y = new Date().getFullYear() + 1; y >= 2024; y--) SEASONS.forEach(x => l.add(y + x));
    return byYear([...l], v => opt(v, courLabel(v), form.cours.includes(v)));
  };
  /* 絞り込み・並び替えの欄。値の頭に「=」（「全て」は「*」）を付けて、空の値と分ける */
  const FD_SKIP = k => AD() === AD_L && k === "series";
  const fdOptsHtml = k => {
    const sel = fdSel(k),
      fix = FD_FIX(k);
    const l = fdOpts(k).filter(o => fix || o.n || sel.includes(o.v));
    if (!l.length && !FD_ONE(k)) return `<option disabled>選べるものがありません</option>`;
    const one = o => opt("=" + o.v, o.n == null ? o.lab : `${o.lab}（${o.n.toLocaleString()}）`, sel.includes(o.v));
    if (AD() === AD_L && k === "cour") return byYear(l.map(o => o.v), v => one(l.find(o => o.v === v)));
    return (FD_ONE(k) && !fix ? opt("*", "全て", !sel.length) : "") + l.map(one).join("");
  };
  /* おすすめ：年代 */
  const eraOpts = () => opt("0", "指定なし", !recUI.era) + recEras().map(e => opt(e, recEraLab(e), recUI.era === e)).join("");

  function put() {
    document.querySelectorAll("select:not([data-native])").forEach(s => (s.dataset.native = ""));
    const free = q => [...document.querySelectorAll(q)].filter(e => !e.closest(".ntw"));
    if (form) {
      free('.fdd[data-fdd="km"]').forEach(e => cover(e, "", 'data-nt="km"', "ジャンル", kmOpts()));
      free('.fdd[data-fdd="st"]').forEach(e => cover(e, "", 'data-nt="st"', "放送局", stOpts()));
      free('.fdd[data-fdd="status"]').forEach(e => cover(e, "", 'data-nt="status"', "ステータス", statusOpts()));
      free('.fdd[data-fdd="cour"]').forEach(e => cover(e, " cr", 'data-nt="cour" multiple size="1"', "放送クール", courOpts()));
    }
    free("#main .fdf[data-fdk]").forEach(e => {
      const k = e.dataset.fdk;
      if (!FD_SKIP(k)) cover(e, "", `data-nt="fd" data-ntk="${esc(k)}"${FD_ONE(k) ? "" : ' multiple size="1"'}`, e.getAttribute("aria-label"), fdOptsHtml(k));
    });
    free('.alr-fb[data-alrecf="year"]').forEach(e => cover(e, " in", 'data-nt="era"', "年代", eraOpts()));
  }
  new MutationObserver(put).observe(document.body, { childList: true, subtree: true });
  put();

  /* 複数選ぶほう：選んでいる途中で画面を描き直すと標準の一覧が閉じるので、欄の札だけ変え、閉じたら一覧に反映する */
  let wait = null; // 閉じたときにすること
  const flush = () => {
    const f = wait;
    wait = null;
    if (f) f();
  };
  /* 編集画面の放送クール：値はその場で入れ、欄の札は閉じたときに描き直す */
  function courMulti(s) {
    readForm();
    form.cours = [...s.selectedOptions].map(o => o.value).sort();
    if (form.cours.length) form.noF = (form.noF || []).filter(x => x !== "cours");
    wait = () => form && (readForm(), redrawForm());
  }
  function fdMulti(s, k) {
    const now = [...s.selectedOptions].map(o => o.value.slice(1));
    const old = [...fdSel(k)];
    [...old.filter(v => !now.includes(v)), ...now.filter(v => !old.includes(v))].forEach(v => fdToggle(k, v));
    const t = document.createElement("template");
    t.innerHTML = fdField([k, s.getAttribute("aria-label")]);
    const f = s.parentElement.querySelector(".fdf"),
      n = t.content.querySelector(".fdf");
    f.className = n.className;
    f.querySelector(".fdcs").innerHTML = n.querySelector(".fdcs").innerHTML;
    fdFit();
    wait = () => {
      AD().persist();
      render();
    };
  }
  document.addEventListener(
    "change",
    e => {
      const s = e.target;
      if (!s.matches || !s.matches(".nts")) return;
      e.stopPropagation();
      const { nt, ntk: k } = s.dataset;
      const v = s.value;
      if (nt === "km" || nt === "st" || nt === "status") {
        ddOpen = nt;
        return nt !== "st" ? ddPick(v, false) : ddPick(v.slice(1), v === "-");
      }
      if (nt === "era") {
        /* 年代の札を押したのと同じ処理に渡す */
        const b = document.createElement("button");
        b.type = "button";
        b.hidden = true;
        b.dataset.alrecy = v;
        s.after(b);
        return b.click();
      }
      if (nt === "cour") return courMulti(s);
      if (s.multiple) return fdMulti(s, k);
      if (v === "*") fdClear(k);
      else if (!fdSel(k).includes(v.slice(1))) fdToggle(k, v.slice(1));
      AD().persist();
      render();
    },
    true,
  );
  document.addEventListener("focusout", e => e.target.matches && e.target.matches(".nts[multiple]") && setTimeout(flush, 0), true);
  /* 閉じた合図が来ない端末のために、次にほかの場所を触ったときにも反映する */
  document.addEventListener("touchend", e => wait && !e.target.closest(".nts[multiple]") && setTimeout(flush, 0), { capture: true, passive: true });
})();
