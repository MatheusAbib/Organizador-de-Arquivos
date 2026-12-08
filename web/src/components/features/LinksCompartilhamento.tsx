import { useEffect, useState } from 'react'
import { FiLink, FiFolder, FiCopy, FiSlash, FiDownload, FiEdit2, FiChevronDown, FiExternalLink, FiLock, FiUnlock } from 'react-icons/fi'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/hooks/useToast'
import { api } from '@/services/api'
import './VersoesLinks.css'

type LinkPasta = {
  id: number
  permitir_download: number
  protegido?: number
  expira_em: string | null
  revogado: number
  token: string | null
}

export function LinksCompartilhamento({ id, tipo, nome, caminho }: {
  id: number
  tipo: 'pasta' | 'arquivo'
  nome?: string
  caminho?: string
}) {
  const arquivo = tipo === 'arquivo'
  const [proteger, setProteger] = useState(false)
  const [senha, setSenha] = useState('')
  const [protegidoAnteriormente, setProtegidoAnteriormente] = useState(false)
  const toast = useToast()
  const [links, setLinks] = useState<LinkPasta[]>([])
  const [dias, setDias] = useState<number | null>(7)
  const [download, setDownload] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [url, setUrl] = useState('')
  const [expandido, setExpandido] = useState<number | null>(null)
  const [erro, setErro] = useState('')
  const [editando, setEditando] = useState<number | null>(null)

  const endereco = `/links-${arquivo ? 'arquivos' : 'pastas'}/${id}`
  const caminhoPublico = arquivo ? 'link' : 'pasta-compartilhada'
  const senhaInvalida = arquivo && proteger && (
    (!senha.trim() && !protegidoAnteriormente) ||
    new TextEncoder().encode(senha).length > 72
  )

  useEffect(() => {
    let ativo = true
    setOcupado(true)
    api.get<LinkPasta[]>(endereco)
      .then(r => { if (ativo) setLinks(r.data) })
      .catch(() => { if (ativo) setErro('Não foi possível carregar os links.') })
      .finally(() => { if (ativo) setOcupado(false) })
    return () => { ativo = false }
  }, [endereco])

  async function executar(acao: () => Promise<void>) {
    if (ocupado) return
    setOcupado(true)
    setErro('')
    try {
      await acao()
      setLinks((await api.get<LinkPasta[]>(endereco)).data)
    } catch {
      setErro('Não foi possível concluir a operação.')
    } finally {
      setOcupado(false)
    }
  }

  function limparEdicao() {
    setEditando(null)
    setDias(7)
    setDownload(false)
    setProteger(false)
    setSenha('')
    setProtegidoAnteriormente(false)
  }

  function salvar() {
    if (senhaInvalida) return
    void executar(async () => {
      const dados = arquivo
        ? {
            dias,
            ...(!proteger
              ? { senha: '' }
              : senha
                ? { senha }
                : {})
          }
        : { dias, permitir_download: download }
      if (editando !== null) {
        await api.put(`${endereco}/${editando}`, dados)
        toast.sucesso('Permissões atualizadas!')
      } else {
        const r = await api.post<{ token: string }>(endereco, dados)
        setUrl(`${location.origin}/${caminhoPublico}/${r.data.token}`)
        toast.sucesso('Link criado com sucesso!')
      }
      limparEdicao()
    })
  }

  return (
    <div className="versoes-links">
      <div className={`link-formulario ${editando !== null ? 'link-formulario-edicao' : ''}`}>
        {editando !== null && (
          <div className="link-edicao-cabecalho">
            <span className="link-edicao-icone">
              <FiEdit2 />
            </span>
            <div className="link-edicao-identificacao">
              <strong>Editando link #{editando}</strong>
              {nome && <span>{nome}</span>}
              {caminho && <small>{caminho}</small>}
            </div>
          </div>
        )}
      <div className="link-validade">
        <strong>{editando !== null ? 'Renovar validade do link' : 'Validade do link'}</strong>
        <div className="link-prazos">
          {(arquivo ? [1, 7, 30] : [1, 7, 30, null]).map(n => (
            <button
              type="button"
              key={n ?? 'ilimitado'}
              disabled={ocupado}
              aria-pressed={dias === n}
              className={dias === n ? 'ativo' : ''}
              onClick={() => setDias(n)}
            >
              {n === null ? 'Sem prazo' : `${n} ${n === 1 ? 'dia' : 'dias'}`}
            </button>
          ))}
        </div>
      </div>

      {!arquivo ? <div className="link-protecao">
        <div>
          <FiDownload />
          <span>
            <strong>Permitir download</strong>
            <small>Autorizar o visitante a baixar arquivos</small>
          </span>
        </div>
        <button
          type="button"
          role="switch"
          aria-label="Permitir download"
          aria-checked={download}
          disabled={ocupado}
          className={`link-switch ${download ? 'ativo' : ''}`}
          onClick={() => setDownload(v => !v)}
        >
          <span />
        </button>
      </div>

      : (
        <>
          <div className="link-protecao">
            <div>
              <FiLock />
              <span>
                <strong>Proteção por senha</strong>
                <small>Restrinja o acesso ao arquivo</small>
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-label="Proteção por senha"
              aria-checked={proteger}
              disabled={ocupado}
              className={`link-switch ${proteger ? 'ativo' : ''}`}
              onClick={() => {
                setProteger(v => !v)
                setSenha('')
              }}
            >
              <span />
            </button>
          </div>
          {proteger && (
            <label>
              Senha
              <input
                type="password"
                disabled={ocupado}
                value={senha}
                maxLength={72}
                placeholder={protegidoAnteriormente ? 'Manter senha atual' : 'Defina uma senha'}
                onChange={e => setSenha(e.target.value)}
              />
            </label>
          )}
        </>
      )}
      <Button
        className={editando !== null ? 'link-salvar-edicao' : undefined}
        icon={editando !== null ? <FiEdit2 /> : <FiLink />}
        loading={ocupado}
        disabled={ocupado || senhaInvalida}
        onClick={salvar}
      >
        {editando !== null ? 'Salvar alterações' : 'Gerar link'}
      </Button>

      {editando !== null && (
        <Button variant="secondary" disabled={ocupado} onClick={limparEdicao}>
          Cancelar edição
        </Button>
      )}

      </div>

      {url && (
        <div className="link-criado">
          <strong>Link criado</strong>
          <div className="link-copiar">
            <input aria-label="Link criado" readOnly value={url} />
            <Button
              variant="secondary"
              icon={<FiCopy />}
              onClick={() => void navigator.clipboard.writeText(url)
                .then(() => toast.sucesso('Link copiado!'))
                .catch(() => toast.erro('Não foi possível copiar o link.'))}
            >
              Copiar
            </Button>
          </div>
          <small>Você poderá consultar este endereço novamente nos links gerados.</small>
        </div>
      )}

      {erro && <p role="alert">{erro}</p>}

      <h3>Links gerados</h3>

      {!links.length && !ocupado && !erro && (
        <div className="links-vazio">
          <span><FiLink /></span>
          <strong>Nenhum link gerado</strong>
          <small>Crie um link para compartilhar {arquivo ? 'este arquivo' : 'esta pasta'}.</small>
        </div>
      )}

      {links.map(link => {
        const expirado = !!link.expira_em && new Date(link.expira_em) <= new Date()
        const status = link.revogado ? 'revogado' : expirado ? 'expirado' : 'ativo'

        return (
          <div className={`versoes-links-item pasta-link-item ${editando === link.id ? 'link-em-edicao' : ''} ${expandido === link.id ? 'expandido' : ''}`} key={link.id}>
            <button
              type="button"
              className="pasta-link-expandir"
              aria-expanded={expandido === link.id}
              onClick={() => setExpandido(atual => atual === link.id ? null : link.id)}
            >
              {arquivo ? <FiLink /> : <FiFolder />}
              <span className="pasta-link-identificacao">
                {!arquivo && nome && <strong>{nome}</strong>}
                {!arquivo && caminho && <small>{caminho}</small>}
                {!arquivo && nome
                  ? <small>Link #{link.id}</small>
                  : <strong>Link #{link.id}</strong>}
              </span>
              {editando === link.id && (
                <span className="link-edicao-indicador">Em edição</span>
              )}
              <FiChevronDown />
            </button>
            <span>
              <span className={`link-status ${status}`}>
                {link.revogado ? 'Revogado' : expirado ? 'Expirado' : 'Ativo'}
              </span>
              <small>
                {link.expira_em
                  ? `Validade: ${new Date(link.expira_em).toLocaleString('pt-BR')}`
                  : 'Sem prazo de validade'}
              </small>
              <small>
                {arquivo
                  ? <span className="link-seguranca">
                      {link.protegido ? <FiLock /> : <FiUnlock />}
                      {link.protegido ? 'Com senha' : 'Sem senha'}
                    </span>
                  : link.permitir_download ? 'Visualização e download' : 'Somente visualização'}
              </small>
            </span>

            {expandido === link.id && (
              <div className="pasta-link-endereco">
                {link.token ? (
                  <>
                    <input
                      aria-label="Endereço do compartilhamento"
                      readOnly
                      value={`${location.origin}/${caminhoPublico}/${link.token}`}
                      onFocus={e => e.target.select()}
                    />
                    <div className="pasta-link-endereco-acoes">
                      <Button
                        variant="secondary"
                        icon={<FiCopy />}
                        onClick={() => void navigator.clipboard
                          .writeText(`${location.origin}/${caminhoPublico}/${link.token}`)
                          .then(() => toast.sucesso('Link copiado!'))
                          .catch(() => toast.erro('Não foi possível copiar o link.'))}
                      >
                        Copiar
                      </Button>
                      <Button
                        variant="secondary"
                        icon={<FiExternalLink />}
                        disabled={expirado || Boolean(link.revogado)}
                        onClick={() => window.open(
                          `${location.origin}/${caminhoPublico}/${link.token}`,
                          '_blank',
                          'noopener,noreferrer'
                        )}
                      >
                        Abrir link
                      </Button>
                    </div>
                  </>
                ) : (
                  <small>
                    {link.revogado
                      ? 'Este link foi revogado.'
                      : 'Endereço indisponível. Gere um novo link para compartilhar.'}
                  </small>
                )}
              </div>
            )}

            {!link.revogado && (
              <div className="pasta-link-acoes">
                <button
                  type="button"
                  className="versoes-renomear"
                  title="Editar link"
                  aria-label={`Editar link ${link.id}`}
                  disabled={ocupado}
                  onClick={() => {
                    setEditando(link.id)
                    requestAnimationFrame(() => {
                      document.querySelector('.link-formulario-edicao')?.scrollIntoView({
                        behavior: 'smooth',
                        block: 'nearest'
                      })
                    })
                    setDownload(Boolean(link.permitir_download))
                    setProteger(Boolean(link.protegido))
                    setProtegidoAnteriormente(Boolean(link.protegido))
                    setSenha('')
                    setDias(arquivo || link.expira_em ? 7 : null)
                    setUrl('')
                  }}
                >
                  <FiEdit2 />
                </button>
                <button
                  type="button"
                  className="versoes-renomear versoes-excluir"
                  title="Revogar link"
                  aria-label={`Revogar link ${link.id}`}
                  disabled={ocupado}
                  onClick={() => void executar(async () => {
                    await api.delete(`${endereco}/${link.id}`)
                    setUrl('')
                    limparEdicao()
                    toast.sucesso('Link revogado!')
                  })}
                >
                  <FiSlash />
                </button>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}