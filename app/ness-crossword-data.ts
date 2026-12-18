import type {nessQuotes} from './ness-quotes';

import puzzle from '../docs/crossword/puzzle.json';
import collection from '../docs/crossword/puzzles.json';
type Entry={answer:string;quote:typeof nessQuotes[number];clue:string;row:number;col:number;direction:'across'|'down'};

export const crosswordPuzzles=[puzzle,...collection].map(({width,height,entries})=>{
  const starts=[...new Set(entries.map(entry=>entry.row*width+entry.col))].sort((a,b)=>a-b);
  const words=(entries as Entry[]).map(entry=>{
    const start=entry.row*width+entry.col;
    const step=entry.direction==='across'?1:width;
    return {...entry,number:starts.indexOf(start)+1,
      start,cells:Array.from(entry.answer,(_,index)=>start+index*step)};
  }).sort((a,b)=>a.number-b.number);
  return {width,height,words};
});

export function crosswordInput(input:string){
  return input.normalize('NFKC').replace(/[\s・]/g,'').replace(/[ぁ-ゖ]/g,char=>String.fromCharCode(char.charCodeAt(0)+0x60));
}
