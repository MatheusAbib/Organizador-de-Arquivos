import type { ReactNode } from 'react'
import { Navbar } from './Navbar'
import { Footer } from './Footer'
import './AppLayout.css'

interface AppLayoutProps {
  children: ReactNode
  acoes?: ReactNode
  fundoDecorativo?: boolean
}

export function AppLayout({ children, acoes, fundoDecorativo = false }: AppLayoutProps) {
  return (
    <div className={`app-layout${fundoDecorativo ? ' app-layout-decorado' : ''}`}>
      {fundoDecorativo && <div className="app-layout-desenhos" aria-hidden="true" />}
      <Navbar acoes={acoes} />
      <main className="app-layout-content">{children}</main>
      <Footer />
    </div>
  )
}

import './FundoDecorativo.css'
