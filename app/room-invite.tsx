'use client';

import {useEffect,useRef,useState} from 'react';

export default function RoomInvite({title,onClose}:{title:string;onClose:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  const input=useRef<HTMLInputElement>(null);
  const [feedback,setFeedback]=useState('');
  const url=location.href.split('#')[0];
  const canShare=typeof navigator.share==='function';

  useEffect(()=>{
    const element=dialog.current;
    if(element&&!element.open)element.showModal();
  },[]);

  async function copy(){
    try{
      await navigator.clipboard.writeText(url);
      setFeedback('招待リンクをコピーしました。');
    }catch{
      input.current?.focus();
      input.current?.select();
      setFeedback('リンクを選択しました。このままコピーできます。');
    }
  }
  async function share(){
    try{await navigator.share({title,url});}
    catch(error){
      if(error instanceof DOMException&&error.name==='AbortError')return;
      setFeedback('共有を開けませんでした。「リンクをコピー」をお使いください。');
    }
  }
  return <dialog ref={dialog} className="room-invite" aria-labelledby="invite-title" onClose={onClose}>
    <header><h2 id="invite-title">友だちを招待</h2>
      <button type="button" className="secondary" onClick={()=>dialog.current?.close()}>閉じる</button>
    </header>
    <p>このリンクを送ると、相手は同じ部屋に入れます。</p>
    <label>招待リンク<input ref={input} value={url} readOnly onFocus={event=>event.target.select()}/></label>
    <div className="seat-actions">
      <button type="button" className="primary" onClick={()=>void copy()}>リンクをコピー</button>
      {canShare&&<button type="button" className="secondary" onClick={()=>void share()}>共有メニューを開く</button>}
    </div>
    <p role="status">{feedback}</p>
  </dialog>;
}
