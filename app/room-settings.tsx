'use client';

import {useEffect,useRef} from 'react';
import GameRoomCodeEditor from './game-room-code-editor';
import FighterPoolPicker from './dlc-fighter-picker';
import {rotationLabels,type Rotation} from './room-rotation';
import {draftModes,type DraftMode} from './draft-mode';

type Settings={
  host:number;member:number;started:boolean;gameRoomCode:string;gameRoomPass:string;
  rotation:Rotation;
  mode:DraftMode;nextMode?:DraftMode;
  includeRandom:boolean;nextIncludeRandom?:boolean;overlayKey?:string;
  excludedFighters?:number[];nextExcludedFighters?:number[];
  excludedDlc?:number[];nextExcludedDlc?:number[];
};

export default function RoomSettings({room,busy,error,act,onClose}:{
  room:Settings;busy:boolean;error:string;
  act:(action:string,extra?:Record<string,unknown>)=>Promise<boolean>;onClose:()=>void;
}){
  const dialog=useRef<HTMLDialogElement>(null);
  const selectedMode=room.nextMode??room.mode;
  const host=room.member===room.host;
  useEffect(()=>{
    const element=dialog.current;
    if(element&&!element.open)element.showModal();
  },[]);
  return <dialog ref={dialog} className="room-invite room-settings" aria-labelledby="room-settings-title" onClose={onClose}>
    <header><h2 id="room-settings-title">部屋の設定</h2>
      <button className="secondary" type="button" onClick={()=>dialog.current?.close()}>閉じる</button>
    </header>
    {!host&&<p>交代ルールと抽選設定は部屋主が変更できます。</p>}
    {error&&<p className="error" role="alert">{error}</p>}
    <label className="room-draft-mode">待ち列があるときの交代
      <select value={room.rotation} disabled={busy||!host} onChange={e=>void act('setRotation',{rotation:e.target.value})}>
        {Object.entries(rotationLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}
      </select>
      <small>{room.rotation==='loser'?'敗者が残り、勝者は列の最後尾へ。 ':''}待ち列が空なら、席を変えない限り同じ2人で続きます。</small>
    </label>
    {host&&<><GameRoomCodeEditor code={room.gameRoomCode} pass={room.gameRoomPass} busy={busy} save={(code,pass)=>act('setGameRoomCode',{code,pass})}/>
    <div className="room-draft-mode">
      <label htmlFor="room-draft-mode">選出の公開設定</label>
      <select id="room-draft-mode" aria-describedby="room-draft-mode-help" value={selectedMode} disabled={busy} onChange={e=>void act('setMode',{mode:e.target.value})}>
        <optgroup label="通常設定">
          {draftModes.filter(({value})=>value!=='live').map(({value,label})=><option key={value} value={value}>{label}</option>)}
        </optgroup>
        <optgroup label="特殊設定"><option value="live">選出も公開</option></optgroup>
      </select>
      <small id="room-draft-mode-help" className="draft-mode-help">
        {draftModes.find(({value})=>value===selectedMode)?.help}
        {room.started&&' 変更は次の抽選から反映します。'}
      </small>
    </div>
    <div className="room-draft-mode">
      <label className="room-random-option">
        <input type="checkbox" checked={room.nextIncludeRandom??room.includeRandom} disabled={busy}
          onChange={e=>void act('setRandom',{includeRandom:e.target.checked})}/>
        「？（RANDOM）」を抽選候補に含める
      </label>
      <small>{room.started?'次の抽選から反映':'次に配る候補に反映'}</small>
    </div>
    </>}
    <FighterPoolPicker excluded={room.nextExcludedFighters??room.nextExcludedDlc??room.excludedFighters??room.excludedDlc??[]} disabled={busy||!host}
      started={room.started} onChange={excludedFighters=>void act('setExcludedFighters',{excludedFighters})}/>
    {host&&<div className="room-draft-mode">
      {room.overlayKey?<label>配信用URL
        <input readOnly value={typeof location==='undefined'?'':location.origin+'/?overlay='+new URLSearchParams(location.search).get('room')+'#'+room.overlayKey} onFocus={e=>e.currentTarget.select()}/>
      </label>:<button type="button" className="secondary" disabled={busy} onClick={()=>void act('enableOverlay',{})}>配信用URLを発行</button>}
    </div>}
  </dialog>;
}
