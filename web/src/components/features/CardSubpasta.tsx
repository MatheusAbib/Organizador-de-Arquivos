
import { FiCopy, FiEdit2, FiFolder, FiTrash2 } from 'react-icons/fi'
import type { Pasta } from '@/types/arquivo'
import './CardSubpasta.css'

interface CardSubpastaProps {
  pasta: Pasta
  contagemArquivos: number
  onAbrir: (pasta: Pasta) => void
  onEditar?: (pasta: Pasta) => void
  onExcluir?: (pasta: Pasta) => void
  onAdicionarExistentes?: (pasta: Pasta) => void
}

export function CardSubpasta({
  pasta,
  contagemArquivos,
  onAbrir,
  onEditar,
  onExcluir,
  onAdicionarExistentes
}: CardSubpastaProps) {
  return (
    <div className="card-subpasta" onClick={() => onAbrir(pasta)}>
      <div className="card-subpasta-topo">
        <span className="card-subpasta-tipo">
          <FiFolder />
          Subpasta
        </span>

        <div className="card-subpasta-acoes">
          {onAdicionarExistentes && (
            <button
              type="button"
              className="card-subpasta-acao card-subpasta-acao-adicionar"
              onClick={(e) => {
                e.stopPropagation()
                onAdicionarExistentes(pasta)
              }}
              title="Adicionar arquivos existentes"
              aria-label="Adicionar arquivos existentes"
            >
              <FiCopy />
            </button>
          )}

          {onEditar && (
            <button
              type="button"
              className="card-subpasta-acao card-subpasta-acao-editar"
              onClick={(e) => {
                e.stopPropagation()
                onEditar(pasta)
              }}
              title="Renomear subpasta"
              aria-label="Renomear subpasta"
            >
              <FiEdit2 />
            </button>
          )}

          {onExcluir && (
            <button
              type="button"
              className="card-subpasta-acao card-subpasta-acao-excluir"
              onClick={(e) => {
                e.stopPropagation()
                onExcluir(pasta)
              }}
              title="Excluir subpasta"
              aria-label="Excluir subpasta"
            >
              <FiTrash2 />
            </button>
          )}
        </div>
      </div>

      <div className="card-subpasta-preview">
        <FiFolder />
      </div>

      <div className="card-subpasta-info">
        <h3 className="card-subpasta-nome" title={pasta.nome}>
          {pasta.nome}
        </h3>

        <span className="card-subpasta-contagem">
          {contagemArquivos} {contagemArquivos === 1 ? 'item' : 'itens'}
        </span>
      </div>
    </div>
  )
}
