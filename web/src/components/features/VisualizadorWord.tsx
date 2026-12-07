import { useEffect, useState } from 'react'
import { FiDownload, FiFileText, FiPrinter } from 'react-icons/fi'
import { Modal } from '@/components/ui/Modal'
import mammoth from 'mammoth'
import type { Arquivo } from '@/types/arquivo'
import { obterUrlArquivo } from '@/utils/formatadores'
import { ErroVisualizador } from '@/components/ui/ErroVisualizador'
import './VisualizadorWord.css'

interface VisualizadorWordProps {
  arquivo: Arquivo | null
  onClose: () => void
  onBaixar?: (arquivo: Arquivo) => void
}

type Estado = 'carregando' | 'ok' | 'erro'

export function VisualizadorWord({ arquivo, onClose, onBaixar }: VisualizadorWordProps) {
  const [html, setHtml] = useState<string>('')
  const [estado, setEstado] = useState<Estado>('carregando')
  const [mensagemErro, setMensagemErro] = useState('')

  useEffect(() => {
    if (!arquivo) return

    let cancelado = false
    setEstado('carregando')
    setMensagemErro('')
    setHtml('')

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
          setMensagemErro('O arquivo não é um documento válido')
          return
        }

        const arrayBuffer = await response.arrayBuffer()

        if (cancelado) return

        const resultado = await mammoth.convertToHtml(
          { arrayBuffer },
          {
            styleMap: [
              "p[style-name='Section Title'] => h1:fresh",
              "p[style-name='Subsection Title'] => h2:fresh"
            ]
          }
        )

        if (!cancelado) {
          setHtml(resultado.value)
          setEstado('ok')
        }
      } catch (err) {
        if (!cancelado) {
          console.error('Erro ao converter Word:', err)
          setEstado('erro')
          setMensagemErro('Não foi possível processar o documento')
        }
      }
    }

    void carregar()

    return () => {
      cancelado = true
    }
  }, [arquivo])

  function imprimir() {
    if (!html || !arquivo) return

    const win = window.open('', '_blank')
    if (!win) return

    win.document.write(`
      <html>
        <head>
          <title>${arquivo.nome_original}</title>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; padding: 40px; color: #2c2c2c; }
            img { max-width: 100%; height: auto; }
            table { border-collapse: collapse; width: 100%; margin: 15px 0; }
            td, th { border: 1px solid #ddd; padding: 8px; }
            h1, h2, h3 { font-family: Georgia, serif; }
          </style>
        </head>
        <body>${html}</body>
      </html>
    `)
    win.document.close()
    win.focus()
    win.print()
  }

  if (!arquivo) return null

  return (
    <Modal open={!!arquivo} onClose={onClose} title={arquivo.nome_original} variant="viewer" viewerWidth={900} viewerTall={false} actions={<>
      {estado === 'ok' && (
              <button
                type="button"
                className="modal-action"
                onClick={imprimir}
                title="Imprimir"
              >
                <FiPrinter />
              </button>
            )}
      {onBaixar && <button type="button" className="modal-action" onClick={() => onBaixar(arquivo)} title="Baixar" aria-label="Baixar"><FiDownload /></button>}
    </>}>
        <div className="visualizador-word-conteudo">
          {estado === 'carregando' && (
            <div className="visualizador-word-loading">
              <div className="visualizador-word-spinner" />
              <p>Convertendo documento...</p>
            </div>
          )}

          {estado === 'erro' && (
            <ErroVisualizador
              icone={<FiFileText />}
              titulo="Não foi possível abrir o documento"
              descricao={mensagemErro}
              onBaixar={onBaixar ? () => onBaixar(arquivo) : undefined}
            />
          )}

          {estado === 'ok' && (
            <div
              className="visualizador-word-html"
              dangerouslySetInnerHTML={{ __html: html || '<p>Documento vazio</p>' }}
            />
          )}
        </div>
    </Modal>
  )
}