export const fighters='マリオ|ドンキーコング|リンク|サムス|ダークサムス|ヨッシー|カービィ|フォックス|ピカチュウ|ルイージ|ネス|キャプテン・ファルコン|プリン|ピーチ|デイジー|クッパ|アイスクライマー|シーク|ゼルダ|ドクターマリオ|ピチュー|ファルコ|マルス|ルキナ|こどもリンク|ガノンドロフ|ミュウツー|ロイ|クロム|Mr.ゲーム&ウォッチ|メタナイト|ピット|ブラックピット|ゼロスーツサムス|ワリオ|スネーク|アイク|ポケモントレーナー|ディディーコング|リュカ|ソニック|デデデ|ピクミン&オリマー|ルカリオ|ロボット|トゥーンリンク|ウルフ|むらびと|ロックマン|Wii Fit トレーナー|ロゼッタ&チコ|リトル・マック|ゲッコウガ|Mii 格闘タイプ|Mii 剣術タイプ|Mii 射撃タイプ|パルテナ|パックマン|ルフレ|シュルク|クッパJr.|ダックハント|リュウ|ケン|クラウド|カムイ|ベヨネッタ|インクリング|リドリー|シモン|リヒター|キングクルール|しずえ|ガオガエン|パックンフラワー|ジョーカー|勇者|バンジョー&カズーイ|テリー|ベレト/ベレス|ミェンミェン|スティーブ/アレックス|セフィロス|ホムラ/ヒカリ|カズヤ|ソラ|？（RANDOM）'.split('|');
// RANDOM has its own card, but is not a fighter portrait.
export const playableFighterCount = fighters.length - 1;

export function draw(includeRandom = false) {
  // RANDOM is appended so existing fighter IDs stay stable.
  const poolSize = includeRandom ? fighters.length : playableFighterCount;
  const pool = Array.from({ length: poolSize }, (_, index) => index);
  const sample = new Uint32Array(1);
  for (let i = pool.length - 1; i > 0; i--) {
    const limit = Math.floor(4294967296 / (i + 1)) * (i + 1);
    do {
      crypto.getRandomValues(sample);
    } while (sample[0] >= limit);
    const j = sample[0] % (i + 1);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 5);
}
