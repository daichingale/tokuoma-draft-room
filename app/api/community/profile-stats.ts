import type {CommentActivity} from '../room/comment-activity';
import {findPlayerRooms} from '../room/player-rooms';
import {relayState, type DraftSnapshot,type RelayMatch} from '../../relay';
import {isProfileFighter,type FighterStat,type ProfileStats} from '../../community/profile-data';

type Match=RelayMatch&{pair?:number[];createdAt?:number;jv3?:boolean};
type Player={token:string;commentActivity?:CommentActivity};
type Room={members?:Player[];players:Player[];matches?:Match[];drafts?:DraftSnapshot[];comments?:{author:number}[]};
export type ProfileRound={
  room:string;opponent:string;side:0|1;choices:number[][];candidates:number[];records:Match[];
  result:ReturnType<typeof relayState>;at:number;
};

export async function collectProfileStats(token:string,observe?:(round:ProfileRound)=>void,observeComments?:(activity:CommentActivity)=>void):Promise<ProfileStats>{
  const {identities,rooms}=await findPlayerRooms(token);
  const tokens=new Set(identities);
  const ownFighters=new Map<number,FighterStat>();
  const opponents=new Map<number,FighterStat>();
  const stats:ProfileStats={games:0,wins:0,rounds:0,roundWins:0,taken:0,lost:0,mostPlayed:[],toughMatchups:[],updatedAt:Date.now()};
  function recordFighter(map:Map<number,FighterStat>,fighter:number,won:boolean){
    if(!isProfileFighter(fighter))return;
    const line=map.get(fighter)??{fighter,games:0,wins:0};
    line.games++;
    if(won)line.wins++;
    map.set(fighter,line);
  }
  for(const row of rooms){
    const room=JSON.parse(row.data) as Room;
    const members=room.members??room.players;
    if(observeComments){
      members.forEach((member,index)=>{
        if(!tokens.has(member.token))return;
        observeComments(member.commentActivity??{
          total:room.comments?.filter(comment=>comment.author===index).length??0,presets:0,spectator:0,phrases:[],
        });
      });
    }
    const rounds=new Map<number,Match[]>();
    for(const match of room.matches??[]){
      if(!match.relay||!(match.pair??[0,1]).some(member=>tokens.has(members[member]?.token)))continue;
      const records=rounds.get(match.round)??[];
      records.push(match);
      rounds.set(match.round,records);
    }
    for(const records of rounds.values()){
      const first=records[0];
      const pair=first.pair??[0,1];
      const side=pair.findIndex(member=>tokens.has(members[member]?.token));
      if(side!==0&&side!==1)continue;
      let result:ReturnType<typeof relayState>;
      try{result=relayState(first.choices,records);}catch{continue;}
      observe?.({room:row.id,opponent:members[pair[1-side]]?.token??'',side,choices:first.choices,
        candidates:room.drafts?.find(draft=>draft.round===first.round)?.candidates[side]??[],
        records,result,at:records.at(-1)?.createdAt??first.createdAt??0});
      if(result.finished){
        stats.rounds++;
        if(result.winner===side)stats.roundWins++;
      }
      for(const game of result.games){
        const won=game.winner===side;
        stats.games++;
        if(won)stats.wins++;
        stats.taken+=game.taken[side];
        stats.lost+=game.taken[1-side];
        recordFighter(ownFighters,game.fighters[side],won);
        recordFighter(opponents,game.fighters[1-side],won);
      }
    }
  }
  stats.mostPlayed=[...ownFighters.values()].sort((a,b)=>b.games-a.games||b.wins-a.wins||a.fighter-b.fighter).slice(0,3);
  const losses=(line:FighterStat)=>line.games-line.wins;
  stats.toughMatchups=[...opponents.values()].filter(line=>losses(line)>=2)
    .sort((a,b)=>losses(b)-losses(a)||a.wins/a.games-b.wins/b.games||a.fighter-b.fighter).slice(0,3);
  return stats;
}
