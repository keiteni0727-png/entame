/* ===================== AniList から作品の情報を取る（画面には触らない） =====================
   AniList（https://anilist.co）：作品の検索・放送日時・縦画像・公式サイト・配信のリンク・続編などのつながり・これから始まる新作。
   無料・登録なしで使える（1分に30回くらいまで）。あるのはアニメだけ（ドラマは対象外）。放送局・サブタイトル・主題歌は取れない */
(() => {
  const AL_URL = "https://graphql.anilist.co";

  /* 問い合わせの順番待ち：AniList は1分に30回くらいまでなので、全部をここに並べて間をあけて送る。
     lv：0＝押した操作・いま見ている一覧（先に、すぐ送る）／1＝新作の確認／2＝裏で調べるもの（★・関連作品のつながり）。
     裏のものは1分に CAP[lv] 回までにして、押した操作の分を残しておく */
  const GAP = [0, 1000, 2500],
    CAP = [28, 22, 22];
  const queue = [];
  let sent = [], // 直近1分に送った時刻
    lastBg = 0, // 裏のものを最後に送った時刻
    until = 0, // 断られたときに、ここまで待つ
    timer = 0;
  const pump = () => {
    clearTimeout(timer);
    timer = 0;
    while (queue.length) {
      const now = Date.now();
      sent = sent.filter(t => now - t < 60e3);
      const lv = Math.min(...queue.map(x => x.lv));
      const full = sent.length >= CAP[lv] ? sent[sent.length - CAP[lv]] + 60e3 : 0;
      const at = Math.max(until, full, lv ? lastBg + GAP[lv] : 0);
      if (at > now) return void (timer = setTimeout(pump, at - now + 20));
      sent.push(now);
      if (lv) lastBg = now;
      queue.splice(queue.findIndex(x => x.lv === lv), 1)[0].go();
    }
  };
  const turn = lv => new Promise(go => (queue.push({ lv, go }), pump()));

  /* 返事がないときは15秒であきらめる（「読み込み中…」のまま止まらないように） */
  async function send(query, variables) {
    const ac = typeof AbortController === "function" ? new AbortController() : null;
    const t = ac && setTimeout(() => ac.abort(), 15e3);
    try {
      const r = await fetch(AL_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ query, variables }),
        signal: ac ? ac.signal : undefined,
      });
      return { r, j: await r.json().catch(() => null) };
    } finally {
      clearTimeout(t);
    }
  }
  /* 送る。回数の制限で断られたら（429）、言われた秒数（なければ1分）待って2回まで送り直す。
     断られた返事をブラウザが読ませてくれず、ただの通信エラーに見えることもあるので、直前にたくさん送っていたときも同じに扱う */
  async function gql(query, variables, lv = 0) {
    for (let n = 0; ; n++) {
      await turn(lv);
      let x, err;
      try {
        x = await send(query, variables);
      } catch (e) {
        err = e;
      }
      const limited = x ? x.r.status === 429 : err.name === "TypeError" && navigator.onLine !== false && sent.length >= 15;
      if (limited && n < 2) {
        const s = x ? +x.r.headers.get("Retry-After") : 0;
        until = Math.max(until, Date.now() + (s > 0 && s <= 120 ? s + 1 : 61) * 1000);
        globalThis.aluTick?.();
        continue;
      }
      if (err) throw err;
      if (!x.r.ok || !x.j || x.j.errors) throw new Error((x.j && x.j.errors && x.j.errors[0] && x.j.errors[0].message) || `AniList ${x.r.status}`);
      return x.j.data;
    }
  }

  const BASE = `id title{native romaji english} synonyms format status episodes duration season seasonYear
    startDate{year month day} endDate{year month day} coverImage{extraLarge large medium} countryOfOrigin isAdult`;
  const REL = `relations{edges{relationType node{id type format title{native romaji english} synonyms}}}`;

  /* 探す言葉が AniList のURLなら、その作品番号（ほかの言葉なら0） */
  const urlId = q => +(/anilist\.co\/anime\/(\d+)/i.exec(q) || [])[1] || 0;
  async function byId(id) {
    const d = await gql(`query($id:Int){Page(perPage:1){media(id:$id,type:ANIME){${BASE}}}}`, { id });
    return d.Page.media;
  }

  /* タイトルで探す（日本語・ローマ字どちらでも）。成人向けは出さない。
     AniList のURLを貼ったときは、その作品だけを出す（タイトルでは出ない成人向け扱いの作品も、これでつなげる） */
  async function search(q) {
    const id = urlId(q);
    if (id) return byId(id);
    const d = await gql(
      `query($q:String){Page(perPage:12){media(search:$q,type:ANIME,isAdult:false,sort:SEARCH_MATCH){${BASE}}}}`,
      { q },
    );
    return d.Page.media;
  }

  /* 1作品のくわしい情報：各話の放送日時・公式サイト／配信サイトのリンク・つながり */
  async function detail(id) {
    const d = await gql(
      `query($id:Int){Media(id:$id){${BASE} ${REL}
        externalLinks{site url type language} description(asHtml:false) genres averageScore
        airingSchedule(perPage:50){nodes{episode airingAt}}}}`,
      { id },
    );
    return d.Media;
  }

  /* 作品詳細の SERIES 用：その作品と、直接つながっているアニメ（放送時期・小さい画像つき） */
  const NODE = `id type format status title{native romaji english} synonyms seasonYear startDate{year month day} coverImage{medium}`;
  async function rels(id) {
    const d = await gql(`query($id:Int){Media(id:$id){${NODE} relations{edges{relationType node{${NODE}}}}}}`, { id });
    const m = d.Media;
    return { cur: m, list: (m.relations?.edges || []).filter(e => e.node.type === "ANIME").map(e => ({ ...e.node, rel: e.relationType })) };
  }

  /* おすすめの「関連作品」用：まとめて50件までの作品の、つながっているアニメ（一覧と小窓に出す情報つき） → { 番号: [{ rel, node }] } */
  async function relsOf(ids) {
    const d = await gql(
      `query($ids:[Int]){Page(perPage:50){media(id_in:$ids,type:ANIME){id relations{edges{relationType node{id type isAdult format status episodes duration season seasonYear
        title{native romaji} startDate{year month day} endDate{year month day} coverImage{large} averageScore popularity}}}}}}`,
      { ids },
      2,
    );
    const out = {};
    d.Page.media.forEach(m => (out[m.id] = (m.relations?.edges || []).filter(e => e.node.type === "ANIME").map(e => ({ rel: e.relationType, node: e.node }))));
    return out;
  }

  /* 新作の一覧：開始日が a より後・b より前（YYYYMMDD の数字）の作品と、開始日が未定・先の作品（どちらも人気順）。日本の作品だけ。
     点数・リスト数・ジャンル・配信サイトのリンク・つながり（おすすめと同じ中身）と、来クールの番組表のための次の放送の日時も一緒に取る */
  async function upcoming(a, b) {
    const q = `query($p:Int,$a:FuzzyDateInt,$b:FuzzyDateInt,$st:MediaStatus){Page(page:$p,perPage:50){pageInfo{hasNextPage}
      media(type:ANIME,isAdult:false,countryOfOrigin:"JP",startDate_greater:$a,startDate_lesser:$b,status:$st,sort:POPULARITY_DESC){${BASE} averageScore popularity genres externalLinks{site type} nextAiringEpisode{airingAt episode} ${REL}}}}`;
    const out = new Map();
    const run = async (vars, pages) => {
      for (let p = 1; p <= pages; p++) {
        const d = await gql(q, { ...vars, p }, 1);
        d.Page.media.forEach(m => out.set(m.id, m));
        if (!d.Page.pageInfo.hasNextPage) break;
      }
    };
    await run({ a, b }, 8);
    await run({ st: "NOT_YET_RELEASED" }, 3);
    return [...out.values()];
  }

  /* おすすめ：50件ずつ（続編などを外すと減るので多めに）。前の作品とのつながり・配信サイトのリンクも一緒に取る。日本の作品だけ・成人向けとこれから放送の作品は出さない。
     o＝{ page, sort, formats, scoreMin, popMin, season, seasonYear, startA, startB }（点数・人数は AniList の「〜より大きい」に合わせて1引く。
     startA・startB は開始日の範囲：YYYYMMDD の「より後・より前」）
     同じ点数の作品の並びが毎回変わらないように、2つ目の並びは作品番号 */
  async function recommend(o) {
    /* 使う条件だけを入れる（空の条件を null で送ると、AniList はエラーにしたり「値がない作品」で絞ったりするため） */
    const A = [
      ["s", "[MediaSort]", "sort", [o.sort, "ID_DESC"]],
      ["f", "[MediaFormat]", "format_in", o.formats],
      ["y", "Int", "seasonYear", o.seasonYear],
      ["se", "MediaSeason", "season", o.season],
      ["da", "FuzzyDateInt", "startDate_greater", o.startA],
      ["db", "FuzzyDateInt", "startDate_lesser", o.startB],
      ["sc", "Int", "averageScore_greater", o.scoreMin ? o.scoreMin - 1 : null],
      ["po", "Int", "popularity_greater", o.popMin ? o.popMin - 1 : null],
    ].filter(x => x[3] != null && x[3] !== 0);
    const q = `query($p:Int${A.map(x => `,$${x[0]}:${x[1]}`).join("")}){Page(page:$p,perPage:50){pageInfo{hasNextPage}
      media(type:ANIME,isAdult:false,countryOfOrigin:"JP",status_not:NOT_YET_RELEASED${A.map(x => `,${x[2]}:$${x[0]}`).join("")}){id title{native romaji english} synonyms format status episodes duration season seasonYear startDate{year month day} endDate{year month day} coverImage{large medium} averageScore popularity genres externalLinks{site type} relations{edges{relationType node{id type title{native romaji english} synonyms}}}}}}`;
    const v = { p: o.page };
    A.forEach(x => (v[x[0]] = x[3]));
    const d = await gql(q, v);
    return { list: d.Page.media, more: !!d.Page.pageInfo.hasNextPage };
  }

  /* 登録済みの作品の点数・リスト数：作品番号をまとめて50件まで聞く → { 番号: [点数, リスト数] } */
  async function stats(ids) {
    const out = {};
    const d = await gql(`query($ids:[Int]){Page(perPage:50){media(id_in:$ids,type:ANIME){id averageScore popularity}}}`, { ids }, 2);
    d.Page.media.forEach(m => (out[m.id] = [m.averageScore || 0, m.popularity || 0]));
    return out;
  }

  /* 小窓の原作・制作会社・PV（1作品ずつ） */
  async function more(id) {
    const d = await gql(`query($id:Int){Media(id:$id){id source studios(isMain:true){nodes{name}} trailer{id site thumbnail} }}`, { id: +id });
    const m = d.Media || {};
    return { src: m.source || "", st: (m.studios?.nodes || []).map(n => n.name).slice(0, 2), tr: m.trailer && m.trailer.id ? { id: m.trailer.id, site: m.trailer.site, th: m.trailer.thumbnail || "" } : null };
  }

  /* 画像を取り出す（貼り付けと同じ流れで縮小して保存するため） */
  async function image(url) {
    /* 画面に <img> で出した同じ画像の控えは、中身を取り出す許可（CORS）が付いていないことがあり、使い回すと失敗する。必ず取り直す */
    const r = await fetch(url, { cache: "reload" });
    if (!r.ok) throw new Error(`画像 ${r.status}`);
    return r.blob();
  }

  /* 断られて待っている間か（更新中のお知らせに出す） */
  const waiting = () => until > Date.now();

  globalThis.AL = { gql, waiting, search, detail, rels, relsOf, upcoming, recommend, stats, more, image };
})();
