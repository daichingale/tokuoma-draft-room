'use client';

import {useId,useState} from 'react';
import {dlcFighterIds,fighters,minimumFighters,playableFighterCount,playableFighterIds} from './fighters';
import './dlc-fighter-picker.css';

function normalizeName(value:string){
  return value.trim().normalize('NFKC').toLowerCase().replace(/[ぁ-ゖ]/g,letter=>String.fromCharCode(letter.charCodeAt(0)+0x60));
}

export default function FighterPoolPicker({excluded,onChange,disabled=false,started=false}:{
  excluded:readonly number[];
  onChange:(excluded:number[])=>void;
  disabled?:boolean;
  started?:boolean;
}){
  const helpId=useId();
  const [query,setQuery]=useState('');
  const [onlyExcluded,setOnlyExcluded]=useState(false);
  const excludedSet=new Set(excluded);
  const includedCount=playableFighterCount-excludedSet.size;
  const withoutDlc=[...new Set([...excluded,...dlcFighterIds])];
  const search=normalizeName(query);
  const matches=playableFighterIds.filter(id=>(!onlyExcluded||excludedSet.has(id))&&normalizeName(fighters[id]).includes(search));
  const groups=[
    {name:'基本ファイター',ids:matches.filter(id=>!dlcFighterIds.includes(id))},
    {name:'DLC',ids:matches.filter(id=>dlcFighterIds.includes(id))},
  ];
  return <fieldset className="dlc-fighter-picker" disabled={disabled} aria-describedby={helpId}>
    <legend>抽選に含めるファイター</legend>
    <p id={helpId}>使えないファイターのチェックを外してください。5体以上残してください。{started&&' 変更は次の抽選から反映します。'}</p>
    <div className="dlc-fighter-actions">
      <button className="secondary" type="button" disabled={withoutDlc.length===excludedSet.size||playableFighterCount-withoutDlc.length<minimumFighters}
        onClick={()=>onChange(withoutDlc)}>DLCなし</button>
      <button className="secondary" type="button" disabled={!excludedSet.size} onClick={()=>onChange([])}>すべて含める</button>
      <span role="status">{includedCount} / {playableFighterCount}体</span>
    </div>
    <details className="fighter-pool-details">
      <summary>ファイターを個別に選ぶ{excludedSet.size?'（'+excludedSet.size+'体除外）':''}</summary>
      <div className="fighter-pool-search">
        <label>名前で検索<input type="search" value={query} onChange={event=>setQuery(event.currentTarget.value)}/></label>
        <label><input type="checkbox" checked={onlyExcluded} onChange={event=>setOnlyExcluded(event.currentTarget.checked)}/> 除外中のみ</label>
      </div>
      {groups.map(group=>group.ids.length>0&&<div key={group.name}>
        <h4>{group.name}</h4>
        <div className="dlc-fighter-options">
          {group.ids.map(id=><label key={id}>
            <input type="checkbox" checked={!excludedSet.has(id)}
              disabled={!excludedSet.has(id)&&includedCount<=minimumFighters}
              onChange={event=>onChange(event.currentTarget.checked?excluded.filter(item=>item!==id):[...excluded,id])}/>
            {fighters[id]}
          </label>)}
        </div>
      </div>)}
      {!matches.length&&<p>該当するファイターがいません。</p>}
    </details>
  </fieldset>;
}
