import { usePersonalizacao } from '@/hooks/usePersonalizacao'
import { estiloPersonalizado } from './Personalizacao'
import './Produtividade.css'
import { useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { FiEye, FiStar } from 'react-icons/fi'
import { FaStar } from 'react-icons/fa'
import { MiniaturaArquivo } from './MiniaturaArquivo'
import { ItemExplorador, type SelecaoItem } from './ItemExplorador'
import { obterEstiloTipo } from '@/utils/tiposArquivo'
import { formatarTamanho } from '@/utils/formatadores'
import type { Arquivo } from '@/types/arquivo'
import '@/components/ui/BotaoFavorito.css'

export interface ArquivoItemProps {
  etiquetas?: string[]
  selecao?: SelecaoItem
  arquivo: Arquivo
  selecionado?: boolean
  onSelecionar: (arquivo: Arquivo) => void
  onAbrir?: (arquivo: Arquivo) => void
  onFavoritar?: (arquivo: Arquivo) => void
}

export function ArquivoItem({
  etiquetas = [],
  arquivo,
  selecionado,
  onSelecionar,
  onAbrir,
  onFavoritar,
  selecao,
  lista = false
}: ArquivoItemProps & { lista?: boolean }) {
  const { usuario } = useAuth()
  const { dados } = usePersonalizacao()
  const [posicaoInsercao, setPosicaoInsercao] = useState<'antes' | 'depois' | null>(null)
  const favorito = !!arquivo.favorito
  const estilo = obterEstiloTipo(arquivo.tipo_arquivo)

  return (
    <ItemExplorador
      posicaoInsercao={posicaoInsercao}
      onDragOver={evento => {
        if (selecao || Number(usuario?.id) !== Number(arquivo.usuario_id)) return
        if (!evento.dataTransfer.types.includes('application/x-organizador-arquivo')) return

        evento.preventDefault()
        evento.stopPropagation()
        evento.dataTransfer.dropEffect = 'move'

        const limites = evento.currentTarget.getBoundingClientRect()
        const antes = lista
          ? evento.clientY < limites.top + limites.height / 2
          : evento.clientX < limites.left + limites.width / 2

        setPosicaoInsercao(antes ? 'antes' : 'depois')
      }}
      onDragLeave={evento => {
        if (evento.relatedTarget instanceof Node && evento.currentTarget.contains(evento.relatedTarget)) return
        setPosicaoInsercao(null)
      }}
      onDrop={evento => {
        setPosicaoInsercao(null)

        if (selecao || Number(usuario?.id) !== Number(arquivo.usuario_id)) return
        if (!evento.dataTransfer.types.includes('application/x-organizador-arquivo')) return

        evento.preventDefault()
        evento.stopPropagation()

        try {
          const dados = JSON.parse(evento.dataTransfer.getData('application/x-organizador-arquivo'))

          if (!Number.isSafeInteger(dados.id) || dados.id === arquivo.id || dados.pastaId !== arquivo.pasta_id) return

          const limites = evento.currentTarget.getBoundingClientRect()
          const antes = lista
            ? evento.clientY < limites.top + limites.height / 2
            : evento.clientX < limites.left + limites.width / 2

          window.dispatchEvent(new CustomEvent('organizador:reordenar-arquivo', {
            detail: {
              origem: dados.id,
              destino: arquivo.id,
              pastaId: arquivo.pasta_id,
              antes
            }
          }))
        } catch {
          return
        }
      }}
      arrastavel={Number(usuario?.id) === Number(arquivo.usuario_id)}
      onArrastar={evento => {
        if (selecao || Number(usuario?.id) !== Number(arquivo.usuario_id)) {
          evento.preventDefault()
          return
        }
        evento.dataTransfer.effectAllowed = 'move'
        evento.dataTransfer.setData('application/x-organizador-arquivo', JSON.stringify({
          id: arquivo.id,
          pastaId: arquivo.pasta_id
        }))
      }}
      onContexto={evento => {
        evento.preventDefault()
        onSelecionar(arquivo)
      }}
      selecao={selecao}
      nome={arquivo.nome_original}
      tipo={estilo.label}
      corTipo={estilo.cor}
      descricao={formatarTamanho(arquivo.tamanho)}
      complemento={etiquetas.length > 0 && (
        <div className="arquivo-item-etiquetas" title={etiquetas.join(', ')}>
          {etiquetas.slice(0, 2).map(etiqueta => (
                        <span
              key={etiqueta}
              className="etiqueta-personalizada"
              style={estiloPersonalizado(dados.etiquetas[etiqueta])}
            >
              {etiqueta}
            </span>
          ))}
          {etiquetas.length > 2 && (
            <span className="arquivo-item-etiquetas-extra">+{etiquetas.length - 2}</span>
          )}
        </div>
      )}
      miniatura={<MiniaturaArquivo key={arquivo.nome_arquivo} arquivo={arquivo} />}
      indicador={<FiEye />}
      lista={lista}
      selecionado={!!selecionado}
      rotulo={`Detalhes de ${arquivo.nome_original}`}
      onClick={() => onSelecionar(arquivo)}
      onDoubleClick={() => onAbrir?.(arquivo)}
      acao={onFavoritar && (
        <button
          type="button"
          className={`arquivo-item-favorito botao-favorito ${favorito ? 'ativo' : ''}`}
          aria-label={favorito ? 'Remover dos favoritos' : 'Favoritar'}
          aria-pressed={favorito}
          onClick={() => onFavoritar(arquivo)}
        >
          {favorito ? <FaStar /> : <FiStar />}
        </button>
      )}
    />
  )
}
