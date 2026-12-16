'use client';

import {roomGameNames,type RoomGameKind} from './room-games';
import './room-games/room-games.css';

const games = [
  {kind:'gomoku',detail:'2人対戦・観戦'},
  {kind:'mines',detail:'協力して地雷を探す'},
  {kind:'sudoku',detail:'同じ問題を一緒に解く'},
] as const satisfies ReadonlyArray<{kind:RoomGameKind;detail:string}>;

export default function RoomGameLinks({room}:{room:string}){
  return <section className="room-game-links" aria-labelledby="room-game-links-title">
    <h2 id="room-game-links-title">部屋のみんなで遊ぶ</h2>
    <div className="room-game-link-grid">
      {games.map(({kind,detail})=>{
        const href='/room-games?'+new URLSearchParams({room,game:kind});
        return <a key={kind} className="secondary" href={href} target="_blank" rel="noopener"
          aria-label={roomGameNames[kind]+'（別ウインドウ）'} onClick={event=>{
            if(event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
            const popup=window.open(href,'_blank','popup,width=680,height=820');
            if(!popup)return;
            event.preventDefault();
            popup.opener=null;
            popup.focus();
          }}>
          <strong>{roomGameNames[kind]}</strong><small>{detail}</small>
        </a>;
      })}
    </div>
  </section>;
}
