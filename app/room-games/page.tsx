'use client';

import {useEffect,useRef,useState,type CSSProperties,type KeyboardEvent} from 'react';
import {boardSize} from '../gomoku';
import {puzzleLevels,sudokuConflicts} from '../mini-game-rules';
import {isRoomGameKind,roomGameNames,type RoomGameKind,type RoomGameView} from '../room-games';
import './room-games.css';

type Game=NonNullable<RoomGameView['game']>;
type Send=(move:string,details?:Record<string,unknown>)=>void;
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
  const mine=playing&&game.seats[game.turn-1]===member;
  const occupied=game?.board.filter(Boolean).length??0;
  const status=game?.phase==='win'&&game.winner!==undefined
    ?names[game.winner]+'の勝ち'+(game.forfeit?'（対局席を離れたため）':'')
    :game?.phase==='draw'?'引き分け'
    :playing?(mine?'あなたの番':names[game.seats[game.turn-1]]+'の番')
    :game?'相手の参加を待っています':'対局席に入ると、同じ部屋の人と対戦できます。';
  return <>
    <p className="room-game-status" role="status">{status}</p>
    {game&&<div className="room-game-seats">
      <span>黒 <strong>{names[game.seats[0]]??'空席'}</strong></span>
      <span>白 <strong>{names[game.seats[1]]??'空席'}</strong></span>
    </div>}
    {(!game||ended||game.phase==='waiting'&&!seated)&&<button type="button" className="primary" disabled={busy}
      onClick={()=>send('join')}>{ended?'次の対局に参加':'対局に参加'}</button>}
    {game&&<div className="gomoku-board" role="group" aria-label="五目並べの盤">
      {game.board.map((stone,index)=>{
        const row=Math.floor(index/boardSize),col=index%boardSize;
        const disabled=busy||!mine||!!stone;
        return <button key={index} type="button" tabIndex={index===cursor?0:-1}
          aria-label={squareLabel(index,boardSize,stone===1?'黒':stone===2?'白':'空き')} aria-disabled={disabled}
          data-edge-x={col===0?'start':col===boardSize-1?'end':undefined}
          data-edge-y={row===0?'start':row===boardSize-1?'end':undefined}
          data-star={[48,56,112,168,176].includes(index)||undefined}
          data-winning={game.line?.includes(index)||undefined}
          onFocus={()=>setCursor(index)} onKeyDown={event=>moveFocus(event,index,boardSize)}
          onClick={()=>{if(!disabled)send('stone',{cell:index,turn:occupied});}}>
          {!!stone&&<span className="gomoku-stone" data-color={stone===1?'black':'white'}/>}
        </button>;
      })}
    </div>}
    {seated&&!ended&&<div className="room-game-actions">
      <button type="button" className="secondary" disabled={busy} onClick={()=>{
        if(playing)setConfirmLeave(true);
        else send('leave');
      }}>対局席を離れる</button>
      {playing&&confirmLeave&&<>
        <span>離席すると相手の勝ちになります。</span>
        <button type="button" className="secondary" disabled={busy} onClick={()=>{setConfirmLeave(false);send('leave');}}>離席する</button>
        <button type="button" className="secondary" onClick={()=>setConfirmLeave(false)}>対局に戻る</button>
      </>}
    </div>}
  </>;
}

function Mines({game,busy,send}:{game:Extract<Game,{kind:'mines'}>;busy:boolean;send:Send}){
  const [flagMode,setFlagMode]=useState(false);
  const [cursor,setCursor]=useState(0);
  const ended=game.phase!=='playing';
  const flags=new Set(game.flags);
  function flag(index:number){
    if(!busy&&!ended&&game.cells[index]===null)send('flag',{cell:index,flagged:!flags.has(index)});
  }
  return <>
    <p className="room-game-status" role="status">{game.phase==='win'?'クリア！':game.phase==='lost'?'地雷を踏みました。':'旗 '+flags.size+' / '+game.count}</p>
    {!ended&&<div className="room-game-actions" role="group" aria-label="マスの操作">
      <button type="button" className="secondary" aria-pressed={!flagMode} onClick={()=>setFlagMode(false)}>マスを開く</button>
      <button type="button" className="secondary" aria-pressed={flagMode} onClick={()=>setFlagMode(true)}>旗を付ける・外す</button>
    </div>}
    <div className="mine-board-scroll" tabIndex={game.size>8?0:undefined} aria-label={game.size>8?'盤面を横にスクロールできます':undefined}>
      <div className="mini-board mini-mines room-game-mineboard" role="group" aria-label="マインスイーパーの盤"
        style={{'--mine-columns':game.size} as CSSProperties}>
        {game.cells.map((cell,index)=>{
          const flagged=flags.has(index);
          const disabled=ended||busy||cell!==null||!flagMode&&flagged;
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

function Sudoku({game,busy,send}:{game:Extract<Game,{kind:'sudoku'}>;busy:boolean;send:Send}){
  const [selected,setSelected]=useState<number|null>(null);
  const conflicts=sudokuConflicts(game.board);
  const disabled=selected===null||!!game.clues[selected]||game.phase==='win'||busy;
  function fill(value:number){
    if(disabled||selected===null||game.board[selected]===value)return;
    send('digit',{cell:selected,value,previous:game.board[selected]});
  }
  return <>
    <p className="room-game-status" role="status">{game.phase==='win'?'クリア！':conflicts.size?'数字が重複しています。':'残り '+game.board.filter(n=>!n).length+' マス'}</p>
    <div className="mini-board mini-sudoku" role="group" aria-label="数独の盤" onKeyDown={event=>{
      if(/^[1-9]$/.test(event.key)){event.preventDefault();fill(Number(event.key));}
      if(event.key==='Backspace'||event.key==='Delete'){event.preventDefault();fill(0);}
    }}>
      {game.board.map((digit,index)=><button key={index} type="button" tabIndex={index===(selected??0)?0:-1}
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

export default function RoomGamesWindow(){
  const [config,setConfig]=useState<WindowGame|null>(null);
  const [view,setView]=useState<RoomGameView|null>(null);
  const [roomHref,setRoomHref]=useState('/');
  const [notice,setNotice]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [level,setLevel]=useState<typeof puzzleLevels[number]['id']>('normal');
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
        revision=result.headers.get('X-Room-Revision');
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
    if(!config||!view||state.writing)return;
    state.writing=true;
    state.mutations++;
    setBusy(true);
    setError('');
    try{
      const response=await fetch('/api/room',{method:'POST',signal:AbortSignal.timeout(8000),
        headers:{'Content-Type':'application/json','X-Player-Token':config.token},
        body:JSON.stringify({action:'roomGame',id:config.room,game:config.kind,gameId:view.game?.id??null,move,...details})});
      const data=await response.json();
      if(!response.ok){setError(data.error??'操作を保存できませんでした。');return;}
      setView(data as RoomGameView);
      setNotice('');
    }catch{setError('通信が途切れました。盤面を確認してください。');}
    finally{
      state.writing=false;
      state.mutations++;
      setBusy(false);
      state.refresh();
    }
  }
  const game=view?.game??null;
  const kind=config?.kind;
  return <main className="room-game-window">
    <div className="room-game-heading">
      <h1>{kind?roomGameNames[kind]:'部屋のミニゲーム'}</h1>
      <a className="secondary" href={roomHref} target="_blank" rel="noopener">対戦部屋を開く</a>
    </div>
    {notice&&<p role="status" className="room-game-message">{notice}</p>}
    {!view&&!notice&&<p role="status">盤面を読み込んでいます…</p>}
    {error&&<p role="alert" className="room-game-message room-game-error">{error}</p>}
    {view&&<>
      {kind==='gomoku'&&<Gomoku key={game?.id??'waiting'} game={game?.kind==='gomoku'?game:null} member={view.member}
        names={view.names} busy={busy} send={send}/>}
      {game?.kind==='mines'&&<Mines key={game.id} game={game} busy={busy} send={send}/>}
      {game?.kind==='sudoku'&&<Sudoku key={game.id} game={game} busy={busy} send={send}/>}
      {kind!=='gomoku'&&(!game||game.phase!=='playing')&&<div className="room-game-actions">
        <label>難易度 <select value={level} onChange={event=>{
          const chosen=puzzleLevels.find(item=>item.id===event.target.value);
          if(chosen)setLevel(chosen.id);
        }}>{puzzleLevels.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
        <button className="primary" type="button" disabled={busy} onClick={()=>send('start',{level})}>
          {kind==='mines'?'新しい盤を始める':'新しい問題を始める'}
        </button>
      </div>}
    </>}
  </main>;
}
