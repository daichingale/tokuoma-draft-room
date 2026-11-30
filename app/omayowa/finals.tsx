'use client';

import type {Points} from './points';
import type {PointEntry} from './point-history';
import {useState,useRef} from 'react';

export type OmayowaFinal={phase:'closed'|'bump'|'final';closeId:string;chicken:string|null;stake:Points|null;invite:{id:string;target:string;canAnswer:boolean;available:boolean}|null};

export default function OmayowaFinals({day,final,owner,myName,active,busy,players,leaders,settlements,send}:{
  day:string;
  final:OmayowaFinal|null;
  owner:boolean;
  myName:string|null;
  active:boolean;
  busy:boolean;
  players:string[];
  leaders:string[];
  settlements:PointEntry[];
  send:(payload:Record<string,unknown>)=>Promise<unknown>;
}){
  const [chicken,setChicken]=useState('');
  const [target,setTarget]=useState('');
  const pending=useRef<{key:string;entry:string}|null>(null);
  const candidates=leaders.filter(name=>players.includes(name));
  const selected=candidates.includes(chicken)?chicken:candidates[0]??'';
  async function act(action:string,fields:Record<string,string>={}){
    const key=JSON.stringify({day,action,...fields});
    if(pending.current?.key!==key)pending.current={key,entry:crypto.randomUUID()};
    if(await send({action,day,entry:pending.current.entry,...fields})){
      pending.current=null;
      if(action==='inviteBump')setTarget('');
    }
  }
  if(!owner&&!final)return null;
  if(!final)return <details id="omayowa-finale" className="panel omayowa-disclosure omayowa-finale">
    <summary>本日の締め</summary>
    <p>締めた時点で保有中の連敗ポイントは「抱え堕ち」となり、本人の番付に加算されます。BUMPをする場合は、加算後の番付で挑戦者を決めます。</p>
    <button type="button" className="primary" disabled={busy||active} onClick={()=>void act('closeDay')}>本日の対戦を終了</button>
    {active&&<p>進行中の対戦の結果を記録してから締められます。</p>}
  </details>;
  return <section id="omayowa-finale" className="panel omayowa-finale" tabIndex={-1}>
    <h2>{final.phase==='final'?'本日の対戦終了':final.phase==='bump'?'BUMP OF CHICKEN':'本日の締め'}</h2>
    {settlements.length>0&&<div>
      <h3>抱え堕ち</h3>
      <ul className="omayowa-counters">{settlements.map(({id,player,points,source})=><li key={id}>
        <strong>{player}</strong><span>+{points}{source}</span>
      </li>)}</ul>
    </div>}
    {final.phase==='closed'?<>
        <p>集計が完了しました。最多ポイントの人が、BUMP OF CHICKENで対戦相手を指名できます。</p>
        {owner&&<div className="omayowa-tools">
          {!!candidates.length&&<label>最多ポイントの人<select value={selected} disabled={busy} onChange={e=>setChicken(e.target.value)}>
            {candidates.map(name=><option key={name}>{name}</option>)}
          </select></label>}
          <button type="button" className="primary" disabled={busy||active||!selected} onClick={()=>void act('beginBump',{chicken:selected})}>BUMPを開始</button>
          <button type="button" className="secondary" disabled={busy||active} onClick={()=>void act('finalizeDay')}>BUMPなしで最終リザルトへ</button>
        </div>}
      </>:final.phase==='bump'?<>
        <p><strong>{final.chicken}</strong> が持つ全 {final.stake}点を、元の名義ごとに倍率をかけて、BUMPに負けた相手に加算します。挑戦者の点数は勝敗にかかわらず増減しません。</p>
        {active&&<p><a href="#omayowa-active-match">いまの対戦・結果入力へ ↑</a></p>}
        {(owner||myName===final.chicken)&&<div className="omayowa-tools">
          {!final.invite&&<>
            <label>挑戦する相手<select value={target} disabled={busy||active} onChange={e=>setTarget(e.target.value)}>
              <option value="">参加者から選ぶ</option>
              {players.filter(name=>name!==final.chicken).map(name=><option key={name}>{name}</option>)}
            </select></label>
            <button type="button" className="primary" disabled={busy||active||!target||!players.includes(target)}
              onClick={()=>void act('inviteBump',{target})}>BUMP挑戦状を送る</button>
          </>}
          {owner&&<button type="button" className="secondary" disabled={busy||active}
            onClick={()=>void act('finalizeDay')}>BUMPを終了して最終リザルトへ</button>}
        </div>}
      </>:<>
        <p>最終リザルトを確定しました。「結果・戦績」で確認できます。</p>
        {owner&&<button type="button" className="primary" disabled={busy||active}
          onClick={()=>{
            if(window.confirm('今回の結果を保存し、同じ部屋で新しい番付を始めますか？')){
              void act('restartDay',{closeId:final.closeId});
            }
          }}>もう一度、番付を始める</button>}
      </>}
  </section>;
}
