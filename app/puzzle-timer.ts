'use client';

import {useEffect,useRef,useState} from 'react';

export function formatPuzzleTime(ms:number){
  const seconds=Math.floor(ms/1000);
  return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
}

export function usePuzzleTimer(open:boolean,started:boolean,ended:boolean,won:boolean,recordKey:string){
  const elapsed=useRef(0),running=useRef<number|null>(null),saved=useRef(false);
  const [display,setDisplay]=useState(0);
  const [finishedTime,setFinishedTime]=useState<number|null>(null);
  const [best,setBest]=useState<number|null>(null);

  useEffect(()=>{
    try{
      const value=Number(localStorage.getItem(recordKey));
      setBest(value>0&&Number.isFinite(value)?value:null);
    }catch{setBest(null);}
  },[recordKey]);

  useEffect(()=>{
    if(!open||!started||ended)return;
    running.current=performance.now();
    const interval=window.setInterval(()=>{
      setDisplay(elapsed.current+performance.now()-running.current!);
    },200);
    return ()=>{
      window.clearInterval(interval);
      elapsed.current+=performance.now()-running.current!;
      running.current=null;
    };
  },[open,started,ended]);

  useEffect(()=>{
    if(!started)return;
    setDisplay(elapsed.current);
    if(!won||saved.current)return;
    saved.current=true;
    const time=Math.max(1,Math.round(elapsed.current));
    setFinishedTime(time);
    try{
      const previous=Number(localStorage.getItem(recordKey));
      const fastest=previous>0&&Number.isFinite(previous)?Math.min(previous,time):time;
      localStorage.setItem(recordKey,String(fastest));
      setBest(fastest);
    }catch{setBest(previous=>previous===null?time:Math.min(previous,time));}
  },[started,open,ended,won,recordKey]);

  return {display,best,finishedTime};
}
