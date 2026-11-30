'use client';
import {useState} from 'react';
import assets from './fighter-assets.json';

export function FighterImage({fighter, className='',thumbnail=false}:{fighter:number;className?:string;thumbnail?:boolean}){
 const [failedImage,setFailedImage]=useState<string|null>(null),asset=assets[fighter];
 if(!asset)return null;
 const raster=asset.image.endsWith('.webp');
 const image=thumbnail&&raster?asset.image.replace('/fighters/','/fighter-icons/'):asset.image;
 const crop=thumbnail&&raster?null:asset.crop;
 const style=crop?{position:'absolute' as const,width:crop[3]/crop[2]*100+'%',height:crop[4]/crop[2]*100+'%',left:-crop[0]/crop[2]*100+'%',top:-crop[1]/crop[2]*100+'%',maxWidth:'none'}:undefined;
 const portrait=<img src={image} alt="" loading={className==='card-portrait'?'eager':'lazy'}
   decoding="async" style={style} onError={()=>setFailedImage(image)} draggable={false}/>;
 const content=raster&&!thumbnail?<picture className="fighter-portrait-source">
   <source srcSet={asset.image.replace(/\.webp$/,'.avif')} type="image/avif"/>
   {portrait}
 </picture>:portrait;
 return <span className={'fighter-image '+className} aria-hidden="true">
   {failedImage===image?<span>✦</span>:crop?<span className="fighter-crop">{content}</span>:content}
 </span>;
}
export function fighterNumber(fighter:number){return assets[fighter]?.number||'?';}
