import { FiFilter, FiChevronDown } from 'react-icons/fi'
import './FiltrosTipo.css'

import type { TipoArquivo } from '@/types/arquivo'
import { catalogoFormatos } from '@/utils/tiposArquivo'

export type TipoFiltro = 'todos' | TipoArquivo

const filtros: { id: TipoFiltro; label: string }[] = [
  { id: 'todos', label: 'Todos os formatos' },
  ...catalogoFormatos.map(({ id, label }) => ({ id, label }))
]

interface FiltrosTipoProps {
  ativo: TipoFiltro
  onChange: (tipo: TipoFiltro) => void
  contagens?: Partial<Record<TipoFiltro, number>>
}

export function FiltrosTipo({ ativo, onChange, contagens }: FiltrosTipoProps) {
  return (
    <div className="filtros-tipo">
      <FiFilter className="filtros-tipo-icone" aria-hidden="true" />
      <select aria-label="Filtrar por formato" value={ativo} onChange={e => onChange(e.target.value as TipoFiltro)}>
        {filtros.map(filtro => (
          <option key={filtro.id} value={filtro.id}>
            {filtro.label}{contagens ? ` (${contagens[filtro.id] ?? 0})` : ''}
          </option>
        ))}
      </select>
      <FiChevronDown className="filtros-tipo-seta" aria-hidden="true" />
    </div>
  )
}