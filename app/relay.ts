export type DraftSnapshot = {round:number;pair:number[];candidates:number[][];picks:number[][]};
type RelayGame = {fighters:[number,number];winner:0|1;positions:[number,number];taken:[number,number]};
export type RelayMatch={relay?:boolean;round:number;winner:number|null;stocks:(number|null)[];fighters:(number|null)[];choices:number[][];id:string};
export function relayState(choices:number[][],matches:RelayMatch[]){
 const indices=[0,0],stocks=[3,3];
 const games:RelayGame[]=[];
 const taken: (number|null)[][] = [[null,null,null],[null,null,null]];
 if(choices.length!==2||choices.some(c=>!Array.isArray(c)||c.length!==3))return {indices,stocks,taken,games,fighters:[null,null],finished:false,winner:null,battle:1};
 for(const match of matches){
  if(match.winner!==0&&match.winner!==1)throw new Error('勝敗が未入力です。');
  const win=match.winner,lose=1-win,remaining=match.stocks[win];
  if(indices.some((n,i)=>n>=choices[i].length)||match.fighters.some((f,i)=>f!==choices[i][indices[i]]))throw new Error('対戦順が一致しません。');
  if(remaining===null||!Number.isInteger(remaining)||remaining<1||remaining>stocks[win])throw new Error('残りストックが正しくありません。');
  const first=choices[0][indices[0]],second=choices[1][indices[1]];
  const captured:[number,number]=[0,0];
  captured[win]=stocks[lose];
  captured[lose]=stocks[win]-remaining;
  games.push({fighters:[first,second],winner:win,positions:[indices[0],indices[1]],taken:captured});
  for(const side of [0,1])taken[side][indices[side]]=(taken[side][indices[side]]??0)+captured[side];
  stocks[win]=remaining;indices[lose]++;stocks[lose]=3;
 }
 const finished=indices.some((n,i)=>n>=choices[i].length);
 return {indices,stocks,taken,games,fighters:indices.map((n,i)=>choices[i][n]??null),finished,winner:finished?(indices[0]>=choices[0].length?1:0):null,battle:matches.length+1};
}


type RoundOutcome = {round:number; pair:number[]; winner:number|null};
export type RoundStreak = {member:number; count:number; outcome:'win'|'loss'};

export function roundStreaks(rounds:RoundOutcome[]) {
 const byRound=new Map<number,RoundStreak[]>();
 const byMember=new Map<number,RoundStreak>();
 for(const {round,pair,winner} of [...rounds].sort((a,b)=>a.round-b.round)){
  if(winner!==0&&winner!==1)continue;
  const streaks=([winner,1-winner]).map((side,index):RoundStreak=>{
   const member=pair[side],outcome=index===0?'win':'loss';
   const previous=byMember.get(member);
   const streak:RoundStreak={member,outcome,count:previous?.outcome===outcome?previous.count+1:1};
   byMember.set(member,streak);
   return streak;
  });
  byRound.set(round,streaks);
 }
 return byRound;
}

export type StatsPool = {candidates:number[];picks:number[];opponent?:string};
export function selectionPools(
 drafts:DraftSnapshot[],
 matches:(RelayMatch & {pair?:number[]})[],
 member?:number,
 names?:string[],
):StatsPool[]{
 const pools:StatsPool[]=[];
 const seen=new Set<number>();
 function add(round:number,pair:number[],picks:number[][],candidates:number[][]=[]){
  if(seen.has(round))return;
  seen.add(round);
  picks.forEach((selection,side)=>{
   if(member!==undefined&&pair[side]!==member)return;
   if(selection.length===3)pools.push({candidates:candidates[side]??[],picks:selection, ...(names?{opponent:names[pair[1-side]]}:{})});
  });
 }
 for(const draft of drafts)add(draft.round,draft.pair,draft.picks,draft.candidates);
 for(const match of matches)add(match.round,match.pair??[0,1],match.choices);
 return pools;
}
