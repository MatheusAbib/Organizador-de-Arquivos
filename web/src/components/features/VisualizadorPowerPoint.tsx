import { useEffect, useRef, useState } from 'react'
import { FiDownload, FiFileText } from 'react-icons/fi'
import { Modal } from '@/components/ui/Modal'
import { init } from 'pptx-preview'
import type { Arquivo } from '@/types/arquivo'
import { obterUrlArquivo } from '@/utils/formatadores'
import { ErroVisualizador } from '@/components/ui/ErroVisualizador'
import './VisualizadorPowerPoint.css'

interface VisualizadorPowerPointProps {
  arquivo: Arquivo | null
  onClose: () => void
  onBaixar?: (arquivo: Arquivo) => void
}

type Estado = 'carregando' | 'ok' | 'erro'

export function VisualizadorPowerPoint({
  arquivo,
  onClose,
  onBaixar
}: VisualizadorPowerPointProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [estado, setEstado] = useState<Estado>('carregando')
  const [mensagemErro, setMensagemErro] = useState('')

  useEffect(() => {
    if (!arquivo || !containerRef.current) return

    let cancelado = false
    setEstado('carregando')
    setMensagemErro('')

    if (containerRef.current) containerRef.current.innerHTML = ''

    async function carregar() {
      try {
        const url = (arquivo!.url_visualizacao ?? obterUrlArquivo(arquivo!.nome_arquivo))
        const response = await fetch(url)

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
        if (contentType.includes('text/html') || contentType.includes('application/json')) {
          setEstado('erro')
          setMensagemErro('O arquivo não é uma apresentação válida')
          return
        }

        const arrayBuffer = await response.arrayBuffer()

        if (cancelado || !containerRef.current) return

        const largura = Math.min(containerRef.current.clientWidth || 900, 1000)

        const previewer = init(containerRef.current, {
          width: largura,
          height: Math.round(largura * 0.5625)
        })

        await previewer.preview(arrayBuffer)

        if (!cancelado) setEstado('ok')
      } catch (err) {
        if (!cancelado) {
          console.error('Erro ao renderizar PPTX:', err)
          setEstado('erro')
          setMensagemErro('Não foi possível renderizar a apresentação')
        }
      }
    }

    void carregar()

    return () => {
      cancelado = true
    }
  }, [arquivo])


  if (!arquivo) return null

  return (
    <Modal open={!!arquivo} onClose={onClose} title={arquivo.nome_original} variant="viewer" viewerWidth={1200} viewerTall={true} actions={<>

      {onBaixar && <button type="button" className="modal-action" onClick={() => onBaixar(arquivo)} title="Baixar" aria-label="Baixar"><FiDownload /></button>}
    </>}>
        <div className="visualizador-ppt-conteudo">
          {estado === 'carregando' && (
            <div className="visualizador-ppt-estado">
              <div className="visualizador-ppt-spinner" />
              <p>Renderizando apresentação...</p>
            </div>
          )}

          {estado === 'erro' && (
            <ErroVisualizador
              icone={<FiFileText />}
              titulo="Não foi possível abrir a apresentação"
              descricao={mensagemErro}
              onBaixar={onBaixar ? () => onBaixar(arquivo) : undefined}
            />
          )}

          <div
            ref={containerRef}
            className="visualizador-ppt-render"
            style={{ display: estado !== 'ok' ? 'none' : 'block' }}
          />
        </div>
    </Modal>
  )
}