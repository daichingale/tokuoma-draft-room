import {fighters,playableFighterCount} from '../../fighters';
import type {RoundChallenge} from './title-challenges';
import {challenge,title} from './title-definition';
import {lineupKey,type TitleMetric} from './title-progress';

type Ladder<T>=[key:T,condition:(goal:number)=>string,goals:readonly number[],names:readonly string[]];
const number=(value:number)=>value.toLocaleString('ja-JP');
const count=(action:string,unit='回')=>(goal:number)=>action.replace('#',number(goal)+unit);

const ladders:Ladder<TitleMetric>[]=[
  ['games',count('特おまで通算#試合を記録',''),[5,75,300,1000,2500],['まずは一服','リング通い中','対戦台に私物あり','ミレニアム・ファイター','輪廻闘場の住人']],
  ['wins',count('特おまで通算#','勝'),[3,75,200,500,1000],['ビギナーズ・トロフィー','勝ち星の在庫あり','蒼天の二百星','勝利請負人','VICTORY ARCHIVE']],
  ['losses',count('特おまで通算#','敗'),[3,25,75,150,500],['リザルトは見ました','いい経験でした係','今日も敗北は新鮮','灰より還る者','負けの殿堂入り']],
  ['rounds',count('特おまで通算#完了','ラウンド'),[3,20,60,150,500],['三本締め','セット・コレクター','対戦表の常駐枠','ラウンド巡礼者','ROUND INFINITY']],
  ['roundWins',count('特おまで通算#勝利','ラウンド'),[3,20,75,150,300],['王冠のお試し期間','金帯の交渉人','凱旋する三人衆','終幕の統治者','CROWN JUGGERNAUT']],
  ['taken',count('特おまで通算#奪う','ストック'),[9,60,500,2000,5000],['ストック回収係','いただきストック','墓標の収穫祭','STOCK RAID','万象を喰らう顎']],
  ['lost',count('特おまで通算#失う','ストック'),[9,30,300,1000,3000],['ストックが留守','溶ける資産運用','ストックの風来坊','損切りの錬金術師','消失点の支配者']],
  ['maxWinStreak',count('試合単位で#する','連勝'),[2,4,6,12,20],['ツー・オン・ファイア','四重奏の開幕','六花の連閃','止まらない暴走列車','UNBROKEN CHAIN']],
  ['maxLossStreak',count('試合単位で#する','連敗'),[2,4,7,12,20],['そろそろ勝ちます','リザルト閉じるの速い','なぜか席が空かない','十二敗の不死鳥','連敗が本体']],
  ['maxRoundStreak',count('ラウンド単位で#する','連勝'),[2,4,6,8,12],['ダブル・クラウン','四輪の覇道','六角の覇紋','八冠の凱旋','リングの絶対王政']],
  ['maxRoundLossStreak',count('ラウンド単位で#する','連敗'),[2,4,5,8,12],['イスが温まりました','勝利とすれ違い通信','敗北保険未加入','リングに住民票','不滅の再挑戦者']],
  ['perfectGames',count('3ストック取って3ストック残す試合に#勝つ'),[2,4,7,15,30],['白紙のスコアカード','三つの盾','無欠の七星','三連の処刑台','TRIPLE CHECKMATE']],
  ['sweptGames',count('1ストックも取れず相手に3ストック残される試合を#記録'),[2,4,7,15,30],['タッチ判定どこ','握手会だと思ってた','全ストック有給休暇','3タテの受け身','記録上は参加']],
  ['noStockLost',count('1ストックも失わずラウンドに#勝つ（9タテ）'),[2,3,5,10,20],['九つのストック、予備なし','三冊目の九魂封印録','NINE STOCK REQUIEM','九重の玉座','残機無傷の終末論']],
  ['noStockRoundLosses',count('1ストックも取れずラウンドに#負ける（9タテ）'),[2,3,5,10,20],['九スト納品伝票','おためし敗北パック','相手の残機が実家','0点の殿堂','九魂空輸サービス']],
  ['oneStockWins',count('残り1ストックで通算#勝つ','試合'),[2,5,15,30,60],['ライフ残高ギリギリ','一命の剣客','LAST LIFE','薄氷を渡る影','境界線の不死者']],
  ['narrowLosses',count('相手の残り1ストックで通算#負ける','試合'),[1,3,5,15,30],['あと一発だった部','誤差ということで','トドメ在庫切れ','SO CLOSE','あと一歩の記念碑']],
  ['firstWins',count('先鋒で通算#勝つ','試合'),[1,5,20,40,80],['一番のり','開幕ダッシュ勢','先陣の蒼槍','FIRST STRIKE','黎明の先導者']],
  ['middleWins',count('中堅で通算#勝つ','試合'),[1,5,20,40,80],['次の方どうぞ','中堅は見た','ミドルレンジの匠','真ん中の反乱軍','中継ぎの大黒柱']],
  ['lastWins',count('大将で通算#勝つ','試合'),[1,5,20,40,80],['控室から参上','最後のバトン','ANCHOR MODE','終端に立つ影','万策の最終兵器']],
  ['sweep',count('先鋒だけで相手3体を倒して#ラウンドに勝つ'),[2,3,5,10,20],['後ろ二人は休日','先鋒だけ定時退社','開門即終幕','ONE-MAN OPENING','一騎にして万軍']],
  ['middleSweep',count('中堅だけで相手3体を倒して#ラウンドに勝つ'),[2,3,5,10,20],['先鋒のお礼参り','大将の出勤取り消し','中幕の破軍','MIDSET MASSACRE','中堅で物語が終わる']],
  ['reverseSweep',count('大将だけで相手3体を倒して#ラウンドに勝つ'),[2,3,5,10,20],['最後のひと仕事','逆転の三重奏','REVERSE ENGINE','黄昏からの凱歌','終焉を覆す者']],
  ['leadSweepLosses',count('相手の先鋒1体に全員倒されるラウンドを#記録'),[2,3,5,10,20],['相手の中堅どなた','先鋒通行止め','開幕閉店セット','三人そろって面接落ち','序章で全滅']],
  ['reverseSweepLosses',count('相手の大将1体に逆転されるラウンドを#記録'),[2,3,5,10,20],['拍手が早かった','勝ち確の取り消し線','エンディング返して','REVERSE VICTIM','終幕の大どんでん返され']],
  ['fullRoundWin',count('5試合目までもつれたラウンドに#勝つ'),[2,3,5,10,20],['延長料金込み','閉店間際の決着','五幕の旗手','SET POINT','最終話の常連']],
  ['allScore',count('自分の3体が全員1ストック以上取ってラウンドに#勝つ'),[2,3,5,10,20],['全員に領収書','三人で山分け','チームワーク検定','THREE-WAY RAID','三つ巴の共同戦線']],
  ['differentFightersWon',count('#で1勝以上する','種類のキャラ'),[3,20,35,60,86],['とりあえず三人','勝ち役オーディション','多才の証明書','ALL-ROUNDER PRIME','全員に勝利の花束']],
  ['used',count('#で実際に対戦する','種類のキャラ'),[3,20,40,70,86],['おためしパック','ファイター見学ツアー','キャラ替え自由席','ROSTER EXPLORER','全員とリングで会った']],
  ['winnerLineups',count('順番の違いを除いた異なる#の選出でラウンドに勝つ','組'),[3,5,10,35,70],['勝ち筋に枝分かれ','三人組ガチャ','選出の万華鏡','DRAFT LAB','盤上の編成術師']],
  ['rooms',count('異なる#で対戦を記録','部屋'),[2,5,15,25,50],['隣のリングへ','出張スマブラー','リング・ホッパー','部屋IDに詳しい人','対戦場の渡り鳥']],
  ['opponents',count('異なる#と対戦を記録','人'),[2,3,15,25,50],['対戦相手の輪','顔見知り製造機','MATCHMAKER','対戦相手は二十五人','対戦名鑑の歩く索引']],
  ['days',count('日本時間で異なる#に対戦を記録','日'),[2,5,20,50,100],['また明日も来る','リング皆勤候補','カレンダーに対戦印','日付変更線の向こう','百日闘行']],
  ['busyDay',count('日本時間の同じ日に#試合を記録',''),[5,15,20,30,50],['今日の五番勝負','休憩は次の後','消えた休日','DAYLONG DUEL','日付の体感が壊れた']],
  ['comments',count('特おまの部屋でコメントを通算#投稿'),[1,5,25,100,500],['コメント欄デビュー','ひとこと多め','弾幕の予行演習','画面上部の住民','SCROLLING STORM']],
  ['presets',count('定型文ボタンから通算#投稿'),[1,5,20,50,100],['定型文押してみた','コピペの使い手','ことばの早撃ち','TEMPLATE CASTER','定型文の大魔導師']],
  ['presetVariety',count('異なる#の定型文をボタンから投稿','種類'),[3,6,20,35,60],['返し三点セット','引き出しの棚卸し','草以外も言えます','PHRASE SAMPLER','言霊のアーカイブ']],
  ['spectatorComments',count('観戦席からコメントを通算#投稿'),[1,5,10,50,100],['スタンドからひと声','席はベンチ、声は前線','実況席マイク係','RINGSIDE RADIO','観客席の放送局']],
  ['diaries',count('対戦日記を#公開','件'),[2,3,15,35,50],['続・あの日の対戦','三話でわかる特おま','対戦コラム常連','連載中につき対戦募集中','リング年代記編纂者']],
  ['diaryDays',count('日本時間で異なる#に対戦日記を公開','日'),[2,5,10,20,40],['日記に二枚目の付箋','五日分の墨跡','DIARY STREAKER','綴り手の歳時記','日付を拾う書記官']],
  ['longDiaries',count('300文字以上の対戦日記を#公開','件'),[2,3,5,10,20],['一言で済まない','詳細は日記にて','原稿用紙持参勢','LONGFORM PLAYER','戦場の大叙事詩']],
  ['wonDiaries',count('自分が勝ったラウンドの日記を#公開','件'),[2,3,5,10,20],['勝った日の追記','勝利日記に栞三枚','勝ち星のインク','VICTORY MEMOIR','凱旋録の筆頭著者']],
  ['lostDiaries',count('自分が負けたラウンドの日記を#公開','件'),[2,3,5,10,20],['反省文ふたたび','敗戦三部作','負け筋を丁寧に解説','LOSS & FOUND','敗北文学の大家']],
  ['introductions',count('贈った紹介文が#公開される','件'),[2,4,8,15,30],['他己紹介の二刀流','窓の人物評係','人となりの翻訳家','PROFILE SCOUT','交流帳の人物図鑑']],
  ['received',count('もらった紹介文を#公開する','件'),[2,4,6,10,20],['いいこと書かれてた','紹介文四面楚歌','推薦状ホルダー','SOCIAL PROOF','語り継がれるプレイヤー']],
  ['visits',count('自分のプロフィールの足あとが#に到達','件'),[5,25,75,200,500],['玄関に五足分','のれんが似合う部屋','玄関マット耐久試験','KIRIBAN MAGNET','足音の絶えない宿']],
];

const roundLadders:Ladder<RoundChallenge>[]=[
  ['reverse-two',count('大将1体で逆転し残り2ストックでラウンドに#勝つ'),[1,3,8],['残影二枚','双命の帰還','黄泉返りの大将']],
  ['reverse-three',count('大将1体で逆転し残り3ストックでラウンドに#勝つ'),[1,3,8],['傷なき最後尾','最終兵器、未使用品','BACKLINE OVERLORD']],
  ['middle-two',count('中堅1体で相手3体を倒し残り2ストックでラウンドに#勝つ'),[1,3,8],['中堅の予備電源','ツー・ストック・ブリッジ','狭間を護る双盾']],
  ['middle-three',count('中堅1体で相手3体を倒し残り3ストックでラウンドに#勝つ'),[1,3,8],['大将は待機で結構です','完品の中継ぎ','中央突破の魔王']],
  ['late-first',count('初戦に負け、4試合目を残り1ストックで取ってラウンドに#勝つ'),[1,3,8],['四幕目の一点灯','開幕だけ寝坊','FOURTH ACT COMEBACK']],
  ['four-game-win',count('4試合で終わったラウンドに#勝つ'),[1,5,15],['あと一戦は有料です','第四幕でカーテン','QUICK SET FINISHER']],
  ['four-game-loss',count('4試合で終わったラウンドに#負ける'),[1,5,15],['5試合目のチケット未使用','もう一戦あると思ってた','第四幕で解散']],
  ['full-two',count('5試合目を残り2ストックで取ってラウンドに#勝つ'),[1,3,8],['最終幕の残火二つ','FIFTH GAME DOUBLE','双灯の決着']],
  ['full-three',count('5試合目を残り3ストックで取ってラウンドに#勝つ'),[1,3,8],['最終回だけ強い','FINAL GAME FLAWLESS','終幕の白い玉座']],
  ['perfect-opening-loss',count('初戦を3ストック取って3ストック残す形で勝ち、そのラウンドに#負ける'),[1,3,8],['ハイライトは最初だけ','予告編がピーク','PLOT TWIST VICTIM']],
  ['closed-by-both',count('両者の大将まで進み、相手が残り1ストックでラウンドに#負ける'),[1,3,8],['握手まであと一手','一枚足りない切り札','HEARTBREAK FINAL']],
  ['mirror-final',count('5試合目が同キャラ戦になったラウンドに#勝つ'),[1,3,8],['最後に残った鏡','MIRROR MATCH FINALE','虚像を断つ真打ち']],
  ['take-nine-lose-game',count('5試合目まで進み、負けた2試合はストックを一つも奪えなかったラウンドに#勝つ'),[1,3,8],['ゼロからの九撃','仕事は勝ったときだけ','無得点の序章を焼く者']],
  ['split-even',count('5試合かけて自分の3体が各1試合に勝ち、ラウンドに#勝つ'),[1,3,8],['三人で割り勘','TRIPLE RELAY','五幕の三銃士']],
  ['no-score-win',count('5試合かけて自分の1体だけがストックを奪い、ラウンドに#勝つ'),[1,3,8],['全部わたしの領収書','ONE PLAYER ARMY','九魂独占']],
  ['bench-endpoints',count('候補5体の中央3体だけを選出してラウンドに#勝つ'),[1,3,8],['両端は飾りです','まんなか三人席','CENTER DRAFT']],
  ['random-clinch',count('RANDOMの枠で最終戦に勝ち、ラウンドに#勝つ'),[1,3,8],['最後はガチャ任せ','RNG CLOSER','運命の抽選箱']],
];

const fighterConditions={
  win:(name:string)=>name+'で1試合勝つ',
  clutch:(name:string)=>name+'で残り1ストックの状態で試合に勝つ',
  lead:(name:string)=>name+'を先鋒に置いて1試合勝つ',
  middle:(name:string)=>name+'を中堅に置いて1試合勝つ',
  anchor:(name:string)=>name+'を大将に置いて1試合勝つ',
  clean:(name:string)=>name+'で3ストック取り、3ストックを残して勝つ',
  loss:(name:string)=>name+'を使い、相手に残り1ストックで負ける',
  'full-set':(name:string)=>name+'で5試合目を取り、ラウンドに勝つ',
};

// Fighter IDs are stable roster indexes. RANDOM is tracked separately in the round ladder.
const fighterBadges:[string,keyof typeof fighterConditions][]=[
  ['配管工、現場入り','win'], ['バナナで経費精算','lead'], ['退魔の切っ先','anchor'],
  ['チャージ完了、異常なし','clean'], ['フェイゾンの残照','clutch'], ['たまご運搬係','middle'],
  ['一口サイズの大将','anchor'], ['STAR FOX CLEAR','lead'], ['十万ボルト残量わずか','clutch'],
  ['兄さん、見てた？','loss'], ['ONETT AFTER DARK','anchor'], ['見せ場だけは優勝','loss'],
  ['睡眠学習の成果','clutch'], ['王女の先制挨拶','lead'], ['HI, I’M THE MIDLANER','middle'],
  ['クッパ城の門番','clean'], ['ロープは二人分','win'], ['影縫いの最終手','full-set'],
  ['知恵の光が消えるまで','clutch'], ['処方箋は勝利','win'], ['自傷込みで薄氷','clutch'],
  ['地上戦もできます','middle'], ['蒼紋の先遣隊','lead'], ['未来を刻む第五戦','full-set'],
  ['こどもの時間はまだ終わらない','anchor'], ['終焉の一撃、未遂','loss'], ['念動の無傷領域','clean'],
  ['紅蓮を継ぐ中堅','middle'], ['聖王の後始末','anchor'], ['JUDGE OF THE FLAT','win'],
  ['仮面の影は傷を知らない','clean'], ['天使の開幕点呼','lead'], ['片翼の落第点','loss'],
  ['ZERO SUIT CLUTCH','clutch'], ['ワリオ商会、黒字','win'], ['潜入班、決着を確認','full-set'],
  ['最後は大天空','anchor'], ['三匹まとめて当番','middle'], ['バナナは床に置いときます','lead'],
  ['もうひとりのPK使い','win'], ['閉幕より速く','full-set'], ['大王の負け惜しみ','loss'],
  ['引っこ抜く手が止まらない','clutch'], ['波導、残り一滴','clutch'], ['STOCK ERROR 000','clean'],
  ['風のタクトは二番手','middle'], ['群れなき先頭','lead'], ['住民票はリングにあります','win'],
  ['ブルーボンバーの定時','clean'], ['深呼吸して残り1','clutch'], ['星の指揮者と随伴星','middle'],
  ['リングアウト寸前の拳','clutch'], ['水鏡の終撃','full-set'], ['自作の拳に自信あり','win'],
  ['オリキャラ剣士が救う回','anchor'], ['射線確保、先に行く','lead'], ['女神の無傷判定','clean'],
  ['残機を食べてしまいました','loss'], ['戦術書の最終頁','full-set'], ['最後のビジョン','anchor'],
  ['父上には内緒の勝利','win'], ['犬だけ楽しそう','loss'], ['波動拳の残響','clutch'],
  ['SHORYU AT THE GATE','lead'], ['LIMIT BREAKER','anchor'], ['竜血の中継ぎ','middle'],
  ['魔女の終幕審判','full-set'], ['インク残量は見ない派','clutch'], ['宇宙海賊の初動','lead'],
  ['聖鞭、傷跡なし','clean'], ['ベルモンドのバトン','middle'], ['ワニは最後まで沈まない','anchor'],
  ['役場は時間外です','win'], ['ヒールの惜敗コメント','loss'], ['植木鉢が踏ん張った日','clutch'],
  ['SHOWTIME AT SET POINT','full-set'], ['勇者の残機はあと一つ','clutch'], ['相棒ふたりで一人前','middle'],
  ['ARE YOU OK?','lead'], ['先生、最後お願いします','anchor'], ['麺は伸びる、勝ちも伸びる','win'],
  ['ブロックで退路を塞ぐ','clean'], ['片翼の終末宣告','full-set'], ['二つの刃の残火','clutch'],
  ['K.O.出勤一番乗り','lead'], ['鍵は最後に開ける','anchor'],
];

const lineupTitles=[
  ['mushroom-trio','キノコ王国の遠征隊',['マリオ','ヨッシー','ピーチ']],
  ['mario-rivals','永遠のライバルたち',['マリオ','クッパ','ワリオ']],
  ['triforce','トライフォース集結',['リンク','ゼルダ','ガノンドロフ']],
  ['pk-trio','サイコ・トライアングル',['ネス','リュカ','ミュウツー']],
  ['star-fox','スターフォックス緊急発進',['フォックス','ファルコ','ウルフ']],
  ['dream-land','プププランド代表団',['カービィ','メタナイト','デデデ']],
  ['kong-family','バナナの用心棒',['ドンキーコング','ディディーコング','キングクルール']],
  ['mii-team','Mii三種盛り',['Mii 格闘タイプ','Mii 剣術タイプ','Mii 射撃タイプ']],
  ['fighting-team','格ゲー組、参戦',['リュウ','ケン','テリー']],
  ['space-team','宇宙船は満員です',['サムス','ダークサムス','リドリー']],
  ['light-team','光と翼の戦線',['ピット','ブラックピット','パルテナ']],
  ['animal-team','役場の出張届',['むらびと','しずえ','ダックハント']],
] as const;

export const extraTitles=[
  ...ladders.flatMap(([metric,condition,goals,names])=>
    goals.map((goal,index)=>title('milestone-'+metric+'-'+goal,names[index],condition(goal),metric,goal))),
  ...roundLadders.flatMap(([pattern,condition,goals,names])=>
    goals.map((goal,index)=>challenge('round-trick-'+pattern+'-'+goal,names[index],condition(goal),
      progress=>progress.challenges.patterns[pattern]>=goal))),
  ...fighterBadges.slice(0,playableFighterCount).map(([name,requirement],fighter)=>
    challenge('fighter-badge-'+fighter,name,fighterConditions[requirement](fighters[fighter]),
      progress=>progress.challenges.fighters[fighter].has(requirement))),
  challenge('two-sides-of-the-story','勝敗両論の文豪','勝ったラウンドと負けたラウンドの日記をそれぞれ5件公開する',
    progress=>progress.wonDiaries>=5&&progress.lostDiaries>=5),
  challenge('player-and-caster','二足のわらじでリングイン','ラウンドに10回勝ち、観戦席からコメントを50回投稿する',
    progress=>progress.roundWins>=10&&progress.spectatorComments>=50),
  ...lineupTitles.map(([id,name,lineup])=>{
    const key=lineupKey(lineup.map(fighter=>fighters.indexOf(fighter)));
    return challenge('lineup-'+id,name,lineup.join('・')+'を選出してラウンドに勝つ（順不同）',
      progress=>progress.winningLineupKeys.has(key));
  }),
];
