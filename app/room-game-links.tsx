'use client';

import {roomGameNames,type RoomGameKind} from './room-games';
import './room-games/room-games.css';

const games = [
  {kind:'gomoku',detail:'2人対戦・観戦'},
  {kind:'reversi',detail:'2人対戦・観戦'},
  {kind:'bluff',detail:'ウソを見破る2人対戦・観戦'},
  {kind:'mines',detail:'クリアタイムを競う'},
  {kind:'sudoku',detail:'クリアタイムを競う'},
  {kind:'crossword',detail:'ネス窓語録から出題'},
] as const satisfies ReadonlyArray<{kind:RoomGameKind|'crossword';detail:string}>;

export default function RoomGameLinks({room}:{room:string}){
  return <section className="room-game-links" aria-labelledby="room-game-links-title">
    <h2 id="room-game-links-title">部屋のみんなで遊ぶ</h2>
    <div className="room-game-link-grid">
      {games.map(({kind,detail})=>{
        const title=kind==='crossword'?'語録クロスワード':roomGameNames[kind];
        const href=kind==='crossword'?'/crossword?'+new URLSearchParams({room}):'/room-games?'+new URLSearchParams({room,game:kind});
        return <a key={kind} className="secondary" href={href} target="_blank" rel="noopener"
          aria-label={title+'（別ウインドウ）'} onClick={event=>{
            if(event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
            const popup=window.open(href,'_blank','popup,width=960,height=820');
            if(!popup)return;
            event.preventDefault();
            popup.opener=null;
            popup.focus();
          }}>
          <strong>{title}</strong><small>{detail}</small>
        </a>;
      })}
    </div>
  </section>;
}
