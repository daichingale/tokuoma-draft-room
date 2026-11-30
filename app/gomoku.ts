export const boardSize=15;
export const boardArea=boardSize*boardSize;
export type Stone=1|2;
export type Difficulty='relaxed'|'standard';
const directions=[[0,1],[1,0],[1,1],[1,-1]] as const;

export function stoneAt(board:readonly number[],row:number,col:number){
  return row<0||row>=boardSize||col<0||col>=boardSize?-1:board[row*boardSize+col];
}

function line(board:readonly number[],position:number,stone:Stone,dy:number,dx:number){
  const row=Math.floor(position/boardSize),col=position%boardSize;
  const cells=[position];
  let openings=0;
  for(const sign of [-1,1]){
    let y=row+dy*sign,x=col+dx*sign;
    while(stoneAt(board,y,x)===stone){
      cells.push(y*boardSize+x);
      y+=dy*sign;x+=dx*sign;
    }
    if(stoneAt(board,y,x)===0)openings++;
  }
  return {cells,openings};
}

export function winningLine(board:readonly number[],position:number,stone:Stone){
  for(const [dy,dx] of directions){
    const {cells}=line(board,position,stone,dy,dx);
    if(cells.length>=5)return cells;
  }
  return [];
}

function threat(board:readonly number[],position:number,stone:Stone){
  let score=0;
  for(const [dy,dx] of directions){
    const {cells,openings}=line(board,position,stone,dy,dx);
    if(cells.length>=5)return Infinity;
    score+=([0,1,8,42,210][cells.length]??0)*([0,1,4][openings]??0);
  }
  return score;
}

export function computerMove(board:readonly number[],difficulty:Difficulty,random=Math.random){
  const candidates=board.flatMap((stone,position)=>{
    if(stone!==0)return [];
    const own=threat(board,position,2);
    const opposing=threat(board,position,1);
    const distance=Math.abs(Math.floor(position/boardSize)-7)+Math.abs(position%boardSize-7);
    return [{position,own,opposing,score:own+opposing*1.25-distance*.15}];
  });
  if(!candidates.length)return null;
  const win=candidates.find(move=>move.own===Infinity);
  if(win)return win.position;
  const block=candidates.find(move=>move.opposing===Infinity);
  if(block)return block.position;
  candidates.sort((a,b)=>b.score-a.score);
  return candidates[difficulty==='relaxed'?Math.floor(random()*Math.min(7,candidates.length)):0].position;
}
