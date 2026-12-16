'use client';

import {useEffect,useState} from 'react';
import NessCrossword from '../ness-crossword';
import MiniGameClose,{closeMiniGameWindow} from '../mini-game-close';
import '../room-games/room-games.css';

export default function CrosswordWindow(){
  const [returnHref,setReturnHref]=useState('/');
  useEffect(()=>{
    const room=new URLSearchParams(location.search).get('room');
    if(room&&/^[a-f0-9]{24}$/.test(room))setReturnHref('/?room='+room);
  },[]);
  return <main className="room-game-window">
    <div className="room-game-heading">
      <h1>ネス窓語録クロスワード</h1>
      <MiniGameClose label="クロスワードを閉じる" onClose={()=>closeMiniGameWindow(returnHref)}/>
    </div>
    <NessCrossword/>
  </main>;
}
