import { IconeTipoArquivo } from './IconeTipoArquivo'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useToast } from '@/hooks/useToast'
import { FiTrash2, FiClock, FiRefreshCw, FiFolder, FiX, FiAlertTriangle, FiInfo, FiBell, FiCheck, FiCheckCircle, FiBellOff, FiFile, FiMapPin } from 'react-icons/fi'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { api } from '@/services/api'
import './GestaoLixeira.css'
import { EstadoVazioGestao } from './EstadoVazioGestao'

type Item = { id: number; nome: string; tipo: string; excluido_em: string; arquivo_principal?: string; principal_excluido?: number; localizacao_original?: string; tamanho?: number; total_arquivos?: number; total_subpastas?: number }
type Atividade = { id: number; acao: string; tipo: string; item_id: number | null; data: string; lida: number; nome_item?: string | null; localizacao_item?: string | null; compartilhado_por?: string | null; descricao_notificacao?: string | null }
function formatarData(valor: string) {
  const data = new Date(valor)
  if (Number.isNaN(data.getTime())) return 'Data indisponível'

  const hoje = new Date()
  const ontem = new Date()
  ontem.setDate(ontem.getDate() - 1)

  const hora = data.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit'
  })

  if (data.toDateString() === hoje.toDateString()) return `Hoje, às ${hora}`
  if (data.toDateString() === ontem.toDateString()) return `Ontem, às ${hora}`

  return `${data.toLocaleDateString('pt-BR')}, às ${hora}`
}

function formatarTamanho(bytes?: number) {
  if (bytes === undefined || bytes === null) return ''
  const unidades = ['B', 'KB', 'MB', 'GB']
  let valor = Number(bytes)
  let unidade = 0

  while (valor >= 1024 && unidade < unidades.length - 1) {
    valor /= 1024
    unidade++
  }

  return `${valor.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ${unidades[unidade]}`
}

function descricaoAtividade(item: Atividade) {
  const tipo = item.tipo === 'pastas' ? 'Pasta' : item.tipo === 'versoes' ? 'Versão' : 'Arquivo'
  const acao = item.acao.toLowerCase()

  if (item.tipo === 'upload' || acao === 'arquivo enviado') return 'Arquivo enviado'
  if (acao === 'enviado à lixeira') return `${tipo} enviado${tipo === 'Arquivo' ? '' : 'a'} à lixeira`
  if (acao === 'restaurado') return `${tipo} restaurad${tipo === 'Arquivo' ? 'o' : 'a'}`
  if (acao === 'excluído definitivamente') return `${tipo} excluíd${tipo === 'Arquivo' ? 'o' : 'a'} definitivamente`
  if (acao === 'renomeado') return `${tipo} renomead${tipo === 'Arquivo' ? 'o' : 'a'}`
  if (acao === 'mover') return `${tipo} movid${tipo === 'Arquivo' ? 'o' : 'a'}`
  if (acao === 'comentario') return 'Comentário atualizado'
  if (acao === 'favoritar') return 'Favorito atualizado'

  return item.acao.replaceAll('_', ' ')
}

export function GestaoLixeira({ onAtualizar }: { onAtualizar: () => void }) {
  const toast = useToast()
  const [aba, setAba] = useState<'lixeira' | 'historico' | null>(null)
  const [itens, setItens] = useState<Item[]>([])
  const [historico, setHistorico] = useState<Atividade[]>([])
  const [naoLidas, setNaoLidas] = useState(0)
  const [destinoMenu, setDestinoMenu] = useState<HTMLElement | null>(null)

  useEffect(() => {
    function localizar() {
      setDestinoMenu(document.getElementById('menu-usuario-acoes-destino'))
    }

    localizar()

    const observer = new MutationObserver(localizar)
    observer.observe(document.body, { childList: true, subtree: true })

    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('notificacoes:contador', {
      detail: naoLidas
    }))
  }, [naoLidas])
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [confirmacao, setConfirmacao] = useState<Item | null>(null)
  const [confirmarEsvaziamento, setConfirmarEsvaziamento] = useState(false)

  useEffect(() => {
    let ativo = true
    let consulta = 0

    async function atualizarLixeira() {
      const atual = ++consulta
      try {
        const { data } = await api.get<Item[]>('/lixeira')
        if (ativo && atual === consulta) setItens(data)
      } catch {
        return
      }
    }

    void atualizarLixeira()

    const atualizar = () => void atualizarLixeira()

    window.addEventListener('lixeira:atualizar', atualizar)
    window.addEventListener('focus', atualizar)

    return () => {
      ativo = false
      window.removeEventListener('lixeira:atualizar', atualizar)
      window.removeEventListener('focus', atualizar)
    }
  }, [])
  async function carregarNotificacoes() {
    const { data } = await api.get<{ itens: Atividade[]; naoLidas: number }>('/notificacoes')
    setHistorico(data.itens)
    setNaoLidas(data.naoLidas)
  }
  useEffect(() => {
    const atualizar = () => { void carregarNotificacoes().catch(() => {}) }
    atualizar()
    const intervalo = window.setInterval(atualizar, 3000)
    window.addEventListener('focus', atualizar)
    return () => { window.clearInterval(intervalo); window.removeEventListener('focus', atualizar) }
  }, [])
  async function marcarLida(id?: number) {
    if (ocupado) return
    setOcupado(true)
    try {
      await api.put(id === undefined ? '/notificacoes/lidas' : `/notificacoes/${id}/lida`)
      await carregarNotificacoes()
    } catch { toast.erro('Não foi possível marcar a notificação como lida.') }
    finally { setOcupado(false) }
  }
  async function limparNotificacoes() {
    if (ocupado) return
    setOcupado(true)
    try {
      await api.delete('/notificacoes')
      await carregarNotificacoes()
      toast.sucesso('Notificações limpas!')
    } catch { toast.erro('Não foi possível limpar as notificações.') }
    finally { setOcupado(false) }
  }
  async function abrir(tipo: 'lixeira' | 'historico') {
    setAba(tipo); setErro(''); setOcupado(true)
    try {
      if (tipo === 'lixeira') setItens((await api.get<Item[]>('/lixeira')).data)
      else await carregarNotificacoes()
    } catch { setErro('Não foi possível carregar os dados.') }
    finally { setOcupado(false) }
  }
  async function esvaziarLixeira() {
    if (ocupado || !itens.length) return

    setConfirmarEsvaziamento(false)
    setOcupado(true)
    setErro('')

    try {
      const pendentes = (await api.get<Item[]>('/lixeira')).data

      for (const item of pendentes) {
        const atuais = (await api.get<Item[]>('/lixeira')).data

        if (atuais.some(i => i.id === item.id && i.tipo === item.tipo)) {
          await api.delete(`/lixeira/${item.tipo}/${item.id}`)
        }
      }

      const restantes = (await api.get<Item[]>('/lixeira')).data
      setItens(restantes)

      if (restantes.length === 0) {
        toast.sucesso('Lixeira esvaziada com sucesso!')
      } else {
        toast.erro('Ainda existem itens na lixeira.')
      }
    } catch {
      toast.erro('Não foi possível esvaziar completamente a lixeira.')
      try {
        setItens((await api.get<Item[]>('/lixeira')).data)
      } catch {
        setErro('Não foi possível atualizar a lixeira.')
      }
    } finally {
      setOcupado(false)
      onAtualizar()
      void carregarNotificacoes().catch(() => {})
    }
  }

  async function restaurar(item: Item) {
    setOcupado(true); setErro('')
    try { await api.post(`/lixeira/${item.tipo}/${item.id}/restaurar`); setItens(v => v.filter(i => i.id !== item.id || i.tipo !== item.tipo)); toast.sucesso('Item restaurado com sucesso!'); onAtualizar() }
    catch { toast.erro('Não foi possível restaurar. Verifique se o item superior está ativo.') }
    finally { setOcupado(false) }
  }
  async function excluir(item: Item) {
    if (ocupado) return
    setConfirmacao(null)
    setOcupado(true); setErro('')
    try { await api.delete(`/lixeira/${item.tipo}/${item.id}`); await abrir('lixeira'); toast.sucesso('Item excluído definitivamente!'); onAtualizar() }
    catch { toast.erro('Não foi possível excluir definitivamente o item.') }
    finally { setOcupado(false) }
  }
  return <>
    {destinoMenu && createPortal(
      <>
        <button
          type="button"
          className="menu-usuario-item"
          role="menuitem"
          onClick={() => void abrir('historico')}
        >
          <FiBell />
          <span>Notificações</span>
          {naoLidas > 0 && (
            <span className="menu-usuario-contador">
              {naoLidas > 99 ? '99+' : naoLidas}
            </span>
          )}
        </button>

        <button
          type="button"
          className="menu-usuario-item"
          role="menuitem"
          onClick={() => void abrir('lixeira')}
        >
          <FiTrash2 />
          <span>Lixeira</span>
          {itens.length > 0 && (
            <span className="menu-usuario-contador">
              {itens.length}
            </span>
          )}
        </button>
      </>,
      destinoMenu
    )}
    <Modal open={aba !== null} onClose={() => { if (!ocupado) setAba(null) }} icon={aba === 'lixeira' ? <FiTrash2 /> : <FiBell />} size="lg" title={aba === 'lixeira' ? 'Lixeira' : 'Notificações'}>
      {erro && <div className="gestao-informativo" role="alert"><FiAlertTriangle /><span>{erro}</span></div>}
      {ocupado ? <div className="gestao-informativo" role="status"><FiClock /><span>Carregando informações...</span></div> : aba === 'lixeira' ? <div className="gestao-lixeira-lista">
  {itens.length > 0 && (
    <header className="gestao-lixeira-cabecalho">
      <span>{itens.length} {itens.length === 1 ? 'item na lixeira' : 'itens na lixeira'}</span>
      <Button
        variant="secondary"
        size="sm"
        icon={<FiTrash2 />}
        disabled={ocupado}
        onClick={() => setConfirmarEsvaziamento(true)}
      >
        Esvaziar lixeira
      </Button>
    </header>
  )}
  {itens.length > 0 && <aside className="gestao-informativo gestao-prazo-recuperacao"><FiInfo /><span><strong>Prazo de recuperação</strong><small>Arquivos, pastas e versões permanecem na lixeira por 30 dias antes da exclusão definitiva.</small></span></aside>}{!erro && itens.length === 0 && <EstadoVazioGestao icon={<FiTrash2 />} titulo="Sua lixeira está vazia" descricao="Arquivos, pastas e versões excluídos ficam aqui por 30 dias antes da exclusão definitiva." />}{itens.map(i => (
  <div className="gestao-lixeira-item" key={`${i.tipo}-${i.id}`}>
    <span className="gestao-identidade">
      {i.tipo === 'pastas' ? (
        <span className="gestao-icone gestao-icone-pastas"><FiFolder /></span>
      ) : (
        <IconeTipoArquivo nome={i.nome} />
      )}
      <span className="gestao-item-conteudo">
        <strong className="gestao-item-nome">{i.nome}</strong>
        <small className="gestao-item-detalhes">
          {i.tipo === 'pastas' ? (
            <>
              Pasta
              {i.total_arquivos !== undefined && ` · ${i.total_arquivos} arquivos`}
              {i.total_subpastas !== undefined && ` · ${i.total_subpastas} subpastas`}
            </>
          ) : (
            <>
              {i.tipo === 'versoes' ? 'Versão' : i.nome.includes('.') ? i.nome.split('.').pop()?.toUpperCase() : 'Arquivo'}
              {i.tamanho !== undefined && ` · ${formatarTamanho(i.tamanho)}`}
            </>
          )}
        </small>
        {i.tipo === 'versoes' && (
          <>
            <small>Versão de: {i.arquivo_principal}</small>
            {!!i.principal_excluido && <small>Restaure primeiro o arquivo principal.</small>}
          </>
        )}
        {i.tipo !== 'versoes' && (
          <small className="gestao-localizacao">
            <FiMapPin />
            <span>{i.localizacao_original || 'Localização indisponível'}</span>
          </small>
        )}
        <small className="gestao-item-data">
          <FiClock />
          Excluído {formatarData(i.excluido_em).toLowerCase()}
        </small>
      </span>
    </span>
    <div className="gestao-item-acoes">
      <Button variant="secondary" size="sm" disabled={ocupado || !!i.principal_excluido} icon={<FiRefreshCw />} onClick={() => void restaurar(i)}>Restaurar</Button>
      <Button variant="danger" size="sm" disabled={ocupado} icon={<FiTrash2 />} onClick={() => setConfirmacao(i)}>Excluir</Button>
    </div>
  </div>
))}</div> : <div className="gestao-notificacoes">
        {historico.length > 0 && <div className="gestao-notificacoes-cabecalho"><span>{naoLidas} {naoLidas === 1 ? 'notificação não lida' : 'notificações não lidas'}</span><div className="gestao-notificacoes-botoes"><Button variant="secondary" size="sm" icon={<FiCheckCircle />} disabled={!naoLidas || ocupado} onClick={() => void marcarLida()}>Marcar todas como lidas</Button><Button variant="secondary" size="sm" icon={<FiTrash2 />} disabled={ocupado} onClick={() => void limparNotificacoes()}>Limpar notificações</Button></div></div>}
        {!erro && historico.length === 0 && <EstadoVazioGestao icon={<FiBellOff />} titulo="Nenhuma notificação" descricao="As novas atividades dos seus arquivos e pastas aparecerão aqui." />}
        {historico.map(i => {
          const pasta = i.tipo === 'pastas' || i.tipo === 'compartilhar' || i.tipo === 'compartilhamentos'
          const nome = i.nome_item || (pasta ? 'Pasta não identificada' : i.tipo === 'versoes' ? 'Versão não identificada' : 'Arquivo não identificado')
          const descricao = i.descricao_notificacao || (i.compartilhado_por
            ? /permiss/i.test(i.acao)
              ? `Permissões atualizadas por ${i.compartilhado_por}`
              : `Compartilhada por ${i.compartilhado_por}`
            : descricaoAtividade(i))
          const exclusao = /lixeira|exclu|expirado/i.test(i.acao)
          const restauracao = /restaur/i.test(i.acao)

          return (
            <div key={i.id} className={`gestao-notificacao ${i.lida ? '' : 'nao-lida'}`}>
              {pasta ? (
                <span className="gestao-icone gestao-icone-pastas"><FiFolder /></span>
              ) : i.nome_item ? (
                <IconeTipoArquivo nome={i.nome_item} />
              ) : (
                <span className="gestao-icone"><FiFile /></span>
              )}

              <span className="gestao-notificacao-texto">
                <strong className="gestao-item-nome">{nome}</strong>
                <span className={`gestao-notificacao-acao ${exclusao ? 'acao-exclusao' : restauracao ? 'acao-restauracao' : ''}`}>
                  {descricao}
                </span>

                {i.localizacao_item && (
                  <small className="gestao-localizacao">
                    <FiMapPin />
                    <span>{i.localizacao_item}</span>
                  </small>
                )}

                <small className="gestao-item-data">
                  <FiClock />
                  {formatarData(i.data)}
                </small>
              </span>

              {!i.lida && (
                <>
                  <span className="gestao-notificacao-ponto" aria-label="Não lida" />
                  <button
                    type="button"
                    className="gestao-notificacao-ler"
                    title="Marcar como lida"
                    aria-label="Marcar como lida"
                    disabled={ocupado}
                    onClick={() => void marcarLida(i.id)}
                  >
                    <FiCheck />
                  </button>
                </>
              )}
            </div>
          )
        })}
      </div>}
    </Modal>
    <Modal
      open={confirmarEsvaziamento}
      onClose={() => setConfirmarEsvaziamento(false)}
      title="Esvaziar lixeira"
      icon={<FiAlertTriangle />}
      size="sm"
      footer={
        <>
          <Button
            variant="secondary"
            icon={<FiX />}
            onClick={() => setConfirmarEsvaziamento(false)}
          >
            Cancelar
          </Button>
          <Button
            variant="danger"
            icon={<FiTrash2 />}
            disabled={ocupado}
            onClick={() => void esvaziarLixeira()}
          >
            Esvaziar lixeira
          </Button>
        </>
      }
    >
      <div className="gestao-confirmar-esvaziamento">
        <p>Deseja excluir definitivamente todos os itens da lixeira?</p>
        <div className="gestao-aviso-exclusao">
          <FiAlertTriangle />
          <span>Todos os arquivos, pastas e versões presentes na lixeira serão excluídos permanentemente. Esta ação não pode ser desfeita.</span>
        </div>
      </div>
    </Modal>
    <Modal open={!!confirmacao} onClose={() => setConfirmacao(null)} title="Excluir definitivamente" icon={<FiAlertTriangle />} size="sm" footer={<><Button variant="secondary" icon={<FiX />} onClick={() => setConfirmacao(null)}>Cancelar</Button><Button variant="danger" icon={<FiTrash2 />} onClick={() => { if (confirmacao) void excluir(confirmacao) }}>Excluir definitivamente</Button></>}><p>Excluir <strong>{confirmacao?.nome}</strong>{confirmacao?.tipo === 'versoes' ? '?' : ' e suas versões?'} Esta ação não pode ser desfeita.</p></Modal></>
}
