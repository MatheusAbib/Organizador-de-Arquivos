import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  FiAlertTriangle,
  FiChevronDown,
  FiLogOut,
  FiStar,
  FiUser
} from 'react-icons/fi'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { useOverlayCarregando } from '@/hooks/useOverlayCarregando'
import { ModalPerfil } from './ModalPerfil'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { useTema } from '@/hooks/useTema'
import { FiMoon, FiSun } from 'react-icons/fi'
import './MenuUsuario.css'

interface MenuUsuarioProps {
  onFavoritos?: () => void
  contadorFavoritos?: number
  acoes?: ReactNode
  aberto: boolean
  setAberto: React.Dispatch<React.SetStateAction<boolean>>
}

export function MenuUsuario({
  onFavoritos,
  contadorFavoritos = 0,
  acoes,
  aberto,
  setAberto
}: MenuUsuarioProps) {
  const { usuario, logout } = useAuth()
  const { tema, alternarTema } = useTema()
  const [naoLidas, setNaoLidas] = useState(0)
  const navigate = useNavigate()
  const overlay = useOverlayCarregando()

  const [perfilAberto, setPerfilAberto] = useState(false)
  const [confirmarSair, setConfirmarSair] = useState(false)
  const refMenu = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickFora(e: MouseEvent) {
      if (refMenu.current && !refMenu.current.contains(e.target as Node)) {
        setAberto(false)
      }
    }

    if (aberto) {
      document.addEventListener('mousedown', handleClickFora)
    }

    return () => document.removeEventListener('mousedown', handleClickFora)
  }, [aberto, setAberto])

  function abrirConfirmacaoSair() {
    setAberto(false)
    setConfirmarSair(true)
  }

  function handleLogout() {
    setConfirmarSair(false)
    overlay.mostrar('Saindo...')
    setTimeout(() => {
      logout()
      navigate('/login', { replace: true })
      overlay.esconder()
    }, 300)
  }

  useEffect(() => {
    function atualizar(evento: Event) {
      setNaoLidas((evento as CustomEvent<number>).detail)
    }

    window.addEventListener('notificacoes:contador', atualizar)

    return () => window.removeEventListener('notificacoes:contador', atualizar)
  }, [])

  useEffect(() => {
    function fechar(evento: KeyboardEvent) {
      if (evento.key === 'Escape') setAberto(false)
    }

    document.addEventListener('keydown', fechar)

    return () => document.removeEventListener('keydown', fechar)
  }, [])

  function handlePerfil() {
    setAberto(false)
    setPerfilAberto(true)
  }

  const primeiroNome = usuario?.nome?.split(' ')[0] ?? 'Usuário'

  return (
    <>
      <div className="menu-usuario" ref={refMenu}>

          <button
            type="button"
            className="menu-usuario-btn"
            onClick={() => setAberto(v => !v)}
            aria-haspopup="menu"
            aria-expanded={aberto}
          >
          <span className="menu-usuario-avatar-container">
            <FiUser className="menu-usuario-avatar" />
            {acoes && naoLidas > 0 && (
              <span
                className="menu-usuario-notificacao"
                aria-label={`${naoLidas} notificações não lidas`}
              >
                {naoLidas > 99 ? '99+' : naoLidas}
              </span>
            )}
          </span>
          <span className="menu-usuario-nome">{primeiroNome}</span>
          <FiChevronDown className="menu-usuario-seta" />
        </button>
        

        {aberto && (
          <div className="menu-usuario-dropdown" role="menu">
            <div className="menu-usuario-header">
              <strong>{usuario?.nome}</strong>
              <small>{usuario?.email}</small>
            </div>

            <button
              type="button"
              className="menu-usuario-item"
              onClick={handlePerfil}
              role="menuitem"
            >
              <FiUser />
              Ver perfil
            </button>

            {onFavoritos && (
              <button
                type="button"
                className="menu-usuario-item"
                onClick={() => {
                  setAberto(false)
                  onFavoritos()
                }}
                role="menuitem"
              >
                <FiStar />
                <span>Favoritos</span>
                <span className="menu-usuario-contador">
                    {contadorFavoritos}
                  </span>
              </button>
            )}

            <div
              className="menu-usuario-acoes-destino"
              id="menu-usuario-acoes-destino"
            />

                        <button
              type="button"
              className="menu-usuario-item"
              onClick={alternarTema}
              role="menuitem"
            >
              {tema === 'escuro' ? <FiSun /> : <FiMoon />}
              <span>{tema === 'escuro' ? 'Tema claro' : 'Tema escuro'}</span>
            </button>

            <div className="menu-usuario-divisor" />

            <button
              type="button"
              className="menu-usuario-item menu-usuario-item-sair"
              onClick={abrirConfirmacaoSair}
              role="menuitem"
            >
              <FiLogOut />
              Sair
            </button>
          </div>
        )}
      </div>

      {acoes && (
        <div
          className={`menu-usuario-acoes-persistentes ${aberto ? 'aberto' : ''}`}
          onClick={evento => { if ((evento.target as HTMLElement).closest(".menu-usuario-item")) setAberto(false) }}
        >
          {acoes}
        </div>
      )}

      <ModalPerfil aberto={perfilAberto} onFechar={() => setPerfilAberto(false)} />

      <Modal
        open={confirmarSair}
        onClose={() => setConfirmarSair(false)}
        title="Sair do sistema"
        icon={<FiAlertTriangle />}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmarSair(false)}>
              Cancelar
            </Button>
            <Button variant="danger" onClick={handleLogout} icon={<FiLogOut />}>
              Sair
            </Button>
          </>
        }
      >
        <p>Tem certeza que deseja sair do sistema?</p>
      </Modal>
    </>
  )
}
