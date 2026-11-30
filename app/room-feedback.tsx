'use client';
import {useEffect,useState} from 'react';

export default function RoomFeedback({message,error,onDismiss}:{message:string;error?:boolean;onDismiss?:()=>void}){
  const [expired,setExpired]=useState('');
  useEffect(()=>{
    setExpired('');
    if(!message||error)return;
    const timer=window.setTimeout(()=>setExpired(message),4200);
    return ()=>window.clearTimeout(timer);
  },[message,error]);
  if(!message||expired===message)return null;
  return <div className="room-feedback" data-error={error||undefined}>
    <span role={error?'alert':'status'}>{message}</span>
    <button type="button" aria-label="通知を閉じる" onClick={()=>{setExpired(message);onDismiss?.();}}>×</button>
  </div>;
}
