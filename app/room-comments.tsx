'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {shopRequest} from './gacha/shop';
import {rewardById} from './gacha-catalog';
import ReactionPicker from './reaction-picker';
import type {FlyingComment} from './flying-comments';

type Comment=FlyingComment&({author:number}|{player:string});
const clock=new Intl.DateTimeFormat('ja-JP',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Tokyo'});

export default function RoomComments({comments,members=[],member,act,busy,quotes,open,onClose,showFlying,onShowFlying,allowText=true,retention=200,preview=false,onOpen,token}:{
  comments:Comment[];
  token?:string;
  members?:{name:string}[];
  member:number|string|null;
  allowText?:boolean;
  retention?:number;
  act:(action:string,extra:Record<string,unknown>)=>Promise<boolean>;
  busy:boolean;
  quotes?:string[];
  open:boolean;
  preview?:boolean;
  onOpen?:()=>void;
  onClose:()=>void;
  showFlying:boolean;
  onShowFlying:(value:boolean)=>void;
}){
  const [text,setText]=useState('');
  const [showCards,setShowCards]=useState(false);
  const [cards,setCards]=useState<string[]>([]);
  const [cardStatus,setCardStatus]=useState('');
  useEffect(()=>{
    if(!showCards||(!open&&!preview)||!token)return;
    const controller=new AbortController();
    setCardStatus('読み込み中…');
    shopRequest(token,undefined,controller.signal).then(data=>{
      setCards(data.owned.filter(id=>rewardById.get(id)?.category==='quote'));
      setCardStatus('');
    }).catch(()=>{if(!controller.signal.aborted)setCardStatus('語録カードを読み込めませんでした。');});
    return ()=>controller.abort();
  },[showCards,open,preview,token]);
  const [commentId,setCommentId]=useState('');
  const heading=useRef<HTMLHeadingElement>(null);
  const openButton=useRef<HTMLButtonElement>(null);
  const log=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(open)heading.current?.focus();
  },[open]);
  useEffect(()=>{
    if((open||preview)&&log.current)log.current.scrollTop=log.current.scrollHeight;
  },[open,preview,comments.at(-1)?.id]);

  async function send(event:FormEvent){
    event.preventDefault();
    if(busy||!text.trim())return;
    const id=commentId||crypto.randomUUID();
    setCommentId(id);
    if(await act('comment',{entryId:id,text})){
      setText('');setCommentId('');
    }
  }

  const compact=preview&&!open;
  const visibleComments=compact?comments.slice(-3):comments;

  return <section className="panel comments-panel room-comments" data-compact={compact||undefined} id="tokuoma-comments" aria-labelledby="room-comments-title" hidden={!open&&!preview}>
    {(open||preview)&&<>
      <div className="room-comments-heading"><h2 ref={heading} tabIndex={-1} id="room-comments-title">{compact?'待ち時間のコメント':'コメント'} <small>{comments.length}件</small></h2>
        {compact
          ?<button ref={openButton} type="button" className="secondary" onClick={onOpen}>履歴・設定</button>
          :<button type="button" className="secondary" onClick={()=>{
            onClose();
            if(preview)requestAnimationFrame(()=>openButton.current?.focus({preventScroll:true}));
          }}>{preview?'コンパクトに戻す':'閉じる'}</button>}
      </div>
      <div ref={log} className="comment-list" role="log" aria-label="部屋のコメント" aria-live="polite" aria-relevant="additions">
        {visibleComments.length===0?<p className="empty-comments">{compact?'まずは「よろしく！」や拍手を送ってみよう。':'コメントはまだありません。'}</p>:visibleComments.map(comment=>{
          const author='player' in comment?comment.player:comment.author;
          const own=author===member;
          return <article className={own?'comment my-comment':'comment'} key={comment.id}>
            <div><b>{typeof author==='string'?author:members[author]?.name}{own?'（あなた）':''}</b>
              <time dateTime={new Date(comment.createdAt).toISOString()}>{clock.format(comment.createdAt)}</time>
            </div><p>{comment.quote&&<small className="shop-quote-label">語録カード</small>}{comment.text}</p>
          </article>;
        })}
      </div>
      {allowText&&<form onSubmit={send} className="comment-form">
        <label htmlFor="comment-text">コメントを書く</label>
        <div className="room-comment-compose">
          <textarea id="comment-text" value={text} onChange={event=>{setText(event.target.value);setCommentId('');}}
            maxLength={500} rows={compact?1:2} placeholder={compact?'対戦までひとこと…':'例：対戦よろしく！'}/>
          <button className="primary" type="submit" disabled={busy||!text.trim()}>送信</button>
        </div>
      </form>}
      <ReactionPicker busy={busy} quotes={quotes} compact={compact} send={text=>void act('reaction',{entryId:crypto.randomUUID(),text})}/>
      {token&&<details className="quick-guide shop-room-cards" onToggle={event=>setShowCards(event.currentTarget.open)}>
        <summary>集めた語録カード</summary>
        {cardStatus?<small role="status">{cardStatus}</small>:cards.length?<div className="seat-actions">
          {cards.map(id=>{
            const card=rewardById.get(id)!;
            return <button type="button" key={id} className="secondary" disabled={busy}
              onClick={()=>void act('reaction',{entryId:crypto.randomUUID(),card:id,text:card.text})}>{card.title}</button>;
          })}
        </div>:<small>売店で当たった語録カードをここから送れます。</small>}
      </details>}
      {open&&<label className="room-comments-option"><input type="checkbox" checked={showFlying} onChange={event=>onShowFlying(event.target.checked)}/>
        この端末で流れるテキストを表示（拍手は全員に表示）
      </label>}
      {compact?<small className="muted">コメントや定型文で取れる称号もあります。</small>
      :<small className="muted">投稿は{allowText?'部屋と配信用画面':'部屋'}に流れ、履歴に最新{retention}件まで残ります。</small>}
    </>}
  </section>;
}
