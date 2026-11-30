export const gachaCategories = {
  entrance: '入場演出',
  applause: '拍手の着せ替え',
  quote: '語録カード',
} as const;

export type GachaCategory = keyof typeof gachaCategories;
type Reward = {id:string; category:GachaCategory; title:string; icon:string; color:string; text?:string};

export const gachaCatalog: readonly Reward[] = [
  {id:'lightning',category:'entrance',title:'雷鳴入場',icon:'⚡',color:'#ffe06b'},
  {id:'blossoms',category:'entrance',title:'桜吹雪',icon:'🌸',color:'#ffa9d1'},
  {id:'space',category:'entrance',title:'深夜の宇宙',icon:'🪐',color:'#a7b7ff'},
  {id:'champion',category:'entrance',title:'チャンピオンロード',icon:'🏆',color:'#ffca71'},
  {id:'jungle',category:'applause',title:'大草原の拍手',icon:'🌿',color:'#b7f966'},
  {id:'fireworks',category:'applause',title:'祝砲',icon:'🎆',color:'#ffaaee'},
  {id:'stars',category:'applause',title:'スターシャワー',icon:'🌟',color:'#fff0a3'},
  {id:'pk',category:'applause',title:'PK拍手',icon:'🔥',color:'#ff8b78'},
  {id:'happy',category:'quote',title:'ハピの空下',icon:'💬',color:'#96daf9',text:'ハピの空下'},
  {id:'full-send',category:'quote',title:'ブッパじゃねぇ',icon:'💬',color:'#96daf9',text:'ブッパじゃねぇ'},
  {id:'screen-off',category:'quote',title:'画面見ずメテオ',icon:'💬',color:'#96daf9',text:'画面見ずメテオに行く'},
  {id:'combo',category:'quote',title:'Vineコンボ',icon:'💬',color:'#96daf9',text:'Vineコンボ'},
  {id:'owata',category:'quote',title:'オワタ',icon:'💬',color:'#96daf9',text:'＼(^o^)／ｵﾜﾀ'},
  {id:'no-damage',category:'quote',title:'まだ実質ノーダメ',icon:'💬',color:'#96daf9',text:'まだ実質ノーダメ'},
  {id:'clip',category:'quote',title:'切り抜き案件',icon:'💬',color:'#96daf9',text:'今の切り抜き案件'},
  {id:'laboratory',category:'quote',title:'研究の成果',icon:'💬',color:'#96daf9',text:'研究の成果（初見）'},
];

export const rewardById = new Map(gachaCatalog.map(item=>[item.id,item]));
export const roundGoal = 5;
export const rankingGoal = 10;
export const applauseMessages = new Set(['拍手','拍手！','拍手!','拍手喝采','👏']);
