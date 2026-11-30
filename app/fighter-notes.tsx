'use client';

import {useEffect,useRef,useState} from 'react';
import {FighterImage} from './fighter-image';
import {fighters} from './fighters';
import {searchFighters} from './community/fighter-roster';
import {fighterNoteLimit,readFighterNotes,saveFighterNote,type FighterNotes} from './fighter-notes-storage';

export function FighterNotesEntry({onOpen}:{onOpen:()=>void}){
  return <section className="panel fighter-notes-entry" aria-labelledby="fighter-notes-entry-title">
    <div>
      <h2 id="fighter-notes-entry-title">キャラ対策メモ</h2>
      <p>相手キャラごとに、立ち回りや対戦で気づいたことを残せます。</p>
    </div>
    <button className="secondary" type="button" onClick={onOpen}>メモを開く</button>
  </section>;
}

export default function FighterNotesDialog({initialFighter,onClose}:{initialFighter:number|null;onClose:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  const picker=useRef<HTMLDetailsElement>(null);
  const heading=useRef<HTMLHeadingElement>(null);
  const [fighter,setFighter]=useState(initialFighter);
  const [notes,setNotes]=useState<FighterNotes>({});
  const [body,setBody]=useState('');
  const [query,setQuery]=useState('');
  const [onlySaved,setOnlySaved]=useState(false);
  const [notice,setNotice]=useState('');
  const [error,setError]=useState('');
  const [loaded,setLoaded]=useState(false);
  const saved=fighter===null?'':notes[fighter]??'';
  const dirty=body.trim()!==saved;

  useEffect(()=>{
    try{
      const stored=readFighterNotes(window.localStorage);
      setNotes(stored);
      if(initialFighter!==null)setBody(stored[initialFighter]??'');
    }catch{
      setError('このブラウザの保存領域を読み込めませんでした。');
    }finally{
      setLoaded(true);
    }
    const element=dialog.current;
    if(element&&!element.open)element.showModal();
  },[initialFighter]);

  function canDiscard(){
    return !dirty||window.confirm('保存していない変更を破棄しますか？');
  }

  function choose(id:number){
    if(id!==fighter&&!canDiscard())return;
    if(id!==fighter){
      setFighter(id);
      setBody(notes[id]??'');
      setNotice('');
      setQuery('');
    }
    if(picker.current)picker.current.open=false;
    requestAnimationFrame(()=>heading.current?.focus());
  }

  function close(){
    if(canDiscard())dialog.current?.close();
  }

  function save(){
    if(fighter===null||!dirty)return;
    try{
      const next=saveFighterNote(window.localStorage,fighter,body);
      setNotes(next);
      setBody(next[fighter]??'');
      setNotice(next[fighter]?'メモを保存しました。':'メモを削除しました。');
      setError('');
    }catch{
      setNotice('');
      setError('メモを保存できませんでした。ブラウザの保存設定を確認してください。');
    }
  }

  const matches=searchFighters(query).filter(({id})=>!onlySaved||notes[id]);

  return <dialog ref={dialog} className="room-invite fighter-notes-dialog" aria-labelledby="fighter-notes-title"
    onClose={onClose} onCancel={event=>{event.preventDefault();close();}}>
    <header>
      <h2 id="fighter-notes-title">キャラ対策メモ</h2>
      <button className="secondary" type="button" onClick={close}>閉じる</button>
    </header>
    <p className="fighter-notes-hint">このブラウザに保存されます。対戦相手やプロフィールには表示されません。</p>
    {fighter!==null&&<form className="fighter-note-editor" onSubmit={event=>{event.preventDefault();save();}}>
      <h3 tabIndex={-1} ref={heading}><FighterImage fighter={fighter} thumbnail/>{fighters[fighter]}</h3>
      <label htmlFor="fighter-note-body">対策・気づき</label>
      <textarea id="fighter-note-body" value={body} maxLength={fighterNoteLimit} rows={6} disabled={!loaded}
        placeholder="例：崖でジャンプ上がりを狙われた。次はその場上がりも混ぜる。"
        onChange={event=>{setBody(event.target.value);setNotice('');}}/>
      <div className="fighter-note-actions">
        <small>{body.length}/{fighterNoteLimit}文字</small>
        <button className="primary" type="submit" disabled={!loaded||!dirty}>
          {saved&&!body.trim()?'メモを削除':'メモを保存'}
        </button>
      </div>
    </form>}
    {notice&&<p role="status">{notice}</p>}
    {error&&<p className="error" role="alert">{error}</p>}
    <details ref={picker} className="fighter-note-picker" open={initialFighter===null}>
      <summary>{fighter===null?'相手キャラを選ぶ':'別のキャラを選ぶ'}</summary>
      <div className="fighter-note-filters">
        <label>キャラ名・番号で検索<input type="search" value={query} onChange={event=>setQuery(event.target.value)}/></label>
        <label className="fighter-note-saved-filter"><input type="checkbox" checked={onlySaved}
          onChange={event=>setOnlySaved(event.target.checked)}/> メモありのみ</label>
      </div>
      <div className="fighter-note-roster" role="group" aria-label="相手キャラ">
        {matches.map(({id,name})=><button className="secondary" type="button" key={id} aria-pressed={fighter===id}
          onClick={()=>choose(id)}>
          <FighterImage fighter={id} thumbnail/>
          <span>{name}{notes[id]&&<small>メモあり</small>}</span>
        </button>)}
      </div>
      {!matches.length&&<p>{query.trim()?'条件に合うキャラが見つかりません。':'保存したメモはまだありません。'}</p>}
    </details>
  </dialog>;
}
