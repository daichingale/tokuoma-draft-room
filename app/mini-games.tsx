'use client';

import {useEffect,useRef,useState} from 'react';
import MiniGameClose from './mini-game-close';
import NessCrossword from './ness-crossword';
import RoomWolfPanel from './room-wolf-panel';
import type {ComponentProps} from 'react';
import {Mines,Sudoku} from './puzzle-games';
import {Four,Wolf} from './quick-board-games';

export const extraGames=[
  {id:'four',name:'四目落とし',detail:'同じ端末で2人',keywords:'4目 コネクトフォー'},
  {id:'mines',name:'マインスイーパー',detail:'1人',keywords:'地雷 旗'},
  {id:'sudoku',name:'数独',detail:'1人',keywords:'ナンプレ パズル'},
  {id:'crossword',name:'ネス窓語録クロスワード',detail:'1人',keywords:'ネス窓 語録 パズル 縦 横'},
  {id:'wolf',name:'ワンナイト人狼',detail:'同じ端末で3〜6人',keywords:'占い師 投票'},
] as const;
export type ExtraGame=typeof extraGames[number]['id'];

export function MiniGamesEntry({openGame,gomokuResumable,online=false}:{
  openGame:(game:ExtraGame|'gomoku')=>void;gomokuResumable:boolean;online?:boolean;
}){
  return <section className="panel mini-games-entry" aria-labelledby="mini-games-title">
    <h2 id="mini-games-title">ミニゲーム</h2>
    <small className="muted">クリアや対局の記録で、交流帳の称号を集められます。</small>
    <div className="mini-games-menu">
      {!online&&<button className="secondary" onClick={()=>openGame('gomoku')}>
        <strong>{gomokuResumable?'五目並べに戻る':'五目並べ'}</strong><small>CPU戦・同じ端末で2人</small>
      </button>}
      {extraGames.filter(game=>!online||game.id==='four'||game.id==='wolf').map(({id,name,detail})=><button key={id} className="secondary" onClick={()=>openGame(id)}>
        <strong>{online&&id==='wolf'?'オンライン人狼':name}</strong><small>{online&&id==='wolf'?'部屋のメンバーで4〜10人':detail}</small>
      </button>)}
    </div>
  </section>;
}

export default function MiniGames({game,onClose,returnLabel,online,error}:{
  game:ExtraGame|null;onClose:()=>void;returnLabel:string;error?:string;online?:Omit<ComponentProps<typeof RoomWolfPanel>,'open'>;
}){
  const dialog=useRef<HTMLDialogElement>(null);
  const [visited,setVisited]=useState<ExtraGame[]>([]);
  useEffect(()=>{
    if(game&&!dialog.current?.open)dialog.current?.showModal();
    if(game)setVisited(prior=>prior.includes(game)?prior:[...prior,game]);
  },[game]);

  return <dialog ref={dialog} className="room-invite mini-game-dialog" aria-labelledby="mini-game-title" onClose={onClose}>
    <header><h2 id="mini-game-title">{game==='wolf'&&online?'オンライン人狼':extraGames.find(item=>item.id===game)?.name??'ミニゲーム'}</h2>
      <MiniGameClose label={returnLabel} autoFocus onClose={()=>dialog.current?.close()}/>
    </header>
    {game==='wolf'&&online&&error&&<p role="alert">{error}</p>}
    {extraGames.filter(item=>item.id===game||visited.includes(item.id)).map(({id})=><div key={id} hidden={game!==id}>
      {id==='four'?<Four/>:id==='mines'?<Mines open={game===id}/>:id==='sudoku'?<Sudoku open={game===id}/>:id==='crossword'?<NessCrossword/>:online?<RoomWolfPanel key={online.wolf?.id??'none'} {...online} open={game===id}/>:<Wolf open={game===id}/>}
    </div>)}
  </dialog>;
}
