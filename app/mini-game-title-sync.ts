'use client';
import {useEffect,useRef} from 'react';
import {isUuid} from './community/shared';
import type {LocalMiniResult} from './mini-game-results';

type Pending={id:string;result:LocalMiniResult};
const queueKey='tokuoma-mini-game-results';
let flushing:Promise<void>|null=null;

function pending():Pending[]{
  try{return JSON.parse(localStorage.getItem(queueKey)??'[]') as Pending[];}
  catch{return [];}
}

export function syncMiniGameResults(){
  if(flushing)return flushing;
  flushing=(async()=>{
    while(true){
      const batch=pending().slice(0,30);
      const token=localStorage.getItem('tokuoma-player');
      if(!batch.length||!isUuid(token))return;
      const response=await fetch('/api/mini-game-results',{
        method:'POST',headers:{'Content-Type':'application/json','X-Player-Token':token},
        body:JSON.stringify(batch),keepalive:true,
      });
      if(!response.ok)return;
      const saved=new Set(batch.map(event=>event.id));
      localStorage.setItem(queueKey,JSON.stringify(pending().filter(event=>!saved.has(event.id))));
    }
  })().catch(()=>{}).finally(()=>{flushing=null;});
  return flushing;
}

export function useMiniGameTitleResult(result:LocalMiniResult|null,round=0){
  const savedRound=useRef<number|null>(null);
  useEffect(()=>{
    if(!result||savedRound.current===round)return;
    savedRound.current=round;
    const id=crypto.randomUUID();
    try{
      const token=localStorage.getItem('tokuoma-player');
      if(!isUuid(token))localStorage.setItem('tokuoma-player',crypto.randomUUID());
      localStorage.setItem(queueKey,JSON.stringify([...pending(),{id,result}]));
    }catch{return;}
    void syncMiniGameResults();
  },[result,round]);
}
