import type {ReactNode} from 'react';
import {pointValue,signedPoints,type Points} from './points';
import {fighters} from '../fighters';

export type PointEntry={id:string;player:string;source:string;points:Points;note:string;mainFighter:number|null;created:number};

const timeFormat=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',hour:'2-digit',minute:'2-digit',second:'2-digit'});
const pointSummary=(entry:PointEntry)=><span className="point-summary">
  <strong>{entry.player} <span>{signedPoints(entry.points)}{entry.source}</span></strong>
  {entry.mainFighter!=null&&<small>{fighters[entry.mainFighter]} · {String(pointValue(entry.points)/BigInt(2))}点 × 2</small>}
  {entry.id.startsWith('close:')?<small>本日の締め · 抱え堕ち</small>:entry.note&&<small>{entry.note}</small>}
</span>;

export default function PointHistory({entries,actions}:{entries:PointEntry[];actions?:(entry:PointEntry)=>ReactNode}){
  if(!entries.length)return null;
  const groups=new Map<string,PointEntry[]>();
  for(const entry of entries){
    const kind=entry.id.startsWith('match:')?'match':entry.id.startsWith('close:')?'close':entry.id.startsWith('all-in:')?'all-in':'manual';
    const key=JSON.stringify([kind,entry.player,entry.source,entry.points,entry.note,entry.mainFighter]);
    const group=groups.get(key);
    if(group)group.push(entry);
    else groups.set(key,[entry]);
  }
  return <details id="omayowa-point-history" className="panel omayowa-disclosure">
    <summary>ポイント履歴（{entries.length}件）</summary>
    <ul className="omayowa-history">{Array.from(groups,([key,group])=><li key={key}>
      {group.length===1?<>{pointSummary(group[0])}{actions?.(group[0])}</>:
        <details className="point-history-group">
          <summary>{pointSummary(group[0])}<span className="point-repeat">同じ内容が{group.length}件</span></summary>
          <ul className="omayowa-history">{group.map(entry=><li key={entry.id}>
            <time dateTime={new Date(entry.created).toISOString()}>{timeFormat.format(entry.created)}</time>{actions?.(entry)}
          </li>)}</ul>
        </details>}
    </li>)}</ul>
  </details>;
}
