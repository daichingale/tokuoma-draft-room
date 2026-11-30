import {useState} from 'react';
import type {TitleEntry} from './profile-titles';
import type {ProfileTheme} from './profile-data';

const pageSizes=[25,50,100];
type Filter='all'|'earned'|'hints'|'mini';

const numberLabel=(number:number)=>'No. '+String(number).padStart(3,'0');

export default function TitleCollection({entries,active,busy,theme,onChange,onRefresh}:{
  entries:TitleEntry[];active:string|null;busy:boolean;theme:ProfileTheme;
  onChange:(title:string|null)=>void;onRefresh:()=>void;
}){
  const [filter,setFilter]=useState<Filter>('all');
  const [page,setPage]=useState(0);
  const [pageSize,setPageSize]=useState(25);
  const choices=entries.filter(title=>title.id!==null);
  const displayed=active?choices.find(title=>title.id===active):null;
  const filtered=filter==='earned'?choices:filter==='hints'
    ?entries.filter(title=>title.id===null&&title.condition!=='？？？'):filter==='mini'?entries.filter(title=>title.miniGame):entries;
  const pageCount=Math.ceil(filtered.length/pageSize);
  const visiblePage=Math.min(page,Math.max(0,pageCount-1));
  const offset=visiblePage*pageSize;
  const visible=filtered.slice(offset,offset+pageSize);
  return <section id="profile-title-collection" className="profile-surface" data-profile-theme={theme} aria-labelledby="profile-title-heading">
    <small>TITLES</small>
    <h2 id="profile-title-heading">称号コレクション <small>{choices.length}/{entries.length}</small></h2>
    <div className="profile-title-controls">
      <label>プロフィールに表示する称号
        <select value={displayed?.id??''} disabled={busy} onChange={event=>onChange(event.target.value||null)}>
          <option value="">称号なし</option>
          {choices.map(title=><option key={title.number} value={title.id!}>{numberLabel(title.number)}　{title.name}</option>)}
        </select>
      </label>
      <button className="secondary" type="button" disabled={busy} onClick={onRefresh}>獲得状況を更新</button>
    </div>
    <p>{displayed?`表示中　${displayed.name}`:'獲得した称号は、ここでいつでも付け替えられます。'}</p>
    <details className="profile-title-disclosure">
      <summary>称号図鑑を開く</summary>
      <p>未獲得の称号は、獲得済みの番号のすぐ前後だけ条件が見えます。</p>
      <div className="profile-title-controls profile-title-pages">
        <label>表示する称号
          <select value={filter} onChange={event=>{setFilter(event.target.value as Filter);setPage(0);}}>
            <option value="all">すべて（{entries.length}）</option>
            <option value="earned">獲得済み（{choices.length}）</option>
            <option value="hints">ヒントあり</option>
            <option value="mini">ミニゲーム</option>
          </select>
        </label>
        <label>1ページの表示件数
          <select value={pageSize} onChange={event=>{
            const next=Number(event.target.value);
            setPage(Math.floor(offset/next));
            setPageSize(next);
          }}>
            {pageSizes.map(size=><option key={size} value={size}>{size}件</option>)}
          </select>
        </label>
        {pageCount>1&&<label>ページ
          <select value={visiblePage} onChange={event=>setPage(Number(event.target.value))}>
            {Array.from({length:pageCount},(_,index)=>{
              const start=index*pageSize;
              const end=Math.min(start+pageSize,filtered.length)-1;
              return <option key={index} value={index}>{numberLabel(filtered[start].number)} 〜 {numberLabel(filtered[end].number)}</option>;
            })}
          </select>
        </label>}
      </div>
      {visible.length===0&&<p>{filter==='hints'?'条件が見える未獲得の称号はありません。':'獲得した称号がここに並びます。'}</p>}
      <ul className="profile-title-list">{visible.map(title=><li key={title.number} data-earned={title.id!==null}>
        <div><span className="profile-title-number">{numberLabel(title.number)}</span>
          <strong>{title.name}</strong><small>{title.condition}</small></div>
        <span>{title.id&&active===title.id?'表示中':title.id?'獲得済み':'未獲得'}</span>
      </li>)}</ul>
    </details>
  </section>;
}
