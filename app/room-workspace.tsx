'use client';

import {rotationLabels,type Rotation} from './room-rotation';
import {useLayoutEffect,useRef,useState} from 'react';

export type RoomView='play'|'lobby'|'records';
const tabs=[['play','いまの対戦'],['lobby','参加者・席'],['records','結果・戦績']] as const;

export function useRoomWorkspace(){
  const [view,setView]=useState<RoomView>('play');
  const start=useRef<HTMLDivElement>(null);
  const nextScroll=useRef<number|null>(null);
  function changeView(next:RoomView){
    if(next===view)return;
    const y=window.scrollY;
    const top=start.current?.getBoundingClientRect().top??0;
    nextScroll.current=Math.max(0,Math.min(y,y+top));
    setView(next);
  }
  useLayoutEffect(()=>{
    if(nextScroll.current===null)return;
    window.scrollTo({top:nextScroll.current,behavior:'instant'});
    nextScroll.current=null;
  },[view]);
  return {view,start,changeView};
}

export function RoomWorkspaceTabs({view,changeView,openSettings,hostName,isHost,rotation,gameRoomCode,gameRoomPass}:{view:RoomView;changeView:(view:RoomView)=>void;openSettings?:()=>void;hostName?:string;isHost?:boolean;rotation?:Rotation;gameRoomCode?:string;gameRoomPass?:string}){
  return <nav className="room-workspace-nav" data-settings={openSettings?true:undefined} aria-label="部屋の画面">
    {(hostName||rotation)&&<div className="workspace-host">
      {hostName&&<><span>部屋主</span><strong title={hostName}>{hostName}</strong>{isHost&&<span className="workspace-host-self">（あなた）</span>}</>}
      {rotation&&<span className="workspace-rotation" data-rotation={rotation}>{rotationLabels[rotation]}</span>}
    </div>}
    {(gameRoomCode||gameRoomPass)&&<div className="workspace-game-room" aria-label="ゲーム内の部屋情報">
      {gameRoomCode&&<span>部屋ID <strong>{gameRoomCode}</strong></span>}
      {gameRoomPass&&<span>部屋PASS <strong>{gameRoomPass}</strong></span>}
    </div>}
    {tabs.map(([id,label])=><button key={id} type="button" aria-pressed={view===id} onClick={()=>changeView(id)}>{label}</button>)}
    {openSettings&&<button className="workspace-settings" type="button" aria-haspopup="dialog" aria-label="部屋の設定" onClick={openSettings}>設定</button>}
  </nav>;
}
