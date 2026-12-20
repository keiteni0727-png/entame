/* テスト環境だけで試す改修（本番の関数を上書きして試す）。番組表から開くと次に見る話へ は detail.js の nextEpOn で切り替え */

/* ---------- 検証中：本物の番組表の形（横に放送局・縦に時刻・1日ずつ）。view.js の weekTable を上書き ---------- */
/* 列は放送局（関東のチャンネル順。この週に放送のある局だけ。どの日を見ても列は同じ）。番組は時刻の位置に放送の長さの高さで置く。
   上の曜日の札で日を切り替える（端末に覚えない。開くと今日）。時刻のない作品・配信は表の下に今までのカードで */
const TVG = { day: null, seen: null };
const TVG_ORDER = ["NHK", "日本テレビ", "テレビ朝日", "TBS", "テレビ東京", "フジテレビ", "TOKYO MX", "BS", "その他"];
const TVG_SHORT = { 日本テレビ: "日テレ", テレビ朝日: "テレ朝", テレビ東京: "テレ東", フジテレビ: "フジ", "TOKYO MX": "MX" };
const tvgSt = i => mediaOf(i).stations[0] || "その他";
/* 1分の高さ（px）。スマホは少し詰める */
const tvgPx = () => (matchMedia("(max-width: 599px)").matches ? 2.4 : 2.6);

weekTable = function (g, liveIds, nxId, nowMs) {
  const t0 = t0Today();
  const days = g.filter(x => x.day && x.day.getTime() < t0 + 7 * 86400e3);
  if (!days.some(x => x.k === TVG.day)) TVG.day = String(t0);
  const cur = days.find(x => x.k === TVG.day) || days[0];
  const timed = i => i.dow >= 0 && mins(i.time) < 9999;
  /* 列：この週に時刻つきの放送がある局 */
  const used = new Set(days.flatMap(x => x.list.filter(timed).map(tvgSt)));
  const cols = TVG_ORDER.filter(s => used.has(s)).concat([...used].filter(s => !TVG_ORDER.includes(s)));
  /* 曜日の札 */
  const tabs = days
    .map(x => {
      const today = x.k === String(t0);
      const n = x.list.length;
      return `<button type="button" class="tvg-tab${x.k === cur.k ? " on" : ""}${today ? " today" : ""}" data-tvday="${x.k}" aria-pressed="${x.k === cur.k}"><b>${DOW[(x.day.getDay() + 6) % 7]}</b><small>${today ? "今日" : `${x.day.getMonth() + 1}/${x.day.getDate()}`}</small>${n ? `<i>${n}本</i>` : ""}</button>`;
    })
    .join("");
  const list = cur.list.filter(timed);
  const rest = cur.list.filter(i => !timed(i));
  const other = g.filter(x => !x.day && x.list.length);
  const more = (title, l, x) => (l.length ? `<section class="k7more"><h2 class="k7h"><b>${title}</b><i>${l.length}本</i></h2><div class="k7mg">${l.map(i => weekCell(x, i, false, false, false)).join("")}</div></section>` : "");
  const below = more("時刻なし・配信", rest, cur) + other.map(x => more("その他", x.list, x)).join("");
  if (!list.length) return `<div class="tvg"><div class="tvg-tabs">${tabs}</div><p class="tvg-none">この日の放送はありません</p>${below}</div>`;
  /* 時刻の範囲：その日の最初の番組の時〜最後の番組が終わる時 */
  const px = tvgPx();
  const st = i => mins(i.time);
  const h0 = Math.floor(Math.min(...list.map(st)) / 60);
  const h1 = Math.max(h0 + 2, Math.ceil(Math.max(...list.map(i => st(i) + airLen(i))) / 60));
  const top = m => (m - h0 * 60) * px;
  const hours = [];
  const lines = [];
  for (let h = h0; h <= h1; h++) {
    hours.push(`<span class="tvg-hl" style="top:${top(h * 60)}px">${h}:00</span>`);
    lines.push(`<div class="tvg-ln" style="top:${top(h * 60)}px"></div>`);
  }
  /* 同じ局で時間が重なる番組は横に並べる（レーン） */
  const block = (i, lane, lanes) => {
    const key = i.id + "@" + cur.k;
    const s = cur.day.getTime() + st(i) * 60000;
    const live = liveIds.has(key);
    const past = cur.k === String(t0) && s + airLen(i) * 60000 <= nowMs && !live;
    const nb = nextInfo(i).back.length;
    const eps = gridEps(i).replace(/<span class="pseal k7n">([^<]*)<\/span>/, "$1");
    const un = nb > 0 || spUnseen(i);
    const tag = live ? `<span class="tvg-on">ON AIR</span>` : key === nxId ? `<span class="tvg-nx">NEXT</span>` : "";
    return `<button type="button" class="tvg-pg${live ? " live" : ""}${past ? " past" : ""}${un ? " un" : ""}" data-id="${i.id}" style="top:${top(st(i))}px;height:${airLen(i) * px - 4}px;left:calc(${lane} * 100% / ${lanes});width:calc(100% / ${lanes} - 6px)"><span class="tvg-t">${esc(i.time)}${eps || un ? `<span class="tvg-e">${eps || "未視聴"}</span>` : ""}${tag}</span><span class="tvg-n">${esc(i.t)}</span></button>`;
  };
  const colHtml = cols
    .map(s => {
      const l = list.filter(i => tvgSt(i) === s).sort((a, b) => st(a) - st(b));
      const ends = [];
      const lane = l.map(i => {
        let k = ends.findIndex(e => e <= st(i));
        if (k < 0) k = ends.length;
        ends[k] = st(i) + airLen(i);
        return k;
      });
      const n = Math.max(1, ends.length);
      return `<div class="tvg-col">${l.map((i, k) => block(i, lane[k], n)).join("")}</div>`;
    })
    .join("");
  const heads = cols.map(s => `<div class="tvg-st">${logoImg(s)}<span>${esc(TVG_SHORT[s] || s)}</span></div>`).join("");
  /* 今の線（今日を見ているときだけ。深夜25時台は前の日の続きとして数える） */
  const nm = (nowMs - t0) / 60000;
  const nowLine = cur.k === String(t0) && nm >= h0 * 60 && nm <= h1 * 60 ? `<div class="tvg-now" style="top:${top(nm)}px"><span>${Math.floor(nm / 60)}:${String(Math.floor(nm % 60)).padStart(2, "0")}</span></div>` : "";
  const H = (h1 - h0) * 60 * px;
  return `<div class="tvg" style="--tvg-n:${cols.length}"><div class="tvg-tabs">${tabs}</div><div class="tvg-box"><div class="tvg-grid"><div class="tvg-hd"><div class="tvg-c0"></div>${heads}</div><div class="tvg-body" style="height:${H}px">${lines.join("")}<div class="tvg-c0">${hours.join("")}</div>${colHtml}${nowLine}</div></div></div>${below}</div>`;
};
/* 曜日の札を押すとその日へ */
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-tvday]");
  if (!b) return;
  TVG.day = b.dataset.tvday;
  render();
});
/* 開いたとき・日を変えたとき（1回だけ）：今日なら今の線、ほかの日は最初の番組が見えるところまで表の中を送る（スマホで放送のある局が右にあるときは横にも） */
new MutationObserver(() => {
  const box = document.querySelector(".tvg-box");
  if (!box || TVG.seen === TVG.day) return;
  TVG.seen = TVG.day;
  const pg = [...box.querySelectorAll(".tvg-pg")].sort((a, b) => a.offsetTop - b.offsetTop)[0];
  const n = box.querySelector(".tvg-now");
  const y = n ? n.offsetTop : pg ? pg.offsetTop : 0;
  box.scrollTop = Math.max(0, y - box.clientHeight * 0.3);
  const c0 = box.querySelector(".tvg-c0").offsetWidth;
  const x = pg ? pg.parentElement.offsetLeft - c0 : 0;
  box.scrollLeft = x + pg?.parentElement.offsetWidth > box.clientWidth ? x : 0;
}).observe(document.getElementById("main"), { childList: true, subtree: true });
