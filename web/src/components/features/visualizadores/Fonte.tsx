import { useEffect, useId, useState } from 'react'
import { FiType } from 'react-icons/fi'
import { ErroVisualizador } from '@/components/ui/ErroVisualizador'

interface Props {
  url: string
  onBaixar?: () => void
}

export default function Fonte({ url, onBaixar }: Props) {
  const id = useId()
  const familia = `FontePreview${id.replace(/[^a-zA-Z0-9]/g, '')}`
  const [estado, setEstado] = useState('carregando')
  const [tamanho, setTamanho] = useState(48)
  const [texto, setTexto] = useState('A rápida raposa marrom salta sobre o cão preguiçoso.')

  useEffect(() => {
    let ativo = true
    let fonte: FontFace | undefined
    const controller = new AbortController()

    async function carregar() {
      try {
        const resposta = await fetch(url, { signal: controller.signal })
        if (!resposta.ok) throw new Error()
        const dados = await resposta.arrayBuffer()
        if (dados.byteLength > 20 * 1024 * 1024) throw new Error()
        fonte = new FontFace(familia, dados)
        await fonte.load()

        if (ativo) {
          document.fonts.add(fonte)
          setEstado('ok')
        }
      } catch {
        if (ativo) setEstado('erro')
      }
    }

    void carregar()

    return () => {
      ativo = false
      controller.abort()
      if (fonte) document.fonts.delete(fonte)
    }
  }, [url, familia])

  if (estado === 'carregando') {
    return <div className="ve-estado"><span className="ve-spinner" />Carregando fonte...</div>
  }

  if (estado === 'erro') {
    return <ErroVisualizador icone={<FiType />} titulo="Não foi possível carregar a fonte" onBaixar={onBaixar} />
  }

  return (
    <div className="ve-fonte">
      <div className="ve-barra">
        <label>Tamanho: {tamanho}px
          <input type="range" min={12} max={120} value={tamanho} onChange={e => setTamanho(Number(e.target.value))} />
        </label>
      </div>
      <textarea value={texto} onChange={e => setTexto(e.target.value)} aria-label="Texto de demonstração" />
      <div className="ve-fonte-amostra" style={{ fontFamily: familia, fontSize: tamanho }}>{texto}</div>
      <div className="ve-fonte-alfabeto" style={{ fontFamily: familia }}>
        <p>ABCDEFGHIJKLMNOPQRSTUVWXYZ</p>
        <p>abcdefghijklmnopqrstuvwxyz</p>
        <p>0123456789</p>
        <p>ÁÀÃÂÉÊÍÓÔÕÚÇ áàãâéêíóôõúç</p>
        <p>!@#$%&*()_+-=</p>
      </div>
    </div>
  )
}