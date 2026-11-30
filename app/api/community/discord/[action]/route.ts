import {env} from 'cloudflare:workers';
import {chatGPTSignOutPath,getChatGPTUser} from '../../../../chatgpt-auth';
import {digest,discordConfigured,discordSessionCookie,discordSessionSeconds,discordStateCookie,readCookie,secureCookie,sha256} from '../../../../community/identity';

const callbackPath='/api/community/discord/callback';
const lifetime=10*60;
const discordBase='https://discord.com';
type Attempt={state:string;verifier:string;expires:number;returnTo:string;linkOwner:string|null};

function randomToken(){
  return Array.from(crypto.getRandomValues(new Uint8Array(32)),byte=>byte.toString(16).padStart(2,'0')).join('');
}

function communityPath(value:string|null){
  if(!value)return '/community';
  try{
    const url=new URL(value,'https://local.invalid');
    return url.origin==='https://local.invalid'&&url.pathname==='/community'?url.pathname+url.search:'/community';
  }catch{return '/community';}
}

function redirect(path:string,cookies:string[]=[]){
  const headers=new Headers({Location:path,'Cache-Control':'no-store','Referrer-Policy':'no-referrer'});
  for(const cookie of cookies)headers.append('Set-Cookie',cookie);
  return new Response(null,{status:303,headers});
}

function finish(attempt:Attempt|null,result:string,session?:string){
  const url=new URL(communityPath(attempt?.returnTo??null),'https://local.invalid');
  url.searchParams.set('discord',result);
  const cookies=[secureCookie(discordStateCookie,'',0)];
  if(session)cookies.push(secureCookie(discordSessionCookie,session,discordSessionSeconds));
  return redirect(url.pathname+url.search,cookies);
}

export async function GET(req:Request){
  const url=new URL(req.url);
  if(url.pathname.endsWith('/start')){
    const returnTo=communityPath(url.searchParams.get('return_to'));
    const link=url.searchParams.get('link')==='1';
    const linkOwner=link?(await getChatGPTUser())?.userId??null:null;
    const attempt:Attempt={state:randomToken(),verifier:randomToken(),expires:Date.now()+lifetime*1000,returnTo,linkOwner};
    if(!discordConfigured())return finish(attempt,'unavailable');
    if(link&&!linkOwner)return finish(attempt,'link-signin');
    const challenge=btoa(String.fromCharCode(...await sha256(attempt.verifier))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
    const auth=new URL('/oauth2/authorize',discordBase);
    auth.search=new URLSearchParams({
      client_id:env.DISCORD_CLIENT_ID!,redirect_uri:url.origin+callbackPath,response_type:'code',scope:'identify',
      state:attempt.state,code_challenge:challenge,code_challenge_method:'S256',
    }).toString();
    return redirect(auth.href,[secureCookie(discordStateCookie,JSON.stringify(attempt),lifetime)]);
  }
  if(!url.pathname.endsWith('/callback'))return new Response(null,{status:404});
  let attempt:Attempt|null=null;
  try{
    const raw=readCookie(req,discordStateCookie);
    attempt=raw?JSON.parse(raw) as Attempt:null;
    const code=url.searchParams.get('code');
    const issuer=url.searchParams.get('iss');
    if(!attempt||attempt.expires<Date.now()||!attempt.state||attempt.state!==url.searchParams.get('state')||
        (issuer!==null&&issuer!==discordBase))return finish(attempt,'invalid');
    if(url.searchParams.get('error')==='access_denied')return finish(attempt,'cancelled');
    if(!code||!discordConfigured())return finish(attempt,'failed');
    if(attempt.linkOwner&&(await getChatGPTUser())?.userId!==attempt.linkOwner)return finish(attempt,'link-signin');

    const tokenRes=await fetch(discordBase+'/api/v10/oauth2/token',{
      method:'POST',redirect:'manual',headers:{'Content-Type':'application/x-www-form-urlencoded'},
      body:new URLSearchParams({client_id:env.DISCORD_CLIENT_ID!,client_secret:env.DISCORD_CLIENT_SECRET!,
        grant_type:'authorization_code',code,redirect_uri:url.origin+callbackPath,code_verifier:attempt.verifier}),
    });
    if(!tokenRes.ok)return finish(attempt,'failed');
    const token=await tokenRes.json() as {access_token?:string};
    if(typeof token.access_token!=='string')return finish(attempt,'failed');
    const meRes=await fetch(discordBase+'/api/v10/users/@me',{redirect:'manual',headers:{Authorization:'Bearer '+token.access_token}});
    if(!meRes.ok)return finish(attempt,'failed');
    const me=await meRes.json() as {id?:string};
    if(typeof me.id!=='string'||!/^\d{17,20}$/.test(me.id))return finish(attempt,'failed');

    const requestedOwner=attempt.linkOwner??'discord:'+me.id;
    await env.DB!.prepare('INSERT INTO community_discord_accounts(discord_id,owner) VALUES(?,?) ON CONFLICT DO NOTHING')
      .bind(me.id,requestedOwner).run();
    const owner=await env.DB!.prepare('SELECT owner FROM community_discord_accounts WHERE discord_id=?').bind(me.id).first<string>('owner');
    if(!owner||(attempt.linkOwner&&owner!==attempt.linkOwner))return finish(attempt,'linked-elsewhere');

    const session=randomToken();
    const now=Date.now();
    await env.DB!.batch([
      env.DB!.prepare('DELETE FROM community_discord_sessions WHERE expires<=?').bind(now),
      env.DB!.prepare('INSERT INTO community_discord_sessions(token,owner,expires) VALUES(?,?,?)')
        .bind(await digest(session),owner,now+discordSessionSeconds*1000),
    ]);
    return finish(attempt,attempt.linkOwner?'linked':'ok',session);
  }catch{return finish(attempt,'failed');}
}

export async function POST(req:Request){
  const url=new URL(req.url);
  if(!url.pathname.endsWith('/logout'))return new Response(null,{status:404});
  if(req.headers.get('Origin')!==url.origin)return new Response(null,{status:403});
  const session=readCookie(req,discordSessionCookie);
  if(session)await env.DB!.prepare('DELETE FROM community_discord_sessions WHERE token=?').bind(await digest(session)).run();
  const returnTo=(await getChatGPTUser())?chatGPTSignOutPath('/community'):'/community';
  return redirect(returnTo,[secureCookie(discordSessionCookie,'',0)]);
}
