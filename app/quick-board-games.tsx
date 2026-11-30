'use client';
import {useEffect,useState} from 'react';
import {useMiniGameTitleResult} from './mini-game-title-sync';
import {dropCell,fourLine,wolfRoles,wolfVerdict,type WolfRole} from './mini-game-rules';

export function Four(){
  const [gameRound,setGameRound]=useState(0);
  const [moves,setMoves]=useState<number[]>([]);
  const board=Array<number>(42).fill(0);
  moves.forEach((cell,index)=>{board[cell]=index%2+1;});
  const turn=moves.length%2+1;
  const won=fourLine(board,moves.at(-1)??-1);
  const done=won.length>0||moves.length===42;
  const step=Math.abs((won[1]??0)-(won[0]??0));
  useMiniGameTitleResult(done?{game:'four',outcome:!won.length?'draw':step===1?'horizontal':step===7?'vertical':'diagonal',moves:moves.length}:null,gameRound);
  const name=(side:number)=>side===1?'赤':'黄';
  return <>
    <p>同じ端末で2人。列を選ぶとコマが落ち、縦・横・斜めに4つそろうと勝ち。</p>
    <strong role="status">{won.length?name(3-turn)+'の勝ち！':done?'引き分け':name(turn)+'の番'}</strong>
    <div className="mini-board mini-four" aria-label="四目落としの盤">
      {Array.from({length:7},(_,column)=><button key={column} type="button" aria-label={(column+1)+'列目に落とす'}
        disabled={done||dropCell(board,column)<0} onClick={()=>setMoves([...moves,dropCell(board,column)])}>
        <b>{column+1}</b>
        {Array.from({length:6},(_,row)=>{
          const i=row*7+column;
          return <span key={row} data-side={board[i]} data-win={won.includes(i)||undefined}
            aria-label={board[i]?name(board[i]):'空き'} role="img"/>;
        })}
      </button>)}
    </div>
    <div className="mini-buttons"><button className="secondary" disabled={!moves.length} onClick={()=>setMoves(moves.slice(0,-1))}>待った</button>
      <button className="secondary" disabled={!moves.length} onClick={()=>{setGameRound(round=>round+1);setMoves([]);}}>新しい対局</button></div>
  </>;
}

export function Wolf({open}:{open:boolean}){
  const [gameRound,setGameRound]=useState(0);
  const [count,setCount]=useState(4);
  const [roles,setRoles]=useState<WolfRole[]>([]);
  const [players,setPlayers]=useState<string[]>([]);
  const [phase,setPhase]=useState<'setup'|'roles'|'talk'|'vote'|'result'>('setup');
  const [person,setPerson]=useState(0);
  const [visible,setVisible]=useState(false);
  const [checked,setChecked]=useState<number|null>(null);
  const [votes,setVotes]=useState<number[]>([]);
  const [seconds,setSeconds]=useState(90);
  const player=(i:number)=>players[i]?.trim()||`プレイヤー ${i+1}`;
  useEffect(()=>{
    if(!open||phase!=='talk'||seconds<=0)return;
    const timer=window.setTimeout(()=>setSeconds(n=>n-1),1000);
    return ()=>window.clearTimeout(timer);
  },[open,phase,seconds]);
  useEffect(()=>{if(!open)setVisible(false);},[open]);
  function start(){
    setGameRound(round=>round+1);
    setRoles(wolfRoles(count));setVotes([]);setChecked(null);setPerson(0);setVisible(false);setSeconds(90);setPhase('roles');
  }
  function advance(){
    setVisible(false);setChecked(null);
    if(person+1===count){setPerson(0);setPhase('talk');}
    else setPerson(person+1);
  }
  const phaseLabel={setup:'対局の準備',roles:'夜・役職確認',talk:'昼・話し合い',vote:'投票',result:'結果'}[phase];
  const verdict=phase==='result'?wolfVerdict(roles,votes):null;
  useMiniGameTitleResult(verdict?{game:'wolf-local',village:verdict.village,players:count}:null,gameRound);
  return <div className="mini-wolf">
    <strong role="status">{phaseLabel}</strong>
    {phase==='setup'&&<>
      <p>同じ端末を渡して遊ぶ3〜6人用。人狼1人、占い師1人、ほかは村人。話し合いと投票を1回ずつ行います。</p>
      <label>人数<select value={count} onChange={event=>setCount(Number(event.target.value))}>
        {[3,4,5,6].map(n=><option key={n} value={n}>{n}人</option>)}
      </select></label>
      <div className="wolf-names">{Array.from({length:count},(_,i)=><label key={i}>{'名前 '+(i+1)}
        <input maxLength={20} value={players[i]??''} placeholder={`プレイヤー ${i+1}`}
          onChange={event=>{const next=[...players];next[i]=event.target.value;setPlayers(next);}}/>
      </label>)}</div>
      <button className="primary" onClick={start}>役職を配る</button>
    </>}
    {phase==='roles'&&<>
      {!visible?<><p>{player(person)}さんに端末を渡してください。</p><button className="primary" onClick={()=>setVisible(true)}>自分の役職を見る</button></>:<>
        <h3>{player(person)}さんは「{roles[person]}」</h3>
        {roles[person]==='占い師'&&(checked===null?<><p>1人だけ、人狼かどうか調べられます。</p>
          <div className="mini-buttons">{roles.map((_,i)=>i!==person&&<button className="secondary" key={i} onClick={()=>setChecked(i)}>{player(i)}</button>)}</div>
        </>:<p>{player(checked)}さんは{roles[checked]==='人狼'?'人狼です。':'人狼ではありません。'}</p>)}
        <button className="primary" onClick={advance}>{person+1===count?'隠して話し合いへ':'隠して次の人へ'}</button>
      </>}
    </>}
    {phase==='talk'&&<>
      <p>誰が人狼か話し合ってください。</p>
      <div className="wolf-clock">{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,'0')}</div>
      <button className="primary" onClick={()=>setPhase('vote')}>投票に進む</button>
    </>}
    {phase==='vote'&&<>
      <p>{player(person)}さんの投票。端末を渡してください。</p>
      {!visible?<button className="primary" onClick={()=>setVisible(true)}>投票先を選ぶ</button>:
        <div className="mini-buttons">{roles.map((_,i)=>i!==person&&<button className="secondary" key={i} onClick={()=>{
          setVotes([...votes,i]);setVisible(false);
          if(person+1===count)setPhase('result');else setPerson(person+1);
        }}>{player(i)}</button>)}</div>}
    </>}
    {verdict&&<>
      <h3>{verdict.village?'村人陣営の勝ち！':'人狼の勝ち！'}</h3>
      <p>{verdict.expelled===null?'最多票が同数。追放なしです。':player(verdict.expelled)+'さんが追放されました。'}</p>
      <ul>{roles.map((role,i)=><li key={i}>{player(i)}：{role}（{verdict.counts[i]}票）</li>)}</ul>
      <button className="primary" onClick={start}>同じメンバーでもう一局</button>
      <button className="secondary" onClick={()=>setPhase('setup')}>メンバーを変更</button>
    </>}
  </div>;
}
