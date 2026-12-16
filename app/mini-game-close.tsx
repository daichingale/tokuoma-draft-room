'use client';

import './mini-game-close.css';

export function closeMiniGameWindow(fallback:string){
  window.setTimeout(()=>location.replace(fallback),100);
  window.close();
}

export default function MiniGameClose({label,onClose,autoFocus=false}:{
  label:string;
  onClose:()=>void;
  autoFocus?:boolean;
}){
  return <button className="secondary mini-game-close" type="button" aria-label={label} title={label}
    autoFocus={autoFocus} onClick={onClose}>×</button>;
}
