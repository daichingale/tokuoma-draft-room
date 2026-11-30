'use client';

import {useEffect,useState} from 'react';
import {dailyPrompt,tokyoDay} from './shared';

type RoomProfile={id:string;name:string;member:number;roomName:string};
type RoomKind='room'|'board';

export function useRoomProfiles(kind:RoomKind,id:string,token:string,joined:boolean,memberCount:number){
  const [result,setResult]=useState<{id:string;profiles:RoomProfile[]}|null>(null);
  useEffect(()=>{
    if(!joined||!id||!token)return;
    const controller=new AbortController();
    const {signal}=controller;
    const headers={'X-Player-Token':token};
    let timer:number|undefined;
    let loading=false;
    async function load(link=false){
      if(loading||signal.aborted)return;
      loading=true;
      window.clearTimeout(timer);
      try{
        if(link)await fetch('/api/community',{
          method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({action:'linkRoomProfile'}),signal,
        });
        const response=await fetch('/api/community?mode=room&'+kind+'='+encodeURIComponent(id),{headers,signal});
        if(response.ok){
          const data=await response.json() as {profiles:RoomProfile[]};
          if(!signal.aborted)setResult({id,profiles:data.profiles});
        }
      }catch{
        // Profile discovery is optional and should not interrupt a match.
      }finally{
        loading=false;
        if(!signal.aborted)timer=window.setTimeout(load,document.hidden?30_000:12_000);
      }
    }
    function resume(){if(!document.hidden)void load(true);}
    void load(true);
    document.addEventListener('visibilitychange',resume);
    return ()=>{
      controller.abort();
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange',resume);
    };
  },[kind,id,token,joined,memberCount]);
  const profiles=result?.id===id?result.profiles:[];
  const links:Record<string,string>=Object.create(null);
  for(const profile of profiles){
    const key=kind==='room'?profile.member:profile.roomName;
    links[key]='/community?profile='+profile.id+'&'+kind+'='+encodeURIComponent(id);
  }
  return {profiles,links};
}

export function RoomCommunity({id,profiles,members}:{id:string;profiles:RoomProfile[];members:{name:string;left:boolean}[]}){
  return <details className="panel omayowa-disclosure">
    <summary>参加者のプロフィール・今日のお題</summary>
    <p><strong>今日のお題</strong>　{dailyPrompt(tokyoDay())}</p>
    {profiles.length?<ul className="community-list">{profiles.map(profile=>
      members[profile.member]?.left?null:<li key={profile.id}><a href={'/community?profile='+profile.id+'&room='+id}>{members[profile.member]?.name??profile.name}のプロフィール</a></li>)}</ul>:
      <p>公開プロフィールを作成した参加者はまだいません。</p>}
    <a href={'/community?room='+id}>交流帳・プロフィール登録</a>
  </details>;
}
