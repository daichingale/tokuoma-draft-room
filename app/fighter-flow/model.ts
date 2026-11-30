import {playableFighterCount} from '../fighters';

export type Choice={label:string;next?:string};
export type Question={id:string;prompt:string;choices:Choice[];assignments:Record<number,number[]>};
export type Flow={title:string;questions:Question[]};
export const allFighters=Array.from({length:playableFighterCount},(_,id)=>id);
export const maxQuestions=20;
export const maxChoices=6;

export const topics=[
  ['どれくらい素早いキャラがいい？','素早く走りたい','空中で素早く動きたい','速さはほどほどでいい'],
  ['明日から対戦するなら？','シンプルな技ですぐ戦いたい','何時間でも練習して使いこなしたい','操作とリターンのバランス重視'],
  ['どの間合いで戦いたい？','密着で崩す','一歩外から差し込む','離れて動かす'],
  ['どうやって撃墜したい？','一発の大技','コンボから確定','復帰阻止・崖狩り','じわじわ追い詰める'],
  ['攻め始めに何をしたい？','自分から走り込む','置き技で止める','飛び道具で動かす','相手の空振りを待つ'],
  ['空中戦に何を求める？','空中で追い回す','着地を狩る','地上戦を大切にする'],
  ['コンボはどんなのが好き？','短く安定させたい','長く運びたい','アドリブでつなぎたい','一発で十分'],
  ['操作はどれくらい複雑でもいい？','すぐ動かしたい','練習すればOK','コマンドや特殊操作も好き'],
  ['復帰するときに何がほしい？','距離がほしい','ルートの自由がほしい','復帰より攻めを優先'],
  ['崖の外まで追いかけたい？','迷わず飛び出す','相手次第で飛び出す','崖で待って狩る'],
  ['飛び道具はどう使いたい？','攻めるきっかけ','遠距離で主導権を取る','飛び道具なしで戦う'],
  ['どんな逆転が好き？','最後に大技を通す','相手を崖外で倒す','コンボで一気に追いつく','安定して取り返す'],
  ['どの仕掛けを使いたい？','設置・アイテム','ゲージ・強化','変身・切り替え','基本の技を磨く'],
  ['どんな見た目のキャラが好き？','かわいい','かっこいい','いかつい','クセが強い'],
  ['撃墜されにくさと速さ、どっちが大事？','重さが大事','速さが大事','どっちもほどほど'],
  ['メインを決めるときの軸は？','好きな原作','手になじむ操作','まだ誰も使っていない戦い方','対戦での強み'],
] as const;

function seeded(id:string,prompt:string,labels:string[],groups:number[][]):Question{
  const assignments:Question['assignments']={};
  groups.forEach((ids,choice)=>ids.forEach(fighter=>(assignments[fighter]??=[]).push(choice)));
  return {id,prompt,choices:labels.map(label=>({label})),assignments};
}

const remaining=(...groups:number[][])=>allFighters.filter(id=>!groups.some(group=>group.includes(id)));
const fastGround=[7,8,11,17,20,21,23,27,28,30,34,38,40,43,46,51,52,62,63,67,68,75,83];
const fastAir=[5,6,7,12,17,20,21,30,33,34,38,43,46,50,52,56,66,67,75,83,85];
const projectiles=[2,3,4,8,10,18,19,20,24,26,31,32,35,38,39,42,45,47,48,49,53,55,56,57,58,61,64,65,67,69,70,71,72,74,75,76,77,78,80,81,82,85];
const reach=[2,15,22,23,24,25,31,32,36,45,54,56,59,64,65,68,69,70,71,79,80,82,83];
const combos=[0,5,7,8,9,10,17,20,21,27,28,29,30,31,33,34,38,39,43,46,50,52,53,58,62,63,66,67,75,78,81,83,84,85];
const comeback=[1,4,9,11,15,25,29,35,41,43,51,53,59,68,71,73,75,76,78,81,82,84];
const edgeguard=[5,6,8,10,12,17,20,26,30,31,32,33,39,45,52,56,66,85];
const simple=[0,1,5,6,11,13,15,19,23,25,28,29,31,32,36,41,45,46,51,54,56,64,68,71,72,73,74,77,79,83];
const lab=[3,7,8,9,13,14,16,17,20,30,33,35,37,38,39,42,47,48,50,52,55,57,58,59,61,62,63,66,75,76,78,80,81,84,85];
const cute=[5,6,8,10,12,13,14,16,19,20,24,37,38,39,42,45,47,50,53,54,55,57,61,67,72,74,77,85];
const tough=[1,3,4,11,15,25,35,36,41,44,51,62,63,64,68,69,70,71,73,78,79,82,84];
const quirky=[16,29,34,42,44,47,49,50,53,54,55,57,58,60,61,72,74,76,80,81];

export const starter:Flow={title:'スマブラ ファイター選び',questions:[
  seeded('pick-up','どれくらい練習して持ちキャラにしたい？',
    ['明日の対戦から使いたい','トレモに何時間でもこもれる','手軽さも奥深さもほしい'],
    [simple,lab,remaining(simple,lab)]),
  seeded('speed','どんな速さがほしい？',
    ['地上を駆け回りたい','空中で素早く動きたい','速さはほどほどでいい'],
    [fastGround,fastAir,remaining(fastGround,fastAir)]),
  seeded('range','遠距離武器はほしい？',
    ['飛び道具で動かしたい','技のリーチで間合いを取る','密着して崩したい'],
    [projectiles,reach,[...remaining(projectiles,reach),8,20,38,62,63,67,75,78,84]]),
  seeded('finish','どんな撃墜が好き？',
    ['コンボをつなげたい','一発で逆転したい','崖の外まで追いかけたい','得意な形を見つけたい'],
    [combos,comeback,edgeguard,remaining(combos,comeback,edgeguard)]),
  seeded('look','どんな見た目のキャラを使いたい？',
    ['かわいい','かっこいい','いかつい','クセが強い'],
    [cute,remaining(cute,tough,quirky),tough,quirky]),
]};

export const newQuestion=(prompt:string,labels:readonly string[]):Question=>({
  id:crypto.randomUUID(),prompt,choices:labels.map(label=>({label})),assignments:{},
});

export function eligibleQuestion(flow:Flow,start:number,candidates:number[]){
  return flow.questions.findIndex((question,index)=>index>=start&&
    new Set(candidates.flatMap(fighter=>question.assignments[fighter]??[])).size>=2);
}

export function answer(flow:Flow,index:number,candidates:number[],choice:number|null){
  const question=flow.questions[index];
  if(choice===null)return {candidates,next:eligibleQuestion(flow,index+1,candidates)};
  const narrowed=candidates.filter(fighter=>question.assignments[fighter]?.includes(choice));
  if(!narrowed.length)return {candidates,next:index};
  const destination=question.choices[choice]?.next;
  const start=destination?flow.questions.findIndex(item=>item.id===destination):index+1;
  return {candidates:narrowed,next:destination==='end'?-1:eligibleQuestion(flow,Math.max(start,index+1),narrowed)};
}

export function readFlow(raw:unknown):Flow|null{
  if(!raw||typeof raw!=='object')return null;
  const input=raw as Flow;
  if(typeof input.title!=='string'||input.title.length>64||!Array.isArray(input.questions)||input.questions.length>maxQuestions)return null;
  const used=new Set<string>();
  const questions:Question[]=[];
  for(const item of input.questions){
    if(!item||typeof item.id!=='string'||!/^[\w-]{1,64}$/.test(item.id)||item.id==='end'||used.has(item.id)
      ||typeof item.prompt!=='string'||item.prompt.length>100||!Array.isArray(item.choices)||item.choices.length<2||item.choices.length>maxChoices
      ||!item.assignments||typeof item.assignments!=='object')return null;
    used.add(item.id);
    const choices:Choice[]=[];
    for(const choice of item.choices){
      if(!choice||typeof choice.label!=='string'||choice.label.length>50
        ||(choice.next!==undefined&&(typeof choice.next!=='string'||!/^[\w-]{1,64}$/.test(choice.next))))return null;
      choices.push({label:choice.label,next:choice.next});
    }
    const assignments:Question['assignments']={};
    for(const fighter of allFighters){
      const prior=item.assignments[fighter];
      const assigned=[...new Set(Array.isArray(prior)?prior:[prior])].filter(choice=>Number.isInteger(choice)&&choice>=0&&choice<choices.length);
      if(assigned.length)assignments[fighter]=assigned;
    }
    questions.push({id:item.id,prompt:item.prompt,choices,assignments});
  }
  return {title:input.title,questions:questions.map((question,index)=>({
    ...question,choices:question.choices.map(choice=>({...choice,next:choice.next==='end'||questions.slice(index+1).some(item=>item.id===choice.next)?choice.next:undefined})),
  }))};
}
