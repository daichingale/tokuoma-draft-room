export const allInMask=24;
export const allInLossesRequired=8;
export const allInPenalty=100;
export const allInNewRules=32;

export function allInLossFactor(events:number){
  return events&allInNewRules?allInPenalty:2;
}

export function allInSeat(events:number):0|1|null{
  return events&8?0:events&16?1:null;
}

export function allInEvent(seat:0|1){
  return seat===0?8:16;
}

type Result={first:string;second:string;winner:0|1|null;kind?:'regular'|'bump';eventFlags?:number};

export function allInStatus(history:readonly Result[],player:string){
  let losses=0;
  let streakEnded=false;
  let used=false;
  for(const match of history){
    if(match.kind==='bump'||match.winner===null)continue;
    const seat=match.first===player?0:match.second===player?1:null;
    if(seat===null)continue;
    if(allInSeat(match.eventFlags??0)===seat)used=true;
    if(!streakEnded&&match.winner!==seat)losses++;
    else streakEnded=true;
  }
  return {losses,used};
}
