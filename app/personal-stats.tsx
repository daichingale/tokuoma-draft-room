'use client';
import {useState} from 'react';
import LoadingStatus from './loading-status';
import {fighters} from './fighters';
import {StatsTables,type StatsGame} from './room-stats';
import type {StatsPool} from './relay';

type RoomEntry={id:string;createdAt:number;poolStart:number;poolCount:number;gameStart:number;gameCount:number};
type PersonalStatsData={pools:StatsPool[];games:StatsGame[];roomCount:number;rooms:RoomEntry[]};
const roomDate=new Intl.DateTimeFormat('ja-JP',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Tokyo'});

export default function PersonalStats({token}:{token:string}){
 const [data,setData]=useState<PersonalStatsData|null>(null);
 const [loading,setLoading]=useState(false);
 const [error,setError]=useState('');
 const [roomId,setRoomId]=useState('');
 const [opponent,setOpponent]=useState('');
 const [fighter,setFighter]=useState('');
 const [issued,setIssued]=useState('');
 const [code,setCode]=useState('');
 const [transferMessage,setTransferMessage]=useState('');
 const [transferBusy,setTransferBusy]=useState(false);
 async function transfer(action:'issueStatsCode'|'claimStatsCode'){
   if(transferBusy)return;
   setTransferBusy(true);
   setTransferMessage('');
   if(action==='issueStatsCode')setIssued('');
   try{
     const response=await fetch('/api/room',{method:'POST',headers:{'X-Player-Token':token,'Content-Type':'application/json'},body:JSON.stringify({action,code:code.trim().toLowerCase()})});
     const result=await response.json() as {error?:string;code?:string};
     if(!response.ok)throw new Error(result.error??'通信に失敗しました。');
     if(action==='issueStatsCode')setIssued(result.code??'');
     else{
       setCode('');
       setTransferMessage('戦績を引き継ぎました。');
       await load();
     }
   }catch(error){
     setTransferMessage(error instanceof Error?error.message:'通信に失敗しました。');
   }finally{setTransferBusy(false);}
 }
 async function load(){
   setLoading(true);
   setError('');
   try{
     const response=await fetch('/api/room?stats=personal',{headers:{'X-Player-Token':token}});
     if(!response.ok)throw new Error();
     setData(await response.json());
   }catch{
     setError('戦績を読み込めませんでした。閉じて開き直してください。');
   }finally{
     setLoading(false);
   }
 }
 const selected=data?.rooms.find(room=>room.id===roomId);
 const roomPools=selected?data!.pools.slice(selected.poolStart,selected.poolStart+selected.poolCount):data?.pools??[];
 const roomGames=selected?data!.games.slice(selected.gameStart,selected.gameStart+selected.gameCount):data?.games??[];
 const opponents=[...new Set([...roomPools,...roomGames].flatMap(item=>item.opponent?[item.opponent]:[]))].sort((a,b)=>a.localeCompare(b,'ja'));
 const pools=opponent?roomPools.filter(pool=>pool.opponent===opponent):roomPools;
 const opponentGames=opponent?roomGames.filter(game=>game.opponent===opponent):roomGames;
 const games=fighter?opponentGames.filter(game=>game.fighters[game.perspective??0]===Number(fighter)):opponentGames;
 return <details className="panel personal-stats" onToggle={e=>{if(e.target===e.currentTarget&&e.currentTarget.open&&!loading)void load();}}>
   <summary>データ集 <small>通算・部屋別戦績</small></summary>
   <p>同じブラウザで対戦した記録をまとめます。有効期限が切れた部屋の戦績も見られます。</p>
   {loading&&<LoadingStatus label="戦績を読み込んでいます…"/>}
   {error&&<p role="alert">{error}</p>}
   {data&&<>
     {data.rooms.length>0&&<label className="stats-sort">
       表示する戦績
       <select value={selected?.id??''} onChange={e=>{setRoomId(e.target.value);setOpponent('');}}>
         <option value="">全ルームの通算</option>
         {data.rooms.map(room=><option key={room.id} value={room.id}>
           {roomDate.format(room.createdAt)} · ROOM {room.id.slice(0,6).toUpperCase()}
         </option>)}
       </select>
     </label>}
     <p>{selected?'部屋別':data.roomCount+'部屋の通算'} · 選出 {pools.length}ラウンド · 対戦 {games.length}試合</p>
     <label className="stats-sort">相手
       <select value={opponent} onChange={e=>setOpponent(e.target.value)}>
         <option value="">すべての相手</option>
         {opponents.map(name=><option key={name}>{name}</option>)}
       </select>
       <small>同じ表示名の相手はまとめて表示します。</small>
     </label>
     <label className="stats-sort">自分のファイター
       <select value={fighter} onChange={e=>setFighter(e.target.value)}>
         <option value="">すべてのファイター</option>
         {fighters.map((name,index)=><option key={index} value={index}>{name}</option>)}
       </select>
     </label>
     <StatsTables pools={pools} games={games} personal selectedFighter={fighter?Number(fighter):undefined}/>
   </>}
   <details className="stats-transfer">
     <summary>通算戦績を別のブラウザへ引き継ぐ</summary>
     <p>発行元の戦績を読み取れるようにします。このブラウザの戦績も残ります。コードは10分間有効で、使えるのは1回です。</p>
     <button type="button" className="secondary" disabled={transferBusy} onClick={()=>void transfer('issueStatsCode')}>引き継ぎコードを発行</button>
     {issued&&<label className="stats-sort">発行したコード
       <input readOnly value={issued} onFocus={e=>e.currentTarget.select()}/>
     </label>}
     <form onSubmit={e=>{e.preventDefault();void transfer('claimStatsCode');}}>
       <label htmlFor="stats-transfer-code">別のブラウザで発行したコード</label>
       <input id="stats-transfer-code" value={code} onChange={e=>setCode(e.target.value)} autoComplete="off" maxLength={40}/>
       <button className="primary" disabled={transferBusy||!code.trim()}>戦績を引き継ぐ</button>
     </form>
     {transferBusy&&!loading&&<LoadingStatus label="引き継ぎ情報を確認しています…"/>}
     {transferMessage&&<p role="status">{transferMessage}</p>}
   </details>
 </details>;
}
