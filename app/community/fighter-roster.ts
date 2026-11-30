import {fighters,playableFighterCount} from '../fighters';
import {fighterNumber} from '../fighter-image';

export const roster=fighters.slice(0,playableFighterCount).map((name,id)=>({id,name,number:fighterNumber(id)}));

function searchKey(text:string){
  return text.normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g,kana=>String.fromCharCode(kana.charCodeAt(0)-0x60));
}

export function searchFighters(query:string){
  const search=searchKey(query.trim());
  return roster.filter(item=>searchKey(item.name).includes(search)||item.number.startsWith(search));
}
