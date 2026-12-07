import { useEffect, useRef, useState } from 'react'
import { obterMiniatura, suportaMiniatura } from '@/utils/miniaturasArquivo'
import type { Miniatura } from '@/utils/miniaturasArquivo'

export function useMiniaturaArquivo(nome: string, tamanho: number) {
  const ref = useRef<HTMLDivElement>(null)
  const [resultado, setResultado] = useState<{ nome: string; miniatura: Miniatura | null } | null>(null)
  const suportado = suportaMiniatura(nome, tamanho)
  useEffect(() => {
    if (!suportado || !ref.current) return
    let ativo = true
    const observer = new IntersectionObserver(([entrada]) => {
      if (!entrada.isIntersecting) return
      observer.disconnect()
      void obterMiniatura(nome).then(miniatura => {
        if (ativo) setResultado({ nome, miniatura })
      })
    })
    observer.observe(ref.current)
    return () => { ativo = false; observer.disconnect() }
  }, [nome, suportado])
  const atual = resultado?.nome === nome ? resultado : null
  return { ref, miniatura: atual?.miniatura, carregando: suportado && !atual }
}
