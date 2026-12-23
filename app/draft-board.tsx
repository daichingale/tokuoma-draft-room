'use client';

import {useState} from 'react';
import {fighters,playableFighterCount} from './fighters';
import {suggestDraft} from '../docs/draft-assist.mjs';
import {FighterImage} from './fighter-image';
import {positions,type DraftMode,type DraftSlots} from './draft-mode';

type DraftPlayer={name:string;candidates:number[];picks:number[]|null;preview:DraftSlots|null;ready:boolean};

export default function DraftBoard({me,opponent,mode,slots,busy,setSlots,confirm}:{
  me:DraftPlayer;opponent:DraftPlayer;mode:DraftMode;slots:DraftSlots;busy:boolean;
  setSlots:(slots:DraftSlots)=>void;confirm:()=>void;
}){
  const [slot,setSlot]=useState<number|null>(null);
  const [hint,setHint]=useState('');
  const [history,setHistory]=useState<DraftSlots[]>([]);
  const [confidence,setConfidence]=useState<Record<number,number>>({});
  const [emphasis,setEmphasis]=useState<'lead'|'anchor'>('anchor');
  const eligible=me.candidates.filter(id=>id!==playableFighterCount);
  const order=me.picks??slots;
  const count=order.filter(fighter=>fighter!==null).length;
  const locked=busy||me.ready;
  const opponentReady=opponent.ready&&!me.ready;
  function edit(next:DraftSlots){
    setHistory(previous=>[...previous.slice(-19),slots]);
    setSlots(next);
  }

  function undo(){
    const previous=history.at(-1);
    if(!previous||locked)return;
    setHistory(history.slice(0,-1));
    setSlots(previous);
    setSlot(null);
    setHint('直前の変更を戻しました。');
  }

  function choose(fighter:number){
    const index=slots.indexOf(fighter);
    const next:DraftSlots=[...slots];
    const target=slot??(index>=0?index:slots.indexOf(null));
    if(target<0){
      setHint('入れ替えたい出場枠を選んでから、キャラをタップしてください。');
      return;
    }
    if(index===target)next[target]=null;
    else{
      if(index>=0)next[index]=slots[target];
      next[target]=fighter;
    }
    setHint('');setSlot(null);edit(next);
  }
  function selectSlot(index:number){
    if(slot!==null&&slot!==index&&slots[slot]!==null){
      const next:DraftSlots=[...slots];
      [next[slot],next[index]]=[next[index],next[slot]];
      edit(next);setSlot(null);
    }else setSlot(slot===index?null:index);
    setHint('');
  }
  return <section className="panel draft-studio" aria-labelledby="draft-studio-title" onKeyDown={event=>{
    if(event.defaultPrevented||event.repeat||event.nativeEvent.isComposing||event.altKey||event.shiftKey||
      !(event.ctrlKey||event.metaKey)||event.key.toLowerCase()!=='z'||locked||!history.length)return;
    event.preventDefault();
    undo();
  }}>
    <div className="draft-studio-heading">
      <div><h2 id="draft-studio-title">{me.ready?'選出確定':'出場する3体を選ぶ'}</h2></div>
      <strong aria-label={count+'体選出済み'}>{count}<small> / 3</small></strong>
    </div>
    {opponentReady&&<p className="draft-opponent-ready" role="status">✓ {opponent.name}さんは確定済みです</p>}
    <ol className="draft-lineup" aria-label="出場順">
      {positions.map((position,index)=>{
        const fighter=order[index];
        return <li key={position}><button type="button" aria-pressed={slot===index}
          aria-label={position+' '+(fighter===null?'空き枠':fighters[fighter])}
          disabled={locked} onClick={()=>selectSlot(index)}>
          <span className="draft-slot-label">{index+1} · {position}</span>
          {fighter===null?<span className="draft-slot-empty">＋</span>:<FighterImage fighter={fighter}/>}
          <strong>{fighter===null?'空き枠':fighters[fighter]}</strong>
        </button>
        {fighter!==null&&!me.ready&&<button className="draft-clear-slot" type="button" disabled={busy}
          aria-label={position+'をクリア'} onClick={()=>{
            const next:DraftSlots=[...slots];next[index]=null;edit(next);setSlot(index);setHint('');
          }}>クリア</button>}</li>;
      })}
    </ol>
    <p className="draft-studio-help" aria-live="polite">
      {me.ready?'相手も確定すると対戦に進みます。':hint||(slot!==null?positions[slot]+'を変更中。入れたい候補をタップしてください。':
        '出場枠をタップすると好きな順に選べます。候補を直接タップすると最初の空き枠に入ります。')}
    </p>
    <div className="draft-candidate-grid" role="group" aria-label="あなたの候補">
      {me.candidates.map(fighter=>{
        const position=order.indexOf(fighter);
        return <button type="button" key={fighter} aria-pressed={position>=0} disabled={locked} onClick={()=>choose(fighter)}>
          <FighterImage fighter={fighter}/>
          <strong>{fighters[fighter]}</strong>
          {position>=0&&<span className="draft-position-tag">{positions[position]}</span>}
        </button>;
      })}
    </div>
    {!me.ready&&<details className="draft-assist">
      <summary>選出アシスト</summary>
      <p>使いやすさを選ぶと、空き枠に入れる候補と出場順を提案します。</p>
      <fieldset disabled={locked||count===3}>
        <legend className="draft-assist-label">候補の使いやすさ</legend>
        <div className="draft-assist-ratings">
          {eligible.map(id=><label key={id}>{fighters[id]}
            <select value={confidence[id]??0} onChange={event=>{
              const rating=Number(event.currentTarget.value);
              setConfidence(previous=>({...previous,[id]:rating}));
            }}>
              <option value={0}>普通</option>
              <option value={1}>得意</option>
              <option value={-1}>苦手</option>
            </select>
          </label>)}
        </div>
        <div className="draft-assist-actions">
          <label>得意なキャラを
            <select value={emphasis} onChange={event=>setEmphasis(event.currentTarget.value==='lead'?'lead':'anchor')}>
              <option value="anchor">大将へ</option>
              <option value="lead">先鋒へ</option>
            </select>
          </label>
          <button type="button" className="secondary" disabled={!eligible.some(id=>confidence[id])} onClick={()=>{
            edit(suggestDraft(eligible,slots,confidence,emphasis));
            setSlot(null);
            setHint('空き枠に提案を入れました。出場順を確認してください。');
          }}>空き枠に案を入れる</button>
        </div>
      </fieldset>
    </details>}
    {!me.ready&&<div className="draft-edit-actions">
      <button type="button" className="secondary" aria-keyshortcuts="Control+Z Meta+Z"
        disabled={locked||!history.length} onClick={undo}>↶ 変更を戻す</button>
    </div>}
    <button type="button" className="primary round-action draft-action" data-attention={opponentReady||undefined}
      disabled={locked||count!==3} onClick={confirm}>
      {me.ready?'相手の選出待ち…':busy?'確定中…':count<3?'あと'+(3-count)+'体選ぶ':'この3体で確定'}
    </button>
    {mode!=='secret'&&<DraftPool player={opponent} showOrder={mode==='live'}/>}
  </section>;
}


export function DraftPool({player,showOrder,showStatus=showOrder}:{player:Pick<DraftPlayer,'name'|'candidates'|'ready'|'preview'>;showOrder:boolean;showStatus?:boolean}){
  return <section className="opponent-strip draft-opponent-pool" aria-label={player.name+'の候補5体'}>
    <h3>{player.name} の候補5体</h3>
    <ul>{player.candidates.map(fighter=><li key={fighter}><FighterImage fighter={fighter}/><span>{fighters[fighter]}</span></li>)}</ul>
    {showStatus&&<p className="draft-studio-help">{player.ready?'✓ 選出確定':showOrder?'選出中 · 変更は自動で反映されます':'選出中'}</p>}
    {showOrder&&
      <ol className="draft-opponent-lineup" aria-label={player.name+'の出場順'}>
        {positions.map((position,index)=>{
          const fighter=player.preview?.[index];
          return <li key={position}><span>{position}</span><strong>{fighter==null?'空き枠':fighters[fighter]}</strong></li>;
        })}
      </ol>
    }
  </section>;
}
