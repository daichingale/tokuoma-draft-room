'use client';

import {useEffect,useRef,useState} from 'react';
import type {WolfView} from './room-wolf';

const labels={lobby:'参加募集',day:'昼・話し合い',vote:'投票',night:'夜・役職行動',result:'結果'};

export default function RoomWolfPanel({wolf,host,members,member,busy,act,open}:{
  wolf:WolfView|null;host:boolean;members:{name:string}[];member:number;busy:boolean;open:boolean;
  act:(action:string,extra:Record<string,unknown>)=>Promise<boolean>;
}){
  const [text,setText]=useState('');
  const [now,setNow]=useState(Date.now);
  const [closeConfirm,setCloseConfirm]=useState(false);
  const log=useRef<HTMLDivElement>(null);
  const lastMessage=wolf?.messages.at(-1);
  useEffect(()=>{
    if(!open||!wolf?.deadline)return;
    setNow(Date.now());
    const clock=window.setInterval(()=>setNow(Date.now()),500);
    return ()=>window.clearInterval(clock);
  },[open,wolf?.deadline]);
  useEffect(()=>{
    if(open&&log.current)log.current.scrollTop=log.current.scrollHeight;
  },[open,wolf?.messages.length,lastMessage?.text,lastMessage?.member]);
  const name=(id:number)=>members[id]?.name??'プレイヤー';
  if(!wolf)return <div className="online-wolf">
    <p>同じ特おまの部屋にいる4〜10人で遊べます。昼に推理し、投票と夜の行動を繰り返します。</p>
    {host?<button className="primary" disabled={busy} onClick={()=>void act('wolfCreate',{})}>村を開く</button>:
      <p>部屋主が村を開くと参加できます。</p>}
  </div>;

  const {phase,self}=wolf;
  const send=(action:string,extra:Record<string,unknown>={})=>
    act(action,{gameId:wolf.id,phase,day:wolf.day,...extra});
  const joined=wolf.players.some(player=>player.member===member);
  const seconds=Math.max(0,Math.ceil((wolf.deadline-now)/1000));
  const alive=wolf.players.filter(player=>player.alive);
  const canTalk=!!self?.alive&&seconds>0&&(phase==='day'||(phase==='night'&&self.role==='人狼'));
  const canPick=!!self?.alive&&!self.picked&&seconds>0&&(phase==='vote'||(phase==='night'&&self.role!=='村人'));
  return <div className="online-wolf" data-phase={phase}>
    <div className="wolf-phase">
      <strong role="status">{wolf.day>0?'第'+wolf.day+'日 · ':''}{labels[phase]}</strong>
      {wolf.deadline>0&&<span>{seconds>0?seconds+'秒':'時間切れ'}</span>}
    </div>
    {self&&phase!=='result'&&<p className="wolf-role">あなたは <strong>{self.role}</strong>{!self.alive?'（観戦中）':''}
      {self.reading&&<small>第{self.reading.day}夜の占い：{name(self.reading.target)}さんは{self.reading.wolf?'人狼':'人狼ではありません'}</small>}</p>}
    {wolf.winner&&<h3>{wolf.winner}陣営の勝ち！</h3>}
    <ul className="wolf-roster" aria-label="参加者">
      {wolf.players.map(player=><li key={player.member} data-dead={!player.alive||undefined}>
        {name(player.member)}{player.member===member?'（あなた）':''}{player.role?' · '+player.role:''}{!player.alive?' · 脱落':''}
      </li>)}
    </ul>
    {phase==='lobby'&&<>
      <p>{wolf.players.length} / 10人 · 4人以上で開始</p>
      <div className="mini-buttons">
        <button className="secondary" disabled={busy||(!joined&&wolf.players.length>=10)}
          onClick={()=>void send(joined?'wolfLeave':'wolfJoin')}>{joined?'参加を取り消す':'村に参加する'}</button>
        {host&&<button className="primary" disabled={busy||wolf.players.length<4} onClick={()=>void send('wolfStart')}>人狼を始める</button>}
      </div>
    </>}
    {phase==='day'&&host&&seconds>0&&<button className="secondary" disabled={busy} onClick={()=>void send('wolfAdvance')}>話し合いを終えて投票へ</button>}
    {phase==='vote'&&<p>投票済み {wolf.submitted} / {alive.length}人。最多票が同数なら追放なし。</p>}
    {phase==='night'&&<p>{self?.role==='人狼'&&self.alive?'襲撃先を選んでください。人狼同士で夜の相談ができます。':
      self?.role==='占い師'&&self.alive?'人狼か調べる相手を1人選んでください。':'夜の行動が終わるまでお待ちください。'}</p>}
    {canPick&&<div className="mini-buttons" aria-label={phase==='vote'?'投票先':self.role==='人狼'?'襲撃先':'占い先'}>
      {alive.filter(player=>player.member!==member&&(phase!=='night'||self.role!=='人狼'||player.role!=='人狼'))
        .map(player=><button key={player.member} className="secondary" disabled={busy}
          onClick={()=>void send('wolfPick',{target:player.member})}>{name(player.member)}</button>)}
    </div>}
    {(phase==='vote'||phase==='night')&&self?.picked&&<p>選択済みです。</p>}
    {wolf.deadline>0&&seconds===0&&<button className="primary" disabled={busy} onClick={()=>void send('wolfAdvance')}>
      {phase==='day'?'投票へ進む':phase==='vote'?'開票する':'朝を迎える'}
    </button>}
    {!!wolf.events.length&&<ol className="wolf-events">{wolf.events.slice(-8).map((event,index)=><li key={index}>{event}</li>)}</ol>}
    {phase!=='lobby'&&<>
      <div ref={log} className="wolf-chat" role="log" aria-label="村のチャット">
        {wolf.messages.length?wolf.messages.map((message,index)=><p key={index}><b>{message.night?'夜・':''}{name(message.member)}</b> {message.text}</p>):
          <p>まだ発言はありません。</p>}
      </div>
      {canTalk&&<form className="wolf-compose" onSubmit={async event=>{
        event.preventDefault();
        if(!text.trim()||busy)return;
        if(await send('wolfChat',{text}))setText('');
      }}>
        <input aria-label="発言を書く" maxLength={180} value={text} onChange={event=>setText(event.target.value)}
          placeholder={phase==='night'?'人狼仲間だけに発言…':'村に発言…'}/>
        <button className="primary" disabled={busy||!text.trim()}>送信</button>
      </form>}
    </>}
    {host&&<div className="mini-buttons">
      {phase==='result'&&<button className="primary" disabled={busy} onClick={()=>{setCloseConfirm(false);void act('wolfCreate',{});}}>新しい村を開く</button>}
      {closeConfirm?<><span>この村を終了しますか？</span><button className="secondary" onClick={()=>setCloseConfirm(false)}>戻る</button>
        <button className="secondary" disabled={busy} onClick={async()=>{if(await send('wolfClose'))setCloseConfirm(false);}}>村を終了</button></>:
        <button className="secondary" disabled={busy} onClick={()=>setCloseConfirm(true)}>村を閉じる</button>}
    </div>}
  </div>;
}
