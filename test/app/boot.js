/* ===================== 起動：最初の描画・保存先への接続・オフライン用の控え（全部のファイルを読み込んだあと、最後に動かす） ===================== */
render();
initStore();
if ("serviceWorker" in navigator && location.protocol === "https:") {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
/* 新しい版のお知らせ：アプリに戻ってきたとき（5分に1回まで）入口のページを確かめ、読み込んでいるファイルの版が変わっていたら下に出す。
   押したときだけ読み込み直す（勝手には読み込み直さない） */
const verSig = html => [...html.matchAll(/(?:src|href)=["']([^"':]+?\.(?:js|css))\?(?:[^"']*&)?v=([^"'&]+)/g)].map(m => m[1] + "@" + m[2]).sort().join("|");
const verNow = () => verSig([...document.querySelectorAll("script[src],link[href]")].map(e => `src="${e.getAttribute("src") || e.getAttribute("href")}"`).join(" "));
let verLast = Date.now();
function updShow() {
  if (document.querySelector(".upd-bar")) return;
  const el = document.createElement("div");
  el.className = "upd-bar";
  el.setAttribute("role", "status");
  el.innerHTML = '<span>新しい版があります</span><button type="button" data-upd="go">更新する</button><button type="button" class="upd-x" data-upd="x" aria-label="閉じる">×</button>';
  document.body.appendChild(el);
}
function updCheck(force) {
  if (!force && Date.now() - verLast < 5 * 60e3) return;
  verLast = Date.now();
  const sig = verNow();
  if (!sig) return;
  fetch(location.pathname, { cache: "no-store", credentials: "same-origin" })
    .then(r => (r.ok ? r.text() : ""))
    .then(t => { const s = t && verSig(t); if (s && s !== sig) updShow(); })
    .catch(() => {});
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") updCheck(); });
document.addEventListener("click", e => {
  const b = e.target.closest("[data-upd]");
  if (!b) return;
  if (b.dataset.upd === "x") return b.closest(".upd-bar").remove();
  b.disabled = true;
  b.textContent = "読み込み中…";
  const go = () => location.reload();
  navigator.serviceWorker && navigator.serviceWorker.getRegistration ? navigator.serviceWorker.getRegistration().then(r => r && r.update()).catch(() => {}).then(go) : go();
});
