'use client';
import SeatChangeButtons from './seat-change-buttons';
import {isNoteFighter} from './fighter-notes-storage';
import {useEffect,useState} from 'react';
import {AvatarEditor,SeatAvatar} from './seat-avatar';
import type {AvatarLook} from './avatar-style';
import {FighterImage} from './fighter-image';
import {fighters} from './fighters';
import {draftModeLabel,type DraftMode} from './draft-mode';
import type {relayState} from './relay';

type RoomMember = AvatarLook & {name:string; left:boolean};
type Applause = {member:number; at:number};
type Player = {name:string; ready:boolean; again:boolean;};
type Room = {
  players: Player[];
  members: RoomMember[];
  member: number;
  host: number;
  pair: number[];
  started: boolean;
  setup: boolean;
  mode: DraftMode;
  nextMode?: DraftMode;
  nextIncludeRandom?: boolean;
  queue: number[];
  finished: boolean;
  interruptedRound?: number;
  applause?:Applause|null;
};

export function ActiveRing({battle,room,act,busy,profiles,openNote}:{
  battle: ReturnType<typeof relayState>;
  room: Pick<Room,'pair'|'members'|'member'|'applause'>;
  act: (action:string)=>Promise<boolean>;
  profiles:Record<number,string>;
  busy:boolean;
  openNote:(fighter:number)=>void;
}) {
  const applause=room.applause;
  const [expired,setExpired]=useState<number|null>(null);
  const at=applause?.at;
  useEffect(()=>{
    if (at===undefined) return;
    const timer=window.setTimeout(()=>setExpired(at),Math.max(0,4000-(Date.now()-at)));
    return ()=>window.clearTimeout(timer);
  },[at]);
  const reacting=applause&&expired!==at&&Date.now()-applause.at<4000;
  const seat=room.pair.indexOf(room.member);
  const canClap=seat===-1;
  const opponentFighter=seat===-1?null:battle.fighters[1-seat]??null;
  return <section className="arena-ring active-ring" aria-labelledby="active-ring-title">
    <span className="arena-kicker">現在の対戦状況 · 1 ON 1</span>
    <h2 id="active-ring-title" aria-live="polite">{battle.battle}戦目</h2>
    <div className="arena-faces">
      {battle.fighters.map((fighter,index)=>{
        const member=room.members[room.pair[index]];
        return <div key={index} className={`arena-player arena-player-${index}`}>
          <div className="active-ring-player"><SeatAvatar member={member} motion="enter" profileHref={profiles[room.pair[index]]} profileName={member.name}/><span>{index+1}P · {member.name}</span></div>
          {fighter!==null&&<><FighterImage fighter={fighter}/><strong>{fighters[fighter]}</strong></>}
          <span className="arena-state">開始 {battle.stocks[index]}ストック</span>
        </div>;
      })}
      <span className="arena-vs" aria-hidden="true">VS</span>
    </div>
    <div className="arena-reactions">
      <div role="status">{reacting&&<span key={at} className="arena-applause">👏 {room.members[applause.member]?.name} が拍手！</span>}</div>
      {isNoteFighter(opponentFighter)&&<button type="button" className="secondary" onClick={()=>openNote(opponentFighter)}>
        {fighters[opponentFighter]}の対策メモ
      </button>}
      {canClap&&<button type="button" className="secondary" disabled={busy||!!(reacting&&applause.member===room.member)}
        onClick={()=>void act('applaud')}>👏 拍手する</button>}
    </div>
  </section>;
}

export default function RoomSeating({room,act,busy,showRing=true,compact=false,profiles}:{
  room: Room;
  profiles:Record<number,string>;
  act: (action:string,extra:Record<string,unknown>)=>Promise<boolean>;
  busy: boolean;
  showRing?: boolean;
  compact?: boolean;
}) {
  const mySeat=room.pair.indexOf(room.member);
  const waiting=room.queue.includes(room.member);
  const seated=mySeat>=0;
  const [left,right]=room.players;
  const present=room.members.flatMap((person,index)=>person.left?[]:[index]);
  const spectators=present.filter(index=>!room.pair.includes(index)&&!room.queue.includes(index));
  const confirming=room.setup&&!!right;
  const {finished}=room;
  const label=(index:number)=>[
    room.members[index].name,
    index===room.host?'部屋主':null,
    index===room.member?'あなた':null,
  ].filter(Boolean).join(' · ');
  const myMember=room.members[room.member];
  const seatCard=(index:number,place?:number)=><li key={index} className="seat-avatar-card">
    {place!==undefined&&<span className="seat-avatar-place" aria-label={`待ち順 ${place}番`}>{place}</span>}
    <SeatAvatar member={room.members[index]} profileHref={profiles[index]} profileName={room.members[index].name}/>
    <span className="seat-avatar-name">{label(index)}</span>
  </li>;
  const title=confirming?'対戦の準備確認':finished?'対戦終了':room.started?'現在の対戦':'対戦者を待機中';

  return <section className={compact?'panel room-seating room-seating-compact':'panel room-seating'} aria-labelledby="seating-title">
    <div className="section-top"><h2 id="seating-title">対戦ルーム</h2><span>1on1 · {draftModeLabel(room.mode)} · 入室 {present.length}人</span></div>
    {room.nextIncludeRandom!==undefined&&<p className="arena-notice" role="status">次の抽選からRANDOMを{room.nextIncludeRandom?'含めます':'除外します'}。</p>}
    {room.nextMode&&<p className="arena-notice" role="status">次の抽選から「{draftModeLabel(room.nextMode)}」になります。</p>}
    {room.interruptedRound&&<p className="arena-notice" role="status">対戦者が退室したため、ラウンド{room.interruptedRound}は中断されました。</p>}
    <div className={showRing?"arena-layout":"arena-layout arena-layout-seats"}>
      <aside className="arena-side arena-spectators" aria-labelledby="spectator-title">
        <h3 id="spectator-title">観戦席 <small>{spectators.length}人</small></h3>
        <img className="arena-art arena-art-side" src="/arena/spectator-bench.svg" width={280} height={170} alt=""/>
        {spectators.length?<ul className="seat-avatar-list">{spectators.map(index=>seatCard(index))}</ul>:<p>空席</p>}
      </aside>
      {showRing&&<section className={'arena-ring '+(confirming?'arena-confirming':'')} aria-labelledby="ring-title">
        <span className="arena-kicker">1 ON 1</span>
        <h3 id="ring-title" aria-live="polite">{title}</h3>
        <img className="arena-art arena-art-ring" src="/arena/battle-ring.svg" width={440} height={166} alt=""/>
        <div className="arena-faces">
          {[left,right].map((player,index)=>{
            const status=confirming?(player?.again?'✓ 準備完了':'確認待ち'):
              finished?'終了':room.started?(player?.ready?'✓ 選出確定':'選出中'):'待機中';
            return <div key={index} className={'arena-player arena-player-'+index}>
            <span className="arena-side-tag">{index+1}P</span>
            {player&&<SeatAvatar key={room.pair[index]} member={room.members[room.pair[index]]} motion="enter" profileHref={profiles[room.pair[index]]} profileName={player.name}/>}
            <strong>{player?label(room.pair[index]):'空席'}</strong>
            <span key={status} className={`arena-state${confirming||(room.started&&!finished)?' status-pulse':''}`}>{status}</span>
            {player&&!room.started&&room.member===room.host&&room.pair[index]!==room.member&&
              <button type="button" className="arena-move-seat" disabled={busy}
                aria-label={player.name+'を観戦席へ移す'}
                onClick={()=>void act('moveToSpectators',{target:room.pair[index]})}>観戦席へ移す</button>}
          </div>;})}
          <span className="arena-vs" aria-hidden="true">VS</span>
        </div>
        {confirming&&<div className="arena-ready">
          <p>2人が準備完了にすると候補5体が配られます。</p>
          {seated&&<div className="round-action ready-action ready-controls" role="group" aria-label="対戦前の操作">
            <SeatChangeButtons busy={busy} onChange={seat=>void act('seat',{seat})}/>
            <button type="button" className="primary ready-submit" disabled={busy||room.players[mySeat].again}
              onClick={()=>void act('ready',{pair:room.pair})}>
              {room.players[mySeat].again?<span className="status-pulse">相手の準備を待っています</span>:'準備完了'}
            </button>
          </div>}
        </div>}
      </section>}
      <aside className="arena-side arena-queue" aria-labelledby="queue-title">
        <h3 id="queue-title">対戦待ち <small>{room.queue.length}人</small></h3>
        <img className="arena-art arena-art-side" src="/arena/waiting-deck.svg" width={280} height={170} alt=""/>
        {room.queue.length?<ol className="seat-avatar-list">{room.queue.map((index,i)=>seatCard(index,i+1))}</ol>:<p>待機者なし</p>}
      </aside>
    </div>
    {!compact&&<div className="next-pair">
      <h3>自分のカード</h3>
      <p>{label(room.member)} ／ {seated?'対戦席':waiting?'対戦待ち':'観戦席'}</p>
      <AvatarEditor member={myMember} busy={busy} save={look=>act('setAvatarLook',{look})}/>
      {waiting&&<p>対戦席が空くと、待ち順に自動で移ります。</p>}
    </div>}
  </section>;
}
