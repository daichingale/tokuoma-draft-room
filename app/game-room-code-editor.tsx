'use client';

import {useState} from 'react';
import {gameRoomCodeMaxLength,readGameRoomDetails} from './game-room-code';

export default function GameRoomCodeEditor({code,pass='',busy,save}:{
  code:string;pass?:string;busy:boolean;save:(code:string,pass:string)=>Promise<unknown>;
}){
  const [codeDraft,setCodeDraft]=useState<string|null>(null);
  const [passDraft,setPassDraft]=useState<string|null>(null);
  const [error,setError]=useState('');
  const details=readGameRoomDetails(codeDraft??code,passDraft??pass);

  return <form className="game-room-code-editor" onSubmit={async event=>{
    event.preventDefault();
    if('error' in details){setError(details.error??'');return;}
    if(await save(details.code,details.pass??'')){
      setCodeDraft(null);
      setPassDraft(null);
    }
  }}>
    <label>部屋ID（任意）
      <input value={codeDraft??code} maxLength={gameRoomCodeMaxLength} placeholder="例 ABC12" autoCapitalize="characters"
        autoComplete="off" spellCheck={false} disabled={busy} onChange={event=>{setCodeDraft(event.target.value);setError('');}}/>
    </label>
    <label>部屋PASS（任意）
      <input value={passDraft??pass} maxLength={gameRoomCodeMaxLength} placeholder="例 0123" autoCapitalize="none"
        autoComplete="off" spellCheck={false} disabled={busy} onChange={event=>{setPassDraft(event.target.value);setError('');}}/>
    </label>
    <small>入室中の人に表示します。空欄で保存すると、その項目の表示を消せます。</small>
    {error&&<small role="alert">{error}</small>}
    <button type="submit" className="secondary"
      disabled={busy||(codeDraft===null&&passDraft===null)||(details.code===code&&details.pass===pass)}>部屋ID・PASSを保存</button>
  </form>;
}
