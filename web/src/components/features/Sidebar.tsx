import { AtividadesColaborador } from './AtividadesColaborador'
import { FiEye } from 'react-icons/fi'
import { createPortal } from 'react-dom'
import { FaBookmark } from 'react-icons/fa'
import { IconePasta, icones } from './Personalizacao'
import { usePersonalizacao } from '@/hooks/usePersonalizacao'
import './Produtividade.css'
import { FiLink2, FiChevronDown, FiChevronRight, FiUser, FiClock, FiEdit2, FiFolderPlus, FiShare2, FiUsers } from 'react-icons/fi'
import type { DragEvent } from 'react'
import { MenuAcoesPasta } from './MenuAcoesPasta'
import { useEffect, useMemo, useRef, useState } from 'react'
import { FaFolder, FaFolderOpen } from 'react-icons/fa'
import type { Pasta } from '@/types/arquivo'
import type {
  CompartilhamentoFeito,
  CompartilhamentoRecebido
} from '@/types/compartilhamento'
import './Sidebar.css'

interface SidebarProps {
  recentesAtivos?: boolean
  onRecentes?: () => void
  onSoltarArquivo?: (id: number, origem: number | null, destino: number | null) => void
  pastas: Pasta[]
  subpastasCompartilhadas?: Pasta[]
  pastaAtiva: number | null
  contagensArquivos: Record<number, number>
  contagemRaiz: number
  compartilhadosComigo: CompartilhamentoRecebido[]
  compartilhadosPorMim: CompartilhamentoFeito[]
  onSelecionarPasta: (id: number | null) => void
  onNovaPasta: () => void
  onEnviarArquivos: (pasta: Pasta) => void
  onRenomearPasta: (pasta: Pasta) => void
  onDeletarPasta: (pasta: Pasta) => void
  onCompartilharPasta: (pasta: Pasta) => void
  onAdicionarExistentes: (pasta: Pasta) => void
  onAdicionarSubpasta: (pasta: Pasta) => void
  onAbrirCompartilhada: (pastaId: number) => void
  onEditarPermissao: (item: CompartilhamentoFeito) => void
  onRemoverCompartilhamentoFeito: (item: CompartilhamentoFeito) => void
  onRemoverCompartilhamentoRecebido: (item: CompartilhamentoRecebido) => void
}

const INDENTACAO = '\u3000'

export function Sidebar({
  recentesAtivos = false,
  onRecentes,
  onSoltarArquivo,
  pastas,
  subpastasCompartilhadas = [],
  pastaAtiva,
  contagensArquivos,
  contagemRaiz,
  compartilhadosComigo,
  compartilhadosPorMim,
  onSelecionarPasta,
  onNovaPasta,
  onEnviarArquivos,
  onRenomearPasta,
  onDeletarPasta,
  onCompartilharPasta,
  onAdicionarExistentes,
  onAdicionarSubpasta,
  onAbrirCompartilhada,
  onEditarPermissao,
  onRemoverCompartilhamentoFeito,
  onRemoverCompartilhamentoRecebido
}: SidebarProps) {
  const [colaboradorAtividades, setColaboradorAtividades] = useState<CompartilhamentoFeito | null>(null)
  const { dados } = usePersonalizacao()
  const [balao, setBalao] = useState<{
    id: number
    nome: string
    x: number
    y: number
  } | null>(null)
  const tempoBalao = useRef<number | null>(null)

  function ocultarBalao() {
    if (tempoBalao.current !== null) {
      window.clearTimeout(tempoBalao.current)
      tempoBalao.current = null
    }

    setBalao(null)
  }

  function mostrarBalao(pasta: Pasta, elemento: HTMLElement) {
    ocultarBalao()

    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return

    tempoBalao.current = window.setTimeout(() => {
      if (!elemento.isConnected || !elemento.matches(':hover')) return
      if (document.querySelector('.menu-acoes-pasta-botao[aria-expanded="true"]')) return

      const rect = elemento.getBoundingClientRect()

      setBalao({
        id: pasta.id,
        nome: pasta.nome,
        x: Math.max(12, Math.min(rect.right + 10, window.innerWidth - 252)),
        y: Math.max(12, Math.min(rect.top, window.innerHeight - 100))
      })
    }, 350)
  }

  useEffect(() => {
    function limpar() {
      if (tempoBalao.current !== null) {
        window.clearTimeout(tempoBalao.current)
        tempoBalao.current = null
      }

      setBalao(null)
    }

    window.addEventListener('scroll', limpar, true)
    window.addEventListener('resize', limpar)
    document.addEventListener('pointerdown', limpar)
    document.addEventListener('contextmenu', limpar)
    document.addEventListener('dragstart', limpar)

    return () => {
      if (tempoBalao.current !== null) window.clearTimeout(tempoBalao.current)
      window.removeEventListener('scroll', limpar, true)
      window.removeEventListener('resize', limpar)
      document.removeEventListener('pointerdown', limpar)
      document.removeEventListener('contextmenu', limpar)
      document.removeEventListener('dragstart', limpar)
    }
  }, [])

  const configBalao = balao ? dados.pastas[balao.id] : undefined
  const categoriaBalao = icones[(configBalao?.icone ?? 'pasta') as keyof typeof icones] ?? icones.pasta
  const IconeBalao = categoriaBalao.componente
  const pastasFixadas = pastas.filter(pasta => {
    if (!dados.pastas[pasta.id]?.fixada) return false

    const visitadas = new Set<number>()
    let paiId = pasta.pasta_pai_id

    while (paiId !== null && !visitadas.has(paiId)) {
      visitadas.add(paiId)

      if (dados.pastas[paiId]?.fixada) return false

      const pai = pastas.find(p => p.id === paiId)
      paiId = pai?.pasta_pai_id ?? null
    }

    return true
  })

  const [expandidasFixadas, setExpandidasFixadas] = useState<Set<number>>(new Set())

  const [expandidas, setExpandidas] = useState<Set<number>>(new Set())
  const [pastasVisiveis, setPastasVisiveis] = useState(true)
  const [destinoArraste, setDestinoArraste] = useState<number | null | undefined>(undefined)

  function receberArquivo(evento: DragEvent<HTMLDivElement>, destino: number | null) {
    evento.preventDefault()
    evento.stopPropagation()
    setDestinoArraste(undefined)

    try {
      const dados = JSON.parse(evento.dataTransfer.getData('application/x-organizador-arquivo'))
      if (!Number.isSafeInteger(dados.id) || dados.id <= 0) return
      if (dados.pastaId === destino) return
      onSoltarArquivo?.(dados.id, dados.pastaId, destino)
    } catch {
      return
    }
  }

  function destinoValidoPasta(id: number, destino: number | null) {
    const origem = pastas.find(p => p.id === id)

    if (!origem || origem.pasta_pai_id === destino) return false

    const visitadas = new Set<number>([id])
    let atual = destino

    while (atual !== null) {
      if (visitadas.has(atual)) return false

      visitadas.add(atual)

      const pasta = pastas.find(p => p.id === atual)

      if (!pasta) return false

      atual = pasta.pasta_pai_id
    }

    return true
  }

  function receberItem(evento: DragEvent<HTMLDivElement>, destino: number | null) {
    if (!evento.dataTransfer.types.includes('application/x-organizador-pasta')) {
      receberArquivo(evento, destino)
      return
    }

    evento.preventDefault()
    evento.stopPropagation()
    setDestinoArraste(undefined)

    const id = Number(evento.dataTransfer.getData('application/x-organizador-pasta'))

    if (!Number.isSafeInteger(id) || !destinoValidoPasta(id, destino)) return

    window.dispatchEvent(new CustomEvent('organizador:abrir-mover-pasta', {
      detail: { id, destino }
    }))
  }

  function propriedadesArraste(destino: number | null) {
    return {
      onDragOver: (evento: DragEvent<HTMLDivElement>) => {
        if (
          !evento.dataTransfer.types.includes('application/x-organizador-arquivo') &&
          !evento.dataTransfer.types.includes('application/x-organizador-pasta')
        ) return
        evento.preventDefault()
        evento.dataTransfer.dropEffect = 'move'
        setDestinoArraste(destino)
      },
      onDragLeave: (evento: DragEvent<HTMLDivElement>) => {
        if (evento.currentTarget.contains(evento.relatedTarget as Node | null)) return
        setDestinoArraste(undefined)
      },
      onDrop: (evento: DragEvent<HTMLDivElement>) => receberItem(evento, destino)
    }
  }

  function alternar(id: number) {
    setExpandidas((antigas) => {
      const novas = new Set(antigas)
      if (novas.has(id)) novas.delete(id)
      else novas.add(id)
      return novas
    })
  }

  function renderizarPasta(pasta: Pasta, nivel = 0, fixada = false): React.ReactNode {
    const filhas = pastas.filter((p) => p.pasta_pai_id === pasta.id && (fixada || !dados.pastas[p.id]?.fixada))
    const temFilhos = filhas.length > 0
    const estaExpandida = fixada ? !expandidasFixadas.has(pasta.id) : expandidas.has(pasta.id)
    const estaAtiva = pastaAtiva === pasta.id
    const prefixo = nivel > 0 ? INDENTACAO.repeat(nivel - 1) + '└─ ' : ''
    const contagem = contagensArquivos?.[pasta.id] ?? 0

    return (
      <li key={pasta.id}>
        <div
          className={`sidebar-item ${destinoArraste === pasta.id ? "sidebar-item-destino" : ""} ${estaAtiva ? 'sidebar-item-ativa' : ''}`}
          draggable
          onDragStart={evento => {
            evento.stopPropagation()
            evento.dataTransfer.effectAllowed = 'move'
            evento.dataTransfer.setData('application/x-organizador-pasta', String(pasta.id))
          }}
          onDragEnd={() => setDestinoArraste(undefined)}
          {...propriedadesArraste(pasta.id)}
          onContextMenu={evento => {
            const botao = evento.currentTarget.querySelector<HTMLButtonElement>('.menu-acoes-pasta-botao')
            if (!botao) return
            evento.preventDefault()
            if (botao.getAttribute('aria-expanded') !== 'true') botao.click()
          }}
          onMouseEnter={evento => mostrarBalao(pasta, evento.currentTarget)}
          onMouseLeave={ocultarBalao}
          onMouseMove={evento => {
            if ((evento.target as HTMLElement).closest('.menu-acoes-pasta')) ocultarBalao()
          }}
          onClick={() => {
            ocultarBalao()
            onSelecionarPasta(pasta.id)
          }}
        >
          <button
            type="button"
            className="sidebar-item-toggle"
            onClick={(e) => {
              e.stopPropagation()
              if (temFilhos) {
                if (fixada) {
                  setExpandidasFixadas(atuais => {
                    const novas = new Set(atuais)

                    if (novas.has(pasta.id)) novas.delete(pasta.id)
                    else novas.add(pasta.id)

                    return novas
                  })
                } else {
                  alternar(pasta.id)
                }
              }
            }}
            style={{ visibility: temFilhos ? 'visible' : 'hidden' }}
            aria-label={estaExpandida ? 'Recolher' : 'Expandir'}
          >
            {estaExpandida ? <FiChevronDown /> : <FiChevronRight />}
          </button>

          {prefixo && <span className="sidebar-prefixo">{prefixo}</span>}

          <IconePasta pastaId={pasta.id} className="sidebar-item-icon" expandida={(temFilhos && estaExpandida) || pastaAtiva === pasta.id} />
          <span className="sidebar-item-nome">{pasta.nome}</span>

          {contagem > 0 && (
            <span className="sidebar-item-contagem" title={`${contagem} arquivo(s)`}>
              {contagem}
            </span>
          )}

          <MenuAcoesPasta
            pasta={pasta}
            onEnviarArquivos={onEnviarArquivos}
            onAdicionarSubpasta={onAdicionarSubpasta}
            onAdicionarExistentes={onAdicionarExistentes}
            onCompartilhar={onCompartilharPasta}
            onEditar={onRenomearPasta}
            onExcluir={onDeletarPasta}
            compacto
          />
        </div>

        {temFilhos && estaExpandida && (
          <ul className="sidebar-subpastas">
            {filhas.map((filha) => renderizarPasta(filha, nivel + 1, fixada))}
          </ul>
        )}
      </li>
    )
  }

  const pastasCompartilhadasUnificadas = useMemo(() => {
    const ids = new Set(pastas.map((p) => p.id))
    return subpastasCompartilhadas.filter((p) => !ids.has(p.id))
  }, [pastas, subpastasCompartilhadas])

  const pastasRaiz = pastas.filter((p) => !p.pasta_pai_id && !dados.pastas[p.id]?.fixada)

  return (
    <aside className="sidebar">
      {balao && createPortal(
        <div
          className="sidebar-pasta-balao"
          role="tooltip"
          style={{ left: balao.x, top: balao.y }}
        >
          <strong>{balao.nome}</strong>
          <span
            className="sidebar-pasta-balao-etiqueta"
            style={{ color: configBalao?.cor ?? 'var(--accent-base)' }}
          >
            <IconeBalao />
            {categoriaBalao.nome}
          </span>
        </div>,
        document.body
      )}
      {onRecentes && (
        <div className="sidebar-acesso-recentes">
          <button
            type="button"
            className={`sidebar-recentes-botao ${recentesAtivos ? 'ativo' : ''}`}
            onClick={onRecentes}
            aria-pressed={recentesAtivos}
          >
            <FiClock />
            <span>Arquivos recentes</span>
          </button>
        </div>
      )}
      {pastasFixadas.length > 0 && (
        <section className="sidebar-fixadas">
          <div className="sidebar-header">
            <h2 className="sidebar-titulo">
              <FaBookmark className="sidebar-titulo-icon" />
              Pastas fixadas
            </h2>
          </div>

          <ul className="sidebar-lista">
            {pastasFixadas.map(pasta => renderizarPasta(pasta, 0, true))}
          </ul>
        </section>
      )}

<div className="sidebar-header">
        <h2 className="sidebar-titulo">
          <FaFolder className="sidebar-titulo-icon" />
          Pastas
        </h2>
        <button
          type="button"
          className="sidebar-nova-pasta"
          onClick={onNovaPasta}
          title="Criar nova pasta"
        >
          <FiFolderPlus />
          <span>Nova Pasta</span>
        </button>
      </div>

      <ul className="sidebar-lista">
        <li>
          <div
            className={`sidebar-item sidebar-item-raiz ${destinoArraste === null ? "sidebar-item-destino" : ""} ${
              pastaAtiva === null && !recentesAtivos ? 'sidebar-item-ativa' : ''
            }`}
            {...propriedadesArraste(null)}
            onClick={() => onSelecionarPasta(null)}
          >
            {pastas.length > 0 ? (
              <button
                type="button"
                className="sidebar-item-toggle"
                onClick={(e) => {
                  e.stopPropagation()
                  setPastasVisiveis((v) => !v)
                }}
                aria-label={pastasVisiveis ? 'Recolher pastas' : 'Expandir pastas'}
              >
                {pastasVisiveis ? <FiChevronDown /> : <FiChevronRight />}
              </button>
            ) : (
              <span className="sidebar-item-toggle" style={{ visibility: 'hidden' }}>
                <FiChevronRight />
              </span>
            )}

            {(pastasVisiveis || (pastaAtiva === null && !recentesAtivos)) ? <FaFolderOpen className="sidebar-item-icon" /> : <FaFolder className="sidebar-item-icon" />}
            <span className="sidebar-item-nome">Raiz Principal</span>
            {contagemRaiz > 0 && (
              <span className="sidebar-item-contagem" title={`${contagemRaiz} arquivo(s)`}>
                {contagemRaiz}
              </span>
            )}
          </div>
        </li>
          

        

        {pastasVisiveis && pastasRaiz.map((p) => renderizarPasta(p))}

        {pastas.length === 0 && (
          <li className="sidebar-vazio-pastas">Nenhuma pasta ainda</li>
        )}
      </ul>

      <div className="sidebar-secao">
        <h3 className="sidebar-secao-titulo">
          <FiShare2 className="sidebar-secao-icon" />
          Compartilhados comigo
          {compartilhadosComigo.length > 0 && (
            <span className="sidebar-secao-contagem">{compartilhadosComigo.length}</span>
          )}
        </h3>
        {compartilhadosComigo.length === 0 ? (
          <p className="sidebar-vazio">Nenhuma pasta compartilhada comigo</p>
        ) : (
          <ul className="sidebar-lista">
            {compartilhadosComigo.map((c) => {
              const subpastasDesta = pastasCompartilhadasUnificadas.filter(
                (p) => p.pasta_pai_id === c.id
              )
              const temSubpastas = subpastasDesta.length > 0
              const expandida = expandidas.has(c.id)

              function renderizarSubpastaCompartilhada(sub: Pasta, nivel = 1): React.ReactNode {
                const filhas = pastasCompartilhadasUnificadas.filter(
                  (p) => p.pasta_pai_id === sub.id
                )
                const temFilhos = filhas.length > 0
                const estaExpandida = expandidas.has(sub.id)
                const prefixo = INDENTACAO.repeat(nivel - 1) + '└─ '

                return (
                  <li key={sub.id}>
                    <div
                      className={`sidebar-item ${
                        pastaAtiva === sub.id ? 'sidebar-item-ativa' : ''
                      }`}
                      onContextMenu={evento => {
  const botao = evento.currentTarget.querySelector<HTMLButtonElement>('.menu-acoes-pasta-botao')
  if (!botao) return
  evento.preventDefault()
  evento.stopPropagation()
  if (botao.getAttribute('aria-expanded') !== 'true') botao.click()
}}
onMouseEnter={evento => mostrarBalao(sub, evento.currentTarget)}
onMouseLeave={ocultarBalao}
onMouseMove={evento => {
  if ((evento.target as HTMLElement).closest('.menu-acoes-pasta')) ocultarBalao()
}}
onClick={() => {
  ocultarBalao()
  onAbrirCompartilhada(sub.id)
}}
                    >
                      <button
                        type="button"
                        className="sidebar-item-toggle"
                        onClick={(e) => {
                          e.stopPropagation()
                          if (temFilhos) alternar(sub.id)
                        }}
                        style={{ visibility: temFilhos ? 'visible' : 'hidden' }}
                      >
                        {estaExpandida ? <FiChevronDown /> : <FiChevronRight />}
                      </button>
                      <span className="sidebar-prefixo">{prefixo}</span>
                      <IconePasta
  pastaId={sub.id}
  className="sidebar-item-icon"
  expandida={(temFilhos && estaExpandida) || pastaAtiva === sub.id}
/>
                      <span className="sidebar-item-nome">{sub.nome}</span>
                      <MenuAcoesPasta
  podePersonalizar={c.permissao === 'editar'}
  pasta={sub}
  compartilhada
  onEnviarArquivos={c.permissao === 'editar' ? onEnviarArquivos : undefined}
  onAdicionarSubpasta={c.permissao === 'editar' ? onAdicionarSubpasta : undefined}
  onAdicionarExistentes={c.permissao === 'editar' ? onAdicionarExistentes : undefined}
  
  onEditar={c.permissao === 'editar' ? onRenomearPasta : undefined}
  onExcluir={undefined}
  compacto
/>
                    </div>
                    {temFilhos && estaExpandida && (
                      <ul className="sidebar-subpastas">
                        {filhas.map((f) => renderizarSubpastaCompartilhada(f, nivel + 1))}
                      </ul>
                    )}
                  </li>
                )
              }

              return (
                <li key={c.compartilhamento_id}>
                  <div
                    className={`sidebar-item ${
                      pastaAtiva === c.id ? 'sidebar-item-ativa' : ''
                    }`}
                    onContextMenu={evento => {
  const botao = evento.currentTarget.querySelector<HTMLButtonElement>('.menu-acoes-pasta-botao')
  if (!botao) return
  evento.preventDefault()
  evento.stopPropagation()
  if (botao.getAttribute('aria-expanded') !== 'true') botao.click()
}}
onMouseEnter={evento => mostrarBalao(c as unknown as Pasta, evento.currentTarget)}
onMouseLeave={ocultarBalao}
onMouseMove={evento => {
  if ((evento.target as HTMLElement).closest('.menu-acoes-pasta')) ocultarBalao()
}}
onClick={() => {
  ocultarBalao()
  onAbrirCompartilhada(c.id)
}}
                    title={`Compartilhada por ${c.proprietario_email}`}
                  >
                    <button
                      type="button"
                      className="sidebar-item-toggle"
                      onClick={(e) => {
                        e.stopPropagation()
                        if (temSubpastas) alternar(c.id)
                      }}
                      style={{ visibility: temSubpastas ? 'visible' : 'hidden' }}
                    >
                      {expandida ? <FiChevronDown /> : <FiChevronRight />}
                    </button>
                    <IconePasta
  pastaId={c.id}
  className="sidebar-item-icon"
  expandida={(temSubpastas && expandida) || pastaAtiva === c.id}
/>
                    <span className="sidebar-item-nome">{c.nome}</span>
                    <MenuAcoesPasta
  podePersonalizar={c.permissao === 'editar'}
  pasta={c as unknown as Pasta}
  onDesvincular={() => onRemoverCompartilhamentoRecebido(c)}
  compartilhada
  onEnviarArquivos={c.permissao === 'editar' ? onEnviarArquivos : undefined}
  onAdicionarSubpasta={c.permissao === 'editar' ? onAdicionarSubpasta : undefined}
  onAdicionarExistentes={c.permissao === 'editar' ? onAdicionarExistentes : undefined}
  
  onEditar={c.permissao === 'editar' ? onRenomearPasta : undefined}
  onExcluir={undefined}
  compacto
/>
                    <span
                      className={`sidebar-item-permissao sidebar-item-permissao-${c.permissao}`}
                    >
                      {c.permissao}
                    </span>
                    
                  </div>
                  {temSubpastas && expandida && (
                    <ul className="sidebar-subpastas">
                      {subpastasDesta.map((sub) => renderizarSubpastaCompartilhada(sub, 1))}
                    </ul>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <div className="sidebar-secao">
        <h3 className="sidebar-secao-titulo">
          <FiUsers className="sidebar-secao-icon" />
          Compartilhados por mim
          {compartilhadosPorMim.length > 0 && (
            <span className="sidebar-secao-contagem">
              {new Set(compartilhadosPorMim.map(c => c.pasta_id)).size}
            </span>
          )}
        </h3>

        {compartilhadosPorMim.length === 0 ? (
          <p className="sidebar-vazio">Você não compartilhou nada ainda</p>
        ) : (
          <ul className="sidebar-lista sidebar-compartilhamentos-agrupados">
            {Array.from(new Set(compartilhadosPorMim.map(c => c.pasta_id))).map(pastaId => {
              const destinatarios = compartilhadosPorMim.filter(c => c.pasta_id === pastaId)
              const pasta = destinatarios[0]

              return (
                <li key={pastaId} className="sidebar-compartilhamento-grupo">
                  <details className="sidebar-compartilhamento-detalhes">
                    <summary
                      className={`sidebar-item sidebar-compartilhamento-pasta ${
                        pastaAtiva === pastaId ? 'sidebar-item-ativa' : ''
                      }`}
                    >
                      <span className="sidebar-compartilhamento-seta">
                        <FiChevronRight />
                      </span>

                      <span className="sidebar-compartilhamento-icone">
                        <IconePasta
                          pastaId={pastaId}
                          className="sidebar-item-icon"
                          expandida={pastaAtiva === pastaId}
                        />
                      </span>

                      <div className="sidebar-item-info">
                        <span className="sidebar-item-nome" title={pasta.pasta_nome}>
                          {pasta.pasta_nome}
                        </span>
                        <span className="sidebar-item-subtexto">
                          {destinatarios.length} {destinatarios.length === 1 ? 'pessoa' : 'pessoas'}
                        </span>
                      </div>
                    </summary>

                    <ul className="sidebar-compartilhamento-pessoas">
                      {destinatarios.map(c => (
                        <li key={c.id} className="sidebar-compartilhamento-pessoa">
                          <FiUser className="sidebar-compartilhamento-pessoa-icone" />

                          <div className="sidebar-item-info">
                            <span
                              className="sidebar-item-nome"
                              title={c.usuario_email}
                            >
                              {c.usuario_email}
                            </span>
                            <span className="sidebar-item-subtexto">
                              {c.permissao === 'editar' ? 'Editar' : 'Visualizar'}
                            </span>
                          </div>

                          <button
                            type="button"
                            className="sidebar-item-acao"
                            onClick={() => setColaboradorAtividades(c)}
                            title="Ver atividades"
                            aria-label={`Ver atividades de ${c.usuario_email}`}
                          >
                            <FiEye />
                          </button>

                          <button
                            type="button"
                            className="sidebar-item-acao"
                            onClick={() => onEditarPermissao(c)}
                            title="Editar permissão"
                            aria-label={`Editar permissão de ${c.usuario_email}`}
                          >
                            <FiEdit2 />
                          </button>

                          <button
                            type="button"
                            className="sidebar-item-acao sidebar-item-acao-perigo"
                            onClick={() => onRemoverCompartilhamentoFeito(c)}
                            title="Remover compartilhamento"
                            aria-label={`Remover acesso de ${c.usuario_email}`}
                          >
                            <FiLink2 />
                          </button>
                        </li>
                      ))}

                      <li className="sidebar-compartilhamento-abrir-item">
                        <button
                          type="button"
                          className="sidebar-compartilhamento-abrir"
                          onClick={() => onSelecionarPasta(pastaId)}
                        >
                          Abrir pasta
                          <FiChevronRight />
                        </button>
                      </li>
                    </ul>
                  </details>
                </li>
              )
            })}
          </ul>
        )}
      </div>
      <AtividadesColaborador
        item={colaboradorAtividades}
        onClose={() => setColaboradorAtividades(null)}
      />
    </aside>
  )
}
