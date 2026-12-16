export const puzzleLevels=[
  {id:'normal',label:'ノーマル',size:8,mines:10,clues:42},
  {id:'hard',label:'ハード',size:12,mines:25,clues:32},
  {id:'ultra',label:'ウルトラハード',size:16,mines:55,clues:25},
] as const;

export function shuffled<T>(items:readonly T[],random=Math.random){
  const result=[...items];
  for(let i=result.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [result[i],result[j]]=[result[j],result[i]];
  }
  return result;
}

export function neighbors(cell:number,mineSize:number){
  const row=Math.floor(cell/mineSize), col=cell%mineSize;
  const result:number[]=[];
  for(let y=Math.max(0,row-1);y<=Math.min(mineSize-1,row+1);y++){
    for(let x=Math.max(0,col-1);x<=Math.min(mineSize-1,col+1);x++){
      const next=y*mineSize+x;
      if(next!==cell)result.push(next);
    }
  }
  return result;
}

export function placeMines(first:number,mineSize:number,mineCount:number,random=Math.random){
  const safe=new Set([first,...neighbors(first,mineSize)]);
  return new Set(shuffled(Array.from({length:mineSize**2},(_,i)=>i).filter(i=>!safe.has(i)),random).slice(0,mineCount));
}

export function revealCells(first:number,mines:Set<number>,revealed:Set<number>,flags:Set<number>,mineSize:number){
  const result=new Set(revealed);
  const queue=[first];
  while(queue.length){
    const cell=queue.pop()!;
    if(result.has(cell)||flags.has(cell)||mines.has(cell))continue;
    result.add(cell);
    const adjacent=neighbors(cell,mineSize);
    if(!adjacent.some(i=>mines.has(i)))queue.push(...adjacent);
  }
  return result;
}

export function fourLine(board:number[],cell:number){
  if(cell<0||!board[cell])return [];
  for(const [dy,dx] of [[1,0],[0,1],[1,1],[1,-1]]){
    const line=[cell];
    for(const sign of [-1,1]){
      let y=Math.floor(cell/7)+dy*sign,x=cell%7+dx*sign;
      while(y>=0&&y<6&&x>=0&&x<7&&board[y*7+x]===board[cell]){
        line.push(y*7+x);y+=dy*sign;x+=dx*sign;
      }
    }
    if(line.length>=4)return line;
  }
  return [];
}

export function dropCell(board:number[],column:number){
  for(let row=5;row>=0;row--)if(!board[row*7+column])return row*7+column;
  return -1;
}

export function sudokuConflicts(board:number[]){
  const clashes=new Set<number>();
  for(let cell=0;cell<81;cell++){
    if(!board[cell])continue;
    const row=Math.floor(cell/9),column=cell%9;
    for(let other=cell+1;other<81;other++){
      if(board[cell]!==board[other])continue;
      const y=Math.floor(other/9),x=other%9;
      if(row===y||column===x||(Math.floor(row/3)===Math.floor(y/3)&&Math.floor(column/3)===Math.floor(x/3))){
        clashes.add(cell);clashes.add(other);
      }
    }
  }
  return clashes;
}

export type WolfRole='人狼'|'占い師'|'村人';
export function wolfRoles(count:number,random=Math.random):WolfRole[]{
  return shuffled<WolfRole>(['人狼','占い師',...Array<WolfRole>(count-2).fill('村人')],random);
}
export function wolfVerdict(roles:WolfRole[],votes:number[]){
  const counts=roles.map((_,index)=>votes.filter(vote=>vote===index).length);
  const high=Math.max(...counts);
  const suspects=counts.flatMap((n,i)=>n===high?[i]:[]);
  const expelled=suspects.length===1?suspects[0]:null;
  return {counts,expelled,village:expelled!==null&&roles[expelled]==='人狼'};
}
