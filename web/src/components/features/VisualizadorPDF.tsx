import { useEffect, useState } from 'react'
import { FiDownload, FiExternalLink, FiFileText } from 'react-icons/fi'
import { Modal } from '@/components/ui/Modal'
import type { Arquivo } from '@/types/arquivo'
import { obterUrlArquivo } from '@/utils/formatadores'
import { ErroVisualizador } from '@/components/ui/ErroVisualizador'
import './VisualizadorPDF.css'

interface VisualizadorPDFProps {
  arquivo: Arquivo | null
  onClose: () => void
  onBaixar?: (arquivo: Arquivo) => void
}

type Estado = 'carregando' | 'ok' | 'erro'

export function VisualizadorPDF({ arquivo, onClose, onBaixar }: VisualizadorPDFProps) {
  const [estado, setEstado] = useState<Estado>('carregando')
  const [mensagemErro, setMensagemErro] = useState('')

  useEffect(() => {
    if (!arquivo) return

    let cancelado = false
    setEstado('carregando')
    setMensagemErro('')

    const url = (arquivo!.url_visualizacao ?? obterUrlArquivo(arquivo.nome_arquivo))

    fetch(url, { method: arquivo.url_visualizacao ? 'GET' : 'HEAD' })
      .then((response) => {
        if (cancelado) return

        if (!response.ok) {
          setEstado('erro')
          setMensagemErro(
            response.status === 404
              ? 'Arquivo não encontrado no servidor'
              : 'Erro ao carregar o arquivo'
          )
          return
        }

        const contentType = response.headers.get('content-type') || ''
        if (!contentType.includes('pdf')) {
          setEstado('erro')
          setMensagemErro('O arquivo não é um PDF válido')
          return
        }

        setEstado('ok')
      })
      .catch(() => {
        if (!cancelado) {
          setEstado('erro')
          setMensagemErro('Não foi possível conectar ao servidor')
        }
      })

    return () => {
      cancelado = true
    }
  }, [arquivo])

  if (!arquivo) return null

  const url = (arquivo!.url_visualizacao ?? obterUrlArquivo(arquivo.nome_arquivo))

  return (
    <Modal open={!!arquivo} onClose={onClose} title={arquivo.nome_original} variant="viewer" viewerWidth={1100} viewerTall={true} actions={<>
      {estado === 'ok' && (
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="modal-action"
                title="Abrir em nova aba"
              >
                <FiExternalLink />
              </a>
            )}
      {onBaixar && <button type="button" className="modal-action" onClick={() => onBaixar(arquivo)} title="Baixar" aria-label="Baixar"><FiDownload /></button>}
    </>}>
        <div className="visualizador-pdf-conteudo">
          {estado === 'carregando' && (
            <div className="visualizador-pdf-loading">
              <div className="visualizador-pdf-spinner" />
              <p>Carregando PDF...</p>
            </div>
          )}

          {estado === 'erro' && (
            <ErroVisualizador
              icone={<FiFileText />}
              titulo="Não foi possível abrir o PDF"
              descricao={mensagemErro || 'O arquivo pode estar corrompido, indisponível ou em um formato inválido.'}
              onBaixar={onBaixar ? () => onBaixar(arquivo) : undefined}
            />
          )}

          {estado === 'ok' && (
            <iframe
              src={url}
              title={arquivo.nome_original}
              className="visualizador-pdf-iframe"
            />
          )}
        </div>
    </Modal>
  )
}