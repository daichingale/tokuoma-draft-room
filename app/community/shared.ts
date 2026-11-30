import type {ProfileDetails,ProfileStats} from './profile-data';

export type Profile={id:string;name:string;bio:string;title:string|null;titleName:string|null;details:ProfileDetails;stats:ProfileStats|null;visits:number;milestones:{number:number;name:string}[]};
export type Introduction={author:string;name:string;body:string;approved:number};
export type Card={names:string[];picks:number[][];winner:number|null;round:number};
export type Diary={id:string;author:string;name:string;card:Card;body:string;created:number};

export const isUuid=(value:unknown):value is string=>typeof value==='string'&&/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(value);
export const isRoomId=(value:unknown):value is string=>typeof value==='string'&&/^[a-f\d]{24}$/i.test(value);
export const isMatchMilestone=(number:number)=>[10,25,50,100].includes(number);
export function tokyoDay(){
  return new Date(Date.now()+9*60*60*1000).toISOString().slice(0,10);
}
export function dailyPrompt(day:string){
  const prompts=[
    '先鋒で相手から1ストック以上取ろう',
    '候補に重量級が出たら、1体選出してみよう',
    'いつもと違うキャラを大将に置いてみよう',
    '中堅で相手を1体倒そう',
    '候補から普段使わないキャラを1体選出しよう',
    '大将で相手から1ストック以上取ろう',
    '対戦相手の今日いちばん意外だった選出を覚えておこう',
  ];
  return prompts[Math.floor(Date.parse(day)/86_400_000)%prompts.length];
}
