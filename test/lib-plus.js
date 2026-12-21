/* テスト環境だけで試す改修（本番の関数を上書きして試す）

   ① スマホの番組表を「縦に流れる7日分」に（2026-12-21〜）
   ・スマホ・iPad縦（PCより狭い幅）だけ。PC の7列の表は今のまま（同じ HTML に両方を入れ、幅で出し分ける）
   ・上に今日から7日分の曜日の札（本数の点。押すとその日へ。下へ流すと今見ている日の札が選ばれる）。放送のない日の札は薄く
   ・その下に「見ていない話」：放送済みでまだ見ていない作品を横に並べる（押すと詳細）
   ・日ごとに見出し（流しても上に残る）と、1本1行（ポスター・時刻・タイトル・話数、右に NEXT／ON AIR）。
     放送が終わった今日の作品は薄く、見ていない話のある作品は左にオレンジの線。今日の中に「いま」の線
   ・放送のない日は見出しだけの1行。7日より先の放送・曜日なし（その他）は最後に */
const WL = { on: null };
const wlMd = d => `${d.getMonth() + 1}/${d.getDate()}`;
const wlDow = d => DOW[(d.getDay() + 6) % 7];
/* 見ていない話の札：次に見る話（2話以上なら「〜」）。毎週の番組は回の数、話数のない TV SP は「SP」 */
function wlUnseenLab(i) {
  const b = nextInfo(i).back;
  if (isReg(i)) return `${b.length}回`;
  if (!b.length) return "SP";
  const n = epNum(b[0].n);
  return (n != null ? epLab(n) : esc(b[0].n || "")) + (b.length > 1 ? "〜" : "");
}
const wlPoster = i => `<span class="wl-pst">${posterTag(i, "s", "pimgi") || `<span class="wc-noimg">${IMG_ICON}</span>`}</span>`;
function wlRow(x, i, isNext, onAir, past) {
  const m = mediaOf(i);
  const time = i.dow < 0 ? (m.media === "sp" && i.time ? esc(i.time) : ONE_LAB[m.media] || "配信") : esc(i.time || "--:--");
  const nb = nextInfo(i).back.length;
  const un = nb > 0 || spUnseen(i);
  const l = isReg(i) ? [] : countable(episodes(i));
  const sub = [l.length ? `${l.filter(e => e.w).length}/${l.length}話` : ONE_LAB[m.media] || ""];
  if (un) sub.push(`<em>${nb ? `${nb}${isReg(i) ? "回" : "話"}見ていない` : "見ていない"}</em>`);
  const seal = onAir ? `<span class="wl-seal live">ON AIR</span>` : isNext ? `<span class="wl-seal nx">NEXT</span>` : "";
  return `<button type="button" class="wl-row${past ? " past" : ""}${un ? " un" : ""}" data-id="${i.id}">${wlPoster(i)}<span class="wl-tm${time.length > 5 ? " sm" : ""}">${time}</span><span class="wl-tt"><b>${esc(i.t)}</b><span>${sub.filter(Boolean).join("・")}</span></span>${seal}</button>`;
}
function wlList(g, liveIds, nxId, nowMs) {
  const t0 = t0Today();
  const days = g.filter(x => x.day && x.day.getTime() < t0 + 7 * 86400e3);
  const rest = g.filter(x => !days.includes(x) && x.list.length);
  /* 曜日の札 */
  const dots = n => `<i>${"<u></u>".repeat(Math.min(n, 4))}</i>`;
  const strip = days
    .map(x => {
      const today = x.k === String(t0);
      return `<button type="button" class="wl-d${x.list.length ? "" : " no"}${today ? " today" : ""}" data-wlday="${x.k}" aria-label="${dayName(x)}（${x.list.length}本）"><b>${wlDow(x.day)}</b><small>${today ? "今日" : wlMd(x.day)}</small>${dots(x.list.length)}</button>`;
    })
    .join("");
  /* 見ていない話 */
  const seen = new Set();
  const uns = g
    .flatMap(x => x.list)
    .filter(i => !seen.has(i.id) && seen.add(i.id) && (nextInfo(i).back.length || spUnseen(i)));
  const unseen = uns.length
    ? `<section class="wl-un" aria-label="見ていない話"><h2><b>見ていない話</b><i>${uns.length}本</i></h2><div class="wl-us">${uns.map(i => `<button type="button" data-id="${i.id}">${wlPoster(i)}<em>${wlUnseenLab(i)}</em><b>${esc(i.t)}</b></button>`).join("")}</div></section>`
    : "";
  /* 日ごとの一覧 */
  const row = x => i => {
    const key = i.id + "@" + x.k;
    const st = x.day && mins(i.time) < 9999 ? x.day.getTime() + mins(i.time) * 60000 : null;
    return wlRow(x, i, key === nxId, liveIds.has(key), st != null && x.k === String(t0) && st + airLen(i) * 60000 <= nowMs && !liveIds.has(key));
  };
  const now = new Date(nowMs);
  const nowLine = `<p class="wl-now"><span>いま ${now.getHours()}:${String(now.getMinutes()).padStart(2, "0")}</span></p>`;
  const sec = x => {
    const today = x.k === String(t0);
    const sub = x.day ? (today ? "" : dayName(x) === "明日" ? "明日" : "") : "";
    const ttl = x.day ? `${wlMd(x.day)} ${wlDow(x.day)}${today ? "・今日" : ""}` : "その他";
    if (!x.list.length) return `<section class="wl-sec" data-wls="${x.k}"><h2 class="wl-h empty"><b>${ttl}</b><i>放送なし</i></h2></section>`;
    let body = x.list.map(row(x)).join("");
    /* 今日：これから始まる最初の作品の上に「いま」の線（時刻のある作品だけで判断） */
    if (today) {
      const at = x.list.findIndex(i => mins(i.time) < 9999 && x.day.getTime() + mins(i.time) * 60000 > nowMs);
      const rows = x.list.map(row(x));
      const k = at < 0 ? rows.length : at;
      if (x.list.some(i => mins(i.time) < 9999)) rows.splice(k, 0, nowLine);
      body = rows.join("");
    }
    return `<section class="wl-sec" data-wls="${x.k}"><h2 class="wl-h${today ? " today" : ""}"><b>${ttl}</b>${sub ? `<small>${sub}</small>` : ""}${x.day ? "" : "<small>配信・曜日なし</small>"}<i>${x.list.length}本</i></h2>${body}</section>`;
  };
  return `<div class="wl" data-wl="1"><div class="wl-days">${strip}</div>${unseen}${days.map(sec).join("")}${rest.map(sec).join("")}</div>`;
}
/* 本番の表（PC）のあとにスマホの一覧を足す。どちらを出すかは app.css の幅で */
{
  const base = weekTable;
  weekTable = function (g, liveIds, nxId, nowMs) {
    setTimeout(wlSpy, 0);
    return base(g, liveIds, nxId, nowMs) + wlList(g, liveIds, nxId, nowMs);
  };
}
/* 曜日の札の高さ（日付の見出しを札のすぐ下で止める・押したときにその日が札に隠れないように） */
function wlTop() {
  const s = document.querySelector(".wl-days");
  return s ? s.getBoundingClientRect().height : 0;
}
/* 今見ている日の札を選ぶ（札のすぐ下にかかっている日） */
function wlSpy() {
  const w = document.querySelector("[data-wl]");
  if (!w || !w.offsetParent) return;
  w.style.setProperty("--wls", wlTop() + "px");
  const lim = wlTop() + 8;
  let cur = null;
  w.querySelectorAll("[data-wls]").forEach(s => {
    if (s.getBoundingClientRect().top <= lim) cur = s.dataset.wls;
  });
  if (!cur) cur = String(t0Today());
  w.querySelectorAll("[data-wlday]").forEach(b => b.classList.toggle("on", b.dataset.wlday === cur));
}
document.addEventListener("scroll", () => requestAnimationFrame(wlSpy), { passive: true, capture: true });
window.addEventListener("resize", () => setTimeout(wlSpy, 50));
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-wlday]");
  if (!b) return;
  const s = document.querySelector(`[data-wls="${b.dataset.wlday}"]`);
  if (s) s.scrollIntoView({ behavior: "smooth", block: "start" });
});

/* ③ 作品名の自動改行をなくす（2026-12-21〜）：jbr は折り返しの印（<wbr>）を入れず、文字をそのまま返す（CSS は lib-plus.css の .jbr） */
jbr = t => esc(String(t ?? ""));
