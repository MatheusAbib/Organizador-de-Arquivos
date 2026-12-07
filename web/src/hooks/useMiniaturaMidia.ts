import { useEffect, useRef, useState } from 'react'
import { obterMiniaturaMidia, suportaMiniaturaMidia } from '@/utils/miniaturasMidia'

export function useMiniaturaMidia(nome: string, url?: string, segundo?: number) {
  const ref = useRef<HTMLDivElement>(null)
  const chave = (url ?? nome) + '#' + (segundo ?? 'auto')
  const suportado = suportaMiniaturaMidia(nome)
  const [resultado, setResultado] = useState<{ chave: string; src: string | null } | null>(null)

  useEffect(() => {
    if (!suportado || !ref.current) return

    let ativo = true

    const observer = new IntersectionObserver(([entrada]) => {
      if (!entrada.isIntersecting) return

      observer.disconnect()

      void obterMiniaturaMidia(nome, url, segundo).then(src => {
        if (ativo) setResultado({ chave, src })
      })
    })

    observer.observe(ref.current)

    return () => {
      ativo = false
      observer.disconnect()
    }
  }, [nome, url, chave, suportado, segundo])

  const atual = resultado?.chave === chave ? resultado : null

  return {
    ref,
    src: atual?.src,
    carregando: suportado && !atual
  }
}