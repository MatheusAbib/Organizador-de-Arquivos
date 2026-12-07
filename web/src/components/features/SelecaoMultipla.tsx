import { createPortal } from 'react-dom'
import { IconeTipoArquivo } from './IconeTipoArquivo'
import './GestaoLixeira.css'
import { useToast } from '@/hooks/useToast'
import { useState, useEffect } from 'react'
import { FiDownload, FiCheckSquare, FiX, FiSquare, FiCopy, FiMove, FiStar, FiTrash2, FiFolder, FiChevronRight, FiHome, FiInfo } from 'react-icons/fi'
import { api } from '@/services/api'
import { baixarZip as solicitarDownloadZip } from '@/services/download'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import type { Arquivo, Pasta } from '@/types/arquivo'
import './SelecaoMultipla.css'
import { obterCaminhoPastas } from '@/utils/caminhoPastas'
import { formatarTamanho } from '@/utils/formatadores'
import { EstadoVazioGestao } from './EstadoVazioGestao'

type Item = { id: number; nome: string; tipo: 'arquivos' | 'pastas' }
type Duplicado = { id: number; nome: string; tamanho: number; pasta_id: number | null }
export function SelecaoMultipla({ arquivos, pastas, destinos, onAtualizar, onNavegar, modo, onModo, selecionados, onSelecionados, onOcupado, onExcluir, onMover }: { onExcluir: () => void; onMover: () => void; modo: boolean; onModo: (v: boolean) => void; selecionados: string[]; onSelecionados: (v: string[]) => void; onOcupado: (v: boolean) => void; arquivos: Arquivo[]; pastas: Pasta[]; destinos: Pasta[]; onAtualizar: () => void; onNavegar: (id: number | null) => void }) {
  const [modal, setModal] = useState<'duplicados' | null>(null)
  const toast = useToast()
  const setSelecionados = onSelecionados
  const [ocupado, setOcupado] = useState(false)
  const [mensagem, setMensagem] = useState('')
  const [verificado, setVerificado] = useState(false)
  const [indisponiveis, setIndisponiveis] = useState(0)
  const [grupos, setGrupos] = useState<Duplicado[][]>([])
  const itens: Item[] = [...pastas.map(p => ({id:p.id,nome:p.nome,tipo:'pastas' as const})), ...arquivos.map(a => ({id:a.id,nome:a.nome_original,tipo:'arquivos' as const}))]
  const chave = (i: Item) => `${i.tipo}/${i.id}`
  const ativos = itens.filter(i => selecionados.includes(chave(i)))
  const fechar = () => { if (!ocupado) setModal(null) }
  async function executar(acao: 'favoritar') {
    if (ocupado || !ativos.length) return
    setOcupado(true)
    onOcupado(true)
    let sucessos = 0
    const falhas: string[] = []
    for (const i of ativos) {
      try {
        if (acao === 'favoritar') await api.put(`/${chave(i)}/favoritar`, {favorito:1})
        sucessos++
      } catch { falhas.push(chave(i)) }
    }
    setSelecionados(falhas)
    if (sucessos) toast.sucesso(`${sucessos} itens atualizados com sucesso!`)
    if (falhas.length) toast.erro(`${falhas.length} itens não puderam ser atualizados.`)
    setModal(null)
    onOcupado(false)
    onAtualizar()
    setOcupado(false)
  }
  async function baixarZip() {
    if (ocupado || !ativos.length) return

    setOcupado(true)
    onOcupado(true)

    try {
      await solicitarDownloadZip(
        ativos.map(({ id, tipo }) => ({ id, tipo }))
      )

      toast.sucesso('Download dos itens selecionados iniciado!')
    } catch {
      toast.erro('Não foi possível baixar os itens selecionados.')
    } finally {
      setOcupado(false)
      onOcupado(false)
    }
  }

  async function verificar() {
    setVerificado(false); setIndisponiveis(0); setModal('duplicados'); setOcupado(true); setMensagem('Verificando conteúdo dos arquivos...'); setGrupos([])
    try {
      const {data} = await api.post<{grupos:Duplicado[][];indisponiveis:number}>('/duplicados')
      setGrupos(data.grupos); setIndisponiveis(data.indisponiveis); setVerificado(true)
      setMensagem(`${data.grupos.length} grupos encontrados. ${data.indisponiveis} arquivos indisponíveis.`)
    } catch { setMensagem('Não foi possível verificar os arquivos.') }
    finally { setOcupado(false) }
  }
  const todosSelecionados = itens.length > 0 && ativos.length === itens.length

  const [destinoDuplicados, setDestinoDuplicados] = useState<HTMLElement | null>(null)

  useEffect(() => {
    setDestinoDuplicados(document.getElementById('cabecalho-duplicados'))
  }, [])

  return <>
    {destinoDuplicados && createPortal(
      <Button
        variant="secondary"
        size="sm"
        icon={<FiCopy />}
        disabled={ocupado}
        onClick={() => void verificar()}
      >
        Duplicados
      </Button>,
      destinoDuplicados
    )}
    <div className={`selecao-multipla-acoes-explorador ${modo ? 'selecao-painel-ativo' : 'selecao-painel-inativo'}`}>
      <div className="selecao-painel-cabecalho">
        <div className="selecao-painel-controles">
          <Button
            variant="secondary"
            size="sm"
            icon={modo ? <FiX /> : <FiCheckSquare />}
            disabled={ocupado}
            onClick={() => onModo(!modo)}
          >
            {modo ? 'Cancelar seleção' : 'Selecionar itens'}
          </Button>

          {modo ? (
            <Button
              variant="secondary"
              size="sm"
              icon={todosSelecionados ? <FiSquare /> : <FiCheckSquare />}
              disabled={ocupado || !itens.length}
              onClick={() => setSelecionados(todosSelecionados ? [] : itens.map(chave))}
            >
              {todosSelecionados ? 'Desmarcar todos' : 'Selecionar todos'}
            </Button>
          ) : null}
        </div>

        {modo && (
          <div className="selecao-painel-contador" aria-live="polite">
            <strong>{ativos.length}</strong>
            <span>{ativos.length === 1 ? 'item selecionado' : 'itens selecionados'}</span>
          </div>
        )}
      </div>

      {modo && (
        <div className="selecao-painel-acoes">
          <Button
            variant="secondary"
            size="sm"
            icon={<FiDownload />}
            disabled={ocupado || !ativos.length}
            onClick={() => void baixarZip()}
          >
            Baixar ZIP
          </Button>

          <Button
            variant="secondary"
            size="sm"
            icon={<FiMove />}
            disabled={ocupado || !ativos.length}
            onClick={onMover}
          >
            Mover todos
          </Button>

          <Button
            variant="secondary"
            size="sm"
            icon={<FiStar />}
            disabled={ocupado || !ativos.length}
            onClick={() => void executar('favoritar')}
          >
            Favoritar todos
          </Button>

          <Button
            variant="danger"
            size="sm"
            icon={<FiTrash2 />}
            disabled={ocupado || !ativos.length}
            onClick={onExcluir}
          >
            Excluir
          </Button>
        </div>
      )}
    </div>

    <Modal open={modal !== null} onClose={fechar} size="lg" icon={<FiCopy />} title="Arquivos duplicados">
      <div className="selecao-multipla-conteudo">
        {modal === 'duplicados' && grupos.length > 0 && <div className="gestao-informativo"><FiInfo /><span><strong>{grupos.length} grupos de arquivos idênticos</strong><small>Selecione uma localização para abrir a pasta do arquivo.</small></span></div>}
        {modal === 'duplicados' && grupos.map((g,i) => <section key={i} className="duplicados-grupo"><header><FiCopy /><strong>Grupo {i+1}</strong><small>{g.length} arquivos · {formatarTamanho(g[0].tamanho)} cada</small></header>{g.map(a => {
          const caminho = obterCaminhoPastas(a.pasta_id, destinos)
          const conhecido = a.pasta_id === null || caminho.some(p => p.id === a.pasta_id)
          const navegar = (id: number | null) => { setModal(null); onNavegar(id) }
          return <div className="duplicados-item" key={a.id}><IconeTipoArquivo nome={a.nome} className="duplicados-icone" /><div className="duplicados-identidade"><strong>{a.nome}</strong><div className="duplicados-caminho"><button type="button" onClick={() => navegar(null)}><FiHome />Raiz principal</button>{caminho.map(p => <span key={p.id}><FiChevronRight /><button type="button" onClick={() => navegar(p.id)}><FiFolder />{p.nome}</button></span>)}{!conhecido && <small>Localização indisponível</small>}</div></div></div>
        })}</section>)}
        {modal === 'duplicados' && !ocupado && verificado && grupos.length === 0 && <EstadoVazioGestao icon={<FiCopy />} titulo="Nenhum duplicado encontrado" descricao={indisponiveis ? `Nenhuma cópia identificada entre os arquivos verificados. ${indisponiveis} arquivos não puderam ser analisados.` : 'Não foram encontrados arquivos com conteúdo idêntico.'} />}
        {mensagem && (modal !== 'duplicados' || !verificado) && <div className="gestao-informativo" role="status"><FiInfo /><span>{mensagem}</span></div>}
        {modal === 'duplicados' && verificado && grupos.length > 0 && indisponiveis > 0 && <div className="gestao-informativo"><FiInfo /><span>{indisponiveis} arquivos não puderam ser analisados.</span></div>}
      </div>
    </Modal>
  </>
}
