'use client';

import {useEffect,useRef,useState} from 'react';
import {tokyoDay} from './community/shared';
import {positions} from './draft-mode';
import {practiceDraw,practiceShare,type PracticeMode} from './draft-practice';
import {FighterImage} from './fighter-image';
import {fighters} from './fighters';
import ShareText from './share-text';

export function PracticeDraftEntry({onOpen,waiting=false}:{onOpen:()=>void;waiting?:boolean}){
  return <section className="panel practice-entry" aria-labelledby="practice-entry-title">
    <div>
      <h2 id="practice-entry-title">{waiting?'待ち時間にひとり特おま':'ひとり特おま'}</h2>
      <p>日替わりの候補やフリー抽選で、先鋒・中堅・大将を選べます。</p>
    </div>
    <button className="secondary" type="button" onClick={onOpen}>練習する</button>
  </section>;
}

function FighterLabel({id}:{id:number}){
  return <><FighterImage fighter={id} thumbnail/><span>{fighters[id]}</span></>;
}

export default function PracticeDraft({onClose}:{onClose:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  const resultHeading=useRef<HTMLHeadingElement>(null);
  const [mode,setMode]=useState<PracticeMode>('daily');
  const [day,setDay]=useState(tokyoDay);
  const [pool,setPool]=useState(()=>practiceDraw('daily',day));
  const [picks,setPicks]=useState<number[]>([]);
  const [complete,setComplete]=useState(false);

  useEffect(()=>{
    const element=dialog.current;
    if(element&&!element.open)element.showModal();
  },[]);

  useEffect(()=>{
    if(complete)resultHeading.current?.focus();
  },[complete]);

  function start(next:PracticeMode){
    const nextDay=tokyoDay();
    setDay(nextDay);
    setPool(practiceDraw(next,nextDay));
    setMode(next);
    setPicks([]);
    setComplete(false);
  }

  function toggle(id:number){
    setPicks(current=>current.includes(id)?current.filter(fighter=>fighter!==id):
      current.length<3?[...current,id]:current);
  }

  return <dialog ref={dialog} className="room-invite practice-dialog" aria-labelledby="practice-title" onClose={onClose}>
    <header>
      <h2 id="practice-title">ひとり特おま</h2>
      <button className="secondary" type="button" onClick={()=>dialog.current?.close()}>閉じる</button>
    </header>
    <div className="practice-tabs" role="group" aria-label="練習モード">
      <button className="secondary" type="button" aria-pressed={mode==='daily'} onClick={()=>{if(mode!=='daily')start('daily');}}>日替わり</button>
      <button className="secondary" type="button" aria-pressed={mode==='free'} onClick={()=>{if(mode!=='free')start('free');}}>フリー抽選</button>
    </div>
    <p>{mode==='daily'?day.replaceAll('-','/')+' · 日本時間で毎日更新。候補と練習相手は全員共通です。':'候補5体と練習相手3体を引き直せます。'}</p>
    {complete?<section className="practice-result" aria-labelledby="practice-result-title">
      <h3 id="practice-result-title" tabIndex={-1} ref={resultHeading}>練習カード</h3>
      <ol>
        {positions.map((position,index)=><li key={position}>
          <small>{position}</small>
          <span><FighterLabel id={picks[index]}/></span><b>VS</b><span><FighterLabel id={pool.opponents[index]}/></span>
        </li>)}
      </ol>
      <p>この組み合わせでスマブラのトレーニングや対戦を試せます。</p>
      <ShareText label="練習カードを共有" text={practiceShare(mode,day,picks,pool.opponents)}/>
      <button className="secondary" type="button" onClick={()=>setComplete(false)}>選出に戻る</button>
    </section>:<>
      <div className="practice-opponents" aria-label="練習相手">
        <strong>練習相手</strong>{pool.opponents.map(id=><span key={id}><FighterLabel id={id}/></span>)}
      </div>
      <p>候補を選んだ順に先鋒・中堅・大将になります。もう一度押すと外せます。</p>
      <div className="practice-picks" role="group" aria-label="候補5体">
        {pool.candidates.map(id=>{
          const position=picks.indexOf(id);
          return <button key={id} type="button" className="secondary" aria-pressed={position>=0}
            disabled={position<0&&picks.length===3} onClick={()=>toggle(id)}>
            <FighterLabel id={id}/>{position>=0&&<small>{positions[position]}</small>}
          </button>;
        })}
      </div>
      <div className="practice-actions">
        {mode==='free'&&<button className="secondary" type="button" onClick={()=>start('free')}>引き直す</button>}
        <button className="primary" type="button" disabled={picks.length!==3} onClick={()=>setComplete(true)}>
          {picks.length===3?'練習カードを作る':'あと'+(3-picks.length)+'体選ぶ'}
        </button>
      </div>
    </>}
  </dialog>;
}
