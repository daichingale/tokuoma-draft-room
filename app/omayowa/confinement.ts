type Match={id:string;first:string;second:string;winner:0|1|null;kind?:'regular'|'bump';nextOpponent?:string|null};

export function confinementHistory(newestFirst:readonly Match[]){
  const current=new Map<string,{opponents:Set<string>;laps:number}>();
  const completed=new Map<string,number>();
  const escaped=new Map<string,number>();
  for(const match of [...newestFirst].reverse()){
    if(match.kind==='bump'||match.winner===null)continue;
    const winner=match.winner===0?match.first:match.second;
    const loser=match.winner===0?match.second:match.first;
    const winningRun=current.get(winner);
    if(winningRun?.laps)escaped.set(match.id,winningRun.laps);
    current.delete(winner);
    const run=current.get(loser)??{opponents:new Set<string>(),laps:0};
    run.opponents.add(winner);
    if(match.nextOpponent&&match.nextOpponent!==winner&&run.opponents.has(match.nextOpponent)){
      run.laps++;
      run.opponents.clear();
      completed.set(match.id,run.laps);
    }
    current.set(loser,run);
  }
  return {current,completed,escaped};
}
