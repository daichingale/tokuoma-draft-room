'use client';
import {useState} from 'react';
import GameRoomCodeEditor from './game-room-code-editor';

export type Announcement={text:string;visible:boolean};

export default function RoomAdmin({host,announcement,people,busy,send,quotes=[],gameRoomCode,gameRoomPass,showControls=true}:{
  host:boolean;showControls?:boolean;gameRoomCode?:string;gameRoomPass?:string;quotes?:string[];announcement:Announcement|null;people:{id:string|number;name:string}[];busy:boolean;
  send:(action:string,extra:Record<string,unknown>)=>Promise<unknown>;
}){
  const [draft,setDraft]=useState<string|null>(null);
  const [quoteDraft,setQuoteDraft]=useState<string|null>(null);
  const [target,setTarget]=useState('');
  const recipient=people.find(person=>String(person.id)===target);
  async function publish(visible:boolean){
    if(await send('setAnnouncement',{text:draft??announcement?.text??'',visible}))setDraft(null);
  }
  return <>
    {announcement?.visible&&<aside className="room-announcement" aria-label="部屋のお知らせ">
      <strong>部屋のお知らせ</strong><p>{announcement.text}</p>
    </aside>}
    {host&&showControls&&<details className="panel quick-guide room-admin"><summary>部屋主の操作</summary>
      {gameRoomCode!==undefined&&<GameRoomCodeEditor code={gameRoomCode} pass={gameRoomPass} busy={busy} save={(code,pass)=>send('setGameRoomCode',{code,pass})}/>}
      <form onSubmit={event=>{event.preventDefault();void publish(true);}}>
        <label>お知らせ<textarea maxLength={160} rows={2} value={draft??announcement?.text??''} onChange={event=>setDraft(event.target.value)} /></label>
        <div className="seat-actions">
          <button type="submit" className="secondary" disabled={busy||!(draft??announcement?.text)?.trim()}>全員に表示</button>
          <button type="button" className="secondary" disabled={busy||(!announcement?.visible&&draft===null)} onClick={()=>void publish(false)}>非表示にする</button>
          <small>{announcement?.visible?'表示中':'非表示'}</small>
        </div>
      </form>
      <form onSubmit={async event=>{
        event.preventDefault();
        if(quoteDraft!==null&&await send('setQuotes',{text:quoteDraft}))setQuoteDraft(null);
      }}>
        <label>ネス窓語録<textarea rows={4} maxLength={2000} value={quoteDraft??quotes.join('\n')}
          placeholder="1行に1つずつ貼り付け" onChange={event=>setQuoteDraft(event.target.value)}/></label>
        <small>この部屋の参加者が定型リアクションとして使えます。最大30件、1件40文字まで。</small>
        <button type="submit" className="secondary" disabled={busy||quoteDraft===null}>語録を保存</button>
      </form>
      <form onSubmit={event=>{
        event.preventDefault();
        if(recipient&&window.confirm(recipient.name+'さんに部屋主を引き継ぎますか？')){
          void send('transferHost',{target:recipient.id});
        }
      }}>
        <label>引き継ぐ相手<select value={target} onChange={event=>setTarget(event.target.value)}>
          <option value="">入室中の人を選ぶ</option>
          {people.map(person=><option key={person.id} value={String(person.id)}>{person.name}</option>)}
        </select></label>
        <button type="submit" className="secondary" disabled={!recipient||busy}>部屋主を引き継ぐ</button>
      </form>
    </details>}
  </>;
}
