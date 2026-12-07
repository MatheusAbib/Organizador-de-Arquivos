import type { ReactNode } from 'react'
import { FiGrid, FiList, FiSearch, FiX } from 'react-icons/fi'
import './BarraAcoes.css'

export type Visualizacao = 'grid' | 'lista'

interface BarraAcoesProps {
  filtros?: ReactNode
  busca: string
  onBuscaChange: (valor: string) => void
  visualizacao: Visualizacao
  onVisualizacaoChange: (valor: Visualizacao) => void
}

export function BarraAcoes({
  filtros,
  busca,
  onBuscaChange,
  visualizacao,
  onVisualizacaoChange
}: BarraAcoesProps) {
  return (
    <div className="barra-acoes">
      <div className="barra-acoes-busca">
        <FiSearch className="barra-acoes-busca-icon" />
        <input
          type="text"
          className="barra-acoes-busca-input"
          placeholder="Buscar arquivos pelo nome..."
          value={busca}
          onChange={(e) => onBuscaChange(e.target.value)}
        />
        {busca && (
          <button
            type="button"
            className="barra-acoes-busca-limpar"
            onClick={() => onBuscaChange('')}
            aria-label="Limpar busca"
          >
            <FiX />
          </button>
        )}
      </div>

      {filtros}
      <div className="barra-acoes-visualizacao" role="group" aria-label="Modo de visualização">
        <button
          type="button"
          className={`barra-acoes-visualizacao-btn ${
            visualizacao === 'grid' ? 'ativo' : ''
          }`}
          onClick={() => onVisualizacaoChange('grid')}
          title="Visualização em grade"
        >
          <FiGrid />
          <span>Grade</span>
        </button>
        <button
          type="button"
          className={`barra-acoes-visualizacao-btn ${
            visualizacao === 'lista' ? 'ativo' : ''
          }`}
          onClick={() => onVisualizacaoChange('lista')}
          title="Visualização em lista"
        >
          <FiList />
          <span>Lista</span>
        </button>
      </div>




    </div>
  )
}
