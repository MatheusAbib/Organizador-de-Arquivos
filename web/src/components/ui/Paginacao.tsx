
import { useId } from 'react'
import {
  FiChevronLeft,
  FiChevronRight,
  FiChevronsLeft,
  FiChevronsRight
} from 'react-icons/fi'
import './Paginacao.css'

interface PaginacaoProps {
  paginaAtual: number
  totalPaginas: number
  totalItens: number
  itensPorPagina: number
  onMudarPagina: (pagina: number) => void
  fileiras?: number
  onMudarFileiras?: (fileiras: number) => void
  onMudarItensPorPagina?: (quantidade: number) => void
  opcoesItensPorPagina?: number[]
}

export function Paginacao({
  paginaAtual,
  totalPaginas,
  totalItens,
  itensPorPagina,
  onMudarPagina,
  fileiras = 2,
  onMudarFileiras,
  onMudarItensPorPagina,
  opcoesItensPorPagina = [10, 20, 30, 50]
}: PaginacaoProps) {
  const idFileiras = useId()
  const idItens = useId()

  if (
    totalPaginas <= 1 &&
    !onMudarFileiras &&
    !onMudarItensPorPagina
  ) {
    return null
  }

  const inicio =
    totalItens > 0 ? (paginaAtual - 1) * itensPorPagina + 1 : 0

  const fim = Math.min(paginaAtual * itensPorPagina, totalItens)

  const paginas: (number | '...')[] = []

  if (totalPaginas <= 7) {
    for (let i = 1; i <= totalPaginas; i++) {
      paginas.push(i)
    }
  } else {
    paginas.push(1)

    const inicioRange = Math.max(2, paginaAtual - 1)
    const fimRange = Math.min(totalPaginas - 1, paginaAtual + 1)

    if (inicioRange > 2) paginas.push('...')

    for (let i = inicioRange; i <= fimRange; i++) {
      paginas.push(i)
    }

    if (fimRange < totalPaginas - 1) paginas.push('...')

    paginas.push(totalPaginas)
  }

  return (
    <div className="paginacao">
      <span className="paginacao-info">
        Mostrando <strong>{inicio}</strong>–<strong>{fim}</strong> de{' '}
        <strong>{totalItens}</strong>
      </span>

      <div className="paginacao-botoes">
        <button
          type="button"
          className="paginacao-btn"
          id='primeira-pagina'
          onClick={() => onMudarPagina(1)}
          disabled={paginaAtual === 1}
          title="Primeira página"
          aria-label="Primeira página"
        >
          <FiChevronsLeft />
        </button>

        <button
          type="button"
          className="paginacao-btn"
          onClick={() => onMudarPagina(paginaAtual - 1)}
          disabled={paginaAtual === 1}
          title="Página anterior"
          aria-label="Página anterior"
        >
          <FiChevronLeft />
        </button>

        {paginas.map((p, i) =>
          p === '...' ? (
            <span
              key={`reticencias-${i}`}
              className="paginacao-reticencias"
            >
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              className={`paginacao-btn ${
                p === paginaAtual ? 'paginacao-btn-ativo' : ''
              }`}
              onClick={() => onMudarPagina(p)}
              aria-label={`Página ${p}`}
              aria-current={p === paginaAtual ? 'page' : undefined}
            >
              {p}
            </button>
          )
        )}

        <button
          type="button"
          className="paginacao-btn"
          onClick={() => onMudarPagina(paginaAtual + 1)}
          disabled={paginaAtual === totalPaginas}
          title="Próxima página"
          aria-label="Próxima página"
        >
          <FiChevronRight />
        </button>

        <button
          type="button"
          className="paginacao-btn"
          id='ultima-pagina'
          onClick={() => onMudarPagina(totalPaginas)}
          disabled={paginaAtual === totalPaginas}
          title="Última página"
          aria-label="Última página"
        >
          <FiChevronsRight />
        </button>
      </div>

      {onMudarFileiras && (
        <div className="paginacao-tamanho">
          <label htmlFor={idFileiras}>Mostrar:</label>

          <select
            id={idFileiras}
            value={fileiras}
            onChange={e => onMudarFileiras(Number(e.target.value))}
          >
            <option value={2}>2 fileiras</option>
            <option value={3}>3 fileiras</option>
            <option value={4}>4 fileiras</option>
            <option value={5}>5 fileiras</option>
            <option value={10}>10 fileiras</option>
          </select>
        </div>
      )}

      {onMudarItensPorPagina && (
        <div className="paginacao-tamanho">
          <label htmlFor={idItens}>Mostrar:</label>

          <select
            id={idItens}
            value={itensPorPagina}
            onChange={e =>
              onMudarItensPorPagina(Number(e.target.value))
            }
          >
            {Array.from(
              new Set([...opcoesItensPorPagina, itensPorPagina])
            )
              .sort((a, b) => a - b)
              .map(quantidade => (
                <option key={quantidade} value={quantidade}>
                  {quantidade} por página
                </option>
              ))}
          </select>
        </div>
      )}
    </div>
  )
}
