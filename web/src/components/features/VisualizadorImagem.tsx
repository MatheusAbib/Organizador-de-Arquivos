import { FiDownload } from 'react-icons/fi'
import { Modal } from '@/components/ui/Modal'
import { ImagemCarregando } from '@/components/ui/ImagemCarregando'
import type { Arquivo } from '@/types/arquivo'
import { obterUrlArquivo } from '@/utils/formatadores'
import './VisualizadorImagem.css'

interface VisualizadorImagemProps {
  arquivo: Arquivo | null
  onClose: () => void
  onBaixar?: (arquivo: Arquivo) => void
}

export function VisualizadorImagem({ arquivo, onClose, onBaixar }: VisualizadorImagemProps) {
  if (!arquivo) return null

  return (
    <Modal open={!!arquivo} onClose={onClose} title={arquivo.nome_original} variant="viewer" viewerWidth={1200} viewerTall={true} actions={<>
      
      {onBaixar && <button type="button" className="modal-action" onClick={() => onBaixar(arquivo)} title="Baixar" aria-label="Baixar"><FiDownload /></button>}
    </>}>
      <div className="visualizador-imagem-conteudo">
        <ImagemCarregando
          src={(arquivo!.url_visualizacao ?? obterUrlArquivo(arquivo.nome_arquivo))}
          alt={arquivo.nome_original}
        />
      </div>
    </Modal>
  )
}