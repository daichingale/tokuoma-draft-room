import {env} from 'cloudflare:workers';
import {getChatGPTUser} from '../chatgpt-auth';

export const discordSessionCookie='__Host-tokuoma-discord';
export const discordStateCookie='__Host-tokuoma-discord-oauth';
export const discordSessionSeconds=30*24*60*60;

export function readCookie(req:Request,name:string){
  const prefix=name+'=';
  const raw=req.headers.get('Cookie')?.split(';').map(part=>part.trim()).find(part=>part.startsWith(prefix));
  if(!raw)return null;
  try{return decodeURIComponent(raw.slice(prefix.length));}catch{return null;}
}

export function secureCookie(name:string,value:string,maxAge:number){
  return `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
}

export function discordConfigured(){
  return !!(env.DISCORD_CLIENT_ID&&env.DISCORD_CLIENT_SECRET);
}

export async function sha256(value:string){
  return new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));
}

export async function digest(value:string){
  return Array.from(await sha256(value),byte=>byte.toString(16).padStart(2,'0')).join('');
}

export async function communityIdentity(req:Request){
  const token=readCookie(req,discordSessionCookie);
  if(token&&/^[a-f0-9]{64}$/.test(token)){
    const owner=await env.DB!.prepare('SELECT owner FROM community_discord_sessions WHERE token=? AND expires>?')
      .bind(await digest(token),Date.now()).first<string>('owner');
    if(owner)return {userId:owner,provider:'discord' as const};
  }
  const native=await getChatGPTUser();
  return native?{userId:native.userId,provider:'chatgpt' as const}:null;
}
