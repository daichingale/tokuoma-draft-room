'use client';

import {useRef,useState} from 'react';
import {crosswordInput,crosswordPuzzles} from './ness-crossword-data';
import './ness-crossword.css';

type Puzzle=typeof crosswordPuzzles[number];
type Word=Puzzle['words'][number];
type Filled=Record<number,string>;
const wordId=(word:Word)=>word.number+word.direction;

export default function NessCrossword(){
  const [index,setIndex]=useState(0);
  const [attempts,setAttempts]=useState<Record<number,Filled>>({});
  return <>
    <label className="ness-puzzle-choice">問題 
      <select style={{minHeight:44,marginInlineStart:8}} value={index} onChange={event=>setIndex(Number(event.currentTarget.value))}>
        {crosswordPuzzles.map((puzzle,i)=><option key={i} value={i}>第{i+1}問（{puzzle.words.length}語）</option>)}
      </select>
    </label>
    <CrosswordBoard key={index} puzzle={crosswordPuzzles[index]} filled={attempts[index]??{}}
      onFill={filled=>setAttempts(previous=>({...previous,[index]:filled}))}/>
  </>;
}

function CrosswordBoard({puzzle,filled,onFill}:{puzzle:Puzzle;filled:Filled;onFill:(value:Filled)=>void}){
  const {width,height,words:crosswordWords}=puzzle;
  const board=Array.from({length:width*height},(_,cell)=>crosswordWords.filter(word=>word.cells.includes(cell)));
  const solutions=new Map(crosswordWords.flatMap(word=>word.cells.map((cell,index)=>[cell,word.answer[index]] as const)));
  const [selected,setSelected]=useState(crosswordWords[0]);
  const [value,setValue]=useState('');
  const [notice,setNotice]=useState('');
  const [check,setCheck]=useState(false);
  const input=useRef<HTMLInputElement>(null);
  const composing=useRef(false);
  const correct=crosswordWords.filter(word=>word.cells.every((cell,index)=>filled[cell]===word.answer[index])).length;
  const complete=correct===crosswordWords.length;

  function choose(word:Word){
    setSelected(word);
    setValue(word.cells.every(cell=>filled[cell])?word.cells.map(cell=>filled[cell]).join(''):'');
    setNotice('');
    input.current?.focus();
  }

  function enter(){
    const letters=Array.from(crosswordInput(value));
    if(letters.length!==selected.cells.length||!letters.every(letter=>/^[ァ-ヶー]$/.test(letter))){
      setNotice(selected.cells.length+'マス分の文字を入力してください。');
      return;
    }
    onFill({...filled,...Object.fromEntries(selected.cells.map((cell,index)=>[cell,letters[index]]))});
    setNotice('');
    setCheck(false);
  }

  return <section className="ness-crossword" aria-label="ネス窓語録クロスワード">
    <p>語録を思い出して、ひらがなかカタカナで入力します。小さいカナも1マスです。</p>
    <div className="ness-crossword-grid" style={{gridTemplateColumns:'repeat('+width+', minmax(0, 1fr))'}} role="group" aria-label="クロスワード盤面">
      {board.map((words,cell)=>{
        if(!words.length)return <span key={cell} aria-hidden="true"/>;
        const number=words.find(word=>word.start===cell)?.number;
        const active=selected.cells.includes(cell);
        return <button type="button" key={cell} data-active={active||undefined} aria-pressed={active}
          aria-label={(Math.floor(cell/width)+1)+'行'+(cell%width+1)+'列、'+(filled[cell]??'空き')}
          tabIndex={cell===selected.start?0:-1}
          data-error={check&&filled[cell]&&filled[cell]!==solutions.get(cell)||undefined}
          onClick={()=>choose(words.length>1&&words.includes(selected)?words.find(word=>word!==selected)!:words[0])}>
          {number!==undefined&&<small aria-hidden="true">{number}</small>}{filled[cell]}
        </button>;
      })}
    </div>
    {complete?<p className="ness-crossword-result" role="status">全{crosswordWords.length}問正解！</p>:<form className="ness-crossword-form" onSubmit={event=>{
      event.preventDefault();
      if(!composing.current)enter();
    }}>
      <label htmlFor="ness-crossword-answer">{selected.number} {selected.direction==='across'?'横':'縦'} · {selected.clue}</label>
      <input id="ness-crossword-answer" ref={input} value={value} placeholder={selected.cells.length+'マス'}
        autoComplete="off" onChange={event=>setValue(event.currentTarget.value)} onCompositionStart={()=>{composing.current=true;}}
        onCompositionEnd={()=>{composing.current=false;}}/>
      <button className="primary" type="submit">記入</button>
    </form>}
    {notice&&<p role="status" className="ness-crossword-result">{notice}</p>}
    {!complete&&<div className="ness-crossword-check">
      <button type="button" className="secondary" disabled={!Object.keys(filled).length} onClick={()=>setCheck(true)}>答え合わせ</button>
      {check&&<span role="status">{crosswordWords.length}問中 {correct}問正解</span>}
    </div>}
    {complete?<details className="quick-guide">
      <summary>元の語録を見る</summary>
      <ul>{crosswordWords.map(word=><li key={wordId(word)}>{word.quote}</li>)}</ul>
    </details>:<div className="ness-crossword-clues">
      {(['across','down'] as const).map(direction=><section key={direction}>
        <h3>{direction==='across'?'横のカギ':'縦のカギ'}</h3>
        <ul>{crosswordWords.filter(word=>word.direction===direction).map(word=><li key={wordId(word)}>
          <button type="button" className="secondary" aria-pressed={selected===word} onClick={()=>choose(word)}>
            <strong>{word.number}</strong> {word.clue} <span>（{word.cells.length}）</span>
          </button>
        </li>)}</ul>
      </section>)}
    </div>}
  </section>;
}
