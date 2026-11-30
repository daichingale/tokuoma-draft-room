'use client';

import {useEffect,useState,type CSSProperties} from 'react';
import {avatarShirts} from './avatar-shirts';
import {avatarLook,avatarOptions,readAvatarLook,type AvatarLook} from './avatar-style';
import {FighterImage} from './fighter-image';
import {fighters,playableFighterCount} from './fighters';

const hats={none:'',cap:'🧢',crown:'👑',headphones:'🎧',ears:'',} as const;
const expressions={blank:'',smile:'◡',neutral:'–',sleepy:'⌣',} as const;
const patterns={plain:'',stripes:'',star:'★',bolt:'ϟ',} as const;

export function SeatAvatar({member,motion,profileHref,profileName}:{member:AvatarLook;motion?:'enter'|'win';profileHref?:string;profileName?:string}) {
  const {avatar,shirt,hat,pattern,pose,face,base}=avatarLook(member);
  const avatarArt=<span className="seat-avatar" data-pose={motion==='win'?'cheer':pose} data-motion={motion}
    style={{'--avatar-shirt':avatarShirts[shirt].color} as CSSProperties} aria-hidden="true">
    <span className="seat-avatar-base" data-base={base}/>
    <span className="seat-avatar-head">
      {avatar!==null?<FighterImage key={avatar} fighter={avatar}/>:
        face!=='blank'&&<span className="seat-avatar-expression" data-face={face}>{expressions[face]}</span>}
    </span>
    {hat!=='none'&&<span className="seat-avatar-hat" data-hat={hat}>{hats[hat]}</span>}
    <span className="seat-avatar-body" data-pattern={pattern}>{patterns[pattern]}</span>
    <span className="seat-avatar-arms"/>
  </span>;
  return profileHref?<a className="seat-profile-link" href={profileHref} aria-label={profileName?profileName+'のプロフィール':'プロフィールを見る'}>
    {avatarArt}<span className="seat-profile-mark" aria-hidden="true">↗</span>
  </a>:avatarArt;
}

const presetKey='tokuoma-avatar-presets-v1';
const presetLabels=['いつもの','対戦用','お気に入り'];
type Look=Required<AvatarLook>;

export function AvatarEditor({member,busy,save}:{member:AvatarLook;busy:boolean;save:(look:Look)=>Promise<boolean>}) {
  const [draft,setDraft]=useState<Look|null>(null);
  const [presets,setPresets]=useState<(Look|null)[]>([]);
  const [notice,setNotice]=useState('');
  const current=avatarLook(member);
  const preview=draft??current;
  const hasChanges=Object.keys(current).some(key=>{
    const field=key as keyof Look;
    return current[field]!==preview[field];
  });

  useEffect(()=>{
    try {
      const stored:unknown=JSON.parse(localStorage.getItem(presetKey)??'[]');
      if (Array.isArray(stored)) setPresets(presetLabels.map((_,i)=>readAvatarLook(stored[i])));
    } catch { /* An unavailable store leaves the preset slots empty. */ }
  },[]);

  function update(field:keyof Look,value:string|number|null) {
    setDraft({...preview,[field]:value});
    setNotice('');
  }
  function storePreset(slot:number) {
    const updated=presetLabels.map((_,i)=>i===slot?preview:presets[i]??null);
    try {
      localStorage.setItem(presetKey,JSON.stringify(updated));
      setPresets(updated);
      setNotice(presetLabels[slot]+'に保存しました。');
    } catch {
      setNotice('この端末にセットを保存できませんでした。');
    }
  }

  return <details className="avatar-editor">
    <summary><SeatAvatar member={current}/><span>アバターを着せ替える</span></summary>
    <form onSubmit={async e=>{
      e.preventDefault();
      if (hasChanges&&!busy&&await save(preview)) {
        setDraft(null);
        setNotice('部屋に反映しました。');
      }
    }}>
      <div className="avatar-preview"><SeatAvatar member={preview}/><small>プレビュー</small></div>
      <div className="avatar-controls">
        <label>アバターの顔<select value={preview.avatar??''} disabled={busy} onChange={e=>update('avatar',e.target.value===''?null:Number(e.target.value))}>
          <option value="">顔なし・表情で選ぶ</option>
          {fighters.slice(0,playableFighterCount).map((fighter,i)=><option key={i} value={i}>{fighter}</option>)}
        </select></label>
        <label>服の色<select value={preview.shirt} disabled={busy} onChange={e=>update('shirt',e.target.value)}>
          {Object.entries(avatarShirts).map(([value,shirt])=><option key={value} value={value}>{shirt.label}</option>)}
        </select></label>
        {([['hat','帽子'],['pattern','服の柄'],['pose','ポーズ'],['face','顔なしの表情'],['base','足元の台座']] as const).map(([field,label])=>
          <label key={field}>{label}<select value={preview[field]} disabled={busy||(field==='face'&&preview.avatar!==null)} onChange={e=>update(field,e.target.value)}>
            {Object.entries(avatarOptions[field]).map(([value,title])=><option key={value} value={value}>{title}</option>)}
          </select></label>)}
      </div>
      <button type="submit" className="primary" disabled={busy||!hasChanges}>部屋に反映</button>
    </form>
    <div className="avatar-presets">
      <h4>着せ替えセット</h4>
      <p>この端末に3セット保存できます。「使う」で部屋にも反映します。</p>
      {presetLabels.map((label,i)=>{
        const preset=presets[i];
        return <div key={label}><strong>{label}</strong>
          <button type="button" className="secondary" disabled={!preset||busy} onClick={async ()=>{
            if (preset&&await save(preset)) {
              setDraft(null);
              setNotice(label+'を部屋に反映しました。');
            }
          }}>使う</button>
          <button type="button" className="secondary" disabled={busy} onClick={()=>storePreset(i)}>{preset?'上書き':'保存'}</button>
        </div>;
      })}
    </div>
    <p role="status">{notice}</p>
  </details>;
}
