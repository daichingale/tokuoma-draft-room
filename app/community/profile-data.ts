import {playableFighterCount} from '../fighters';
import {normalizePlayStyles} from './play-styles';

export const profileThemes=['lime','ice','violet','ember'] as const;
export type ProfileTheme=typeof profileThemes[number];

export const profileFighterGroups=[
  {key:'favorites',label:'好きなキャラ',limit:5,ranked:false},
  {key:'mains',label:'メインキャラ',limit:3,ranked:false},
  {key:'difficult',label:'対戦して苦手なキャラ',limit:3,ranked:false},
  {key:'strongest',label:'最強だと思うキャラ TOP3',limit:3,ranked:true},
  {key:'funToPlay',label:'使っていて楽しいキャラ TOP3',limit:3,ranked:true},
  {key:'funToFace',label:'対戦して楽しいキャラ TOP3',limit:3,ranked:true},
  {key:'wantToLearn',label:'これから練習したいキャラ',limit:3,ranked:false},
  {key:'favoriteDesigns',label:'見た目が好きなキャラ TOP3',limit:3,ranked:true},
] as const;
type FighterGroupKey=typeof profileFighterGroups[number]['key'];

const defaultRankLabels=['S','A','B','C','D','E'];
export type TierRow={id:string;label:string;fighters:number[]};
export type TierList={title:string;rows:TierRow[]};
export const tierTitleLimit=40;
export const tierLabelLimit=12;
export const tierRowLimit=12;
export const defaultTierList:TierList={
  title:'',
  rows:defaultRankLabels.map(label=>({id:label,label,fighters:[]})),
};

export type ProfileDetails=Record<FighterGroupKey,number[]>&{
  favorite:number|null;
  style:string;
  playStyles:string[];
  available:string;
  theme:ProfileTheme;
  tierList:TierList;
};
export const defaultProfileDetails:ProfileDetails={
  favorite:null,favorites:[],mains:[],difficult:[],strongest:[],funToPlay:[],funToFace:[],wantToLearn:[],favoriteDesigns:[],
  style:'',playStyles:[],available:'',theme:'lime',tierList:defaultTierList,
};

export function isProfileFighter(value:unknown):value is number{
  return typeof value==='number'&&Number.isInteger(value)&&value>=0&&value<playableFighterCount;
}

function fighterList(value:unknown,limit:number){
  return Array.isArray(value)?[...new Set(value.filter(isProfileFighter))].slice(0,limit):[];
}

function tierList(value:unknown):TierList{
  const input=value&&typeof value==='object'?value as {title?:unknown;rows?:unknown}:{};
  const seenFighters=new Set<number>();
  const seenRows=new Set<string>();
  const legacyRows=input.rows&&typeof input.rows==='object'?input.rows as Record<string,unknown>:{};
  const entries=Array.isArray(input.rows)?input.rows.slice(0,tierRowLimit)
    :defaultRankLabels.map(label=>({id:label,label,fighters:legacyRows[label]}));
  const rows:TierRow[]=[];
  for(const [index,entry] of entries.entries()){
    if(!entry||typeof entry!=='object')continue;
    let id=typeof entry.id==='string'&&/^[A-Za-z0-9_-]{1,48}$/.test(entry.id)?entry.id:'rank-'+index;
    let suffix=0;
    while(seenRows.has(id))id='rank-'+index+'-'+suffix++;
    seenRows.add(id);
    const label=typeof entry.label==='string'?entry.label.trim().slice(0,tierLabelLimit):'';
    const fighters=fighterList(entry.fighters,playableFighterCount).filter(fighter=>{
      if(seenFighters.has(fighter))return false;
      seenFighters.add(fighter);
      return true;
    });
    rows.push({id,label:label||'ランク '+(index+1),fighters});
  }
  return {
    title:typeof input.title==='string'?input.title.trim().slice(0,tierTitleLimit):'',
    rows:rows.length?rows:defaultTierList.rows,
  };
}

export function profileDetails(value:unknown):ProfileDetails{
  const data=value&&typeof value==='object'?value as Partial<ProfileDetails>:{};
  const details={...defaultProfileDetails};
  for(const {key,limit} of profileFighterGroups)details[key]=fighterList(data[key],limit);
  if(!Array.isArray(data.favorites)&&isProfileFighter(data.favorite))details.favorites=[data.favorite];
  return {
    ...details,favorite:details.favorites[0]??null,
    style:typeof data.style==='string'?data.style.trim().slice(0,48):'',
    playStyles:normalizePlayStyles(data.playStyles),
    available:typeof data.available==='string'?data.available.trim().slice(0,32):'',
    theme:profileThemes.includes(data.theme as ProfileTheme)?data.theme as ProfileTheme:'lime',
    tierList:tierList(data.tierList),
  };
}

export type FighterStat={fighter:number;games:number;wins:number};
export type ProfileStats={
  games:number;wins:number;rounds:number;roundWins:number;taken:number;lost:number;
  mostPlayed:FighterStat[];toughMatchups:FighterStat[];updatedAt:number;
};
