import {shuffled} from './mini-game-rules';

const digits=[1,2,3,4,5,6,7,8,9];
const indexes=Array.from({length:81},(_,index)=>index);
const groups=indexes.map(index=>{
  const row=Math.floor(index/9),column=index%9;
  return [row,9+column,18+Math.floor(row/3)*3+Math.floor(column/3)];
});
const allDigits=0x3fe;

export function sudokuSolutionCount(board:readonly number[]){
  const cells=[...board];
  const used=Array<number>(27).fill(0);
  for(const index of indexes){
    const digit=cells[index];
    if(!digit)continue;
    const bit=1<<digit;
    for(const group of groups[index]){
      if(used[group]&bit)return 0;
      used[group]|=bit;
    }
  }

  function search(limit:number):number{
    let chosen=-1,options=0,fewest=10;
    for(const index of indexes){
      if(cells[index])continue;
      const [a,b,c]=groups[index];
      const mask=allDigits&~(used[a]|used[b]|used[c]);
      if(!mask)return 0;
      let count=0;
      for(let bits=mask;bits;bits&=bits-1)count++;
      if(count>=fewest)continue;
      chosen=index;options=mask;fewest=count;
      if(count===1)break;
    }
    if(chosen===-1)return 1;
    let total=0;
    while(options&&total<limit){
      const bit=options&-options;
      options^=bit;
      cells[chosen]=31-Math.clz32(bit);
      for(const group of groups[chosen])used[group]|=bit;
      total+=search(limit-total);
      for(const group of groups[chosen])used[group]^=bit;
      cells[chosen]=0;
    }
    return total;
  }
  return search(2);
}

export function generateSudoku(clueTarget:number,random=Math.random){
  const order=()=>shuffled([0,1,2],random).flatMap(group=>shuffled([0,1,2],random).map(offset=>group*3+offset));
  const rows=order(),columns=order(),values=shuffled(digits,random);
  const board=rows.flatMap(row=>columns.map(column=>values[(row*3+Math.floor(row/3)+column)%9]));
  let clues=81;
  for(const index of shuffled(indexes,random)){
    const value=board[index];
    board[index]=0;
    if(sudokuSolutionCount(board)!==1)board[index]=value;
    else if(--clues===clueTarget)break;
  }
  return board;
}
