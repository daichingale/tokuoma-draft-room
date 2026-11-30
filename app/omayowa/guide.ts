import type {RoomStep} from '../room-guide';
import type {OmayowaFinal} from './finals';
import type {LobbyView} from './lobby';
import type {OmayowaMatch} from './matches';

export function omayowaStep(lobby:LobbyView,owner:boolean,active:OmayowaMatch|null,final:OmayowaFinal|null,canRecord:boolean,invite:()=>void,showSeats:()=>void):RoomStep{
  if(!lobby.joined&&!owner)return {phase:'招待された部屋',title:'名前を入れて参加しましょう',
    description:'自分も対戦するなら対戦席か待ち列へ。見るだけなら観戦席へ。',action:{label:'参加する',href:'#omayowa-lobby-title'}};
  if(active)return {phase:active.kind==='bump'?'BUMP · 対戦中':'対戦中',title:`${active.first} vs ${active.second}`,
    description:canRecord?'スマブラでの対戦が終わったら、勝った人と残りストックを記録します。':'対戦が終わると、結果とポイントを確認できます。',
    action:{label:canRecord?'結果を記録する':'対戦を見る',href:'#omayowa-active-match'}};
  if(final?.phase==='final')return {phase:'本日の対戦終了',title:'今日の番付が確定しました',description:'合計点と、誰の名前で付いたかの内訳を確認できます。',action:{label:'最終結果を見る',href:'#omayowa-ranking'}};
  if(final)return {phase:'本日の締め',title:final.phase==='bump'?'BUMPの相手を指名できます':'今日のポイントを集計しました',
    description:owner?'BUMPを進めるか、今日の結果を確定できます。':'部屋主の進行を待っています。途中の番付も確認できます。',
    action:{label:owner?'BUMP・最終結果へ':'番付を見る',href:owner?'#omayowa-finale':'#omayowa-ranking'}};
  if(lobby.seats.length===2&&(owner||lobby.seat==='play'))return {phase:'対戦前',title:`${lobby.seats[0]} vs ${lobby.seats[1]}`,
    description:'対戦する2人がそろいました。開始を押して、スマブラで1戦しましょう。',
    action:{label:'対戦開始へ',href:'#omayowa-active-match'}};
  if(lobby.seat==='play'||owner)return {phase:'対戦者を待っています',title:'招待リンクを友だちに送る',
    description:'対戦席に2人そろうと開始できます。3人目からは待ち列に入れます。',action:{label:'友だちを招待する',onClick:invite}};
  return {phase:lobby.seat==='queue'?'対戦待ち':'観戦中',
    title:lobby.seat==='queue'?'順番が来るまで待機':'対戦したくなったら席に移動',
    description:'待ち列があると、試合後に勝者が交代して敗者が残ります。',action:{label:'席を確認する',onClick:showSeats}};
}
