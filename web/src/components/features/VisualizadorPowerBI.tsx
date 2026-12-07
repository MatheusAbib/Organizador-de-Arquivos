import { useEffect, useState } from 'react'
import { FiBarChart2, FiDownload, FiFileText, FiLayers } from 'react-icons/fi'
import { Modal } from '@/components/ui/Modal'
import { ErroVisualizador } from '@/components/ui/ErroVisualizador'
import { obterUrlArquivo } from '@/utils/formatadores'
import { lerPowerBI } from '@/utils/leitorPowerBI'
import type { RelatorioPowerBI } from '@/utils/leitorPowerBI'
import type { Arquivo } from '@/types/arquivo'
import './VisualizadorPowerBI.css'

interface Props {
  arquivo: Arquivo
  onClose: () => void
  onBaixar?: (arquivo: Arquivo) => void
}

export function VisualizadorPowerBI({ arquivo, onClose, onBaixar }: Props) {
  const [relatorio, setRelatorio] = useState<RelatorioPowerBI | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    setRelatorio(null)
    setCarregando(true)
    setErro('')

    async function carregar() {
      try {
        const limite = 100 * 1024 * 1024

        if (arquivo.tamanho > limite) {
          throw new Error('O arquivo excede o limite de prévia de 100 MB.')
        }

        const resposta = await fetch(
          arquivo.url_visualizacao ?? obterUrlArquivo(arquivo.nome_arquivo),
          { signal: controller.signal }
        )

        if (!resposta.ok) {
          throw new Error('Não foi possível carregar o arquivo.')
        }

        const dados = await resposta.arrayBuffer()

        if (dados.byteLength > limite) {
          throw new Error('O arquivo excede o limite de prévia.')
        }

        const resultado = lerPowerBI(dados)

        if (!controller.signal.aborted) {
          setRelatorio(resultado)
        }
      } catch (falha) {
        if (!controller.signal.aborted) {
          setErro(falha instanceof Error
            ? falha.message
            : 'Não foi possível ler o relatório.')
        }
      } finally {
        if (!controller.signal.aborted) {
          setCarregando(false)
        }
      }
    }

    void carregar()

    return () => controller.abort()
  }, [arquivo])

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
          title="Baixar"
          aria-label="Baixar"
          onClick={() => onBaixar(arquivo)}
        >
          <FiDownload />
        </button>
      )}
    >
      <div className="visualizador-powerbi">
        {carregando && (
          <div className="visualizador-powerbi-estado">
            <span className="visualizador-powerbi-spinner" />
            <span>Lendo relatório...</span>
          </div>
        )}

        {erro && (
          <ErroVisualizador
            icone={<FiFileText />}
            titulo="Não foi possível abrir a prévia"
            descricao={erro}
            onBaixar={onBaixar ? () => onBaixar(arquivo) : undefined}
          />
        )}

        {!carregando && !erro && relatorio && (
          <>
            <header className="visualizador-powerbi-cabecalho">
              <div className="visualizador-powerbi-icone">
                <FiBarChart2 />
              </div>
              <div>
                <h2>Power BI</h2>
                <p>Informações do relatório</p>
              </div>
            </header>

            {relatorio.previa && (
              <img
                className="visualizador-powerbi-previa"
                src={relatorio.previa}
                alt="Prévia incorporada ao relatório"
              />
            )}

            {relatorio.paginas.length > 0 && (
              <section className="visualizador-powerbi-secao">
                <h3>Páginas do relatório</h3>

                <div className="visualizador-powerbi-grid">
                  {relatorio.paginas.map((pagina, indice) => (
                    <article
                      className="visualizador-powerbi-pagina"
                      key={indice}
                    >
                      <FiLayers />
                      <div>
                        <strong>{pagina.nome}</strong>
                        <span>{pagina.visuais} elementos visuais</span>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}

            {!relatorio.previa && !relatorio.paginas.length && (
              <div className="visualizador-powerbi-aviso">
                Este arquivo não possui uma prévia ou estrutura de relatório compatível.
              </div>
            )}

            <div className="visualizador-powerbi-aviso">
              Para consultar os gráficos, medidas e filtros interativos,
              abra o relatório no Power BI Desktop.
            </div>
          </>
        )}
      </div>
    </Modal>
  )
}