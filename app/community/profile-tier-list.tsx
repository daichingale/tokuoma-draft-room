'use client';

import {useLayoutEffect,useRef,useState,type DragEvent} from 'react';
import {fighters,playableFighterCount} from '../fighters';
import {FighterImage} from '../fighter-image';
import {searchFighters} from './fighter-roster';
import {isProfileFighter,tierLabelLimit,tierRowLimit,tierTitleLimit,type TierList,type TierRow} from './profile-data';
import {moveTierFighter} from './tier-rows';

const dragType='application/x-tokuoma-fighter';
const rankColors=['#ffa499','#ffc089','#f5da88','#cce993','#a9dfd5','#b0c8f4','#cbbafa','#f5bde0','#afddf6','#c6e5ae','#f6c6a9','#d4dbe9'];

function RankBadge({label,color,onClick,active=false}:{label:string;color:string;onClick?:()=>void;active?:boolean}){
  if(onClick)return <button type="button" className="profile-tier-rank" style={{backgroundColor:color}}
    disabled={!active} aria-label={label+'に配置'} onClick={onClick}>{label}</button>;
  return <span className="profile-tier-rank" style={{backgroundColor:color}}>{label}</span>;
}

function TierPortrait({id}:{id:number}){
  return <FighterImage fighter={id} thumbnail className="profile-tier-portrait"/>;
}

export function ProfileTierList({list,editAction}:{list:TierList;editAction?:React.ReactNode}){
  const rankedCount=list.rows.reduce((sum,row)=>sum+row.fighters.length,0);
  if(!rankedCount&&!editAction)return null;
  return <section id="profile-tier-list" className="profile-surface" aria-labelledby="profile-tier-heading">
    <h2 id="profile-tier-heading">マイTier表</h2>
    {rankedCount>0?<>
      <div className="profile-tier-caption"><strong>{list.title||'私のキャラランク'}</strong><small>{rankedCount}体</small></div>
      <dl className="profile-tier-board">
        {list.rows.map((row,index)=><div className="profile-tier-row" key={row.id}>
          <dt><RankBadge label={row.label} color={rankColors[index]}/></dt>
          <dd className="profile-tier-cards">
            {row.fighters.map(id=><span className="profile-tier-tile" key={id} role="img" aria-label={fighters[id]}>
              <TierPortrait id={id}/>
            </span>)}
          </dd>
        </div>)}
      </dl>
    </>:<p>自分の基準でキャラを並べて、プロフィールに載せられます。</p>}
    {editAction}
  </section>;
}

type DropTarget={rowId:string|null;before?:number};
type Motion={positions:Map<number,DOMRect>;fighter?:number;rowId?:string};

export function ProfileTierEditor({list,onChange}:{list:TierList;onChange:(list:TierList)=>void}){
  const [selected,setSelected]=useState<number|null>(null);
  const [dragged,setDragged]=useState<number|null>(null);
  const [target,setTarget]=useState<DropTarget|null>(null);
  const [query,setQuery]=useState('');
  const [editingRows,setEditingRows]=useState(false);
  const [history,setHistory]=useState<TierRow[][]>([]);
  const [announcement,setAnnouncement]=useState('');
  const editor=useRef<HTMLDetailsElement>(null);
  const motion=useRef<Motion|null>(null);
  const placed=new Set(list.rows.flatMap(row=>row.fighters));
  const selectedRow=selected===null?undefined:list.rows.find(row=>row.fighters.includes(selected));
  const matches=searchFighters(query).filter(item=>!placed.has(item.id));

  function tiles(){
    return [...(editor.current?.querySelectorAll<HTMLButtonElement>('button[data-tier-fighter]')??[])];
  }

  function recordMotion(fighter?:number,rowId?:string){
    motion.current={positions:new Map(tiles().map(tile=>[Number(tile.dataset.tierFighter),tile.getBoundingClientRect()])),fighter,rowId};
  }

  useLayoutEffect(()=>{
    const previous=motion.current;
    motion.current=null;
    if(!previous)return;
    const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(!reducedMotion){
      for(const tile of tiles()){
        const id=Number(tile.dataset.tierFighter);
        const origin=previous.positions.get(id);
        if(!origin)continue;
        const end=tile.getBoundingClientRect();
        const x=origin.left-end.left,y=origin.top-end.top;
        if(id===previous.fighter){
          // Long moves settle at their destination without flying across the whole editor.
          tile.animate([{scale:'.9',opacity:.7},{scale:'1',opacity:1}],{duration:200,easing:'cubic-bezier(.22,1,.36,1)'});
        }else if((Math.abs(x)>1||Math.abs(y)>1)&&Math.abs(x)+Math.abs(y)<160){
          tile.animate([{translate:x+'px '+y+'px'},{translate:'0 0'}],{duration:200,easing:'cubic-bezier(.22,1,.36,1)'});
        }
      }
    }
    if(previous.rowId)editor.current?.querySelector('#tier-editor-'+previous.rowId)
      ?.scrollIntoView({block:'nearest',behavior:reducedMotion?'instant':'smooth'});
  },[list.rows]);

  function commit(rows:TierRow[],message:string,fighter?:number,rowId?:string){
    if(rows===list.rows)return;
    recordMotion(fighter,rowId);
    setHistory(past=>[...past.slice(-19),list.rows]);
    onChange({...list,rows});
    setAnnouncement(message);
  }

  function undo(){
    const previous=history.at(-1);
    if(!previous)return;
    recordMotion();
    setSelected(null);
    setHistory(history.slice(0,-1));
    onChange({...list,rows:previous});
    setAnnouncement('直前の変更を元に戻しました。');
  }

  function addRow(){
    if(list.rows.length>=tierRowLimit)return;
    const taken=new Set(list.rows.map(row=>row.label));
    const label=['S','A','B','C','D','E','F','G','H','I','J','K'].find(label=>!taken.has(label))??'ランク';
    const id=crypto.randomUUID();
    commit([...list.rows,{id,label,fighters:[]}],label+'を追加しました。',undefined,id);
  }

  function shiftRow(index:number,direction:-1|1){
    const rows=[...list.rows];
    [rows[index],rows[index+direction]]=[rows[index+direction],rows[index]];
    commit(rows,rows[index+direction].label+'の順番を変更しました。');
  }

  function removeRow(row:TierRow){
    if(list.rows.length<=1)return;
    setSelected(null);
    commit(list.rows.filter(item=>item.id!==row.id),
      row.label+'を削除しました。'+(row.fighters.length?row.fighters.length+'体を未配置に戻しました。':''));
  }

  function place(id:number,{rowId,before}:DropTarget){
    const row=list.rows.find(item=>item.id===rowId);
    commit(moveTierFighter(list.rows,id,rowId,before),
      row?fighters[id]+'を'+row.label+'に移動しました。':fighters[id]+'を未配置に戻しました。',id);
    setSelected(null);
  }

  function startDrag(event:DragEvent<HTMLButtonElement>,id:number){
    event.dataTransfer.setData(dragType,String(id));
    event.dataTransfer.effectAllowed='move';
    setSelected(null);
    setDragged(id);
  }

  function finishDrag(){
    setDragged(null);
    setTarget(null);
  }

  function dropTarget(event:DragEvent<HTMLElement>,row:TierRow|null):DropTarget{
    const tile=(event.target as HTMLElement).closest<HTMLButtonElement>('button[data-tier-fighter]');
    if(!tile||!row)return {rowId:row?.id??null};
    const id=Number(tile.dataset.tierFighter);
    const bounds=tile.getBoundingClientRect();
    const before=event.clientX<bounds.left+bounds.width/2?id:row.fighters[row.fighters.indexOf(id)+1];
    return {rowId:row.id,before};
  }

  function dropZone(row:TierRow|null){
    return {
      onDragOver(event:DragEvent<HTMLElement>){
        if(!event.dataTransfer.types.includes(dragType))return;
        event.preventDefault();
        event.dataTransfer.dropEffect='move';
        const next=dropTarget(event,row);
        setTarget(previous=>previous?.rowId===next.rowId&&previous.before===next.before?previous:next);
      },
      onDragLeave(event:DragEvent<HTMLElement>){
        if(!event.currentTarget.contains(event.relatedTarget as Node|null)){
          const rowId=row?.id??null;
          setTarget(previous=>previous?.rowId===rowId?null:previous);
        }
      },
      onDrop(event:DragEvent<HTMLElement>){
        event.preventDefault();
        const value=event.dataTransfer.getData(dragType);
        const id=Number(value);
        if(value&&isProfileFighter(id))place(id,dropTarget(event,row));
        finishDrag();
      },
    };
  }

  function fighterButton(id:number,row?:TierRow){
    return <button key={id} type="button" className="profile-tier-tile" draggable data-tier-fighter={id}
      aria-label={fighters[id]} aria-pressed={selected===id} data-dragging={dragged===id}
      data-insert-before={row!==undefined&&target?.rowId===row.id&&target.before===id}
      onClick={()=>{
        if(row&&selected!==null&&selected!==id)place(selected,{rowId:row.id,before:id});
        else setSelected(current=>current===id?null:id);
      }}
      onDragStart={event=>startDrag(event,id)} onDragEnd={finishDrag}>
      <TierPortrait id={id}/>
    </button>;
  }

  return <details ref={editor} id="profile-tier-editor" className="profile-picker profile-tier-editor"
    onKeyDown={event=>{
      if(event.key==='Escape'&&selected!==null){event.preventDefault();setSelected(null);}
      if((event.metaKey||event.ctrlKey)&&!event.shiftKey&&event.key.toLowerCase()==='z'
        &&!(event.target instanceof HTMLInputElement)&&history.length){event.preventDefault();undo();}
    }}>
    <summary>TierMaker <small>{placed.size}/{playableFighterCount}体</small></summary>
    <label>Tier表のタイトル（任意）
      <input maxLength={tierTitleLimit} placeholder="例：今の環境で強いと思うキャラ" value={list.title}
        onChange={event=>onChange({...list,title:event.target.value})}/>
    </label>
    <div className="profile-tier-toolbar">
      <button className="secondary" type="button" disabled={list.rows.length>=tierRowLimit} onClick={addRow}>＋ ランク</button>
      <button className="secondary" type="button" aria-pressed={editingRows}
        onClick={()=>setEditingRows(value=>!value)}>{editingRows?'行の編集を完了':'行を編集'}</button>
      <button className="secondary" type="button" disabled={history.length===0} onClick={undo}>↶ 元に戻す</button>
    </div>
    <p className="profile-tier-hint">キャラを選んでランクをタップ。PCではドラッグで順番も変えられます。</p>
    <div className="profile-tier-workspace">
      <div className="profile-tier-board" role="group" aria-label="編集中のTier表">
        {list.rows.map((row,index)=><div key={row.id} id={'tier-editor-'+row.id} className="profile-tier-row"
          data-drop-active={target?.rowId===row.id} {...dropZone(row)}>
          <RankBadge label={row.label} color={rankColors[index]} active={selected!==null}
            onClick={()=>{if(selected!==null)place(selected,{rowId:row.id});}}/>
          <div className="profile-tier-cards" role="group" aria-label={row.label+'のキャラ'}>
            {row.fighters.map(id=>fighterButton(id,row))}
            {target?.rowId===row.id&&target.before===undefined&&<span className="profile-tier-drop-end" aria-hidden="true"/>}
          </div>
          {editingRows&&<div className="profile-tier-row-tools">
            <input type="text" aria-label={index+1+'行目の名前'} maxLength={tierLabelLimit} key={row.label}
              defaultValue={row.label} onBlur={event=>{
                const label=event.target.value.trim()||row.label;
                event.target.value=label;
                if(label!==row.label)commit(list.rows.map(item=>item===row?{...item,label}:item),label+'に名前を変更しました。');
              }} onKeyDown={event=>{if(event.key==='Enter'){event.preventDefault();event.currentTarget.blur();}}}/>
            <button className="secondary" type="button" aria-label={row.label+'を上へ'} disabled={index===0} onClick={()=>shiftRow(index,-1)}>↑</button>
            <button className="secondary" type="button" aria-label={row.label+'を下へ'} disabled={index===list.rows.length-1} onClick={()=>shiftRow(index,1)}>↓</button>
            <button className="secondary" type="button" aria-label={row.label+'を削除'} disabled={list.rows.length<=1} onClick={()=>removeRow(row)}>削除</button>
          </div>}
        </div>)}
      </div>
      <section className="profile-tier-palette" data-drop-active={target!==null&&target.rowId===null} {...dropZone(null)}>
        <label>未配置 <small>{playableFighterCount-placed.size}体</small>
          <input type="search" value={query} placeholder="キャラ名・番号" aria-label="未配置のキャラを検索"
            onChange={event=>setQuery(event.target.value)}/>
        </label>
        <div className="profile-tier-pool" role="group" aria-label="未配置のキャラ">
          {matches.map(({id})=>fighterButton(id))}
        </div>
        {matches.length===0&&<p>{placed.size===playableFighterCount?'全キャラを配置しました。':'一致するキャラがいません。'}</p>}
      </section>
    </div>
    {selected!==null&&<div className="profile-tier-placement">
      <span className="profile-tier-tile" aria-hidden="true"><TierPortrait id={selected}/></span>
      <div className="profile-tier-targets" aria-label={fighters[selected]+'の配置先'}>
        {list.rows.map((row,index)=><RankBadge key={row.id} label={row.label} color={rankColors[index]} active
          onClick={()=>place(selected,{rowId:row.id})}/>)}
        {selectedRow&&<button className="secondary" type="button" onClick={()=>place(selected,{rowId:null})}>未配置へ</button>}
      </div>
      <button className="secondary profile-tier-dismiss" type="button" aria-label="選択を解除" onClick={()=>setSelected(null)}>×</button>
    </div>}
    <span className="profile-tier-announcement" role="status">{announcement}</span>
    <p className="profile-tier-hint">プロフィールに載せるには「変更を保存」を押してください。</p>
  </details>;
}
