import type {Points} from '../../omayowa/points';

type Result={first:string;second:string;winner:0|1|null;heldAfter?:Points|null};

export function lossCounters(newestFirst:Result[]){
  const counters=new Map<string,{count:number;heldAfter:Points|null}>();
  const decided=new Set<string>();
  for(const result of newestFirst){
    if(result.winner===null)continue;
    const winner=result.winner===0?result.first:result.second;
    const loser=result.winner===0?result.second:result.first;
    decided.add(winner);
    if(decided.has(loser))continue;
    const prior=counters.get(loser);
    if(prior)prior.count++;
    else counters.set(loser,{count:1,heldAfter:result.heldAfter??null});
  }
  return counters;
}
