'use client';

import {useEffect,useRef,useState,type CSSProperties,type KeyboardEvent} from 'react';
import {boardSize} from '../gomoku';
import MiniGameClose,{closeMiniGameWindow} from '../mini-game-close';
import {reversiCounts,reversiLegalMoves,type ReversiGame} from '../reversi';
import type {PuzzleRaceView} from '../room-puzzle-race';
import {puzzleLevels,sudokuConflicts} from '../mini-game-rules';
import {gomokuCommentLimit,isRoomGameKind,roomGameNames,type RoomGameKind,type RoomGameView} from '../room-games';
import Bluff from './bluff';
import './room-games.css';

type Game=NonNullable<RoomGameView['game']>;
type RaceBoard=NonNullable<PuzzleRaceView['players'][number]['board']>;
type Send=(move:string,details?:Record<string,unknown>)=>Promise<boolean>;
type WindowGame={room:string;kind:RoomGameKind;token:string};

function squareLabel(cell:number,size:number,name:string){
  return (Math.floor(cell/size)+1)+'行'+(cell%size+1)+'列、'+name;
}

function moveFocus(event:KeyboardEvent<HTMLButtonElement>,index:number,size:number){
  const offset:Record<string,number>={ArrowUp:-size,ArrowDown:size,ArrowLeft:-1,ArrowRight:1};
  const delta=offset[event.key];
  if(delta===undefined)return;
  event.preventDefault();
  const next=index+delta;
  if(next<0||next>=size**2||Math.abs(delta)===1&&Math.floor(next/size)!==Math.floor(index/size))return;
  (event.currentTarget.parentElement?.children[next] as HTMLButtonElement|undefined)?.focus();
}

function Gomoku({game,member,names,busy,send}:{
  game:Extract<Game,{kind:'gomoku'}>|null;member:number;names:string[];busy:boolean;send:Send;
}){
  const [cursor,setCursor]=useState(112);
  const [confirmLeave,setConfirmLeave]=useState(false);
  const playing=game?.phase==='playing';
  const seated=game?.seats.includes(member)??false;
  const ended=game?.phase==='win'||game?.phase==='draw';
  const undo=game?.undo;
  const mine=playing&&!undo&&game.seats[game.turn-1]===member;
  const occupied=game?.board.filter(Boolean).length??0;
  const turnName=playing?names[game.seats[game.turn-1]]:null;
  const turnStone=playing?(game.turn===1?'黒':'白'):null;
  const lastMove=game?.lastMove;
  const canUndo=!!(game&&!undo&&!game.forfeit&&game.seats.length===2&&lastMove!==undefined&&
    game.board[lastMove]===game.seats.indexOf(member)+1&&seated);
  const status=undo?'待ったの確認中':game?.phase==='win'&&game.winner!==undefined
    ?names[game.winner]+'の勝ち'
    :game?.phase==='draw'?'引き分け'
    :playing?(mine?'あなたの番':seated?'相手の番':turnName+'の番')
    :game?'相手の参加を待っています':'対局に参加できます';
  const detail=undo?names[undo.requestedBy]+'が直前の一手の取り消しを申請しました。':playing?(mine?turnStone+'石を置くマスを選んでください。':turnName+'（'+turnStone+'）の手番です。')
    :game?.forfeit?'対局者が席を離れました。':!game?'同じ部屋の人と対戦できます。':null;
  return <>
    <div className="gomoku-turn-card" data-turn={mine?'mine':playing&&!undo?'other':'idle'}>
      <div role="status" aria-atomic="true">
        <strong>{status}</strong>
        {detail&&<p>{detail}</p>}
      </div>
      {playing&&!seated&&<span className="gomoku-watch-label">観戦中</span>}
    </div>
    {game&&<div className="room-game-seats">
      {(['黒','白'] as const).map((color,index)=><span key={color} data-active={playing&&!undo&&game.turn===index+1||undefined}>
        {color} <strong>{names[game.seats[index]]??'空席'}</strong>{playing&&!undo&&game.turn===index+1&&<small>手番</small>}
      </span>)}
    </div>}
    {game&&<p className="gomoku-last-move">
      {lastMove===undefined?'手数 '+occupied:occupied+'手目 · '+squareLabel(lastMove,boardSize,game.board[lastMove]===1?'黒':'白')}
    </p>}
    {undo&&seated&&<div className="room-game-actions">
      {member===undo.requestedBy
        ?<button type="button" className="secondary" disabled={busy} onClick={()=>void send('undoRespond',{requestId:undo.id,answer:'cancel'})}>申請を取り消す</button>
        :<>
          <button type="button" className="primary" disabled={busy} onClick={()=>void send('undoRespond',{requestId:undo.id,answer:'approve'})}>一手戻す</button>
          <button type="button" className="secondary" disabled={busy} onClick={()=>void send('undoRespond',{requestId:undo.id,answer:'decline'})}>このまま続ける</button>
        </>}
    </div>}
    {game?.undoResult&&<p className="gomoku-undo-result" role="status">
      {game.undoResult==='approved'?'直前の一手を戻しました。':game.undoResult==='declined'?'待ったは承諾されませんでした。':'待ったの申請を取り消しました。'}
    </p>}
    {!undo&&(!game||ended||game.phase==='waiting'&&!seated)&&<button type="button" className="primary" disabled={busy}
      onClick={()=>send('join')}>{ended?'次の対局に参加':'対局に参加'}</button>}
    {game&&<div className="gomoku-board" role="group" aria-label="五目並べの盤" data-your-turn={mine||undefined}>
      {game.board.map((stone,index)=>{
        const row=Math.floor(index/boardSize),col=index%boardSize;
        const disabled=busy||!mine||!!stone;
        return <button key={index} type="button" tabIndex={index===cursor?0:-1}
          aria-label={squareLabel(index,boardSize,stone===1?'黒':stone===2?'白':'空き')+(lastMove===index?'、直前の一手':'')} aria-disabled={disabled}
          data-edge-x={col===0?'start':col===boardSize-1?'end':undefined}
          data-edge-y={row===0?'start':row===boardSize-1?'end':undefined}
          data-star={[48,56,112,168,176].includes(index)||undefined}
          data-winning={game.line?.includes(index)||undefined}
          onFocus={()=>setCursor(index)} onKeyDown={event=>moveFocus(event,index,boardSize)}
          onClick={()=>{if(!disabled)void send('stone',{cell:index,turn:occupied,positionVersion:game.positionVersion??0});}}>
          {!!stone&&<span className="gomoku-stone" data-color={stone===1?'black':'white'} data-last={lastMove===index||undefined}/>}
        </button>;
      })}
    </div>}
    {(canUndo||seated&&!ended)&&<div className="room-game-actions">
      {canUndo&&<button type="button" className="secondary" disabled={busy}
        onClick={()=>void send('undoRequest',{positionVersion:game?.positionVersion??0})}>待ったを申請</button>}
      {seated&&!ended&&<button type="button" className="secondary" disabled={busy} onClick={()=>{
        if(playing)setConfirmLeave(true);
        else send('leave');
      }}>対局席を離れる</button>}
      {playing&&confirmLeave&&<>
        <span>離席すると相手の勝ちになります。</span>
        <button type="button" className="secondary" disabled={busy} onClick={()=>{setConfirmLeave(false);send('leave');}}>離席する</button>
        <button type="button" className="secondary" onClick={()=>setConfirmLeave(false)}>対局に戻る</button>
      </>}
    </div>}
  </>;
}

function Reversi({game,member,names,busy,send}:{
  game:ReversiGame|null;member:number;names:string[];busy:boolean;send:Send;
}){
  const [cursor,setCursor]=useState(19);
  const [confirmLeave,setConfirmLeave]=useState(false);
  const playing=game?.phase==='playing';
  const seated=game?.seats.includes(member)??false;
  const mine=playing&&game.seats[game.turn-1]===member;
  const legal=new Set(playing?reversiLegalMoves(game.board,game.turn):[]);
  const status=game?.phase==='finished'?(game.winner===undefined?'引き分け':names[game.winner]+'の勝ち')
    :playing?(mine?'あなたの番':names[game.seats[game.turn-1]]+'の番')
    :game?'相手の参加を待っています':'リバーシに参加できます';
  const counts=game?reversiCounts(game.board):null;
  return <>
    <div className="gomoku-turn-card" data-turn={mine?'mine':playing?'other':'idle'}>
      <div role="status" aria-atomic="true">
        <strong>{status}</strong>
        {game?.forfeit&&<p>対局者が席を離れました。</p>}
        {playing&&<p>{game.passed&&(game.passed===1?'黒':'白')+'は打てる手がなく、パスしました。 '}
          {mine?'印のあるマスを選んでください。':(game.turn===1?'黒':'白')+'の手番です。'}</p>}
      </div>
      {playing&&!seated&&<span className="gomoku-watch-label">観戦中</span>}
    </div>
    {game&&counts&&<div className="room-game-seats">
      {(['黒','白'] as const).map((color,index)=><span key={color} data-active={playing&&game.turn===index+1||undefined}>
        {color} <strong>{names[game.seats[index]]??'空席'}</strong> {counts[index]}枚
      </span>)}
    </div>}
    {(!game||game.phase==='finished'||game.phase==='waiting'&&!seated)&&<button type="button" className="primary" disabled={busy}
      onClick={()=>void send('join')}>{game?.phase==='finished'?'次の対局に参加':'対局に参加'}</button>}
    {game&&<div className="reversi-board" role="group" aria-label="リバーシの盤">
      {game.board.map((stone,cell)=>{
        const available=mine&&legal.has(cell);
        const disabled=busy||!available;
        return <button key={cell} type="button" tabIndex={cell===cursor?0:-1} data-available={available||undefined}
          aria-label={squareLabel(cell,8,stone===1?'黒':stone===2?'白':available?'置けるマス':'空き')+
            (game.lastMove===cell?'、直前の一手':'')}
          aria-disabled={disabled} onFocus={()=>setCursor(cell)} onKeyDown={event=>moveFocus(event,cell,8)}
          onClick={()=>{if(!disabled)void send('stone',{cell,moveCount:game.moveCount});}}>
          {!!stone&&<span className="gomoku-stone" data-color={stone===1?'black':'white'} data-last={game.lastMove===cell||undefined}/>}
        </button>;
      })}
    </div>}
    {seated&&game?.phase!=='finished'&&<div className="room-game-actions">
      <button type="button" className="secondary" disabled={busy} onClick={()=>{
        if(playing)setConfirmLeave(true);
        else void send('leave');
      }}>対局席を離れる</button>
      {playing&&confirmLeave&&<>
        <button type="button" className="secondary" disabled={busy} onClick={()=>{setConfirmLeave(false);void send('leave');}}>棄権する</button>
        <button type="button" className="secondary" onClick={()=>setConfirmLeave(false)}>続ける</button>
      </>}
    </div>}
  </>;
}

function GomokuChat({view,busy,send}:{view:RoomGameView;busy:boolean;send:Send}){
  const [draft,setDraft]=useState('');
  const log=useRef<HTMLDivElement>(null);
  const follow=useRef(true);
  const pending=useRef<{text:string;id:string}|null>(null);
  const lastId=view.gomokuComments.at(-1)?.id;
  useEffect(()=>{
    if(follow.current&&log.current)log.current.scrollTop=log.current.scrollHeight;
  },[lastId]);

  async function post(text:string,clearDraft=false){
    const trimmed=text.trim();
    if(busy||!trimmed)return;
    const entry=pending.current?.text===trimmed?pending.current:{text:trimmed,id:crypto.randomUUID()};
    pending.current=entry;
    if(await send('comment',{text:trimmed,entryId:entry.id})){
      pending.current=null;
      if(clearDraft)setDraft(current=>current===text?'':current);
    }
  }

  return <section className="gomoku-chat" id="gomoku-chat" aria-labelledby="gomoku-chat-title">
    <h2 id="gomoku-chat-title">対局コメント</h2>
    <div ref={log} className="gomoku-chat-log" role="log" aria-label="対局のコメント" tabIndex={0} onScroll={event=>{
      const list=event.currentTarget;
      follow.current=list.scrollHeight-list.scrollTop-list.clientHeight<40;
    }}>
      {view.gomokuComments.length===0&&<p>対局を見ながら、コメントや拍手を送れます。</p>}
      {view.gomokuComments.map(comment=><p key={comment.member+':'+comment.id}>
        <strong>{view.names[comment.member]??'参加者'}</strong> {comment.text}
      </p>)}
    </div>
    <div className="gomoku-cheers" role="group" aria-label="応援">
      {['👏 拍手','いい手！','ナイス対局！'].map(text=><button key={text} type="button" className="secondary"
        disabled={busy} onClick={()=>void post(text)}>{text}</button>)}
    </div>
    <form className="gomoku-chat-form" onSubmit={event=>{event.preventDefault();void post(draft,true);}}>
      <input aria-label="対局コメントを書く" placeholder="コメントを書く" value={draft} maxLength={gomokuCommentLimit}
        onChange={event=>setDraft(event.currentTarget.value)}/>
      <button type="submit" className="secondary" disabled={busy||!draft.trim()}>送信</button>
    </form>
  </section>;
}

function Mines({game,busy,send}:{game:Extract<RaceBoard,{kind:'mines'}>;busy:boolean;send:Send}){
  const [flagMode,setFlagMode]=useState(false);
  const [cursor,setCursor]=useState(0);
  const flags=new Set(game.flags);
  function flag(index:number){
    if(!busy&&game.cells[index]===null)send('flag',{cell:index,flagged:!flags.has(index)});
  }
  return <>
    <p className="puzzle-race-board-status">旗 {flags.size} / {game.count}</p>
    <div className="room-game-actions" role="group" aria-label="マスの操作">
      <button type="button" className="secondary" aria-pressed={!flagMode} onClick={()=>setFlagMode(false)}>マスを開く</button>
      <button type="button" className="secondary" aria-pressed={flagMode} onClick={()=>setFlagMode(true)}>旗を付ける・外す</button>
    </div>
    <div className="mine-board-scroll" tabIndex={game.size>8?0:undefined} aria-label={game.size>8?'盤面を横にスクロールできます':undefined}>
      <div className="mini-board mini-mines room-game-mineboard" role="group" aria-label="マインスイーパーの盤"
        style={{'--mine-columns':game.size} as CSSProperties}>
        {game.cells.map((cell,index)=>{
          const flagged=flags.has(index);
          const disabled=busy||cell!==null||!flagMode&&flagged;
          return <button key={index} type="button" tabIndex={index===cursor?0:-1} aria-disabled={disabled}
            aria-label={squareLabel(index,game.size,cell==='mine'?'地雷':flagged?'旗':cell===null?'未開封':String(cell))}
            data-open={typeof cell==='number'||undefined} data-hit={game.hit===index||undefined} data-flag={flagged||undefined}
            onFocus={()=>setCursor(index)} onKeyDown={event=>moveFocus(event,index,game.size)}
            onContextMenu={event=>{event.preventDefault();flag(index);}} onClick={()=>{
              if(disabled)return;
              if(flagMode)flag(index);
              else send('reveal',{cell:index});
            }}>{cell==='mine'?'✹':flagged?'⚑':cell||''}</button>;
        })}
      </div>
    </div>
  </>;
}

function Sudoku({game,busy,send}:{game:Extract<RaceBoard,{kind:'sudoku'}>;busy:boolean;send:Send}){
  const [selected,setSelected]=useState<number|null>(null);
  const conflicts=sudokuConflicts(game.digits);
  const disabled=selected===null||!!game.clues[selected]||busy;
  function fill(value:number){
    if(disabled||selected===null||game.digits[selected]===value)return;
    send('digit',{cell:selected,value,previous:game.digits[selected]});
  }
  return <>
    <p className="puzzle-race-board-status" role="status">{conflicts.size?'数字が重複しています。':'残り '+game.digits.filter(n=>!n).length+' マス'}</p>
    <div className="mini-board mini-sudoku" role="group" aria-label="数独の盤" onKeyDown={event=>{
      if(/^[1-9]$/.test(event.key)){event.preventDefault();fill(Number(event.key));}
      if(event.key==='Backspace'||event.key==='Delete'){event.preventDefault();fill(0);}
    }}>
      {game.digits.map((digit,index)=><button key={index} type="button" tabIndex={index===(selected??0)?0:-1}
        aria-label={squareLabel(index,9,(digit||'空き')+(game.clues[index]?'、固定':''))}
        aria-pressed={selected===index} data-given={!!game.clues[index]||undefined} data-conflict={conflicts.has(index)||undefined}
        onFocus={()=>setSelected(index)} onClick={()=>setSelected(index)} onKeyDown={event=>moveFocus(event,index,9)}>{digit||''}</button>)}
    </div>
    <div className="mini-keypad" role="group" aria-label="数字を入力">
      {Array.from({length:9},(_,i)=><button key={i} type="button" className="secondary" disabled={disabled} onClick={()=>fill(i+1)}>{i+1}</button>)}
      <button type="button" className="secondary" disabled={disabled} onClick={()=>fill(0)}>消す</button>
    </div>
  </>;
}

function raceTime(milliseconds:number){
  const tenths=Math.floor(Math.max(0,milliseconds)/100);
  return Math.floor(tenths/600)+':'+String(Math.floor(tenths/10)%60).padStart(2,'0')+'.'+tenths%10;
}

function RacePreview({board}:{board:RaceBoard}){
  const cells=board.kind==='mines'?board.cells:board.digits;
  const size=board.kind==='mines'?board.size:9;
  return <div className="puzzle-race-preview" aria-hidden="true" style={{'--race-columns':size} as CSSProperties}>
    {cells.map((cell,index)=>{
      const given=board.kind==='sudoku'&&!!board.clues[index];
      const open=board.kind==='mines'?cell!==null:!!cell;
      return <span key={index} data-open={open||undefined} data-given={given||undefined}
        data-mine={cell==='mine'||undefined}>{board.detail?(cell==='mine'?'✹':cell||''):''}</span>;
    })}
  </div>;
}

function PuzzleRace({race,kind,member,names,busy,send}:{
  race:PuzzleRaceView|null;kind:'mines'|'sudoku';member:number;names:string[];busy:boolean;send:Send;
}){
  const [level,setLevel]=useState<typeof puzzleLevels[number]['id']>('normal');
  const [time,setTime]=useState(0);
  const raceTimestamp=race?.serverNow;
  useEffect(()=>{
    if(raceTimestamp===undefined)return;
    const received=performance.now();
    setTime(raceTimestamp);
    const timer=window.setInterval(()=>setTime(raceTimestamp+performance.now()-received),100);
    return ()=>window.clearInterval(timer);
  },[raceTimestamp]);
  const mine=race?.players.find(player=>player.member===member);
  const players=mine?[mine,...race!.players.filter(player=>player!==mine)]:race?.players??[];
  const start=race?.startsAt??null;
  const waiting=start===null;
  const now=time||race?.serverNow||0;
  const seconds=waiting?0:Math.ceil(Math.max(0,start-now)/1000);
  const [confirmLeave,setConfirmLeave]=useState(false);
  const status=!race?'部屋の人とクリアタイムを競います。'
    :waiting?(mine?'相手の参加を待っています。':'参加すると対戦が始まります。')
    :seconds>0?'スタートまで '+seconds+' 秒'
    :race.complete?(race.winners.length>1?'同タイムで引き分け':race.winners.length===1
      ?(race.winners[0]===member?'あなたの勝ち！':names[race.winners[0]]+'の勝ち！'):'今回は両者クリアならず')
    :mine?'タイム対戦中':'観戦中';
  return <section aria-label="タイム対戦">
    <p className="room-game-status" role="status">{status}</p>
    {(!race||race.complete||waiting&&!mine)&&<div className="room-game-actions">
      {(!race||race.complete)&&<label>難易度 <select value={level} onChange={event=>{
        const chosen=puzzleLevels.find(item=>item.id===event.target.value);
        if(chosen)setLevel(chosen.id);
      }}>{puzzleLevels.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</select></label>}
      <button className="primary" type="button" disabled={busy} onClick={()=>void send('raceJoin',{level})}>
        {race?.complete?'次のレースを作る':race?'参加してスタート':'レースを作る'}
      </button>
    </div>}
    {race&&<p className="puzzle-race-board-status">{puzzleLevels.find(item=>item.id===race.level)?.label}</p>}
    {!!players.length&&<div className="puzzle-race-columns">
      {players.map(player=>{
        const own=player.member===member;
        const board=player.board;
        const elapsed=start===null?0:(player.finishedAt??now)-start;
        const progress=board?.kind==='mines'?board.cells.filter(cell=>cell!==null&&cell!=='mine').length+'マスを開いた'
          :board?.kind==='sudoku'?board.digits.filter((digit,index)=>digit&&!board.clues[index]).length+'マス入力':null;
        return <section className="puzzle-race-player" key={player.member} data-own={own||undefined} aria-label={own?'あなたの盤面':names[player.member]+'の盤面'}>
          <div className="puzzle-race-player-heading">
            <h2>{own?'あなた':names[player.member]}</h2>
            <span className="puzzle-race-timer" aria-label={'タイム '+raceTime(elapsed)}>{raceTime(elapsed)}</span>
          </div>
          <p className="puzzle-race-board-status">{player.finish==='solved'?'クリア！':player.finish==='mine'?'地雷を踏みました':player.finish==='forfeit'?'棄権':progress}</p>
          {board&&(own&&!player.finish&&board.kind===kind
            ?board.kind==='mines'?<Mines game={board} busy={busy} send={send}/>:<Sudoku game={board} busy={busy} send={send}/>
            :<RacePreview board={board}/>)}
        </section>;
      })}
    </div>}
    {mine&&!mine.finish&&<div className="room-game-actions">
      <button type="button" className="secondary" disabled={busy} onClick={()=>{
        if(waiting)void send('raceLeave');
        else setConfirmLeave(true);
      }}>{waiting?'参加待ちをやめる':'レースを棄権する'}</button>
      {!waiting&&confirmLeave&&<>
        <button type="button" className="secondary" disabled={busy} onClick={()=>{setConfirmLeave(false);void send('raceLeave');}}>棄権する</button>
        <button type="button" className="secondary" onClick={()=>setConfirmLeave(false)}>そのまま続ける</button>
      </>}
    </div>}
  </section>;
}

export default function RoomGamesWindow(){
  const [config,setConfig]=useState<WindowGame|null>(null);
  const [view,setView]=useState<RoomGameView|null>(null);
  const [roomHref,setRoomHref]=useState('/');
  const [notice,setNotice]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const request=useRef({mutations:0,writing:false,refresh:()=>{}});
  useEffect(()=>{
    const query=new URLSearchParams(location.search);
    const room=query.get('room'),kind=query.get('game');
    if(!room||!/^[a-f0-9]{24}$/.test(room)||!isRoomGameKind(kind)){
      setNotice('対戦部屋のミニゲームから開いてください。');
      return;
    }
    setRoomHref('/?room='+room);
    document.title=roomGameNames[kind]+'｜特おま DRAFT ROOM';
    const readToken=()=>{
      try{
        const token=localStorage.getItem('tokuoma-player');
        if(token)setConfig(previous=>previous?.token===token?previous:{room,kind,token});
        else setNotice('対戦部屋に参加してから遊べます。');
      }catch{setNotice('先に対戦部屋を開いてください。');}
    };
    readToken();
    window.addEventListener('storage',readToken);
    window.addEventListener('focus',readToken);
    return ()=>{
      window.removeEventListener('storage',readToken);
      window.removeEventListener('focus',readToken);
    };
  },[]);
  useEffect(()=>{
    if(!config)return;
    const controller=new AbortController();
    const state=request.current;
    let revision:string|null=null;
    let timer:number|undefined;
    let polling=false;
    async function poll(){
      if(polling||state.writing||controller.signal.aborted)return;
      window.clearTimeout(timer);
      polling=true;
      const current=state.mutations;
      try{
        const headers:Record<string,string>={'X-Player-Token':config!.token};
        if(revision!==null)headers['X-Room-Revision']=revision;
        const result=await fetch('/api/room?id='+config!.room+'&game='+config!.kind,{headers,signal:controller.signal});
        if(result.status===304)return;
        const data=await result.json();
        if(controller.signal.aborted||current!==state.mutations)return;
        if(!result.ok){
          revision=null;
          setNotice(data.error??'盤面が読み込めませんでした。');
          if(result.status===403||result.status===404)setView(null);
          return;
        }
        const game=(data as RoomGameView).game;
        const counting=(game?.kind==='mines'||game?.kind==='sudoku')&&game.startsAt!==null&&game.serverNow<game.startsAt;
        revision=counting?null:result.headers.get('X-Room-Revision');
        setView(data as RoomGameView);
        setNotice('');
      }catch{
        if(!controller.signal.aborted&&current===state.mutations){
          revision=null;
          setNotice('再接続しています…');
        }
      }finally{
        polling=false;
        if(!controller.signal.aborted)timer=window.setTimeout(poll,document.hidden?6000:900);
      }
    }
    state.refresh=()=>{revision=null;void poll();};
    function resume(){if(!document.hidden)void poll();}
    void poll();
    document.addEventListener('visibilitychange',resume);
    return ()=>{
      state.refresh=()=>{};
      controller.abort();
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange',resume);
    };
  },[config]);
  async function send(move:string,details:Record<string,unknown>={}){
    const state=request.current;
    if(!config||!view||state.writing)return false;
    state.writing=true;
    state.mutations++;
    setBusy(true);
    setError('');
    try{
      const response=await fetch('/api/room',{method:'POST',signal:AbortSignal.timeout(8000),
        headers:{'Content-Type':'application/json','X-Player-Token':config.token},
        body:JSON.stringify({action:'roomGame',id:config.room,game:config.kind,gameId:view.game?.id??null,move,...details})});
      const data=await response.json();
      if(!response.ok){setError(data.error??'操作を保存できませんでした。');return false;}
      setView(data as RoomGameView);
      setNotice('');
      return true;
    }catch{
      setError('通信が途切れました。盤面を確認してください。');
      return false;
    }
    finally{
      state.writing=false;
      state.mutations++;
      setBusy(false);
      state.refresh();
    }
  }
  const game=view?.game??null;
  const kind=config?.kind;
  return <main className="room-game-window" data-game={kind}>
    <div className="room-game-heading">
      <h1>{kind?roomGameNames[kind]:'部屋のミニゲーム'}</h1>
      <div className="room-game-heading-actions">
        {kind==='gomoku'&&view&&<a className="secondary gomoku-chat-jump" href="#gomoku-chat">コメント</a>}
        <MiniGameClose label="ミニゲームを閉じる" onClose={()=>closeMiniGameWindow(roomHref)}/>
      </div>
    </div>
    {notice&&<p role="status" className="room-game-message">{notice}</p>}
    {!view&&!notice&&<p role="status">盤面を読み込んでいます…</p>}
    {error&&<p role="alert" className="room-game-message room-game-error">{error}</p>}
    {view&&<>
      {kind==='gomoku'&&<div className="gomoku-window-layout">
        <section className="gomoku-window-match" aria-label="対局">
          <Gomoku key={game?.id??'waiting'} game={game?.kind==='gomoku'?game:null} member={view.member}
            names={view.names} busy={busy} send={send}/>
        </section>
        <GomokuChat view={view} busy={busy} send={send}/>
      </div>}
      {kind==='reversi'&&<Reversi key={game?.id??kind} game={game?.kind==='reversi'?game:null}
        member={view.member} names={view.names} busy={busy} send={send}/>}
      {kind==='bluff'&&<Bluff key={game?.kind==='bluff'?game.id+':'+game.results.length:'waiting'}
        game={game?.kind==='bluff'?game:null} member={view.member} names={view.names} busy={busy} send={send}/>}
      {(kind==='mines'||kind==='sudoku')&&<PuzzleRace key={game?.id??kind}
        race={game?.kind==='mines'||game?.kind==='sudoku'?game:null} kind={kind} member={view.member} names={view.names} busy={busy} send={send}/>}

    </>}
  </main>;
}
