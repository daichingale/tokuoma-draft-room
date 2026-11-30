'use client';

import {useState,type FormEvent} from 'react';
import {fighters} from '../fighters';
import {FighterImage} from '../fighter-image';
import {profileFighterGroups,profileThemes,type FighterStat,type ProfileDetails} from './profile-data';
import {searchFighters} from './fighter-roster';
import {ProfileTierEditor,ProfileTierList} from './profile-tier-list';
import type {Profile} from './shared';
import PlayStylePicker from './play-style-picker';

const themeNames={lime:'ライム',ice:'ブルー',violet:'パープル',ember:'オレンジ'};
const updatedAt=new Intl.DateTimeFormat('ja-JP',{month:'long',day:'numeric',hour:'numeric',minute:'2-digit',timeZone:'Asia/Tokyo'});

function FighterChip({id,rank}:{id:number;rank?:number}){
  return <span className="profile-fighter-chip">{rank!==undefined&&<strong className="profile-fighter-rank">{rank}位</strong>}<FighterImage fighter={id} thumbnail/><span>{fighters[id]}</span></span>;
}

function FighterPicker({label,selected,limit,ranked,primary,onChange}:{
  label:string;selected:number[];limit:number;ranked:boolean;primary:boolean;onChange:(ids:number[])=>void;
}){
  const [query,setQuery]=useState('');
  const [shown,setShown]=useState(12);
  const matches=searchFighters(query);
  const canReorder=ranked||primary;

  function moveUp(index:number){
    const next=[...selected];
    [next[index-1],next[index]]=[next[index],next[index-1]];
    onChange(next);
  }

  return <details className="profile-picker">
    <summary>{label}{' '}<small>{selected.length}/{limit}体</small></summary>
    {primary&&<p><small>先頭のキャラがプロフィールの立ち絵と推し称号の判定に使われます。</small></p>}
    {selected.length>0&&<ul className="profile-selected-fighters">
      {selected.map((id,index)=><li key={id}>
        <FighterChip id={id} rank={ranked?index+1:undefined}/>
        {primary&&index===0&&<small>プロフィール画像</small>}
        {canReorder&&index>0&&<button className="secondary" type="button"
          aria-label={fighters[id]+'を一つ上へ'} onClick={()=>moveUp(index)}>↑</button>}
        <button className="secondary" type="button" aria-label={fighters[id]+'を外す'}
          onClick={()=>onChange(selected.filter(fighter=>fighter!==id))}>×</button>
      </li>)}
    </ul>}
    <label>キャラを検索<input type="search" value={query} placeholder="名前またはキャラ番号" onChange={event=>{setQuery(event.target.value);setShown(12);}}/></label>
    <div className="profile-picker-grid" role="group" aria-label={label}>
      {matches.slice(0,shown).map(({id,name})=>{
        const active=selected.includes(id);
        return <button className="secondary" type="button" key={id} aria-pressed={active}
          disabled={!active&&selected.length>=limit} onClick={()=>{
            onChange(active?selected.filter(fighter=>fighter!==id):[...selected,id]);
          }}><FighterImage fighter={id} thumbnail/>{name}</button>;
      })}
    </div>
    {!matches.length&&<p>一致するキャラがいません。</p>}
    {shown<matches.length&&<button className="secondary" type="button" onClick={()=>setShown(n=>n+12)}>もっと表示</button>}
  </details>;
}

export function ProfileEditor({name,bio,details,showStats,onName,onBio,onDetails,onShowStats,submit,busy,existing}:{
  name:string;bio:string;details:ProfileDetails;showStats:boolean;onName:(value:string)=>void;onBio:(value:string)=>void;
  onDetails:(value:ProfileDetails)=>void;onShowStats:(value:boolean)=>void;submit:(event:FormEvent)=>void;busy:boolean;existing:boolean;
}){
  return <form className="community-form profile-editor" onSubmit={submit}>
    <div className="profile-edit-fields">
      <label>公開する名前<input required maxLength={24} value={name} onChange={event=>onName(event.target.value)}/></label>
      <label>よく遊ぶ時間<input maxLength={32} placeholder="例：平日の夜・週末" value={details.available} onChange={event=>onDetails({...details,available:event.target.value})}/></label>
    </div>
    <label>自己紹介<textarea maxLength={300} value={bio} onChange={event=>onBio(event.target.value)}/></label>
    <PlayStylePicker selected={details.playStyles} legacy={details.style}
      onChange={playStyles=>onDetails({...details,playStyles})} onRemoveLegacy={()=>onDetails({...details,style:''})}/>
    <div className="profile-edit-fields profile-edit-pickers">
      {profileFighterGroups.map(({key,label,limit,ranked})=><FighterPicker key={key} label={label} limit={limit}
        selected={details[key]} ranked={ranked} primary={key==='favorites'} onChange={ids=>{
          onDetails({...details,[key]:ids,...(key==='favorites'?{favorite:ids[0]??null}:{})});
        }}/>)}
    </div>
    <ProfileTierEditor list={details.tierList} onChange={tierList=>onDetails({...details,tierList})}/>
    <fieldset className="profile-theme-picker"><legend>プロフィールの色</legend>
      {profileThemes.map(theme=><label key={theme} data-profile-theme={theme}>
        <input type="radio" name="profile-theme" checked={details.theme===theme} onChange={()=>onDetails({...details,theme})}/>
        <span className="profile-theme-swatch" aria-hidden="true"/>{themeNames[theme]}
      </label>)}
    </fieldset>
    <label className="profile-stats-toggle">
      <input type="checkbox" checked={showStats} onChange={event=>onShowStats(event.target.checked)}/>
      <span><strong>特おまの戦績を公開</strong><small>保存すると、このブラウザの通算戦績を反映します。引き継いだ戦績も含みます。</small></span>
    </label>
    <button className="primary" disabled={busy}>{existing?'変更を保存':'プロフィールを作る'}</button>
  </form>;
}

function FighterGroup({title,ids,ranked=false}:{title:string;ids:number[];ranked?:boolean}){
  return <section className="profile-fighter-group"><h3>{title}</h3>
    {ids.length?<div className="profile-chip-row">{ids.map((id,index)=><FighterChip key={id} id={id} rank={ranked?index+1:undefined}/>)}</div>:<p>未設定</p>}
  </section>;
}

function MatchupList({title,rows}:{title:string;rows:FighterStat[]}){
  if(!rows.length)return null;
  return <div className="profile-matchups"><h3>{title}</h3>
    <ul>{rows.map(({fighter,games,wins})=><li key={fighter}>
      <FighterChip id={fighter}/><small>{games}戦 · {wins}勝{games-wins}敗</small>
    </li>)}</ul>
  </div>;
}

export function PlayerProfile({profile,own,busy,onSync,actions,tierEditAction}:{profile:Profile;own:boolean;busy:boolean;onSync:()=>void;actions:React.ReactNode;tierEditAction?:React.ReactNode}){
  const {details,stats}=profile;
  const portrait=details.favorite??details.mains[0];
  const title=profile.titleName;
  const extraFighterGroups=profileFighterGroups.slice(3).filter(({key})=>details[key].length>0);
  return <div className="profile-sheet" data-profile-theme={details.theme}>
    <section className="profile-banner" aria-label="プレイヤープロフィール">
      <div className="profile-banner-copy"><small>PLAYER CARD</small><h1>{profile.name}</h1>
        {title&&<span className="profile-title-badge">{title}</span>}
        {details.available&&<p className="profile-availability">よく遊ぶ時間　{details.available}</p>}
        {actions}
      </div>
      <div className="profile-banner-art">
        {portrait!==undefined?<><FighterImage fighter={portrait} className="profile-portrait"/><span>{fighters[portrait]}</span></>:
          <span className="profile-monogram" aria-hidden="true">{Array.from(profile.name.trim())[0]}</span>}
      </div>
    </section>
    <div className="profile-info-grid">
      <section className="profile-surface"><small>ABOUT</small><h2>自己紹介</h2>
        <p className="community-copy">{profile.bio||'自己紹介はまだありません。'}</p>
        {(details.playStyles.length>0||details.style)&&<div className="profile-play-styles">
          <h3>プレイスタイル</h3>
          {details.playStyles.length>0&&<ul className="play-style-tags">
            {details.playStyles.map(option=><li key={option}><span>{option}</span></li>)}
          </ul>}
          {details.style&&<p>{details.style}</p>}
        </div>}
      </section>
      <section className="profile-surface"><small>FIGHTERS</small><h2>キャラの好み</h2>
        <FighterGroup title="好きなキャラ" ids={details.favorites}/>
        <FighterGroup title="メインキャラ" ids={details.mains}/>
        <FighterGroup title="対戦して苦手なキャラ" ids={details.difficult}/>
      </section>
    </div>
    {extraFighterGroups.length>0&&<section className="profile-surface" aria-labelledby="profile-rankings-heading">
      <h2 id="profile-rankings-heading">マイキャラランキング</h2>
      <div className="profile-rankings-grid">
        {extraFighterGroups.map(({key,label,ranked})=><FighterGroup key={key} title={label} ids={details[key]} ranked={ranked}/>)}
      </div>
    </section>}
    <ProfileTierList list={details.tierList} editAction={tierEditAction}/>
    <section className="profile-surface" aria-labelledby="profile-stats-title">
      <small>BATTLE RECORD</small><h2 id="profile-stats-title">特おまの戦績</h2>
      {!stats?<p>戦績は公開されていません。</p>:<>
        {stats.games===0?<p>集計できる対戦記録はまだありません。</p>:<>
          <dl className="profile-stat-grid">
            <div><dt>試合</dt><dd>{stats.games}<small> 戦</small></dd><span>{stats.wins}勝 {stats.games-stats.wins}敗</span></div>
            <div><dt>勝率</dt><dd>{Math.round(stats.wins/stats.games*100)}<small>%</small></dd><span>記録済みの試合</span></div>
            <div><dt>ラウンド</dt><dd>{stats.roundWins}<small> 勝</small></dd><span>完了 {stats.rounds}ラウンド</span></div>
            <div><dt>ストック</dt><dd>{stats.taken}</dd><span>獲得 · 失った数 {stats.lost}</span></div>
          </dl>
          <div className="profile-matchup-grid">
            <MatchupList title="よく使ったキャラ" rows={stats.mostPlayed}/>
            <MatchupList title="記録上、負けが多い相手キャラ" rows={stats.toughMatchups}/>
          </div>
        </>}
        <p className="profile-stat-time">更新 {updatedAt.format(stats.updatedAt)}</p>
        {own&&<button type="button" className="secondary" disabled={busy} onClick={onSync}>戦績を更新</button>}
      </>}
    </section>
    <details className="profile-surface profile-footprints">
      <summary>足あと <strong>{profile.visits}件</strong></summary>
      <p>登録済みの訪問を数え、名前はキリ番を踏んだ人だけ表示します。</p>
      {profile.milestones.length>0&&<ul>{[...profile.milestones].reverse().map(hit=><li key={hit.number}><strong>{hit.number}番</strong>　{hit.name}</li>)}</ul>}
    </details>
  </div>;
}
