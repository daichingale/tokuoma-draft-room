import {playableFighterCount} from './fighters';

const storageKey='tokuoma-fighter-notes';
export const fighterNoteLimit=1600;
export type FighterNotes=Partial<Record<number,string>>;

export function isNoteFighter(value:number|null):value is number{
  return value!==null&&Number.isInteger(value)&&value>=0&&value<playableFighterCount;
}

export function readFighterNotes(storage:Pick<Storage,'getItem'>):FighterNotes{
  const raw=storage.getItem(storageKey);
  if(!raw)return {};
  let data:unknown;
  try{data=JSON.parse(raw);}catch{return {};}
  if(!data||typeof data!=='object'||Array.isArray(data))return {};
  const notes:FighterNotes={};
  for(const [key,value] of Object.entries(data)){
    const id=Number(key);
    if(String(id)===key&&isNoteFighter(id)&&typeof value==='string'&&value.trim()){
      notes[id]=value.slice(0,fighterNoteLimit);
    }
  }
  return notes;
}

export function saveFighterNote(storage:Pick<Storage,'getItem'|'setItem'>,fighter:number,text:string){
  const notes=readFighterNotes(storage);
  if(!isNoteFighter(fighter))return notes;
  const note=text.trim().slice(0,fighterNoteLimit);
  if(note)notes[fighter]=note;
  else delete notes[fighter];
  storage.setItem(storageKey,JSON.stringify(notes));
  return notes;
}
