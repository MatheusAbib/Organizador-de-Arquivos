import { useEffect, useRef, useState } from 'react'
import { obterPreferencias, salvarPreferencias, type Preferencias } from '@/services/produtividade'

const padrao: Preferencias = {
  visualizacao: 'grid',
  ordenacao: 'manual',
  fileiras: 2
}

export function usePreferencias(usuarioId?: number) {
  const [preferencias, setPreferencias] = useState<Preferencias>(padrao)
  const [carregado, setCarregado] = useState(false)
  const fila = useRef<Promise<void>>(Promise.resolve())

  useEffect(() => {
    let ativo = true
    setCarregado(false)
    setPreferencias(padrao)

    if (!usuarioId) return

    obterPreferencias().then(dados => {
      if (ativo) {
        setPreferencias(dados)
        setCarregado(true)
      }
    }).catch(() => {
      if (ativo) setCarregado(true)
    })

    return () => { ativo = false }
  }, [usuarioId])

  useEffect(() => {
    if (!usuarioId || !carregado) return

    const timer = window.setTimeout(() => {
      fila.current = fila.current.catch(() => undefined).then(async () => {
        await salvarPreferencias(preferencias)
      }).catch(erro => console.error('Erro ao salvar preferências:', erro))
    }, 350)

    return () => window.clearTimeout(timer)
  }, [preferencias, usuarioId, carregado])

  return { preferencias, setPreferencias, carregado }
}