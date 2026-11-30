import type {Metadata} from 'next';
import type {ReactNode} from 'react';

export const metadata:Metadata={
  title:'おまよわ番付',
  description:'おまかせ対戦の幽閉ポイントと日ごとの番付を記録。',
};

export default function OmayowaLayout({children}:{children:ReactNode}){
  return children;
}
