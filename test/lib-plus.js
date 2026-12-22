/* テスト環境だけで試す改修（本番の関数を上書きして試す）。見た目は lib-plus.css
   2026-12-22：UI・UX の改善案3つ
   1. 札は「例外」だけに付ける（ライブラリの「未視聴」の札をなくす・続編の「第2期」などを別の行に・PCの番組表の札は3話以上たまったらオレンジ）
   2. 作品の詳細：見た話を1行に。スマホ・iPad縦は上を作品名・ステータス・編集・✕だけにし、「〇〇で見る」と前後の移動を下に固定
   3. 作品の追加：探す → 選ぶ → 確かめて追加（細かい入力欄は「くわしく入力」を押したときだけ） */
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
    if (IS_PC() || (form && form.full && form.id === it.id)) return h;
    const t = toEl(h),
      q = s => t.content.querySelector(s);
    const main = q(".dmain.dpc"),
      row = q(".dhead .hdrow .hdrow"),
      tc = q(".dhx .dtc");
    if (!main || !row || !tc) return h;
    /* 上：作品名と✕、その下にステータスと編集 */
    const st = document.createElement("div");
    st.className = "dst2";
    st.append(...[row.querySelector(".dtop"), row.querySelector("#editItem")].filter(Boolean));
    tc.append(st);
    /* 下：見る（なければ公式サイト）・前後 */
    const bar = document.createElement("div");
    bar.className = "dbar2";
    const go = q(".dside-lk .dtb.vod") || q(".dside-lk .dtb");
    if (go) bar.append(go);
    bar.append(...row.querySelectorAll(".dnav"));
    const lk = q(".dside-lk");
    if (lk && !lk.children.length) lk.remove();
    main.classList.add("d2");
    main.append(bar);
    return t.innerHTML;
  };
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
})();
