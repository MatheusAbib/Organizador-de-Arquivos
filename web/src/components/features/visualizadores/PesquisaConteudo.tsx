import { useEffect, useMemo, useState } from 'react'
import { FiSearch, FiChevronUp, FiChevronDown, FiX } from 'react-icons/fi'

interface Props {
  conteudo: string
  onNavegar: (linha: number) => void
  onTermo: (termo: string) => void
}

export function PesquisaConteudo({ conteudo, onNavegar, onTermo }: Props) {
  const [termo, setTermo] = useState('')
  const [indice, setIndice] = useState(0)

  const resultados = useMemo(() => {
    if (!termo.trim()) return []

    const busca = termo.toLowerCase()
    const encontrados: number[] = []

    conteudo.split('\n').slice(0, 20000).forEach((linha, i) => {
      const texto = linha.toLowerCase()
      let posicao = texto.indexOf(busca)

      while (posicao !== -1 && encontrados.length < 20000) {
        encontrados.push(i)
        posicao = texto.indexOf(busca, posicao + busca.length)
      }
    })

    return encontrados
  }, [conteudo, termo])

  useEffect(() => {
    if (resultados.length) onNavegar(resultados[indice % resultados.length])
  }, [indice, resultados, onNavegar])

  function alterar(valor: string) {
    setTermo(valor)
    setIndice(0)
    onTermo(valor)
  }

  function navegar(direcao: number) {
    if (!resultados.length) return
    setIndice(atual => (atual + direcao + resultados.length) % resultados.length)
  }

  return (
    <div className="ve-pesquisa">
      <FiSearch />
      <input
        value={termo}
        placeholder="Pesquisar no arquivo..."
        aria-label="Pesquisar no arquivo"
        onChange={e => alterar(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter') navegar(e.shiftKey ? -1 : 1)
          if (e.key === 'Escape') alterar('')
        }}
      />
      {termo && (
        <>
          <small>{resultados.length ? `${indice + 1} de ${resultados.length}` : 'Sem resultados'}</small>
          <button type="button" title="Anterior" disabled={!resultados.length} onClick={() => navegar(-1)}><FiChevronUp /></button>
          <button type="button" title="Próximo" disabled={!resultados.length} onClick={() => navegar(1)}><FiChevronDown /></button>
          <button type="button" title="Limpar pesquisa" onClick={() => alterar('')}><FiX /></button>
        </>
      )}
    </div>
  )
}

export function TextoDestacado({ texto, termo }: { texto: string; termo: string }) {
  if (!termo.trim()) return <>{texto || ' '}</>

  const busca = termo.toLowerCase()
  const original = texto.toLowerCase()
  const partes = []
  let inicio = 0
  let posicao = original.indexOf(busca)

  while (posicao !== -1) {
    partes.push(texto.slice(inicio, posicao))
    partes.push(<mark key={posicao}>{texto.slice(posicao, posicao + termo.length)}</mark>)
    inicio = posicao + termo.length
    posicao = original.indexOf(busca, inicio)
  }

  partes.push(texto.slice(inicio))

  return <>{partes}</>
}