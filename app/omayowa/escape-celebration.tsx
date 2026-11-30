'use client';
import {useEffect,useRef,useState} from 'react';

import type {Points} from './points';

type Escape={id:string;player:string;count:number;laps:number;loser:string;points:Points};
export default function EscapeCelebration({escape}:{escape:Escape|null}){
  const seen=useRef<string|null|undefined>(undefined);
  const [celebration,setCelebration]=useState<Escape|null>(null);
  useEffect(()=>{
    if(seen.current!==undefined&&escape&&seen.current!==escape.id)setCelebration(escape);
    seen.current=escape?.id??null;
  },[escape?.id]);
  useEffect(()=>{
    if(!celebration)return;
    const timer=window.setTimeout(()=>setCelebration(null),6500);
    return ()=>window.clearTimeout(timer);
  },[celebration]);
  if(!celebration)return null;
  const escaped=celebration.laps>0;
  const title=escaped?'幽閉脱出！！':'連敗ポイント被弾！！';
  return <aside className="escape-celebration" aria-label={title}>
    <div role="status"><span className="escape-stars" aria-hidden="true">✦　✧　✦</span>
      <strong>{title}</strong>
      {escaped&&<p>{celebration.player}さんが{celebration.laps}幽閉（{celebration.count}連敗）から脱出</p>}
      <small>{celebration.loser}さんに{celebration.points}点が加算されました</small>
    </div>
    <button type="button" aria-label="演出を閉じる" onClick={()=>setCelebration(null)}>×</button>
  </aside>;
}
