/* ===================== AniList から作品の情報を取る（画面には触らない） =====================
   AniList（https://anilist.co）：作品の検索・放送日時・縦画像・公式サイト・配信のリンク・続編などのつながり・これから始まる新作。
   無料・登録なしで使える（1分に30回くらいまで）。あるのはアニメだけ（ドラマは対象外）。放送局・サブタイトル・主題歌は取れない */
(() => {
  const AL_URL = "https://graphql.anilist.co";

  /* 返事がないときは15秒であきらめる（「読み込み中…」のまま止まらないように） */
  async function gql(query, variables) {
    const ac = typeof AbortController === "function" ? new AbortController() : null;
    const t = ac && setTimeout(() => ac.abort(), 15e3);
    const r = await fetch(AL_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ query, variables }),
      signal: ac ? ac.signal : undefined,
    }).finally(() => clearTimeout(t));
    const j = await r.json().catch(() => null);
    if (!r.ok || !j || j.errors) throw new Error((j && j.errors && j.errors[0] && j.errors[0].message) || `AniList ${r.status}`);
    return j.data;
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
        const d = await gql(q, { ...vars, p });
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

  /* 登録済みの作品の点数・リスト数：作品番号をまとめて50件ずつ聞く → { 番号: [点数, リスト数] } */
  async function stats(ids) {
    const out = {};
    for (let n = 0; n < ids.length; n += 50) {
      const d = await gql(`query($ids:[Int]){Page(perPage:50){media(id_in:$ids,type:ANIME){id averageScore popularity}}}`, { ids: ids.slice(n, n + 50) });
      d.Page.media.forEach(m => (out[m.id] = [m.averageScore || 0, m.popularity || 0]));
    }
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
    const r = await fetch(url);
    if (!r.ok) throw new Error(`画像 ${r.status}`);
    return r.blob();
  }

  globalThis.AL = { gql, search, detail, rels, relsOf, upcoming, recommend, stats, more, image };
})();
