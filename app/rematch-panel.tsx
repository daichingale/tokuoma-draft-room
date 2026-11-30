'use client';
import {useState} from 'react';
type Act=(action:string,extra?:Record<string,unknown>)=>Promise<boolean>;
export default function RematchPanel({room,act,busy}:{room:any;act:Act;busy:boolean}){
 const [confirming,setConfirming]=useState(false),me=room.players[room.me],other=room.players[1-room.me];
 async function confirm(){if(await act('again',{confirmed:true}))setConfirming(false);}
 return <section className="rematch-area" aria-labelledby="rematch-title"><div className="rematch-area-heading"><span aria-hidden="true">!</span><h2 id="rematch-title">再抽選</h2><small>現在の出場順を終了します</small></div><p>2人が確認すると、新しい5キャラを配り直します。対戦記録とコメントは残ります。</p>
 {me.again?<div role="status" className="rematch-bottom-status">再抽選を希望しました。友だちの確認を待っています。</div>:<>{other?.again&&<div role="status" aria-live="polite" className="rematch-bottom-status">友だちが再抽選を希望しています。あなたが確認すると、すぐに再抽選します。</div>}
 {confirming?<div className="rematch-confirm" role="group" aria-labelledby="rematch-confirm-title"><h3 id="rematch-confirm-title">現在の出場順を終了してよろしいですか？</h3><p>{other?.again?'確定すると、このまま次の抽選へ進みます。':'希望を送信し、友だちの確認を待ちます。'}</p><div><button className="cancel-rematch" disabled={busy} onClick={()=>setConfirming(false)}>戻る</button><button className="danger-button" disabled={busy} onClick={confirm}>{busy?'送信中…':other?.again?'確認して再抽選する':'確認して希望を送る'}</button></div></div>:<button className="danger-outline" disabled={busy} onClick={()=>setConfirming(true)}>{other?.again?'注意事項を確認して再抽選へ':'再抽選を希望する'}</button>}</>}
 </section>;
}
