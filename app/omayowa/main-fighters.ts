import {fighters,playableFighterCount} from '../fighters';

export function isOmayowaMainFighter(id:unknown):id is number{
  return typeof id==='number'&&Number.isInteger(id)&&id>=0&&id<playableFighterCount&&!fighters[id].startsWith('Mii ');
}
