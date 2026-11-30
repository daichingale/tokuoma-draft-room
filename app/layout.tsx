import type { Metadata, Viewport } from 'next';
import './globals.css';
export const metadata:Metadata={title:'特おま対戦' ,description:'ログイン不要。5キャラから3キャラを選んで同時公開。'};
export const viewport:Viewport={viewportFit:"cover"};
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>){return <html lang="ja"><body>{children}</body></html>;}
