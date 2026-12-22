/* テスト環境だけで試す改修（本番の関数を上書きして試す）。見た目は lib-plus.css
   2026-12-22：UI・UX の改善案3つ
   1. 札は「例外」だけに付ける（ライブラリの「未視聴」の札をなくす・続編の「第2期」などを別の行に・PCの番組表の札は3話以上たまったらオレンジ）
   2. 作品の詳細：見た話を1行に。スマホ・iPad縦は上をステータス・編集・✕と作品名だけにし、「〇〇で見る」と前後の移動を下に固定
   3. 作品の追加：探す → 選ぶ → 確かめて追加（細かい入力欄は「くわしく入力」を押したときだけ）
   4. スマホの番組表の色は3話以上たまった作品だけ・検索と絞り込みのボタンを分ける・話をチェックしたときの動き・詳細の画像の下の空きを詰める（CSS）・TMDBのキーは1行に */
(() => {
  const toEl = h => {
    const t = document.createElement("template");
    t.innerHTML = h;
    return t;
  };

  /* ========== 1. 札は「例外」だけに ========== */
  /* 作品名の最後の「第2期」「Season 2」など（長い題名でも切れないように、名前と分けて別の行に出す） */
  const SEASON = /^(.*?\S)[\s　]*((?:(?:TV|テレビ)?アニメ)?第[0-9０-９一二三四五六七八九十]+(?:期|シリーズ|シーズン|部|クール|章)(?:[\s　]*第[0-9０-９一二三四五六七八九十]+(?:クール|部))?|(?:The\s+)?Final\s+Season|(?:season|シーズン)\s*[0-9０-９]+(?:\s*第[0-9０-９一二三四五六七八九十]+クール)?|[0-9]+(?:st|nd|rd|th)\s+season|part\.?\s*[0-9]+|其の[一二三四五六七八九十]+|（第[0-9０-９一二三四五六七八九十]+(?:期|シリーズ|シーズン|部)）)$/i;
  const splitTtl = h =>
    h.replace(/<span class="pttl">([^<]*)<\/span>/g, (all, t) => {
      const m = SEASON.exec(t);
      return m ? `<span class="pttl phas">${m[1]}</span><span class="pttl psea">${m[2]}</span>` : all;
    });
  const setMainHtml0 = setMainHtml;
  setMainHtml = (main, html) => setMainHtml0(main, ["a", "d", "m", "s", "sr"].includes(state.mode) ? splitTtl(html) : html);

  /* PCの番組表：札は1〜2話なら白、3話以上ならオレンジ。見た所までの細い線を下に */
  const LATE = 3;
  const weekCell0 = weekCell;
  weekCell = (x, i, ...a) => {
    let h = weekCell0(x, i, ...a);
    if (nextInfo(i).back.length < LATE) h = h.replace('class="pseal k7n un"', 'class="pseal k7n"');
    const l = isReg(i) ? [] : countable(episodes(i));
    if (l.length) h = h.replace(/(<span class="pttl">[^<]*<\/span>)/, `$1<span class="k7bar" aria-hidden="true"><i style="width:${Math.round((l.filter(e => e.w).length / l.length) * 100)}%"></i></span>`);
    return h;
  };
  /* スマホの番組表：色を付けるのは3話以上たまった作品だけ */
  const wlRow0 = wlRow;
  wlRow = (x, i, ...a) => {
    const h = wlRow0(x, i, ...a);
    return nextInfo(i).back.length < LATE ? h.replace(/^(<button[^>]*class="wl-row[^"]*?) un"/, '$1"') : h;
  };
  /* 放送のない日の列は細く、その分ほかの列を広く（右に空けていた1列も使う） */
  const weekTable0 = weekTable;
  weekTable = (g, ...a) => {
    const t0 = t0Today();
    const days = g.filter(x => x.day && x.day.getTime() < t0 + 7 * 86400e3);
    const cols = days.map(x => (x.list.length ? "minmax(0,1fr)" : "76px")).join(" ");
    let h = weekTable0(g, ...a).replace('class="wk7 wk7p"', `class="wk7 wk7p" style="--wkc:${cols}"`);
    days.forEach((x, c) => !x.list.length && (h = h.replace(`class="k7h k7d${c}`, `class="k7h k7no k7d${c}`)));
    return h;
  };

  /* ========== 2. 作品の詳細 ========== */
  /* 見た話の行：放送時間はスマホでは隠す（日付は残す） */
  const epListHtml0 = epListHtml;
  epListHtml = (it, eps) => {
    const h = epListHtml0(it, eps);
    if (!h.includes('class="tl')) return h;
    const t = toEl(h);
    t.content.querySelectorAll(".tl .tlmeta>.tln+span:not([class])").forEach(s => {
      const m = /^(.*\S)\s+(\d{1,2}:\d{2})$/.exec(s.textContent);
      if (m && !s.children.length) s.innerHTML = `${esc(m[1])}<i class="tlhm"> ${m[2]}</i>`;
    });
    /* 放送前の話：日付に「放送」を付けて1行に。未定のサブタイトルは出さない */
    t.content.querySelectorAll(".tl.future:not(.next,.warn)").forEach(r => {
      r.querySelector(".tlt.tlmiss")?.remove();
      const d = r.querySelector(".tlmeta>.tln+span:not([class])");
      if (d) d.append(" 放送");
    });
    return t.innerHTML;
  };
  const renderDetail0 = renderDetail;
  renderDetail = it => {
    const h = renderDetail0(it);
    const t = toEl(h),
      q = x => t.content.querySelector(x);
    /* 編集中：「画像を変える」の下に「AniListで確認」（話数の追加は編集の話数タブにある） */
    if (form && form.full && form.id === it.id) {
      const im = q(".dedit .dimgchg");
      if (!im) return h;
      const box = document.createElement("div");
      box.className = "dchg2";
      im.replaceWith(box);
      box.append(im);
      box.insertAdjacentHTML("beforeend", `<button type="button" class="u-btn sm" data-alcheck="1">${SRC[alSrcOf(it)].name}で確認${IC_EXT}</button>`);
      return t.innerHTML;
    }
    const main = q(".dmain.dpc"),
      side = q(".dside"),
      info = q(".dinfo.dp-info");
    if (!main || !side || !info) return h;
    /* 「AniListで確認」「＋ 話数を追加」は編集画面だけに置く */
    q(".dinfo .links")?.remove();
    const sideLk = q(".dside-lk");
    if (IS_PC()) return t.innerHTML;
    /* スマホ・iPad縦：公式サイトは作品情報の下に。放送クールは曜日・時刻の横に */
    const vod = q(".dside-lk .dtb.vod");
    const lk = document.createElement("div");
    lk.className = "dlk2";
    lk.append(...[...(sideLk ? sideLk.children : [])].filter(b => b !== vod));
    if (lk.children.length) info.append(lk);
    const cour = q(".r-air .wk-cour"),
      l1 = q(".r-air .wk-l1");
    if (cour && l1) {
      const l = cour.parentElement;
      l1.append(cour);
      if (!l.children.length) l.remove();
    }
    /* 下に固定：見る・前後 */
    const bar = document.createElement("div");
    bar.className = "dbar2";
    if (vod) bar.append(vod);
    bar.append(...t.content.querySelectorAll(".dhead .dnav"));
    sideLk?.remove();
    main.classList.add("d2");
    main.append(bar);
    return t.innerHTML;
  };
  /* 編集中に「AniListで確認」で更新したら、開いている編集の欄にも入れる（あとの「保存する」で前の値に戻さない） */
  const alChkApply0 = alChkApply;
  alChkApply = async () => {
    const ed = form && form.full && alC && form.id === alC.id;
    if (!ed) return alChkApply0();
    const saveTitle0 = saveTitle;
    readForm();
    const draft = form;
    saveTitle = (id, patch, ...a) => {
      saveTitle = saveTitle0;
      const p = saveTitle0(id, patch, ...a);
      if (form === draft) {
        Object.entries(patch).forEach(([k, v]) => k in form && (form[k] = Array.isArray(v) ? [...v] : v));
        redrawForm();
      }
      return p;
    };
    try {
      await alChkApply0();
    } finally {
      saveTitle = saveTitle0;
    }
  };
  /* 下の段は、シートを指で動かしている間も画面の同じ場所に置く（シートが下がった分だけ上げる。半分より下へ引いたら一緒に下がる） */
  new MutationObserver(l => {
    const sh = l.map(m => m.target).find(e => e.matches("#layer>.sheet:not(.form)"));
    const w = sh && sh.querySelector("#sheetIn");
    if (!w) return;
    const y = parseFloat((/translateY\((-?[\d.]+)px\)/.exec(sh.style.transform) || [])[1]) || 0;
    w.style.setProperty("--by", -Math.max(0, Math.min(y, Math.round(sh.offsetHeight * 0.45))) + "px");
    w.style.setProperty("--bt", sh.style.transition.replace(/^transform\s*/, "").replace(/^none.*/, "0s") || "0s");
  }).observe($("#layer"), { attributes: true, attributeFilter: ["style"], subtree: true });
  /* 次に見る話が下の段に隠れないところまで送る */
  const setDTab0 = setDTab;
  setDTab = t => {
    setDTab0(t);
    if (t !== "ep") return;
    requestAnimationFrame(() => {
      const sh = $("#layer .sheet"),
        bar = sh && sh.querySelector(".dbar2"),
        n = bar && sh.querySelector(".dp-ep .tl.next");
      if (!n || !n.offsetParent || sh.classList.contains("ios-half")) return;
      const over = n.getBoundingClientRect().bottom + 12 - bar.getBoundingClientRect().top;
      if (over > 0) sh.scrollTop += over;
    });
  };

  /* ========== 3. 作品の追加 ========== */
  let addAll = false; // 「くわしく入力」「手で入力」を押したか（前からの入力画面を出す）
  const adding = () => form && !form.id && !form.only && !form.full;
  /* 種類の切り替え・検索に戻るだけでは「入力中」とみなさない（✕ で確認を出さない） */
  const clean = () => {
    readForm();
    form.init = JSON.stringify({ ...form, init: 0 });
  };
  const phase = () => (addAll ? "all" : alS.got ? "ok" : "find");
  const KINDS = [
    ["a", "アニメ"],
    ["d", "ドラマ"],
    ["f", "映画"],
    ["r", "バラエティ"],
  ];
  const openForm0 = openForm;
  openForm = (it, ...a) => {
    addAll = false;
    openForm0(it, ...a);
    if (!it) pcFocus($("#alQ"));
  };
  const alBoxHtml0 = alBoxHtml;
  alBoxHtml = () => {
    const h = alBoxHtml0();
    return adding() && !alS.got && h.includes('id="alQ"') ? h.replace(/placeholder="[^"]*"/, 'placeholder="作品名を入れる" aria-label="作品名"').replace(/(<\/div>)/, `$1<p class="alx-msg ad-src">${SRC[alFormSrc()].name}から探します</p>`) : h;
  };
  const formHtml0 = formHtml;
  formHtml = () => {
    const h = formHtml0();
    if (!adding()) return h;
    const p = phase(),
      mark = `<i class="adph" data-ph="${p}" hidden></i>`;
    if (p === "all") return mark + h;
    const f = form;
    if (p === "find") {
      const seg2 = `<div class="u-seg ad-kind" role="group" aria-label="種類">${KINDS.map(([k, l]) => `<button type="button" data-addk="${k}" aria-pressed="${f.k === k}" aria-selected="${f.k === k}">${l}</button>`).join("")}</div>`;
      return mark + h.replace('<div class="alx"', seg2 + '<div class="alx"').replace('<form id="titleF"', '<button type="button" class="ad-hand" data-addall>見つからないときは手で入力</button><form id="titleF"');
    }
    const row = (l, v, need) => (v || need ? `<div><dt>${l}</dt><dd${v ? "" : ' class="no"'}>${v ? esc(v) : "未入力"}</dd></div>` : "");
    const cv = f.al && f.al.cover;
    const ok = `<div class="ad-ok">
      <div class="ad-top"><span class="ad-im">${cv ? `<img src="${esc(cv)}" alt="">` : ""}</span><div><h4>${esc(f.t)}</h4><small>${esc(KM.lab(f))}</small></div></div>
      <p class="ad-l">ステータス</p>
      <div class="ad-st" role="group" aria-label="ステータス">${STATUSES.map(s => `<button type="button" data-fs="${s}" aria-pressed="${f.s === s}">${esc(stLabel(s))}</button>`).join("")}</div>
      <div class="ad-box"><dl>${row(f.media === "movie" ? "公開日" : "開始日", dtShow(f.from), 1)}${f.media === "tv" || f.media === "sp" ? row("放送局", (f.stations || []).join("・"), 1) : ""}${hasAirT(f.media) ? row(f.media === "stream" ? "配信時間" : "放送時間", f.time, 1) : ""}${row("シリーズ", f.series)}${row("配信URL", f.vurl, 1)}</dl>
      <button type="button" class="ad-more" data-addall>${f.media === "reg" ? "" : "話数・主題歌・シリーズなど、"}くわしく入力<span aria-hidden="true">›</span></button></div></div>`;
    return (
      mark +
      h.replace("<h3>作品を追加</h3>", '<button type="button" class="ad-back" data-addback aria-label="検索に戻る">‹</button><h3>作品を追加</h3>').replace('<form id="titleF"', ok + '<form id="titleF"')
    );
  };
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("[data-addk],[data-addall],[data-addback]");
    if (!b || !adding() || alS.busy) return;
    const q = $("#alQ") ? $("#alQ").value : alS.q;
    if (b.dataset.addk) {
      readForm();
      const k = b.dataset.addk;
      if (k === form.k) return;
      form.k = k;
      form.media = k === "f" ? "movie" : k === "r" ? "stream" : "tv";
      form.rel = "";
      Object.assign(alS, { q, res: null, err: "", src: "" });
      redrawForm();
      clean();
      return pcFocus($("#alQ"));
    }
    if (b.hasAttribute("data-addall")) {
      readForm();
      if (!alS.got && !form.t) form.t = q.trim();
      addAll = true;
      redrawForm();
      const sh = $("#layer .sheet");
      if (sh) sh.scrollTop = 0;
      return pcFocus($("#f-t"));
    }
    /* 検索に戻る：さっきの検索結果をそのまま出す */
    const { k, s } = form,
      keep = { q: alS.q, res: alS.res, src: alS.src };
    openForm(null);
    form.k = k;
    form.s = s;
    form.media = k === "f" ? "movie" : k === "r" ? "stream" : "tv";
    Object.assign(alS, keep);
    redrawForm();
    clean();
  });

  /* ========== 4. ライブラリ・YouTube：検索と絞り込みを別のボタンに ========== */
  let lhM = "f"; // 開いているほう（q 検索／f 絞り込み）
  const LH_BTN = /<button type="button" class="lhtog[^>]*data-lhtog="1"[\s\S]*?<\/button>/;
  const lhTopHtml0 = lhTopHtml;
  lhTopHtml = (...a) => {
    const n = FD_CATS().filter(([k]) => !FD_FIX(k) && fdSel(k).length).length,
      q = AD().q();
    const btn = (m, ic, lab, badge) => {
      const on = lhOpen && lhM === m;
      return `<button type="button" class="lhtog lhs-${m}${on ? " open" : ""}" data-lhs="${m}" aria-expanded="${on}" aria-label="${lab}" title="${lab}">${ic}<span class="lhtl">${lab}</span>${badge}</button>`;
    };
    return lhTopHtml0(...a).replace(LH_BTN, () => btn("q", ICS.q, "検索", q ? '<i class="lhs-dot" aria-label="検索中"></i>' : "") + btn("f", ICS.f, "絞り込み", n ? `<b class="lhtn">${n}</b>` : ""));
  };
  const lhPanelHtml0 = lhPanelHtml;
  lhPanelHtml = () => {
    const t = toEl(lhPanelHtml0());
    const pan = t.content.querySelector(".lhpan");
    if (lhM === "f") t.content.querySelector(".lhq")?.remove();
    else if (pan) {
      pan.querySelectorAll(".lhsec,.lhgrid").forEach(e => e.remove());
      if (!pan.children.length) pan.remove();
    }
    return t.innerHTML;
  };
  /* window で受ける（document の同じ段の処理より先に） */
  window.addEventListener(
    "click",
    e => {
      const b = e.target.closest && e.target.closest("[data-lhs]");
      if (!b) return;
      e.stopPropagation();
      e.preventDefault();
      const m = b.dataset.lhs;
      lhOpen = !(lhOpen && lhM === m);
      lhM = m;
      fd = null;
      if (lhOpen) anc = null;
      AD().persist();
      render();
      if (!lhOpen) return;
      renderSeq++;
      window.scrollTo(0, 0);
      if (m === "q") $("#" + AD().qid)?.focus({ preventScroll: true });
    },
    true,
  );

  /* ========== 話をチェックしたときの動き：丸がぽんと塗られ、「次に見る」の枠が次の話へ移る ========== */
  const toggleEp0 = toggleEp;
  toggleEp = (it, idx, val) => {
    const box = () => document.querySelector("#layer .dp-ep .tl.next .tlb");
    const was = box()?.getBoundingClientRect().top;
    toggleEp0(it, idx, val);
    if (!val || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
    document
      .querySelector(`#epr-${idx} .tld`)
      ?.animate([{ scale: ".6" }, { scale: "1.45", offset: 0.45 }, { scale: "1" }], { duration: 380, easing: "ease-out" });
    const nx = box();
    if (!nx || was == null) return;
    const d = was - nx.getBoundingClientRect().top;
    if (Math.abs(d) > 2 && Math.abs(d) < 400) nx.animate([{ translate: `0 ${d}px`, opacity: 0.4 }, { translate: "0 0", opacity: 1 }], { duration: 320, easing: "cubic-bezier(.2,.9,.3,1)" });
  };

  /* ========== 設定：TMDB のキーは入力済みなら「設定済み ›」の1行（押すと入力欄） ========== */
  let tmOpen = false;
  const settingsHtml0 = settingsHtml;
  settingsHtml = () => {
    const h = settingsHtml0();
    if (tmOpen || !master.tmdbKey || !h.includes('id="tmKey"')) return h;
    const t = toEl(h),
      r = t.content.querySelector("#tmKey").closest(".setrow");
    const b = document.createElement("button");
    b.type = "button";
    b.className = "setrow";
    b.dataset.tmopen = "1";
    b.append(...r.childNodes);
    b.querySelector("#tmKey").outerHTML = '<span class="setv">設定済み</span><svg class="setcv" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
    r.replaceWith(b);
    return t.innerHTML;
  };
  document.addEventListener("click", e => {
    if (!e.target.closest) return;
    if (e.target.closest("[data-tmopen]")) {
      tmOpen = true;
      refreshSettings();
      return $("#tmKey")?.focus();
    }
    if (e.target.closest("[data-gear],[data-nav]")) tmOpen = false;
  }, true);
  document.addEventListener("focusout", e => {
    if (e.target.id !== "tmKey" || !tmOpen) return;
    tmOpen = false;
    setTimeout(() => $("#tmKey") && refreshSettings(), 0);
  });
})();
