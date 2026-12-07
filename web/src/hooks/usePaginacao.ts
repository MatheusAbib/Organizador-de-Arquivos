import { useEffect, useMemo, useState } from 'react'

export function usePaginacao<T>(
  itens: T[],
  itensPorPaginaInicial = 8
) {
  const quantidadeInicial = Math.max(1, Math.trunc(itensPorPaginaInicial))

  const [paginaAtual, setPaginaAtual] = useState(1)
  const [quantidadeManual, setQuantidadeManual] = useState<number | null>(null)

  const itensPorPagina = quantidadeManual ?? quantidadeInicial

  const totalPaginas = Math.max(
    1,
    Math.ceil(itens.length / itensPorPagina)
  )

  const paginaSegura = Math.min(paginaAtual, totalPaginas)

  useEffect(() => {
    setQuantidadeManual(null)
    setPaginaAtual(1)
  }, [quantidadeInicial])

  useEffect(() => {
    setPaginaAtual(atual => Math.min(atual, totalPaginas))
  }, [totalPaginas])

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

    setQuantidadeManual(Math.max(1, Math.trunc(quantidade)))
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