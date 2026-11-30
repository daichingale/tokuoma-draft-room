'use client';

import {useEffect,useRef,useState,type FormEvent} from 'react';
import SiteNavigation from '../site-navigation';
import RoomInvite from '../room-invite';
import RoomComments from '../room-comments';
import FlyingComments,{type FlyingComment} from '../flying-comments';
import LoadingStatus from '../loading-status';
import RecentRooms,{rememberRoom} from '../recent-rooms';
import TeamPanel,{type TeamRoom} from './team-panel';

type Room=TeamRoom&{joined:boolean;full?:boolean;comments:(FlyingComment&{author:number})[];quotes:string[]};
const roomId=/^[a-f0-9]{24}$/;
export default function Teams(){
  const [token,setToken]=useState('');
  const [id,setId]=useState('');
  const [room,setRoom]=useState<Room|null>(null);
  const [name,setName]=useState('');
  const [pending,setPending]=useState<string|null>(null);
  const [error,setError]=useState('');
  const [connection,setConnection]=useState('');
  const [invite,setInvite]=useState(false);
  const [comments,setComments]=useState(false);
  const [showFlying,setShowFlying]=useState(true);
  const [view,setView]=useState<'game'|'chat'>('game');
  const writer=useRef(false),generation=useRef(0);

  useEffect(()=>{
    let saved=localStorage.getItem('tokuoma-player');
    if(!saved){saved=crypto.randomUUID();localStorage.setItem('tokuoma-player',saved);}
    setToken(saved);setName(localStorage.getItem('tokuoma-name')??'');
    setId(new URLSearchParams(location.search).get('room')??'');
    setShowFlying(localStorage.getItem('tokuoma-flying-comments')!=='false');
  },[]);
  useEffect(()=>{
    if(!id||!token)return;
    const abort=new AbortController();
    let timer:ReturnType<typeof setTimeout>|undefined;
    let active=false,revision:string|null=null;
    let revisionGeneration=generation.current;
    async function poll(){
      if(abort.signal.aborted||active)return;
      clearTimeout(timer);active=true;
      const before=generation.current;
      try{
        if(writer.current)return;
        if(revisionGeneration!==before){revision=null;revisionGeneration=before;}
        const response=await fetch('/api/room?id='+encodeURIComponent(id),{
          headers:{'X-Player-Token':token,...(revision?{'X-Room-Revision':revision}:{})},signal:abort.signal,
        });
        if(response.status===304){setConnection('');return;}
        const next=await response.json() as Room&{error?:string};
        if(!response.ok)throw Error(next.error??'部屋を読み込めませんでした。');
        if(before===generation.current&&!writer.current){
          revision=response.headers.get('X-Room-Revision');setRoom(next);setConnection('');
        }
      }catch(error){
        if(!abort.signal.aborted)setConnection(error instanceof Error?error.message:'通信を確認しています…');
      }finally{
        active=false;
        if(!abort.signal.aborted)timer=setTimeout(poll,document.hidden?7000:1500);
      }
    }
    function resume(){if(!document.hidden)void poll();}
    void poll();document.addEventListener('visibilitychange',resume);
    return ()=>{abort.abort();clearTimeout(timer);document.removeEventListener('visibilitychange',resume);};
  },[id,token]);
  useEffect(()=>{
    if(room?.joined&&id)rememberRoom('/teams?room='+id,'チーム · '+(room.teamGame?.current.names.join(' vs ')??id.slice(0,6)));
  },[id,room?.joined,room?.teamGame?.current.names.join('|')]);

  async function act(action:string,extra:Record<string,unknown>={}){
    if(writer.current)return false;
    writer.current=true;generation.current++;setPending(action);setError('');
    try{
      const response=await fetch('/api/room',{method:'POST',headers:{'Content-Type':'application/json','X-Player-Token':token},
        body:JSON.stringify({action,id,name,...extra})});
      const next=await response.json() as Room&{id?:string;error?:string};
      if(!response.ok)throw Error(next.error??'操作できませんでした。');
      if(action==='leave'){location.assign('/teams');return true;}
      if(next.id){setId(next.id);history.replaceState(null,'','/teams?room='+next.id);}
      localStorage.setItem('tokuoma-name',name);
      setRoom(next);return true;
    }catch(error){setError(error instanceof Error?error.message:'通信を確認してください。');return false;}
    finally{writer.current=false;generation.current++;setPending(null);}
  }
  const busy=pending!==null;
  function create(event:FormEvent){event.preventDefault();void act('create',{teams:true});}

  return <main className="team-page">
    <SiteNavigation current="teams" roomReturn="/" returnLabel="特おまトップへ"/>
    <div className="wrap section-stack">
      {!id?<><section className="panel team-entry">
        <h1>チームで遊ぶ</h1><p>団体戦・2on2・キャラビンゴ。招待リンクを送って、みんなでチームに入ろう。</p>
        <form onSubmit={create}><label>あなたの名前<input required maxLength={20} value={name} onChange={event=>setName(event.target.value)} autoComplete="nickname"/></label>
          <button className="primary" disabled={busy||!token||!name.trim()}>チームの部屋を作る</button></form>
        <details className="quick-guide"><summary>遊び方</summary><ol>
          <li>部屋を作って、招待リンクを参加者に送る。</li><li>赤・青のチームに入り、部屋主がルールを決めて開始。</li>
          <li>スマブラで対戦して結果を記録。ビンゴでは勝ったキャラのマスが開く。</li>
        </ol></details>
      </section><RecentRooms/></>:room?.joined?<>
        <div className="team-room-toolbar">
          <span>ROOM {id.slice(0,6).toUpperCase()} · {room.members.filter(person=>!person.left).length}人</span>
          <div className="seat-actions">
            <button className="secondary" onClick={()=>setInvite(true)}>招待する</button>
            <button className="secondary" disabled={busy} onClick={()=>{if(confirm('この部屋から退室しますか？'))void act('leave',{confirmed:true});}}>退室する</button>
          </div>
        </div>
        {room.host===room.member&&<details className="quick-guide team-host-controls"><summary>部屋主を引き継ぐ</summary>
          <label>次の部屋主<select disabled={busy} value="" onChange={event=>{
            const target=Number(event.target.value);
            if(confirm(room.members[target]?.name+'さんに部屋主を引き継ぎますか？'))void act('transferHost',{target});
          }}><option value="">参加者を選ぶ</option>{room.members.map((person,id)=>!person.left&&id!==room.member&&<option key={id} value={id}>{person.name}</option>)}</select></label>
        </details>}
        <div className="team-view-tabs" role="group" aria-label="部屋の表示">
          <button className="secondary" aria-pressed={view==='game'} onClick={()=>setView('game')}>チーム対戦</button>
          <button className="secondary" aria-pressed={view==='chat'} onClick={()=>{setView('chat');setComments(true);}}>コメント</button>
        </div>
        {view==='game'&&<TeamPanel room={room} busy={busy} act={act}/>}
        {view==='chat'&&<RoomComments comments={room.comments} members={room.members} member={room.member} token={token} quotes={room.quotes}
          busy={busy} act={act} open={comments} preview onOpen={()=>setComments(true)} onClose={()=>setComments(false)} showFlying={showFlying}
          onShowFlying={enabled=>{setShowFlying(enabled);localStorage.setItem('tokuoma-flying-comments',String(enabled));}}/>}
        <FlyingComments comments={room.comments} showText={showFlying}/>
      </>:room&&!room.joined?<section className="panel team-entry">
        <h1>チームの部屋に参加</h1><p>入室して、チームか観戦を選べます。</p>
        <form onSubmit={event=>{event.preventDefault();void act('join',{seat:'watch'});}}>
          <label>あなたの名前<input required maxLength={20} value={name} onChange={event=>setName(event.target.value)}/></label>
          <button className="primary" disabled={busy||!token||!name.trim()||room.full}>{room.full?'部屋は満員です':'部屋に入る'}</button>
        </form>
      </section>:!roomId.test(id)?<p role="alert">部屋のURLを確認してください。</p>:!connection&&<LoadingStatus label="チームの部屋を読み込んでいます…"/>}
      {error&&<p className="error" role="alert">{error}</p>}
      {connection&&<p className="error" role="status">{connection}</p>}
      {pending&&<LoadingStatus floating label={pending==='teamRecord'?'結果を記録しています…':'変更を反映しています…'}/>}
      {invite&&<RoomInvite title="チームの部屋に参加" onClose={()=>setInvite(false)}/>}
    </div>
  </main>;
}
