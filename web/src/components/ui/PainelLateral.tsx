import type { ReactNode } from 'react'
import { Modal } from './Modal'
import './PainelLateral.css'

interface PainelLateralProps {
  titulo: string
  onFechar: () => void
  children: ReactNode
}

export function PainelLateral({ titulo, onFechar, children }: PainelLateralProps) {
  return (
    <Modal
      open
      onClose={onFechar}
      title={titulo}
      variant="sidebar"
    >
      {children}
    </Modal>
  )
}