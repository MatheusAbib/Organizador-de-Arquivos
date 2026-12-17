import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { FiLoader, FiSave, FiX, FiArrowLeft, FiCheck, FiTrash2, FiRefreshCw, FiPlus } from 'react-icons/fi'
import type { ButtonSize, ButtonVariant } from '@/types/ui'
import './Button.css'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
  loadingText?: string
  icon?: ReactNode
  iconPosition?: 'left' | 'right'
  fullWidth?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    loadingText,
    icon,
    iconPosition = 'left',
    fullWidth = false,
    disabled,
    className = '',
    children,
    ...rest
  },
  ref
) {
  const rotulo = typeof children === 'string' ? children.trim().toLowerCase() : ''
  const iconePadrao = /^salvar\b/.test(rotulo) ? <FiSave />
    : /^(cancelar|fechar)\b/.test(rotulo) ? <FiX />
    : /^voltar\b/.test(rotulo) ? <FiArrowLeft />
    : /^confirmar\b/.test(rotulo) ? <FiCheck />
    : /^(excluir|remover|limpar|esvaziar)\b/.test(rotulo) ? <FiTrash2 />
    : /^(tentar novamente|atualizar|restaurar)\b/.test(rotulo) ? <FiRefreshCw />
    : /^criar$/.test(rotulo) ? <FiPlus />
    : undefined
  const icone = icon === undefined ? iconePadrao : icon
  const classes = [
    'btn',
    `btn-${variant}`,
    `btn-${size}`,
    fullWidth ? 'btn-full' : '',
    className
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <button
      ref={ref}
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      className={classes}
      {...rest}
    >
      {loading ? (
        <>
          <FiLoader className="btn-spinner" aria-hidden />
          <span>{loadingText ?? children}</span>
        </>
      ) : (
        <>
          {icone && iconPosition === 'left' && (
            <span className="btn-icon" aria-hidden>{icone}</span>
          )}
          {children}
          {icone && iconPosition === 'right' && (
            <span className="btn-icon" aria-hidden>{icone}</span>
          )}
        </>
      )}
    </button>
  )
})
