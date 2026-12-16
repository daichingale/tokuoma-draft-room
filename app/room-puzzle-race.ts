import {neighbors,placeMines,puzzleLevels,revealCells,sudokuConflicts} from './mini-game-rules';
import {generateSudoku} from './sudoku-generator';

type PuzzleKind='mines'|'sudoku';
type Level=typeof puzzleLevels[number]['id'];
type Seed={kind:'mines';size:number;count:number;mines:number[];opened:number[]}|
  {kind:'sudoku';clues:number[]};
type Entries={kind:'mines';opened:number[];flags:number[];hit?:number}|
  {kind:'sudoku';digits:number[]};
type Finish='solved'|'mine'|'forfeit';
type Racer={member:number;entries:Entries;finish?:Finish;finishedAt?:number};

export type PuzzleRace={
  id:string;kind:PuzzleKind;level:Level;seed:Seed;players:Racer[];startsAt:number|null;
};
type Result={race:PuzzleRace|undefined}|{error:string};

function cellIndex(value:unknown,limit:number):value is number{
  return typeof value==='number'&&Number.isInteger(value)&&value>=0&&value<limit;
}

function newSeed(kind:PuzzleKind,level:typeof puzzleLevels[number]):Seed{
  if(kind==='sudoku')return {kind,clues:generateSudoku(level.clues)};
  const first=Math.floor(level.size/2)*(level.size+1);
  const mines=placeMines(first,level.size,level.mines);
  return {kind,size:level.size,count:level.mines,mines:[...mines],
    opened:[...revealCells(first,mines,new Set(),new Set(),level.size)]};
}

function newRacer(member:number,seed:Seed):Racer{
  return {member,entries:seed.kind==='mines'
    ?{kind:'mines',opened:[...seed.opened],flags:[]}
    :{kind:'sudoku',digits:[...seed.clues]}};
}

function raceFinished(race:PuzzleRace){
  return race.startsAt!==null&&race.players.every(player=>player.finish);
}

export function leavePuzzleRace(race:PuzzleRace,member:number,now=Date.now()):PuzzleRace|undefined{
  if(!race.players.some(player=>player.member===member&&!player.finish))return race;
  if(race.startsAt===null)return undefined;
  return {...race,players:race.players.map(player=>player.member===member
    ?{...player,finish:'forfeit',finishedAt:Math.max(now,race.startsAt!)}
    :player)};
}

export function puzzleRaceAction(
  race:PuzzleRace|undefined,kind:PuzzleKind,member:number,body:Record<string,unknown>,now=Date.now(),
):Result{
  if(body.gameId!==(race?.id??null))return {error:'新しいレースに切り替わりました。'};
  if(body.move==='raceJoin'){
    if(!race||raceFinished(race)){
      const level=puzzleLevels.find(item=>item.id===body.level);
      if(!level)return {error:'難易度を選んでください。'};
      const seed=newSeed(kind,level);
      return {race:{id:crypto.randomUUID(),kind,level:level.id,seed,players:[newRacer(member,seed)],startsAt:null}};
    }
    if(race.players.some(player=>player.member===member))return {race};
    if(race.startsAt!==null)return {error:'このレースは観戦できます。'};
    return {race:{...race,players:[...race.players,newRacer(member,race.seed)],startsAt:now+3000}};
  }
  const index=race?.players.findIndex(player=>player.member===member)??-1;
  if(!race||index<0)return {error:'レースに参加してください。'};
  const player=race.players[index];
  if(body.move==='raceLeave')return {race:leavePuzzleRace(race,member,now)};
  if(race.startsAt===null||now<race.startsAt)return {error:'レースの開始を待ってください。'};
  if(player.finish)return {error:'自分のレースは終了しています。'};

  const {cell,value,previous}=body;
  const seed=race.seed;
  const entries=player.entries;
  let next:Racer;
  if(seed.kind==='mines'&&entries.kind==='mines'){
    if(!cellIndex(cell,seed.size**2)||entries.opened.includes(cell))return {error:'閉じているマスを選んでください。'};
    const flags=new Set(entries.flags);
    if(body.move==='flag'&&typeof body.flagged==='boolean'){
      if(!body.flagged)flags.delete(cell);
      else if(!flags.has(cell)&&flags.size>=seed.count)return {error:'これ以上旗を立てられません。'};
      else flags.add(cell);
      next={...player,entries:{...entries,flags:[...flags]}};
    }else{
      if(body.move!=='reveal'||flags.has(cell))return {error:'旗を外してからマスを開いてください。'};
      const mines=new Set(seed.mines);
      if(mines.has(cell))next={...player,entries:{...entries,hit:cell},finish:'mine',finishedAt:now};
      else{
        const opened=[...revealCells(cell,mines,new Set(entries.opened),flags,seed.size)];
        next={...player,entries:{...entries,opened}};
        if(opened.length===seed.size**2-seed.count)next={...next,finish:'solved',finishedAt:now};
      }
    }
  }else if(seed.kind==='sudoku'&&entries.kind==='sudoku'){
    if(body.move!=='digit'||!cellIndex(cell,81)||!cellIndex(value,10)||seed.clues[cell]){
      return {error:'変更できるマスと数字を選んでください。'};
    }
    if(entries.digits[cell]===value)return {race};
    if(entries.digits[cell]!==previous)return {error:'最新の数字を確認してください。'};
    const digits=entries.digits.slice();
    digits[cell]=value;
    next={...player,entries:{...entries,digits}};
    if(digits.every(Boolean)&&!sudokuConflicts(digits).size)next={...next,finish:'solved',finishedAt:now};
  }else return {error:'この盤面を開き直してください。'};
  const players=race.players.slice();
  players[index]=next;
  return {race:{...race,players}};
}

function boardView(seed:Seed,player:Racer,detail:boolean){
  if(seed.kind==='mines'&&player.entries.kind==='mines'){
    const {opened,flags,hit}=player.entries;
    const mines=new Set(seed.mines);
    const open=new Set(opened);
    const cells=Array.from({length:seed.size**2},(_,cell)=>{
      if(detail&&hit!==undefined&&mines.has(cell))return 'mine' as const;
      if(!open.has(cell))return null;
      return detail?neighbors(cell,seed.size).filter(other=>mines.has(other)).length:0;
    });
    return {kind:seed.kind,size:seed.size,count:seed.count,cells,flags:detail?flags:[],hit:detail?hit:undefined,detail};
  }
  if(seed.kind==='sudoku'&&player.entries.kind==='sudoku'){
    const mask=(digit:number)=>detail?digit:Number(!!digit);
    return {kind:seed.kind,clues:seed.clues.map(mask),digits:player.entries.digits.map(mask),detail};
  }
  return null;
}

export function puzzleRaceView(race:PuzzleRace,member:number,now=Date.now()){
  const complete=raceFinished(race);
  const seated=race.players.some(player=>player.member===member);
  const solved=race.players.filter(player=>player.finish==='solved');
  const best=Math.min(...solved.map(player=>player.finishedAt!));
  return {
    kind:race.kind,id:race.id,level:race.level,startsAt:race.startsAt,serverNow:now,complete,
    winners:solved.filter(player=>player.finishedAt===best).map(player=>player.member),
    players:race.players.map(player=>({
      member:player.member,finish:player.finish,finishedAt:player.finishedAt,
      board:race.startsAt!==null&&now>=race.startsAt
        ?boardView(race.seed,player,complete||!seated||player.member===member):null,
    })),
  };
}
export type PuzzleRaceView=ReturnType<typeof puzzleRaceView>;
