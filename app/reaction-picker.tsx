'use client';

import {useState} from 'react';
import {nessQuotes} from './ness-quotes';
import {reactionGroups,reactions} from './reactions';

const waitingReactions=['よろしく！','ナイス！','草','拍手！'];
const quickReactions=['よろしく！','ナイス！','うまい！','惜しい！','草','拍手！','対戦ありがとう！'];
const searchText=(text:string)=>text.normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g,char=>String.fromCharCode(char.charCodeAt(0)-0x60));

export default function ReactionPicker({busy,send,quotes=[],compact=false}:{busy:boolean;quotes?:string[];compact?:boolean;send:(text:string)=>void}){
  const [query,setQuery]=useState('');
  const [libraryOpen,setLibraryOpen]=useState(false);
  const [drawn,setDrawn]=useState<string|null>(null);
  const roomQuotes=quotes.filter(quote=>!reactions.has(quote));
  const groups=[...reactionGroups,...(roomQuotes.length?[['この部屋の追加語録',roomQuotes] as const]:[])];

  function draw(){
    const candidates=nessQuotes.filter(text=>text!==drawn);
    setDrawn(candidates[Math.floor(Math.random()*candidates.length)]);
  }

  function buttons(items:readonly string[]){
    return <div className="seat-actions">
      {items.map(text=><button key={text} type="button" className="secondary" disabled={busy} onClick={()=>send(text)}>{text}</button>)}
    </div>;
  }

  const needle=searchText(query.trim());
  const filtered=nessQuotes.filter(text=>searchText(text).includes(needle));
  const gacha=<>
    <button type="button" className="secondary" onClick={draw}>語録ガチャ</button>
    {drawn&&<div className="reaction-draw">
      <p role="status"><strong>{drawn}</strong></p>
      <button className="secondary" type="button" disabled={busy} onClick={()=>send(drawn)}>コメントに流す</button>
    </div>}
  </>;
  return <>
    {compact&&<div className="waiting-reactions">
      {waitingReactions.map(text=><button key={text} type="button" className="secondary" disabled={busy}
        onClick={()=>send(text)}>{text==='拍手！'&&<span aria-hidden="true">👏 </span>}{text}</button>)}
      {gacha}
    </div>}
    <details className="quick-guide quick-reactions" onToggle={event=>{
      if(event.currentTarget===event.target)setLibraryOpen(event.currentTarget.open);
    }}>
      <summary>{compact?'ほかの定型リアクション':'定型リアクション'}</summary>
      {libraryOpen&&<>
      {!compact&&<>{buttons(quickReactions)}<div className="seat-actions">{gacha}</div></>}
    {groups.map(([group,items])=><details className="reaction-group" key={group}>
      <summary>{group} <small>{items.length}件</small></summary>
      {group==='ネス窓語録'?<>
        <label className="reaction-search">語録を検索
          <input type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder="例 ハピの空下" />
        </label>
        {filtered.length?buttons(filtered):<p className="muted">該当する語録がありません。</p>}
      </>:buttons(items)}
    </details>)}
      </>}
    </details>
  </>;
}
