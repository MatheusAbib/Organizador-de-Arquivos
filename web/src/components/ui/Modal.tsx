import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { FiX } from 'react-icons/fi'
import './Modal.css'

const pilha: HTMLElement[] = []
let camadaAtual = 2000
let overflowAnterior = ''

interface ModalProps {
  variant?: 'default' | 'viewer' | 'sheet' | 'sidebar'
  viewerWidth?: number
  viewerTall?: boolean
  actions?: ReactNode
  open: boolean
  onClose: () => void
  title?: ReactNode
  icon?: ReactNode
  children: ReactNode
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg'
  closeOnOverlay?: boolean
  closeOnEsc?: boolean
}

export function Modal({
  open,
  onClose,
  title,
  icon,
  children,
  footer,
  size = 'md',
  variant = 'default',
  viewerWidth = 1200,
  viewerTall = false,
  actions,
  closeOnOverlay = true,
  closeOnEsc = true
}: ModalProps) {
  const caixa = useRef<HTMLDivElement>(null)
  const [renderizar, setRenderizar] = useState(open)
  const [fechando, setFechando] = useState(false)

  useEffect(() => {
    if (open) {
      setRenderizar(true)
      setFechando(false)
      return
    }

    if (!renderizar) return

    setFechando(true)

    const duracao = variant === 'sheet' ? 300 : variant === 'sidebar' ? 220 : 200
    const temporizador = window.setTimeout(() => {
      setRenderizar(false)
      setFechando(false)
    }, duracao)

    return () => window.clearTimeout(temporizador)
  }, [open, renderizar, variant])
  const fechamentoSolicitado = useRef(false)
  const temporizadorFechamento = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (temporizadorFechamento.current !== null) {
        window.clearTimeout(temporizadorFechamento.current)
      }
    }
  }, [])

  function solicitarFechamento() {
    if (fechamentoSolicitado.current) return

    if (variant !== 'sidebar') {
      onClose()
      return
    }

    fechamentoSolicitado.current = true
    setFechando(true)

    const duracao = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 0
      : 300

    temporizadorFechamento.current = window.setTimeout(() => {
      fechamentoSolicitado.current = false
      temporizadorFechamento.current = null
      onClose()
    }, duracao)
  }

  const tituloId = useId()
  const atual = useRef({ onClose, closeOnEsc })
  atual.current = { onClose: solicitarFechamento, closeOnEsc }

  useEffect(() => {
    const elemento = caixa.current
    if (!open || !renderizar || !elemento) return
    const focoAnterior = document.activeElement as HTMLElement | null
    if (!pilha.length) {
      overflowAnterior = document.body.style.overflow
      document.body.style.overflow = 'hidden'
    }
    pilha.push(elemento)
    const overlay = elemento.parentElement!
    overlay.style.zIndex = String(++camadaAtual)
    if (!elemento.contains(document.activeElement)) elemento.focus()

    function handleKey(e: KeyboardEvent) {
      if (pilha[pilha.length - 1] !== elemento) return
      if (e.key === 'Escape' && atual.current.closeOnEsc) {
        e.preventDefault()
        atual.current.onClose()
      }
      if (e.key === 'Tab') {
        const itens = Array.from(elemento!.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not(:disabled), textarea:not(:disabled), select:not(:disabled), iframe, [tabindex="0"]')).filter(item => item.getClientRects().length > 0)
        const primeiro = itens[0]
        const ultimo = itens[itens.length - 1]
        if (!primeiro) { e.preventDefault(); elemento!.focus(); return }
        if (!itens.includes(document.activeElement as HTMLElement) || (e.shiftKey && document.activeElement === primeiro) || (!e.shiftKey && document.activeElement === ultimo)) {
          e.preventDefault()
          ;(e.shiftKey ? ultimo : primeiro).focus()
        }
      }
    }
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('keydown', handleKey)
      const eraTopo = pilha[pilha.length - 1] === elemento
      const indice = pilha.indexOf(elemento)
      if (indice >= 0) pilha.splice(indice, 1)
      if (!pilha.length) document.body.style.overflow = overflowAnterior
      if (eraTopo) {
        const topo = pilha[pilha.length - 1]
        if (focoAnterior?.isConnected && (!topo || topo.contains(focoAnterior))) focoAnterior.focus()
        else topo?.focus()
      }
    }
  }, [open, renderizar])

  if (!renderizar) return null

  return createPortal(
    <div
      className={`modal-overlay ${variant === 'viewer' ? 'modal-overlay-viewer' : variant === 'sheet' ? 'modal-overlay-sheet' : variant === 'sidebar' ? 'modal-overlay-sidebar' : ''} ${fechando ? 'modal-fechando' : ''}`}
      onClick={closeOnOverlay ? solicitarFechamento : undefined}
    >
      <div
        ref={caixa}
        tabIndex={-1}
        className={`modal-box modal-${size} ${variant === 'viewer' ? 'modal-viewer' : variant === 'sheet' ? 'modal-sheet' : variant === 'sidebar' ? 'modal-sidebar' : ''} ${fechando ? 'modal-fechando' : ''}`}
        style={variant === 'viewer' ? { maxWidth: viewerWidth, height: viewerTall ? '90dvh' : undefined } : undefined}
        aria-labelledby={title ? tituloId : undefined}
        aria-label={title ? undefined : 'Janela de diálogo'}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        {title && (
          <header className="modal-head">
            <h2 id={tituloId} className="modal-title">
              {icon && <span className="modal-title-icon">{icon}</span>}
              {title}
            </h2>
            <div className="modal-actions">
            {actions}
            <button
              type="button"
              className="modal-close"
              onClick={solicitarFechamento}
              aria-label="Fechar"
            >
              <FiX />
            </button>
            </div>
          </header>
        )}

        <div className="modal-body">{children}</div>

        {footer && <footer className="modal-foot">{footer}</footer>}
      </div>
    </div>,
    document.body
  )
}
