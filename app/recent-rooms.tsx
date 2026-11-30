'use client';
import {useEffect,useState} from 'react';
const key='tokuoma-recent-rooms';
type Recent={href:string;label:string;at:number};

function read():Recent[]{
  try{
    const data:unknown=JSON.parse(localStorage.getItem(key)??'[]');
    return Array.isArray(data)?data.filter((room):room is Recent=>typeof room?.href==='string'&&
      /^(\/\?room=[a-f0-9-]+|\/teams\?room=[a-f0-9-]+|\/omayowa\?board=[a-f0-9-]+)$/.test(room.href)&&
      typeof room.label==='string'&&typeof room.at==='number'&&
      (room.href.startsWith('/omayowa')||room.at>Date.now()-86400000)).slice(0,8):[];
  }catch{return [];}
}
export function rememberRoom(href:string,label:string){
  try{localStorage.setItem(key,JSON.stringify([{href,label,at:Date.now()},...read().filter(room=>room.href!==href)].slice(0,8)));}
  catch{/* Browsing without storage still supports rooms. */}
}
export default function RecentRooms(){
  const [rooms,setRooms]=useState<Recent[]>([]);
  useEffect(()=>{setRooms(read());},[]);
  if(!rooms.length)return null;
  return <section className="panel recent-rooms"><h2>最近入った部屋</h2><ul>{rooms.map(room=><li key={room.href}>
    <a href={room.href}>{room.label} <span aria-hidden="true">→</span></a>
  </li>)}</ul></section>;
}
