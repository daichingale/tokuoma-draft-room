'use client';

import {useCallback,useEffect,useRef,useState} from 'react';
import {FighterImage} from '../fighter-image';
import SiteNavigation from '../site-navigation';
import {syncMiniGameResults} from '../mini-game-title-sync';
import LoadingStatus from '../loading-status';
import {PlayerProfile,ProfileEditor} from './player-profile';
import {defaultProfileDetails} from './profile-data';
import type {NavigationProfile} from './navigation-account';
import TitleCollection from './title-collection';
import type {TitleEntry} from './profile-titles';
import {dailyPrompt,isRoomId,isUuid,type Diary,type Introduction,type Profile} from './shared';

type Community={signedIn:boolean;provider:'discord'|'chatgpt'|null;discordAvailable:boolean;me:(Pick<Profile,'id'|'name'|'bio'|'details'>&{showStats:boolean;navigation:NavigationProfile})|null;day:string;profile:Profile|null;profiles:Pick<Profile,'id'|'name'|'bio'|'details'|'title'|'titleName'>[];titleCollection:TitleEntry[];friends:NavigationProfile[];isFriend:boolean;intros:Introduction[];diaries:Diary[]};
const discordMessages:Record<string,string>={
  ok:'Discordでログインしました。',linked:'このプロフィールにDiscordを連携しました。',
  unavailable:'Discordログインは準備中です。',cancelled:'Discordログインをキャンセルしました。',
  'link-signin':'同じChatGPTアカウントでログインしてから連携してください。',
  'linked-elsewhere':'このDiscordアカウントは別のプロフィールと紐づいています。',
  invalid:'ログインの有効期限が切れたか、別の画面から開かれました。もう一度お試しください。',
  failed:'Discordログインに失敗しました。時間をおいてお試しください。',
};
const profileUrl=(id:string)=>'/community?profile='+id;
function playerToken(){
  const token=localStorage.getItem('tokuoma-player')??crypto.randomUUID();
  localStorage.setItem('tokuoma-player',token);
  return token;
}

const pendingCommunityLabels:Record<string,string>={
  profile:'プロフィールを保存しています…',diary:'対戦日記を公開しています…',
  introduce:'紹介文を送信しています…',refreshProfileStats:'戦績を集計しています…',
  refreshProfileTitles:'称号を確認しています…',setFriend:'マイともを更新しています…',
};

export default function CommunityPage(){
  const [query,setQuery]=useState<string|null>(null);
  const [data,setData]=useState<Community|null>(null);
  const [pendingAction,setPendingAction]=useState<string|null>(null);
  const busy=pendingAction!==null;
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [name,setName]=useState('');
  const [bio,setBio]=useState('');
  const [details,setDetails]=useState(defaultProfileDetails);
  const [showStats,setShowStats]=useState(false);
  const editSettings=useRef<HTMLDetailsElement>(null);
  const [intro,setIntro]=useState('');
  const [selectedIntros,setSelectedIntros]=useState<string[]>([]);
  const [note,setNote]=useState('');
  const params=new URLSearchParams(query??'');
  const target=params.get('profile');
  const friendsPage=params.get('myFriends')==='1';
  const room=params.get('room');
  const round=Number(params.get('round'));
  const composing=isRoomId(room)&&Number.isInteger(round)&&round>0;
  const discordResult=params.get('discord');
  params.delete('discord');
  const returnTo='/community'+(params.size?'?'+params.toString():'');
  const discordStart='/api/community/discord/start?return_to='+encodeURIComponent(returnTo);
  const board=params.get('board');
  const roomLink=isRoomId(room)?'/?room='+room:isUuid(board)?'/omayowa?board='+board:undefined;

  useEffect(()=>setQuery(location.search.slice(1)),[]);
  const load=useCallback(async(signal?:AbortSignal)=>{
    const res=await fetch('/api/community?'+query,{signal});
    const result=await res.json() as Community & {error?:string};
    if(!res.ok)throw Error(result.error);
    setData(result);
    return result;
  },[query]);

  const post=useCallback(async(payload:Record<string,unknown>,signal?:AbortSignal)=>{
    const token=playerToken();
    if(payload.action==='refreshProfileTitles')await syncMiniGameResults();
    const res=await fetch('/api/community',{method:'POST',headers:{'Content-Type':'application/json','X-Player-Token':token},body:JSON.stringify(payload),signal});
    const result=await res.json() as {error?:string};
    if(!res.ok)throw Error(result.error);
  },[]);

  useEffect(()=>{
    if(query===null)return;
    const controller=new AbortController();
    const {signal}=controller;
    async function open(){
      try{
        const result=await load(signal);
        setName(result.me?.name??localStorage.getItem('tokuoma-name')??'');
        setBio(result.me?.bio??'');
        setDetails(result.me?.details??defaultProfileDetails);
        setShowStats(result.me?.showStats??false);
        if(result.me&&result.profile){
          const action=result.me.id===result.profile.id?'refreshProfileTitles':'visit';
          try{
            await post({action,target:result.profile.id},signal);
            await load(signal);
          }catch{
            // The profile can still be viewed if an auxiliary update fails.
          }
        }
      }catch(cause){
        if(!signal.aborted)setError(cause instanceof Error?cause.message:'読み込みに失敗しました。');
      }
    }
    void open();
    return ()=>controller.abort();
  },[load,post,query]);

  async function save(payload:Record<string,unknown>,message:string){
    if(busy)return false;
    setPendingAction(String(payload.action));setError('');setNotice('');
    try{
      await post(payload);
      if(payload.action==='profile'&&target===data?.me?.id){
        await post({action:'refreshProfileTitles'}).catch(()=>{});
      }
      await load();
      setNotice(message);
      return true;
    }
    catch(cause){setError(cause instanceof Error?cause.message:'保存に失敗しました。');return false;}
    finally{setPendingAction(null);}
  }
  async function deleteIntroductions(authors:string[]|'all'){
    const description=authors==='all'?'届いた紹介文をすべて':`紹介文を${authors.length}件`;
    if(!window.confirm(`${description}削除しますか？`))return;
    const payload=authors==='all'?{all:true}:{authors};
    if(await save({action:'deleteIntroductions',...payload},'紹介文を削除しました。')){
      setSelectedIntros(current=>authors==='all'?[]:current.filter(author=>!authors.includes(author)));
    }
  }

  const own=!!data?.profile&&data.profile.id===data.me?.id;
  const signIn=<div className="seat-actions">
    {data?.discordAvailable
      ?<a className="primary community-button" target="_top" href={discordStart}>Discordでログイン・登録</a>
      :<small>Discordログインは準備中です。</small>}
    <a className="secondary community-button" target="_top" href={'/signin-with-chatgpt?return_to='+encodeURIComponent(returnTo)}>ChatGPTでログイン</a>
  </div>;
  return <main className="community-page">
    <SiteNavigation current="community" roomReturn={roomLink}
      account={data?{provider:data.provider,profile:data.me?.navigation??null}:null}/>
    <div className="wrap community-wrap">
      <div className="community-heading">{!target&&<h1>{friendsPage?'マイとも一覧':'特おま交流帳'}</h1>}
        <nav aria-label="交流帳"><a href="/community">みんなの交流帳</a>{data?.me&&<><a href={profileUrl(data.me.id)}>自分のプロフィール</a><a href="/community?myFriends=1" aria-current={friendsPage?'page':undefined}>マイとも一覧</a></>}</nav>
      </div>
      {error&&<p className="error" role="alert">{error}</p>}
      {notice&&<p role="status">{notice}</p>}
      {discordResult&&Object.hasOwn(discordMessages,discordResult)&&<p role="status">{discordMessages[discordResult]}</p>}
      {data?.profile&&<PlayerProfile profile={data.profile} own={own} busy={busy}
        tierEditAction={own?<a className="secondary community-button" href="#profile-tier-editor" onClick={()=>{
          if(editSettings.current){
            editSettings.current.open=true;
            const editor=editSettings.current.querySelector<HTMLDetailsElement>('#profile-tier-editor');
            if(editor)editor.open=true;
          }
        }}>TierMakerを開く</a>:undefined}
        onSync={()=>void save({action:'refreshProfileStats'},'戦績を更新しました。')}
        actions={own?<div className="profile-banner-actions">
          <a className="secondary community-button" href="#community-account" onClick={()=>{
            if(editSettings.current)editSettings.current.open=true;
          }}>プロフィールを編集</a>
          <a className="secondary community-button" href="#profile-title-collection">称号を変える</a>
        </div>:<div className="profile-banner-actions">
          {data.me&&<button className={data.isFriend?'secondary':'primary'} type="button" disabled={busy}
            onClick={()=>void save({action:'setFriend',target:data.profile?.id,enabled:!data.isFriend},
              data.isFriend?'マイともから外しました。':'マイともに登録しました。')}>
            {data.isFriend?'✓ マイとも登録済み · 解除':'＋ マイとも登録'}
          </button>}
          <a className="secondary community-button" href="#community-introductions">紹介文を書く</a>
        </div>}/>}
      {own&&data?.profile&&<TitleCollection entries={data.titleCollection} active={data.profile.title} theme={data.profile.details.theme} busy={busy}
        onChange={title=>void save({action:'equipProfileTitle',title},title?'称号を変更しました。':'称号を外しました。')}
        onRefresh={()=>void save({action:'refreshProfileTitles'},'称号の獲得状況を更新しました。')}/>}

        {((!target&&(!friendsPage||!data?.me))||composing||own)&&<section id="community-account" className="panel" aria-labelledby="community-account-title"><h2 id="community-account-title">{data?.signedIn?'プロフィール設定':'交流帳にログイン・登録'}</h2>
          {data?<>
          {data.provider==='chatgpt'&&data.me&&data.discordAvailable&&<p>
            <a href={discordStart+'&link=1'} target="_top">このプロフィールにDiscordを連携</a>
            <small> · 今のプロフィールと日記を引き継げます。</small>
          </p>}
          {!data.signedIn?<><p>特おまとおまよわ番付は、ログインなしで対戦・観戦できます。ログインすると、交流帳でプロフィールを作ったり、紹介文や対戦日記を書いたりできます。</p>{signIn}</>:
            <details ref={editSettings} className="profile-edit-disclosure" open={!data.me}>
              <summary>{data.me?'公開プロフィールを編集する':'プロフィールを入力する'}</summary>
              <ProfileEditor name={name} bio={bio} details={details} showStats={showStats}
                onName={setName} onBio={setBio} onDetails={setDetails} onShowStats={setShowStats}
                submit={event=>{event.preventDefault();void save({action:'profile',name,bio,details,showStats},'プロフィールを保存しました。');}}
                busy={busy} existing={!!data.me}/>
            </details>}
          </>:!error&&<LoadingStatus label="交流帳を読み込んでいます…"/>}
        </section>}
      {!data&&target&&!composing&&!error&&<LoadingStatus label="プロフィールを読み込んでいます…"/>}
      {pendingAction&&<LoadingStatus floating label={pendingCommunityLabels[pendingAction]??'変更を保存しています…'}/>}
      {data&&<>
        {!target&&!friendsPage&&<section className="panel"><h2>今日のお題</h2><p>{dailyPrompt(data.day)}</p><small>できたら、今日の対戦日記に残そう。</small></section>}
        {target&&!data.profile&&<p>プロフィールが見つかりません。</p>}
        {composing&&<section className="panel"><h2>ラウンド {round} の対戦日記</h2>
          {data.me?<form className="community-form" onSubmit={event=>{event.preventDefault();void save({action:'diary',room,round,body:note},'対戦日記を公開しました。').then(ok=>{if(ok)setNote('');});}}>
            <p>選出と勝敗が載った対戦カードが自動で付きます。同じラウンドに書き直すと、前の日記が更新されます。</p>
            <label>この一戦の思い出<textarea required maxLength={700} value={note} onChange={event=>setNote(event.target.value)}/></label>
            <button className="primary" disabled={busy}>対戦日記を公開</button>
          </form>:<p>上の欄で登録すると、この対戦の日記を公開できます。</p>}
        </section>}
        {data.profile&&<section id="community-introductions" className="panel" aria-labelledby="community-intro-title">
          <h2 id="community-intro-title">もらった紹介文</h2>
          {!own&&(data.me?<form className="community-form" onSubmit={event=>{event.preventDefault();void save({action:'introduce',target,body:intro},'紹介文を送りました。相手が承認すると公開されます。').then(ok=>{if(ok)setIntro('');});}}>
            <label>{data.profile.name}さんに紹介文を書く<textarea required maxLength={240} value={intro} onChange={event=>setIntro(event.target.value)}/></label>
            <button className="secondary" disabled={busy}>紹介文を贈る</button>
          </form>:data.signedIn?<a href="/community">プロフィールを作って紹介文を書く</a>:signIn)}
          {own&&data.intros.length>0&&<div className="seat-actions community-intro-actions">
            <button type="button" className="secondary" disabled={busy||selectedIntros.length===0}
              onClick={()=>void deleteIntroductions(selectedIntros)}>選択した{selectedIntros.length}件を削除</button>
            <button type="button" className="danger-button" disabled={busy}
              onClick={()=>void deleteIntroductions('all')}>すべて削除</button>
          </div>}
          {data.intros.length===0&&<p>紹介文はまだありません。</p>}
          <ul className="community-list">{data.intros.map(item=><li key={item.author}>
            <div className="community-intro-meta">
              {own&&<input type="checkbox" checked={selectedIntros.includes(item.author)} disabled={busy} aria-label={item.name+'の紹介文を選択'}
                onChange={event=>{
                  const checked=event.target.checked;
                  setSelectedIntros(current=>checked?[...current,item.author]:current.filter(author=>author!==item.author));
                }}/>}
              <a href={profileUrl(item.author)}>{item.name}</a>{!item.approved&&<small>承認待ち</small>}
            </div>
            <p className="community-copy">{item.body}</p>
            {own&&<div className="seat-actions">
              <button type="button" className="secondary" disabled={busy} onClick={()=>void save({action:item.approved?'hideIntroduction':'approve',author:item.author},item.approved?'紹介文を非公開にしました。':'紹介文をプロフィールに載せました。')}>
                {item.approved?'非公開にする':'プロフィールに載せる'}
              </button>
              <button type="button" className="danger-button" disabled={busy} aria-label={item.name+'の紹介文を削除'}
                onClick={()=>void deleteIntroductions([item.author])}>削除</button>
            </div>}
          </li>)}</ul>
        </section>}
        {!target&&!friendsPage&&<section className="panel"><h2>プレイヤーのプロフィール</h2>
          {data.profiles.length?<ul className="profile-directory">{data.profiles.map(player=><li key={player.id}>
            <a href={profileUrl(player.id)} data-profile-theme={player.details.theme}>
              {player.details.favorite!==null?<FighterImage fighter={player.details.favorite} thumbnail/>:
                <span className="profile-directory-initial" aria-hidden="true">{Array.from(player.name)[0]}</span>}
              <span><strong>{player.name}</strong>{player.titleName&&<small className="profile-directory-title">{player.titleName}</small>}{player.details.playStyles.length>0?<small>{player.details.playStyles.slice(0,2).join('・')}</small>:player.details.style&&<small>{player.details.style}</small>}</span>
              <span aria-hidden="true">↗</span>
            </a>
          </li>)}</ul>:<p>プロフィールはまだありません。</p>}
        </section>}
        {friendsPage&&data.me&&<section className="panel" aria-label="登録したマイとも">
          <p>マイともは自分だけに表示されます。</p>
          {data.friends.length?<ul className="profile-directory">{data.friends.map(friend=><li key={friend.id}>
            <a href={profileUrl(friend.id)}>
              {friend.icon!==null?<FighterImage fighter={friend.icon} thumbnail/>:
                <span className="profile-directory-initial" aria-hidden="true">{Array.from(friend.name)[0]}</span>}
              <span><strong>{friend.name}</strong>{friend.titleName&&<small className="profile-directory-title">{friend.titleName}</small>}</span>
              <span aria-hidden="true">↗</span>
            </a>
          </li>)}</ul>:<p>まだ登録がありません。<a href="/community">交流帳</a>で相手のプロフィールを開き、「マイとも登録」を押してください。</p>}
        </section>}
        {!friendsPage&&<section className="panel"><h2>対戦日記</h2>
          {data.diaries.length===0&&<p>公開された日記はまだありません。</p>}
          <ul className="community-list">{data.diaries.map(diary=><li key={diary.id}>
            <div><a href={profileUrl(diary.author)}>{diary.name}</a> <small>{new Date(diary.created).toLocaleDateString('ja-JP',{timeZone:'Asia/Tokyo'})}</small></div>
            <p className="community-copy">{diary.body}</p>
            <div className="community-card" aria-label={`ラウンド${diary.card.round}の対戦カード`}>
              {diary.card.names.map((player,index)=><div key={index}><strong>{player}{diary.card.winner===index?' · 勝利':''}</strong>
                <div className="community-fighters">{diary.card.picks[index]?.map(fighter=><FighterImage key={fighter} fighter={fighter} thumbnail/>)}</div>
              </div>)}
            </div>
            {diary.author===data.me?.id&&<button className="secondary" type="button" disabled={busy} onClick={()=>{
              if(window.confirm('この日記を削除しますか？'))void save({action:'deleteDiary',id:diary.id},'日記を削除しました。');
            }}>日記を削除</button>}
          </li>)}</ul>
        </section>}
      </>}
    </div>
  </main>;
}
