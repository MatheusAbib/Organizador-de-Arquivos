import { IconePasta, estiloPersonalizado } from './Personalizacao'
import { usePersonalizacao } from '@/hooks/usePersonalizacao'
import { useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { FiFolder } from 'react-icons/fi'
import { ItemExplorador, type SelecaoItem } from './ItemExplorador'
import { MenuAcoesPasta } from './MenuAcoesPasta'
import type { Pasta } from '@/types/arquivo'
import './MiniaturaArquivo.css'

export interface PastaItemProps {
  selecao?: SelecaoItem
  pasta: Pasta
  nomePastaPai?: string
  contagemArquivos: number
  onAbrir: (pasta: Pasta) => void
  onEnviarArquivos?: (pasta: Pasta) => void
  onEditar?: (pasta: Pasta) => void
  onExcluir?: (pasta: Pasta) => void
  onAdicionarExistentes?: (pasta: Pasta) => void
  onAdicionarSubpasta?: (pasta: Pasta) => void
  onCompartilhar?: (pasta: Pasta) => void
}

export function PastaItem({
  pasta,
  nomePastaPai,
  contagemArquivos,
  onAbrir,
  onEnviarArquivos,
  onEditar,
  onExcluir,
  onAdicionarExistentes,
  onAdicionarSubpasta,
  onCompartilhar,
  selecao,
  lista = false
}: PastaItemProps & { lista?: boolean }) {


  const { usuario } = useAuth()
  const { dados } = usePersonalizacao()
  const config = dados.pastas[pasta.id]
  const [destinoArraste, setDestinoArraste] = useState(false)
  const podeReceber = !!usuario && Number(usuario.id) === Number(pasta.usuario_id) && !selecao

  return (
    <ItemExplorador
      onContexto={evento => {
        const botao = evento.currentTarget.querySelector<HTMLButtonElement>('.menu-acoes-pasta-botao')
        if (!botao) return
        evento.preventDefault()
        if (botao.getAttribute('aria-expanded') !== 'true') botao.click()
      }}
      destinoArraste={destinoArraste}
      onDragOver={evento => {
        if (!podeReceber || !evento.dataTransfer.types.includes('application/x-organizador-arquivo')) return
        evento.preventDefault()
        evento.stopPropagation()
        evento.dataTransfer.dropEffect = 'move'
        setDestinoArraste(true)
      }}
      onDragLeave={evento => {
        if (evento.relatedTarget instanceof Node && evento.currentTarget.contains(evento.relatedTarget)) return
        setDestinoArraste(false)
      }}
      onDrop={evento => {
        setDestinoArraste(false)
        if (!podeReceber || !evento.dataTransfer.types.includes('application/x-organizador-arquivo')) return
        evento.preventDefault()
        evento.stopPropagation()
        try {
          const dados = JSON.parse(evento.dataTransfer.getData('application/x-organizador-arquivo'))
          if (!Number.isSafeInteger(dados.id) || dados.id <= 0 || dados.pastaId === pasta.id) return
          window.dispatchEvent(new CustomEvent('organizador:mover-arquivo', {
            detail: { id: dados.id, origem: dados.pastaId, destino: pasta.id }
          }))
        } catch {
          return
        }
      }}
      selecao={selecao}
      nome={pasta.nome}
      subtitulo={nomePastaPai ? `Subpasta de ${nomePastaPai}` : undefined}
      tipo="Pasta"
      corTipo={config?.cor ?? "var(--accent-base)"}
      descricao={`${contagemArquivos} ${contagemArquivos === 1 ? 'item' : 'itens'}`}
      miniatura={
        <div className="miniatura-arquivo miniatura-pasta pasta-personalizada" style={estiloPersonalizado(config?.cor)}>
          <IconePasta pastaId={pasta.id} className="miniatura-arquivo-icone" />
        </div>
      }
      indicador={<FiFolder />}
      lista={lista}
      rotulo={`Abrir pasta ${pasta.nome}`}
      onClick={() => onAbrir(pasta)}
      acao={
        <MenuAcoesPasta
          pasta={pasta}
          onEnviarArquivos={onEnviarArquivos}
          onEditar={onEditar}
          onExcluir={onExcluir}
          onAdicionarExistentes={onAdicionarExistentes}
          onAdicionarSubpasta={onAdicionarSubpasta}
          onCompartilhar={onCompartilhar}
        />
      }
    />
  )
}
