/* テスト環境だけで試す改修（本番の関数を上書きして試す）
   改修案（2026-12-10〜）：作品の詳細で、下にスクロールしても上（ポスター・タイトル・配信ボタン・4つのタブ）を残す。
   中身（作品情報・話数・主題歌・シリーズ）だけが流れる。見た目は lib-plus.css。
   上の部分の高さを --dth に入れて、タブをその真下に止める（YouTube の詳細は前のまま） */
const _syncDhhT = syncDhh;
syncDhh = function () {
  _syncDhhT();
  const sh = $("#layer .sheet"),
    hx = sh && sh.querySelector(".dhx:not(.yhx)");
  if (!hx) return;
  /* 上の部分がもともとある高さ（スクロールしていないときの位置）で止める */
  if (!sh.scrollTop) sh.style.setProperty("--dtx", Math.round(hx.getBoundingClientRect().top - sh.getBoundingClientRect().top - sh.clientTop) + "px");
  sh.style.setProperty("--dth", hx.offsetHeight + "px");
};

/* ===== 配信サイトと配信URLをまとめる：配信サイトは入力せず、配信URLから決める（2026-12-11〜 テスト） ===== */
const VSITE_NAME = { netflix: "Netflix", disney: "Disney＋", abema: "ABEMA", unext: "U-NEXT", amazon: "Prime Video", danime: "dアニメストア", lemino: "Lemino", tver: "TVer", youtube: "YouTube", apple: "Apple TV", crunchyroll: "Crunchyroll" };
/* 共有した文（「〇〇」をU-NEXTで視聴 https://…）からURLだけを取り出す。U-NEXT の共有用アドレス（video-share.unext.jp）も読めるように */
const _normVurlV = normVurl;
normVurl = function (u) {
  let s = String(u || "").trim();
  const m = /https?:\/\/\S+/.exec(s);
  if (m && m.index > 0) s = m[0];
  s = s.replace(/^(https?:\/\/)?video-share\.unext\.jp\/video\//i, "https://video.unext.jp/");
  return _normVurlV(s);
};
const vurlSiteName = u => VSITE_NAME[vurlSite(normVurl(u))] || "";
/* 作品の配信サイトを配信URLから決める（配信の番組は plat、それ以外は vods） */
const vodSync = i => {
  if (!i) return;
  const n = vurlSiteName(i.vurl), l = n ? [n] : [];
  if ((i.media || "tv") === "stream") { i.plat = l; i.vods = []; } else i.vods = l;
};
const _renderV = render;
render = function (...x) { items.forEach(vodSync); return _renderV.apply(this, x); };
/* 要確認：配信サイトの項目と「配信URLのずれ」はなくす。配信URLがない（「なし」も付いていない）ときだけ出す */
for (let k = MISS_CHECKS.length - 1; k >= 0; k--) {
  const c = MISS_CHECKS[k];
  if (c.k === "配信サイト" || c.k === "配信URLのずれ") MISS_CHECKS.splice(k, 1);
  else if (c.k === "配信URL") c.test = x => !(x.i.vurl || "").trim() && !["vurl", "vods", "plat"].some(k => nofHas(x.i, k));
}
/* 編集画面：配信サイトの欄をなくし、配信URLの欄をいつも出す。入れたURLから分かったサイトを下に出す */
const vurlHint = u => {
  const s = String(u || "").trim();
  if (!s) return "Netflix・U-NEXT などの作品ページのURL。URLが取れないときはサイトの入口のURL（例：https://www.disneyplus.com）";
  const n = vurlSiteName(s);
  return n ? `${logoImg(n)}<b>${esc(n)}</b> のボタンになります` : "どの配信サイトか分かりませんでした";
};
const _formHtmlV = formHtml;
formHtml = function () {
  if (form) vodSync(form);
  const t = document.createElement("template");
  t.innerHTML = _formHtmlV();
  const site = [...t.content.querySelectorAll(".field > span")].find(s => s.textContent === "配信サイト");
  const old = t.content.querySelector("#f-vurl");
  const oldF = old && old.closest(".field.full");
  const mine = document.createElement("div");
  mine.className = "field full fchk vurl-one";
  mine.innerHTML = `<label class="field" for="f-vurl"><span>配信URL</span></label><input id="f-vurl" type="url" inputmode="url" autocomplete="off" placeholder="https://" value="${esc(form ? form.vurl || "" : "")}">${nofBox("vurl")}<small class="vurl-hint">${vurlHint(form && form.vurl)}</small>`;
  const row = site && site.closest(".frow3");
  if (row) row.replaceWith(mine);
  else if (oldF) oldF.replaceWith(mine);
  if (row && oldF) oldF.remove();
  return t.innerHTML;
};
document.addEventListener("input", e => {
  if (e.target.id !== "f-vurl") return;
  const h = e.target.parentNode.querySelector(".vurl-hint");
  if (h) h.innerHTML = vurlHint(e.target.value);
}, true);
/* 詳細：「配信サイト」の行は出さない（上の「〇〇で見る」ボタンだけにする） */
const dropVodRow = () => document.querySelectorAll("#layer .dinfo-row").forEach(r => { const k = r.querySelector(".dinfo-k"); if (k && k.textContent.trim() === "配信サイト") r.remove(); });
new MutationObserver(dropVodRow).observe(document.getElementById("layer") || document.body, { childList: true, subtree: true });

/* ===== 来クール：一覧のカードを小さく（見る・見ないは押したときの小窓だけに）。1画面に多く出す（2026-12-11〜 テスト） ===== */
ncCard = function (x) {
  const m = x.m;
  const nets = ncNets(x);
  const top = x.k === "a" ? x.sl.hm || "時間未定" : nets[0] || "放送局 確認中";
  const tag = x.seq ? x.seq.tag : m.score ? `★${m.score}` : "新作";
  const why = x.seq ? `「${x.seq.base.t}」の${x.seq.why}` : "";
  const sub = [why, ncStart(m), ...(x.k === "a" ? nets.slice(0, 1) : [])].filter(Boolean);
  const st = x.own ? `<span class="nc-st own">登録済み</span>` : x.hid ? `<span class="nc-st">見ない</span>` : "";
  return `<div class="nc-c nc2${x.own ? " own" : ""}${x.hid ? " hid" : ""}" data-alid="${esc(m.id)}" data-alk="${x.k}" data-nc="info" role="button" tabindex="0" aria-label="「${esc(alTitle(m))}」のくわしい情報">
    ${alImg(m, "nc-i")}<span class="nc-x"><span class="nc-tr"><span class="nc-t${x.k === "d" ? " net" : ""}">${esc(top)}</span><span class="nc-tag${x.seq ? " seq" : m.score ? "" : " none"}">${esc(tag)}</span>${m.popularity ? `<span class="nc-pop">リスト${esc(alPopFmt(m.popularity))}</span>` : ""}${st}</span><b class="jbr">${jbr(alTitle(m))}</b>${sub.length ? `<small>${sub.map(t => `<span>${esc(t)}</span>`).join("")}</small>` : ""}</span></div>`;
};
const _renderNextCourT = renderNextCour;
renderNextCour = function () {
  return _renderNextCourT().replace(/>見ないにした作品も出す（(\d+)）</, (m, n) => `>見ないも出す<b>${n}</b><`);
};

/* ===== 絞り込み・検索をたたんでも、検索の言葉は消さない（たたむ＝隠すだけ。数字の札で「かかっている」ことが分かる）（2026-12-11〜 テスト） ===== */
const _lhPanelHtmlT = lhPanelHtml;
lhPanelHtml = function () { return lhOpen ? _lhPanelHtmlT() : ""; };
const _lhTopHtmlT = lhTopHtml;
lhTopHtml = function (...x) {
  const h = _lhTopHtmlT.apply(this, x);
  return lhOpen ? h : h.replace('class="lhtog open" data-lhtog="1" aria-expanded="true"', 'class="lhtog" data-lhtog="1" aria-expanded="false"');
};
addEventListener("click", e => {
  const t = e.target.closest && e.target.closest("[data-lhtog]");
  if (!t) return;
  e.stopPropagation();
  e.preventDefault();
  lhOpen = !lhOpen;
  state.fOpen = "";
  fd = null;
  AD().persist();
  render();
  if (lhOpen && IS_PC()) setTimeout(() => $("#" + AD().qid)?.focus({ preventScroll: true }), 0);
}, true);
