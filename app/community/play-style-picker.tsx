'use client';

import {useId,useState} from 'react';
import {playStyleGroups,playStyleLimit} from './play-styles';

function searchKey(value:string){
  return value.normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g,kana=>String.fromCharCode(kana.charCodeAt(0)-0x60));
}

export default function PlayStylePicker({selected,legacy,onChange,onRemoveLegacy}:{
  selected:string[];
  legacy:string;
  onChange:(next:string[])=>void;
  onRemoveLegacy:()=>void;
}){
  const [category,setCategory]=useState<string>(playStyleGroups[0].name);
  const [search,setSearch]=useState('');
  const hint=useId();
  const query=searchKey(search.trim());
  const matches=playStyleGroups.flatMap(group=>
    query?group.options.filter(option=>searchKey(option).includes(query)||searchKey(group.name).includes(query)):
      category===group.name?group.options:[],
  );

  function remove(option:string){
    onChange(selected.filter(item=>item!==option));
  }

  return <details className="profile-picker play-style-picker">
    <summary>プレイスタイル <small>{selected.length}/{playStyleLimit}個</small></summary>
    <p id={hint}>立ち回りやネタ系の自己申告から最大{playStyleLimit}個選べます。</p>
    {selected.length>0&&<ul className="play-style-tags" aria-label="選んだプレイスタイル">
      {selected.map(option=><li key={option}><button type="button" className="secondary" aria-label={option+'を外す'}
        onClick={()=>remove(option)}>{option}<span aria-hidden="true">×</span></button></li>)}
    </ul>}
    {legacy&&<div className="play-style-legacy"><small>以前の入力　{legacy}</small>
      <button className="secondary" type="button" onClick={onRemoveLegacy}>以前の入力を削除</button>
    </div>}
    <div className="play-style-filters">
      <label>カテゴリ<select value={category} onChange={event=>{setCategory(event.target.value);setSearch('');}}>
        {playStyleGroups.map(group=><option key={group.name}>{group.name}</option>)}
      </select></label>
      <label>すべての項目から検索
        <input type="search" placeholder="例：崖、ブッパ、Vine" value={search} onChange={event=>setSearch(event.target.value)}/>
      </label>
    </div>
    <div className="play-style-options" role="group" aria-label={query?'検索結果':category} aria-describedby={hint}>
      {matches.map(option=>{
        const active=selected.includes(option);
        return <button type="button" className="secondary" key={option} aria-pressed={active}
          disabled={!active&&selected.length>=playStyleLimit}
          onClick={()=>active?remove(option):onChange([...selected,option])}>{option}</button>;
      })}
    </div>
    {matches.length===0&&<p>一致するプレイスタイルがありません。</p>}
    <p className="play-style-count" role="status">
      {selected.length>=playStyleLimit?playStyleLimit+'個選択済みです。入れ替えるには選んだ項目を外してください。':selected.length+'個選択中'}
    </p>
  </details>;
}
