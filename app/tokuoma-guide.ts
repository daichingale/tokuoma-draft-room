import type {RoomStep} from './room-guide';
import type {DraftMode} from './draft-mode';

type Player={name:string;ready:boolean;again:boolean};
type Room={players:Player[];queue:number[];member:number;setup:boolean;started:boolean;finished:boolean;reveal:boolean;mode:DraftMode};

export function tokuomaStep(room:Room,me:Player|undefined|null,pickCount:number,battleNumber:number|undefined,invite:()=>void,actions:{busy:boolean;ready:()=>void;pick:()=>void;lobby:()=>void}):RoomStep{
  const [first,second]=room.players;
  const queueIndex=room.queue.indexOf(room.member);
  const role=queueIndex<0?'観戦中':`対戦待ち · ${queueIndex+1}番目`;
  if(room.reveal){
    return {phase:battleNumber?`対戦中 · ${battleNumber}戦目`:'対戦中',
      title:me?'スマブラで対戦しましょう':`${first?.name} vs ${second?.name}`,
      description:me?'1戦が終わるたびに、勝った人と残りストックを記録してください。':role+'。対戦カードと進行をここで確認できます。',
      action:{label:me?'対戦・結果入力を開く':'対戦を見る',href:me?'#tokuoma-score':'#tokuoma-results'}};
  }
  if(room.started){
    if(!me)return {phase:role,title:'対戦者がキャラを選んでいます',description:room.mode==='live'?'両者の候補5体と出場順をリアルタイムで確認できます。':room.mode==='open'?'両者の候補5体を確認できます。出場順は2人の確定後に公開します。':'2人が選出を確定すると、出場するキャラが公開されます。',action:{label:'選出状況を見る',href:'#tokuoma-draft'}};
    if(me.ready)return {phase:'選出完了',title:'相手の確定を待っています',description:'相手も確定すると、2人の選出結果が自動で公開されます。'};
    return {phase:`キャラ選出 · ${pickCount}/3`,title:pickCount===3?'出場する3体を確定しましょう':'候補から出すキャラを3体選ぶ',
      description:pickCount===3?'出場順を確認して確定します。':'先鋒・中堅・大将の枠を選んで、出場キャラを入れられます。',
      action:pickCount===3?{label:'この3体で確定',onClick:actions.pick,disabled:actions.busy}:{label:'キャラを選ぶ',href:'#tokuoma-draft'}};
  }
  if(room.setup&&second){
    return {phase:me?'対戦前の確認':role,title:me?(me.again?'相手の準備を待っています':'準備ができたら確認を押す'):'対戦者が準備しています',
      description:'対戦する2人の準備がそろうと、キャラ候補が配られます。',
      action:me&&!me.again?{label:'準備完了',onClick:actions.ready,disabled:actions.busy}:undefined};
  }
  if(!first)return {phase:'待機中',title:'対戦者を待っています',
    description:'対戦する人は、空いている対戦席へ。2人が準備完了を押すと候補が配られます。'};
  if(me)return {phase:'対戦者を待っています',title:'招待リンクを友だちに送る',description:'相手が対戦席に入ると、2人で準備を確認できます。',action:{label:'友だちを招待する',onClick:invite}};
  return {phase:role,title:queueIndex<0?'対戦したくなったら席に移動':'順番が来るまで待機',description:'対戦席、待ち順、観戦席は「対戦ルーム」で確認できます。',action:{label:'席を確認する',onClick:actions.lobby}};
}
