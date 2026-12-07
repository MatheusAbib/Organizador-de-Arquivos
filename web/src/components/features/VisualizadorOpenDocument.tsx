import { useEffect, useState } from 'react'
import { FiDownload, FiFileText } from 'react-icons/fi'
import { Modal } from '@/components/ui/Modal'
import { ErroVisualizador } from '@/components/ui/ErroVisualizador'
import { obterUrlArquivo } from '@/utils/formatadores'
import { lerOpenDocument } from '@/utils/leitorOpenDocument'
import type { PaginaOpenDocument } from '@/utils/leitorOpenDocument'
import type { Arquivo } from '@/types/arquivo'
import './VisualizadorOpenDocument.css'

interface Props {
  arquivo: Arquivo
  onClose: () => void
  onBaixar?: (arquivo: Arquivo) => void
}

export function VisualizadorOpenDocument({ arquivo, onClose, onBaixar }: Props) {
  const [paginas, setPaginas] = useState<PaginaOpenDocument[]>([])
  const [pagina, setPagina] = useState(0)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    setPaginas([])
    setPagina(0)
    setCarregando(true)
    setErro('')

    async function carregar() {
      try {
        if (arquivo.tamanho > 50 * 1024 * 1024) {
          throw new Error('O arquivo excede o limite de visualização de 50 MB.')
        }

        const resposta = await fetch(
          arquivo.url_visualizacao ?? obterUrlArquivo(arquivo.nome_arquivo),
          { signal: controller.signal }
        )

        if (!resposta.ok) throw new Error('Arquivo indisponível.')

        const dados = await resposta.arrayBuffer()

        if (dados.byteLength > 50 * 1024 * 1024) {
          throw new Error('Arquivo muito grande.')
        }

        if (controller.signal.aborted) return

        const resultado = lerOpenDocument(dados)

        if (!resultado.length) throw new Error('Documento sem conteúdo visualizável.')

        if (!controller.signal.aborted) setPaginas(resultado)
      } catch (falha) {
        if (!controller.signal.aborted) {
          setErro(falha instanceof Error ? falha.message : 'Não foi possível abrir o documento.')
        }
      } finally {
        if (!controller.signal.aborted) setCarregando(false)
      }
    }

    void carregar()

    return () => controller.abort()
  }, [arquivo])

  const atual = paginas[pagina]

  const documento = atual ? `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<style>
html { background: #e9e9e9; }
body { margin: 0; padding: 24px; color: #222; font: 12pt 'Liberation Serif', 'Times New Roman', serif; }
.odf-folha { box-sizing: border-box; width: 210mm; min-height: 297mm; padding: 20mm; margin: 0 auto; background: #fff; border: 1px solid #ddd; }
p, h1, h2, h3, h4, h5, h6 { margin: 0; white-space: pre-wrap; overflow-wrap: break-word; tab-size: 4; }
table { border-collapse: collapse; max-width: 100%; }
td, th { vertical-align: top; }
img { max-width: 100%; height: auto; }
ul, ol { margin-top: 0; margin-bottom: 0; }
[data-quebra-pagina="true"] { break-before: page; }
@media (max-width: 850px) {
  body { padding: 12px; }
  .odf-folha { max-width: 100%; }
}
@media (max-width: 480px) {
  body { padding: 6px; }
  .odf-folha { padding: 18px !important; }
}
</style>
</head>
<body>${atual.html}</body>
</html>` : ''

  return (
    <Modal
      open
      onClose={onClose}
      title={arquivo.nome_original}
      variant="viewer"
      viewerWidth={1100}
      viewerTall
      actions={onBaixar && (
        <button
          type="button"
          className="modal-action"
          onClick={() => onBaixar(arquivo)}
          title="Baixar"
          aria-label="Baixar"
        >
          <FiDownload />
        </button>
      )}
    >
      <div className="visualizador-odf">
        {carregando && (
          <div className="visualizador-odf-estado">
            <span className="visualizador-odf-spinner" />
            <span>Carregando documento...</span>
          </div>
        )}

        {erro && (
          <ErroVisualizador
            icone={<FiFileText />}
            titulo="Não foi possível abrir o documento"
            descricao={erro}
            onBaixar={onBaixar ? () => onBaixar(arquivo) : undefined}
          />
        )}

        {!carregando && atual && !erro && (
          <>
            {paginas.length > 1 && (
              <nav className="visualizador-odf-abas">
                {paginas.map((item, indice) => (
                  <button
                    key={indice}
                    type="button"
                    aria-pressed={pagina === indice}
                    className={pagina === indice ? 'ativo' : ''}
                    onClick={() => setPagina(indice)}
                  >
                    {item.titulo}
                  </button>
                ))}
              </nav>
            )}

            <iframe
              className="visualizador-odf-documento"
              title="Visualização do documento"
              sandbox=""
              srcDoc={documento}
            />
          </>
        )}
      </div>
    </Modal>
  )
}