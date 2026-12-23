'use client';

import {useEffect,useRef,useState,type KeyboardEvent} from 'react';
import MiniGameClose from './mini-game-close';
import {useMiniGameTitleResult} from './mini-game-title-sync';
import {boardArea,boardSize,computerMove,winningLine,type Difficulty,type Stone} from './gomoku';

type Mode='cpu'|'local';
type Move={position:number;stone:Stone};
const center=Math.floor(boardArea/2);
const color=(stone:Stone)=>stone===1?'黒':'白';
const starPoints=new Set([48,52,56,108,112,116,168,172,176]);

export default function GomokuDialog({open,onClose,returnLabel}:{
  open:boolean;onClose:()=>void;returnLabel:string;
}){
  const dialog=useRef<HTMLDialogElement>(null);
  const cells=useRef<(HTMLButtonElement|null)[]>([]);
  const [mode,setMode]=useState<Mode>('cpu');
  const [difficulty,setDifficulty]=useState<Difficulty>('standard');
  const [gameRound,setGameRound]=useState(0);
  const [undone,setUndone]=useState(false);
  const [moves,setMoves]=useState<Move[]>([]);
  const [cursor,setCursor]=useState(center);
  const [confirmReset,setConfirmReset]=useState(false);
  const board=Array<number>(boardArea).fill(0);
  for(const move of moves)board[move.position]=move.stone;
  const last=moves.at(-1);
  const winning=last?winningLine(board,last.position,last.stone):[];
  const full=moves.length===boardArea;
  const ended=winning.length>0||full;
  const turn:Stone=moves.length%2===0?1:2;
  useMiniGameTitleResult(ended?{game:'gomoku',mode:mode==='local'?'local':difficulty,
    outcome:!winning.length?'draw':mode==='local'?'local':last?.stone===1?'win':'loss',moves:moves.length,undone}:null,gameRound);
  const thinking=!ended&&mode==='cpu'&&turn===2;

  useEffect(()=>{
    const element=dialog.current;
    if(open&&element&&!element.open)element.showModal();
  },[open]);

  useEffect(()=>{
    if(!open||!thinking||confirmReset)return;
    const timer=window.setTimeout(()=>{
      const current=Array<number>(boardArea).fill(0);
      for(const move of moves)current[move.position]=move.stone;
      const position=computerMove(current,difficulty);
      if(position!==null)setMoves(previous=>previous===moves?[...previous,{position,stone:2}]:previous);
    },260);
    return ()=>window.clearTimeout(timer);
  },[open,thinking,moves,difficulty,confirmReset]);

  function place(position:number){
    if(ended||thinking||board[position]!==0)return;
    setMoves(current=>current===moves?[...current,{position,stone:turn}]:current);
    setConfirmReset(false);
  }

  function reset(nextMode:Mode){
    setGameRound(round=>round+1);setUndone(false);
    setMoves([]);setCursor(center);setMode(nextMode);setConfirmReset(false);
  }

  function undo(){
    setUndone(true);
    setMoves(current=>current.slice(0,-(mode==='cpu'&&current.at(-1)?.stone===2?2:1)));
    setConfirmReset(false);
  }

  function moveCursor(event:KeyboardEvent,position:number){
    const offsets:Record<string,number>={ArrowUp:-boardSize,ArrowDown:boardSize,ArrowLeft:-1,ArrowRight:1};
    const offset=offsets[event.key];
    if(offset===undefined)return;
    event.preventDefault();
    const next=position+offset;
    if(next<0||next>=boardArea)return;
    if(Math.abs(offset)===1&&Math.floor(next/boardSize)!==Math.floor(position/boardSize))return;
    setCursor(next);
    cells.current[next]?.focus();
  }

  const status=winning.length&&last?color(last.stone)+'の勝ち！':full?'引き分け':thinking?'CPUが考えています…':color(turn)+'の番';
  return <dialog ref={dialog} className="room-invite gomoku-dialog" aria-labelledby="gomoku-title" onClose={onClose}>
    <header>
      <h2 id="gomoku-title">五目並べ</h2>
      <MiniGameClose label={returnLabel} autoFocus onClose={()=>dialog.current?.close()}/>
    </header>
    <div className="gomoku-controls">
      <label>対戦相手<select value={mode} disabled={moves.length>0&&!ended} onChange={event=>reset(event.target.value as Mode)}>
        <option value="cpu">CPU</option><option value="local">同じ端末の2人</option>
      </select></label>
      {mode==='cpu'&&<label>強さ<select value={difficulty} disabled={moves.length>0&&!ended}
        onChange={event=>{reset(mode);setDifficulty(event.target.value as Difficulty);}}>
        <option value="relaxed">ゆるめ</option><option value="standard">ふつう</option>
      </select></label>}
    </div>
    <div className="gomoku-turn"><strong role="status">{status}</strong></div>
    <p className="gomoku-last-move" role="status" aria-atomic="true">
      {last
        ? <><strong>直前の一手</strong><span>{Math.floor(last.position/boardSize)+1}行{last.position%boardSize+1}列、{color(last.stone)} · {moves.length}手目</span></>
        : <span>0手</span>}
    </p>
    <div className="gomoku-board" role="group" aria-label="15路の五目並べ盤">
      {board.map((stone,index)=>{
        const row=Math.floor(index/boardSize),col=index%boardSize;
        const isLastMove=last?.position===index;
        return <button key={index} type="button" ref={node=>{cells.current[index]=node;}} tabIndex={index===cursor?0:-1}
          aria-label={`${row+1}行${col+1}列、${stone?color(stone as Stone):'空き'}${isLastMove?'、直前の一手':''}`}
          data-last-move={isLastMove||undefined}
          aria-disabled={ended||thinking||stone!==0} data-star={starPoints.has(index)||undefined}
          data-edge-y={row===0?'start':row===boardSize-1?'end':undefined}
          data-edge-x={col===0?'start':col===boardSize-1?'end':undefined}
          data-winning={winning.includes(index)||undefined}
          onFocus={()=>setCursor(index)} onKeyDown={event=>moveCursor(event,index)} onClick={()=>place(index)}>
          {!!stone&&<span className="gomoku-stone" data-color={stone===1?'black':'white'} data-last={isLastMove||undefined}/>}
        </button>;
      })}
    </div>
    <div className="gomoku-buttons">
      <button type="button" className="secondary" disabled={!moves.length} onClick={undo}>待った</button>
      <button type="button" className="secondary" disabled={!moves.length} onClick={()=>{
        if(ended)reset(mode);else setConfirmReset(value=>!value);
      }}>新しい対局</button>
    </div>
    {confirmReset&&<div className="gomoku-reset">
      <span>今の対局をやり直しますか？</span>
      <button type="button" className="secondary" onClick={()=>setConfirmReset(false)}>続ける</button>
      <button type="button" className="primary" onClick={()=>reset(mode)}>やり直す</button>
    </div>}
    <small className="gomoku-help">縦・横・斜めに5つ以上で勝ち。黒から始めます。</small>
  </dialog>;
}
