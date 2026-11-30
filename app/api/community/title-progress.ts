import type {MiniResult} from '../../mini-game-results';
import {isProfileFighter,profileFighterGroups,type ProfileDetails,type ProfileStats} from '../../community/profile-data';
import type {ProfileRound} from './profile-stats';
import {battleChallenges} from './title-challenges';

const hourMs=3_600_000;
const dayKey=(date:number)=>new Date(date+9*hourMs).toISOString().slice(0,10);

export const lineupKey=(lineup:readonly number[])=>[...lineup].sort((a,b)=>a-b).join(',');

export function battleProgress(rounds:ProfileRound[],details:ProfileDetails){
  const rooms=new Set<string>(),opponents=new Set<string>(),days=new Set<string>(),nightDays=new Set<string>(),
    morningDays=new Set<string>(),weekendDays=new Set<string>(),used=new Set<number>(),beaten=new Set<number>(),
    winnerLineups=new Set<string>();
  const wonWith=new Set<number>(),rivals=new Map<string,number>(),gamesByDay=new Map<string,number>();
  let winStreak=0,lossStreak=0,roundStreak=0,roundLossStreak=0;
  let maxWinStreak=0,maxLossStreak=0,maxRoundStreak=0,maxRoundLossStreak=0;
  let perfectGames=0,oneStockWins=0,sameFighterWins=0,mainWins=0,favoriteWins=0,difficultWins=0,firstWins=0,middleWins=0,lastWins=0;
  let sweep=0,reverseSweep=0,lastStockRound=0,allFightersWin=0,allScore=0,threeWinningFighters=0,fullRoundWin=0,fullRound=0;
  let noStockLost=0,eightStockLoss=0,twoRemainingSweep=0,underdogWin=0,middleSweep=0,threeOneStockWins=0,firstDownWin=0;
  let widePickWins=0,favoriteLeadWins=0,favoriteAnchorWins=0,mainBenchWins=0,miiWins=0,nessWins=0;
  let maxSameFighter=0,sameFighterRun=0,lastFighter=-1;
  let sweptGames=0,jv3Wins=0,jv3Losses=0,narrowLosses=0,leadSweepLosses=0,reverseSweepLosses=0,
    lastStockReverseLosses=0,noStockRoundLosses=0;
  const ordered=[...rounds].sort((a,b)=>a.at-b.at);
  const streakGames:{fighter:number;won:boolean;at:number}[]=[];
  for(const {room,opponent,side,choices,candidates,records,result} of ordered){
    const other=1-side;
    rooms.add(room);
    if(opponent){
      opponents.add(opponent);
      rivals.set(opponent,(rivals.get(opponent)??0)+1);
    }
    const lineup=choices[side];
    const signature=lineupKey(lineup);
    const {games}=result;
    const ownWins=games.filter(game=>game.winner===side);
    const ownPositions=new Set(games.map(game=>game.positions[side]));
    const winningPositions=new Set(ownWins.map(game=>game.positions[side]));
    const taken=games.reduce((sum,game)=>sum+game.taken[side],0);
    const lost=games.reduce((sum,game)=>sum+game.taken[other],0);
    for(const [i,game] of games.entries()){
      const fighter=game.fighters[side],enemy=game.fighters[other],won=game.winner===side;
      const time=records[i]?.createdAt;
      streakGames.push({fighter,won,at:time??0});
      if(time){
        const day=dayKey(time),jst=new Date(time+9*hourMs);
        gamesByDay.set(day,(gamesByDay.get(day)??0)+1);
        days.add(day);
        const hour=jst.getUTCHours();
        if(hour<5)nightDays.add(day);
        if(hour>=5&&hour<10)morningDays.add(day);
        if([0,6].includes(jst.getUTCDay()))weekendDays.add(day);
      }
      if(isProfileFighter(fighter))used.add(fighter);
      const winningSide=game.winner,losingSide=1-winningSide;
      const threeStock=records[i]?.stocks[winningSide]===3&&game.taken[winningSide]===3&&game.taken[losingSide]===0;
      if(threeStock){
        if(!won)sweptGames++;
        if(records[i]?.jv3){
          if(won)jv3Wins++;else jv3Losses++;
        }
      }
      if(!won&&records[i]?.stocks[other]===1)narrowLosses++;
      if(won){
        if(isProfileFighter(enemy))beaten.add(enemy);
        if(isProfileFighter(fighter))wonWith.add(fighter);
        if(threeStock)perfectGames++;
        if(records[i]?.stocks[side]===1)oneStockWins++;
        if(fighter===enemy)sameFighterWins++;
        if(details.mains.includes(fighter))mainWins++;
        if(fighter===details.favorite)favoriteWins++;
        if(details.difficult.includes(enemy))difficultWins++;
        if(game.positions[side]===0)firstWins++;
        if(game.positions[side]===1)middleWins++;
        if(game.positions[side]===2)lastWins++;
        if([53,54,55].includes(fighter))miiWins++;
        if(fighter===10)nessWins++;
      }
    }
    if(!result.finished)continue;
    if(games.length===5)fullRound++;
    if(result.winner!==side){
      roundLossStreak++;roundStreak=0;
      maxRoundLossStreak=Math.max(maxRoundLossStreak,roundLossStreak);
      if(taken===8)eightStockLoss++;
      if(taken===0)noStockRoundLosses++;
      const enemyWins=games.filter(game=>game.winner===other);
      if(enemyWins.length===3&&enemyWins.every(game=>game.positions[other]===0))leadSweepLosses++;
      if(enemyWins.length===3&&enemyWins.every(game=>game.positions[other]===2)){
        reverseSweepLosses++;
        if(result.stocks[other]===1)lastStockReverseLosses++;
      }
      continue;
    }
    roundStreak++;roundLossStreak=0;
    maxRoundStreak=Math.max(maxRoundStreak,roundStreak);
    winnerLineups.add(signature);
    if(games.length===5)fullRoundWin++;
    if(lost===0)noStockLost++;
    if(ownWins.length===3&&ownWins.every(game=>game.positions[side]===0))sweep++;
    if(ownWins.length===3&&ownWins.every(game=>game.positions[side]===2))reverseSweep++;
    if(ownWins.length===3&&ownWins.every(game=>game.positions[side]===1))middleSweep++;
    if(result.stocks[side]===1)lastStockRound++;
    if(ownPositions.size===3)allFightersWin++;
    if(result.taken[side].every(value=>(value??0)>0))allScore++;
    if(winningPositions.size===3)threeWinningFighters++;
    if(games.length===3&&result.stocks[side]===2)twoRemainingSweep++;
    if(games[0]?.winner===other)firstDownWin++;
    if(games[0]?.winner===other&&games[1]?.winner===other&&result.stocks[side]===1)underdogWin++;
    if(ownWins.length===3&&games.filter((game,i)=>game.winner===side&&records[i]?.stocks[side]===1).length===3)threeOneStockWins++;
    if(candidates.length===5&&lineup.every(fighter=>candidates.indexOf(fighter)>=2))widePickWins++;
    if(lineup[0]===details.favorite)favoriteLeadWins++;
    if(lineup[2]===details.favorite&&ownPositions.has(2))favoriteAnchorWins++;
    if(details.mains.length>0&&candidates.some(fighter=>details.mains.includes(fighter))&&!lineup.some(fighter=>details.mains.includes(fighter)))mainBenchWins++;
  }
  for(const {fighter,won} of streakGames.sort((a,b)=>a.at-b.at)){
    if(won){
      winStreak++;lossStreak=0;
      maxWinStreak=Math.max(maxWinStreak,winStreak);
      sameFighterRun=fighter===lastFighter?sameFighterRun+1:1;
      lastFighter=fighter;
      maxSameFighter=Math.max(maxSameFighter,sameFighterRun);
    }else{
      lossStreak++;winStreak=0;sameFighterRun=0;
      maxLossStreak=Math.max(maxLossStreak,lossStreak);
    }
  }
  return {
    rooms:rooms.size,opponents:opponents.size,days:days.size,nightDays:nightDays.size,morningDays:morningDays.size,weekendDays:weekendDays.size,
    used:used.size,beaten:beaten.size,winnerLineups:winnerLineups.size,winningLineupKeys:winnerLineups,
    rivalRounds:Math.max(0,...rivals.values()),busyDay:Math.max(0,...gamesByDay.values()),
    maxWinStreak,maxLossStreak,maxRoundStreak,maxRoundLossStreak,perfectGames,oneStockWins,sameFighterWins,mainWins,favoriteWins,difficultWins,
    firstWins,middleWins,lastWins,sweep,reverseSweep,lastStockRound,allFightersWin,allScore,threeWinningFighters,fullRoundWin,fullRound,
    noStockLost,eightStockLoss,twoRemainingSweep,underdogWin,middleSweep,threeOneStockWins,firstDownWin,
    sweptGames,jv3Wins,jv3Losses,threeStockBoth:Math.min(perfectGames,sweptGames),narrowLosses,
    leadSweepLosses,reverseSweepLosses,lastStockReverseLosses,noStockRoundLosses,
    widePickWins,favoriteLeadWins,favoriteAnchorWins,mainBenchWins,differentFightersWon:wonWith.size,miiWins,nessWins,maxSameFighter,
  };
}

export function titleProgress(details:ProfileDetails,stats:ProfileStats|null,rounds:ProfileRound[],social:SocialProgress,miniGames:readonly MiniResult[]=[]){
  const rankedRows=details.tierList.rows.filter(row=>row.fighters.length>0);
  return {
    miniGames,...social,...battleProgress(rounds,details),challenges:battleChallenges(rounds),
    tierFighters:rankedRows.reduce((count,row)=>count+row.fighters.length,0),tierRows:rankedRows.length,
    tierNamed:Number(Boolean(details.tierList.title)),profileStyles:details.playStyles.length,
    profileThemes:Number(details.theme!=='lime'),
    favorites:details.favorites.length,strongest:details.strongest.length,
    filledFighterGroups:profileFighterGroups.filter(({key})=>details[key].length>0).length,
    completedRankings:profileFighterGroups.filter(({key,ranked,limit})=>ranked&&details[key].length===limit).length,
    registered:1,card:Number(details.favorite!==null&&details.mains.length>0&&details.difficult.length>0),
    mains:details.mains.length,difficult:details.difficult.length,style:Number(!!details.style||details.playStyles.length>0),available:Number(!!details.available),
    games:stats?.games??0,wins:stats?.wins??0,losses:(stats?.games??0)-(stats?.wins??0),rounds:stats?.rounds??0,
    roundWins:stats?.roundWins??0,taken:stats?.taken??0,lost:stats?.lost??0,
  };
}

export type SocialProgress={
  bioLength:number;longIntroductions:number;longReceived:number;
  friends:number;diaristFriends:number;publishedStats:number;
  comments:number;presets:number;presetVariety:number;spectatorComments:number;
  visits:number;diaries:number;introductions:number;received:number;diaryRooms:number;diaryDays:number;longDiaries:number;wonDiaries:number;lostDiaries:number;diaryDayMax:number;
};
export type TitleProgress=ReturnType<typeof titleProgress>;
export type TitleMetric=Exclude<keyof TitleProgress,'challenges'|'winningLineupKeys'|'miniGames'>;
