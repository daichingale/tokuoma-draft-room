type Stone=1|2;
export type ReversiGame={
  kind:'reversi';id:string;seats:number[];board:number[];turn:Stone;moveCount:number;
  phase:'waiting'|'playing'|'finished';lastMove?:number;passed?:Stone;winner?:number;forfeit?:boolean;
};
export const reversiSize=8;
const directions=[[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]] as const;
const opponent=(stone:Stone):Stone=>stone===1?2:1;

export function reversiCaptures(board:readonly number[],cell:number,stone:Stone){
  if(!Number.isInteger(cell)||cell<0||cell>=64||board[cell]!==0)return [];
  const row=Math.floor(cell/8),column=cell%8;
  const flips:number[]=[];
  for(const [dy,dx] of directions){
    const line:number[]=[];
    let r=row+dy,c=column+dx;
    while(r>=0&&r<8&&c>=0&&c<8){
      const next=r*8+c;
      if(board[next]===opponent(stone))line.push(next);
      else{
        if(board[next]===stone&&line.length)flips.push(...line);
        break;
      }
      r+=dy;c+=dx;
    }
  }
  return flips;
}

export function reversiLegalMoves(board:readonly number[],stone:Stone){
  return board.flatMap((_,cell)=>reversiCaptures(board,cell,stone).length?[cell]:[]);
}

export function reversiCounts(board:readonly number[]){
  return [board.filter(stone=>stone===1).length,board.filter(stone=>stone===2).length] as const;
}

function initialBoard(){
  const board=Array<number>(64).fill(0);
  board[28]=board[35]=1;
  board[27]=board[36]=2;
  return board;
}

export function leaveReversi(game:ReversiGame|undefined,member:number):ReversiGame|undefined{
  if(!game?.seats.includes(member))return game;
  if(game.phase==='waiting')return undefined;
  if(game.phase==='finished')return game;
  return {...game,phase:'finished',forfeit:true,winner:game.seats.find(seat=>seat!==member)};
}

export function reversiAction(game:ReversiGame|undefined,member:number,body:Record<string,unknown>):
  {game:ReversiGame|undefined}|{error:string}{
  if(body.gameId!==(game?.id??null))return {error:'新しい盤面に切り替わりました。'};
  if(body.move==='join'){
    if(!game||game.phase==='finished'){
      return {game:{kind:'reversi',id:crypto.randomUUID(),seats:[member],board:initialBoard(),turn:1,moveCount:0,phase:'waiting'}};
    }
    if(game.seats.includes(member))return {game};
    if(game.phase==='playing')return {error:'対局席は満員です。このまま観戦できます。'};
    return {game:{...game,seats:[...game.seats,member],phase:'playing'}};
  }
  if(!game?.seats.includes(member))return {error:'対局席に入ってください。'};
  if(body.move==='leave')return {game:leaveReversi(game,member)};
  if(body.move!=='stone'||game.phase!=='playing'||game.seats[game.turn-1]!==member||
    body.moveCount!==game.moveCount||typeof body.cell!=='number')return {error:'手番を確認してください。'};
  const flips=reversiCaptures(game.board,body.cell,game.turn);
  if(!flips.length)return {error:'相手の石を挟めるマスに置いてください。'};
  const board=game.board.slice();
  board[body.cell]=game.turn;
  for(const cell of flips)board[cell]=game.turn;
  const updated={...game,board,lastMove:body.cell,moveCount:game.moveCount+1,passed:undefined};
  const next=opponent(game.turn);
  if(reversiLegalMoves(board,next).length)return {game:{...updated,turn:next}};
  if(reversiLegalMoves(board,game.turn).length)return {game:{...updated,passed:next}};
  const [black,white]=reversiCounts(board);
  return {game:{...updated,phase:'finished',winner:black===white?undefined:game.seats[black>white?0:1]}};
}
