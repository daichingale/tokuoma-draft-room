import {miniGameTitles} from './title-mini-games';
import {title} from './title-definition';
import {siteUseTitles} from './title-site-expansion';
import {fighterMasteryTitles} from './title-fighter-mastery';
import {communityChallengeTitles} from './title-community-challenges';
import {extraTitles} from './title-expansion';

// The order determines the permanent collection number. Add new entries at the end.
export const profileTitles=[
  // 001–010 · Entry and profile
  title('registered','ようこそ、特おまへ','交流帳にプロフィールを作る','registered'),
  title('fighter-card','参戦準備完了','好きなキャラ・メイン・苦手なキャラを登録','card'),
  title('three-mains','三本柱','メインキャラを3体登録','mains',3),
  title('weakness-list','苦手も戦略のうち','苦手なキャラを3体登録','difficult',3),
  title('playstyle','流儀あり','プロフィールにプレイスタイルを登録する','style'),
  title('meetup-time','待ち合わせ上手','プロフィールによく遊ぶ時間を書く','available'),
  title('first-match','初陣','特おまで1戦記録','games'),
  title('first-win','勝利の味','特おまで初勝利','wins'),
  title('first-round','ラウンド完走','特おまで1ラウンド完了','rounds'),
  title('first-round-win','勝ち名乗り','特おまで初のラウンド勝利','roundWins'),

  // 011–026 · Long-term records
  title('ten-games','ウォーミングアップ完了','特おまで通算10戦記録','games',10),
  title('regular','特おまの常連','特おまで通算20戦記録','games',20),
  title('fifty-games','折り返しの50戦','特おまで通算50戦記録','games',50),
  title('veteran','百戦錬磨','特おまで通算100戦記録','games',100),
  title('two-hundred-games','まだまだ対戦中','特おまで通算200戦記録','games',200),
  title('five-hundred-games','終わらない対戦会','特おまで通算500戦記録','games',500),
  title('ten-wins','勝ち星二桁','特おまで通算10勝','wins',10),
  title('twenty-five-wins','星を集める人','特おまで通算25勝','wins',25),
  title('fifty-wins','勝利の折り返し','特おまで通算50勝','wins',50),
  title('hundred-wins','百勝の証','特おまで通算100勝','wins',100),
  title('underdog','逆風の挑戦者','特おまで通算10敗','losses',10),
  title('fifty-losses','負けから学ぶ者','特おまで通算50敗','losses',50),
  title('ten-rounds','ラウンド慣れ','特おまで通算10ラウンド完了','rounds',10),
  title('thirty-rounds','通し稽古','特おまで通算30ラウンド完了','rounds',30),
  title('ten-round-wins','リングの勝ち越し屋','特おまで通算10ラウンド勝利','roundWins',10),
  title('fifty-round-wins','リングの覇者','特おまで通算50ラウンド勝利','roundWins',50),

  // 027–042 · Stocks, streaks and positions
  title('stock-hunter','ストックハンター','特おまで通算30ストック獲得','taken',30),
  title('hundred-stocks','百ストックの収穫','特おまで通算100ストック獲得','taken',100),
  title('three-hundred-stocks','ストック長者','特おまで通算300ストック獲得','taken',300),
  title('thousand-stocks','千ストックの男爵','特おまで通算1,000ストック獲得','taken',1000),
  title('hundred-lost-stocks','空に消えた100ストック','特おまで通算100ストック失う','lost',100),
  title('three-win-streak','波に乗った','試合単位で3連勝する','maxWinStreak',3),
  title('five-win-streak','勝利が止まらない','試合単位で5連勝する','maxWinStreak',5),
  title('eight-win-streak','八連星','試合単位で8連勝する','maxWinStreak',8),
  title('five-loss-streak','次こそは','試合単位で5連敗する','maxLossStreak',5),
  title('ten-loss-streak','絶不調のエース','試合単位で10連敗する','maxLossStreak',10),
  title('three-round-streak','三連冠','ラウンド単位で3連勝する','maxRoundStreak',3),
  title('five-round-streak','五連覇','ラウンド単位で5連勝する','maxRoundStreak',5),
  title('three-round-loss-streak','諦めるにはまだ早い','ラウンド単位で3連敗する','maxRoundLossStreak',3),
  title('lead-wins','開幕の仕事人','先鋒で通算10試合勝つ','firstWins',10),
  title('middle-wins','中継ぎの名手','中堅で通算10試合勝つ','middleWins',10),
  title('anchor-wins','大将の背中','大将で通算10試合勝つ','lastWins',10),

  // 043–062 · Exact battle patterns
  title('three-stock-game','ストック無傷の3タテ','1試合で3ストック取り、3ストック残して勝つ','perfectGames'),
  title('ten-three-stock-games','三つ星コレクター','1試合で3ストック取って3ストック残す勝利を10回','perfectGames',10),
  title('one-stock-game','残り一本','残り1ストックで試合に勝つ','oneStockWins'),
  title('ten-one-stock-games','薄氷の達人','残り1ストックで通算10試合勝つ','oneStockWins',10),
  title('one-stock-round','土俵際の勝者','残り1ストックでラウンドに勝つ','lastStockRound'),
  title('five-one-stock-rounds','紙一重の常連','残り1ストックでラウンドに5回勝つ','lastStockRound',5),
  title('lead-sweep','先鋒だけで十分','先鋒だけで相手3体に勝ってラウンドを取る','sweep'),
  title('middle-sweep','中堅が主役','先鋒を失ったあと、中堅だけで相手3体に勝つ','middleSweep'),
  title('reverse-sweep','大将の大逆転','先鋒と中堅を失ったあと、大将だけで相手3体に勝つ','reverseSweep'),
  title('last-stock-reverse','背水の三人抜き','最初の2試合に負け、大将で逆転して残り1ストックで勝つ','underdogWin'),
  title('three-clutch-games','崖っぷち三連発','1ラウンドで、勝った3試合すべてが残り1ストック','threeOneStockWins'),
  title('no-stock-round','鉄壁の9ストック','ストックを1つも失わずラウンドに勝つ','noStockLost'),
  title('two-stock-sweep','2スト残しの先鋒','3試合でラウンドに勝ち、先鋒の残りがちょうど2ストック','twoRemainingSweep'),
  title('all-fighters-round','全員に出番あり','自分の3体すべてが出場したラウンドで勝つ','allFightersWin'),
  title('all-fighters-score','全員が仕事した','自分の3体すべてが1ストック以上取り、ラウンドに勝つ','allScore'),
  title('all-fighters-win','三人で三勝','自分の3体がそれぞれ1試合ずつ勝ち、ラウンドに勝つ','threeWinningFighters'),
  title('five-game-round','フルセット','5試合目までもつれたラウンドを完了','fullRound'),
  title('five-game-winner','最終戦の勝負師','5試合目までもつれたラウンドに勝つ','fullRoundWin'),
  title('eight-stock-loss','8スト取っても届かない','相手から8ストック取ってラウンドに負ける','eightStockLoss'),
  title('first-down-comeback','出遅れからの逆転','初戦に負けてからラウンドに勝つ','firstDownWin'),

  // 063–080 · Fighter and draft patterns
  title('mirror-win','鏡の向こうの自分','同じキャラ同士の対戦で勝つ','sameFighterWins'),
  title('mirror-five','鏡割り五番勝負','同じキャラ同士の対戦で5回勝つ','sameFighterWins',5),
  title('favorite-win','推しで勝つ','好きなキャラに登録したキャラで勝つ','favoriteWins'),
  title('favorite-ten-wins','推しと二人三脚','好きなキャラに登録したキャラで通算10勝','favoriteWins',10),
  title('favorite-lead','推しが先陣','好きなキャラを先鋒に置いてラウンドに勝つ','favoriteLeadWins'),
  title('favorite-anchor','最後は推しに託す','好きなキャラを大将に置き、出場したうえでラウンドに勝つ','favoriteAnchorWins'),
  title('main-wins','メインの見せ場','メインに登録したキャラで通算5勝','mainWins',5),
  title('difficult-win','苦手に一矢','苦手に登録した相手キャラに勝つ','difficultWins'),
  title('difficult-ten','苦手対策の成果','苦手に登録した相手キャラに通算10勝','difficultWins',10),
  title('bench-mains','メインはベンチで応援','候補にメインがいるとき、メインを1体も選ばずラウンドに勝つ','mainBenchWins'),
  title('last-three-picks','候補の下三段','候補5体の表示順で3・4・5番目だけを選出してラウンドに勝つ','widePickWins'),
  title('ten-fighters','お試し十人衆','10種類のキャラで実際に対戦する','used',10),
  title('thirty-fighters','キャラ巡りの旅人','30種類のキャラで実際に対戦する','used',30),
  title('fifty-fighters','五十人分の手癖','50種類のキャラで実際に対戦する','used',50),
  title('ten-winning-fighters','誰でも勝ち筋がある','10種類のキャラで1勝以上する','differentFightersWon',10),
  title('twenty-beaten-fighters','相手キャラ図鑑','20種類の相手キャラに1勝以上する','beaten',20),
  title('five-same-fighter','一人で五連星','同じキャラで試合に5連勝する','maxSameFighter',5),
  title('mii-wins','カスタムの勝ち星','Miiのいずれかで通算3勝','miiWins',3),

  // 081–091 · Opponents, rooms and time
  title('three-rooms','部屋を渡る人','3つの部屋で対戦を記録','rooms',3),
  title('ten-rooms','特おまの旅人','10個の部屋で対戦を記録','rooms',10),
  title('five-opponents','はじめまして五連発','異なる5人と対戦を記録','opponents',5),
  title('ten-opponents','対戦相手は十人十色','異なる10人と対戦を記録','opponents',10),
  title('rival-rounds','もう一戦いこう','同じ相手と5ラウンド分の試合を記録','rivalRounds',5),
  title('three-days','また来たよ','日本時間で異なる3日に対戦を記録','days',3),
  title('ten-days','特おま日和','日本時間で異なる10日に対戦を記録','days',10),
  title('ten-in-a-day','今日、何戦目？','日本時間の同じ日に10試合記録','busyDay',10),
  title('late-night','深夜のリング','日本時間の午前0時〜5時前に対戦を記録','nightDays'),
  title('morning','朝練スマブラ','日本時間の午前5時〜10時前に対戦を記録','morningDays'),
  title('weekend','週末組','日本時間の異なる3つの土日の日付に対戦を記録','weekendDays',3),

  // 092–111 · Community and late discoveries
  title('diarist','対戦日記作家','対戦日記を1件公開','diaries'),
  title('chronicler','特おまの語り部','対戦日記を5件公開','diaries',5),
  title('diary-ten','対戦記録係','対戦日記を10件公開','diaries',10),
  title('diary-twenty-five','特おま文庫','対戦日記を25件公開','diaries',25),
  title('diary-rooms','遠征日誌','異なる3部屋の対戦を日記にする','diaryRooms',3),
  title('diary-days','三日分のしおり','日本時間で異なる3日に対戦日記を公開','diaryDays',3),
  title('diary-long','長文失礼します','300文字以上の対戦日記を公開','longDiaries'),
  title('diary-win','勝った日の記念写真','自分が勝ったラウンドの日記を公開','wonDiaries'),
  title('diary-loss','負けた日も書き残す','自分が負けたラウンドの日記を公開','lostDiaries'),
  title('diary-marathon','本日の日記三部作','日本時間の同じ日に対戦日記を3件公開','diaryDayMax',3),
  title('introducer','紹介上手','贈った紹介文が1件公開される','introductions'),
  title('intro-three','窓の紹介係','贈った紹介文が3件公開される','introductions',3),
  title('intro-five','みんなの紹介屋','贈った紹介文が5件公開される','introductions',5),
  title('intro-received','ひとことの贈り物','もらった紹介文を1件公開する','received'),
  title('intro-received-three','他己紹介の名刺','もらった紹介文を3件公開する','received',3),
  title('footprints','キリ番の宿','自分のプロフィールの足あとが10件に到達','visits',10),
  title('fifty-footprints','人の集まる玄関','自分のプロフィールの足あとが50件に到達','visits',50),
  title('hundred-footprints','足あと百景','自分のプロフィールの足あとが100件に到達','visits',100),
  title('ness-ten','PK勝ち星','ネスで通算10勝','nessWins',10),
  title('twenty-winning-lineups','二十通りの勝ち方','順番の違いを除いた異なる20組の選出でラウンドに勝つ','winnerLineups',20),

  // 112–131 · Decisive games, narrow defeats and the comment box
  title('three-stock-loss','完封された夜','1試合で1ストックも取れず、相手に3ストック残される','sweptGames'),
  title('three-stock-loss-five','五度目の静寂','相手に3ストックを残されて負ける試合を5回記録','sweptGames',5),
  title('three-stock-loss-ten','それでもリングに立つ','相手に3ストックを残されて負ける試合を10回記録','sweptGames',10),
  title('jv3-win','無傷の閃光','JV3を決めた試合を記録','jv3Wins'),
  title('jv3-win-three','3タテおかわり自由','3タテを通算3回決める','perfectGames',3),
  title('jv3-loss','触れられなかった背中','JV3を決められた試合を記録','jv3Losses'),
  title('jv3-loss-three','ストック返却窓口','3タテを通算3回決められる','sweptGames',3),
  title('jv3-both','3タテ両面焼き','3タテを決めた試合と決められた試合を1回ずつ記録する','threeStockBoth'),
  title('lead-sweep-loss','先鋒が帰らない','相手の先鋒1体に自分の3体すべてを倒される','leadSweepLosses'),
  title('reverse-sweep-loss','あと一人だったのに','相手の先鋒・中堅を倒したあと、相手の大将1体に逆転される','reverseSweepLosses'),
  title('last-stock-reverse-loss','勝ったと思った','相手の大将1体に逆転され、相手が残り1ストックでラウンド終了','lastStockReverseLosses'),
  title('narrow-loss-ten','薄氷の向こう側','相手の残り1ストックで試合に10回負ける','narrowLosses',10),
  title('no-stock-round-loss','冬の9ストック','相手のストックを1つも取れずラウンドに負ける','noStockRoundLosses'),
  title('comment-ten','コメント欄に出没','特おまの部屋でコメントを通算10回投稿','comments',10),
  title('comment-fifty','画面を流れる声','特おまの部屋でコメントを通算50回投稿','comments',50),
  title('comment-two-hundred','コメント欄の主','特おまの部屋でコメントを通算200回投稿','comments',200),
  title('preset-ten','返しの引き出し','定型文ボタンから通算10回投稿','presets',10),
  title('preset-mage','定型文の魔術師','定型文ボタンから通算30回投稿','presets',30),
  title('preset-variety','語彙の万華鏡','異なる12種類の定型文をボタンから投稿','presetVariety',12),
  title('spectator-commentary','観戦席の実況席','観戦席からコメントを通算20回投稿','spectatorComments',20),

  ...extraTitles,
  ...siteUseTitles,
  ...fighterMasteryTitles,
  ...communityChallengeTitles,
  ...miniGameTitles,
];

const names=new Map(profileTitles.map(({id,name})=>[id,name]));
export const titleLabel=(id:string|null|undefined)=>id?names.get(id):undefined;

export function titleCollection(earned:readonly string[]){
  const unlocked=new Set(earned);
  return profileTitles.map((title,index)=>{
    const owned=unlocked.has(title.id);
    const neighboring=[profileTitles[index-1],profileTitles[index+1]].some(other=>other&&unlocked.has(other.id));
    return {number:index+1,id:owned?title.id:null,name:owned?title.name:'？？？',
      miniGame:title.id.startsWith('mini-'),
      condition:owned||neighboring?title.condition:'？？？'};
  });
}
