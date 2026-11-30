import type {Metadata} from 'next';
import type {ReactNode} from 'react';

export const metadata:Metadata={title:'ファイター選び',description:'スマブラ全86体のファイターを、質問と分岐で絞り込む。'};
export default function FighterFlowLayout({children}:{children:ReactNode}){
  return children;
}
