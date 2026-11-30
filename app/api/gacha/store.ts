import {env} from 'cloudflare:workers';
import {rewardById,type GachaCategory} from '../../gacha-catalog';

export const isPlayerToken=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9-]{36}$/i.test(value);

export async function equippedReward(player:string,category:Exclude<GachaCategory,'quote'>){
  const id=await env.DB!.prepare('SELECT item FROM gacha_equipment WHERE player=? AND category=?')
    .bind(player,category).first<string>('item');
  const reward=id&&rewardById.get(id);
  return reward&&reward.category===category?reward:null;
}

export async function ownedQuote(player:string,id:unknown){
  if(typeof id!=='string')return null;
  const reward=rewardById.get(id);
  if(reward?.category!=='quote')return null;
  const owned=await env.DB!.prepare('SELECT 1 FROM gacha_draws WHERE player=? AND item=?').bind(player,id).first();
  return owned?reward:null;
}

export async function entranceEvents(players:{token:string;name:string}[]){
  const events=await Promise.all(players.map(async player=>{
    const reward=await equippedReward(player.token,'entrance');
    return reward?{id:crypto.randomUUID(),text:player.name,createdAt:Date.now(),style:reward.id}:null;
  }));
  return events.flatMap(event=>event?[event]:[]);
}
