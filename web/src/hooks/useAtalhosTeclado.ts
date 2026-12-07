import { useEffect } from 'react'

interface Acoes {
  selecionar: () => void
  excluir: () => void
  renomear: () => void
  cancelar: () => void
  enviar: () => void
}

export function useAtalhosTeclado(acoes: Acoes) {
  useEffect(() => {
    function executar(evento: KeyboardEvent) {
      const alvo = evento.target

      if (alvo instanceof HTMLElement && alvo.closest('input, textarea, select, [contenteditable="true"]')) return
      if (document.querySelector('[role="dialog"], [aria-modal="true"]')) return

      const tecla = evento.key.toLowerCase()
      const controle = evento.ctrlKey || evento.metaKey

      if (controle && tecla === 'k') {
        evento.preventDefault()
        document.querySelector<HTMLInputElement>('.barra-acoes-busca-input')?.focus()
      } else if (controle && tecla === 'a') {
        evento.preventDefault()
        acoes.selecionar()
      } else if (controle && tecla === 'u') {
        evento.preventDefault()
        acoes.enviar()
      } else if (tecla === 'delete') {
        evento.preventDefault()
        acoes.excluir()
      } else if (tecla === 'f2') {
        evento.preventDefault()
        acoes.renomear()
      } else if (tecla === 'escape') {
        acoes.cancelar()
      }
    }

    window.addEventListener('keydown', executar)
    return () => window.removeEventListener('keydown', executar)
  }, [acoes])
}