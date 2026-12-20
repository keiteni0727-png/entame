/* テスト環境だけで試す改修（本番の関数を上書きして試す）。番組表から開くと次に見る話へ は detail.js の nextEpOn で切り替え */

/* ---------- 検証中：作品の登録・編集の「放送日」の欄で、日付と時刻を一緒に選ぶ（OS の日付と時刻の選択 datetime-local） ---------- */
/* 放送時間の欄がある作品（TV・TV SP・配信など）だけ。選んだ時刻が0〜4時なら前の日の24〜28時にする（金曜 1:30 → 木曜 25:30）。
   開くときは今の放送日と放送時間を入れておく（木曜 25:30 → 金曜 1:30）。打ち込み・放送時間の欄だけを押すのは今までどおり。
   helpers.js の日付の選択（.osd-pk）の型を変え、値の出し入れだけをここで受け持つ */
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
/* スマホ：押したとき今の値を入れる（helpers.js が日付だけを入れたあとに入れ直す） */
document.addEventListener("touchstart", e => {
  const pk = e.target.closest && e.target.closest(".osd-pk");
  if (pk && pk === DTL.pk() && pk.type === "datetime-local") DTL.seed(pk);
}, { passive: true, capture: true });
/* PC：押したら日付と時刻の選択を開く（helpers.js の日付だけの選択より先に受ける） */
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

/* ---------- 検証中：番組表の縦を時刻にそろえる（ポスターのカードは今のまま）。view.js の weekTable を上書き ---------- */
/* 段＝放送の始まる時刻（30分ごと）。同じ時刻の番組はどの曜日でも同じ段に並び、段の上に時刻の線（「18:00」）。
   時刻が空くところは線の上を少しあける（1時間ごとに少し・3時間まで）。今日の今の時刻には橙の線（「今 23:31」）。
   時刻のない作品（配信など）はいちばん下の「時刻なし」の段。スマホの3日ずつ（.wk7p の data-p）は今のまま */
weekTable = function (g, liveIds, nxId, nowMs) {
  const t0 = t0Today();
  const days = g.filter(x => x.day && x.day.getTime() < t0 + 7 * 86400e3);
  const rest = g.filter(x => !days.includes(x) && x.list.length);
  const cell = x => i => {
    const key = i.id + "@" + x.k;
    const st = x.day && mins(i.time) < 9999 ? x.day.getTime() + mins(i.time) * 60000 : null;
    return weekCell(x, i, key === nxId, liveIds.has(key), st != null && x.k === String(t0) && st + airLen(i) * 60000 <= nowMs && !liveIds.has(key));
  };
  const heads = days
    .map(x => {
      const today = x.k === String(t0);
      return `<h2 class="k7h k7d${days.indexOf(x)}${today ? " today" : ""}"><b>${DOW[(x.day.getDay() + 6) % 7]}</b><small>${today ? "今日" : `${x.day.getMonth() + 1}/${x.day.getDate()}`}</small>${x.list.length ? `<i>${x.list.length}本</i>` : ""}</h2>`;
    })
    .join("");
  /* 段：30分ごとの時刻（9999＝時刻なし） */
  const slotOf = i => (mins(i.time) < 9999 ? Math.floor(mins(i.time) / 30) * 30 : 9999);
  const slots = [...new Set(days.flatMap(x => x.list.map(slotOf)))].sort((a, b) => a - b);
  const hm = m => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
  const nowM = (nowMs - t0) / 60000;
  let row = 1,
    html = "",
    prev = null,
    nowDone = false;
  const line = (cls, lab, gap) => `<div class="tl-line ${cls}" style="grid-row:${row++};${gap ? `margin-top:${gap}px` : ""}"><b>${lab}</b></div>`;
  for (const s of slots) {
    /* 今の線：今の時刻がこの段より前なら、この段の前に */
    if (!nowDone && s !== 9999 && nowM < s && nowM >= (prev ?? 0)) {
      html += line("now", `今 ${hm(Math.floor(nowM))}`, 0);
      nowDone = true;
    }
    const gap = s === 9999 || prev == null ? 0 : Math.min(3, Math.max(0, Math.floor((s - prev) / 60) - 0)) * 14;
    html += line("", s === 9999 ? "時刻なし" : hm(s), gap);
    const per = days.map(x => x.list.filter(i => slotOf(i) === s));
    const n = Math.max(...per.map(l => l.length));
    per.forEach((l, c) => l.forEach((i, r) => (html += cell(days[c])(i).replace('<div class="k7c', `<div style="grid-column:${c + 1};grid-row:${row + r}" class="k7d${c} k7c`))));
    row += n;
    if (s !== 9999) prev = s;
  }
  if (!nowDone && slots.length && nowM >= (prev ?? 0) && nowM < 29 * 60) html += line("now", `今 ${hm(Math.floor(nowM))}`, 0);
  const more = rest.map(x => `<section class="k7more"><h2 class="k7h"><b>${x.day ? `${x.day.getMonth() + 1}/${x.day.getDate()}（${DOW[(x.day.getDay() + 6) % 7]}）` : "その他"}</b><i>${x.list.length}本</i></h2><div class="k7mg">${x.list.map(cell(x)).join("")}</div></section>`).join("");
  const md = d => `${d.getMonth() + 1}/${d.getDate()}`;
  const rng = K3_START.map(s => days[s] && `${md(days[s].day)}〜${md(days[Math.min(s + 2, days.length - 1)].day)}`).join("|");
  return `<div class="wk7 wk7p tl" data-k3k="w" data-p="${K3P.w}" data-rng="${rng}"><div class="k7top">${k3Nav("w", rng, "3日")}<div class="k7g k7hd">${heads}</div></div><div class="k7g">${html}</div>${more}</div>`;
};

/* ---------- 検証中：作品の詳細で、放送日時と放送期間を1つの行に（「2025/01/01（水） 25:00 〜 2025/03/26」）。detail.js の infoCards を上書き ---------- */
/* 毎週放送する作品（TV・配信）だけ。曜日は開始日の曜日で分かるので「毎週 ○曜」は出さない。要確認の「!」・未設定の札は残す */
{
  const _infoCards = infoCards;
  infoCards = function (it, o) {
    const r = _infoCards(it, o);
    if (!["tv", "stream"].includes(o.md) || o.ns) return r;
    const tm = r.bc.match(/<div class="dinfo-row"><i class="dinfo-ic ic-time"[^>]*>[\s\S]*?<\/i><span class="dinfo-k">[^<]*<\/span><div class="dinfo-v">([\s\S]*?)<\/div><\/div>/);
    const pr = r.bc.match(/<div class="dinfo-row"><i class="dinfo-ic ic-per"[^>]*>[\s\S]*?<\/i><span class="dinfo-k">[^<]*<\/span><div class="dinfo-v">([\s\S]*?)<\/div><\/div>/);
    if (!tm || !pr) return r;
    /* 時刻の行からは時刻と、要確認の印・未設定の札だけ残す（「毎週 ○曜」は外す） */
    const extra = tm[1].replace(/<span class="di-time">[\s\S]*?<\/b><\/span>/, "");
    const start = it.from ? fmtDW(it.from) : "";
    let v = pr[1];
    if (start) v = v.replace(/<b class="inum">[^<]*<\/b>/, `<b class="inum">${esc(start)}${it.time ? ` ${esc(it.time)}` : ""}</b>`);
    const lab = o.md === "stream" ? "配信日時" : "放送日時";
    const merged = pr[0].replace(/<span class="dinfo-k">[^<]*<\/span>/, `<span class="dinfo-k">${lab}</span>`).replace(pr[1], v + extra);
    return { ...r, bc: r.bc.replace(tm[0], "").replace(pr[0], merged) };
  };
}

/* ---------- 検証中：作品の編集のジャンルを「大分類（アニメ・ドラマ・映画・バラエティ）→ 中分類（TV・TV SP・配信・映画館・OVA・毎週…）」の1つのプルダウンに ---------- */
/* 上のジャンルの札（「アニメ › TV」）を押すと dropdown.js の一覧（km）。開くと今の大分類の中。作品情報の「放送形態」「公開」の欄は出さない。
   選んだときの決まりは今と同じ（映画は放送形態も映画、バラエティは TV・配信・毎週） */
const KM = {
  cat: null,
  K: [
    ["a", "アニメ", "ka"],
    ["d", "ドラマ", "kd"],
    ["f", "映画", "kf"],
    ["r", "バラエティ", "kr"],
  ],
  /* 中分類：値は「放送形態|公開」 */
  subs: k =>
    k === "f"
      ? [["movie|", "映画館"], ["movie|stream", "配信"]]
      : k === "r"
        ? [["tv|", "TV"], ["stream|", "配信"], ["reg|", "毎週"]]
        : [["tv|", "TV"], ["sp|", "TV SP"], ["stream|", "配信"], ["movie|", "映画館"], ["movie|stream", "映画（配信）"], ["ova|", "OVA"]],
  cur: f => `${f.media}|${f.media === "movie" && f.rel === "stream" ? "stream" : ""}`,
  lab: f => {
    const s = KM.subs(f.k).find(x => x[0] === KM.cur(f));
    return (KM.K.find(x => x[0] === f.k) || KM.K[0])[1] + (s ? ` › ${s[1]}` : "");
  },
};
DD_TITLE.km = "ジャンル";
{
  const _formHtml = formHtml;
  formHtml = function () {
    let h = _formHtml();
    const f = form;
    const ck = KM.K.find(x => x[0] === f.k) || KM.K[0];
    h = h.replace(/<button type="button" class="u-chip fchip [^"]*" data-fx="kind"[\s\S]*?<\/button>/, `<button type="button" class="u-chip fchip ${ck[2]}" data-fdd="km" aria-haspopup="listbox" aria-expanded="${ddOpen === "km"}" aria-label="ジャンル：${esc(KM.lab(f))}">${esc(KM.lab(f))}${DD_CHEV}</button>`);
    h = h.replace(/<div class="field"(?: id="fMedia")?><span>公開<\/span>[\s\S]*?<\/div><\/div>/, "");
    h = h.replace(/<div class="field" id="fMedia"><span>放送形態<\/span>[\s\S]*?<\/button><\/div>/, "");
    return h.replace(/<div class="frow3 full">\s*<\/div>/g, "");
  };
  const _ddRows = ddRows;
  ddRows = function (k, q) {
    if (k !== "km") return _ddRows(k, q);
    const row = (v, lab, on) => `<button type="button" class="dd-row${on ? " on" : ""}" role="option" aria-selected="${on}" data-ddpick="${esc(v)}"><span class="dd-l">${lab}</span>${on ? DD_CHECK : ""}</button>`;
    if (KM.cat == null) return KM.K.map(([c, l]) => `<button type="button" class="dd-row dd-go${form.k === c ? " on" : ""}" role="option" aria-selected="${form.k === c}" data-kmcat="${c}"><span class="dd-l">${l}</span>${DD_NEXT}</button>`).join("");
    const l = KM.K.find(x => x[0] === KM.cat)[1];
    return `<button type="button" class="dd-row dd-back" data-kmtop="1"><span class="dd-l">‹ 大分類</span><span class="dd-bc">${l}</span></button>` + KM.subs(KM.cat).map(([v, lab]) => row(`${KM.cat}|${v}`, lab, form.k === KM.cat && KM.cur(form) === v)).join("");
  };
  const _openDD = openDD;
  openDD = function (k, btn) {
    if (k === "km") KM.cat = form.k;
    _openDD(k, btn);
  };
  const _ddPick = ddPick;
  ddPick = function (v, none) {
    if (ddOpen !== "km") return _ddPick(v, none);
    readForm();
    const [k, media, rel] = v.split("|");
    form.k = k;
    form.media = media;
    form.rel = media === "movie" ? rel : "";
    closeDD();
    redrawForm();
    if (!TOUCH) ddBtnOf("km")?.focus();
  };
  /* 大分類 ⇄ 中分類の行き来（一覧は閉じない） */
  addEventListener(
    "click",
    e => {
      const b = e.target.closest && e.target.closest("#ddPop [data-kmcat],#ddPop [data-kmtop]");
      if (!b) return;
      e.stopPropagation();
      e.preventDefault();
      KM.cat = b.dataset.kmcat || null;
      $("#ddList").innerHTML = ddRows("km");
      $("#ddList").scrollTop = 0;
    },
    true,
  );
}
