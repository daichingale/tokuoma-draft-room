import {playableFighterCount} from '../../fighters';
import type {ProfileRound} from './profile-stats';

export type FighterChallenge='win'|'clutch'|'lead'|'middle'|'anchor'|'clean'|'loss'|'full-set'|'clean-loss'|'lead-clear'|'anchor-clear';

export function battleChallenges(rounds:ProfileRound[]){
  const fighters=Array.from({length:playableFighterCount},()=>new Set<FighterChallenge>());
  const patterns:Record<RoundChallenge,number>={
    'reverse-two':0,'reverse-three':0,'middle-two':0,'middle-three':0,'late-first':0,
    'four-game-win':0,'four-game-loss':0,'full-two':0,'full-three':0,'perfect-opening-loss':0,
    'closed-by-both':0,'mirror-final':0,'take-nine-lose-game':0,'split-even':0,
    'no-score-win':0,'bench-endpoints':0,'random-clinch':0,
  };
  for(const {side,records,result,candidates,choices} of rounds){
    const other=1-side;
    const {games}=result;
    for(const [index,game] of games.entries()){
      const track=fighters[game.fighters[side]];
      if(!track)continue;
      const winner=game.winner,loser=1-winner;
      const remaining=records[index]?.stocks[winner];
      const clean=remaining===3&&game.taken[winner]===3&&game.taken[loser]===0;
      if(winner!==side){
        if(clean)track.add('clean-loss');
        if(remaining===1)track.add('loss');
        continue;
      }
      track.add('win');
      if(remaining===1)track.add('clutch');
      if(clean)track.add('clean');
      const position=game.positions[side];
      if(position===0)track.add('lead');
      if(position===1)track.add('middle');
      if(position===2)track.add('anchor');
      if(index===4&&result.finished)track.add('full-set');
    }
    if(!result.finished)continue;
    const won=result.winner===side;
    const ownWins=games.filter(game=>game.winner===side);
    const remaining=result.stocks[side];
    const last=games.at(-1)!;
    const finalPosition=last.positions[side];
    const positionSweep=ownWins.every(game=>game.positions[side]===finalPosition);
    if(won&&positionSweep&&ownWins.length===3){
      const track=fighters[last.fighters[side]];
      if(finalPosition===0)track?.add('lead-clear');
      if(finalPosition===2)track?.add('anchor-clear');
    }
    const opening=games[0];
    const lastGame=games.length;
    const lineup=choices[side];
    const noStocksTaken=(game:typeof last)=>game.taken[side]===0;
    const scored=result.taken[side].filter(stocks=>(stocks??0)>0).length;
    const matches:Record<RoundChallenge,boolean>={
      'reverse-two':won&&positionSweep&&finalPosition===2&&remaining===2,
      'reverse-three':won&&positionSweep&&finalPosition===2&&remaining===3,
      'middle-two':won&&positionSweep&&finalPosition===1&&remaining===2,
      'middle-three':won&&positionSweep&&finalPosition===1&&remaining===3,
      'late-first':won&&opening.winner===other&&lastGame===4&&remaining===1,
      'four-game-win':won&&lastGame===4,
      'four-game-loss':!won&&lastGame===4,
      'full-two':won&&lastGame===5&&remaining===2,
      'full-three':won&&lastGame===5&&remaining===3,
      'perfect-opening-loss':!won&&opening.winner===side&&opening.taken[side]===3&&opening.taken[other]===0,
      'closed-by-both':!won&&lastGame===5&&last.positions[other]===2&&result.stocks[other]===1,
      'mirror-final':won&&lastGame===5&&last.fighters[side]===last.fighters[other],
      'take-nine-lose-game':won&&lastGame===5&&games.filter(game=>game.winner===other).every(noStocksTaken),
      'split-even':won&&lastGame===5&&new Set(ownWins.map(game=>game.positions[side])).size===3,
      'no-score-win':won&&lastGame===5&&scored===1,
      'bench-endpoints':won&&candidates.length===5&&!lineup.includes(candidates[0])&&!lineup.includes(candidates[4]),
      'random-clinch':won&&last.fighters[side]===playableFighterCount,
    };
    for(const key of Object.keys(matches) as RoundChallenge[]){
      if(matches[key])patterns[key]++;
    }
  }
  return {fighters,patterns};
}

export type RoundChallenge='reverse-two'|'reverse-three'|'middle-two'|'middle-three'|'late-first'
  |'four-game-win'|'four-game-loss'|'full-two'|'full-three'|'perfect-opening-loss'|'closed-by-both'
  |'mirror-final'|'take-nine-lose-game'|'split-even'|'no-score-win'|'bench-endpoints'|'random-clinch';
