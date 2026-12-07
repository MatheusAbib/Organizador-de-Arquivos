import type { ReactNode } from 'react'
import { Navbar } from './Navbar'
import { Footer } from './Footer'
import './AuthLayout.css'

interface AuthLayoutProps {
  children: ReactNode
  mostrarNavbar?: boolean
}

export function AuthLayout({ children, mostrarNavbar = true }: AuthLayoutProps) {
  return (
    <div className={`auth-layout ${mostrarNavbar ? "" : "auth-layout-sem-navbar"}`}>
      <div className="auth-layout-inicial">
        {mostrarNavbar && <Navbar publica />}

        <main className="auth-layout-content">
          {children}
        </main>
      </div>

      <Footer compacto painelPublico={!mostrarNavbar} />
    </div>
  )
}
