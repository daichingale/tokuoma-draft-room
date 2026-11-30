'use client';

import {useState,type CSSProperties,type ReactNode} from 'react';
import {neighbors,placeMines,revealCells,sudokuConflicts} from './mini-game-rules';
import {useMiniGameTitleResult} from './mini-game-title-sync';
import {generateSudoku} from './sudoku-generator';
import {formatPuzzleTime,usePuzzleTimer} from './puzzle-timer';

const levels=[
  {id:'normal',label:'ノーマル',size:8,mines:10,clues:42},
  {id:'hard',label:'ハード',size:12,mines:25,clues:32},
  {id:'ultra',label:'ウルトラハード',size:16,mines:55,clues:25},
] as const;
type Level=typeof levels[number];

function Puzzle({kind,children}:{kind:'mines'|'sudoku';children:(level:Level,key:number)=>ReactNode}){
  const [level,setLevel]=useState<Level>(levels[0]);
  const [serial,setSerial]=useState(0);
  return <>
    <div className="mini-buttons puzzle-settings">
      <label>難易度<select value={level.id} onChange={event=>{
        setLevel(levels.find(item=>item.id===event.target.value)??levels[0]);setSerial(n=>n+1);
      }}>{levels.map(item=><option key={item.id} value={item.id}>
        {item.label}{kind==='mines'?' · '+item.size+'×'+item.size:''}
      </option>)}</select></label>
      <button type="button" className="secondary" onClick={()=>setSerial(n=>n+1)}>{kind==='mines'?'新しい盤':'新しい問題'}</button>
    </div>
    {children(level,serial)}
  </>;
}

function TimeBar({time,best,children}:{time:number;best:number|null;children:ReactNode}){
  return <div className="puzzle-score">
    <strong role="status">{children}</strong>
    <span>タイム <b>{formatPuzzleTime(time)}</b></span>
    <span>ベスト <b>{best===null?'—':formatPuzzleTime(best)}</b></span>
  </div>;
}

export function Mines({open}:{open:boolean}){
  return <Puzzle kind="mines">{(level,key)=><MineBoard key={key} level={level} open={open}/>}</Puzzle>;
}

function MineBoard({open,level}:{open:boolean;level:Level}){
  const {size,mines:mineCount}=level;
  const [mines,setMines]=useState<Set<number>|null>(null);
  const [revealed,setRevealed]=useState(new Set<number>());
  const [flags,setFlags]=useState(new Set<number>());
  const [usedFlag,setUsedFlag]=useState(false);
  const [flagMode,setFlagMode]=useState(false);
  const [hit,setHit]=useState<number|null>(null);
  const win=revealed.size===size**2-mineCount;
  const ended=win||hit!==null;
  const {display,best,finishedTime}=usePuzzleTimer(open,mines!==null,ended,win,'tokuoma-mines-best-'+level.id);
  useMiniGameTitleResult(finishedTime===null?null:{game:'mines',level:level.id,time:finishedTime,flagless:!usedFlag});

  function flag(cell:number){
    if(ended||revealed.has(cell))return;
    const next=new Set(flags);
    if(next.has(cell))next.delete(cell);
    else if(next.size<mineCount){next.add(cell);setUsedFlag(true);}
    setFlags(next);
  }
  function play(cell:number){
    if(ended||revealed.has(cell))return;
    if(flagMode){flag(cell);return;}
    if(flags.has(cell))return;
    const field=mines??placeMines(cell,size,mineCount);
    if(!mines)setMines(field);
    if(field.has(cell)){setHit(cell);return;}
    setRevealed(revealCells(cell,field,revealed,flags,size));
  }
  return <div className="mine-game" data-mode={flagMode?'flag':'open'}>
    <TimeBar time={display} best={best}>{win?'クリア！':hit!==null?'地雷を踏みました':'旗 '+flags.size+' / '+mineCount}</TimeBar>
    <div className="mine-mode" role="group" aria-label="マスの操作モード">
      <button type="button" className="secondary" aria-pressed={!flagMode} onClick={()=>setFlagMode(false)}>
        <span aria-hidden="true">◇ </span>マスを開く
      </button>
      <button type="button" className="secondary" aria-pressed={flagMode} onClick={()=>setFlagMode(true)}>
        <span aria-hidden="true">⚑ </span>旗を立てる
      </button>
    </div>
    <div className="mine-current" aria-live="polite">{ended?'対局終了':flagMode?'⚑ 旗モード · タップで旗を付ける／外す':'◇ 開くモード · タップでマスを開く'}</div>
    <div className="mine-board-scroll" tabIndex={size>8?0:undefined} aria-label={size>8?'盤面を横にスクロールできます':undefined}>
      <div className="mini-board mini-mines" style={{'--mine-columns':size} as CSSProperties} aria-label="マインスイーパーの盤">
        {Array.from({length:size**2},(_,i)=>{
          const opened=revealed.has(i),mine=hit!==null&&mines?.has(i),marked=flags.has(i);
          const count=opened?neighbors(i,size).filter(x=>mines?.has(x)).length:0;
          const label=mine?'地雷':marked?'旗':opened?String(count):'未開封';
          return <button type="button" key={i} aria-label={`${Math.floor(i/size)+1}行${i%size+1}列、${label}`}
            data-open={opened||undefined} data-hit={hit===i||undefined} data-flag={marked||undefined} aria-disabled={ended||opened}
            onContextMenu={event=>{event.preventDefault();flag(i);}} onClick={()=>play(i)}>
            {mine?'✹':marked?'⚑':count||''}
          </button>;
        })}
      </div>
    </div>
    <small className="gomoku-help">初手は安全。数字は周りの地雷の数です。{size>8?'盤面は横にスクロールできます。':''}</small>
  </div>;
}

export function Sudoku({open}:{open:boolean}){
  return <Puzzle kind="sudoku">{(level,key)=><SudokuBoard key={key} level={level} open={open}/>}</Puzzle>;
}

function SudokuBoard({open,level}:{open:boolean;level:Level}){
  const [clues]=useState(()=>generateSudoku(level.clues));
  const [entries,setEntries]=useState<Record<number,number>>({});
  const [selected,setSelected]=useState<number|null>(null);
  const [clean,setClean]=useState(true);
  const [started,setStarted]=useState(false);
  const board=clues.map((n,i)=>n||entries[i]||0);
  const clashes=sudokuConflicts(board);
  const win=board.every(Boolean)&&!clashes.size;
  const {display,best,finishedTime}=usePuzzleTimer(open,started,win,win,'tokuoma-sudoku-best-'+level.id);
  useMiniGameTitleResult(finishedTime===null?null:{game:'sudoku',level:level.id,time:finishedTime,clean});
  function fill(n:number){
    if(selected===null||clues[selected]||win||board[selected]===n)return;
    setStarted(true);
    const nextBoard=board.slice();
    nextBoard[selected]=n;
    if(board[selected]||sudokuConflicts(nextBoard).size)setClean(false);
    setEntries({...entries,[selected]:n});
  }
  return <>
    <TimeBar time={display} best={best}>{win?'クリア！':clashes.size?'数字が重複しています':'残り '+board.filter(n=>!n).length+'マス'}</TimeBar>
    <div className="mini-board mini-sudoku" aria-label="数独の盤" onKeyDown={event=>{
      if(/^[1-9]$/.test(event.key)){event.preventDefault();fill(Number(event.key));}
      if(event.key==='Backspace'||event.key==='Delete'){event.preventDefault();fill(0);}
    }}>
      {board.map((n,i)=><button type="button" key={i} aria-label={`${Math.floor(i/9)+1}行${i%9+1}列、${n||'空き'}${clues[i]?'、固定':''}`}
        aria-pressed={selected===i} data-given={!!clues[i]||undefined} data-conflict={clashes.has(i)||undefined}
        onClick={()=>setSelected(i)} onFocus={()=>setSelected(i)}>{n||''}</button>)}
    </div>
    <div className="mini-keypad" aria-label="数字を入力">
      {Array.from({length:9},(_,i)=><button type="button" key={i} className="secondary" disabled={selected===null||!!clues[selected]||win}
        onClick={()=>fill(i+1)}>{i+1}</button>)}
      <button type="button" className="secondary" disabled={selected===null||!!clues[selected]||win} onClick={()=>fill(0)}>消す</button>
    </div>
    <small className="gomoku-help">縦・横・3×3のブロックに1〜9を一つずつ。最初に数字を入れると計測が始まります。</small>
  </>;
}
