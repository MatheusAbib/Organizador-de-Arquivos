import { CapaVideo } from './CapaVideo'
import { EtiquetasArquivo } from './EtiquetasArquivo'
import { VersoesLinks } from './VersoesLinks'
import { CaminhoPastas } from './CaminhoPastas'
import { FiChevronRight, FiDownload, FiEdit2, FiEye, FiFolder, FiMessageSquare, FiStar, FiTrash2 } from 'react-icons/fi'
import { FaStar } from 'react-icons/fa'
import { Button } from '@/components/ui/Button'
import { MiniaturaArquivo } from './MiniaturaArquivo'
import { formatarData, formatarTamanho } from '@/utils/formatadores'
import { obterEstiloTipo } from '@/utils/tiposArquivo'
import type { Arquivo, Pasta } from '@/types/arquivo'
import './DetalhesArquivo.css'
import '@/components/ui/BotaoFavorito.css'

type Acao = (arquivo: Arquivo) => void
interface DetalhesArquivoProps {
  etiquetas?: string[]
  onEtiquetas?: (etiquetas: string[]) => void
  arquivo: Arquivo
  caminhoPastas?: Pasta[]
  compartilhado?: boolean
  onAbrirRaiz?: () => void
  onAbrir: Acao
  onBaixar: Acao
  onFavoritar: Acao
  onRenomear?: Acao
  onMover?: Acao
  onComentar?: Acao
  onDeletar?: Acao
  onAbrirPasta?: (id: number) => void
  onAtualizar?: () => void
  podeEditar?: boolean
}

export function DetalhesArquivo({ etiquetas = [], onEtiquetas, arquivo, caminhoPastas = [], compartilhado = false, onAbrirRaiz, onAbrir, onBaixar, onFavoritar, onRenomear, onMover, onComentar, onDeletar, onAbrirPasta, podeEditar = false, onAtualizar }: DetalhesArquivoProps) {
  const favorito = !!arquivo.favorito
  return (
    <div className="detalhes-arquivo">

      <MiniaturaArquivo key={`miniatura-${arquivo.nome_arquivo}`} arquivo={arquivo} onClick={() => onAbrir(arquivo)} />
      <CapaVideo key={`capa-${arquivo.nome_arquivo}`}  arquivo={arquivo}   />

      <strong className="detalhes-arquivo-nome">{arquivo.nome_original}</strong>
      <Button fullWidth icon={<FiEye />} onClick={() => onAbrir(arquivo)}>Visualizar arquivo</Button>
      <div className="detalhes-arquivo-acoes">
        <Button variant="secondary" icon={<FiDownload />} onClick={() => onBaixar(arquivo)}>Baixar</Button>
        <Button variant="secondary" className={favorito ? "botao-favorito ativo" : "botao-favorito"} icon={favorito ? <FaStar /> : <FiStar />} aria-label={favorito ? 'Remover dos favoritos' : 'Favoritar'} aria-pressed={favorito} onClick={() => onFavoritar(arquivo)} />
      </div>
      <VersoesLinks key={`versoes-${arquivo.id}`} arquivo={arquivo} onAtualizar={onAtualizar} />
      <section>
        <h4>Informações</h4>
        <dl>
          <dt>Formato</dt><dd>{obterEstiloTipo(arquivo.tipo_arquivo).label}</dd>
          <dt>Tamanho</dt><dd>{formatarTamanho(arquivo.tamanho)}</dd>
          <dt>Data de envio</dt><dd>{formatarData(arquivo.data_upload)}</dd>
          
        </dl>

        <div className="detalhes-arquivo-localizacao">
          <span>Localização</span>
          <CaminhoPastas
            pastas={caminhoPastas}
            onRaiz={compartilhado ? undefined : onAbrirRaiz}
            onPasta={onAbrirPasta}
            compartilhado={compartilhado}
            incompleto={arquivo.pasta_id !== null && (
              caminhoPastas.length === 0 ||
              (!compartilhado && caminhoPastas[0].pasta_pai_id !== null)
            )}
            compacto
          />
        </div>
      </section>
      {onEtiquetas && (
        <EtiquetasArquivo key={`etiquetas-${arquivo.id}`} arquivoId={arquivo.id} etiquetas={etiquetas} onChange={onEtiquetas} />
      )}
      {(onComentar || podeEditar) && (
        <section className="detalhes-arquivo-gerenciamento">
          <h4>Gerenciar arquivo</h4>

          <div className="detalhes-arquivo-opcoes">
            {podeEditar && onRenomear && (
              <Button variant="ghost" icon={<FiEdit2 />} onClick={() => onRenomear(arquivo)}>
                Renomear
                <FiChevronRight className="detalhes-arquivo-seta" />
              </Button>
            )}

            {podeEditar && onMover && (
              <Button variant="ghost" icon={<FiFolder />} onClick={() => onMover(arquivo)}>
                Mover para pasta
                <FiChevronRight className="detalhes-arquivo-seta" />
              </Button>
            )}

            {onComentar && (
              <Button variant="ghost" icon={<FiMessageSquare />} onClick={() => onComentar(arquivo)}>
                {arquivo.comentario ? 'Editar comentário' : 'Adicionar comentário'}
                <FiChevronRight className="detalhes-arquivo-seta" />
              </Button>
            )}

            {arquivo.comentario && (
              <div className="detalhes-arquivo-comentario">
                <span>Comentário atual</span>
                <p>{arquivo.comentario}</p>
              </div>
            )}
          </div>

          {podeEditar && onDeletar && (
            <Button variant="ghost" className="detalhes-arquivo-excluir" icon={<FiTrash2 />} onClick={() => onDeletar(arquivo)}>
              Excluir arquivo
              <FiChevronRight className="detalhes-arquivo-seta" />
            </Button>
          )}
        </section>
      )}
    </div>
  )
}
