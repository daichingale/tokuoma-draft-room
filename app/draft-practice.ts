import {draw,fighters,playableFighterCount} from './fighters';
import {positions} from './draft-mode';

export type PracticeMode='daily'|'free';

function dailyOrder(day:string){
  let seed=2166136261;
  for(const char of day)seed=Math.imul(seed^char.charCodeAt(0),16777619);
  const order=Array.from({length:playableFighterCount},(_,index)=>index);
  for(let index=order.length-1;index>0;index--){
    seed^=seed<<13;
    seed^=seed>>>17;
    seed^=seed<<5;
    const other=(seed>>>0)%(index+1);
    [order[index],order[other]]=[order[other],order[index]];
  }
  return order;
}

export function practiceDraw(mode:PracticeMode,day:string){
  if(mode==='daily'){
    const order=dailyOrder(day);
    return {candidates:order.slice(0,5),opponents:order.slice(5,8)};
  }
  return {candidates:draw(),opponents:draw().slice(0,3)};
}

export function practiceShare(mode:PracticeMode,day:string,picks:number[],opponents:number[]){
  return [
    mode==='daily'?'特おま 日替わりドラフト｜'+day:'特おま フリー練習',
    ...positions.map((position,index)=>position+'　'+fighters[picks[index]]+' vs '+fighters[opponents[index]]),
  ].join('\n');
}
