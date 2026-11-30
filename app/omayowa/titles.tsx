'use client';
import {useState} from 'react';

export function TitleBadge({titles,name}:{titles:Record<string,string>;name:string}){
  const title=titles[name];
  return typeof title==='string'&&title?<small className="omayowa-title-badge">{title}</small>:null;
}

export default function OmayowaTitles({titles,players,busy,send}:{titles:Record<string,string>;players:string[];busy:boolean;send:(payload:Record<string,unknown>)=>Promise<unknown>}){
  const [player,setPlayer]=useState('');
  const [draft,setDraft]=useState<string|null>(null);
  const selected=players.includes(player)?player:'';
  const current=selected&&typeof titles[selected]==='string'?titles[selected]:'';
  return <details id="omayowa-titles" className="panel omayowa-disclosure">
    <summary>称号を編集</summary>
    <form className="omayowa-tools" onSubmit={async event=>{
      event.preventDefault();
      if(selected&&draft!==null&&await send({action:'setTitle',player:selected,title:draft}))setDraft(null);
    }}>
      <label>参加者<select value={selected} required disabled={busy} onChange={event=>{setPlayer(event.target.value);setDraft(null);}}>
        <option value="">参加者を選ぶ</option>
        {players.map(name=><option key={name}>{name}</option>)}
      </select></label>
      <label>称号<input maxLength={24} value={draft??current} disabled={busy||!selected}
        placeholder="例：幽閉王" onChange={event=>setDraft(event.target.value)}/></label>
      <button className="secondary" disabled={busy||!selected||draft===null||(draft.trim()===current)}>
        {draft!==null&&!draft.trim()&&current?'称号を外す':'称号を保存'}
      </button>
    </form>
    <small>称号は対戦中でも変更できます。空欄で保存すると外せます。</small>
  </details>;
}
