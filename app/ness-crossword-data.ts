import type {nessQuotes} from './ness-quotes';

import puzzle from '../docs/crossword/puzzle.json';

export const crosswordWidth=puzzle.width;
export const crosswordHeight=puzzle.height;
type Entry={answer:string;quote:typeof nessQuotes[number];clue:string;row:number;col:number;direction:'across'|'down'};

const entries=puzzle.entries as Entry[];

const startingCells=[...new Set(entries.map(entry=>entry.row*crosswordWidth+entry.col))].sort((a,b)=>a-b);

export const crosswordWords=entries.map(entry=>{
  const start=entry.row*crosswordWidth+entry.col;
  const step=entry.direction==='across'?1:crosswordWidth;
  return {...entry,number:startingCells.indexOf(start)+1,
    start,cells:Array.from(entry.answer,(_,index)=>start+index*step)};
}).sort((a,b)=>a.number-b.number);

export function crosswordInput(input:string){
  return input.normalize('NFKC').replace(/[\s・]/g,'').replace(/[ぁ-ゖ]/g,char=>String.fromCharCode(char.charCodeAt(0)+0x60));
}
