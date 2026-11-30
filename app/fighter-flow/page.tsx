'use client';

import {useEffect,useRef,useState} from 'react';
import SiteNavigation from '../site-navigation';
import {FighterImage} from '../fighter-image';
import {fighters} from '../fighters';
import {searchFighters} from '../community/fighter-roster';
import {allFighters,answer,eligibleQuestion,maxChoices,maxQuestions,newQuestion,readFlow,starter,topics,type Flow,type Question} from './model';

const storageKey='tokuoma-fighter-flow-admin-draft';
const previousStorageKey='tokuoma-fighter-flow';
type Published={flow:Flow;revision:number;admin:boolean};
type Draft={flow:Flow;revision:number};
type Step={index:number;candidates:number[];label?:string};

function Finder({flow}:{flow:Flow}){
  const first=()=>[{index:eligibleQuestion(flow,0,allFighters),candidates:allFighters}];
  const [history,setHistory]=useState<Step[]>(first);
  const [query,setQuery]=useState('');
  const [featured,setFeatured]=useState<number|null>(null);
  const {index,candidates}=history.at(-1)!;
  const question=flow.questions[index];
  const shown=searchFighters(query).filter(({id})=>candidates.includes(id));
  const heading=useRef<HTMLHeadingElement>(null);

  function choose(choice:number|null){
    const {next,candidates:remaining}=answer(flow,index,candidates,choice);
    setHistory([...history,{index:next,candidates:remaining,label:choice===null?'おまかせ':question.choices[choice].label}]);
    setFeatured(null);setQuery('');
    requestAnimationFrame(()=>heading.current?.focus({preventScroll:true}));
  }

  return <section className="panel fighter-flow-finder">
    <div className="fighter-flow-toolbar">
      <small>{history.length>1?history.slice(1).map(step=>step.label).join(' → ')+' · 残り'+candidates.length+'体':`全${allFighters.length}体からスタート`}</small>
      <div className="seat-actions">
        {history.length>1&&<><button className="secondary" onClick={()=>{setHistory(history.slice(0,-1));setFeatured(null);setQuery('');}}>1つ戻る</button>
          <button className="secondary" onClick={()=>{setHistory(first());setFeatured(null);setQuery('');}}>最初から</button></>}
      </div>
    </div>
    <h2 tabIndex={-1} ref={heading}>{question?.prompt|| (question?'質問 '+(index+1):'ファイター候補')}</h2>
    {question?<div className="fighter-flow-answers">
      {question.choices.map((choice,i)=>{
        const count=candidates.filter(fighter=>question.assignments[fighter]?.includes(i)).length;
        return count>0&&<button type="button" className="secondary" key={i} onClick={()=>choose(i)}>
          <strong>{choice.label||'回答 '+(i+1)}</strong><small>{count}体</small></button>;
      })}
      <button type="button" className="secondary" onClick={()=>choose(null)}>こだわらない</button>
    </div>:<>
      <div className="fighter-flow-toolbar"><p aria-live="polite">{candidates.length}体の候補{featured!==null?' · '+fighters[featured]+'に決定！':''}</p>
        <button type="button" className="primary" onClick={()=>setFeatured(candidates[Math.floor(Math.random()*candidates.length)])}>候補から1体引く</button></div>
      <label className="fighter-flow-search">候補を検索<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="名前・ファイター番号"/></label>
      <div className="fighter-flow-roster">
        {shown.map(({id,name})=><button className="secondary fighter-flow-fighter" key={id} aria-pressed={featured===id} onClick={()=>setFeatured(id)}>
          <FighterImage fighter={id} thumbnail/><span>{name}</span>
        </button>)}
      </div>
      {!shown.length&&<p>検索に一致する候補がいません。</p>}
    </>}
  </section>;
}

function Editor({flow,setFlow}:{flow:Flow;setFlow:(flow:Flow)=>void}){
  const [active,setActive]=useState(flow.questions[0]?.id??'');
  const [topic,setTopic]=useState('');
  const [query,setQuery]=useState('');
  const [filter,setFilter]=useState('all');
  const [selected,setSelected]=useState<number[]>([]);
  const [target,setTarget]=useState('0');
  const [transfer,setTransfer]=useState('');
  const [status,setStatus]=useState('');
  const index=flow.questions.findIndex(item=>item.id===active);
  const question=flow.questions[index];
  const available=searchFighters(query).filter(({id})=>filter==='all'||(filter==='-1'?!question?.assignments[id]?.length:question?.assignments[id]?.includes(Number(filter))));

  function saveQuestions(questions:Question[]){
    setFlow({...flow,questions:questions.map((question,index)=>({...question,
      choices:question.choices.map(choice=>({...choice,next:choice.next==='end'||questions.slice(index+1).some(later=>later.id===choice.next)?choice.next:undefined})),
    }))});
  }

  function update(question:Question){
    saveQuestions(flow.questions.map(item=>item.id===question.id?question:item));
  }

  function selectQuestion(id:string){
    setActive(id);setFilter('all');setTarget('0');setSelected([]);
  }

  function add(){
    const preset=topic===''?null:topics[Number(topic)];
    const next=preset?newQuestion(preset[0],preset.slice(1)):newQuestion('', ['はい','いいえ']);
    saveQuestions([...flow.questions,next]);
    selectQuestion(next.id);
  }

  function assign(ids:number[],choice:number,operation:'add'|'remove'|'move'){
    if(!question?.choices[choice]||!ids.length)return;
    const assignments={...question.assignments};
    for(const id of ids){
      const prior=assignments[id]??[];
      const next=operation==='add'?[...new Set([...prior,choice])]:operation==='remove'?prior.filter(i=>i!==choice):[choice];
      if(next.length)assignments[id]=next;
      else delete assignments[id];
    }
    update({...question,assignments});
    setSelected([]);
    setStatus(`${ids.length}体の「${question.choices[choice]?.label||'回答 '+(choice+1)}」への振り分けを更新しました。`);
  }

  function move(direction:number){
    const questions=flow.questions.slice();
    const next=index+direction;
    [questions[index],questions[next]]=[questions[next],questions[index]];
    saveQuestions(questions);
  }

  const assignedCount=question?Object.keys(question.assignments).length:0;
  return <section className="panel fighter-flow-editor">
    <h2>フローチャートを編集</h2>
    <label>タイトル<input value={flow.title} maxLength={64} onChange={e=>setFlow({...flow,title:e.target.value})}/></label>
    <div className="fighter-flow-toolbar">
      <label>質問のお題<select value={topic} onChange={e=>setTopic(e.target.value)}>
        <option value="">白紙の質問</option>
        {topics.map(([prompt],i)=><option key={prompt} value={i}>{prompt}</option>)}
      </select></label>
      <button className="primary" onClick={add} disabled={flow.questions.length>=maxQuestions}>質問を追加</button>
    </div>
    <div className="fighter-flow-steps" role="group" aria-label="編集する質問">
      {flow.questions.map((item,i)=><button key={item.id} className="secondary" aria-pressed={active===item.id} onClick={()=>selectQuestion(item.id)}>
        {i+1}. {item.prompt||'無題'}
      </button>)}
    </div>
    {question&&<>
      <div className="fighter-flow-toolbar">
        <label>質問文<input value={question.prompt} maxLength={100} onChange={e=>update({...question,prompt:e.target.value})}/></label>
        <div className="seat-actions">
          <button className="secondary" disabled={index===0} onClick={()=>move(-1)}>前へ移動</button>
          <button className="secondary" disabled={index===flow.questions.length-1} onClick={()=>move(1)}>後ろへ移動</button>
          <button className="secondary" onClick={()=>{
            if(!confirm('この質問と振り分けを削除しますか？'))return;
            const others=flow.questions.filter(item=>item.id!==active);
            saveQuestions(others);selectQuestion(others[Math.min(index,others.length-1)]?.id??'');
          }}>質問を削除</button>
        </div>
      </div>
      <div className="fighter-flow-choices">
        {question.choices.map((choice,i)=><div className="fighter-flow-choice" key={i}>
          <label>回答 {i+1}（{allFighters.filter(fighter=>question.assignments[fighter]?.includes(i)).length}体）
            <input value={choice.label} maxLength={50} onChange={e=>update({...question,choices:question.choices.map((item,j)=>i===j?{...item,label:e.target.value}:item)})}/>
          </label>
          <label>進む先<select value={choice.next??''} onChange={e=>update({...question,choices:question.choices.map((item,j)=>i===j?{...item,next:e.target.value||undefined}:item)})}>
            <option value="">順番どおり</option><option value="end">候補を表示して終了</option>
            {flow.questions.slice(index+1).map((item,j)=><option key={item.id} value={item.id}>{index+j+2}. {item.prompt||'無題'}</option>)}
          </select></label>
          <button className="secondary" aria-label={`回答${i+1}を削除`} disabled={question.choices.length<=2} onClick={()=>{
            const assignments:Question['assignments']={};
            for(const fighter of allFighters){
              const next=(question.assignments[fighter]??[]).filter(choice=>choice!==i).map(choice=>choice>i?choice-1:choice);
              if(next.length)assignments[fighter]=next;
            }
            update({...question,choices:question.choices.filter((_,j)=>i!==j),assignments});
            setFilter('all');setTarget('0');
          }}>削除</button>
        </div>)}
        <button className="secondary" disabled={question.choices.length>=maxChoices} onClick={()=>update({
          ...question,choices:[...question.choices,{label:'回答 '+(question.choices.length+1)}],
        })}>回答を追加</button>
      </div>
      <h3>ファイターを振り分ける <small>{assignedCount}/{allFighters.length}体</small></h3>
      <p className="muted">キャラを選んで回答に追加します。同じキャラを複数の回答に入れられます。「移動」はその回答だけに入れ直します。</p>
      <div className="fighter-flow-toolbar">
        <label>ファイターを検索<input type="search" value={query} placeholder="名前・ファイター番号" onChange={e=>setQuery(e.target.value)}/></label>
        <label>表示するキャラ<select value={filter} onChange={e=>setFilter(e.target.value)}>
          <option value="all">すべて</option><option value="-1">未振り分け</option>
          {question.choices.map((choice,i)=><option key={i} value={i}>{choice.label||'回答 '+(i+1)}</option>)}
        </select></label>
      </div>
      <div className="fighter-flow-assign">
        <button className="secondary" disabled={!available.length} onClick={()=>setSelected([...new Set([...selected,...available.map(({id})=>id)])])}>表示中を全選択</button>
        <button className="secondary" disabled={!selected.length} onClick={()=>setSelected([])}>選択解除</button>
        <label><span className="sr-only">振り分け先</span><select value={target} onChange={e=>setTarget(e.target.value)}>
          {question.choices.map((choice,i)=><option key={i} value={i}>{choice.label||'回答 '+(i+1)}</option>)}
        </select></label>
        <button className="primary" disabled={!selected.length} onClick={()=>assign(selected,Number(target),'add')}>{selected.length}体を追加</button>
        <button className="secondary" disabled={!selected.length} onClick={()=>assign(selected,Number(target),'move')}>移動</button>
        <button className="secondary" disabled={!selected.length} onClick={()=>assign(selected,Number(target),'remove')}>この回答から外す</button>
      </div>
      <div className="fighter-flow-roster">
        {available.map(({id,name})=><button className="secondary fighter-flow-fighter" aria-pressed={selected.includes(id)} key={id}
          onClick={()=>setSelected(selected.includes(id)?selected.filter(value=>value!==id):[...selected,id])}>
          <FighterImage fighter={id} thumbnail/><span>{name}</span>
          <small>{question.assignments[id]?.map(i=>question.choices[i].label||'回答 '+(i+1)).join('・')||'未振り分け'}</small>
        </button>)}
      </div>
      {!available.length&&<p>条件に一致するファイターがいません。</p>}
    </>}
    <details className="quick-guide">
      <summary>分岐の全体を見る</summary>
      <ol className="fighter-flow-map">
        {flow.questions.map((item,i)=><li key={item.id}>
          <button className="secondary" onClick={()=>selectQuestion(item.id)}>{i+1}. {item.prompt||'無題'}</button>
          <ul>{item.choices.map((choice,j)=>{
            const next=choice.next?flow.questions.find(node=>node.id===choice.next):flow.questions[i+1];
            return <li key={j}><strong>{choice.label||'回答 '+(j+1)}</strong><span aria-hidden="true"> → </span>
              {next?`${flow.questions.indexOf(next)+1}. ${next.prompt||'無題'}`:'候補を表示'}</li>;
          })}</ul>
        </li>)}
      </ol>
    </details>
    <details className="quick-guide">
      <summary>設定をコピー・読み込み</summary>
      <p>下書きはこのブラウザに保存されます。別の端末に移す場合は設定をコピーしてください。</p>
      <textarea aria-label="フローチャート設定" rows={4} value={transfer} onChange={e=>setTransfer(e.target.value)} placeholder="設定をここに貼り付け"/>
      <div className="seat-actions">
        <button className="secondary" onClick={async()=>{
          const settings=JSON.stringify(flow);setTransfer(settings);
          try{await navigator.clipboard.writeText(settings);setStatus('設定をコピーしました。');}
          catch{setStatus('表示された設定を選択してコピーしてください。');}
        }}>今の設定をコピー</button>
        <button className="secondary" disabled={!transfer.trim()} onClick={()=>{
          try{
            const next=readFlow(JSON.parse(transfer));
            if(!next)throw Error();
            if(!confirm('現在の設定を貼り付けた設定で置き換えますか？'))return;
            setFlow(next);selectQuestion(next.questions[0]?.id??'');setStatus('設定を読み込みました。');
          }catch{setStatus('設定を読み込めませんでした。コピーした文字列を確認してください。');}
        }}>貼り付けた設定を読み込む</button>
        <button className="secondary" onClick={()=>{
          try{
            const raw=localStorage.getItem(previousStorageKey);
            const next=raw?readFlow(JSON.parse(raw)):null;
            if(!next){setStatus('このブラウザに旧版の設定はありません。');return;}
            if(!confirm('下書きを旧版の設定で置き換えますか？'))return;
            setFlow(next);selectQuestion(next.questions[0]?.id??'');setStatus('旧版の設定を下書きに読み込みました。');
          }catch{setStatus('旧版の設定を読み込めませんでした。');}
        }}>この端末の旧版設定を読み込む</button>
        <button className="secondary" onClick={()=>{
          if(!confirm('このブラウザの編集内容を初期サンプルに戻しますか？'))return;
          setFlow(starter);selectQuestion(starter.questions[0].id);setStatus('初期サンプルに戻しました。');
        }}>初期サンプルに戻す</button>
      </div>
    </details>
    <p className="muted" role="status">{status}</p>
  </section>;
}

export default function FighterFlow(){
  const [published,setPublished]=useState<Published|null>(null);
  const [draft,setDraft]=useState<Draft|null>(null);
  const [mode,setMode]=useState<'public'|'edit'|'preview'>('public');
  const [pending,setPending]=useState(false);
  const [loadError,setLoadError]=useState('');
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [storageError,setStorageError]=useState(false);

  useEffect(()=>{
    const abort=new AbortController();
    async function load(){
      try{
        const response=await fetch('/api/fighter-flow',{signal:abort.signal});
        if(!response.ok)throw Error('公開中の設定を読み込めませんでした。');
        const data=await response.json() as Published;
        setPublished(data);
        if(!data.admin)return;
        let next:Draft={flow:data.flow,revision:data.revision};
        try{
          const raw=localStorage.getItem(storageKey);
          if(raw){
            const saved=JSON.parse(raw) as Draft;
            const restored=readFlow(saved.flow);
            if(restored&&Number.isSafeInteger(saved.revision)&&saved.revision>=0)next={flow:restored,revision:saved.revision};
          }
        }catch{setStorageError(true);}
        setDraft(next);
      }catch{
        if(!abort.signal.aborted)setLoadError('公開中の設定を読み込めませんでした。');
      }
    }
    void load();
    return ()=>abort.abort();
  },[]);

  function writeDraft(next:Draft){
    setDraft(next);
    try{localStorage.setItem(storageKey,JSON.stringify(next));setStorageError(false);}
    catch{setStorageError(true);}
  }

  async function publish(){
    if(!published?.admin||!draft||pending)return;
    setPending(true);setError('');setNotice('');
    try{
      const response=await fetch('/api/fighter-flow',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(draft)});
      const updated=await response.json() as Draft&{error?:string};
      if(!response.ok)throw Error(updated.error??'公開できませんでした。');
      setPublished({...updated,admin:true});
      writeDraft(updated);setMode('public');setNotice('フローチャートを公開しました。');
    }catch(error){setError(error instanceof Error?error.message:'公開できませんでした。');}
    finally{setPending(false);}
  }

  const flow=mode==='public'?published?.flow:draft?.flow;
  return <main className="fighter-flow-page">
    <SiteNavigation current="flow" roomReturn="/" returnLabel="特おまトップへ"/>
    <div className="wrap section-stack">
      <header className="fighter-flow-header">
        <div><h1>{flow?.title||'スマブラ ファイター選び'}</h1><p>質問に答えて、次に使うファイターを絞り込む。</p></div>
        {published?.admin&&draft&&<div className="seat-actions" role="group" aria-label="管理者メニュー">
          <button className="secondary" aria-pressed={mode==='public'} disabled={pending} onClick={()=>setMode('public')}>公開中の診断</button>
          <button className="secondary" aria-pressed={mode==='edit'} disabled={pending} onClick={()=>{setMode('edit');setNotice('');}}>質問・振り分けを編集</button>
          <button className="secondary" aria-pressed={mode==='preview'} disabled={pending} onClick={()=>setMode('preview')}>下書きを試す</button>
        </div>}
      </header>
      {loadError&&<p role="alert">{loadError} <button className="secondary" onClick={()=>location.reload()}>再読み込み</button></p>}
      {!published&&!loadError&&<p role="status">診断を読み込んでいます…</p>}
      {draft&&published?.admin&&mode!=='public'&&<section className="panel fighter-flow-toolbar">
        <p>{mode==='edit'?'編集した内容は下書きに保存されます。':'下書きのプレビューです。'}</p>
        <div className="seat-actions">
          {draft.revision!==published.revision&&<button className="secondary" disabled={pending} onClick={()=>{
            if(confirm('この下書きを公開中の設定で置き換えますか？')){
              writeDraft({flow:published.flow,revision:published.revision});setMode('preview');setError('');
            }
          }}>公開中の設定を下書きに戻す</button>}
          <button className="primary" disabled={pending||draft.revision!==published.revision}
            onClick={()=>void publish()}>{pending?'公開しています…':'この内容を公開'}</button>
        </div>
        {draft.revision!==published.revision&&<p role="alert">新しい公開版があります。必要な場合は下書きの設定をコピーしてから、公開中の設定に戻してください。</p>}
      </section>}
      {error&&<p role="alert">{error}</p>}
      {notice&&<p role="status">{notice}</p>}
      {storageError&&<p role="alert">ブラウザに下書きを保存できません。設定をコピーして保存してください。</p>}
      {flow&&(mode==='edit'&&published?.admin&&draft
        ?<fieldset disabled={pending}><Editor flow={flow} setFlow={next=>writeDraft({...draft,flow:next})}/></fieldset>
        :<Finder key={mode+'-'+published?.revision} flow={flow}/>)}
      {published&&!published.admin&&<details className="quick-guide fighter-flow-admin-login">
        <summary>管理者メニュー</summary>
        <a href="/signin-with-chatgpt?return_to=%2Ffighter-flow" target="_top">サイト所有者のChatGPTアカウントでログイン</a>
      </details>}
    </div>
  </main>;
}
