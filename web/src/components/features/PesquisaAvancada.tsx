import { FiltrosTipo, type TipoFiltro } from './FiltrosTipo'
import { FiFilter, FiX } from 'react-icons/fi'
import type { Arquivo } from '@/types/arquivo'
import type { Ordenacao } from '@/services/produtividade'
import './Produtividade.css'

export interface FiltrosAvancados {
  extensao: string
  etiqueta: string
}

export const filtrosVazios: FiltrosAvancados = {
  extensao: '',
  etiqueta: ''
}

export function correspondeFiltros(arquivo: Arquivo, filtros: FiltrosAvancados, etiquetas: string[]) {
  const extensao = arquivo.nome_original.includes('.') ? arquivo.nome_original.split('.').pop()?.toLowerCase() : ''

  return (
    (!filtros.extensao || (extensao ?? '').includes(filtros.extensao.trim().replace(/^\./, '').toLowerCase())) &&
    (!filtros.etiqueta || etiquetas.some(e => e === filtros.etiqueta))
  )
}

interface Props {
  formato: TipoFiltro
  onFormato: (tipo: TipoFiltro) => void
  contagensFormatos: Partial<Record<TipoFiltro, number>>
  filtros: FiltrosAvancados
  onChange: (filtros: FiltrosAvancados) => void
  aberto: boolean
  onAbrir: () => void
  etiquetas: string[]
  ordenacao: Ordenacao
  onOrdenacao: (valor: Ordenacao) => void
  global: boolean
  onGlobal: (valor: boolean) => void
}

export function PesquisaAvancada({ formato, onFormato, contagensFormatos, filtros, onChange, aberto, onAbrir, etiquetas, ordenacao, onOrdenacao, global, onGlobal }: Props) {
  const quantidade = Object.values(filtros).filter(Boolean).length + (formato !== "todos" ? 1 : 0)

  function mudar(campo: keyof FiltrosAvancados, valor: string) {
    onChange({ ...filtros, [campo]: valor })
  }

  return (
    <div className="produtividade-pesquisa">
      <div className="produtividade-controles">
        <button type="button" className="cabecalho-arquivos-acao" onClick={onAbrir} aria-expanded={aberto}>
          <FiFilter /> {aberto ? 'Fechar filtros' : 'Filtros'} {quantidade > 0 && `(${quantidade})`}
        </button>

        
      </div>

      {aberto && (
        <div className="produtividade-filtros">
          <label>Formato
            <FiltrosTipo
              ativo={formato}
              onChange={onFormato}
              contagens={contagensFormatos}
            />
          </label>
          <label>Extensão
            <input value={filtros.extensao} placeholder="pdf, docx..." onChange={e => mudar('extensao', e.target.value)} />
          </label>

          <label>Etiqueta
            <select value={filtros.etiqueta} onChange={e => mudar('etiqueta', e.target.value)}>
              <option value="">Todas as etiquetas</option>
              {etiquetas.map(e => <option key={e} value={e}>{e}</option>)}
            </select>
          </label>

          <label>Ordenação
            <select aria-label="Ordenação" value={ordenacao} onChange={e => onOrdenacao(e.target.value as Ordenacao)}>
          <option value="manual">Ordem personalizada</option>
          <option value="nome-asc">Nome: A a Z</option>
          <option value="nome-desc">Nome: Z a A</option>
          <option value="data-desc">Mais recentes</option>
          <option value="data-asc">Mais antigos</option>
          <option value="tamanho-desc">Maior tamanho</option>
          <option value="tamanho-asc">Menor tamanho</option>
        </select>
          </label>

          <label className="produtividade-checkbox">
            <input type="checkbox" checked={global} onChange={e => onGlobal(e.target.checked)} />
            Pesquisar em todas as minhas pastas
          </label>

          <button type="button" className="produtividade-limpar-filtros" onClick={() => { onChange(filtrosVazios); onFormato('todos'); onGlobal(false) }}>
            <FiX /> Limpar filtros
          </button>
        </div>
      )}
    </div>
  )
}