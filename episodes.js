/* ===================== 作品の詳細：話数タブ（視聴チェック・1話だけ編集・話数の編集・〇〇編） ===================== */
/* 長編の「〇〇編」：作品の arcs = [{name, a:最初の話, b:最後の話(なし=最後まで)}] */
let arcEdit = null, // 編集中の下書き
  arcFold = new Map(); // 編ごとの開閉を手で変えたもの（名前#最初の話 → 開いているか）
let slotEdit = null; // 放送枠の変更の編集中の下書き
const arcsOf = it => (it.arcs || []).filter(r => r && r.name && r.a != null).slice().sort((x, y) => x.a - y.a);
const arcKey = r => `${r.name}#${r.a}`;
const arcRange = r => `#${r.a}–${r.b ?? ""}`;
function arcEditHtml() {
  const row = (r, i) => `<div class="ar" data-ar="${i}">
      <input class="ar-nm" value="${esc(r.name || "")}" placeholder="編の名前" aria-label="編の名前" autocomplete="off">
      <input class="ar-a" type="number" min="0" inputmode="numeric" value="${r.a ?? ""}" placeholder="最初" aria-label="最初の話"><span>〜</span><input class="ar-b" type="number" min="0" inputmode="numeric" value="${r.b ?? ""}" placeholder="最後" aria-label="最後の話"><span>話</span>
      <button type="button" class="u-btn icon sm txt del" data-ardel="${i}" aria-label="この編を削除">✕</button></div>`;
  return `<div class="spaste arced">
    <p class="hint" style="margin:0 0 8px">話数は登録済みの番号で（最後を空けると最後まで）</p>
    <div class="arl">${arcEdit.length ? arcEdit.map(row).join("") : `<p class="empty" style="padding:10px 0;text-align:left">まだ編がありません。下のボタンで追加してください。</p>`}</div>
    <button type="button" class="u-btn sm" id="arAdd">＋ 編を追加</button>
    ${ffootHtml('id="arCancel"', 'type="button" id="arSave"', "編を保存")}</div>`;
}
function arcSync() {
  if (!arcEdit) return;
  document.querySelectorAll("[data-ar]").forEach(el => {
    const r = arcEdit[+el.dataset.ar];
    if (!r) return;
    const num = v => (v.trim() === "" ? null : Math.max(0, parseInt(v, 10) || 0));
    r.name = el.querySelector(".ar-nm").value;
    r.a = num(el.querySelector(".ar-a").value);
    r.b = num(el.querySelector(".ar-b").value);
  });
}
/* 次に見る話：放送済みで未チェックの最初の話（なければ未チェックの最初の話） */
function nextIdx(eps) {
  const a = eps.findIndex(e => !done(e) && aired(e));
  return a >= 0 ? a : eps.findIndex(e => !done(e));
}
/* 話数リストでアラートの対象になっている話：数字以外の話数で「文字で入力」なし／サブタイトルのアラートが出ている作品の空のサブタイトル */
function epWarn(it) {
  const subA = it.k === "a" && missingOf(it).some(x => x.k === "サブタイトル");
  const dc = epDateCheck(it);
  const gd = epGD(it, episodes(it));
  return (e, i) => ({ n: !epVal(e.n) && !e.sp, s: subA && subMiss(e), d: dc.eps[i] || null, gap: gd.gap.get(i) || null, dup: gd.dup.has(i) });
}
const warnAny = x => x.n || x.s || x.d || x.gap || x.dup;
/* 話ごとに入る編の番号（arcs の何番目か。どの編にも入らない話は -1）。
   総集編・特別編など数字でない話は、直前の話と同じ編に入れる（先頭なら次の話の編）。話数リストと編集で同じ振り分けにする */
function arcKeys(arcs, eps) {
  const raw = eps.map(e => {
    const n = epNum(e.n);
    return n == null ? null : arcs.findIndex(r => n >= r.a && (r.b == null || n <= r.b));
  });
  let prev = null;
  return raw.map((k, i) => {
    if (k == null) k = prev ?? raw.slice(i + 1).find(x => x != null) ?? -1;
    prev = k;
    return k;
  });
}
/* 休み・見ない話のうち、線を「見た」の色でつなぐもの（前後のいちばん近い回をどちらも見た。前に回がなければ後ろだけで決める） */
function skipThru(eps) {
  const on = new Set();
  let prev = true,
    run = [];
  eps.forEach((e, i) => {
    if (e.x) return run.push(i);
    if (prev && e.w) run.forEach(k => on.add(k));
    prev = e.w;
    run = [];
  });
  return on;
}
/* 毎週の番組の回：新しい回から。左の印で見た、右に「メモ」「休み」（休みの回は見ていない数に入れない） */
function regListHtml(it, eps) {
  if (!eps.length) return `<div class="ep-empty"><p class="ep-empty-t">記録を始める日がまだありません</p><div class="ep-empty-btns"><button type="button" class="u-btn pri" data-jump="f-from">記録を始める日を入れる</button></div></div>`;
  const today = jstDay(NOWMIN()),
    thru = skipThru(eps);
  const row = i => {
    const e = eps[i];
    const fut = !aired(e);
    const j = jst(e.t);
    const rd = jstDay(e.t) - today;
    const rel = { "-1": "昨日", 0: "今日", 1: "明日" }[rd];
    const when = `${rel ? `<b class="tlrel${rd === 0 ? " today" : ""}">${rel}</b> ` : ""}${j.md}（${j.dow}）${noTime(e, it) ? "" : " " + j.hm}`;
    const st = e.x ? (thru.has(i) ? " skip thru" : " skip") : e.w ? " seen" : fut ? " future" : " unseen";
    return `<div class="tl reg${st}" role="listitem"><button type="button" class="tlm" role="checkbox" aria-checked="${e.w}"${e.x ? " disabled" : ""} aria-label="${esc(j.md)}の回を見た" data-ep="${i}"><i class="tll" aria-hidden="true"></i><span class="tld" aria-hidden="true">${e.w && !e.x ? TL_CHK : ""}</span></button><div class="tlb" role="button" tabindex="0" data-regmemo="${i}" aria-label="${esc(j.md)}の回のメモ・休み"><span class="tlmeta"><b class="tln">${when}</b>${fut ? `<b class="epskip">放送前</b>` : ""}${e.x ? `<b class="epskip">休み</b>` : ""}</span>${e.sub ? `<span class="tlt">${esc(e.sub)}</span>` : ""}</div></div>`;
  };
  /* 年ごとの見出し（アニメの編と同じ：古い年が上、開いた直後はすべてたたむ。開閉はこの作品を開いている間だけ覚える） */
  const yNow = String(jst(NOWMIN()).y);
  const years = [];
  eps.forEach((e, i) => {
    const y = String(jst(e.t).y);
    const g = years[years.length - 1];
    if (g && g.y === y) g.l.push(i);
    else years.push({ y, l: [i] });
  });
  const html = years
    .map(g => {
      const on = g.l.filter(i => aired(eps[i]) && !eps[i].x);
      const w = on.filter(i => eps[i].w).length;
      const done = on.length > 0 && w === on.length;
      const key = "y:" + g.y;
      const open = arcFold.has(key) ? arcFold.get(key) : false;
      const rg = `${jst(eps[g.l[0]].t).md}〜${jst(eps[g.l[g.l.length - 1]].t).md}`;
      return `<button type="button" class="archd${done ? " done" : ""}${g.y === yNow ? " cur" : ""}" data-arc="${key}" aria-expanded="${open}"><span class="arcar">${FOLD_IC}</span><span class="arctx"><span class="arcnm">${g.y}年</span><span class="arcrg">${rg}</span></span><span class="arcct">${done ? "✓ " : ""}${w}/${on.length}</span></button>${open ? g.l.map(row).join("") : ""}`;
    })
    .join("");
  return `<div class="eps nosub reg" role="list">${html}</div>`;
}
function epListHtml(it, eps) {
  if (isReg(it)) return regListHtml(it, eps);
  const A = it.k === "a";
  /* 配信の単発：話数を「なし」にした作品は、そう出して取り消せるように。まだのときは「単発（話数なし）」のボタン */
  if (!eps.length && epNofOk(it))
    return nofHas(it, "eps")
      ? `<div class="ep-empty"><p class="ep-empty-t">単発の作品（話数なし）</p><div class="ep-empty-btns"><button type="button" class="u-btn" data-epnof="0">取り消す</button><button type="button" class="u-btn pri" data-epadd="1">＋ 話数を登録</button></div></div>`
      : `<div class="ep-empty"><p class="ep-empty-t">話数がまだ登録されていません</p><div class="ep-empty-btns"><button type="button" class="u-btn pri" data-epadd="1">＋ 話数を登録</button><button type="button" class="u-btn" data-epnof="1">単発（話数なし）</button></div></div>`;
  if (!eps.length)
    return A
      ? `<div class="ep-empty"><p class="ep-empty-t">話数がまだ登録されていません</p><p class="ep-empty-s">編集で各話リストを貼り付けるか、1話ずつ登録できます</p><div class="ep-empty-btns"><button type="button" class="u-btn pri" data-epadd="1">＋ 話数を登録</button></div></div>`
      : `<div class="ep-empty"><p class="ep-empty-t">話数がまだ登録されていません</p><div class="ep-empty-btns"><button type="button" class="u-btn pri" data-epadd="1">＋ 話数を登録</button></div></div>`;
  const nx = nextIdx(eps);
  const arcs = arcsOf(it);
  const warnOf = epWarn(it);
  const warnN = eps.filter((e, i) => warnAny(warnOf(e, i))).length;
  /* 総集編・特別編など数字でない話は、直前の話と同じ編に入れる（先頭なら次の話の編）。編の途中で見出しが分かれないように */
  const arcMap = new Map();
  if (arcs.length) {
    arcKeys(arcs, eps).forEach((k, i) => arcMap.set(eps[i], k));
  }
  const arcIdx = e => (arcMap.has(e) ? arcMap.get(e) : -1);
  /* 1話の行：押すと視聴チェック（見た話は番号の丸を塗る）、右端の ✎ でその話だけ編集。2行目は放送日（見た日は出さない） */
  /* 1話の行（タイムライン）：左の印を押したときだけ視聴チェック（行のほかの所では付かない）。右端の ✎ でその話だけ編集
     見た話は印を塗る・次の話は大きな輪・放送前は点線・特別話（数字以外の話数）はひし形 */
  /* 放送枠の変更（話ごと）と開始日の曜日は、行ごとに計算し直さず最初に1回だけ */
  const slotMap = epSlotMap(it, eps),
    fromDow = "日月火水木金土"[new Date(normDate(it.from || "")).getUTCDay()];
  const thru = skipThru(eps);
  const epRow = (e, i) => {
    const fut = !aired(e);
    const v = epVal(e.n);
    const nlab = v ? `${v}話` : e.n;
    /* 放送日：今日・明日・昨日は言葉で（「放送」「放送予定」は左の印の形で分かるので付けない） */
    const when = epWhen(e, it, true);
    const rd = e.t ? jstDay(e.t) - jstDay(Date.now() / 60000) : NaN;
    const rel = { "-1": "昨日", 0: "今日", 1: "明日" }[rd];
    const whenTx = e.na || !when ? "" : rel ? `<b class="tlrel${rd === 0 ? " today" : ""}">${rel}</b>${noTime(e, it) ? "" : " " + jst(e.t).hm}` : esc(when).replace(/\s+\d{1,2}:\d{2}$/, '<i class="tlhm">$&</i>');
    const st = e.x ? (thru.has(i) ? " skip thru" : " skip") : e.w ? " seen" : fut ? " future" : " unseen";
    const wn = warnOf(e, i);
    const dowLab = slotMap[i] && slotMap[i].dow >= 0 ? DOW[slotMap[i].dow] : fromDow;
    const why = wn.d ? Object.keys(wn.d).map(k => (k === "start" ? `開始日（${fmtD(normDate(it.from || ""))}）と違います` : k === "dow" ? `放送曜日（${dowLab}）と1日ずれています` : DATE_WHY[k])).join("・") : "";
    const why2 = [why, wn.dup ? "同じ話数がほかにもあります" : ""].filter(Boolean).join("・");
    const gapRow = wn.gap ? `<div class="tlgap" role="listitem"><span>⚠ ${wn.gap[0] === wn.gap[1] ? `${wn.gap[0]}話` : `${wn.gap[0]}〜${wn.gap[1]}話`}がありません</span><button type="button" class="u-btn sm tlok" data-gapadd="${wn.gap[0]}-${wn.gap[1]}">話数を追加</button><button type="button" class="u-btn sm tlok" data-gapnok="${wn.gap[0]}-${wn.gap[1]}">問題なし</button></div>` : "";
    /* 要確認は「!」だけ出し、押すと補足（理由と「問題なし」）が開く */
    const notes = [wn.n ? "数字以外の古い書き方の話数です。話数を入れ直すか「文字で入力」にしてください" : "", why2, wn.s ? "サブタイトルが未入力です" : ""].filter(Boolean);
    const ek = "e:" + i;
    const okB = wn.d && (wn.d.gap || wn.d.rev || wn.d.dow) ? `<button type="button" data-gapok="${i}">問題なし</button>` : "";
    const meta = `<span class="tlmeta"><b class="tln">${esc(nlab)}</b>${whenTx ? `<span>${whenTx}</span>` : ""}${i === nx ? `<b class="tlnx">次に見る</b>` : ""}${e.na ? `<b class="epskip">未放送</b>` : ""}${e.x ? `<b class="epskip">見ない話</b>` : ""}${notes.length ? wnMark(ek) : ""}</span>${notes.length ? wnNote(ek, `<p>${notes.map(esc).join("<br>")}${okB}</p>`) : ""}`;
    const ttl = A && e.sub ? `<span class="tlt">${esc(e.sub)}</span>` : wn.s ? `<span class="tlt tlmiss">サブタイトル未入力</span>` : A ? `<span class="tlt tlmiss">サブタイトル未定</span>` : "";
    /* 長いサブタイトル（全角で16文字ぶんより長い）：見た話は、スマホでは日付の下に出す */
    /* サブタイトルが空の話は、行を押すとその場で入力できる（askSub）。入っている話は押しても何も出ない */
    const ask = A && !(e.sub || "").trim();
    const long = A && [...(e.sub || "")].reduce((a, c) => a + (c.charCodeAt(0) < 256 ? 0.55 : 1), 0) > 16;
    return gapRow + `<div class="tl${st}${long ? " long" : ""}${i === nx ? " next" : ""}${v ? "" : " sp"}${warnAny(wn) ? " warn" : ""}" role="listitem" id="epr-${i}"><button type="button" class="tlm" role="checkbox" aria-checked="${e.w}"${e.x ? " disabled" : ""} aria-label="${esc(nlab)}${A && e.sub ? " " + esc(e.sub) : ""}を見た" data-ep="${i}"><i class="tll" aria-hidden="true"></i><span class="tld" aria-hidden="true">${e.w && !e.x ? TL_CHK : ""}</span></button><div class="tlb"${ask ? ` role="button" tabindex="0" data-epsub="${i}" aria-label="${esc(nlab)}のサブタイトルを入力"` : ""}>${meta}${ttl}</div></div>`;
  };

  /* 編がある作品：編ごとに見出しを入れ、見終わった編はたたむ（次に見る話がある編は開く） */
  let rowsHtml,
    arcBar = "";
  if (arcs.length) {
    const groups = [];
    eps.forEach((e, i) => {
      const k = arcIdx(e);
      const g = groups[groups.length - 1];
      if (g && g.k === k) g.l.push([e, i]);
      else groups.push({ k, l: [[e, i]] });
    });
    const stat = arcs.map((r, k) => {
      const l = eps.filter(e => arcIdx(e) === k);
      return { w: countable(l).filter(e => e.w).length, n: countable(l).length, all: watchable(l).every(e => e.w) };
    });
    const curK = nx >= 0 ? arcIdx(eps[nx]) : -1;
    rowsHtml = groups
      .map(g => {
        if (g.k < 0) return g.l.map(([e, i]) => epRow(e, i)).join("");
        const r = arcs[g.k],
          st = stat[g.k],
          done = st.n > 0 && st.w === st.n && st.all,
          key = arcKey(r);
        /* 開いた直後はすべての編をたたむ（見出しを押すと開く。開いた状態はこの作品を開いている間だけ覚える） */
        const open = arcFold.has(key) ? arcFold.get(key) : false;
        return `<button type="button" class="archd${done ? " done" : ""}${g.k === curK ? " cur" : ""}" data-arc="${esc(key)}" id="arc-${g.k}" aria-expanded="${open}"><span class="arcar">${FOLD_IC}</span><span class="arctx"><span class="arcnm">${esc(r.name)}</span><span class="arcrg">${arcRange(r)}</span></span><span class="arcct">${done ? "✓ " : ""}${st.w}/${st.n}</span></button>${open ? g.l.map(([e, i]) => epRow(e, i)).join("") : ""}`;
      })
      .join("");
    arcBar = `<div class="arcbar"><select id="arcJump" aria-label="編へ移動">${arcs.map((r, k) => `<option value="${k}" ${k === curK ? "selected" : ""}>${esc(r.name)}　${arcRange(r)}　${stat[k].w}/${stat[k].n}</option>`).join("")}</select></div>`;
  } else rowsHtml = eps.map(epRow).join("");
  return `${warnN ? `<button type="button" class="epwarn" id="epWarnGo">⚠ 要確認 ${warnN}話<span>押すと最初の話へ</span></button>` : ""}${arcBar}<div class="eps${A ? "" : " nosub"}" role="list">${rowsHtml}</div>`;
}
/* 年なしの日付を入れたときに使う年：直前の話の日付（1話目は作品の開始日） */
function epRef(it, list, i) {
  for (let k = i - 1; k >= 0; k--) {
    const j = list[k] && jst(list[k].t);
    if (j) return j.day;
  }
  return normDate(it.from || "") || (yearOf(it) ? `${yearOf(it)}-01-01` : "");
}
const TL_CHK = `<svg width="10" height="10" viewBox="0 0 12 12"><path d="M2.5 6.2l2.3 2.3 4.7-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path></svg>`;
/* 話数の入力欄：1つの文字の欄。数字（「3」「第3話」など）なら「3話」、それ以外（SP・総集編など）は書いたとおりの名前にする（parseEpIn）
   数字でも名前でも登録されていない古い書き方の話数は赤枠（そのまま保存すると、書いてあるとおりの名前になる） */
function epNumInput(cls, n, sp) {
  const v = epVal(n);
  const bad = !v && !sp;
  return `<input class="${cls}${bad ? " epbad" : ""}" type="text" value="${esc(v && !sp ? v : n)}" data-orig="${esc(n)}" placeholder="話数" aria-label="話数（数字か、SP・総集編などの名前）" autocomplete="off" autocapitalize="off" spellcheck="false"${bad ? ' title="数字以外の古い書き方の話数です。数字か名前を入れ直してください"' : ""}>`;
}
let erArcFold = new Map(); // 話数の編集：編ごとに見出しをたたんだ状態（編のキー → たたんでいるか。無い編は「見終わった編か」で決める）
function epEditorHtml(it) {
  const l = epEdit.list;
  const A = it.k === "a";
  const gd = epGD(it, l);
  const n = l.length;
  /* 上の段は「編を編集」「放送枠」（登録の数）「貼り付け」だけ。並べ替え・連番・ずらすなどは使う場面にだけ出す（ER）。
     貼り付けは全体の編集中だけ（右端） */
  const ns = slotsOf(it).length;
  const top = `<div class="edacts">
    <button type="button" class="u-btn sm edact" id="erArc">編を${arcsOf(it).length ? "編集" : "追加"}</button>
    <button type="button" class="u-btn sm edact" id="erSlot">放送枠${ns ? ` <small>${ns}</small>` : ""}</button>${form && form.full && A ? `<button type="button" class="u-btn sm edact edpaste" id="spOpen">${PASTE_IC}<span>貼り付け</span></button>` : ""}
  </div>`;
  const rowArr = n
    ? l
        .map((e, i) => {
          const j = jst(e.t);
          /* 話数の抜け・重複（抜けた場所に行を入れる。重複した話は赤枠） */
          const g = gd.gap.get(i);
          const gapRow = g ? `<div class="ergap"><span>⚠ ${g[0] === g[1] ? `${g[0]}話` : `${g[0]}〜${g[1]}話`}がありません</span><button type="button" data-ergap="${g[0]}-${g[1]}">追加</button></div>` : "";
          return (
            gapRow +
            `<div class="er${e.moved ? " moved" : ""}${gd.dup.has(i) ? " dup" : ""}" data-er="${i}" data-sortrow>${GRIP("ep")}${epNumInput("er-n", e.n, e.sp)}${A ? `<input class="er-s" value="${esc(e.sub)}" placeholder="サブタイトル" aria-label="サブタイトル" autocomplete="off">` : ""}${e.na ? `<span class="er-na">未放送</span>` : `<input class="er-d dtx" type="text" inputmode="numeric" autocomplete="off" placeholder="2018/08/25" data-ref="${epRef(it, l, i)}" value="${j ? dtShow(j.day) : ""}" aria-label="放送日（例：2018/08/25）">`}<button type="button" class="u-btn icon sm txt del" data-erdel="${i}" aria-label="${esc(e.n)}を削除">✕</button>${gd.dup.has(i) ? `<span class="erwhy">⚠ 同じ話数がほかにもあります</span>` : ""}</div>`
          );
        })
    : null;
  /* 編がある作品は、編集でも編ごとに見出しを入れる（見終わった編は最初たたむ。見出しを押すと開閉できる） */
  let rows;
  if (!n) rows = `<p class="empty" style="padding:14px">話がありません。${A ? "各話リストを貼り付けるか、" : ""}下の「話を追加」で追加してください。</p>`;
  else if (!arcsOf(it).length) rows = `<div class="epgrp">${rowArr.join("")}</div>`;
  else {
    const arcs = arcsOf(it);
    /* 数字でない話は直前の話と同じ編（先頭なら次の話の編）。話数リストと同じ振り分け */
    const keys = arcKeys(arcs, l);
    const parts = [];
    l.forEach((e, i) => {
      const g = parts[parts.length - 1];
      if (g && g.k === keys[i]) g.idx.push(i);
      else parts.push({ k: keys[i], idx: [i] });
    });
    rows = parts
      .map(g => {
        /* 行は編ごとにひとまとめの箱に入れる（ドラッグの並び替えは同じ親の中でだけ動くので、編を超えて動かせなくなる） */
        const grp = `<div class="epgrp">${g.idx.map(i => rowArr[i]).join("")}</div>`;
        if (g.k < 0) return grp;
        const r = arcs[g.k],
          key = arcKey(r),
          gl = g.idx.map(i => l[i]),
          wn = countable(gl).length,
          ww = countable(gl).filter(e => e.w).length,
          done = wn > 0 && ww === wn && watchable(gl).every(e => e.w),
          folded = erArcFold.has(key) ? erArcFold.get(key) : done;
        const hd = `<button type="button" class="archd${done ? " done" : ""}" data-erarc="${esc(key)}" data-erfold="${folded ? 1 : 0}" aria-expanded="${!folded}"><span class="arcar">${FOLD_IC}</span><span class="arctx"><span class="arcnm">${esc(r.name)}</span><span class="arcrg">${arcRange(r)}</span></span><span class="arcct">${done ? "✓ " : ""}${ww}/${wn}</span></button>`;
        return hd + (folded ? "" : grp);
      })
      .join("");
  }
  return ER.dress(
    "e",
    it,
    l,
    `${top}<div class="eped${A ? "" : " nosub"}">${rows}</div>
    <div class="edaddb"><span class="edt-in"><input id="erAddN" type="number" min="1" max="200" value="1" inputmode="numeric" aria-label="追加する話数"><span>話</span></span><button type="button" class="u-btn edaddbtn" id="erAddGo">話を追加</button></div>
    ${form && form.full ? "" : ffootHtml('id="erCancel"', 'type="button" id="erSave"', "話数を保存")}`,
  ).innerHTML;
}
/* undo＝通知に「元に戻す」を付けるときの戻し方 */
function epsChanged(it, msg, undo) {
  render();
  if (openId === it.id && !epEdit) refreshSheet();
  if (msg) undo ? toastUndo(msg, undo) : toast(msg);
}
/* 話数リストをまるごと保存（話数・サブタイトルの編集など） */
async function saveEps(it, list, msg, undo) {
  /* リストをまとめて保存するので、最新のデータが届くまでは保存しない（古い話数で上書きしないため） */
  if (syncBlock()) {
    if (openId === it.id && !epEdit) refreshSheet();
    return;
  }
  const before = ER.sug(it, episodes(it));
  fillEpTime(it, list);
  msg = applyAutoStatus(it, list, msg);
  const p = progDoc(list);
  prog[it.id] = p;
  epsChanged(it, msg, undo);
  /* 曜日が途中から変わったのに放送枠がないときは、知らせに「放送枠に登録」 */
  const sg = ER.sug(it, list);
  if (sg && !(before && before.a === sg.a && before.dow === sg.dow)) setTimeout(() => ER.slotToast(it, sg), 600);
  try {
    await saveDoc("progress", it.id, p);
  } catch (e) {
    fail(e);
  }
}
/* 「見た」の印だけを話ごとに保存（idxs＝変えた話の番号）。ほかの端末で同時にチェックしても消し合わない */
async function saveWatch(it, list, idxs, msg, noAuto, undo) {
  const p = prog[it.id];
  /* 前の形のままの作品は、まとめて保存して今の形にする */
  if (!hasWMap(p) || !db) return saveEps(it, list, msg, undo);
  const ks = epKeys(list),
    patch = {};
  idxs.forEach(i => (patch[ks[i]] = list[i].w ? list[i].wt || 1 : null));
  if (!Object.keys(patch).length) return;
  msg = noAuto ? msg : applyAutoStatus(it, list, msg);
  const at = Date.now();
  prog[it.id] = { ...p, w: { ...p.w, ...patch }, _at: at };
  lastAt = at;
  epsChanged(it, msg, undo);
  try {
    await db.doc(`progress/${it.id}`).update({ w: patch, _at: at });
  } catch (e) {
    fail(e);
  }
}
/* 見た印を付けたときの動き：丸がぽんと塗られ、「次に見る」の枠が前の場所（was）から次の話へ移る */
const nextBox = () => document.querySelector("#layer .dp-ep .tl.next .tlb");
function watchAnim(idx, was) {
  if (matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  document.querySelector(`#epr-${idx} .tld`)?.animate([{ scale: ".6" }, { scale: "1.45", offset: 0.45 }, { scale: "1" }], { duration: 380, easing: "ease-out" });
  const nx = nextBox();
  if (!nx || was == null) return;
  const d = was - nx.getBoundingClientRect().top;
  if (Math.abs(d) > 2 && Math.abs(d) < 400) nx.animate([{ translate: `0 ${d}px`, opacity: 0.4 }, { translate: "0 0", opacity: 1 }], { duration: 320, easing: "cubic-bezier(.2,.9,.3,1)" });
}
function toggleEp(it, idx, val) {
  const l = episodes(it);
  if (!l[idx]) return;
  l[idx].w = val;
  l[idx].wt = val ? Date.now() : 0;
  const lab = epVal(l[idx].n) ? `${epVal(l[idx].n)}話` : l[idx].n;
  const was = nextBox()?.getBoundingClientRect().top;
  saveWatch(it, l, [idx], `${lab}を${val ? "視聴済み" : "未視聴"}にしました`);
  if (val) watchAnim(idx, was);
  if (val) askSub(it, idx);
}
/* サブタイトルが空の話を視聴済みにしたら、その場で入力できる小さな画面を出す（アニメのみ） */
let subAsk = null;
function askSub(it, idx, reg) {
  const e = episodes(it)[idx];
  if (!e || (!reg && (it.k !== "a" || (e.sub || "").trim()))) return;
  subAsk = { id: it.id, idx };
  let box = $("#subPop");
  if (!box) {
    box = document.createElement("div");
    box.id = "subPop";
    document.body.appendChild(box);
  }
  /* 閉じるのは右上の ✕・外側・Esc（「あとで」は持たない）。ボタン・欄はアプリ共通の部品（.u-btn・.u-input）のまま */
  box.innerHTML = `<div class="spop-scrim" data-spopx></div><div class="spop" role="dialog" aria-modal="true" aria-label="${reg ? "メモ" : "サブタイトルを入力"}">
    <div class="spop-hd"><p class="spop-h"><small>${esc(it.t)}</small><b>${esc(e.n)}</b>${reg ? "の回のメモ" : "のサブタイトル"}</p><button type="button" class="u-btn icon close" data-spopx aria-label="閉じる">✕</button></div>
    <input id="spopIn" class="u-input" autocomplete="off" enterkeyhint="done" placeholder="${reg ? "ゲスト・企画など" : "サブタイトルを入力"}" aria-label="${reg ? "メモ" : "サブタイトル"}" value="${reg ? esc(e.sub || "") : ""}">
    <div class="spop-f">${reg ? `<button type="button" class="u-btn txt" data-spopskip>${e.x ? "休みを外す" : "休みにする"}</button>` : ""}<button type="button" class="u-btn pri" data-spopok>保存</button></div></div>`;
  if (!TOUCH) setTimeout(() => $("#spopIn")?.focus({ preventScroll: true }), 30);
}
function closeSub() {
  subAsk = null;
  const b = $("#subPop");
  if (b) b.innerHTML = "";
}
function saveSub() {
  if (!subAsk) return;
  const v = ($("#spopIn")?.value || "").trim();
  const it = items.find(x => x.id === subAsk.id);
  const idx = subAsk.idx;
  closeSub();
  if (!it) return;
  const reg = isReg(it);
  if (!v && !reg) return;
  const l = episodes(it);
  if (!l[idx] || l[idx].sub === v) return;
  l[idx].sub = v;
  saveEps(it, l, reg ? (v ? "メモを保存しました" : "メモを消しました") : "サブタイトルを保存しました");
}
/* 毎週の番組：メモの小窓の「休みにする／休みを外す」（打ったメモも一緒に残す） */
function regSkipSub() {
  if (!subAsk) return;
  const v = ($("#spopIn")?.value || "").trim();
  const it = items.find(x => x.id === subAsk.id);
  const idx = subAsk.idx;
  closeSub();
  const l = it && episodes(it);
  const e = l && l[idx];
  if (!e) return;
  e.sub = v;
  e.x = !e.x;
  if (e.x) e.w = false;
  saveEps(it, l, `${e.n}の回を${e.x ? "休みにしました" : "休みから外しました"}`);
}
function nextEp(it, list) {
  /* 「話を追加」で一挙のときは、前の話と同じ日付（貼り付け・抜けた話の追加は毎週のまま） */
  const last0 = list[list.length - 1];
  if (ER.adding && last0 && last0.t && ER.modeOf(it) === "b") return { ...nextEpW(it, list), t: last0.t, nt: !!last0.nt };
  return nextEpW(it, list);
}
function nextEpW(it, list) {
  const last = list[list.length - 1];
  const n = last ? epNum(last.n) : null;
  const ova = mediaOf(it).media === "ova";
  const t = last ? (last.t && !ova ? last.t + WEEK : 0) : it.from ? dayTimeToT(it.from, it.time) : 0;
  return { n: `${n != null ? Math.floor(n) + 1 : list.length + 1}話`, sub: "", t, w: false, nt: last ? !!last.nt : !hasTime(it) };
}
/* 末尾に足した話の編がたたまれていたら開いておく（足した行が見えるように） */
function erOpenLastArc(it) {
  const l = epEdit.list,
    e = l[l.length - 1];
  if (!e) return;
  const nn = epNum(e.n);
  const r = nn == null ? null : arcsOf(it).find(r => nn >= r.a && (r.b == null || nn <= r.b));
  if (r) erArcFold.set(arcKey(r), false);
}
/* 放送枠の変更：日付の並びから「ここから曜日が変わった」候補を1つ見つける（曜日が一貫して変わっているときだけ） */
function slotSuggest(it) {
  const l = episodes(it);
  const f = normDate(it.from || "");
  if (!f) return null;
  const fd = (dayNo(f) + 4) % 7;
  const ds = l.map(e => (e.t ? (dayNo(jst(e.t).day) + 4) % 7 : null));
  const i0 = ds.findIndex(d => d != null && d !== fd);
  if (i0 < 0) return null;
  const w1 = ds[i0];
  for (let i = i0; i < ds.length; i++) if (ds[i] != null && ds[i] !== w1) return null;
  const a = epNum(l[i0].n);
  if (a == null) return null;
  const j = jst(l[i0].t);
  return { a, dow: (w1 + 6) % 7, time: j && !l[i0].nt ? j.hm : "" };
}
/* 放送枠の編集：「◯話から」ではなく「変わった日から」を日付で入れる（保存は slotAOf で話の番号 a に。入れた日付も d に残す） */
let slotIt = null; // 放送枠を編集している作品
const slotList = it => (epEdit && epEdit.list) || episodes(it); // 今の話の並び（話数の編集中は編集中のもの）
function slotEditHtml(it) {
  slotIt = it;
  const l = slotList(it);
  const sug = !slotsOf(it).length && !slotEdit.some(r => r.a != null) ? slotSuggest(it) : null;
  const sd = sug && slotDayOf(l, sug.a);
  const dv = r => (r.a != null && slotDayOf(l, r.a)) || r.d || "";
  const row = (r, i) => `<div class="slr" data-sl="${i}">
      <span class="sl-dw"><input class="sl-d" type="date" value="${esc(dv(r))}" aria-label="変わった日"><span>から</span></span>
      <select class="sl-dow" aria-label="放送曜日"><option value="-1"${r.dow == null || r.dow < 0 ? " selected" : ""}>曜日は同じ</option>${DOW.map((d, k) => `<option value="${k}"${r.dow === k ? " selected" : ""}>${d}曜</option>`).join("")}</select>
      <input class="sl-time" type="text" inputmode="numeric" autocomplete="off" value="${esc(r.time || "")}" placeholder="時刻は同じ" aria-label="放送時刻（例：23:00）">
      <button type="button" class="u-btn icon sm txt del" data-sldel="${i}" aria-label="この変更を削除">✕</button></div>`;
  return `<div class="spaste arced sled">
    <p class="hint" style="margin:0 0 8px">途中で放送の曜日・時間が変わった作品に。変わった日から後の話の枠を変えます（曜日チェックと、時刻の自動入力に使います）。</p>
    ${sug ? `<div class="slsug"><p>日付を見ると、<b>${sd ? mdShow(sd) : `${sug.a}話`}から${DOW[sug.dow]}曜</b>に変わっているようです。</p><button type="button" class="u-btn sm" id="slotSugGo">この内容で入れる</button></div>` : ""}
    <div class="sll">${slotEdit.length ? slotEdit.map(row).join("") : `<p class="empty" style="padding:10px 0;text-align:left">まだ変更がありません。下のボタンで追加してください。</p>`}</div>
    <button type="button" class="u-btn sm" id="slotAdd">＋ 枠の変更を追加</button>
    ${ffootHtml('id="slotCancel"', 'type="button" id="slotSave"', "放送枠を保存")}</div>`;
}
function slotSync() {
  if (!slotEdit) return;
  const it = slotIt;
  document.querySelectorAll("[data-sl]").forEach(el => {
    const r = slotEdit[+el.dataset.sl];
    if (!r) return;
    r.d = el.querySelector(".sl-d").value;
    r.a = it ? slotAOf(it, slotList(it), r.d) : null;
    r.dow = +el.querySelector(".sl-dow").value;
    r.time = el.querySelector(".sl-time").value.trim();
  });
}
/* 放送枠の変更の編集中 */
const SLOT_ACTIONS = [
  [
    "#slotCancel",
    () => {
      slotEdit = null;
      refreshSheet();
    },
  ],
  [
    "#slotAdd",
    () => {
      slotSync();
      slotEdit.push({ a: null, dow: -1, time: "" });
      refreshSheet();
    },
  ],
  [
    "[data-sldel]",
    el => {
      slotSync();
      slotEdit.splice(+el.dataset.sldel, 1);
      refreshSheet();
    },
  ],
  [
    "#slotSugGo",
    (el, it) => {
      const sug = slotSuggest(it);
      if (!sug) return;
      slotEdit = [sug];
      refreshSheet();
    },
  ],
  [
    "#slotSave",
    (el, it) => {
      slotSync();
      if (slotEdit.some(r => !r.d && (r.dow >= 0 || r.time))) return toast("変わった日を入れてください");
      const l = slotEdit.filter(r => r.a != null || r.dow >= 0 || r.time);
      if (l.some(r => r.a == null)) return toast("変わった日を入れてください");
      if (l.some(r => r.dow < 0 && !r.time)) return toast("曜日か時刻のどちらかは変えてください");
      for (const r of l) {
        if (!r.time) continue;
        const hm = normHM(r.time);
        if (hm === null) return toast("時刻は 23:00 のように入力してください");
        r.time = hm;
      }
      l.sort((x, y) => x.a - y.a);
      const ded = [];
      for (const r of l) {
        if (ded.length && ded[ded.length - 1].a === r.a) ded[ded.length - 1] = r;
        else ded.push(r);
      }
      slotEdit = null;
      saveTitle(it.id, { slots: ded }, ded.length ? "放送枠の変更を保存しました" : "放送枠の変更を消しました");
      if (epEdit) refreshSheet();
    },
  ],
];
/* 編の編集中 */
const ARC_ACTIONS = [
  [
    "#arCancel",
    () => {
      arcEdit = null;
      refreshSheet();
    },
  ],
  [
    "#arAdd",
    () => {
      arcSync();
      const last = arcEdit[arcEdit.length - 1];
      arcEdit.push({ name: "", a: last ? (last.b != null ? last.b + 1 : null) : 1, b: null });
      refreshSheet();
      const ins = document.querySelectorAll(".ar-nm");
      pcFocus(ins[ins.length - 1]);
    },
  ],
  [
    "[data-ardel]",
    el => {
      arcSync();
      arcEdit.splice(+el.dataset.ardel, 1);
      refreshSheet();
    },
  ],
  [
    "#arSave",
    (el, it) => {
      arcSync();
      const l = arcEdit.map(r => ({ name: (r.name || "").trim(), a: r.a, b: r.b })).filter(r => r.name || r.a != null || r.b != null);
      if (l.some(r => !r.name || r.a == null)) return toast("編の名前と最初の話を入れてください");
      if (l.some(r => r.b != null && r.b < r.a)) return toast("最後の話が最初の話より前になっている編があります");
      l.sort((x, y) => x.a - y.a);
      arcEdit = null;
      saveTitle(it.id, { arcs: l }, l.length ? "編を保存しました" : "編を消しました");
      if (epEdit) refreshSheet();
    },
  ],
];
/* 話数の編集中 */
const EPEDIT_ACTIONS = [
  /* 編・放送枠の編集：下書き（epEdit）は残したまま開き、閉じると話数の編集に戻る */
  [
    "#erArc",
    (el, it) => {
      arcEdit = arcsOf(it).map(r => ({ ...r }));
      if (!arcEdit.length) arcEdit.push({ name: "", a: 1, b: null });
      refreshSheet();
    },
  ],
  ["#erSlot", (el, it) => ER.openSlot(it)],
  /* まとめてチェック（下書きに付ける。保存は「話数を保存」） */
  [
    "#erCancel",
    () => {
      epEdit = null;
      subPaste = null;
      refreshSheet();
    },
  ],
  [
    "#erSave",
    (el, it) => {
      if (syncBlock()) return;
      const l = epEdit.list.map(({ moved, ...x }) => x);
      epEdit = null;
      saveEps(it, l, "話数を保存しました");
    },
  ],
  /* 一番下の話数の下にも「＋ 1話追加」（長いリストで下まで来たとき、その場で足せるように。足したら新しい行が見える位置まで寄せる） */
  [
    "#erAddGo",
    (el, it) => {
      const cnt = Math.min(200, Math.max(1, +($("#erAddN") || {}).value || 1));
      for (let k = 0; k < cnt; k++) epEdit.list.push(nextEp(it, epEdit.list));
      erOpenLastArc(it);
      refreshEditor(true);
      scrollInSheet(document.querySelector(`#epArea .er[data-er="${epEdit.list.length - 1}"]`), { block: "nearest" });
    },
  ],
  /* 編集画面：抜けている話数を、抜けた場所に足す（保存するまで反映しない） */
  [
    "[data-ergap]",
    (el, it) => {
      const [a, b] = el.dataset.ergap.split("-").map(Number);
      gapFill(it, epEdit.list, a, b);
      refreshEditor();
    },
  ],
  /* 編の見出し：その編をたたむ／開く */
  [
    "[data-erarc]",
    el => {
      erArcFold.set(el.dataset.erarc, el.dataset.erfold !== "1");
      refreshEditor();
    },
  ],
  [
    "[data-erdel]",
    el => {
      epEdit.list.splice(+el.dataset.erdel, 1);
      refreshEditor();
    },
  ],
];
/* 抜けている話数（a〜b話）を、抜けた場所（b+1話の前）に足す。日付は前の話の1週間おき（前の話に日付がなければ空） */
function gapFill(it, list, a, b) {
  const nums = list.map(e => (e.sp ? null : epNum(e.n)));
  let at = nums.findIndex(n => n != null && n > b);
  if (at < 0) at = list.length;
  const prev = list.slice(0, at).filter(e => e.t).pop() || null;
  const add = [];
  for (let k = a; k <= b; k++) {
    const base = add.length ? add[add.length - 1] : prev;
    const e = { ...nextEp(it, base ? [base] : []), n: `${k}話` };
    if (!base || !base.t) e.t = 0;
    add.push(e);
  }
  list.splice(at, 0, ...add);
  return add.length;
}
/* 話数の編集：⠿で1話ずつ並び替え（しくみは core.js の GRIP） */
SORT_DONE.ep = (box, rows) => {
  if (!epEdit) return;
  const l = epEdit.list;
  /* たたんだ編の行は画面に出ていないので、動かした行が元あった場所同士だけで並べ替える（出ていない行はそのまま残る） */
  const items = rows.map(r => l[+r.dataset.er]).filter(Boolean);
  const pos = rows
    .map(r => +r.dataset.er)
    .filter(i => l[i])
    .sort((a, b) => a - b);
  const nl = l.slice();
  pos.forEach((p, j) => (nl[p] = items[j]));
  epEdit.list = nl;
  refreshEditor();
};
/* ---------- 話数の編集をシンプルに：便利な操作は使う場面にだけ出す（ER） ----------
   ・日付を直した直後：その行の下に「後のN話も [1週間ずらす] [同じ日にする]」。話数を直した直後：「[連番にする]」。ほかを押すと消える・押したら「元に戻す」
   ・番号順になっていないときだけ上に「番号順になっていません [並べ替え]」、曜日のずれが続くときは「11/5から水曜になっています [放送枠に登録]」
   ・追加の段に「毎週｜一挙」（一挙は前の話と同じ日付。配信の作品は一挙から）。日付の横に曜日
   ・作品の登録（formEpsHtml）も同じ。話がないときは「話数を作る」 */
const ER = {
  hint: null, // {c:"e"（話数の編集）|"f"（登録・全体編集の話数タブ）, i, k:"d"|"n"}
  mode: {}, // 作品ごと：追加の日付 w 毎週 / b 一挙
  adding: false,
  ctx(c) {
    if (c === "e") {
      const it = items.find(x => x.id === openId);
      return epEdit && it ? { c, it, l: epEdit.list, set: l => (epEdit.list = l), draw: () => refreshEditor(), row: i => `.er[data-er="${i}"]`, mv: true } : null;
    }
    return form && form.eps ? { c, it: form, l: form.eps, set: l => ((form.eps = l), (form.epsDirty = true)), draw: () => redrawForm(), row: i => `.fer[data-fer="${i}"]` } : null;
  },
  key: it => it.id || "new",
  modeOf: it => ER.mode[ER.key(it)] || (mediaOf(it).media === "stream" ? "b" : "w"),
  segHtml: it => `<div class="u-seg ermode" role="group" aria-label="追加する話の日付">${[["w", "毎週"], ["b", "一挙"]].map(([v, l]) => `<button type="button" data-ermode="${v}" aria-pressed="${ER.modeOf(it) === v}">${l}</button>`).join("")}</div>`,
  dow: t => "日月火水木金土"[new Date(jst(t).day.slice(0, 10)).getUTCDay()],
  isNum: e => !e.sp && Number.isInteger(epNum(e.n)),
  /* 話数を直したあと：後の数字の話を続きの番号に（直した話が数字でなければ、その前の数字の話から） */
  renum(l, i) {
    let base = 0;
    for (let k = i; k >= 0; k--)
      if (ER.isNum(l[k])) {
        base = epNum(l[k].n);
        break;
      }
    const out = [];
    for (let k = i + 1; k < l.length; k++) {
      if (!ER.isNum(l[k])) continue;
      base += 1;
      if (epNum(l[k].n) !== base) out.push([k, base]);
    }
    return out;
  },
  /* 放送枠の候補：編集中の話の並び（l）で、曜日が途中から変わってそのまま続いているところ（登録済みの放送枠の曜日と比べる。登録済みと同じなら出さない） */
  sug(it, l) {
    const f = normDate(it.from || "");
    if (!f || !l.length || noSched(mediaOf(it).media)) return null;
    const md = d => (dayNo(d) + 3) % 7; // 月＝0
    const sm = epSlotMap(it, l);
    const exp = l.map((e, i) => (sm[i] && sm[i].dow >= 0 ? sm[i].dow : null));
    let base = md(f);
    const ds = l.map(e => (e.t && !e.na ? md(jst(e.t).day) : null));
    let i0 = -1;
    for (let i = 0; i < l.length; i++) {
      if (exp[i] != null) base = exp[i];
      if (ds[i] != null && ds[i] !== base) {
        i0 = i;
        break;
      }
    }
    if (i0 < 0) return null;
    const w = ds[i0];
    for (let i = i0; i < l.length; i++) if (ds[i] != null && ds[i] !== w) return null;
    const a = epNum(l[i0].n);
    if (a == null) return null;
    const j = jst(l[i0].t);
    const tm = j && !l[i0].nt ? j.hm : "";
    return { a, d: j ? j.day : "", dow: w, time: mins(tm) === mins(it.time) ? "" : tm };
  },
  sugTx: s => `${s.d ? mdShow(s.d) : `${s.a}話`}から${DOW[s.dow]}曜${s.time ? ` ${s.time}` : ""}`,
  /* 放送枠の編集を、候補を入れて開く */
  openSlot(it, s) {
    slotEdit = slotsOf(it).map(r => ({ ...r }));
    if (s && !slotEdit.some(r => r.a === s.a)) slotEdit.push({ a: s.a, d: s.d, dow: s.dow, time: s.time });
    if (!slotEdit.length) slotEdit.push({ a: null, dow: -1, time: "" });
    refreshSheet();
  },
  later: (l, i) => l.slice(i + 1).filter(e => !e.na).length,
  hintHtml(x, l) {
    const close = `<button type="button" class="u-btn icon sm txt" data-erh="x" aria-label="閉じる">✕</button>`;
    if (x.k === "d") {
      const n = ER.later(l, x.i);
      return n && l[x.i] && l[x.i].t ? `<div class="erhint"><span>↳ 後の${n}話も</span><button type="button" class="u-btn sm" data-erh="wk">1週間ずらす</button><button type="button" class="u-btn sm" data-erh="same">同じ日にする</button>${close}</div>` : "";
    }
    const r = ER.renum(l, x.i);
    return r.length ? `<div class="erhint"><span>↳ 後の話を連番に（${r[0][1]}話〜）</span><button type="button" class="u-btn sm" data-erh="seq">連番にする</button>${close}</div>` : "";
  },
  notes(c, it, l) {
    const o = [];
    if (l.length > 1 && epSorted(l).some((e, k) => e !== l[k])) o.push(`<div class="ernote"><span>⚠ 番号順になっていません</span><button type="button" class="u-btn sm" data-erh="sort">並べ替え</button></div>`);
    if (c === "e") {
      const s = ER.sug(it, l);
      if (s) o.push(`<div class="ernote"><span>⚠ ${ER.sugTx(s)}になっています</span><button type="button" class="u-btn sm" data-erh="slot">放送枠に登録</button></div>`);
    }
    return o.join("");
  },
  /* 描いた HTML に、曜日・直した直後の補助・上の注意・毎週｜一挙を入れる */
  dress(c, it, l, h) {
    const t = document.createElement("template");
    t.innerHTML = h;
    const d = t.content;
    const rs = c === "e" ? "[data-er]" : "[data-fer]",
      ds = c === "e" ? ".er-d" : ".fer-d";
    d.querySelectorAll(rs).forEach(r => {
      const e = l[+(r.dataset.er ?? r.dataset.fer)];
      const di = r.querySelector(ds);
      if (di) di.insertAdjacentHTML("afterend", `<span class="er-dow" aria-hidden="true">${e && e.t ? ER.dow(e.t) : ""}</span>`);
    });
    if (ER.hint && ER.hint.c === c) d.querySelector(c === "e" ? `[data-er="${ER.hint.i}"]` : `[data-fer="${ER.hint.i}"]`)?.insertAdjacentHTML("afterend", ER.hintHtml(ER.hint, l));
    const nt = ER.notes(c, it, l);
    if (nt) d.querySelector(c === "e" ? ".eped" : ".fep-rows")?.insertAdjacentHTML("beforebegin", `<div class="ernotes">${nt}</div>`);
    d.querySelector(c === "e" ? ".edaddb .edt-in" : ".fep-add .edt-in")?.insertAdjacentHTML("afterend", ER.segHtml(it));
    return t;
  },
  /* 補助のボタン */
  act(a) {
    const x = ER.hint;
    const c = ER.ctx(a === "sort" || a === "slot" ? (epEdit ? "e" : "f") : x && x.c);
    if (!c) return;
    if (c.c === "f") readForm();
    const l = c.l;
    const snap = l.map(e => ({ ...e }));
    const undo = () => {
      const cc = ER.ctx(c.c);
      if (!cc) return;
      cc.set(snap.map(e => ({ ...e })));
      cc.draw();
    };
    ER.hint = null;
    if (a === "x") return c.draw();
    if (a === "slot") return ER.openSlot(c.it, ER.sug(c.it, l));
    if (a === "sort") {
      c.set(epSorted(l));
      c.draw();
      return toastUndo("番号順に並べ替えました", undo);
    }
    const i = x.i,
      f = l[i];
    let msg = "";
    if (a === "seq") {
      const r = ER.renum(l, i);
      r.forEach(([k, v]) => {
        Object.assign(l[k], parseEpIn(String(v)));
        if (c.mv) l[k].moved = true;
      });
      msg = `${r.length}話の番号を直しました`;
    } else {
      const hm = jst(f.t).hm;
      let wk = 1,
        n = 0;
      for (let k = i + 1; k < l.length; k++) {
        const e = l[k];
        if (e.na) continue;
        if (a === "same") {
          e.t = f.t;
          e.nt = !!f.nt;
        } else {
          const keep = e.t && !e.nt ? jst(e.t).hm : hm;
          if (!e.t) e.nt = !!f.nt;
          e.t = f.t + WEEK * wk++ - (mins(hm) - mins(keep));
        }
        if (c.mv) e.moved = true;
        n++;
      }
      msg = a === "same" ? `後の${n}話を同じ日にしました` : `後の${n}話を1週間おきにずらしました`;
    }
    c.set(l);
    c.draw();
    toastUndo(msg, undo);
  },
  /* 保存したあとの知らせ「◯◯に変わりました［放送枠に登録］」。押すと詳細の話数タブで候補を入れた放送枠の欄を開く */
  slotToast(it, s) {
    U.toast(`${ER.sugTx(s)}に変わりました`, { undo: () => {}, ms: 8000 });
    const b = document.querySelector(".u-toast button");
    if (!b) return;
    b.textContent = "放送枠に登録";
    b.onclick = ev => {
      ev.stopPropagation();
      U.toastClose();
      const cur = items.find(x => x.id === it.id) || it;
      if (openId !== cur.id) openDetail(cur.id);
      setDTab("ep");
      ER.openSlot(cur, s);
      /* スマホの半分のシートは全部の高さにしてから、放送枠の欄まで送る */
      const sh = $("#layer>.sheet");
      if (sh && sh.classList.contains("ios-half")) {
        sh.classList.remove("ios-half");
        sh.style.transition = "transform .4s ease";
        sh.style.transform = "translateY(0)";
      }
      setTimeout(() => $("#epArea") && scrollInSheet($("#epArea"), { block: "start" }), 420);
    };
  },
};
/* 追加のボタン：一挙のときだけ前の話と同じ日付（貼り付け・抜けた話の追加は今のまま） */
addEventListener(
  "click",
  e => {
    const b = e.target.closest && e.target.closest("#erAddGo,#fEpAddGo");
    if (b) {
      ER.adding = true;
      setTimeout(() => (ER.adding = false));
    }
    /* 直した直後の補助は、ほかを押したら消す */
    if (ER.hint && !(e.target.closest && e.target.closest(".erhint"))) {
      ER.hint = null;
      document.querySelectorAll(".erhint").forEach(x => x.remove());
    }
  },
  true,
);
addEventListener("click", e => {
  const m = e.target.closest && e.target.closest("[data-ermode]");
  if (m) {
    const c = ER.ctx(epEdit ? "e" : "f");
    if (!c) return;
    ER.mode[ER.key(c.it)] = m.dataset.ermode;
    m.parentElement.querySelectorAll("[data-ermode]").forEach(b => b.setAttribute("aria-pressed", b === m));
    return;
  }
  const h = e.target.closest && e.target.closest("[data-erh]");
  if (h) ER.act(h.dataset.erh);
});
/* 日付・話数を直したら（欄を離れたとき）その行の下に補助を出す。次の欄へ移ったフォーカスは描き直したあとも保つ */
addEventListener("change", e => {
  const t = e.target;
  const cl = t.classList;
  if (!cl) return;
  const c = cl.contains("er-d") || cl.contains("er-n") ? "e" : cl.contains("fer-d") || cl.contains("fer-n") ? "f" : "";
  if (!c) return;
  const r = t.closest(c === "e" ? "[data-er]" : "[data-fer]");
  if (!r) return;
  const i = +(r.dataset.er ?? r.dataset.fer);
  setTimeout(() => {
    const cc = ER.ctx(c);
    if (!cc) return;
    if (c === "f") readForm();
    ER.hint = { c, i, k: cl.contains("er-d") || cl.contains("fer-d") ? "d" : "n" };
    if (!ER.hintHtml(ER.hint, cc.l)) ER.hint = null;
    const a = document.activeElement;
    const ar = a && a.closest && a.closest("[data-er],[data-fer]");
    const sel = ar && a.className ? `${ar.dataset.er != null ? `[data-er="${ar.dataset.er}"]` : `[data-fer="${ar.dataset.fer}"]`} .${a.classList[0]}` : "";
    cc.draw();
    if (sel) document.querySelector(sel)?.focus();
  });
});
