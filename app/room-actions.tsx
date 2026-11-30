'use client';

import {useEffect,useRef,useState} from 'react';

export type RoomAction={
  label:string;
  hint:string;
  keywords:string;
  run:()=>void;
};

const searchKey=(value:string)=>value.normalize('NFKC').toLowerCase()
  .replace(/[ァ-ヶ]/g,kana=>String.fromCharCode(kana.charCodeAt(0)-0x60));

export default function RoomActions({actions}:{actions:RoomAction[]}){
  const dialog=useRef<HTMLDialogElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const search=useRef<HTMLInputElement>(null);
  const previousFocus=useRef<HTMLElement|null>(null);
  const [query,setQuery]=useState('');
  const [active,setActive]=useState(0);
  const words=searchKey(query.trim()).split(/\s+/).filter(Boolean);
  const visible=actions.filter(({label,hint,keywords})=>{
    const haystack=searchKey([label,hint,keywords].join(' '));
    return words.every(word=>haystack.includes(word));
  });
  const index=Math.min(active,visible.length-1);

  function open(){
    const element=dialog.current;
    if(!element||element.open||document.querySelector('dialog[open]'))return;
    previousFocus.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
    setQuery('');
    setActive(0);
    element.showModal();
    search.current?.focus({preventScroll:true});
  }

  useEffect(()=>{
    function shortcut(event:KeyboardEvent){
      if(event.defaultPrevented||event.repeat||event.isComposing||event.altKey||event.shiftKey||
        !(event.metaKey||event.ctrlKey)||event.key.toLowerCase()!=='k')return;
      if(document.querySelector('dialog[open]')&&!dialog.current?.open)return;
      event.preventDefault();
      if(dialog.current?.open)dialog.current.close();else open();
    }
    window.addEventListener('keydown',shortcut);
    return ()=>window.removeEventListener('keydown',shortcut);
  },[]);

  function run(action:RoomAction){
    const element=dialog.current;
    if(!element)return;
    element.addEventListener('close',action.run,{once:true});
    element.close();
  }

  return <>
    <button ref={trigger} className="secondary room-actions-trigger" type="button" aria-haspopup="dialog"
      aria-keyshortcuts="Control+K Meta+K" onClick={open}>操作を探す <kbd aria-hidden="true">Ctrl / ⌘ K</kbd></button>
    <dialog ref={dialog} className="room-invite room-action-search" aria-labelledby="room-action-title" onClose={()=>{
      // The browser normally restores focus. Keep a fallback for pointer-opened dialogs.
      if(document.activeElement===document.body)(previousFocus.current??trigger.current)?.focus({preventScroll:true});
    }}>
      <div className="room-comments-heading">
        <h2 id="room-action-title">部屋の操作を探す</h2>
        <button className="secondary" type="button" onClick={()=>dialog.current?.close()}>閉じる</button>
      </div>
      <label htmlFor="room-action-query">操作名を検索</label>
      <input ref={search} id="room-action-query" type="search" autoComplete="off"
        placeholder="コメント、招待、戦績…" value={query} onChange={event=>{setQuery(event.target.value);setActive(0);}}
        onKeyDown={event=>{
          if(event.nativeEvent.isComposing||event.keyCode===229||!visible.length)return;
          if(event.key==='Enter'){event.preventDefault();run(visible[index]);return;}
          if(event.key!=='ArrowDown'&&event.key!=='ArrowUp')return;
          event.preventDefault();
          const next=(index+(event.key==='ArrowDown'?1:-1)+visible.length)%visible.length;
          setActive(next);
          document.getElementById('room-action-option-'+next)?.scrollIntoView({block:'nearest'});
        }}/>
      {visible.length?<ul aria-label="使える操作">
        {visible.map((action,i)=><li key={action.label}>
          <button id={'room-action-option-'+i} type="button" data-current={index===i||undefined} onClick={()=>run(action)}>
            <strong>{action.label}</strong><small>{action.hint}</small>
          </button>
        </li>)}
      </ul>:<p role="status">一致する操作がありません。</p>}
    </dialog>
  </>;
}
