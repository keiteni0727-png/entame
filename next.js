/* ===================== ライブラリの「次に見る」リスト =====================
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
/* 追加した日：11/20に追加（今年でなければ年も） */
function nxAdded(i) {
  if (!i.nxAt) return "";
  const d = new Date(i.nxAt),
    y = d.getFullYear();
  return `${y !== new Date().getFullYear() ? `${y}/` : ""}${d.getMonth() + 1}/${d.getDate()}に追加`;
}
const NX_GRIP = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14M5 12h14M5 16h14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`;
function nxRow(i, n) {
  const m = mediaOf(i);
  const sites = [...new Set([...(m.media === "stream" ? m.plat : []), ...m.vods])];
  const info = nxInfo(i),
    add = nxAdded(i);
  return `<li class="nxr" data-nxid="${esc(i.id)}">
    <button type="button" class="nx-h" data-nxmv="${esc(i.id)}" aria-label="「${esc(i.t)}」を動かす（↑↓キーでも動かせます）">${NX_GRIP}</button>
    <span class="nx-n">${n}</span>
    <button type="button" class="nx-main" data-id="${esc(i.id)}"><span class="nx-im">${posterTag(i, "s", "nx-imi") || `<span class="wc-noimg">${IMG_ICON}</span>`}</span>
      <span class="nx-tx"><b class="nx-t">${esc(i.t || "（タイトルなし）")}</b><span class="nx-m">${kindTag(i)}${info ? `<span class="nx-y">${esc(info)}</span>` : ""}</span>
      ${sites.length || add ? `<span class="nx-s">${sites.map(vlab).join("")}${add ? `<small>${esc(add)}</small>` : ""}</span>` : ""}</span></button></li>`;
}
function renderNext() {
  const all = nxAll();
  const l = all.filter(i => nxKindOk(i, nxUI.k));
  const seg = NX_KINDS.map(([v, t]) => `<button type="button" data-nxk="${v}" aria-pressed="${nxUI.k === v}">${t}<b>${all.filter(i => nxKindOk(i, v)).length}</b></button>`).join("");
  const body = !all.length
    ? `<div class="nx-empty"><b>まだ作品がありません</b><p>作品の詳細でステータスを「次に見る」にすると、ここに入ります。上から順に見る想定で、≡ で並べ替えられます。</p></div>`
    : !l.length
      ? `<p class="empty">この種類の「次に見る」作品はありません。</p>`
      : `<ol class="nx-list" aria-label="次に見る作品（上から順に見る）">${l.map((i, n) => nxRow(i, n + 1)).join("")}</ol>`;
  return all.length ? `<div class="nx-bar"><span class="nx-seg" role="group" aria-label="種類">${seg}</span></div><p class="nx-note">上から順に見る想定です。≡ をドラッグして並べ替えできます</p>${body}` : body;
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
