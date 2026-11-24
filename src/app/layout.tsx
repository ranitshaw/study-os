import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './utility-fallback.css';
import './globals.css';
export const metadata: Metadata={title:'Study OS AI 2.0',description:'Personal learning command center',manifest:'/manifest.webmanifest',icons:{icon:'/study-os.svg'}};
export default function RootLayout({children}:{children:ReactNode}){return <html lang="en" className="h-full antialiased"><body className="min-h-full">{children}</body></html>}
