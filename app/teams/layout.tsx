import type {Metadata} from 'next';
import type {ReactNode} from 'react';

export const metadata:Metadata={title:'チーム対戦・チームビンゴ',description:'スマブラの団体戦・2on2と、勝ったキャラでマスを埋めるチームビンゴ。'};
export default function TeamLayout({children}:{children:ReactNode}){
  return children;
}
