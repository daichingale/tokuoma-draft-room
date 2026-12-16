import {boardArea,winningLine,type Stone} from './gomoku';
import {neighbors,placeMines,revealCells,sudokuConflicts,puzzleLevels} from './mini-game-rules';
import {generateSudoku} from './sudoku-generator';

export const roomGameNames={gomoku:'五目並べ',mines:'マインスイーパー',sudoku:'数独'} as const;
export type RoomGameKind=keyof typeof roomGameNames;
type PuzzleLevel=typeof puzzleLevels[number]['id'];
type GomokuGame={
  kind:'gomoku';id:string;seats:number[];board:number[];turn:Stone;
  phase:'waiting'|'playing'|'win'|'draw';winner?:number;line?:number[];forfeit?:boolean;
};
type MinesGame={
  kind:'mines';id:string;level:PuzzleLevel;mines:number[]|null;opened:number[];flags:number[];
  phase:'playing'|'win'|'lost';hit?:number;
};
type SudokuGame={
  kind:'sudoku';id:string;level:PuzzleLevel;clues:number[];board:number[];phase:'playing'|'win';
};
type RoomGame=GomokuGame|MinesGame|SudokuGame;
export type RoomGames={gomoku?:GomokuGame;mines?:MinesGame;sudoku?:SudokuGame};
type GameResult={game:RoomGame|undefined}|{error:string};

export function isRoomGameKind(value:unknown):value is RoomGameKind{
  return typeof value==='string'&&Object.hasOwn(roomGameNames,value);
}

function cellNumber(value:unknown,size:number):value is number{
  return typeof value==='number'&&Number.isInteger(value)&&value>=0&&value<size;
}

export function leaveGomoku(game:GomokuGame|undefined,member:number):GomokuGame|undefined{
  if(!game?.seats.includes(member))return game;
  if(game.phase==='waiting')return undefined;
  if(game.phase!=='playing')return game;
  return {...game,phase:'win',winner:game.seats.find(seat=>seat!==member),forfeit:true};
}

function gomokuAction(game:GomokuGame|undefined,member:number,body:Record<string,unknown>):GameResult{
  if(body.move==='join'){
    if(!game||game.phase==='win'||game.phase==='draw'){
      return {game:{kind:'gomoku',id:crypto.randomUUID(),seats:[member],board:Array<number>(boardArea).fill(0),turn:1,phase:'waiting'}};
    }
    if(game.seats.includes(member))return {game};
    if(game.phase==='playing')return {error:'対局席は満員です。このまま観戦できます。'};
    return {game:{...game,seats:[...game.seats,member],phase:'playing'}};
  }
  if(!game||!game.seats.includes(member))return {error:'対局席に入ってください。'};
  if(body.move==='leave')return {game:leaveGomoku(game,member)};
  const {cell}=body;
  if(body.move!=='stone'||game.phase!=='playing'||game.seats[game.turn-1]!==member||
      body.turn!==game.board.filter(Boolean).length||!cellNumber(cell,boardArea)||game.board[cell]){
    return {error:'手番と空いているマスを確認してください。'};
  }
  const board=game.board.slice();
  board[cell]=game.turn;
  const line=winningLine(board,cell,game.turn);
  if(line.length)return {game:{...game,board,line,phase:'win',winner:member}};
  if(board.every(Boolean))return {game:{...game,board,phase:'draw'}};
  return {game:{...game,board,turn:game.turn===1?2:1}};
}

function minesAction(game:MinesGame,body:Record<string,unknown>):GameResult{
  const {size,mines:count}=puzzleLevels.find(level=>level.id===game.level)!;
  const {cell}=body;
  if(!cellNumber(cell,size**2)||game.opened.includes(cell))return {error:'閉じているマスを選んでください。'};
  if(body.move==='flag'&&typeof body.flagged==='boolean'){
    const flags=new Set(game.flags);
    if(!body.flagged)flags.delete(cell);
    else if(!flags.has(cell)&&flags.size>=count)return {error:'これ以上旗を立てられません。'};
    else flags.add(cell);
    return {game:{...game,flags:[...flags]}};
  }
  if(body.move!=='reveal'||game.flags.includes(cell))return {error:'旗を外してからマスを開いてください。'};
  const mines=game.mines?new Set(game.mines):placeMines(cell,size,count);
  if(mines.has(cell))return {game:{...game,phase:'lost',hit:cell}};
  const opened=[...revealCells(cell,mines,new Set(game.opened),new Set(game.flags),size)];
  return {game:{...game,mines:[...mines],opened,phase:opened.length===size**2-count?'win':'playing'}};
}

function sudokuAction(game:SudokuGame,body:Record<string,unknown>):GameResult{
  const {cell,value,previous}=body;
  if(body.move!=='digit'||!cellNumber(cell,81)||!cellNumber(value,10)||game.clues[cell]){
    return {error:'変更できるマスと数字を選んでください。'};
  }
  if(game.board[cell]===value)return {game};
  if(game.board[cell]!==previous)return {error:'同じマスを誰かが更新しました。最新の数字を確認してください。'};
  const board=game.board.slice();
  board[cell]=value;
  return {game:{...game,board,phase:board.every(Boolean)&&!sudokuConflicts(board).size?'win':'playing'}};
}

export function roomGameAction(
  games:RoomGames|undefined,kind:RoomGameKind,member:number,body:Record<string,unknown>,
):GameResult{
  const game=games?.[kind];
  if(body.gameId!==(game?.id??null))return {error:'新しい盤面に変わりました。最新の盤面を確認してください。'};
  if(kind==='gomoku')return gomokuAction(games?.gomoku,member,body);
  if(body.move==='start'){
    if(game?.phase==='playing')return {error:'この部屋ではすでにプレイ中です。'};
    const level=puzzleLevels.find(item=>item.id===body.level);
    if(!level)return {error:'難易度を選んでください。'};
    const id=crypto.randomUUID();
    if(kind==='mines')return {game:{kind,id,level:level.id,mines:null,opened:[],flags:[],phase:'playing'}};
    const clues=generateSudoku(level.clues);
    return {game:{kind,id,level:level.id,clues,board:clues.slice(),phase:'playing'}};
  }
  if(!game||game.phase!=='playing')return {error:'新しいゲームを始めてください。'};
  if(game.kind==='mines')return minesAction(game,body);
  if(game.kind==='sudoku')return sudokuAction(game,body);
  return {error:'対局の操作を確認してください。'};
}

export function roomGameView(games:RoomGames|undefined,kind:RoomGameKind,member:number,names:string[]){
  const game=games?.[kind];
  if(game?.kind==='mines'){
    const {size,mines:count}=puzzleLevels.find(level=>level.id===game.level)!;
    const mines=new Set(game.mines??[]);
    const open=new Set(game.opened);
    const cells=Array.from({length:size**2},(_,cell)=>{
      if(game.phase==='lost'&&mines.has(cell))return 'mine' as const;
      if(!open.has(cell))return null;
      return neighbors(cell,size).filter(next=>mines.has(next)).length;
    });
    return {member,names,game:{kind:game.kind,id:game.id,level:game.level,phase:game.phase,size,count,cells,flags:game.flags,hit:game.hit}};
  }
  return {member,names,game:game??null};
}
export type RoomGameView=ReturnType<typeof roomGameView>;
