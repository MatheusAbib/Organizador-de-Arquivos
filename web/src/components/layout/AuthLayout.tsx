import './AppLayout.css'
import './FundoDecorativo.css'
import type { ReactNode } from 'react'
import { Navbar } from './Navbar'
import { Footer } from './Footer'
import './AuthLayout.css'

interface AuthLayoutProps {
  children: ReactNode
  mostrarNavbar?: boolean
  fundoDecorativo?: boolean
  painelPublico?: boolean
}

export function AuthLayout({ children, mostrarNavbar = true, fundoDecorativo = false, painelPublico = false }: AuthLayoutProps) {
  return (
    <div className={`auth-layout ${mostrarNavbar ? "" : "auth-layout-sem-navbar"}`}>
      <div className={`auth-layout-inicial${fundoDecorativo ? ' app-layout-decorado' : ''}`}>
        {fundoDecorativo && <div className="app-layout-desenhos" aria-hidden="true" />}
        {mostrarNavbar && <Navbar publica />}

        <main className="auth-layout-content">
          {children}
        </main>
      </div>

      <Footer compacto painelPublico={painelPublico || !mostrarNavbar} />
    </div>
  )
}
