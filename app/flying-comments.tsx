'use client';

import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {createPortal} from 'react-dom';
import {applauseMessages,rewardById} from './gacha-catalog';

export type FlyingComment={id:string;text:string;createdAt:number;style?:string;quote?:boolean};
type Flight=FlyingComment&{lane:number;delay:number;kind:'applause'|'entrance'|'comment'};
const noEntrances:FlyingComment[]=[];
const kindOf=(comment:FlyingComment):Flight['kind']=>rewardById.get(comment.style??'')?.category==='entrance'
  ?'entrance':applauseMessages.has(comment.text)?'applause':'comment';

export default function FlyingComments({comments,entrances=noEntrances,stream=false,showText=true}:{
  comments:FlyingComment[];entrances?:FlyingComment[];stream?:boolean;showText?:boolean;
}){
  const [flights,setFlights]=useState<Flight[]>([]);
  const seen=useRef<Set<string>|null>(null);
  useEffect(()=>{
    const latest=[...comments,...entrances];
    if(seen.current===null){
      seen.current=new Set(latest.filter(comment=>kindOf(comment)!=='entrance'||Date.now()-comment.createdAt>4500)
        .map(comment=>comment.id));
    }
    const fresh=latest.filter(comment=>!seen.current!.has(comment.id));
    seen.current=new Set([...seen.current,...fresh.map(comment=>comment.id)].slice(-400));
    if(!showText)setFlights(current=>current.some(flight=>flight.kind==='comment')?current.filter(flight=>flight.kind!=='comment'):current);
    if(!fresh.length)return;
    const count=stream?6:3;
    const lanes=Array.from({length:count},(_,index)=>index);
    const next:Flight[]=[
      ...fresh.filter(comment=>kindOf(comment)!=='comment').slice(-4),
      ...(showText?fresh.filter(comment=>kindOf(comment)==='comment').slice(-12):[]),
    ].map((comment,index)=>{
      if(!lanes.length)for(let lane=0;lane<count;lane++)lanes.push(lane);
      const lane=lanes.splice(Math.floor(Math.random()*lanes.length),1)[0];
      return {...comment,text:Array.from(comment.text.replace(/\s+/g,' ')).slice(0,100).join(''),
        lane,delay:Math.floor(index/count)*1.6+(index%count)*.14,kind:kindOf(comment)};
    });
    setFlights(current=>[...current,...next].slice(-24));
  },[comments,entrances,stream,showText]);

  const visible=showText?flights:flights.filter(flight=>flight.kind!=='comment');
  if(!visible.length)return null;

  const dismiss=(id:string)=>setFlights(current=>current.filter(item=>item.id!==id));
  return createPortal(<div className={stream?'flying-comments flying-comments-stream':'flying-comments'} aria-hidden="true">
    {visible.map(flight=>{
      if(flight.kind==='comment')return <div key={flight.id} className="flying-comment-track"
        style={{'--comment-lane':flight.lane,'--comment-delay':`${flight.delay}s`} as CSSProperties}>
        <span className={flight.quote?'flying-quote':undefined} onAnimationEnd={()=>dismiss(flight.id)}>{flight.quote?'▰ ':''}{flight.text}</span>
      </div>;
      const style=rewardById.get(flight.style??'');
      const icon=style?.icon??'👏';
      const entrance=flight.kind==='entrance';
      return <div key={flight.id} className={entrance?'room-applause room-entrance':'room-applause'}
        data-effect={style?.id}
        style={{'--applause-delay':`${flight.delay}s`,'--reward-color':style?.color??'#ffd36b'} as CSSProperties}
        onAnimationEnd={event=>{if(event.target===event.currentTarget)dismiss(flight.id);}}>
        <span className="room-applause-spark">✦</span><span>{icon}</span><strong>{entrance?`${flight.text} が入場！`:style?.title??'拍手！'}</strong><span>{icon}</span>
        <span className="room-applause-spark">✧</span>
        {style&&<span className="reward-burst" aria-hidden="true">{[0,1,2,3,4,5].map(point=>
          <i key={point} style={{'--point':point} as CSSProperties}>{icon}</i>)}</span>}
      </div>;
    })}
  </div>,document.body);
}
