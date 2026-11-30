'use client';

import {useEffect,useRef,useState} from 'react';
import GachaShop from './gacha/shop';
import {FighterImage} from './fighter-image';
import type {NavigationAccount} from './community/navigation-account';

const destinations=[
  {id:'draft',label:'特おま',href:'/'},
  {id:'ranking',label:'おまよわ番付',href:'/omayowa'},
] as const;

function PlayerMenu({account}:{account:NavigationAccount}){
  const {profile,provider}=account;
  const menu=useRef<HTMLDetailsElement>(null);
  const name=profile?.name??'ログイン中';

  useEffect(()=>{
    function closeOutside(event:PointerEvent){
      if(menu.current?.open&&event.target instanceof Node&&!menu.current.contains(event.target))menu.current.open=false;
    }
    document.addEventListener('pointerdown',closeOutside);
    return ()=>document.removeEventListener('pointerdown',closeOutside);
  },[]);

  return <details className="site-player-menu" ref={menu} onKeyDown={event=>{
    if(event.key!=='Escape'||!menu.current?.open)return;
    event.preventDefault();
    menu.current.open=false;
    menu.current.querySelector('summary')?.focus();
  }}>
    <summary>
      {profile?.icon!==null&&profile?.icon!==undefined
        ?<FighterImage fighter={profile.icon} thumbnail className="site-player-icon"/>
        :<span className="site-player-initial" aria-hidden="true">{profile?Array.from(name)[0]:'●'}</span>}
      <span className="site-player-label"><strong>{name}</strong>{profile?.titleName&&<small>{profile.titleName}</small>}</span>
      <span className="site-player-chevron" aria-hidden="true">⌄</span>
    </summary>
    <div className="site-player-actions">
      <a href="/community" onClick={()=>{if(menu.current)menu.current.open=false;}}>交流帳</a>
      {profile&&<a href="/community?myFriends=1">マイとも一覧</a>}
      <a href={profile?'/community?profile='+profile.id:'/community#community-account'}
        onClick={()=>{if(menu.current)menu.current.open=false;}}>
        {profile?'自分のプロフィール':'プロフィールを作る'}
      </a>
      {provider==='discord'?<form method="post" action="/api/community/discord/logout" target="_top">
        <button type="submit">ログアウト</button>
      </form>:<a href="/signout-with-chatgpt?return_to=%2Fcommunity" target="_top">ログアウト</a>}
    </div>
  </details>;
}

export default function SiteNavigation({current,roomReturn,returnLabel,account,showGuestNote=false}:{
  current:typeof destinations[number]['id']|'community'|'flow'|'teams';
  roomReturn?:string;
  returnLabel?:string;
  account?:NavigationAccount|null;
  showGuestNote?:boolean;
}){
  const [session,setSession]=useState<NavigationAccount|null>(null);
  const fetchAccount=account===undefined;

  useEffect(()=>{
    if(!fetchAccount)return;
    const controller=new AbortController();
    async function loadAccount(){
      try{
        const response=await fetch('/api/community?mode=account',{signal:controller.signal});
        if(response.ok)setSession(await response.json() as NavigationAccount);
      }catch{
        // Navigation remains available when the account service is temporarily unavailable.
      }
    }
    void loadAccount();
    return ()=>controller.abort();
  },[fetchAccount]);

  const visibleAccount=fetchAccount?session:account;
  return <header className="site-navigation">
    <div className="site-navigation-inner">
      <nav className="site-navigation-pages" aria-label="ゲームを選ぶ">
        {destinations.map(({id,label,href})=><a key={id} href={href} aria-current={current===id?'location':undefined}>{label}</a>)}
      </nav>
      {roomReturn&&<a className="site-navigation-return" href={roomReturn}>{returnLabel??'対戦部屋に戻る'}</a>}
      <div className="site-navigation-actions">
        <GachaShop/>
        {visibleAccount?.provider?<PlayerMenu account={visibleAccount}/>:
          <a className="site-navigation-login" href="/community#community-account" aria-label="交流帳のログイン・登録">
            交流帳にログイン
          </a>}
      </div>
    </div>
    {showGuestNote&&!visibleAccount?.provider&&<p className="site-guest-note">
      <strong>対戦・観戦はログイン不要。</strong><span>ログインすると交流帳でプロフィールや対戦日記を公開できます。</span>
    </p>}
  </header>;
}
