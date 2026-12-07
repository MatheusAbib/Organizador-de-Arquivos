import { IconePasta } from './Personalizacao'
import { FiChevronRight, FiHome } from 'react-icons/fi'
import type { Pasta } from '@/types/arquivo'
import './CaminhoPastas.css'

interface CaminhoPastasProps {
  pastas: Pasta[]
  onRaiz?: () => void
  onPasta?: (id: number) => void
  compacto?: boolean
  compartilhado?: boolean
  incompleto?: boolean
}

export function CaminhoPastas({
  pastas,
  onRaiz,
  onPasta,
  compacto = false,
  compartilhado = false,
  incompleto = false
}: CaminhoPastasProps) {
  return (
    <nav
      className={`caminho-pastas ${compacto ? 'caminho-pastas-compacto' : ''}`}
      aria-label="Caminho da pasta"
    >
      {onRaiz ? (
        <button
          type="button"
          className={`caminho-pastas-item ${pastas.length === 0 ? 'atual' : ''}`}
          onClick={onRaiz}
        >
          <FiHome />
          <span>Raiz principal</span>
        </button>
      ) : (
        <span className="caminho-pastas-item">
          <FiHome />
          <span>{compartilhado ? 'Compartilhados comigo' : incompleto ? 'Localização parcial' : 'Raiz principal'}</span>
        </span>
      )}

      {pastas.map((pasta, indice) => {
        const ultima = indice === pastas.length - 1
        const classe = `caminho-pastas-item ${ultima ? 'atual' : ''}`

        return (
          <span key={pasta.id} className="caminho-pastas-grupo">
            <FiChevronRight className="caminho-pastas-separador" />

            {onPasta ? (
              <button
                type="button"
                className={classe}
                onClick={() => onPasta(pasta.id)}
                aria-current={ultima ? 'location' : undefined}
              >
                {compacto && ultima && <IconePasta pastaId={pasta.id} />}
                <span>{pasta.nome}</span>
              </button>
            ) : (
              <span className={classe}>
                {compacto && ultima && <IconePasta pastaId={pasta.id} />}
                <span>{pasta.nome}</span>
              </span>
            )}
          </span>
        )
      })}

      {incompleto && pastas.length === 0 && (
        <span className="caminho-pastas-grupo">
          <FiChevronRight className="caminho-pastas-separador" />
          <span className="caminho-pastas-item">Pasta não disponível</span>
        </span>
      )}
    </nav>
  )
}