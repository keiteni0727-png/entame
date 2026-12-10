/* テスト環境だけで試す改修（本番の関数を上書きして試す）
   改修案（2026-12-10〜）：スマホの今週の番組表を小さいカードに（案A）。見た目は lib-plus.css。
   「見た」ボタンは「✓ 4話」と短く（タイトルの幅を空ける。PC の表は前のまま） */
const _weekCardT = weekCard;
weekCard = function (...a) {
  const h = _weekCardT.apply(this, a);
  return h.replace(/(class="u-btn pri wc-tick" data-tick="[^"]*"[^>]*>[\s\S]*?)を見た<\/button>/, "$1</button>");
};
