import {relayState,type DraftSnapshot,type RelayMatch} from '../../relay';

export type Vote={round:number;member:number;pick:number;battle?:number};
type Result={open:boolean;mine:number|null;winner:number|null;tally:Record<number,number>};
type Score={points:number;hits:number;misses:number};
const key=(round:number,battle?:number)=>battle===undefined?String(round):round+':'+battle;
const empty=(open:boolean):Result=>({open,mine:null,winner:null,tally:{}});

export function predictionView(votes:Vote[],drafts:DraftSnapshot[],matches:RelayMatch[],round:number,member:number,roundOpen:boolean,battle:number|null,battleOpen:boolean){
  const games=new Map<number,RelayMatch[]>();
  for(const match of matches){
    if(!match.relay)continue;
    const bucket=games.get(match.round);
    if(bucket)bucket.push(match);else games.set(match.round,[match]);
  }
  const winners=new Map<string,number>();
  for(const draft of drafts){
    const played=games.get(draft.round);
    if(!played)continue;
    const result=relayState(draft.picks,played);
    result.games.forEach((game,index)=>winners.set(key(draft.round,index+1),draft.pair[game.winner]));
    if(result.finished&&result.winner!==null)winners.set(key(draft.round),draft.pair[result.winner]);
  }
  const scores=new Map<number,Score>();
  const roundResult=empty(roundOpen);
  const current=battle===null?null:{battle,...empty(battleOpen)};
  const past=new Map<number,Result>();
  roundResult.winner=winners.get(key(round))??null;

  for(const vote of votes){
    const winner=winners.get(key(vote.round,vote.battle));
    if(winner!==undefined){
      const score=scores.get(vote.member)??{points:0,hits:0,misses:0};
      if(vote.pick===winner){score.points+=2;score.hits++;}
      else{score.points--;score.misses++;}
      scores.set(vote.member,score);
    }
    if(vote.round!==round)continue;
    let result:Result;
    if(vote.battle===undefined)result=roundResult;
    else if(vote.battle===current?.battle)result=current;
    else if(winner!==undefined){
      result=past.get(vote.battle)??{...empty(false),winner};
      past.set(vote.battle,result);
    }else continue;
    if(vote.member===member)result.mine=vote.pick;
    if(winner!==undefined)result.tally[vote.pick]=(result.tally[vote.pick]??0)+1;
  }
  return {
    ...roundResult,
    current,
    past:[...past].map(([battle,result])=>({battle,...result})).sort((a,b)=>b.battle-a.battle),
    scores:[...scores].map(([member,score])=>({member,...score})).sort((a,b)=>b.points-a.points),
  };
}
