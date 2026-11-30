'use client';
import SiteNavigation from '../site-navigation';
import FighterNotesDialog,{FighterNotesEntry} from '../fighter-notes';
import LoadingStatus,{LoadingMark} from '../loading-status';
import {useRoomProfiles} from '../community/room-links';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import BumpChallenge from './bump-challenge';
import EscapeCelebration from './escape-celebration';
import {confinementHistory} from './confinement';
import {allInLossesRequired,allInPenalty,allInSeat} from './all-in';
import OmayowaFinals,{type OmayowaFinal} from './finals';
import OmayowaTitles,{TitleBadge} from './titles';
import OmayowaLobby,{type LobbyView} from './lobby';
import {pointValue,signedPoints,type Points} from './points';
import {fighters} from '../fighters';
import {QuickGuide,RoomGuide} from '../room-guide';
import RoomFeedback from '../room-feedback';
import RoomInvite from '../room-invite';
import {RoomWorkspaceTabs,useRoomWorkspace} from '../room-workspace';
import SeatStatus from '../seat-status';
import RoomComments from '../room-comments';
import FlyingComments,{type FlyingComment} from '../flying-comments';
import RecentRooms,{rememberRoom} from '../recent-rooms';
import RoomAdmin,{type Announcement} from '../room-admin';
import {omayowaStep} from './guide';
import PointHistory,{type PointEntry as Entry} from './point-history';
import OmayowaMatches,{type OmayowaMatch} from './matches';

type Board={name:string;archiveOf:string|null;archives:{id:string;day:string}[];hostName:string|null;gameRoomCode:string;gameRoomPass:string;quotes:string[];entrances?:FlyingComment[];reactions:(FlyingComment&{player:string})[];announcement:Announcement|null;editable:boolean;lobby:LobbyView;entries:Entry[];activeMatch:OmayowaMatch|null;matches:OmayowaMatch[];counters:{player:string;count:number;points:Points}[];final:OmayowaFinal|null};
const today=()=>new Date(Date.now()+9*60*60*1000).toISOString().slice(0,10);

const pendingBoardLabels:Record<string,string>={
  join:'部屋に参加しています…',leave:'退室しています…',seat:'席を移動しています…',
  startMatch:'対戦を準備しています…',finishMatch:'対戦結果を保存しています…',
  add:'ポイントを記録しています…',edit:'ポイントを更新しています…',
  closeDay:'番付を締めています…',restartDay:'新しい番付を準備しています…',
};

export default function Omayowa(){
  const [id,setId]=useState('');
  const [day,setDay]=useState(today);
  const [token,setToken]=useState('');
  const [board,setBoard]=useState<Board|null>(null);
  const roomProfiles=useRoomProfiles('board',id,token,!!board?.lobby.joined,
    board?board.lobby.seats.length+board.lobby.queue.length+board.lobby.spectators.length:0);
  const [displayName,setDisplayName]=useState('');
  const [name,setName]=useState('ネス窓 おまよわ番付');
  const [player,setPlayer]=useState('');
  const [source,setSource]=useState('');
  const [points,setPoints]=useState('');
  const [mainBonus,setMainBonus]=useState(false);
  const [mainFighter,setMainFighter]=useState('');
  function clearMain(){setMainBonus(false);setMainFighter('');}
  const [duplicateKey,setDuplicateKey]=useState('');
  const [editing,setEditing]=useState<Entry|null>(null);
  const pointInput=useRef<HTMLInputElement>(null);
  const pointPanel=useRef<HTMLDetailsElement>(null);
  function openPointForm(){
    if(pointPanel.current)pointPanel.current.open=true;
    pointInput.current?.focus();
  }
  const [note,setNote]=useState('');
  const [pendingAction,setPendingAction]=useState<string|null>(null);
  const busy=pendingAction!==null;
  const [inviteOpen,setInviteOpen]=useState(false);
  const [notesOpen,setNotesOpen]=useState(false);
  const [commentsOpen,setCommentsOpen]=useState(false);
  const [showFlying,setShowFlying]=useState(true);
  const commentToggle=useRef<HTMLButtonElement>(null);
  function closeComments(){
    setCommentsOpen(false);
    commentToggle.current?.focus({preventScroll:true});
  }
  const {view:roomView,start,changeView}=useRoomWorkspace();
  const view=board?.archiveOf?'records':roomView;
  const [notice,setNotice]=useState('');
  const [error,setError]=useState('');
  const [revision,setRevision]=useState(0);
  const [appliedRevision,setAppliedRevision]=useState(0);
  const [loadError,setLoadError]=useState('');
  const pending=useRef<{key:string;entry:string}|null>(null);
  const mutation=useRef(false);

  useEffect(()=>{
    setShowFlying(localStorage.getItem('tokuoma-flying-comments')!=='false');
    const saved=localStorage.getItem('tokuoma-player')||crypto.randomUUID();
    localStorage.setItem('tokuoma-player',saved);
    setToken(saved);
    setDisplayName(previous=>previous||localStorage.getItem('tokuoma-name')||'');
    const params=new URLSearchParams(location.search);
    const linkedDay=params.get('day');
    setDay(linkedDay&&/^\d{4}-\d{2}-\d{2}$/.test(linkedDay)?linkedDay:today());
    setId(params.get('board')||'');
  },[]);
  useEffect(()=>{
    if(!id||!token)return;
    const controller=new AbortController();
    let timer:number;
    async function load(){
      try{
        const res=await fetch('/api/omayowa?'+new URLSearchParams({id,day}),{headers:{'X-Player-Token':token},signal:controller.signal});
        const data=await res.json() as Board & {error?:string};
        if(controller.signal.aborted)return;
        if(!res.ok)throw new Error(data.error);
        setBoard(data);
        setLoadError('');
      }catch(e){
        if(!controller.signal.aborted)setLoadError(e instanceof Error?e.message:'番付を読み込めませんでした。');
      }finally{
        if(!controller.signal.aborted){
          setAppliedRevision(revision);
          timer=window.setTimeout(load,document.hidden?20000:6000);
        }
      }
    }
    void load();
    return ()=>{controller.abort();window.clearTimeout(timer);};
  },[id,day,token,revision]);

  const joinedBoardName=board?.lobby.joined?board.name:null;
  useEffect(()=>{
    if(id&&joinedBoardName)rememberRoom('/omayowa?board='+id,'おまよわ · '+joinedBoardName);
  },[id,joinedBoardName]);

  async function send(payload:Record<string,unknown>){
    if(mutation.current)return null;
    mutation.current=true;
    setPendingAction(String(payload.action));setError('');setNotice('');
    try{
      const res=await fetch('/api/omayowa',{method:'POST',headers:{'Content-Type':'application/json','X-Player-Token':token},body:JSON.stringify({id,...payload})});
      const data=await res.json() as {id?:string;error?:string;duplicate?:boolean};
      if(res.status===409&&data.duplicate)return data;
      if(!res.ok)throw new Error(data.error);
      if(payload.action==='join'||payload.action==='create')localStorage.setItem('tokuoma-name',displayName.trim());
      if(payload.action==='restartDay'){
        setEditing(null);setDuplicateKey('');clearMain();changeView('play');
        setNotice('前回の結果を保存し、新しい番付を始めました。');
      }
      setRevision(n=>n+1);
      return data;
    }catch(e){
      setError(e instanceof Error?e.message:'保存できませんでした。');
      return null;
    }finally{
      mutation.current=false;
      setPendingAction(null);
    }
  }

  async function create(e:FormEvent){
    e.preventDefault();
    const data=await send({action:'create',name,player:displayName});
    if(data?.id){setId(data.id);history.replaceState(null,'','?board='+data.id);}
  }
  const pointFields={day,player,source,points:Number(points),note,mainFighter:mainBonus?Number(mainFighter):null};
  const pointKey=JSON.stringify(pointFields);
  const awaitingDuplicate=!editing&&duplicateKey===pointKey;
  async function add(confirmDuplicate=false){
    const fields=pointFields;
    if(editing){
      if(await send({action:'edit',entry:editing.id,before:editing,...fields})){
        setEditing(null);setPoints('');setNote('');clearMain();setNotice('ポイントを修正しました。');
      }
      return;
    }
    const key=pointKey;
    if(pending.current?.key!==key)pending.current={key,entry:crypto.randomUUID()};
    const result=await send({action:'add',entry:pending.current.entry,...fields,confirmDuplicate});
    if(result?.duplicate){setDuplicateKey(key);return;}
    if(result){
      setDuplicateKey('');
      pending.current=null;
      setPoints('');setNote('');clearMain();setNotice('ポイントを記録しました。');
    }
  }

  const declared=board?.lobby.mains?.[player.trim()];
  const availableMains=Array.isArray(declared)?declared:[];
  const savedMain=editing?.player===player.trim()?editing.mainFighter:null;
  const mainChoices=savedMain!=null&&!availableMains.includes(savedMain)?[...availableMains,savedMain]:availableMains;
  const canEditPoints=!!(board&&(board.editable||board.lobby.joined)&&!board.final&&allInSeat(board.activeMatch?.eventFlags??0)===null);
  function editPoints(entry:Entry){
    setDuplicateKey('');
    setEditing(entry);
    setPlayer(entry.player);setSource(entry.source);setPoints(String(entry.mainFighter!=null?pointValue(entry.points)/BigInt(2):entry.points));setNote(entry.note);
    setMainBonus(entry.mainFighter!=null);setMainFighter(entry.mainFighter==null?'':String(entry.mainFighter));
    setError('');
    openPointForm();
  }
  function pointNameFor(name:string){
    const alias=board?.lobby.pointNames?.[name];
    return typeof alias==='string'?alias:name;
  }
  function preparePoints(match:OmayowaMatch){
    setDuplicateKey('');
    setEditing(null);setPoints('');setNote('');clearMain();
    const loser=match.winner===0?match.second:match.first;
    const winner=match.winner===0?match.first:match.second;
    setPlayer(participants.includes(loser)?loser:'');
    setSource(participants.includes(winner)?pointNameFor(winner):'');
    openPointForm();
  }

  const rows=new Map<string,{total:bigint;points:Map<string,bigint>}>();
  for(const entry of board?.entries??[]){
    const row=rows.get(entry.player)??{total:BigInt(0),points:new Map()};
    row.total+=pointValue(entry.points);
    row.points.set(entry.source,(row.points.get(entry.source)??BigInt(0))+pointValue(entry.points));
    rows.set(entry.player,row);
  }
  const ranking=[...rows].sort((a,b)=>a[1].total===b[1].total?a[0].localeCompare(b[0],'ja'):a[1].total>b[1].total?-1:1);
  const participants=[...(board?.lobby.seats??[]),...(board?.lobby.queue??[]),...(board?.lobby.spectators??[])];
  const sources=participants.map(name=>({name,value:pointNameFor(name)}));
  const titles=board?.lobby.titles??{};
  const confinement=confinementHistory(board?.matches??[]);
  const awards:Record<string,string>={};
  for(const entry of board?.entries??[]){
    if(!entry.id.startsWith('match:'))continue;
    const matchId=entry.id.split(':')[1];
    const award=`+${entry.points}${entry.source}`;
    awards[matchId]=awards[matchId]?`${awards[matchId]} · ${award}`:`${entry.player} ${award}`;
  }
  const latestMatch=board?.matches[0];
  const release=latestMatch&&board?.entries.find(entry=>entry.id==='match:'+latestMatch.id);
  const releasedStreak=release?.note.match(/の(\d+)連敗を止めた相手への加算$/);
  const escape=latestMatch&&release&&releasedStreak?{id:latestMatch.id,
    player:latestMatch.winner===0?latestMatch.first:latestMatch.second,count:Number(releasedStreak[1]),laps:confinement.escaped.get(latestMatch.id)??0,loser:release.player,points:release.points}:null;
  const canRecord=!!(board&&(board.editable||(board.activeMatch?.kind!=='bump'&&board.lobby.seat==='play'&&board.activeMatch?.first===board.lobby.seats[0]&&board.activeMatch?.second===board.lobby.seats[1])));
  const leaders=ranking.filter(([,row])=>row.total===ranking[0]?.[1].total).map(([name])=>name);


  return <main className="omayowa-page">
    <SiteNavigation current="ranking" showGuestNote={!board?.lobby.joined}/>
    <div className={id?"wrap section-stack":"wrap entry-layout"}>
      {!id?<section className="panel home-entry">
        <h1>おまよわ番付</h1>
        <p className="home-intro">スマブラのおまかせ対戦を記録して、今日の番付を作る部屋です。</p>
        <QuickGuide><ol><li>部屋を作って、友だちに招待リンクを送る。</li><li>対戦席に2人そろったら、スマブラで対戦し、勝った人を記録する。</li><li>連敗ポイントは自動で加算。最後に部屋主が今日の番付を締める。</li></ol></QuickGuide>
        <form className="home-create" onSubmit={create}>
          <label>番付名<input value={name} maxLength={40} required onChange={e=>setName(e.target.value)}/></label>
          <label>あなたの名前<input value={displayName} maxLength={20} required onChange={e=>setDisplayName(e.target.value)} placeholder="プレイヤー名"/></label>
          <button className="primary" disabled={!token||busy}>{pendingAction==='create'
            ?<span className="loading-button-content"><LoadingMark/>部屋を作成中…</span>:'部屋を作る'}</button>
        </form>
      </section>:<section className="room-bar omayowa-room-heading">
        <div className="omayowa-room-name"><small><span className="dot"/>おまよわ番付</small><h1>{board?.name??'対戦部屋'}</h1>
          {!board&&(loadError?<p role="alert">{loadError}</p>:<LoadingStatus label="番付を読み込んでいます…"/>)}
        </div>
        <div className="omayowa-room-bar">
          <label>集計日（日本時間）<input type="date" required disabled={busy||!!board?.archiveOf} value={day} onChange={e=>{
            if(e.target.value&&e.target.value!==day){setBoard(null);setEditing(null);clearMain();setError('');setDay(e.target.value);setLoadError('');}
          }}/></label>
          <div className="seat-actions">
             {board?.archiveOf
              ?<a href={'/omayowa?board='+board.archiveOf+'&day='+day}>対戦ルームへ戻る</a>
              :<button type="button" className="secondary" onClick={()=>setInviteOpen(true)}>招待する</button>}
            {board?.lobby.joined&&<button type="button" className="secondary fighter-notes-room-action" onClick={()=>setNotesOpen(true)}>対策メモ</button>}
            {board?.lobby.joined&&<button ref={commentToggle} type="button" className="secondary" aria-expanded={commentsOpen} aria-controls="tokuoma-comments"
              onClick={()=>commentsOpen?closeComments():setCommentsOpen(true)}>{commentsOpen?'コメントを閉じる':'コメント'}</button>}
          </div>
        </div>
      </section>}
      <RoomFeedback message={error||(board&&loadError)||notice} error={!!(error||(board&&loadError))} onDismiss={()=>{setError('');setNotice('');if(board)setLoadError('');}}/>
      {pendingAction&&pendingAction!=='create'
        ?<LoadingStatus floating label={pendingBoardLabels[pendingAction]??'変更を保存しています…'}/>
        :board&&revision!==appliedRevision&&!loadError&&<LoadingStatus floating label="番付に反映しています…"/>}
      {inviteOpen&&<RoomInvite title="おまよわ番付に参加" onClose={()=>setInviteOpen(false)}/>}
      {notesOpen&&<FighterNotesDialog initialFighter={null} onClose={()=>setNotesOpen(false)}/>}
      {!id&&<RecentRooms/>}
      {!id&&<FighterNotesEntry onOpen={()=>setNotesOpen(true)}/>}
      {board&&<>
        <div className="room-workspace" ref={start}>
        {!board.archiveOf&&<RoomWorkspaceTabs hostName={board.hostName??undefined} isHost={board.editable} gameRoomCode={board.gameRoomCode} gameRoomPass={board.gameRoomPass} rotation="loser" view={view} changeView={changeView}/>}
        {board.lobby.joined&&<RoomComments key={'comments-'+id} comments={board.reactions} member={board.lobby.myName}
          token={token} act={async (action,{entryId,text,card})=>!!await send({action,entry:entryId,text,card})} busy={busy} quotes={board.quotes}
          allowText={false} retention={30} open={commentsOpen} onClose={closeComments} showFlying={showFlying}
          onShowFlying={enabled=>{setShowFlying(enabled);localStorage.setItem('tokuoma-flying-comments',String(enabled));}}/>}
        {board.lobby.joined&&view!=='records'&&<SeatStatus seat={board.lobby.seat} position={board.lobby.queuePosition}
          canPlay={board.lobby.seats.length<2} busy={busy} locked={board.lobby.seat==='play'&&!!board.activeMatch} onChange={seat=>void send({action:'seat',seat})}/>}
        {view==='play'&&(!board.lobby.joined||(!board.activeMatch&&!board.final&&board.lobby.seats.length<2))&&
          <RoomGuide step={omayowaStep(board.lobby,board.editable,board.activeMatch,board.final,canRecord,()=>setInviteOpen(true),()=>changeView('lobby'))}/>}
        {!board.archiveOf&&!board.lobby.joined&&<OmayowaLobby profiles={roomProfiles.links} lobby={board.lobby} player={displayName} setPlayer={setDisplayName}
          active={!!board.activeMatch} busy={busy} send={send}/>}
        <EscapeCelebration key={'escape-'+day} escape={escape}/>
        {board.final?.invite&&<BumpChallenge day={day} final={board.final}
          canCancel={board.editable||board.lobby.myName===board.final.chicken} busy={busy} send={send}/>}
        {!!board.archives.length&&<details className="panel omayowa-disclosure" hidden={view==='lobby'}>
          <summary>保存済みの番付 <small>{board.archives.length}件</small></summary>
          <ol reversed>{[...board.archives].reverse().map(({id,day},i)=>
            <li key={id}><a href={'/omayowa?board='+id+'&day='+day}>{day} · 第{board.archives.length-i}回の結果</a></li>
          )}</ol>
        </details>}
        <section className="panel" id="omayowa-ranking" hidden={view!=='records'}><h2>{board.final?.phase==='final'?'最終リザルト':'おまよわ番付'}</h2>
          {!!ranking.length&&<button className="secondary" type="button" onClick={async ()=>{
            const lines=ranking.map(([player,row],i)=>`${i+1}. ${player} ${row.total}点（${[...row.points].filter(([,points])=>points!==BigInt(0)).map(([source,points])=>`${signedPoints(points)}${source}`).join(' ')}）`);
            try{await navigator.clipboard.writeText([day+' '+board.name,...lines].join('\n'));setNotice('番付をコピーしました。');}
            catch{setNotice('番付をコピーできませんでした。');}
          }}>この日の番付をコピー</button>}
          {ranking.length?<ol className="omayowa-ranking">{ranking.map(([player,row])=><li key={player}>
            <strong>{player}</strong><TitleBadge titles={titles} name={player}/><b>{row.total.toLocaleString('ja-JP')}点</b><small>{[...row.points].filter(([,points])=>points!==BigInt(0)).map(([source,points])=>`${signedPoints(points)}${source}`).join(' · ')}</small>
          </li>)}</ol>:<p>この日のポイント記録はまだありません。</p>}
        </section>
        <OmayowaMatches profiles={roomProfiles.links} key={'matches-'+day} showCurrent={view==='play'} showHistoryPanel={view==='records'} bumpStake={board.activeMatch?.day===day?board.final?.stake??null:null} titles={titles} closed={!!board.final} active={board.activeMatch??null} history={board.matches??[]} day={day} seats={board.lobby.seats}
          editable={!board.final&&(board.editable||board.lobby.seat==='play')} looks={board.lobby.looks??{}}
          onPoints={canEditPoints?preparePoints:undefined}
          confinement={confinement.completed} mains={board.lobby.mains} myName={board.lobby.myName}
          pointTotals={new Map(ranking.map(([player,row])=>[player,row.total]))}
          heldTotals={new Map(board.counters.map(({player,points})=>[player,pointValue(points)]))}
          awards={awards}
          canRecord={canRecord} busy={busy} send={send} onFinished={matchDay=>{
            if(matchDay!==day){setBoard(null);setEditing(null);clearMain();setDay(matchDay);}
            setNotice('対戦結果を記録しました。');
          }}/>
        {view==='play'&&board.counters.length>0&&<section className="panel" aria-label="連敗ポイント保有中">
          <div className="log-title"><h2>連敗ポイント保有中</h2><span>{board.counters.length}人</span></div>
          <ul className="omayowa-counters">{board.counters.slice(0,3).map(({player,count,points})=><li key={player}>
            <strong>{player}{confinement.current.get(player)?.laps?' · '+confinement.current.get(player)!.laps+'幽閉':''}</strong><span>{count}連敗 · {points}{pointNameFor(player)}</span>
          </li>)}</ul>
          {board.counters.length>3&&<button type="button" className="secondary" onClick={()=>changeView('records')}>全員のカウンターを見る</button>}
        </section>}
        <div className="room-workspace-group" hidden={view!=='play'}><OmayowaFinals key={day} day={day} final={board.final??null} owner={board.editable} myName={board.lobby.myName} active={!!board.activeMatch}
          busy={busy} players={participants} leaders={leaders} settlements={board.entries.filter(entry=>entry.id.startsWith('close:'))} send={send}/></div>
        <div className="room-workspace-group" hidden={view!=='lobby'}>
        {board.editable&&<OmayowaTitles titles={titles} players={participants} busy={busy} send={send}/>}
        {board.lobby.joined&&<OmayowaLobby profiles={roomProfiles.links} lobby={board.lobby} player={displayName} setPlayer={setDisplayName}
          active={!!board.activeMatch} busy={busy} send={send}/>}
        </div>
        <RoomAdmin gameRoomCode={board.gameRoomCode} gameRoomPass={board.gameRoomPass} host={board.editable} showControls={view==='lobby'} announcement={board.announcement} quotes={board.quotes} busy={busy}
          people={participants.filter(name=>name!==board.lobby.myName).map(name=>({id:name,name}))}
          send={(action,extra)=>send({action,...extra})}/>
        {board.lobby.joined&&<FlyingComments key={id} comments={board.reactions} entrances={board.entrances} showText={showFlying}/>}
        <div className="room-workspace-group" hidden={view!=='records'}>
        {!board.final&&<details className="panel omayowa-disclosure">
          <summary>連敗ポイント <small>{board.counters.length?board.counters.length+'人が保有中':'保有者なし'}</small></summary>
          <p>負け残りで相手が一周するたびに、幽閉が1つ増えます。最初の負けは通常0点、3タテかネス・登録メインでの負けは2点、両方なら4点から始まります。JV3は1億点、ネスでのJV3は10億点です。2連敗目からはその試合分も含めて、3タテかネス・登録メインでの負けは2倍、JV3は1億倍、ネスでのJV3は10億倍です。本人が勝つと、保有分にその試合の倍率をかけて、負けた相手に加算します。保有したまま通常対戦を締めると「抱え堕ち」になり、本人の番付に加算されます。</p>
          <p>通常対戦では8%で「倍々チャンス」が発生します。10連敗直後の1戦は「1ストハンデ10倍チャンス」です。両方発生した場合は、条件を満たした倍率を掛け合わせます。</p>
          <p>{allInLossesRequired}連敗した人は、番付1回につき1度「全賭けチャレンジ」を選べます。番付の持ち点と保有中の連敗ポイントをすべて賭け、勝てば相手に移り、負ければ賭けた点が{allInPenalty}倍になります。その試合の連敗ポイントやイベント倍率も通常どおり適用します。</p>
          {board.counters?.length?<ul className="omayowa-counters">{board.counters.map(({player,count,points})=><li key={player}>
            <strong>{player}{confinement.current.get(player)?.laps?' · '+confinement.current.get(player)!.laps+'幽閉':''}</strong><span>{count}連敗 · {points}{pointNameFor(player)} 保有中</span>
          </li>)}</ul>:<p>現在、保有中のポイントはありません。</p>}
        </details>}
        {canEditPoints&&<details id="omayowa-point-form" ref={pointPanel} key={day} className="panel omayowa-disclosure"><summary>{editing?'ポイントを修正':'手動でポイントを加算'}</summary><p>対戦結果から付くポイントは自動で記録されます。ここでは追加分を記録できます。</p>
          <form className="omayowa-form" onSubmit={event=>{event.preventDefault();if(!awaitingDuplicate)void add();}}>
            <fieldset className="omayowa-fields" disabled={busy}>
              <label>加算する相手<select value={player} required onChange={e=>{setPlayer(e.target.value);clearMain();}}>
                <option value="">参加者から選ぶ</option>
                {participants.map(name=><option key={name}>{name}</option>)}
                {editing&&!participants.includes(editing.player)&&<option value={editing.player}>{editing.player}（記録済み）</option>}
              </select></label>
              <label>ポイントの名前<select value={source} required onChange={e=>setSource(e.target.value)}>
                <option value="">参加者から選ぶ</option>
                {sources.map(({name,value})=><option key={name} value={value}>{value===name?name:`${name}（+${value}）`}</option>)}
                {editing&&!sources.some(item=>item.value===editing.source)&&<option value={editing.source}>{editing.source}（記録済み）</option>}
              </select></label>
              <label>基本ポイント<input ref={pointInput} type="number" inputMode="numeric" min={1} max={999} value={points} required onChange={e=>setPoints(e.target.value)} placeholder="5"/></label>
              <label>理由（任意）<input maxLength={80} value={note} onChange={e=>setNote(e.target.value)} placeholder="5連敗を止めた"/></label>
            </fieldset>
            <fieldset className="omayowa-main-bonus" disabled={busy}>
              <label className="omayowa-main-check"><input type="checkbox" checked={mainBonus}
                disabled={!mainChoices.length&&!mainBonus} onChange={e=>{
                  setMainBonus(e.target.checked);
                  setMainFighter(e.target.checked&&mainChoices.length===1?String(mainChoices[0]):'');
                }}/> メインキャラが出た（ポイント2倍）</label>
              {mainBonus?<label>出たメインキャラ<select required value={mainFighter} onChange={e=>setMainFighter(e.target.value)}>
                <option value="">ファイターを選ぶ</option>
                {mainChoices.map(id=><option value={id} key={id}>{fighters[id]}</option>)}
              </select></label>:!mainChoices.length&&<small>ポイントが付く人のメインキャラが未登録です。</small>}
              <output aria-live="polite">加算予定 {Number(points)*(mainBonus?2:1)}点</output>
            </fieldset>
            {awaitingDuplicate&&<p className="point-duplicate" role="alert">同じ内容が直前に記録されています。別の加算として残す場合は「もう1件追加」を押してください。</p>}
            <div className="omayowa-tools">
              <button className="primary" type={awaitingDuplicate?'button':'submit'} disabled={busy||(mainBonus&&(mainFighter===''||!mainChoices.includes(Number(mainFighter))))}
                onClick={awaitingDuplicate?event=>{if(event.currentTarget.form?.reportValidity())void add(true);}:undefined}>
                {editing?'修正を保存':awaitingDuplicate?'もう1件追加':'加算する'}
              </button>
              {awaitingDuplicate&&<button className="secondary" type="button" onClick={()=>{setDuplicateKey('');setPoints('');setNote('');clearMain();}}>追加しない</button>}
              {editing&&<button className="secondary" type="button" disabled={busy} onClick={()=>{
                setEditing(null);setPoints('');setNote('');clearMain();
              }}>修正をやめる</button>}
            </div>
          </form>
        </details>}
        <PointHistory key={'history-'+day} entries={board.entries} actions={canEditPoints?entry=>{
          const locked=entry.id.startsWith('all-in:')||board.matches.some(match=>{
            const challenger=allInSeat(match.eventFlags??0);
            return challenger!==null&&entry.created<=(match.created??0)&&entry.player===(challenger===0?match.first:match.second);
          });
          return locked?null:<div className="omayowa-tools">
          <button type="button" className="secondary" disabled={busy} onClick={()=>editPoints(entry)}>修正</button>
          <button type="button" className="secondary" disabled={busy}
            aria-label={`${entry.player}への+${entry.points}${entry.source}を取り消す`}
            onClick={async ()=>{
              if(await send({action:'undo',entry:entry.id})){
                if(editing?.id===entry.id){setEditing(null);setPoints('');setNote('');clearMain();}
                setNotice('記録を取り消しました。');
              }
            }}>取り消す</button>
        </div>;}:undefined}/>

        </div>
        </div>
      </>}
    </div>
  </main>;
}
