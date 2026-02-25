import { AppContextProvider } from '@/contexts/AppContextProvider'
import './globals.css'
import type { Metadata } from 'next'
import React from 'react'

export const metadata: Metadata = {
  title: 'Photoshots',
  description: 'Browser-only minimal image editor',
}

interface IProps {
  children: React.ReactNode;
}

const RootLayout = (props: IProps) => {
  return (
    <html lang="en">
      <body style={{ fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif' }}>
        <AppContextProvider>
          {props.children}
        </AppContextProvider>
      </body>
    </html>
  )
}

export default RootLayout;