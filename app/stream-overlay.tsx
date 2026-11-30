'use client';
import {useEffect,useState} from 'react';
import {FighterImage} from './fighter-image';
import {fighters} from './fighters';
import LoadingStatus from './loading-status';
import FlyingComments,{type FlyingComment} from './flying-comments';

type StreamState={round:number;players:string[];picks:number[][];fighters:(number|null)[];stocks:number[];indices:number[];winner:number|null;comments?:FlyingComment[]};
const noComments:FlyingComment[]=[];
const reconnecting='接続を確認しています…';
export default function StreamOverlay({id,accessKey}:{id:string;accessKey:string}){
 const [state,setState]=useState<StreamState|null>(null);
 const [error,setError]=useState('');
 useEffect(()=>{
   const controller=new AbortController();
   let timer:number|undefined;
   async function update(){
     try{
       const response=await fetch('/api/room?overlay=1&id='+encodeURIComponent(id),{signal:controller.signal,headers:{'X-Overlay-Key':accessKey}});
       if(!response.ok){
         const failure=await response.json() as {error:string};
         setState(null);setError(failure.error);return;
       }
       setState(await response.json() as StreamState);
       setError('');
     }catch{
       if(!controller.signal.aborted)setError(reconnecting);
     }finally{
       if(!controller.signal.aborted)timer=window.setTimeout(update,1500);
     }
   }
   void update();
   return()=>{controller.abort();window.clearTimeout(timer);};
 },[id,accessKey]);
 return <main className="stream-view" aria-label="配信用対戦表示">
   {state&&<FlyingComments key={id} comments={state.comments??noComments} stream/>}
   {error===reconnecting?<LoadingStatus floating label={reconnecting}/>:
     error?<p role="alert">{error}</p>:!state&&<LoadingStatus floating label="対戦情報を読み込んでいます…"/>}
   {state&&<>
     <h1>ROUND {state.round}</h1>
     <div className="stream-sides">{[0,1].map(side=><section key={side}>
       <h2>{state.players[side]??'空席'}{state.winner===side&&<small> · WIN</small>}</h2>
       {state.fighters[side]!=null&&<div className="stream-fighter">
         <FighterImage fighter={state.fighters[side]!}/>
         <strong>{fighters[state.fighters[side]!]}</strong>
         {state.winner===null&&<b>{state.stocks[side]} ストック</b>}
       </div>}
       <ol>{state.picks[side]?.map((fighter,index)=><li key={fighter} className={index<state.indices[side]?'used':''}>
         <FighterImage fighter={fighter}/><span>{index+1}. {fighters[fighter]}</span>
       </li>)}</ol>
     </section>)}</div>
     {state.picks.every(picks=>!picks.length)&&<p>選出結果の公開待ち</p>}
   </>}
 </main>;
}
