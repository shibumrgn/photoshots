import { AppContextProvider } from '@/contexts/AppContextProvider'
import './globals.css'
import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import React from 'react'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Photoshots.in',
  description: 'A lightweight browser photo editor for local image adjustments.',
}

interface IProps {
  children: React.ReactNode;
}

const RootLayout = (props: IProps) => {
  return (
    <html lang="en">
      <body className={inter.className}>
        <AppContextProvider>
          {props.children}
        </AppContextProvider>
      </body>
    </html>
  )
}

export default RootLayout;
