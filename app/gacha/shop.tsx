'use client';

import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {gachaCatalog,gachaCategories,rankingGoal,rewardById,roundGoal,type GachaCategory} from '../gacha-catalog';
import LoadingStatus from '../loading-status';

type Collection={
  tickets:number; rounds:number; matches:number; free:boolean; owned:string[];
  equipped:Partial<Record<GachaCategory,string>>; item?:string|null; error?:string;
};

export async function shopRequest(player:string,body?:Record<string,unknown>,signal?:AbortSignal){
  const response=await fetch('/api/gacha',{
    method:body?'POST':'GET',headers:{'X-Player-Token':player,...(body?{'Content-Type':'application/json'}:{})},
    body:body?JSON.stringify(body):undefined,signal,
  });
  const result=await response.json() as Collection;
  if(!response.ok)throw Error(result.error??'売店に接続できませんでした。');
  return result;
}

export default function GachaShop(){
  const modal=useRef<HTMLDialogElement>(null);
  const request=useRef<string|null>(null);
  const [open,setOpen]=useState(false);
  const [data,setData]=useState<Collection|null>(null);
  const [error,setError]=useState('');
  const [pending,setPending]=useState(false);
  const [tab,setTab]=useState<GachaCategory>('entrance');
  const [reveal,setReveal]=useState('');
  const [preview,setPreview]=useState<{id:string;sequence:number}|null>(null);
  const result=rewardById.get(reveal);
  const sample=preview&&rewardById.get(preview.id);

  async function operate(body?:Record<string,unknown>){
    setPending(true);setError('');
    try{
      let token=localStorage.getItem('tokuoma-player');
      if(!token){
        token=crypto.randomUUID();
        localStorage.setItem('tokuoma-player',token);
      }
      const next=await shopRequest(token,body);
      setData(next);
      if(body?.action==='draw'){
        request.current=null;
        if(next.item){
          setReveal(next.item);
          const item=rewardById.get(next.item);
          if(item)setTab(item.category);
        }
      }
    }catch(e){setError(e instanceof Error?e.message:'売店に接続できませんでした。');}
    finally{setPending(false);}
  }

  useEffect(()=>{
    if(open&&!modal.current?.open)modal.current?.showModal();
  },[open]);

  return <>
    <button className="shop-trigger" type="button" onClick={()=>{setOpen(true);setReveal('');void operate();}}>売店</button>
    <dialog className="shop-dialog" ref={modal} onClose={()=>{setOpen(false);setPreview(null);}} aria-labelledby="shop-title">
      {open&&<div className="shop-shell">
        <header className="shop-header"><h2 id="shop-title">特おま売店</h2>
          <button type="button" className="secondary" onClick={()=>modal.current?.close()} autoFocus>閉じる</button></header>
        {error&&<p className="error" role="alert">{error} <button className="secondary" disabled={pending} onClick={()=>void operate()}>再読み込み</button></p>}
        {!data&&pending&&<LoadingStatus label="売店を読み込み中…"/>}
        {data&&<>
          <section className="shop-draw" aria-label="無料ガチャ">
            <div className="shop-balance"><span>今日の無料分 <b>{data.free?'1回':'使用済み'}</b></span><span>対戦で貯めた分 <b>{data.tickets}回</b></span></div>
            <button className="primary" type="button" disabled={pending||(!data.free&&data.tickets===0)||data.owned.length>=gachaCatalog.length}
              onClick={()=>{request.current??=crypto.randomUUID();void operate({action:'draw',request:request.current});}}>
              {data.owned.length>=gachaCatalog.length?'全アイテム獲得！':pending?'更新中…':data.free?'無料で1回引く':data.tickets?'貯めた分で1回引く':'次の無料分を待つ'}
            </button>
            <small>無料分は日本時間0時に更新。引くと未入手アイテムが1つ当たります。</small>
            <div className="shop-goals">
              <div><span>特おまラウンド</span><progress value={data.rounds%roundGoal} max={roundGoal} aria-label="特おまラウンドの進み具合"/><b>{data.rounds%roundGoal}/{roundGoal}</b></div>
              <div><span>おまよわ番付</span><progress value={data.matches%rankingGoal} max={rankingGoal} aria-label="おまよわ番付の進み具合"/><b>{data.matches%rankingGoal}/{rankingGoal}</b></div>
            </div>
          </section>
          <div role="status" aria-live="polite">
            {result&&<div className="shop-reveal" key={result.id} style={{'--reward-color':result.color} as CSSProperties}>
              <span aria-hidden="true">{result.icon}</span><div><small>{gachaCategories[result.category]}を獲得！</small><strong>{result.title}</strong></div>
            </div>}
          </div>
          <section aria-labelledby="shop-collection-title">
            <h3 id="shop-collection-title">コレクション <small>{data.owned.length}/{gachaCatalog.length}</small></h3>
            <div className="shop-tabs" role="group" aria-label="コレクションの種類">
              {(Object.keys(gachaCategories) as GachaCategory[]).map(category=><button key={category} className="secondary"
                type="button" aria-pressed={tab===category} onClick={()=>{setTab(category);setPreview(null);}}>{gachaCategories[category]}</button>)}
            </div>
            <div className="shop-cards">{gachaCatalog.filter(item=>item.category===tab).map(item=>{
              const owned=data.owned.includes(item.id);
              const equipped=data.equipped[tab]===item.id;
              return <article className="shop-card" data-owned={owned} key={item.id} style={{'--reward-color':item.color} as CSSProperties}>
                <span className="shop-item-icon" aria-hidden="true">{owned?item.icon:'?'}</span>
                <strong>{owned?item.title:'？？？'}</strong>
                {!owned?<small>未入手</small>:tab==='quote'?<small>{item.text} · コメント欄で使えます</small>:
                  <div className="shop-item-actions">
                    <button type="button" className="secondary" onClick={()=>setPreview(current=>({id:item.id,sequence:(current?.sequence??0)+1}))}>試す</button>
                    <button type="button" className="secondary" disabled={pending} aria-pressed={equipped}
                      onClick={()=>void operate({action:'equip',category:tab,item:equipped?null:item.id})}>{equipped?'装備中 · 外す':'装備する'}</button>
                  </div>}
              </article>;
            })}</div>
            {sample&&preview&&<div className="shop-sample" style={{'--reward-color':sample.color} as CSSProperties} role="status">
              <div key={preview.sequence} className="shop-sample-effect">{sample.icon} <strong>{sample.title}</strong> {sample.icon}</div>
            </div>}
          </section>
          <small className="muted">コレクションはこのブラウザのプレイヤー情報に保存されます。</small>
        </>}
      </div>}
    </dialog>
  </>;
}
