'use client';

import {useEffect,useRef,useState} from 'react';

export default function ShareText({label,text}:{label:string;text:string}){
  const field=useRef<HTMLTextAreaElement>(null);
  const [message,setMessage]=useState('');
  const [canShare,setCanShare]=useState(false);

  useEffect(()=>setCanShare(typeof navigator.share==='function'),[]);

  function selectText(){
    field.current?.focus();
    field.current?.select();
    setMessage('テキストを選択しました。このままコピーできます。');
  }

  async function copy(){
    try{
      await navigator.clipboard.writeText(text);
      setMessage('コピーしました。');
    }catch{
      selectText();
    }
  }

  async function share(){
    try{
      await navigator.share({text});
      setMessage('');
    }catch(error){
      if(!(error instanceof DOMException&&error.name==='AbortError'))selectText();
    }
  }

  return <details className="share-text">
    <summary>{label}</summary>
    <textarea ref={field} readOnly value={text} aria-label="共有するテキスト" rows={5}/>
    <div className="share-text-actions">
      <button type="button" className="secondary" onClick={()=>void copy()}>コピー</button>
      {canShare&&<button type="button" className="secondary" onClick={()=>void share()}>共有メニュー</button>}
    </div>
    <p role="status">{message}</p>
  </details>;
}
