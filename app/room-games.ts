import {boardArea,winningLine,type Stone} from './gomoku';
import {leaveReversi,reversiAction,type ReversiGame} from './reversi';
import {bluffAction,bluffView,leaveBluff,type BluffGame} from './room-bluff';
import {leavePuzzleRace,puzzleRaceAction,puzzleRaceView,type PuzzleRace} from './room-puzzle-race';

export const roomGameNames={gomoku:'五目並べ',mines:'マインスイーパー',sudoku:'数独',reversi:'リバーシ',bluff:'選出ブラフ'} as const;
export type RoomGameKind=keyof typeof roomGameNames;
type GomokuGame={
  kind:'gomoku';id:string;seats:number[];board:number[];turn:Stone;moves?:number[];positionVersion?:number;
  undo?:{id:string;requestedBy:number};undoResult?:'approved'|'declined'|'canceled';
  phase:'waiting'|'playing'|'win'|'draw';winner?:number;line?:number[];forfeit?:boolean;
};
export type GomokuComment={id:string;member:number;text:string;createdAt:number};
export const gomokuCommentLimit=160;
export type RoomGames={gomoku?:GomokuGame;reversi?:ReversiGame;bluff?:BluffGame;gomokuComments?:GomokuComment[];races?:Partial<Record<'mines'|'sudoku',PuzzleRace>>};
type GomokuChange={game:GomokuGame|undefined}|{error:string};

export function isRoomGameKind(value:unknown):value is RoomGameKind{
  return typeof value==='string'&&Object.hasOwn(roomGameNames,value);
}

function cellNumber(value:unknown,size:number):value is number{
  return typeof value==='number'&&Number.isInteger(value)&&value>=0&&value<size;
}

export function leaveGomoku(game:GomokuGame|undefined,member:number):GomokuGame|undefined{
  if(!game?.seats.includes(member))return game;
  if(game.phase==='waiting')return undefined;
  if(game.phase!=='playing')return game.undo?{...game,undo:undefined}:game;
  return {...game,phase:'win',winner:game.seats.find(seat=>seat!==member),forfeit:true,undo:undefined};
}

function gomokuAction(game:GomokuGame|undefined,member:number,body:Record<string,unknown>):GomokuChange{
  if(body.move==='join'){
    if(game?.undo)return {error:'待ったの確認が終わってから参加してください。'};
    if(!game||game.phase==='win'||game.phase==='draw'){
      return {game:{kind:'gomoku',id:crypto.randomUUID(),seats:[member],board:Array<number>(boardArea).fill(0),turn:1,phase:'waiting'}};
    }
    if(game.seats.includes(member))return {game};
    if(game.phase==='playing')return {error:'対局席は満員です。このまま観戦できます。'};
    return {game:{...game,seats:[...game.seats,member],phase:'playing'}};
  }
  if(!game||!game.seats.includes(member))return {error:'対局席に入ってください。'};
  if(body.move==='leave')return {game:leaveGomoku(game,member)};
  const positionVersion=game.positionVersion??0;
  if(body.move==='undoRequest'){
    const last=game.moves?.at(-1);
    if(game.undo||game.seats.length!==2||game.forfeit||last===undefined||
      game.board[last]!==game.seats.indexOf(member)+1||body.positionVersion!==positionVersion){
      return {error:'自分が直前に置いた石を確認してください。'};
    }
    return {game:{...game,undo:{id:crypto.randomUUID(),requestedBy:member},undoResult:undefined}};
  }
  if(body.move==='undoRespond'){
    const undo=game.undo;
    if(!undo||body.requestId!==undo.id)return {error:'待ったの申請が変わりました。'};
    if(body.answer==='cancel'&&member===undo.requestedBy||
      body.answer==='decline'&&member!==undo.requestedBy){
      return {game:{...game,undo:undefined,undoResult:body.answer==='cancel'?'canceled':'declined'}};
    }
    if(body.answer!=='approve'||member===undo.requestedBy)return {error:'相手の承諾が必要です。'};
    const board=game.board.slice();
    const moves=game.moves!.slice();
    const last=moves.pop()!;
    board[last]=0;
    return {game:{...game,board,moves,positionVersion:positionVersion+1,undo:undefined,undoResult:'approved',
      turn:game.seats.indexOf(undo.requestedBy)===0?1:2,phase:'playing',winner:undefined,line:undefined}};
  }
  const {cell}=body;
  if(game.undo)return {error:'待ったの確認が終わってから石を置いてください。'};
  if(body.move!=='stone'||game.phase!=='playing'||game.seats[game.turn-1]!==member||
      body.turn!==game.board.filter(Boolean).length||
      body.positionVersion!==undefined&&body.positionVersion!==positionVersion||
      !cellNumber(cell,boardArea)||game.board[cell]){
    return {error:'手番と空いているマスを確認してください。'};
  }
  const board=game.board.slice();
  board[cell]=game.turn;
  const line=winningLine(board,cell,game.turn);
  const updated={...game,board,moves:[...(game.moves??[]),cell],positionVersion:positionVersion+1,undoResult:undefined};
  if(line.length)return {game:{...updated,line,phase:'win',winner:member}};
  if(board.every(Boolean))return {game:{...updated,phase:'draw'}};
  return {game:{...updated,turn:game.turn===1?2:1}};
}

function gomokuChat(comments:GomokuComment[],member:number,body:Record<string,unknown>):{gomokuComments:GomokuComment[]}|{error:string}{
  const {entryId,text}=body;
  if(typeof entryId!=='string'||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(entryId)||
    typeof text!=='string'||!text.trim()||text.length>gomokuCommentLimit){
    return {error:'コメントは1〜'+gomokuCommentLimit+'文字で入力してください。'};
  }
  if(comments.some(comment=>comment.member===member&&comment.id===entryId))return {gomokuComments:comments};
  const now=Date.now();
  if(comments.some(comment=>comment.member===member&&now-comment.createdAt<850)){
    return {error:'少し待ってから送信してください。'};
  }
  return {gomokuComments:[...comments,{id:entryId,member,text:text.trim(),createdAt:now}].slice(-60)};
}

export function roomGameAction(
  games:RoomGames|undefined,kind:RoomGameKind,member:number,body:Record<string,unknown>,now=Date.now(),
):{games:RoomGames}|{error:string}{
  if(kind==='gomoku'){
    if(body.move==='comment'){
      const change=gomokuChat(games?.gomokuComments??[],member,body);
      return 'error' in change?change:{games:{...games,gomokuComments:change.gomokuComments}};
    }
    const game=games?.gomoku;
    if(body.gameId!==(game?.id??null))return {error:'新しい盤面に変わりました。最新の盤面を確認してください。'};
    const change=gomokuAction(game,member,body);
    return 'error' in change?change:{games:{...games,gomoku:change.game}};
  }
  if(kind==='reversi'){
    const change=reversiAction(games?.reversi,member,body);
    return 'error' in change?change:{games:{...games,reversi:change.game}};
  }
  if(kind==='bluff'){
    const game=games?.bluff;
    if(body.gameId!==(game?.id??null))return {error:'対戦が切り替わりました。最新の画面を確認してください。'};
    const change=bluffAction(game,member,body);
    return 'error' in change?change:{games:{...games,bluff:change.game}};
  }
  const change=puzzleRaceAction(games?.races?.[kind],kind,member,body,now);
  return 'error' in change?change:{games:{...games,races:{...games?.races,[kind]:change.race}}};
}

export function leaveRoomGames(games:RoomGames,member:number):RoomGames{
  const {races}=games;
  return {...games,gomoku:leaveGomoku(games.gomoku,member),reversi:leaveReversi(games.reversi,member),
    bluff:leaveBluff(games.bluff,member),races:races&&{
    mines:races.mines&&leavePuzzleRace(races.mines,member),
    sudoku:races.sudoku&&leavePuzzleRace(races.sudoku,member),
  }};
}

export function roomGameView(games:RoomGames|undefined,kind:RoomGameKind,member:number,names:string[]){
  if(kind==='gomoku'){
    const game=games?.gomoku;
    const info={member,names,gomokuComments:games?.gomokuComments??[]};
    if(!game)return {...info,game:null};
    const {moves,...view}=game;
    return {...info,game:{...view,lastMove:moves?.at(-1)}};
  }
  if(kind==='reversi')return {member,names,gomokuComments:[],game:games?.reversi??null};
  if(kind==='bluff'){
    const game=games?.bluff;
    return {member,names,gomokuComments:[],game:game?bluffView(game,member):null};
  }
  const race=games?.races?.[kind];
  return {member,names,gomokuComments:[],game:race?puzzleRaceView(race,member):null};
}
export type RoomGameView=ReturnType<typeof roomGameView>;
