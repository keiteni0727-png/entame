/* ===================== コレクションの「次に見る」 =====================
   残りの話数と合計時間・今週見る印・見終わった作品の続きの候補も出す（2026-12-10〜）
   ステータスが「次に見る」の作品を、ジャンルに関係なく1つのリストに並べる（上から順に見る想定で番号を付ける）。
   並び順は ≡ のドラッグ（キーボードは↑↓）で変え、設定（master.nextOrd：作品の番号の並び）に保存して、どの端末でも同じにする。
   並び順にまだ入っていない作品は、「次に見る」にした日（作品の nxAt）の順で下に足す。
   行を押すと作品詳細。前・次の作品は画面の並び（このリストの順）で移る */
const NEXT = "次に見る";
const K_NX = "adb.v3.next";
const nxUI = Object.assign({ k: "all" }, ls.get(K_NX) || {});
const NX_KINDS = [["all", "すべて"], ["a", "アニメ"], ["d", "ドラマ"], ["m", "映画"]];
/* 切り替え：映画は映画タブと同じく種別が映画の作品（アニメの映画はアニメにも映画にも入る） */
const nxKindOk = (i, k) => k === "all" || (k === "m" ? mediaOf(i).media === "movie" : i.k === k);
/* 「次に見る」の作品を並び順で */
function nxAll() {
  const l = items.filter(i => i.s === NEXT);
  const ord = new Map((master.nextOrd || []).map((id, n) => [id, n]));
  const pos = i => (ord.has(i.id) ? ord.get(i.id) : 1e9);
  return l.sort((a, b) => pos(a) - pos(b) || (a.nxAt || 0) - (b.nxAt || 0) || String(a.t).localeCompare(String(b.t), "ja"));
}
/* 放送年・全話数（総集編などの特別な話は数えない）。映画は年だけ */
function nxInfo(i) {
  const y = yearOf(i);
  const n = mediaOf(i).media === "movie" ? 0 : episodes(i).filter(e => !e.sp).length;
  return [y ? `${y}` : "", n ? `全${n}話` : ""].filter(Boolean).join(" ・ ");
}
const NX_GRIP = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14M5 12h14M5 16h14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`;
/* 1話の長さの目安（分）：アニメ24分・ドラマ50分・映画120分・そのほか30分 */
const nxEpMin = i => (mediaOf(i).media === "movie" ? 120 : i.k === "a" ? 24 : i.k === "d" ? 50 : 30);
/* 残り：まだ見ていない話の数と合計の分。話数リストがない作品は全話数、映画は1本 */
function nxLeft(i) {
  if (mediaOf(i).media === "movie") return { n: 0, min: nxEpMin(i), movie: true };
  const l = countable(episodes(i));
  const n = l.filter(e => !done(e)).length;
  return { n, min: n * nxEpMin(i), none: !l.length };
}
const nxHm = min => (min >= 60 ? `約${Math.floor(min / 60)}時間${min % 60 ? `${min % 60}分` : ""}` : `約${min}分`);
const nxLeftLab = x => (x.movie ? `映画・${nxHm(x.min)}` : x.n ? `残り${x.n}話・${nxHm(x.min)}` : x.none ? "話数未登録" : "全話見た");
/* 今週見る：週（月曜はじまり・朝5時で切りかえ）ごとの印。master.nxWeek＝{ w: その週の月曜, ids }。週が変わると消える */
const nxWeekKey = () => {
  const d = new Date(t0Today());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return dkey(d);
};
const nxWeekIds = () => (master.nxWeek && master.nxWeek.w === nxWeekKey() ? master.nxWeek.ids || [] : []);
function nxWeekToggle(id) {
  const ids = nxWeekIds();
  master.nxWeek = { w: nxWeekKey(), ids: ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id] };
  saveMaster();
  render();
}
/* 見終わったら次の候補：シリーズで最後に見終わった作品のすぐ後の作品が「未視聴」なら出す（見終わったのが新しい順・6件まで） */
const nxLastSeen = i => Math.max(0, ...episodes(i).map(e => +e.wt || 0));
function nxCands() {
  const by = new Map();
  items.forEach(i => i.series && (by.get(i.series) || by.set(i.series, []).get(i.series)).push(i));
  const out = [];
  for (const [name, l] of by) {
    l.sort((a, b) => String(a.from || "9").localeCompare(String(b.from || "9")));
    let k = -1;
    l.forEach((i, n) => i.s === "視聴済み" && (k = n));
    const nx = k >= 0 && l[k + 1];
    if (nx && nx.s === "未視聴" && !upcoming(nx)) out.push({ done: l[k], next: nx, at: nxLastSeen(l[k]) || 0, name });
  }
  return out.sort((a, b) => b.at - a.at).slice(0, 6);
}
const NX_ADD_IC = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>`;
const NX_CK = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
function nxRow(i, n) {
  const m = mediaOf(i);
  const sites = [...new Set([...(m.media === "stream" ? m.plat : []), ...m.vods])];
  const info = nxInfo(i);
  const left = nxLeft(i);
  const wk = nxWeekIds().includes(i.id);
  return `<li class="nxr${wk ? " wk" : ""}" data-nxid="${esc(i.id)}">
    <button type="button" class="nx-h" data-nxmv="${esc(i.id)}" aria-label="「${esc(i.t)}」を動かす（↑↓キーでも動かせます）">${NX_GRIP}</button>
    <span class="nx-n">${n}</span>
    <button type="button" class="nx-main" data-id="${esc(i.id)}"><span class="nx-im">${posterTag(i, "s", "nx-imi") || `<span class="wc-noimg">${IMG_ICON}</span>`}</span>
      <span class="nx-tx"><b class="nx-t">${esc(i.t || "（タイトルなし）")}</b><span class="nx-m">${kindTag(i)}${info ? `<span class="nx-y">${esc(info)}</span>` : ""}</span>
      <span class="nx-left">${esc(nxLeftLab(left))}</span>
      ${sites.length ? `<span class="nx-s">${sites.map(vlab).join("")}</span>` : ""}</span></button>
    <button type="button" class="nx-wk" data-nxwk="${esc(i.id)}" aria-pressed="${wk}" aria-label="「${esc(i.t)}」を今週見る">${wk ? NX_CK : ""}<span>今週</span></button></li>`;
}
function renderNext() {
  const all = nxAll();
  const wkIds = nxWeekIds();
  const kOk = i => nxKindOk(i, nxUI.k) && (!nxUI.wk || wkIds.includes(i.id));
  const l = all.filter(kOk);
  const sum = list => list.reduce((a, i) => ((x => ({ n: a.n + x.n, min: a.min + x.min }))(nxLeft(i))), { n: 0, min: 0 });
  const s = sum(all),
    w = sum(all.filter(i => wkIds.includes(i.id)));
  const wn = all.filter(i => wkIds.includes(i.id)).length;
  const seg = NX_KINDS.map(([v, t]) => `<button type="button" data-nxk="${v}" aria-pressed="${nxUI.k === v}">${t}<b>${all.filter(i => nxKindOk(i, v)).length}</b></button>`).join("");
  const stat = `<div class="nx-stat"><div class="nx-st"><small>ぜんぶ見るまで</small><b>${all.length}<i>作品</i></b><span>${s.n ? `${s.n}話・` : ""}${nxHm(s.min)}</span></div>
    <div class="nx-st wk"><small>今週見る</small><b>${wn}<i>作品</i></b><span>${wn ? `${w.n ? `${w.n}話・` : ""}${nxHm(w.min)}` : "「今週」を押して印を付けます"}</span></div></div>`;
  const cands = nxCands();
  const candH = cands.length
    ? `<section class="nx-cand"><div class="nx-ch"><h3>見終わった作品の続き</h3></div><div class="nx-cl">${cands
        .map(
          c => `<div class="nx-cc"><button type="button" class="nx-ccm" data-id="${esc(c.next.id)}"><span class="nx-im">${posterTag(c.next, "s", "nx-imi") || `<span class="wc-noimg">${IMG_ICON}</span>`}</span>
        <span class="nx-tx"><small>「${esc(c.done.t)}」を見終わりました</small><b class="nx-t">${esc(c.next.t)}</b><span class="nx-m">${kindTag(c.next)}${nxInfo(c.next) ? `<span class="nx-y">${esc(nxInfo(c.next))}</span>` : ""}</span></span></button>
        <button type="button" class="nx-add" data-nxadd="${esc(c.next.id)}">${NX_ADD_IC}次に見るに入れる</button></div>`,
        )
        .join("")}</div></section>`
    : "";
  const body = !all.length
    ? `<div class="nx-empty"><b>まだ作品がありません</b><p>作品の詳細でステータスを「次に見る」にすると、ここに入ります。上から順に見る想定で、≡ で並べ替えられます。</p></div>`
    : !l.length
      ? `<p class="empty">${nxUI.wk ? "今週見る印を付けた作品はありません。" : "この種類の「次に見る」作品はありません。"}</p>`
      : `<ol class="nx-list" aria-label="次に見る作品（上から順に見る）">${l.map((i, n) => nxRow(i, n + 1)).join("")}</ol>`;
  const bar = `<div class="nx-bar"><span class="nx-seg" role="group" aria-label="種類">${seg}</span><button type="button" class="aln-own nx-wkf" data-nxwkf="1" aria-pressed="${!!nxUI.wk}">今週見るだけ（${wn}）</button></div>`;
  return all.length ? `${bar}${stat}${body}${candH}` : body + candH;
}
/* 並び順を保存：今の並び（全部の作品）を master.nextOrd に */
function nxSave(ids) {
  master.nextOrd = ids;
  saveMaster();
}
/* 絞り込み中の並び（vis）で id を to の位置へ動かしたとき、全部の並びでの位置にそろえる */
function nxMove(id, visIds) {
  const full = nxAll()
    .map(i => i.id)
    .filter(x => x !== id);
  const k = visIds.indexOf(id);
  const after = visIds[k + 1],
    before = visIds[k - 1];
  const at = after ? full.indexOf(after) : before ? full.indexOf(before) + 1 : full.length;
  full.splice(at < 0 ? full.length : at, 0, id);
  nxSave(full);
}
const nxVis = () => [...document.querySelectorAll(".nx-list .nxr")].map(r => r.dataset.nxid);
/* ドラッグ：≡ を押さえて上下に動かす（指・マウス共通）。動かしている行は他の行の間に入れながら追いかける */
let nxDrag = null;
document.addEventListener("pointerdown", e => {
  const h = e.target.closest && e.target.closest(".nx-h");
  if (!h || e.button > 0) return;
  const row = h.closest(".nxr");
  e.preventDefault();
  h.setPointerCapture(e.pointerId);
  const r = row.getBoundingClientRect();
  nxDrag = { row, id: row.dataset.nxid, y0: e.clientY + scrollY, top0: r.top + scrollY, tx: 0, start: nxVis().join(",") };
  row.classList.add("is-drag");
});
document.addEventListener("pointermove", e => {
  if (!nxDrag) return;
  const d = nxDrag,
    y = e.clientY;
  const list = d.row.parentElement;
  /* 指の位置より真ん中が下にある最初の行の前へ（なければいちばん下へ） */
  const next = [...list.children].find(o => o !== d.row && (r => r.top + r.height / 2 > y)(o.getBoundingClientRect()));
  if (next ? d.row.nextElementSibling !== next : list.lastElementChild !== d.row) list.insertBefore(d.row, next || null);
  /* 行のもとの位置からのずれだけ動かして、指についてくるように見せる */
  const layoutTop = d.row.getBoundingClientRect().top + scrollY - d.tx;
  d.tx = d.top0 + (y + scrollY - d.y0) - layoutTop;
  d.row.style.transform = `translateY(${d.tx}px)`;
  /* 画面の上下の端では少しずつスクロール（下は下メニューの上まで） */
  const nav = document.querySelector(".tbwrap"),
    nr = nav && nav.getBoundingClientRect(),
    bot = nr && nr.height ? nr.top : innerHeight;
  if (y > bot - 40) scrollBy(0, 10);
  else if (y < 90) scrollBy(0, -10);
});
function nxDragEnd() {
  if (!nxDrag) return;
  const d = nxDrag;
  nxDrag = null;
  d.row.classList.remove("is-drag");
  d.row.style.transform = "";
  const vis = nxVis();
  if (vis.join(",") !== d.start) {
    nxMove(d.id, vis);
    render();
    toast("並び順を保存しました");
  }
}
document.addEventListener("pointerup", nxDragEnd);
document.addEventListener("pointercancel", nxDragEnd);
/* キーボード：≡ にフォーカスして ↑↓ で1つずつ動かす */
document.addEventListener("keydown", e => {
  const h = e.target.closest && e.target.closest(".nx-h");
  if (!h || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
  e.preventDefault();
  const vis = nxVis(),
    id = h.dataset.nxmv,
    k = vis.indexOf(id),
    to = k + (e.key === "ArrowUp" ? -1 : 1);
  if (to < 0 || to >= vis.length) return;
  vis.splice(k, 1);
  vis.splice(to, 0, id);
  nxMove(id, vis);
  render();
  document.querySelector(`.nx-h[data-nxmv="${CSS.escape(id)}"]`)?.focus();
});
const NX_ACTIONS = [
  [
    "[data-nxwk]",
    el => nxWeekToggle(el.dataset.nxwk),
  ],
  [
    "[data-nxwkf]",
    () => {
      nxUI.wk = !nxUI.wk;
      ls.set(K_NX, nxUI);
      render();
    },
  ],
  [
    "[data-nxadd]",
    el => {
      const it = items.find(x => x.id === el.dataset.nxadd);
      if (it) saveTitle(it.id, { s: NEXT }, `「${it.t}」を次に見るに入れました`);
    },
  ],
  [
    "[data-nxk]",
    el => {
      nxUI.k = el.dataset.nxk;
      ls.set(K_NX, nxUI);
      render();
    },
  ],
  /* ≡ はドラッグ専用（押しただけでは何もしない。詳細も開かない） */
  [".nx-h", () => {}],
];
