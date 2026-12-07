import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { FiFolder, FiUser, FiClock, FiEye, FiDownload, FiShield, FiAlertCircle, FiChevronRight } from 'react-icons/fi'
import { Button } from '@/components/ui/Button'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { IconeTipoArquivo } from '@/components/features/IconeTipoArquivo'
import { VisualizadorArquivo } from '@/components/features/VisualizadorArquivo'
import type { Arquivo as ArquivoVisualizador } from '@/types/arquivo'
import '@/components/layout/AppLayout.css'
import './LinkPublico.css'

type Pasta = { id: number; nome: string }

type Arquivo = {
  id: number
  nome_original: string
  tipo_arquivo: string
  tamanho: number
}

type Conteudo = {
  nome: string
  responsavel: string
  expira_em: string | null
  permitir_download: boolean
  caminho: Pasta[]
  pastas: Pasta[]
  arquivos: Arquivo[]
}

const extensoes = [
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'avif', 'ico',
  'pdf', 'txt', 'csv', 'json', 'xml', 'md', 'log',
  'docx', 'xlsx', 'xls', 'pptx', 'odt', 'ott', 'ods', 'ots', 'odp', 'otp', 'odg', 'otg', 'odf', 'pbix', 'pbit'
]

function tipoVisualizador(arquivo: Arquivo): ArquivoVisualizador['tipo_arquivo'] {
  const ext = extensao(arquivo)

  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'avif', 'ico'].includes(ext)) return 'imagem'
  if (ext === 'pdf') return 'pdf'
  if (ext === 'docx') return 'word'
  if (['xlsx', 'xls'].includes(ext)) return 'excel'
  if (ext === 'pptx') return 'powerpoint'
  if (['pbix', 'pbit'].includes(ext)) return 'powerbi'

  return 'texto'
}

function extensao(arquivo: Arquivo) {
  return arquivo.nome_original.split('.').pop()?.toLowerCase() ?? ''
}

function tamanho(bytes: number) {
  const unidade = bytes >= 1048576 ? 1048576 : 1024
  return `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(bytes / unidade)} ${unidade === 1048576 ? 'MB' : 'KB'}`
}

export function PastaPublica() {
  const { token } = useParams()
  const [pasta, setPasta] = useState<number | null>(null)
  const [conteudo, setConteudo] = useState<Conteudo | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [baixandoZip, setBaixandoZip] = useState(false)
  const [erroZip, setErroZip] = useState('')
  const [previa, setPrevia] = useState<Arquivo | null>(null)
  const endereco = `/api/pasta-publica/${encodeURIComponent(token ?? '')}`

  useEffect(() => {
    const controller = new AbortController()
    setCarregando(true)
    setErro('')
    setConteudo(null)
    setPrevia(null)

    fetch(`${endereco}${pasta === null ? '' : `?pasta=${pasta}`}`, {
      signal: controller.signal,
      cache: 'no-store',
      referrerPolicy: 'no-referrer'
    })
      .then(async r => {
        if (!r.ok) throw new Error('Link inválido, expirado ou revogado.')
        const dados = await r.json()
        if (!controller.signal.aborted) setConteudo(dados)
      })
      .catch(() => {
        if (!controller.signal.aborted) setErro('Link inválido, expirado ou revogado.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setCarregando(false)
      })

    return () => controller.abort()
  }, [endereco, pasta])

  async function baixarZip() {
    if (!conteudo?.permitir_download || baixandoZip) return

    setBaixandoZip(true)
    setErroZip('')

    try {
      const resposta = await fetch(`${endereco}/zip`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        referrerPolicy: 'no-referrer',
        body: JSON.stringify({ pasta })
      })

      const dados = await resposta.json()

      if (!resposta.ok) {
        throw new Error(dados.error || 'Não foi possível preparar o download.')
      }

      if (
        typeof dados.url !== 'string' ||
        !dados.url.startsWith(`${endereco}/zip?download=`) ||
        !/^[a-f0-9]{64}$/.test(dados.url.split('=').pop() ?? '')
      ) {
        throw new Error('Endereço de download inválido.')
      }

      const link = document.createElement('a')

      link.href = dados.url
      link.download = dados.nome
      link.referrerPolicy = 'no-referrer'
      link.style.display = 'none'

      document.body.appendChild(link)
      link.click()
      link.remove()
    } catch (erro) {
      setErroZip(
        erro instanceof Error
          ? erro.message
          : 'Não foi possível baixar a pasta.'
      )
    } finally {
      setBaixandoZip(false)
    }
  }

  function baixar(arquivo: Arquivo) {
    const link = document.createElement('a')
    link.href = `${endereco}/arquivo/${arquivo.id}?download=1`
    link.download = arquivo.nome_original
    link.referrerPolicy = 'no-referrer'
    document.body.appendChild(link)
    link.click()
    link.remove()
  }

  return (
    <AuthLayout fundoDecorativo painelPublico>
      <div className="pasta-publica pasta-publica-pagina">
        <section className="link-publico-card pasta-publica-card">
          <header className="pasta-publica-cabecalho">
            <div className="pasta-publica-simbolo">
              <FiFolder />
            </div>

            <div className="pasta-publica-identificacao">
              <span className="pasta-publica-legenda">
                PASTA COMPARTILHADA
              </span>
              <h1>{conteudo?.nome ?? 'Pasta compartilhada'}</h1>
              {conteudo && (
                <div className="link-publico-responsavel">
                  <FiUser />
                  <span>Compartilhado por <strong>{conteudo.responsavel}</strong></span>
                </div>
              )}
            </div>
          </header>

        {carregando ? (
          <p role="status">Carregando conteúdo...</p>
        ) : conteudo ? (
          <>
            <div className="pasta-publica-informacoes">
              <div className="pasta-publica-informacao">
                <div className="pasta-publica-informacao-icone">
                  <FiClock />
                </div>
                <div>
                  <span>Validade do compartilhamento</span>
                  <strong>
                    {conteudo.expira_em
                      ? new Date(conteudo.expira_em).toLocaleString('pt-BR')
                      : 'Sem prazo de validade'}
                  </strong>
                </div>
              </div>

              <div className="pasta-publica-informacao">
                <div className="pasta-publica-informacao-icone">
                  <FiShield />
                </div>
                <div>
                  <span>Permissões de acesso</span>
                  <strong>
                    {conteudo.permitir_download
                      ? 'Visualização e download'
                      : 'Somente visualização'}
                  </strong>
                </div>
              </div>
            </div>

            <div className="pasta-publica-conteudo-titulo">
              <div>
                <h2>Conteúdo da pasta</h2>
                <span>
                  {conteudo.pastas.length} {conteudo.pastas.length === 1 ? 'pasta' : 'pastas'}
                  {' · '}
                  {conteudo.arquivos.length} {conteudo.arquivos.length === 1 ? 'arquivo' : 'arquivos'}
                </span>
              </div>
            </div>

            <nav className="pasta-publica-caminho" aria-label="Caminho da pasta">
              <FiFolder className="pasta-publica-caminho-icone" />
              {conteudo.caminho.map((item, i) => (
                <span key={item.id}>
                  {i > 0 && <FiChevronRight />}
                  <button
                    type="button"
                    disabled={i === conteudo.caminho.length - 1}
                    onClick={() => setPasta(item.id)}
                  >
                    {item.nome}
                  </button>
                </span>
              ))}
            </nav>

            {conteudo.permitir_download && (
              <div className="pasta-publica-download">
                <Button
                  icon={<FiDownload />}
                  fullWidth
                  loading={baixandoZip}
                  loadingText="Preparando ZIP..."
                  disabled={baixandoZip}
                  onClick={() => void baixarZip()}
                >
                  Baixar pasta em ZIP
                </Button>
              </div>
            )}

            {erroZip && (
              <div className="link-publico-erro" role="alert">
                <FiAlertCircle />{erroZip}
              </div>
            )}

            <div className="pasta-publica-lista">
              {conteudo.pastas.map(item => (
                <button
                  type="button"
                  className="link-publico-arquivo pasta-publica-pasta"
                  key={item.id}
                  onClick={() => setPasta(item.id)}
                >
                  <FiFolder />
                  <div>
                    <strong>{item.nome}</strong>
                    <small>Subpasta</small>
                  </div>
                  <FiChevronRight />
                </button>
              ))}

              {conteudo.arquivos.map(arquivo => (
                <div className="link-publico-arquivo pasta-publica-item" key={arquivo.id}>
                  <IconeTipoArquivo nome={arquivo.nome_original} className="pasta-publica-icone-tipo" />
                  <div className="pasta-publica-nome">
                    <strong>{arquivo.nome_original}</strong>
                    <small>{tamanho(arquivo.tamanho)}</small>
                  </div>

                  <div className="pasta-publica-acoes">
                    {extensoes.includes(extensao(arquivo)) && (
                      <Button
                        variant="secondary"
                        icon={<FiEye />}
                        onClick={() => setPrevia(arquivo)}
                      >
                        Visualizar
                      </Button>
                    )}

                    {conteudo.permitir_download && (
                      <Button
                        variant="secondary"
                        icon={<FiDownload />}
                        onClick={() => baixar(arquivo)}
                      >
                        Baixar
                      </Button>
                    )}
                  </div>
                </div>
              ))}

              {!conteudo.pastas.length && !conteudo.arquivos.length && (
                <div className="pasta-publica-vazio">
                  <FiFolder />
                  <strong>Esta pasta está vazia</strong>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="link-publico-erro" role="alert">
            <FiAlertCircle />{erro}
          </div>
        )}
      </section>

      <VisualizadorArquivo
        arquivo={previa ? {
          id: previa.id,
          usuario_id: 0,
          nome_original: previa.nome_original,
          nome_arquivo: previa.nome_original,
          url_visualizacao: `${endereco}/arquivo/${previa.id}`,
          tipo_arquivo: tipoVisualizador(previa),
          tamanho: previa.tamanho,
          data_upload: '',
          pasta_id: pasta,
          comentario: null,
          favorito: false
        } : null}
        onClose={() => setPrevia(null)}
        onBaixar={conteudo?.permitir_download && previa
          ? () => baixar(previa)
          : undefined}
      />
      </div>
    </AuthLayout>
  )
}