'use client';
import {useState} from 'react';
import {fighters} from '../fighters';
import {isOmayowaMainFighter} from './main-fighters';
import {FighterImage,fighterNumber} from '../fighter-image';
import {AvatarEditor,SeatAvatar} from '../seat-avatar';
import {TitleBadge} from './titles';
import type {AvatarLook} from '../avatar-style';

const pageSize=12;
const searchKey=(name:string)=>name.normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g,kana=>String.fromCharCode(kana.charCodeAt(0)-0x60));

export type LobbyView={
  joined:boolean;
  myName:string|null;
  queuePosition:number;
  titles:Record<string,string>;
  pointNames:Record<string,string>;
  myPointName:string;
  mains:Record<string,number[]>;
  myMains:number[];
  looks:Record<string,AvatarLook>;
  myLook:AvatarLook;
  seat:'play'|'watch'|'queue';
  seats:string[];
  queue:string[];
  spectators:string[];
};

export default function OmayowaLobby({lobby,player,setPlayer,active,busy,send,profiles}:{
  lobby:LobbyView;
  profiles:Record<string,string>;
  player:string;
  setPlayer:(name:string)=>void;
  active:boolean;
  busy:boolean;
  send:(payload:Record<string,unknown>)=>Promise<unknown>;
}){
  const {joined,seat,seats,queue,spectators,looks,myLook,myMains}=lobby;
  const titles=lobby.titles??{};
  const [pointName,setPointName]=useState<string|null>(null);
  const [mainSearch,setMainSearch]=useState('');
  const [mainLimit,setMainLimit]=useState(pageSize);
  const [mainsOpen,setMainsOpen]=useState(false);
  const mains=myMains??[];
  const query=searchKey(mainSearch.trim());
  const candidates=fighters.map((name,id)=>({name,id})).filter(({name,id})=>
    isOmayowaMainFighter(id)&&!mains.includes(id)&&(searchKey(name).includes(query)||fighterNumber(id).startsWith(query)));
  const seatCard=(name:string,place?:number)=><li key={name} className="seat-avatar-card">
    {place!==undefined&&<span className="seat-avatar-place" aria-label={`待ち順 ${place}番`}>{place}</span>}
    <SeatAvatar member={looks?.[name]??{}} profileHref={profiles[name]} profileName={name}/><span className="seat-avatar-name">{name}</span><TitleBadge titles={titles} name={name}/>
  </li>;
  const locked=busy||(active&&seat==='play');
  return <section className="panel omayowa-lobby" aria-labelledby="omayowa-lobby-title">
    <h2 id="omayowa-lobby-title">おまよわ対戦ルーム</h2>
    {!joined&&<form className="omayowa-form" onSubmit={e=>{
      e.preventDefault();
      const submitter=(e.nativeEvent as SubmitEvent).submitter;
      const place=submitter instanceof HTMLButtonElement?submitter.value:'watch';
      void send({action:'join',player,seat:place});
    }}>
      <label>あなたの名前<input required maxLength={20} value={player} onChange={e=>setPlayer(e.target.value)} placeholder="プレイヤー名"/></label>
      <div className="seat-actions">
        <button type="submit" className="primary" value="play" disabled={busy}>{seats.length===2?'対戦待ちで入る':'対戦席に入る'}</button>
        <button type="submit" className="secondary" value="watch" disabled={busy}>観戦席に入る</button>
      </div>
    </form>}
    <div className="arena-layout omayowa-arena">
      <aside className="arena-side arena-spectators" aria-labelledby="omayowa-spectators">
        <h3 id="omayowa-spectators">観戦席 <small>{spectators.length}人</small></h3>
        <img className="arena-art arena-art-side" src="/arena/spectator-bench.svg" width={280} height={170} alt=""/>
        {spectators.length?<ul className="seat-avatar-list">{spectators.map(name=>seatCard(name))}</ul>:<p>空席</p>}
      </aside>
      <section className="arena-ring" aria-labelledby="omayowa-seats">
        <span className="arena-kicker">1 ON 1</span>
        <h3 id="omayowa-seats">対戦席</h3>
        <img className="arena-art arena-art-ring" src="/arena/battle-ring.svg" width={440} height={166} alt=""/>
        <div className="arena-faces">
          {[0,1].map(i=><div key={i} className={`arena-player arena-player-${i}`}>
            <span className="arena-side-tag">{i+1}P</span>
            {seats[i]&&<SeatAvatar key={seats[i]} member={looks?.[seats[i]]??{}} motion="enter" profileHref={profiles[seats[i]]} profileName={seats[i]}/>}
            <strong>{seats[i]??'空席'}</strong>
            {seats[i]&&<TitleBadge titles={titles} name={seats[i]}/>}
          </div>)}
          <span className="arena-vs" aria-hidden="true">VS</span>
        </div>
      </section>
      <aside className="arena-side arena-queue" aria-labelledby="omayowa-queue">
        <h3 id="omayowa-queue">対戦待ち <small>{queue.length}人</small></h3>
        <img className="arena-art arena-art-side" src="/arena/waiting-deck.svg" width={280} height={170} alt=""/>
        <small>負け残り · 待ち列があると、敗者はリングに残り、勝者は最後尾へ</small>
        {queue.length?<ol className="seat-avatar-list">{queue.map((name,i)=>seatCard(name,i+1))}</ol>:<p>待機者なし</p>}
      </aside>
    </div>
    {joined&&<>
      <details className="omayowa-disclosure omayowa-personal"><summary>自分の設定</summary>
      <AvatarEditor member={myLook??{}} busy={busy} save={async look=>!!await send({action:'setAvatarLook',look})}/>
      <form className="omayowa-tools omayowa-point-name" onSubmit={async e=>{
        e.preventDefault();
        if(pointName!==null&&await send({action:'setPointName',pointName}))setPointName(null);
      }}>
        <label>ポイントに付く略称<input maxLength={12} value={pointName??lobby.myPointName??''} disabled={busy}
          placeholder="空欄なら対戦名" onChange={e=>setPointName(e.target.value)}/></label>
        <button className="secondary" disabled={busy||pointName===null}>保存</button>
        <small>例：天夢に設定すると「+5天夢」と表示されます。</small>
      </form>
      <details className="omayowa-mains" onToggle={e=>setMainsOpen(e.currentTarget.open)}>
        <summary>自分のメインキャラ（{mains.length}体）</summary>
        <p>対戦前に登録すると、ポイントを付けるときに2倍の対象として選べます。</p>
        {mainsOpen&&<div className="omayowa-main-picker">
          <label>ファイターを検索<input type="search" value={mainSearch} placeholder="名前・番号で検索（例：ねす）" onChange={e=>{
            setMainSearch(e.target.value);setMainLimit(pageSize);
          }}/></label>
          {candidates.length?<ul aria-label="追加できるファイター">
            {candidates.slice(0,mainLimit).map(({name,id})=><li key={id}>
              <button className="secondary" type="button" disabled={busy} aria-label={name+'をメインに追加'}
                onClick={()=>void send({action:'setMainFighter',fighter:id,enabled:true})}>
                <FighterImage fighter={id} thumbnail className="omayowa-main-icon"/>
                <span>{name}</span><b aria-hidden="true">＋</b>
              </button>
            </li>)}
          </ul>:<p>追加できるファイターが見つかりません。</p>}
          {candidates.length>mainLimit&&<button type="button" className="secondary" onClick={()=>setMainLimit(n=>n+pageSize)}>
            さらに表示（残り{candidates.length-mainLimit}体）
          </button>}
        </div>}
        {!!mains.length&&<ul className="omayowa-main-list">{mains.map(id=><li key={id}>
          <FighterImage fighter={id} thumbnail className="omayowa-main-icon"/>
          <span>{fighters[id]}</span>
          <button type="button" className="secondary" disabled={busy} aria-label={fighters[id]+'をメインから外す'}
            onClick={()=>void send({action:'setMainFighter',fighter:id,enabled:false})}>×</button>
        </li>)}</ul>}
      </details>
      </details>
      <div className="seat-actions">
        <button type="button" className="secondary" disabled={locked} onClick={()=>void send({action:'leave'})}>退室する</button>
      </div>
    </>}
  </section>;
}
