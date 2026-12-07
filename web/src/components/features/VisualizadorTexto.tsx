import { useEffect, useState } from 'react'
import { FiDownload, FiFileText } from 'react-icons/fi'
import { Modal } from '@/components/ui/Modal'
import type { Arquivo } from '@/types/arquivo'
import { obterUrlArquivo } from '@/utils/formatadores'
import { ErroVisualizador } from '@/components/ui/ErroVisualizador'
import './VisualizadorTexto.css'

interface VisualizadorTextoProps {
  arquivo: Arquivo | null
  onClose: () => void
  onBaixar?: (arquivo: Arquivo) => void
}

type Estado = 'carregando' | 'ok' | 'erro'

export function VisualizadorTexto({ arquivo, onClose, onBaixar }: VisualizadorTextoProps) {
  const [conteudo, setConteudo] = useState<string>('')
  const [estado, setEstado] = useState<Estado>('carregando')
  const [mensagemErro, setMensagemErro] = useState('')

  useEffect(() => {
    if (!arquivo) return

    let cancelado = false
    setEstado('carregando')
    setMensagemErro('')
    setConteudo('')

    async function carregar() {
      try {
        const response = await fetch((arquivo!.url_visualizacao ?? obterUrlArquivo(arquivo!.nome_arquivo)))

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

        const texto = await response.text()

        if (!cancelado) {
          setConteudo(texto)
          setEstado('ok')
        }
      } catch {
        if (!cancelado) {
          setEstado('erro')
          setMensagemErro('Não foi possível carregar o arquivo')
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
    <Modal open={!!arquivo} onClose={onClose} title={arquivo.nome_original} variant="viewer" viewerWidth={900} viewerTall={false} actions={<>
      
      {onBaixar && <button type="button" className="modal-action" onClick={() => onBaixar(arquivo)} title="Baixar" aria-label="Baixar"><FiDownload /></button>}
    </>}>
        <div className="visualizador-texto-conteudo">
          {estado === 'carregando' && (
            <div className="visualizador-texto-loading">
              <div className="visualizador-texto-spinner" />
              <p>Carregando arquivo...</p>
            </div>
          )}

          {estado === 'erro' && (
            <ErroVisualizador
              icone={<FiFileText />}
              titulo="Não foi possível abrir o arquivo"
              descricao={mensagemErro}
              onBaixar={onBaixar ? () => onBaixar(arquivo) : undefined}
            />
          )}

          {estado === 'ok' && <pre className="visualizador-texto-pre">{conteudo}</pre>}
        </div>
    </Modal>
  )
}