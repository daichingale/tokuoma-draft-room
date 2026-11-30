export type PuzzleDifficulty='normal'|'hard'|'ultra';
export type LocalMiniResult=
  |{game:'mines';level:PuzzleDifficulty;time:number;flagless:boolean}
  |{game:'sudoku';level:PuzzleDifficulty;time:number;clean:boolean}
  |{game:'gomoku';mode:'standard'|'relaxed'|'local';outcome:'win'|'loss'|'draw'|'local';moves:number;undone:boolean}
  |{game:'four';outcome:'vertical'|'horizontal'|'diagonal'|'draw';moves:number}
  |{game:'wolf-local';village:boolean;players:number};
export type OnlineWolfResult={game:'wolf-online';role:'人狼'|'占い師'|'村人';won:boolean;alive:boolean;day:number;players:number};
export type MiniResult=LocalMiniResult|OnlineWolfResult;

const integer=(value:unknown,min:number,max:number)=>typeof value==='number'&&Number.isInteger(value)&&value>=min&&value<=max;

export function readLocalMiniResult(input:unknown):LocalMiniResult|null{
  if(!input||typeof input!=='object')return null;
  const result=input as LocalMiniResult;
  switch(result.game){
    case 'mines':
    case 'sudoku':
      if(!['normal','hard','ultra'].includes(result.level)||!integer(result.time,1,Number.MAX_SAFE_INTEGER))return null;
      if(result.game==='mines'&&typeof result.flagless==='boolean')return {game:result.game,level:result.level,time:result.time,flagless:result.flagless};
      if(result.game==='sudoku'&&typeof result.clean==='boolean')return {game:result.game,level:result.level,time:result.time,clean:result.clean};
      return null;
    case 'gomoku':
      if(!integer(result.moves,9,225)||typeof result.undone!=='boolean')return null;
      if(result.outcome==='draw'?result.moves!==225:result.outcome==='win'?result.moves%2!==1:result.outcome==='loss'?result.moves%2!==0:result.outcome!=='local')return null;
      if(result.mode==='local'?result.outcome==='local'||result.outcome==='draw':['standard','relaxed'].includes(result.mode)&&result.outcome!=='local'){
        return {game:result.game,mode:result.mode,outcome:result.outcome,moves:result.moves,undone:result.undone};
      }
      return null;
    case 'four':
      if(!integer(result.moves,7,42)||!['vertical','horizontal','diagonal','draw'].includes(result.outcome)||result.outcome==='draw'&&result.moves!==42)return null;
      return {game:result.game,outcome:result.outcome,moves:result.moves};
    case 'wolf-local':
      return integer(result.players,3,6)&&typeof result.village==='boolean'?{game:result.game,players:result.players,village:result.village}:null;
    default:return null;
  }
}
