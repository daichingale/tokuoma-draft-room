'use client';

import {useRef,useState} from 'react';
import {teamModes,teamProgress,type TeamGame,type TeamSession,type TeamSide} from '../team-game';
import {FighterImage} from '../fighter-image';
import {fighters,playableFighterCount} from '../fighters';
import {SeatAvatar} from '../seat-avatar';
import type {AvatarLook} from '../avatar-style';

export type TeamMember=AvatarLook&{name:string;left:boolean};
export type TeamRoom={member:number;host:number;members:TeamMember[];teamGame:TeamGame|null};
export type TeamAction=(action:string,extra?:Record<string,unknown>)=>Promise<boolean>;

function RecordForm({game,members,member,host,busy,act}:{game:TeamSession;members:TeamMember[];member:number;host:boolean;busy:boolean;act:TeamAction}){
  const size=game.mode==='doubles'?2:1;
  const roster=[0,1].map(side=>Object.entries(game.teams).flatMap(([id,team])=>team===side&&!members[Number(id)]?.left?[Number(id)]:[]));
  const [players,setPlayers]=useState<string[][]>(()=>roster.map(ids=>Array.from({length:size},(_,i)=>String(ids[i]??''))));
  const [picked,setPicked]=useState<string[][]>([Array(size).fill(''),Array(size).fill('')]);
  const [winner,setWinner]=useState<string>('');
  const entry=useRef(crypto.randomUUID());
  const progress=teamProgress(game);
  const canRecord=host||players.flat().includes(String(member));
  const complete=players.flat().every(Boolean)&&new Set(players.flat()).size===size*2&&picked.flat().every(value=>value!=='')&&winner!=='';
  const pool=game.mode==='bingo'?game.board:Array.from({length:playableFighterCount},(_,id)=>id);
  return <form className="team-record-form" onSubmit={event=>{
    event.preventDefault();
    if(!complete||!canRecord||busy)return;
    void act('teamRecord',{session:game.id,entryId:entry.current,battle:game.records.length+1,winner:Number(winner),
      players:players.map(ids=>ids.map(Number)),fighters:picked.map(ids=>ids.map(Number))});
  }}>
    <h2>第{game.records.length+1}戦の結果</h2>
    <p className="muted">{game.mode==='bingo'?'各チームから1人ずつ、盤にあるキャラで1on1。勝ったキャラのマスが開きます。':'スマブラで対戦し、出場した人・キャラと勝ったチームを記録します。'}</p>
    <fieldset disabled={busy}>
      <div className="team-columns">
        {([0,1] as const).map(side=><div className="team-record-side" data-team={side} key={side}>
          <h3>{game.names[side]}</h3>
          {Array.from({length:size},(_,slot)=><div className="team-record-player" key={slot}>
            <label>対戦者{size>1?' '+(slot+1):''}<select required value={players[side][slot]} onChange={event=>{
              const next=players.map(ids=>ids.slice());next[side][slot]=event.target.value;setPlayers(next);
            }}><option value="">参加者を選ぶ</option>{roster[side].map(id=><option value={id} key={id}>{members[id]?.name}</option>)}</select></label>
            <label>使用キャラ<select required value={picked[side][slot]} onChange={event=>{
              const next=picked.map(ids=>ids.slice());next[side][slot]=event.target.value;setPicked(next);
            }}><option value="">キャラを選ぶ</option>{pool.map(id=><option value={id} key={id}>{fighters[id]}{game.mode==='bingo'&&progress.marked[side].has(id)?'（開いています）':''}</option>)}</select></label>
            {picked[side][slot]!==''&&<div className="team-picked-fighter"><FighterImage fighter={Number(picked[side][slot])} thumbnail/><span>{fighters[Number(picked[side][slot])]}</span></div>}
          </div>)}
          <button className="secondary" type="button" aria-pressed={winner===String(side)} onClick={()=>setWinner(String(side))}>{game.names[side]}の勝ち</button>
        </div>)}
      </div>
      <button className="primary" type="submit" disabled={!complete||!canRecord}>結果を記録</button>
    </fieldset>
    {!canRecord&&<p>選ばれた対戦者か部屋主が記録できます。</p>}
  </form>;
}

function BingoBoard({game,side}:{game:TeamSession;side:TeamSide}){
  const progress=teamProgress(game);
  const marked=progress.marked[side];
  const winning=new Set(progress.lines[side].flat());
  return <section className="team-bingo-side" data-team={side}>
    <h3>{game.names[side]} <span>{progress.lines[side].length}ライン</span></h3>
    <div className="team-bingo-board" role="group" aria-label={game.names[side]+'のビンゴ盤'}>
      {game.board.map((fighter,cell)=><div className="team-bingo-cell" data-marked={marked.has(fighter)||undefined}
        data-line={winning.has(cell)||undefined} key={fighter} aria-label={fighters[fighter]+(marked.has(fighter)?' 達成':' 未達成')}>
        <FighterImage fighter={fighter} thumbnail/><span>{fighters[fighter]}</span>
        {marked.has(fighter)&&<b aria-hidden="true">✓</b>}
      </div>)}
    </div>
    <small>{marked.size}/25マス達成 · 縦・横・斜めで1ライン</small>
  </section>;
}

function TeamHistory({game,members,host,busy,act}:{game:TeamSession;members:TeamMember[];host:boolean;busy:boolean;act?:TeamAction}){
  return <details className="quick-guide team-history">
    <summary>対戦履歴（{game.records.length}戦）</summary>
    {game.records.length===0?<p>結果を記録すると、ここに並びます。</p>:<ol>
      {game.records.map((record,i)=><li key={record.id}>
        <strong>第{i+1}戦 · {game.names[record.winner]}の勝ち</strong>
        <div className="team-history-pair">{([0,1] as const).map(side=><div key={side}>
          {record.players[side].map((id,slot)=><span className="team-history-player" key={id}>
            <FighterImage fighter={record.fighters[side][slot]} thumbnail/>
            <span>{members[id]?.name??'退室した人'}<small>{fighters[record.fighters[side][slot]]}</small></span>
          </span>)}
        </div>)}</div>
        {host&&act&&i===game.records.length-1&&<button className="secondary" disabled={busy} onClick={()=>{
          if(confirm('最後の結果を取り消しますか？得点・ビンゴも取り消されます。'))void act('teamUndo',{session:game.id,entryId:record.id});
        }}>最後の結果を取り消す</button>}
      </li>)}
    </ol>}
  </details>;
}

function TeamSettings({game,busy,act}:{game:TeamSession;busy:boolean;act:TeamAction}){
  const [mode,setMode]=useState(game.mode);
  const [names,setNames]=useState(game.names);
  const [target,setTarget]=useState(String(game.target));
  const valid=Number(target)>=1&&Number(target)<=(mode==='bingo'?5:20)&&names.every(name=>name.trim());
  return <form className="team-settings" onSubmit={event=>{event.preventDefault();void act('teamSettings',{session:game.id,mode,names,target:Number(target)});}}>
    <fieldset disabled={busy}>
      <label>遊び方<select value={mode} onChange={event=>{setMode(event.target.value as typeof mode);setTarget(event.target.value==='bingo'?'1':'3');}}>
        {Object.entries(teamModes).map(([id,label])=><option value={id} key={id}>{label}</option>)}
      </select></label>
      <div className="team-columns">
        {names.map((name,side)=><label key={side}>チーム名 {side+1}<input required maxLength={20} value={name} onChange={event=>{
          const next=names.slice() as [string,string];next[side]=event.target.value;setNames(next);
        }}/></label>)}
      </div>
      <label>勝利条件<select value={target} onChange={event=>setTarget(event.target.value)}>
        {Array.from({length:mode==='bingo'?5:20},(_,i)=><option key={i} value={i+1}>{i+1}{mode==='bingo'?'ライン達成':'勝先取'}</option>)}
      </select></label>
      <button className="secondary" disabled={!valid}>ルールを保存</button>
    </fieldset>
  </form>;
}

export default function TeamPanel({room,busy,act}:{room:TeamRoom;busy:boolean;act:TeamAction}){
  const state=room.teamGame;
  const host=room.host===room.member;
  if(!state)return <section className="panel"><h1>チームで遊ぶ</h1>
    <p>部屋主がチーム対戦かチームビンゴを準備できます。</p>
    {host&&<button className="primary" disabled={busy} onClick={()=>void act('teamCreate')}>チームの準備を始める</button>}
  </section>;
  const game=state.current;
  const progress=teamProgress(game);
  const required=game.mode==='doubles'?2:1;
  const enough=[0,1].every(side=>Object.entries(game.teams).filter(([id,team])=>team===side&&!room.members[Number(id)]?.left).length>=required);
  const mySide=game.teams[room.member];
  return <>
    <section className="panel team-game-status" aria-live="polite">
      <div><span>{teamModes[game.mode]} · {game.target}{game.mode==='bingo'?'ライン先取':'勝先取'}</span>
        <h1>{game.phase==='setup'?'チームの準備':game.phase==='finished'
          ?game.winner===null?'今回の会を終了しました':game.names[game.winner]+'の勝利！':'チーム対戦中'}</h1>
        <p>あなたは{mySide===undefined?'観戦':game.names[mySide]} · 部屋主は{room.members[room.host]?.name}</p>
      </div>
      {game.phase!=='setup'&&<div className="team-score" aria-label="チームの得点">{([0,1] as const).map(side=><div key={side} data-team={side}>
        <strong>{game.names[side]}</strong><b>{game.mode==='bingo'?progress.lines[side].length:progress.scores[side]}</b><small>{game.mode==='bingo'?'ライン':'勝'}</small>
      </div>)}</div>}
    </section>
    {game.phase!=='setup'&&<section className="panel"><details className="quick-guide"><summary>チームのメンバー</summary>
      <div className="team-columns team-live-roster">{([0,1] as const).map(side=><div key={side} data-team={side}>
        <h3>{game.names[side]}</h3>
        <p>{Object.entries(game.teams).filter(([,team])=>team===side).map(([id])=>{
          const person=room.members[Number(id)];
          return (person?.name??'参加者')+(person?.left?'（退室中）':'');
        }).join('、')}</p>
      </div>)}</div>
    </details></section>}
    {game.phase==='setup'&&<section className="panel team-setup">
      {host&&<details className="quick-guide" open><summary>遊び方・チーム名・勝利条件</summary>
        <TeamSettings key={game.id+game.mode+game.target+game.names.join('|')} game={game} busy={busy} act={act}/></details>}
      <div className="team-columns">
        {([0,1] as const).map(side=><section className="team-roster" data-team={side} key={side}>
          <h2>{game.names[side]}</h2>
          <ul>{Object.entries(game.teams).map(([key,team])=>{
            const id=Number(key),person=room.members[id];
            return team===side&&person&&!person.left&&<li key={id}><SeatAvatar member={person}/><span>{person.name}{id===room.member?'（あなた）':''}</span></li>;
          })}</ul>
          <button className="secondary" disabled={busy||mySide===side} onClick={()=>void act('teamJoin',{session:game.id,side})}>
            {mySide===side?'参加中':'このチームに入る'}
          </button>
        </section>)}
      </div>
      <div className="seat-actions">
        <button className="secondary" disabled={busy||mySide===undefined} onClick={()=>void act('teamJoin',{session:game.id,side:null})}>観戦する</button>
        {host&&<>
          <button className="secondary" disabled={busy} onClick={()=>void act('teamShuffle',{session:game.id,everyone:true})}>全員をランダムに分ける</button>
          <button className="secondary" disabled={busy||!Object.keys(game.teams).length} onClick={()=>void act('teamShuffle',{session:game.id,everyone:false})}>参加チームをシャッフル</button>
        </>}
      </div>
      <p className="muted">観戦中 · {room.members.filter((person,id)=>!person.left&&game.teams[id]===undefined).map(person=>person.name).join('、')||'なし'}</p>
      {host&&<details className="quick-guide"><summary>参加者を指定してチーム分け</summary>
        <div className="team-assign-list">{room.members.map((person,id)=>!person.left&&<label key={id}>{person.name}
          <select disabled={busy} value={game.teams[id]??'watch'} onChange={event=>void act('teamJoin',{session:game.id,member:id,side:event.target.value==='watch'?null:Number(event.target.value)})}>
            <option value="watch">観戦</option><option value="0">{game.names[0]}</option><option value="1">{game.names[1]}</option>
          </select></label>)}</div>
      </details>}
      {game.mode==='bingo'&&<p>開始すると、両チーム共通の25キャラを抽選します。各チームが勝ったキャラを自分の盤に記録します。</p>}
      {host?<button className="primary" disabled={busy||!enough} onClick={()=>void act('teamStart',{session:game.id})}>このチームで開始</button>:<p>チーム分けができたら、部屋主が開始します。</p>}
      {!enough&&<small>各チームに{required}人以上必要です。</small>}
    </section>}
    {game.phase!=='setup'&&<>
      {game.mode==='bingo'&&<section className="panel team-bingo-panels"><BingoBoard game={game} side={0}/><BingoBoard game={game} side={1}/></section>}
      {game.phase==='playing'&&<section className="panel"><RecordForm key={game.id+':'+game.records.length} game={game} members={room.members}
        member={room.member} host={host} busy={busy} act={act}/></section>}
      {game.phase==='finished'&&host&&<section className="panel team-next">
        <button className="primary" disabled={busy} onClick={()=>void act('teamNext',{session:game.id})}>次のチーム対戦へ</button>
        <small>今回の結果を履歴に残し、チーム分けやルールを変更できます。</small>
      </section>}
      <section className="panel"><TeamHistory game={game} members={room.members} host={host} busy={busy} act={act}/>
        {host&&game.phase==='playing'&&<details className="quick-guide team-end"><summary>今回の会を終了する</summary>
          <p>記録済みの結果を残して終了し、次のチーム分けに進めます。</p>
          <button className="secondary" disabled={busy} onClick={()=>{if(confirm('今回の会を終了しますか？'))void act('teamFinish',{session:game.id,confirmed:true});}}>終了する</button>
        </details>}
      </section>
    </>}
    {state.history.length>0&&<section className="panel"><details className="quick-guide"><summary>過去の会（{state.history.length}回）</summary>
      {state.history.map((past,i)=><article key={past.id} className="team-past"><h3>第{i+1}回 · {teamModes[past.mode]}</h3>
        <p>{past.winner===null?'途中で終了':past.names[past.winner]+'の勝利'}</p>
        <TeamHistory game={past} members={room.members} host={false} busy={busy}/>
      </article>)}
    </details></section>}
  </>;
}
