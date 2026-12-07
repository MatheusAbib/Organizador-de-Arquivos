import { lazy, Suspense } from 'react'
import { FiDownload } from 'react-icons/fi'
import { Modal } from '@/components/ui/Modal'
import { formatoVisualizacao } from '@/utils/formatosVisualizacao'
import { obterUrlArquivo } from '@/utils/formatadores'
import type { Arquivo } from '@/types/arquivo'
import './VisualizadorEspecial.css'

const Midia = lazy(() => import('./visualizadores/Midia'))
const Texto = lazy(() => import('./visualizadores/Texto'))
const Fonte = lazy(() => import('./visualizadores/Fonte'))

interface Props {
  arquivo: Arquivo
  onClose: () => void
  onBaixar?: (arquivo: Arquivo) => void
}

export function VisualizadorEspecial({ arquivo, onClose, onBaixar }: Props) {
  const formato = formatoVisualizacao(arquivo)
  const url = arquivo.url_visualizacao ?? obterUrlArquivo(arquivo.nome_arquivo)
  const baixar = onBaixar ? () => onBaixar(arquivo) : undefined

  return (
    <Modal
      open
      onClose={onClose}
      title={arquivo.nome_original}
      variant="viewer"
      viewerWidth={1100}
      viewerTall={formato !== 'audio'}
      actions={baixar && (
        <button type="button" className="modal-action" onClick={baixar} title="Baixar" aria-label="Baixar">
          <FiDownload />
        </button>
      )}
    >
      <div className="visualizador-especial" key={url}>
        <Suspense fallback={<div className="ve-estado"><span className="ve-spinner" />Carregando visualizador...</div>}>
          {formato === 'video' || formato === 'audio' ? (
            <Midia url={url} video={formato === 'video'} nome={arquivo.nome_original} onBaixar={baixar} />
          ) : formato === 'fonte' ? (
            <Fonte url={url} onBaixar={baixar} />
          ) : (
            <Texto arquivo={arquivo} url={url} formato={formato ?? 'codigo'} onBaixar={baixar} />
          )}
        </Suspense>
      </div>
    </Modal>
  )
}