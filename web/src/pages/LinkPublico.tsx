import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { FiDownload, FiLock, FiFile, FiUser, FiClock, FiShield, FiAlertCircle, FiEye, FiEyeOff } from 'react-icons/fi'
import { Button } from '@/components/ui/Button'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { catalogoFormatos, obterEstiloTipo } from '@/utils/tiposArquivo'
import { Input } from '@/components/ui/Input'
import { useToast } from '@/hooks/useToast'
import '@/components/layout/AppLayout.css'
import './LinkPublico.css'

type Info = { nome_original: string; protegido: number; responsavel: string; tamanho: number; expira_em: string }

export function LinkPublico() {
  const { token } = useParams()
  const toast = useToast()
  const [senha, setSenha] = useState('')
  const [mostrarSenha, setMostrarSenha] = useState(false)
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [info, setInfo] = useState<Info | null>(null)
  const [carregando, setCarregando] = useState(true)
  const endereco = `/api/link-publico/${encodeURIComponent(token ?? '')}`
  useEffect(() => {
    const controller = new AbortController()
    setInfo(null); setSenha(''); setErro(''); setCarregando(true)
    fetch(endereco, { signal: controller.signal, cache: 'no-store' }).then(async r => {
      if (!r.ok) throw new Error('Link indisponível ou expirado.')
      const dados = await r.json()
      if (!controller.signal.aborted) setInfo(dados)
    }).catch(() => { if (!controller.signal.aborted) setErro('Link indisponível ou expirado.') }).finally(() => { if (!controller.signal.aborted) setCarregando(false) })
    return () => controller.abort()
  }, [endereco])
  async function baixar() {
    if (!info || ocupado) return
    setOcupado(true); setErro('')
    try {
      const r = await fetch(endereco, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ senha: info.protegido ? senha : '' }) })
      if (!r.ok) throw new Error(r.status === 403 ? 'Senha incorreta.' : 'Link indisponível ou expirado.')
      const blob = await r.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a'); a.href = url; a.download = info.nome_original; a.click()
      setTimeout(() => URL.revokeObjectURL(url), 60000)
      toast.sucesso('Download iniciado')
    } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível baixar') } finally { setOcupado(false) }
  }
  const extensao = info?.nome_original.split('.').pop()?.toLowerCase() ?? ''
  const formato = catalogoFormatos.find(item => item.extensoes.includes(extensao))
  const estilo = obterEstiloTipo(formato?.id ?? 'outros')

  const tamanho = info
    ? `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(info.tamanho / (info.tamanho >= 1048576 ? 1048576 : 1024))} ${info.tamanho >= 1048576 ? 'MB' : 'KB'}`
    : ''

  return (
    <AuthLayout fundoDecorativo painelPublico>
      <div className="pasta-publica-pagina arquivo-publico-pagina">
        <section className="link-publico-card pasta-publica-card arquivo-publico-card">
          <header className="pasta-publica-cabecalho">
            <div
              className="pasta-publica-simbolo"
              style={info ? {
                color: estilo.cor,
                background: `${estilo.cor}12`,
                borderColor: `${estilo.cor}35`
              } : undefined}
            >
              {info ? estilo.icone : <FiFile />}
            </div>

            <div className="pasta-publica-identificacao">
              <span className="pasta-publica-legenda">
                ARQUIVO COMPARTILHADO
              </span>

              <h1>{info?.nome_original ?? 'Arquivo compartilhado'}</h1>

              {info && (
                <div className="link-publico-responsavel">
                  <FiUser />
                  <span>
                    Compartilhado por <strong>{info.responsavel}</strong>
                  </span>
                </div>
              )}
            </div>
          </header>

          {carregando ? (
            <div className="arquivo-publico-carregando" role="status">
              <span className="arquivo-publico-loader" />
              Carregando arquivo...
            </div>
          ) : info ? (
            <>
              <div className="arquivo-publico-detalhes">
                <div className="arquivo-publico-detalhe">
                  <span>Formato do arquivo</span>
                  <strong style={{ color: estilo.cor }}>
                    {extensao.toUpperCase() || estilo.label}
                  </strong>
                </div>

                <div className="arquivo-publico-detalhe">
                  <span>Tamanho</span>
                  <strong>{tamanho}</strong>
                </div>
              </div>

              <div className="pasta-publica-informacoes">
                <div className="pasta-publica-informacao">
                  <div className="pasta-publica-informacao-icone">
                    <FiClock />
                  </div>

                  <div>
                    <span>Validade do compartilhamento</span>
                    <strong>
                      {info.expira_em
                        ? new Date(info.expira_em).toLocaleString('pt-BR')
                        : 'Sem prazo de validade'}
                    </strong>
                  </div>
                </div>

                <div className="pasta-publica-informacao">
                  <div className="pasta-publica-informacao-icone">
                    <FiShield />
                  </div>

                  <div>
                    <span>Proteção de acesso</span>
                    <strong>
                      {info.protegido ? 'Protegido por senha' : 'Sem senha'}
                    </strong>
                  </div>
                </div>
              </div>

              <form
                className="arquivo-publico-form"
                onSubmit={event => {
                  event.preventDefault()
                  void baixar()
                }}
              >
                {!!info.protegido && (
                  <div className="arquivo-publico-protecao">
                    <div className="arquivo-publico-protecao-titulo">
                      <FiLock />
                      <div>
                        <strong>Arquivo protegido</strong>
                        <span>Informe a senha para realizar o download.</span>
                      </div>
                    </div>

                    <div className="link-publico-senha">
                      <Input
                        label="Senha de acesso"
                        type={mostrarSenha ? 'text' : 'password'}
                        placeholder="Digite a senha de acesso"
                        icon={<FiLock />}
                        value={senha}
                        disabled={ocupado}
                        onChange={event => setSenha(event.target.value)}
                      />

                      <button
                        type="button"
                        className="link-publico-senha-toggle"
                        aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                        aria-pressed={mostrarSenha}
                        onClick={() => setMostrarSenha(valor => !valor)}
                      >
                        {mostrarSenha ? <FiEyeOff /> : <FiEye />}
                      </button>
                    </div>
                  </div>
                )}

                {erro && (
                  <div className="link-publico-erro" role="alert">
                    <FiAlertCircle />
                    {erro}
                  </div>
                )}

                <div className="pasta-publica-download">
                  <Button
                    type="submit"
                    icon={<FiDownload />}
                    fullWidth
                    disabled={ocupado || (!!info.protegido && !senha)}
                    loading={ocupado}
                    loadingText="Baixando..."
                  >
                    Baixar arquivo
                  </Button>
                </div>
              </form>
            </>
          ) : (
            <div className="link-publico-erro" role="alert">
              <FiAlertCircle />
              {erro}
            </div>
          )}
        </section>
      </div>
    </AuthLayout>
  )
}