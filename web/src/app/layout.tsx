import { AppContextProvider } from '@/contexts/AppContextProvider'
import './globals.css'
import type { Metadata } from 'next'
import { Manrope, Bodoni_Moda } from 'next/font/google'
import React from 'react'

const manrope = Manrope({ subsets: ['latin'], variable: '--font-manrope' })
const bodoni = Bodoni_Moda({ subsets: ['latin'], variable: '--font-bodoni' })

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
      <body className={`${manrope.variable} ${bodoni.variable}`}>
        <AppContextProvider>
          {props.children}
        </AppContextProvider>
      </body>
    </html>
  )
}

export default RootLayout;
