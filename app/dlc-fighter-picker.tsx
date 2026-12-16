'use client';

import {useId} from 'react';
import {dlcFighterIds,fighters} from './fighters';
import './dlc-fighter-picker.css';

export default function DlcFighterPicker({excluded,onChange,disabled=false,started=false}:{
  excluded:readonly number[];
  onChange:(excluded:number[])=>void;
  disabled?:boolean;
  started?:boolean;
}){
  const helpId=useId();
  const includedCount=dlcFighterIds.length-excluded.length;
  return <fieldset className="dlc-fighter-picker" disabled={disabled} aria-describedby={helpId}>
    <legend>抽選に含めるDLC</legend>
    <p id={helpId}>参加者全員が使えるDLCにチェックを入れてください。{started&&' 変更は次の抽選から反映されます。'}</p>
    <div className="dlc-fighter-actions">
      <button className="secondary" type="button" disabled={includedCount===0}
        onClick={()=>onChange([...dlcFighterIds])}>DLCなし</button>
      <button className="secondary" type="button" disabled={includedCount===dlcFighterIds.length}
        onClick={()=>onChange([])}>すべて含める</button>
      <span role="status">{includedCount} / {dlcFighterIds.length}体</span>
    </div>
    <div className="dlc-fighter-options">
      {dlcFighterIds.map(id=><label key={id}>
        <input type="checkbox" checked={!excluded.includes(id)} onChange={event=>{
          onChange(event.currentTarget.checked ? excluded.filter(fighter=>fighter!==id) : [...excluded,id]);
        }}/>
        {fighters[id]}
      </label>)}
    </div>
  </fieldset>;
}
