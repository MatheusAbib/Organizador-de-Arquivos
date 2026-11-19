
import { useMemo, useState } from 'react'

export function usePaginacao<T>(
  itens: T[],
  itensPorPaginaInicial = 8
) {
  const [paginaAtual, setPaginaAtual] = useState(1)

  const [itensPorPagina, setItensPorPagina] = useState(
    Math.max(1, itensPorPaginaInicial)
  )

  const totalPaginas = Math.max(
    1,
    Math.ceil(itens.length / itensPorPagina)
  )

  const paginaSegura = Math.min(paginaAtual, totalPaginas)

  const itensPaginados = useMemo(() => {
    const inicio = (paginaSegura - 1) * itensPorPagina

    return itens.slice(inicio, inicio + itensPorPagina)
  }, [itens, paginaSegura, itensPorPagina])

  function mudarPagina(nova: number) {
    setPaginaAtual(
      Math.min(Math.max(1, Math.trunc(nova)), totalPaginas)
    )
  }

  function mudarItensPorPagina(quantidade: number) {
    if (!Number.isFinite(quantidade) || quantidade < 1) return

    setItensPorPagina(Math.max(1, Math.trunc(quantidade)))
    setPaginaAtual(1)
  }

  function resetar() {
    setPaginaAtual(1)
  }

  return {
    paginaAtual: paginaSegura,
    itensPorPagina,
    totalPaginas,
    itensPaginados,
    totalItens: itens.length,
    mudarPagina,
    mudarItensPorPagina,
    resetar
  }
}
