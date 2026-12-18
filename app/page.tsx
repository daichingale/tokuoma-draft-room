'use client';
import {useState,useEffect,useRef} from 'react';
import './draft-home.css';
import FighterPoolPicker from './dlc-fighter-picker';
import {fighters} from './fighters';
import RematchPanel from './rematch-panel';
import StreamOverlay from './stream-overlay';
import PersonalStats from './personal-stats';
import PracticeDraft,{PracticeDraftEntry} from './practice-draft';
import FighterNotesDialog,{FighterNotesEntry} from './fighter-notes';
import RoomSeating, {ActiveRing} from './room-seating';
import {relayState, type RelayMatch} from './relay';
import {FighterImage} from './fighter-image';
import MatchLog from './match-log';
import {RoomCommunity,useRoomProfiles} from './community/room-links';
import SiteNavigation from './site-navigation';
import RoomComments from './room-comments';
import SeatStatus from './seat-status';
import RecentRooms,{rememberRoom} from './recent-rooms';
import RoomAdmin from './room-admin';
import PredictionPanel from './prediction-panel';
import NextRoundPanel from './next-round-panel';
import RoomSettings from './room-settings';
import RoomActions from './room-actions';
import GomokuDialog from './gomoku-dialog';
import RoomGameLinks from './room-game-links';
import MiniGames,{MiniGamesEntry,extraGames,type ExtraGame} from './mini-games';
import {QuickGuide,RoomGuide} from './room-guide';
import {tokuomaStep} from './tokuoma-guide';
import RoomFeedback from './room-feedback';
import LoadingStatus,{LoadingMark} from './loading-status';
import RoomInvite from './room-invite';
import FlyingComments from './flying-comments';
import DraftBoard, {DraftPool} from './draft-board';
import {draftModes,emptyDraftSlots,type DraftMode,type DraftSlots} from './draft-mode';
import {RoomWorkspaceTabs,useRoomWorkspace} from './room-workspace';
const reconnecting='再接続しています…';
const pendingRoomLabels:Record<string,string>={
  join:'部屋に参加しています…',leave:'退室しています…',
  ready:'準備完了を送信しています…',pick:'選出を送信しています…',
  setExcludedFighters:'抽選設定を保存しています…',
  match:'対戦結果を保存しています…',vote:'予想を送信しています…',
  nextMatch:'次の対戦を準備しています…',again:'次の対戦を準備しています…',
  seat:'席を移動しています…',nextSeat:'席を移動しています…',
  comment:'コメントを送信しています…',reaction:'リアクションを送信しています…',
};

function invitedRoomId(input: string, origin: string): string | null {
  const value = input.trim();
  const idPattern = /^[0-9a-f]{24}$/i;
  if (idPattern.test(value)) return value.toLowerCase();

  try {
    const url = new URL(value);
    if (url.origin !== origin || url.pathname !== '/' || url.username || url.password) return null;
    const id = url.searchParams.get('room');
    return id && idPattern.test(id) ? id.toLowerCase() : null;
  } catch {
    return null;
  }
}

export default function Home(){const [mode,setMode]=useState<DraftMode>('open'),[includeRandom,setIncludeRandom]=useState(false);const[id,setId]=useState(''),[token,setToken]=useState(''),[room,setRoom]=useState<any>(null),[name,setName]=useState(''),[draft,setDraft]=useState<{round:number;slots:DraftSlots}|null>(null),[pendingAction,setPendingAction]=useState<string|null>(null),[error,setError]=useState(''),[connectionError,setConnectionError]=useState(''),[leaving,setLeaving]=useState(false);
const busy=pendingAction!==null;
const [excludedFighters,setExcludedFighters]=useState<number[]>([]);
const [inviteOpen,setInviteOpen]=useState(false);
const [inviteLink,setInviteLink]=useState('');
const [inviteError,setInviteError]=useState('');
const inviteInput=useRef<HTMLInputElement>(null);
const [practiceOpen,setPracticeOpen]=useState(false);
const [gomoku,setGomoku]=useState<'new'|'open'|'paused'>('new');
const [miniGame,setMiniGame]=useState<ExtraGame|null>(null);
function openMiniGame(game:ExtraGame|'gomoku'){
  if(game==='gomoku')setGomoku('open');
  else setMiniGame(game);
}
const [noteFighter,setNoteFighter]=useState<number|null|undefined>(undefined);
const [settingsOpen,setSettingsOpen]=useState(false);
const {view:roomView,start:workspaceStart,changeView}=useRoomWorkspace();
const [commentsOpen,setCommentsOpen]=useState(false),[showFlying,setShowFlying]=useState(true);
const commentToggle=useRef<HTMLButtonElement>(null);
function changeFlying(value:boolean){setShowFlying(value);localStorage.setItem('tokuoma-flying-comments',String(value));}
function closeComments(){setCommentsOpen(false);commentToggle.current?.focus({preventScroll:true});}
useEffect(()=>{setShowFlying(localStorage.getItem('tokuoma-flying-comments')!=='false');let t=localStorage.getItem('tokuoma-player');if(!t){t=crypto.randomUUID();localStorage.setItem('tokuoma-player',t);}setToken(t);const query=new URLSearchParams(location.search);
const overlayId=query.get('overlay');
if(overlayId)setOverlay({id:overlayId,key:location.hash.slice(1)});
else setId(query.get('room')||'');setName(previous=>previous||localStorage.getItem('tokuoma-name')||'');},[]);
const [overlay,setOverlay]=useState<{id:string;key:string}|null>(null);
const requestState=useRef({mutation:0,writing:false});
useEffect(()=>{
 if(!id||!token)return;
 const controller=new AbortController();
 let revision:string|null=null, timer:number|undefined, polling=false;
 async function poll(){
   if(polling||controller.signal.aborted)return;
   window.clearTimeout(timer);
   polling=true;
   const state=requestState.current;
   const mutation=state.mutation;
   try{
     if(state.writing)return;
     const headers:Record<string,string>={'X-Player-Token':token};
     if(revision!==null)headers['X-Room-Revision']=revision;
     const response=await fetch('/api/room?id='+id,{headers,signal:controller.signal});
     const data:any=response.status===304?null:await response.json().catch(()=>null);
     if(controller.signal.aborted||mutation!==state.mutation)return;
     if(response.status===304){setConnectionError('');return;}
     if(!response.ok){setConnectionError(data?.error??'部屋を読み込めませんでした。');return;}
     if(!data){setConnectionError('部屋を読み込めませんでした。');return;}
     revision=response.headers.get('X-Room-Revision');
     setRoom(data);
     setConnectionError('');
   }catch{
     if(!controller.signal.aborted&&mutation===state.mutation)setConnectionError(reconnecting);
   }finally{
     polling=false;
     if(!controller.signal.aborted)timer=window.setTimeout(poll,document.hidden?8000:1500);
   }
 }
 function resume(){if(!document.hidden)void poll();}
 void poll();
 document.addEventListener('visibilitychange',resume);
 return ()=>{
   controller.abort();
   window.clearTimeout(timer);
   document.removeEventListener('visibilitychange',resume);
 };
},[id,token]);
const joined=room?.joined;
const roomProfiles=useRoomProfiles('room',id,token,!!joined,room?.members?.filter((member:{left:boolean})=>!member.left).length??0);
const roomHostName=room?.members?.[room.host]?.name;
useEffect(()=>{
  if(id&&joined)rememberRoom('/?room='+id,`特おま · ${roomHostName??'部屋'} · ${id.slice(0,6).toUpperCase()}`);
},[id,joined,roomHostName]);
async function act(action:string,extra:Record<string,unknown>={}){if(requestState.current.writing)return false;requestState.current.writing=true;requestState.current.mutation++;setPendingAction(action);setError('');try{const res=await fetch('/api/room',{method:'POST',headers:{'Content-Type':'application/json','X-Player-Token':token},body:JSON.stringify({action,id,name,round:room?.round,...extra})}),data:any=await res.json();if(!res.ok)throw Error(data.error);localStorage.setItem('tokuoma-name',name);if(data.id){setId(data.id);history.replaceState(null,'','?room='+data.id);}if(action==='leave'){location.assign('/');return true;}setRoom(data);return true;}catch(e:any){setError(e.message);return false;}finally{requestState.current.writing=false;requestState.current.mutation++;setPendingAction(null);}}
const me=room?.joined?room.players[room.me]:null;
const round=room?.round;
const slots:DraftSlots=draft&&draft.round===round?draft.slots:me?.preview??emptyDraftSlots;
const pickCount=slots.filter(fighter=>fighter!==null).length;
const liveDraft=room?.mode==='live'&&room.started&&!room.reveal&&!!me&&!me.ready;
const latestDraft=useRef<{round:number;slots:DraftSlots}|null>(null);
const liveQueue=useRef(Promise.resolve());
const previewVersion=useRef({id:'',round:0,value:0});
const [liveError,setLiveError]=useState(false);
const [retryPreview,setRetryPreview]=useState(0);
useEffect(()=>{
  if(!liveDraft||!draft||draft.round!==round)return;
  if(previewVersion.current.id!==id||previewVersion.current.round!==round){
    previewVersion.current={id,round,value:0};
  }
  const version=previewVersion.current;
  let cancelled=false;
  const timer=window.setTimeout(()=>{
    liveQueue.current=liveQueue.current.then(async()=>{
      for(const pause of [0,180,500,1000]){
        if(cancelled)return;
        if(pause)await new Promise(resolve=>window.setTimeout(resolve,pause));
        if(cancelled)return;
        try{
          const response=await fetch('/api/room',{method:'POST',headers:{'Content-Type':'application/json','X-Player-Token':token},
            signal:AbortSignal.timeout(5000),
            body:JSON.stringify({action:'previewPicks',id,round,slots:draft.slots,baseVersion:version.value})});
          const data=await response.json() as {previewVersion?:number;previewClosed?:boolean};
          if(typeof data.previewVersion==='number')version.value=data.previewVersion;
          if(response.ok||data.previewClosed){
            if(!cancelled)setLiveError(false);
            return;
          }
          if(response.status<500&&response.status!==409&&response.status!==429)break;
        }catch{}
      }
      if(!cancelled)setLiveError(true);
    });
  },100);
  return ()=>{cancelled=true;window.clearTimeout(timer);};
},[liveDraft,draft,round,id,token,retryPreview]);
function changePicks(next:DraftSlots){
  const updated={round,slots:next};
  latestDraft.current=updated;
  setLiveError(false);
  setDraft(updated);
}
function confirmPicks(){
  const latest=latestDraft.current;
  const selected=latest&&latest.round===round?latest.slots:slots;
  if(selected.every(fighter=>fighter!==null))void act('pick',{picks:selected});
}
const waitingPosition=room?.joined?room.queue.indexOf(room.member)+1:0;
const opponent=me?room.players[1-room.me]:null;
const battle=room?.reveal&&!room.finished?relayState(
  room.players.map((player:{picks:number[]})=>player.picks),
  (room.matches??[]).filter((match:RelayMatch)=>match.relay&&match.round===room.round),
):null;
function openRoomView(view:typeof roomView,sectionId?:string){
  changeView(view);
  requestAnimationFrame(()=>{
    const selected=workspaceStart.current?.querySelector<HTMLButtonElement>('nav button[aria-pressed="true"]');
    const section=sectionId?document.getElementById(sectionId):null;
    const heading=section?.querySelector<HTMLElement>('h2');
    if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}
    else selected?.focus({preventScroll:true});
    (section??workspaceStart.current)?.scrollIntoView({block:'start'});
  });
}
function openRoomSettings(){setError('');setSettingsOpen(true);}
const phase=room?.started?(room.reveal?'battle':'draft'):'lobby';
const canPlayMiniGames=!!room?.joined&&(!me||room.pair.length<2||room.finished||
  (phase==='lobby'&&me.again)||(phase==='draft'&&me.ready));
const miniGameReturn=!id?'トップに戻る':!me?'部屋に戻る':
  room.finished?'次の対戦を確認':phase==='battle'?'対戦に戻る':
  phase==='draft'&&!me.ready?'キャラ選出に戻る':
  phase==='lobby'&&room.pair.length===2&&!me.again?'対戦の準備に戻る':'部屋に戻る';
const previousPhase=useRef<string|null>(null);
useEffect(()=>{
  const before=previousPhase.current;
  previousPhase.current=joined?phase:null;
  if(!joined||!me||roomView!=='play'||!before||before===phase||phase==='lobby')return;
  const frame=requestAnimationFrame(()=>{
    const target=document.getElementById(phase==='draft'?'tokuoma-draft':'tokuoma-results');
    target?.scrollIntoView({block:'start'});
  });
  return ()=>cancelAnimationFrame(frame);
},[joined,phase,!!me,roomView]);
if(overlay)return <StreamOverlay id={overlay.id} accessKey={overlay.key}/>;
return <main className={room?.joined?'room-page':undefined} data-room-view={room?.joined?roomView:undefined}><SiteNavigation current="draft" showGuestNote={!room?.joined}/><div className={room?.joined?"wrap section-stack":"wrap entry-layout"}>{error?<RoomFeedback message={error} error onDismiss={()=>setError('')}/>:room&&connectionError&&connectionError!==reconnecting&&<div role="alert" className="error">{connectionError}</div>}
{pendingAction&&pendingAction!=='create'
  ?<LoadingStatus floating label={pendingRoomLabels[pendingAction]??'変更を保存しています…'}/>
  :room&&connectionError===reconnecting&&<LoadingStatus floating label={reconnecting}/>}
{gomoku!=='new'&&<GomokuDialog open={gomoku==='open'} onClose={()=>setGomoku('paused')} returnLabel={miniGameReturn}/>}
<MiniGames game={miniGame} onClose={()=>setMiniGame(null)} returnLabel={miniGameReturn} error={error}
  online={joined?{wolf:room.wolf,host:room.host===room.member,members:room.members,member:room.member,busy,act}:undefined}/>
{practiceOpen&&<PracticeDraft onClose={()=>setPracticeOpen(false)}/>}
{noteFighter!==undefined&&<FighterNotesDialog initialFighter={noteFighter} onClose={()=>setNoteFighter(undefined)}/>}
{inviteOpen&&<RoomInvite title="特おま対戦に参加" onClose={()=>setInviteOpen(false)}/>}
{!id?<section className="panel draft-home" aria-labelledby="home-title">
  <div className="draft-home-intro">
    <div>
      <h1 id="home-title">特おま<span>DRAFT ROOM</span></h1>
      <p>抽選された5体から3体を選んで、友だちとスマブラ対戦。</p>
    </div>
    <div className="draft-home-portraits" aria-hidden="true">
      <FighterImage fighter={10} thumbnail/>
      <FighterImage fighter={17} thumbnail/>
      <FighterImage fighter={11} thumbnail/>
    </div>
  </div>

  <div className="draft-home-actions">
    <form className="draft-home-card draft-home-create" aria-labelledby="home-create-title" onSubmit={event=>{
      event.preventDefault();
      if(!busy&&token)void act('create',{mode,includeRandom,excludedFighters});
    }}>
      <h2 id="home-create-title">新しく対戦する</h2>
      <label htmlFor="name">プレイヤー名 <small>任意</small></label>
      <input id="name" placeholder="名前を入力" maxLength={20} autoComplete="nickname" value={name} onChange={event=>setName(event.target.value)}/>
      <button className="primary" type="submit" disabled={busy||!token}>
        {pendingAction==='create'?<span className="loading-button-content"><LoadingMark/>部屋を作成中…</span>:'部屋を作る'}
      </button>
      <p>発行した招待リンクを友だちに送れます。</p>
      <details className="quick-guide home-options">
        <summary>抽選の設定（DLCなど）</summary>
        <fieldset className="draft-mode">
          <legend>選出の公開設定</legend>
          {draftModes.map(({value,label,help})=><div className="home-draft-mode" data-special={value==='live'||undefined} key={value}>
            {value==='live'&&<strong>特殊設定</strong>}
            <label><input type="radio" name="draft-mode" checked={mode===value} onChange={()=>setMode(value)} aria-describedby={'draft-mode-'+value}/> {label}</label>
            <small id={'draft-mode-'+value} className="draft-mode-help">{help}</small>
          </div>)}
        </fieldset>
        <FighterPoolPicker excluded={excludedFighters} onChange={setExcludedFighters} disabled={busy}/>
        <label className="random-option"><input type="checkbox" checked={includeRandom} onChange={event=>setIncludeRandom(event.target.checked)}/> 「？（RANDOM）」も抽選候補に含める</label>
      </details>
    </form>
    <form className="draft-home-card" aria-labelledby="home-join-title" onSubmit={event=>{
      event.preventDefault();
      const roomId=invitedRoomId(inviteLink,location.origin);
      if(!roomId){
        setInviteError('特おまの招待リンクを貼り付けてください。');
        inviteInput.current?.focus();
        return;
      }
      location.assign('/?room='+roomId);
    }}>
      <h2 id="home-join-title">友だちの部屋に入る</h2>
      <label htmlFor="home-invite-link">招待リンク</label>
      <input id="home-invite-link" ref={inviteInput} type="text" inputMode="url" autoComplete="off" autoCapitalize="none" spellCheck={false}
        placeholder="ここにリンクを貼り付け" value={inviteLink} aria-invalid={inviteError?true:undefined}
        aria-describedby={inviteError?'home-invite-error':undefined} onChange={event=>{
          setInviteLink(event.target.value);
          setInviteError('');
        }}/>
      <button className="secondary" type="submit">参加画面を開く</button>
      <p>部屋を開いたあと、対戦席や観戦席を選べます。</p>
      {inviteError&&<p id="home-invite-error" className="draft-home-error" role="alert">{inviteError}</p>}
    </form>
  </div>
  <QuickGuide>
    <ol>
      <li>部屋を作り、招待リンクを友だちに送る。</li>
      <li>2人が準備完了を押し、候補から出場する3体を順番に選ぶ。</li>
      <li>スマブラで対戦し、各試合の勝者と残りストックを記録する。</li>
    </ol>
  </QuickGuide>
</section>:!room?<section className="panel"><h2>対戦部屋</h2>{connectionError&&connectionError!==reconnecting
  ?<p role="alert">{connectionError}</p>:<LoadingStatus label={connectionError||'部屋を確認しています…'}/>}
  <a href="/">新しい部屋をつくる</a></section>:!room.joined?<section className="panel join"><h2>{room.full?'この部屋は満員です':'部屋に参加'}</h2><p>{room.spectating?'今は2人が対戦席にいます。自分も対戦したいなら「対戦待ち」、見るだけなら「観戦」を選んでください。':'対戦するなら「対戦席」、見るだけなら「観戦席」から入れます。入ってから席を変えることもできます。'}</p>{!room.full&&<><label htmlFor="join">あなたの名前（任意）</label><input id="join" placeholder="名前を入力（任意）" value={name} maxLength={20} onChange={e=>setName(e.target.value)}/><div className="seat-actions"><button className="primary" disabled={busy} onClick={()=>act('join',{seat:'play'})}>{room.spectating?'対戦待ちで入る':'対戦席に入る'}</button><button className="secondary" disabled={busy} onClick={()=>act('join',{seat:'watch'})}>観戦席に入る</button></div></>}<a href="/">新しい部屋をつくる</a></section>:<><section className="room-bar tokuoma-room-bar"><div className="tokuoma-room-meta"><span className="dot"/> <span>ROOM {id.slice(0,6).toUpperCase()}</span> <small>ROUND {room.round}</small></div><div className="seat-actions"><RoomActions actions={[
  ...(phase==='draft'?[{label:me&&!me.ready?'キャラを選ぶ':'選出状況を見る',hint:'先鋒・中堅・大将の選出画面へ移動',
    keywords:'キャラ ドラフト 候補 順番',run:()=>openRoomView('play','tokuoma-draft')}]:[]),
  ...(battle?[{label:me?'対戦結果を入力する':'いまの対戦を見る',hint:me?'勝った人と残りストックの入力欄へ移動':'対戦カードとストックを確認',
    keywords:'勝敗 ストック リング',run:()=>openRoomView('play',me?'tokuoma-score':'tokuoma-results')}]:[]),
  ...(roomView!=='play'?[{label:'いまの対戦',hint:'選出・対戦画面に戻る',keywords:'対戦 リング 選出',run:()=>openRoomView('play')}]:[]),
  {label:'コメントを開く',hint:'コメント・拍手・語録ガチャ',keywords:'チャット リアクション 履歴',run:()=>{
    if(commentsOpen)requestAnimationFrame(()=>document.getElementById('room-comments-title')?.focus());
    else setCommentsOpen(true);
  }},
  ...(roomView!=='lobby'?[{label:'参加者・席',hint:'観戦席や待ち列を確認',keywords:'観戦 待ち列 対戦待ち',run:()=>openRoomView('lobby')}]:[]),
  ...(roomView!=='records'?[{label:'結果・戦績',hint:'ラウンドの結果や対戦記録を見る',keywords:'スコア リザルト 結果 履歴',run:()=>openRoomView('records')}]:[]),
  {label:'友だちを招待する',hint:'この部屋の招待リンクを表示',keywords:'URL 共有 コピー',run:()=>setInviteOpen(true)},
  {label:'キャラ対策メモ',hint:'ファイター別のメモを開く',keywords:'攻略 ノート',run:()=>setNoteFighter(null)},
  {label:'部屋の設定',hint:room.host===room.member?'公開範囲や交代ルールを設定':'部屋のルールを確認',keywords:'ルール 公開 交代',run:openRoomSettings},
  ...(canPlayMiniGames?extraGames.filter(game=>game.id==='four'||game.id==='wolf').map(({id,name,detail,keywords})=>({label:id==='wolf'?'オンライン人狼':name,hint:id==='wolf'?'同じ部屋で4〜10人':detail,keywords:'ミニゲーム '+keywords,run:()=>openMiniGame(id)})):[]),
  ...(!room.finished&&room.pair.length<2?[{label:'ひとり特おま',hint:'相手を待つ間に練習する',keywords:'抽選 練習 日替わり',run:()=>setPracticeOpen(true)}]:[]),
]}/><button className="secondary" onClick={()=>setInviteOpen(true)}>招待する</button><button className="secondary" type="button" onClick={()=>setNoteFighter(null)}>対策メモ</button><button ref={commentToggle} className="secondary" type="button" aria-expanded={commentsOpen} aria-controls="tokuoma-comments"
  onClick={()=>commentsOpen?closeComments():setCommentsOpen(true)}>{commentsOpen?'コメントを閉じる':'コメント'}</button><button className="secondary" disabled={busy} onClick={()=>setLeaving(true)}>退室する</button></div></section>
<FlyingComments key={id} comments={room.comments} entrances={room.entrances} showText={showFlying}/>
<div className="room-workspace" ref={workspaceStart}>
<div className="team-room-link"><a className="secondary" href={'/teams?room='+id}>{room.teamGame?'チーム対戦・ビンゴを開く':'この部屋でチーム対戦・ビンゴ'}</a></div>
<RoomWorkspaceTabs gameRoomCode={room.gameRoomCode} gameRoomPass={room.gameRoomPass} rotation={room.rotation} hostName={roomHostName??'—'} isHost={room.host===room.member} view={roomView} changeView={changeView} openSettings={openRoomSettings}/>
{settingsOpen&&<RoomSettings room={room} busy={busy} error={error} act={act} onClose={()=>{setSettingsOpen(false);setError('');}}/>}
{!room.finished&&(roomView==='lobby'||(roomView==='play'&&phase==='lobby'))&&<SeatStatus id="tokuoma-my-seat" seat={me?'play':waitingPosition?'queue':'watch'} position={waitingPosition}
  canPlay={room.pair.length<2} busy={busy} locked={!!me&&room.started&&!room.finished}
  onChange={seat=>void act('seat',{seat})}/>}
{room.nextMatch&&<NextRoundPanel next={room.nextMatch} members={room.members} member={room.member}
  playing={!!me} waiting={waitingPosition>0} host={room.host===room.member} busy={busy} act={act}/>}
{leaving&&<section className="panel leave-confirm" aria-labelledby="leave-title"><h2 id="leave-title">部屋から退室しますか？</h2><p>{me&&room.started?'対戦の途中なら、そのラウンドは中断されます。記録済みの結果は部屋に残ります。':'同じ招待URLから入り直せます。'}</p><div className="seat-actions"><button className="secondary" disabled={busy} onClick={()=>setLeaving(false)}>戻る</button><button className="danger-button" disabled={busy} onClick={()=>void act('leave',{confirmed:true})}>退室してトップへ</button></div></section>}{roomView==='play'&&!room.finished&&<RoomGuide step={tokuomaStep(room,me,pickCount,battle?.battle,()=>setInviteOpen(true),{
  busy,lobby:()=>changeView('lobby'),ready:()=>void act('ready',{pair:room.pair}),pick:confirmPicks,
})}/>}
<RoomComments key={id} comments={room.comments} members={room.members} member={room.member} act={act} busy={busy} token={token}
  quotes={room.quotes} open={commentsOpen} onOpen={()=>setCommentsOpen(true)} onClose={closeComments}
  preview={roomView!=='records'&&(phase==='lobby'||room.finished||!me||(phase==='draft'&&me.ready))}
  showFlying={showFlying} onShowFlying={changeFlying}/>
{room.wolf&&<section className="panel practice-entry" aria-label="オンライン人狼の村">
  <div><h2>オンライン人狼</h2><p>{room.wolf.phase==='lobby'?'村が参加者を募集中です。':room.wolf.phase==='result'?'村の結果を確認できます。':'村で人狼が進行中です。'}</p></div>
  <button className="secondary" onClick={()=>openMiniGame('wolf')}>村を開く</button>
</section>}
{roomView!=='records'&&<RoomGameLinks room={id}/>}
{canPlayMiniGames&&roomView!=='records'&&<MiniGamesEntry online openGame={openMiniGame} gomokuResumable={gomoku==='paused'}/>}
{roomView==='play'&&!room.finished&&room.pair.length<2&&<PracticeDraftEntry waiting onOpen={()=>setPracticeOpen(true)}/>}
{room.prediction&&roomView!=='lobby'&&<PredictionPanel data={room.prediction} pair={room.pair} members={room.members} member={room.member}
  fightersInBattle={battle?.fighters} busy={busy} vote={(pick,number)=>void act('vote',{pick,battle:number})}/>}
<div className="room-flow" data-phase={room.reveal?'battle':room.started?'draft':'lobby'}>
<div className="room-flow-seating" id="tokuoma-seats">
  {(roomView==='lobby'||(roomView==='play'&&phase==='lobby'))&&
    <RoomSeating profiles={roomProfiles.links} room={room} act={act} busy={busy} compact={roomView==='play'}/>}
</div>
<div className="room-flow-draft" id="tokuoma-draft">
{roomView!=='play'||!room.started?null:room.reveal?<section className="panel reveal">
  <h2>選出結果</h2>
  <p>各プレイヤーの候補5体を表示。番号は出場順です。</p>
  <div className="teams">
    {room.players.map((p:{name:string;candidates:number[];picks:number[]},i:number)=><div key={i}>
      <h3>{p.name}{i===room.me&&<small className="you-tag">あなた</small>}</h3>
      {p.picks.map((f,j)=><div className="result" key={f}><span>0{j+1}</span><FighterImage fighter={f}/><b>{fighters[f]}</b></div>)}
      {p.candidates.filter(f=>!p.picks.includes(f)).map(f=><div className="result unpicked" key={f}>
        <span aria-hidden="true">×</span><FighterImage fighter={f}/><b>{fighters[f]} <small>未選出</small></b>
      </div>)}
    </div>)}
  </div>
</section>:!me&&room.mode!=='secret'?<section className="panel live-spectator-draft" aria-labelledby="live-spectator-draft-title">
  <h2 id="live-spectator-draft-title">{room.mode==='live'?'選出をライブ観戦':'対戦者の候補'}</h2>
  <div className="teams">
    {room.players.map((player:Parameters<typeof DraftPool>[0]['player'],index:number)=>
      <DraftPool key={room.pair[index]} player={player} showOrder={room.mode==='live'} showStatus/>)}
  </div>
</section>:!me?<section className="panel">
  <h2>観戦中</h2><p>両者が確定すると選出結果が公開されます。</p>
  <ul className="draft-progress" aria-label="対戦者の選出状況" aria-live="polite">
    {room.players.map((player:{name:string;ready:boolean},i:number)=><li key={i}>
      <span>{i+1}P {player.name}</span>
      <strong key={String(player.ready)} className={player.ready?'draft-done status-pulse':'status-pulse'}>{player.ready?'✓ 選出完了':'選出中'}</strong>
    </li>)}
  </ul>
</section>:<>
  {liveDraft&&liveError&&<div role="status" className="seat-actions">
    <span>選出の変更を共有できませんでした。</span>
    <button className="secondary" type="button" onClick={()=>{setLiveError(false);setRetryPreview(n=>n+1);}}>共有を再試行</button>
  </div>}
  <DraftBoard key={room.round} me={me} opponent={opponent} mode={room.mode}
    slots={slots} setSlots={changePicks} busy={busy} confirm={confirmPicks}/>
</>}</div><div className="room-flow-results" id="tokuoma-results">{roomView==='play'&&battle&&<ActiveRing profiles={roomProfiles.links} battle={battle} room={room} act={act} busy={busy} openNote={setNoteFighter}/>}{roomView!=='lobby'&&<MatchLog profiles={roomProfiles.links} roomId={id} room={room} act={act} busy={busy} view={roomView}
  onEdit={()=>changeView('play')}/>}</div></div><RoomAdmin host={room.host===room.member} announcement={room.announcement} quotes={room.quotes} busy={busy} send={act} showControls={roomView==='lobby'}
  people={room.members.flatMap((person:{name:string;left:boolean},index:number)=>person.left||index===room.member?[]:[{id:index,name:person.name}])}/>
{roomView==='lobby'&&<RoomCommunity id={id} profiles={roomProfiles.profiles} members={room.members}/>}
{roomView==='lobby'&&room.reveal&&!room.finished&&me&&<RematchPanel key={room.round} room={room} act={act} busy={busy}/>}</div></>}
{!id&&<RecentRooms/>}
{!id&&<section className="panel practice-entry" aria-label="ファイター選び">
  <div><h2>ファイター選び</h2><p>速さ・間合い・見た目の好みから、次に使うファイターを探せます。</p></div>
  <a className="secondary fighter-flow-link" href="/fighter-flow">ファイター選びを開く</a>
</section>}
{!id&&<section className="panel practice-entry"><div><h2>チームで遊ぶ</h2><p>団体戦・2on2・勝ったキャラで埋めるチームビンゴ。</p></div>
<a className="secondary team-entry-link" href="/teams">チームの部屋を作る</a></section>}
{!id&&<MiniGamesEntry openGame={openMiniGame} gomokuResumable={gomoku==='paused'}/>}
{!id&&<PracticeDraftEntry onOpen={()=>setPracticeOpen(true)}/>}
{!id&&<FighterNotesEntry onOpen={()=>setNoteFighter(null)}/>}
{!id&&token&&<PersonalStats token={token}/>}
<footer><span>特おま</span><span>部屋は24時間有効 · 非公式ファンツール</span><a href="https://smatch-jp.com/" target="_blank" rel="noreferrer">参考：スマッチ ↗</a></footer></div></main>;}


