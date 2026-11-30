import type {TierRow} from './profile-data';

export function moveTierFighter(rows:TierRow[],fighter:number,rowId:string|null,before?:number):TierRow[]{
  const source=rows.find(row=>row.fighters.includes(fighter));
  const destination=rows.find(row=>row.id===rowId);
  if((rowId&&!destination)||(!source&&!destination)||before===fighter)return rows;
  const next=rows.map(row=>{
    if(row!==source&&row!==destination)return row;
    const fighters=row.fighters.filter(id=>id!==fighter);
    if(row===destination){
      const index=before===undefined?-1:fighters.indexOf(before);
      fighters.splice(index<0?fighters.length:index,0,fighter);
    }
    return {...row,fighters};
  });
  if(source&&source===destination){
    const fighters=next.find(row=>row.id===rowId)!.fighters;
    if(fighters.every((id,index)=>id===source.fighters[index]))return rows;
  }
  return next;
}
