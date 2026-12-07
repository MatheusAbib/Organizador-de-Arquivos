import type { ReactNode, DragEvent, MouseEvent } from 'react'
import './ItemExplorador.css'

export type SelecaoItem = { marcado: boolean; ocupado: boolean; alternar: () => void }

interface ItemExploradorProps {
  complemento?: React.ReactNode
  posicaoInsercao?: 'antes' | 'depois' | null
  destinoArraste?: boolean
  onDragOver?: (evento: DragEvent<HTMLElement>) => void
  onDragLeave?: (evento: DragEvent<HTMLElement>) => void
  onDrop?: (evento: DragEvent<HTMLElement>) => void
  arrastavel?: boolean
  onArrastar?: (evento: DragEvent<HTMLElement>) => void
  onContexto?: (evento: MouseEvent<HTMLElement>) => void
  selecao?: SelecaoItem
  nome: string
  tipo: string
  corTipo: string
  subtitulo?: string
  descricao: string
  miniatura: ReactNode
  indicador: ReactNode
  acao?: ReactNode
  lista?: boolean
  selecionado?: boolean
  onClick: () => void
  onDoubleClick?: () => void
  rotulo: string
}

export function ItemExplorador({
  complemento,
  selecao,
  nome,
  tipo,
  corTipo,
  subtitulo,
  descricao,
  miniatura,
  indicador,
  acao,
  lista = false,
  selecionado,
  onClick,
  onDoubleClick,
  rotulo,
  arrastavel,
  onArrastar,
  onContexto,
  posicaoInsercao,
  destinoArraste,
  onDragOver,
  onDragLeave,
  onDrop
}: ItemExploradorProps) {
  return (
    <article
      draggable={arrastavel && !selecao}
      onDragStart={onArrastar}
      onDragOver={selecao ? undefined : onDragOver}
      onDragLeave={onDragLeave}
      onDrop={selecao ? undefined : onDrop}
      onContextMenu={selecao ? undefined : onContexto}
      title={nome} className={`arquivo-item ${posicaoInsercao ? `arquivo-item-inserir-${posicaoInsercao}` : ""} ${destinoArraste ? "arquivo-item-destino" : ""} ${selecao ? "arquivo-item-modo-selecao" : ""} ${lista ? 'arquivo-item-lista' : ''} ${(selecao?.marcado ?? selecionado) ? 'arquivo-item-selecionado' : ''}`}>
      <button
        type="button"
        className="arquivo-item-selecao"
        aria-label={rotulo}
        aria-pressed={selecao?.marcado ?? selecionado}
        onClick={selecao ? selecao.alternar : onClick}
        onDoubleClick={selecao ? undefined : onDoubleClick}
      >
        {lista ? miniatura : (
          <div className="arquivo-item-miniatura-container">
            {miniatura}
            {complemento}
          </div>
        )}

        <div className="arquivo-item-info">
          <span className="arquivo-item-tipo" style={{ color: corTipo }}>
            {tipo}
          </span>
          <span className="arquivo-item-nome">
            {nome}
          </span>
          {subtitulo && (
            <span className="arquivo-item-subtitulo" title={subtitulo}>
              {subtitulo}
            </span>
          )}
          <span className="arquivo-item-tamanho">
            {descricao}
          </span>
          {lista && complemento}
        </div>

        <span className="arquivo-item-olho" aria-hidden="true">
          {indicador}
        </span>
      </button>

      {selecao ? <input className="arquivo-item-checkbox" type="checkbox" aria-label={`Selecionar ${nome}`} checked={selecao.marcado} disabled={selecao.ocupado} onChange={selecao.alternar} /> : acao}
    </article>
  )
}
