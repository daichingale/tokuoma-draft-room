export const fighters='マリオ|ドンキーコング|リンク|サムス|ダークサムス|ヨッシー|カービィ|フォックス|ピカチュウ|ルイージ|ネス|キャプテン・ファルコン|プリン|ピーチ|デイジー|クッパ|アイスクライマー|シーク|ゼルダ|ドクターマリオ|ピチュー|ファルコ|マルス|ルキナ|こどもリンク|ガノンドロフ|ミュウツー|ロイ|クロム|Mr.ゲーム&ウォッチ|メタナイト|ピット|ブラックピット|ゼロスーツサムス|ワリオ|スネーク|アイク|ポケモントレーナー|ディディーコング|リュカ|ソニック|デデデ|ピクミン&オリマー|ルカリオ|ロボット|トゥーンリンク|ウルフ|むらびと|ロックマン|Wii Fit トレーナー|ロゼッタ&チコ|リトル・マック|ゲッコウガ|Mii 格闘タイプ|Mii 剣術タイプ|Mii 射撃タイプ|パルテナ|パックマン|ルフレ|シュルク|クッパJr.|ダックハント|リュウ|ケン|クラウド|カムイ|ベヨネッタ|インクリング|リドリー|シモン|リヒター|キングクルール|しずえ|ガオガエン|パックンフラワー|ジョーカー|勇者|バンジョー&カズーイ|テリー|ベレト/ベレス|ミェンミェン|スティーブ/アレックス|セフィロス|ホムラ/ヒカリ|カズヤ|ソラ|？（RANDOM）'.split('|');
// RANDOM has its own card, but is not a fighter portrait.
export const playableFighterCount = fighters.length - 1;

// Existing fighter IDs, in DLC release order from Piranha Plant to Sora.
export const dlcFighterIds: readonly number[] = [74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85];

export function readExcludedDlc(value: unknown): number[] | null {
  if (!Array.isArray(value) || value.length > dlcFighterIds.length ||
      !value.every(id => typeof id === 'number' && dlcFighterIds.includes(id))) return null;
  return dlcFighterIds.filter(id => value.includes(id));
}

export const minimumFighters = 5;
export const playableFighterIds = Array.from({length: playableFighterCount}, (_, id) => id);

export function readExcludedFighters(value: unknown): number[] | null {
  if (!Array.isArray(value) || value.length > playableFighterCount ||
      !value.every(id => Number.isInteger(id) && id >= 0 && id < playableFighterCount)) return null;
  const excluded = new Set<number>(value);
  if (playableFighterCount - excluded.size < minimumFighters) return null;
  return playableFighterIds.filter(id => excluded.has(id));
}

export function draw(includeRandom = false, excludedFighters: readonly number[] = []) {
  // RANDOM is appended so existing fighter IDs stay stable.
  const poolSize = includeRandom ? fighters.length : playableFighterCount;
  const pool = Array.from({ length: poolSize }, (_, index) => index).filter(id => !excludedFighters.includes(id));
  const sample = new Uint32Array(1);
  for (let i = pool.length - 1; i > 0; i--) {
    const limit = Math.floor(4294967296 / (i + 1)) * (i + 1);
    do {
      crypto.getRandomValues(sample);
    } while (sample[0] >= limit);
    const j = sample[0] % (i + 1);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, minimumFighters);
}
