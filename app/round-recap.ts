import {fighters} from './fighters';
import type {relayState} from './relay';

export function roundRecap(round:number,names:string[],choices:number[][],result:ReturnType<typeof relayState>){
  if(!result.finished||result.winner===null||names.length!==2)return null;
  const totals=result.games.reduce(([left,right],game)=>[left+game.taken[0],right+game.taken[1]],[0,0]);
  return [
    '特おま ROUND '+round,
    names.join(' vs '),
    names[result.winner]+' の勝ち',
    '取得ストック　'+totals.join(' - '),
    ...names.map((name,side)=>name+' の選出　'+choices[side].map(id=>fighters[id]).join(' → ')),
  ].join('\n');
}
