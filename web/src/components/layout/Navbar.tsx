import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { FiFolder, FiMenu, FiX } from 'react-icons/fi'
import { BotaoTema } from '@/components/ui/BotaoTema'
import { MenuUsuario } from './MenuUsuario'
import { ModalFavoritos } from './ModalFavoritos'
import { useFavoritos } from '@/hooks/useFavoritos'
import { useAuth } from '@/hooks/useAuth'
import './Navbar.css'

interface NavbarProps {
  publica?: boolean
  acoes?: ReactNode
}

export function Navbar({ publica = false, acoes }: NavbarProps) {
  const { contador, abrirModal } = useFavoritos()
  const { autenticado, ehAdmin } = useAuth()
  const location = useLocation()

  const contexto = publica || !autenticado
    ? 'publico'
    : location.pathname.startsWith('/admin')
      ? 'admin'
      : 'usuario'

  const exibirUsuario = contexto !== 'publico'
  const exibirFavoritos = contexto === 'usuario' && !ehAdmin

  const [menuAberto, setMenuAberto] = useState(false)
  const refNav = useRef<HTMLElement>(null)

  useEffect(() => {
    function fechar(event: MouseEvent) {
      if (refNav.current && !refNav.current.contains(event.target as Node)) {
        setMenuAberto(false)
      }
    }

    function fecharEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMenuAberto(false)
      }
    }

    document.addEventListener('mousedown', fechar)
    document.addEventListener('keydown', fecharEscape)

    return () => {
      document.removeEventListener('mousedown', fechar)
      document.removeEventListener('keydown', fecharEscape)
    }
  }, [])

  function handleFavoritos() {
    setMenuAberto(false)
    abrirModal()
  }

  return (
    <>
      <header
        className={`navbar navbar-${contexto}`}
        ref={refNav}
      >
        <div className="navbar-brand">
          <div className="navbar-brand-icone">
            <FiFolder />
          </div>

          <div className="navbar-brand-textos">
            <h1>Organizador de Arquivos</h1>
          </div>
        </div>

        {exibirUsuario && (
          <button
            type="button"
            className="navbar-hamburguer"
            onClick={() => setMenuAberto((valor) => !valor)}
            aria-label={menuAberto ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={menuAberto}
            aria-controls="navbar-menu"
          >
            {menuAberto ? <FiX /> : <FiMenu />}
          </button>
        )}

        <div
          id="navbar-menu"
          className={`navbar-actions ${menuAberto ? 'navbar-actions-aberto' : ''}`}
        >
          {!exibirUsuario && <BotaoTema />}

          {exibirUsuario && (
          <MenuUsuario
            aberto={menuAberto}
            setAberto={setMenuAberto}
            onFavoritos={exibirFavoritos ? handleFavoritos : undefined}
            contadorFavoritos={contador}
            acoes={exibirFavoritos ? acoes : undefined}
          />
          )}
        </div>
      </header>

      {exibirFavoritos && <ModalFavoritos />}
    </>
  )
}
