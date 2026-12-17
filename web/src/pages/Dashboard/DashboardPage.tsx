import { podeVisualizar } from '@/utils/formatosVisualizacao'
import { PesquisaAvancada, filtrosVazios, correspondeFiltros } from '@/components/features/PesquisaAvancada'
import { ProgressoUploads, type Envio } from '@/components/features/ProgressoUploads'
import { usePreferencias } from '@/hooks/usePreferencias'
import { useAtalhosTeclado } from '@/hooks/useAtalhosTeclado'
import { listarRecentes, registrarRecente, limparRecentes, listarEtiquetas, type Recente, type Etiquetas } from '@/services/produtividade'
import { LinksPasta } from '@/components/features/LinksPasta'
import { IconeTipoArquivo } from '@/components/features/IconeTipoArquivo'
import { api } from '@/services/api'
import { SelecaoMultipla } from '@/components/features/SelecaoMultipla'
import { GestaoLixeira } from '@/components/features/GestaoLixeira'
import { obterCaminhoPastas } from '@/utils/caminhoPastas'
import { DetalhesArquivo } from '@/components/features/DetalhesArquivo'
import { PainelLateral } from '@/components/ui/PainelLateral'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FiUserPlus, FiUser, FiLink2, FiMail, FiAlertTriangle, FiEdit2, FiFolder, FiFolderPlus, FiMove, FiRefreshCw, FiSave, FiShare2, FiTrash2, FiUploadCloud } from 'react-icons/fi'
import { AppLayout } from '@/components/layout/AppLayout'
import { CabecalhoArquivos } from '@/components/features/CabecalhoArquivos'
import { Sidebar } from '@/components/features/Sidebar'
import { BarraAcoes } from '@/components/features/BarraAcoes'
import { UploadZone } from '@/components/features/UploadZone'
import type { TipoFiltro } from '@/components/features/FiltrosTipo'
import { CardArquivo } from '@/components/features/CardArquivo'
import { LinhaArquivo } from '@/components/features/LinhaArquivo'
import { VisualizadorArquivo } from '@/components/features/VisualizadorArquivo'
import { ModalComentario } from '@/components/features/ModalComentario'
import { ModalFormatos } from '@/components/features/ModalFormatos'
import { ModalSeletorArquivos } from '@/components/features/ModalSeletorArquivos'
import { CardSubpasta } from '@/components/features/CardSubpasta'
import { LinhaSubpasta } from '@/components/features/LinhaSubpasta'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Spinner } from '@/components/ui/Spinner'
import { EstadoVazio } from '@/components/ui/EstadoVazio'
import { Paginacao } from '@/components/ui/Paginacao'
import { useAuth } from '@/hooks/useAuth'
import { useFavoritos } from '@/hooks/useFavoritos'
import { useToast } from '@/hooks/useToast'
import { usePaginacao } from '@/hooks/usePaginacao'
import { FiPlus } from 'react-icons/fi'
import {
  validarCampos,
  validarObrigatorio
} from '@/utils/validacao'
import {
  listarArquivos,
  listarArquivosEmPastas,
  listarPastas,
  obterConteudoPasta,
  criarPasta,
  renomearPasta,
  deletarPasta,
  deletarArquivo,
  renomearArquivo,
  favoritarArquivo,
  uploadArquivo,
  moverArquivo
} from '@/services/arquivos'
import {
  listarCompartilhadosComigo,
  listarCompartilhadosPorMim,
  compartilharPasta,
  editarPermissao,
  removerCompartilhamento
} from '@/services/compartilhamentos'
import type { Arquivo, Pasta } from '@/types/arquivo'
import type {
  CompartilhamentoFeito,
  CompartilhamentoRecebido,
  Permissao
} from '@/types/compartilhamento'
import './DashboardPage.css'

function mesmoConteudo<T extends { id: number }>(a: T[], b: T[]): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (JSON.stringify(a[i]) !== JSON.stringify(b[i])) return false
  }
  return true
}

export function DashboardPage() {
  const { usuario } = useAuth()
  const toast = useToast()
  const favoritos = useFavoritos()


const [arquivos, setArquivos] = useState<Arquivo[]>([])
const [todosArquivos, setTodosArquivos] = useState<Arquivo[]>([])
const [pastas, setPastas] = useState<Pasta[]>([])

  const [compartilhadosComigo, setCompartilhadosComigo] = useState<
    CompartilhamentoRecebido[]
  >([])
  const [compartilhadosPorMim, setCompartilhadosPorMim] = useState<
    CompartilhamentoFeito[]
  >([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)

  const [pastasAbertas, setPastasAbertas] = useState(() => {
    const salvo = localStorage.getItem('organizador:pastas-abertas')
    return salvo === null
      ? window.matchMedia('(min-width: 900px)').matches
      : salvo === 'true'
  })

  useEffect(() => {
    localStorage.setItem('organizador:pastas-abertas', String(pastasAbertas))
  }, [pastasAbertas])
  const [busca, setBusca] = useState('')
  const { preferencias, setPreferencias } = usePreferencias(usuario?.id)
  const { visualizacao, ordenacao, fileiras: fileirasPorPagina } = preferencias

  const [recentesAtivos, setRecentesAtivos] = useState(false)
  const [recentes, setRecentes] = useState<Recente[]>([])
  const [etiquetas, setEtiquetas] = useState<Etiquetas>({})
  const [filtrosAvancados, setFiltrosAvancados] = useState(filtrosVazios)
  const [pesquisaAberta, setPesquisaAberta] = useState(false)
  const [pesquisaGlobal, setPesquisaGlobal] = useState(false)
  const [envios, setEnvios] = useState<Envio[]>([])
  const [limpandoRecentes, setLimpandoRecentes] = useState(false)

  useEffect(() => {
    let ativo = true
    setRecentes([])
    setEtiquetas({})

    if (!usuario) return

    Promise.all([listarRecentes(), listarEtiquetas()]).then(([historico, tags]) => {
      if (ativo) {
        setRecentes(historico)
        setEtiquetas(tags)
      }
    }).catch(() => {
      if (ativo) toast.erro('Não foi possível carregar os recursos de produtividade.')
    })

    return () => { ativo = false }
  }, [usuario?.id])

  function atualizarEnvio(id: string, dados: Partial<Envio>) {
    setEnvios(atual => atual.map(e => e.id === id ? { ...e, ...dados } : e))
  }
  const gridArquivosRef = useRef<HTMLDivElement | null>(null)
  const [colunasGrid, setColunasGrid] = useState(4)


  const [filtro, setFiltro] = useState<TipoFiltro>('todos')
  const [modoSelecao, setModoSelecao] = useState(false)
  const [selecionados, setSelecionados] = useState<string[]>([])
  const [selecaoOcupada, setSelecaoOcupada] = useState(false)
  const [acaoMultipla, setAcaoMultipla] = useState<'excluir' | 'mover' | null>(null)
  const [pastaAtiva, setPastaAtiva] = useState<number | null>(null)
  const [pastaCompartilhadaAtiva, setPastaCompartilhadaAtiva] = useState<
    CompartilhamentoRecebido | null
  >(null)

  const [arquivoSelecionadoId, setArquivoSelecionadoId] = useState<number | null>(null)
  const [detalhesSobreFavoritos, setDetalhesSobreFavoritos] = useState(false)

  useEffect(() => {
    if (arquivoSelecionadoId === null) {
      setDetalhesSobreFavoritos(false)
    }
  }, [arquivoSelecionadoId])

  useEffect(() => {
    if (!favoritos.modalAberto && detalhesSobreFavoritos) {
      setArquivoSelecionadoId(null)
      setDetalhesSobreFavoritos(false)
    }
  }, [favoritos.modalAberto, detalhesSobreFavoritos])
  const [arquivoRenomeando, setArquivoRenomeando] = useState<Arquivo | null>(null)
  const [novoNome, setNovoNome] = useState('')
  const [arquivoDeletando, setArquivoDeletando] = useState<Arquivo | null>(null)
  const [arquivoAberto, setArquivoAberto] = useState<Arquivo | null>(null)
  const [arquivoComentando, setArquivoComentando] = useState<Arquivo | null>(null)
  const [modalFormatos, setModalFormatos] = useState(false)
  const [pastaSeletor, setPastaSeletor] = useState<Pasta | null>(null)

  const [modalNovaPasta, setModalNovaPasta] = useState(false)
  const [nomeNovaPasta, setNomeNovaPasta] = useState('')
  const [paiNovaPasta, setPaiNovaPasta] = useState<number | null>(null)
  const [criandoPasta, setCriandoPasta] = useState(false)
  const [mostrarErrosNovaPasta, setMostrarErrosNovaPasta] = useState(false)

  const [pastaRenomeando, setPastaRenomeando] = useState<Pasta | null>(null)
  const [nomePastaRenomeando, setNomePastaRenomeando] = useState('')
  const [renomeandoPasta, setRenomeandoPasta] = useState(false)
  const [mostrarErrosRenomearPasta, setMostrarErrosRenomearPasta] = useState(false)

  const [pastaDeletando, setPastaDeletando] = useState<Pasta | null>(null)
  const [deletandoPasta, setDeletandoPasta] = useState(false)

  const [arquivoMovendo, setArquivoMovendo] = useState<Arquivo | null>(null)
  const [pastaDestino, setPastaDestino] = useState<number | null>(null)
  const [movendo, setMovendo] = useState(false)

  const [pastaCompartilhando, setPastaCompartilhando] = useState<Pasta | null>(null)
  const [abaCompartilhar, setAbaCompartilhar] = useState<'email' | 'link'>('email')
  const [destinatariosCompartilhar, setDestinatariosCompartilhar] = useState<{
    id: number
    email: string
    permissao: Permissao
    erro?: string
  }[]>([{ id: 1, email: '', permissao: 'visualizar' }])
  const [compartilhando, setCompartilhando] = useState(false)

  const [editandoPermissao, setEditandoPermissao] = useState<CompartilhamentoFeito | null>(null)
  const [novaPermissao, setNovaPermissao] = useState<Permissao>('visualizar')
  const [salvandoPermissao, setSalvandoPermissao] = useState(false)

  const [removendoCompartilhamento, setRemovendoCompartilhamento] = useState<{
    tipo: 'feito' | 'recebido'
    item: CompartilhamentoFeito | CompartilhamentoRecebido
  } | null>(null)
  const [executandoRemocao, setExecutandoRemocao] = useState(false)

  const sincronizandoDashboard = useRef(false)

  const carregarTudo = useCallback(async (silencioso = false) => {
    if (!usuario || sincronizandoDashboard.current) return

    sincronizandoDashboard.current = true

    if (!silencioso) {
      setCarregando(true)
      setErro(null)
    }

    try {
      const [listaArquivosRaiz, listaArquivosPastas, listaPastas, listaComigo, listaPorMim] =
        await Promise.all([
          listarArquivos(usuario.id),
          listarArquivosEmPastas(usuario.id),
          listarPastas(usuario.id),
          listarCompartilhadosComigo(usuario.id),
          listarCompartilhadosPorMim(usuario.id)
        ])


        const raiz = listaArquivosRaiz.filter(a => a.pasta_id === null)
        const todos = [...listaArquivosPastas]

        for (const arquivo of listaArquivosRaiz) {
          if (!todos.some(a => a.id === arquivo.id)) {
            todos.push(arquivo)
          }
        }

        setArquivos(atual => (mesmoConteudo(atual, raiz) ? atual : raiz))
        setTodosArquivos(atual => (mesmoConteudo(atual, todos) ? atual : todos))
        setPastas(atual => (mesmoConteudo(atual, listaPastas) ? atual : listaPastas))


      setCompartilhadosComigo((atual) =>
        mesmoConteudo(atual, listaComigo) ? atual : listaComigo
      )
      setCompartilhadosPorMim((atual) =>
        mesmoConteudo(atual, listaPorMim) ? atual : listaPorMim
      )

      setPastaCompartilhadaAtiva(atual => {
        if (!atual) return null

        const atualizada = listaComigo.find(c =>
          c.compartilhamento_id === atual.compartilhamento_id
        )

        if (!atualizada) return atual

        return JSON.stringify(atual) === JSON.stringify(atualizada)
          ? atual
          : atualizada
      })
    } catch (err) {
      if (!silencioso) {
        console.error('Erro ao carregar dashboard:', err)
        setErro('Não foi possível carregar seus arquivos.')
      }
    } finally {
      sincronizandoDashboard.current = false

      if (!silencioso) {
        setCarregando(false)
      }
    }
  }, [usuario])

  useEffect(() => {
    void carregarTudo()
  }, [carregarTudo])

  useEffect(() => {
    const atualizar = () => {
      if (document.visibilityState === 'visible') {
        void carregarTudo(true)
      }
    }

    const intervalo = window.setInterval(atualizar, 3000)

    window.addEventListener('focus', atualizar)
    document.addEventListener('visibilitychange', atualizar)

    return () => {
      window.clearInterval(intervalo)
      window.removeEventListener('focus', atualizar)
      document.removeEventListener('visibilitychange', atualizar)
    }
  }, [carregarTudo])

  const [arquivosCompartilhados, setArquivosCompartilhados] = useState<Arquivo[]>([])
  const [subpastasCompartilhadas, setSubpastasCompartilhadas] = useState<Pasta[]>([])
  const [, setCarregandoCompartilhada] = useState(false)
  const sincronizandoConteudo = useRef(new Set<number>())

  useEffect(() => {
    if (!pastaCompartilhadaAtiva || carregando || erro) return

    const acesso = compartilhadosComigo.find(c =>
      c.compartilhamento_id === pastaCompartilhadaAtiva.compartilhamento_id
    )

    if (acesso) return

    setPastaAtiva(null)
    setPastaCompartilhadaAtiva(null)
    setArquivosCompartilhados([])
    setSubpastasCompartilhadas([])
    setArquivoSelecionadoId(null)
    setModoSelecao(false)
    setSelecionados([])
    setAcaoMultipla(null)
    setBusca('')
    setFiltro('todos')

    toast.erro('Seu acesso à pasta compartilhada foi removido.')
  }, [compartilhadosComigo, pastaCompartilhadaAtiva, carregando, erro, toast])

  useEffect(() => {
    if (!usuario) return

    let ativo = true
    let carregandoArvore = false

    async function carregarArvoreCompartilhada() {
      if (carregandoArvore || !usuario) return

      carregandoArvore = true

      const visitadas = new Set<number>()
      const encontradas = new Map<number, Pasta>()
      const fila = compartilhadosComigo.map(c => c.id)

      try {
        while (fila.length && ativo) {
          const id = fila.shift()!

          if (visitadas.has(id)) continue
          visitadas.add(id)

          const dados = await obterConteudoPasta(id, usuario.id)

          for (const pasta of dados.pastas) {
            encontradas.set(pasta.id, pasta)

            if (!visitadas.has(pasta.id)) {
              fila.push(pasta.id)
            }
          }
        }

        if (ativo) {
          const novas = Array.from(encontradas.values())

          setSubpastasCompartilhadas(atual =>
            mesmoConteudo(atual, novas) ? atual : novas
          )
        }
      } catch (erro) {
        console.error('Erro ao carregar pastas compartilhadas:', erro)
      } finally {
        carregandoArvore = false
      }
    }

    void carregarArvoreCompartilhada()

    const intervalo = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void carregarArvoreCompartilhada()
      }
    }, 5000)

    return () => {
      ativo = false
      clearInterval(intervalo)
    }
  }, [usuario, compartilhadosComigo])

  const recarregarPastaAtiva = useCallback(async (silencioso = false) => {
    if (pastaAtiva === null || !usuario) return
    if (sincronizandoConteudo.current.has(pastaAtiva)) return

    sincronizandoConteudo.current.add(pastaAtiva)

    if (!silencioso) setCarregandoCompartilhada(true)
    try {
      const dados = await obterConteudoPasta(pastaAtiva, usuario.id)
      setArquivosCompartilhados((atual) => {
        const idsOutras = new Set(
          atual.filter((a) => a.pasta_id !== pastaAtiva).map((a) => a.id)
        )
        const desta = dados.arquivos
        const combinado = [...atual.filter((a) => idsOutras.has(a.id)), ...desta]
        const idsUnicos = new Set<number>()
        const novos = combinado.filter((a) => {
          if (idsUnicos.has(a.id)) return false
          idsUnicos.add(a.id)
          return true
        })

        return mesmoConteudo(atual, novos) ? atual : novos
      })
      setSubpastasCompartilhadas(atual => {
        const idsAtualizados = new Set(dados.pastas.map(p => p.id))

        const novas = [
          ...atual.filter(p =>
            p.pasta_pai_id !== pastaAtiva && !idsAtualizados.has(p.id)
          ),
          ...dados.pastas
        ]

        return mesmoConteudo(atual, novas) ? atual : novas
      })
    } catch {
      if (!silencioso) toast.erro('Não foi possível carregar o conteúdo')
    } finally {
      sincronizandoConteudo.current.delete(pastaAtiva)

      if (!silencioso) setCarregandoCompartilhada(false)
    }
  }, [pastaAtiva, usuario, toast])

  useEffect(() => {
    void recarregarPastaAtiva()

    const atualizar = () => {
      if (document.visibilityState === 'visible') {
        void recarregarPastaAtiva(true)
      }
    }

    const intervalo = window.setInterval(atualizar, 3000)

    window.addEventListener('focus', atualizar)
    document.addEventListener('visibilitychange', atualizar)

    return () => {
      window.clearInterval(intervalo)
      window.removeEventListener('focus', atualizar)
      document.removeEventListener('visibilitychange', atualizar)
    }
  }, [recarregarPastaAtiva])

  const [ordensPersonalizadas, setOrdensPersonalizadas] = useState<Record<string, number[]>>({})
  const reordenandoRef = useRef(false)

  useEffect(() => {
    setOrdensPersonalizadas({})
    if (!usuario) return

    let ativo = true

    api.get<Record<string, number[]>>('/ordem-arquivos').then(({ data }) => {
      if (ativo) setOrdensPersonalizadas(data)
    }).catch(() => {
      if (ativo) toast.erro('Não foi possível carregar a ordem dos arquivos.')
    })

    return () => { ativo = false }
  }, [usuario?.id])

  const arquivosFiltrados = useMemo(() => {
    let lista: Arquivo[]

    if (recentesAtivos || pesquisaGlobal) {
      const unicos = new Map<number, Arquivo>()

      for (const arquivo of [...todosArquivos, ...arquivos, ...arquivosCompartilhados]) {
        if (Number(arquivo.usuario_id) === Number(usuario?.id)) {
          unicos.set(arquivo.id, arquivo)
        }
      }

      lista = recentesAtivos
        ? recentes.map(r => unicos.get(r.arquivo_id)).filter((a): a is Arquivo => !!a)
        : [...unicos.values()]
    } else if (pastaAtiva !== null) {
      lista = arquivosCompartilhados.filter((a) => a.pasta_id === pastaAtiva)
    } else {
      lista = [...arquivos]
    }

    if (filtro !== 'todos') {
      lista = lista.filter((a) => a.tipo_arquivo === filtro)
    }

    if (busca.trim()) {
      const termo = busca.trim().toLowerCase()
      lista = lista.filter((a) => a.nome_original.toLowerCase().includes(termo))
    }

    lista = lista.filter(a => correspondeFiltros(a, filtrosAvancados, etiquetas[a.id] ?? []))

    if (recentesAtivos) return lista

    if (ordenacao === 'nome-asc') return lista.sort((a, b) => a.nome_original.localeCompare(b.nome_original, 'pt-BR'))
    if (ordenacao === 'nome-desc') return lista.sort((a, b) => b.nome_original.localeCompare(a.nome_original, 'pt-BR'))
    if (ordenacao === 'data-desc') return lista.sort((a, b) => new Date(b.data_upload).getTime() - new Date(a.data_upload).getTime())
    if (ordenacao === 'data-asc') return lista.sort((a, b) => new Date(a.data_upload).getTime() - new Date(b.data_upload).getTime())
    if (ordenacao === 'tamanho-desc') return lista.sort((a, b) => Number(b.tamanho) - Number(a.tamanho))
    if (ordenacao === 'tamanho-asc') return lista.sort((a, b) => Number(a.tamanho) - Number(b.tamanho))
    if (pesquisaGlobal) return lista

    const ordem = ordensPersonalizadas[String(pastaAtiva ?? 'raiz')] ?? []
    const posicoes = new Map(ordem.map((id, indice) => [id, indice]))

    return lista.sort((a, b) =>
      (posicoes.get(a.id) ?? Number.MAX_SAFE_INTEGER) -
      (posicoes.get(b.id) ?? Number.MAX_SAFE_INTEGER)
    )
  }, [arquivos, arquivosCompartilhados, filtro, busca, pastaAtiva, ordensPersonalizadas, recentesAtivos, recentes, pesquisaGlobal, todosArquivos, usuario?.id, filtrosAvancados, etiquetas, ordenacao])

  useEffect(() => { setModoSelecao(false); setSelecionados([]) }, [pastaAtiva, busca, filtro])
  function alternarItem(chave: string) {
    if (!selecaoOcupada) setSelecionados(v => v.includes(chave) ? v.filter(k => k !== chave) : [...v, chave])
  }

  useEffect(() => {
    async function reordenar(evento: Event) {
      const { origem, destino, pastaId, antes } = (evento as CustomEvent<{
        origem: number
        destino: number
        pastaId: number | null
        antes: boolean
      }>).detail

      if (recentesAtivos || pesquisaGlobal || !usuario || modoSelecao || movendo || reordenandoRef.current || pastaCompartilhadaAtiva || pastaId !== pastaAtiva) return

      const chave = String(pastaId ?? 'raiz')
      const lista = (pastaId === null ? arquivos : arquivosCompartilhados)
        .filter(a => a.pasta_id === pastaId && Number(a.usuario_id) === Number(usuario.id))

      const ordemAnterior = ordensPersonalizadas[chave] ?? []
      const posicoes = new Map(ordemAnterior.map((id, indice) => [id, indice]))

      const ids = [...lista].sort((a, b) =>
        (posicoes.get(a.id) ?? Number.MAX_SAFE_INTEGER) -
        (posicoes.get(b.id) ?? Number.MAX_SAFE_INTEGER)
      ).map(a => a.id)

      if (!ids.includes(origem) || !ids.includes(destino) || origem === destino) return

      const novaOrdem = ids.filter(id => id !== origem)
      const indice = novaOrdem.indexOf(destino)

      novaOrdem.splice(indice + (antes ? 0 : 1), 0, origem)

      if (novaOrdem.every((id, i) => id === ids[i])) return

      reordenandoRef.current = true
      setOrdensPersonalizadas(atual => ({ ...atual, [chave]: novaOrdem }))
      setPreferencias(atual => ({ ...atual, ordenacao: 'manual' }))

      try {
        await api.put('/ordem-arquivos', {
          pasta_id: pastaId,
          ids: novaOrdem
        })
        toast.sucesso('Ordem dos arquivos atualizada.')
      } catch {
        setOrdensPersonalizadas(atual => ({ ...atual, [chave]: ordemAnterior }))
        toast.erro('Não foi possível salvar a ordem dos arquivos.')
      } finally {
        reordenandoRef.current = false
      }
    }

    window.addEventListener('organizador:reordenar-arquivo', reordenar)
    return () => window.removeEventListener('organizador:reordenar-arquivo', reordenar)
  }, [usuario, modoSelecao, movendo, pastaAtiva, pastaCompartilhadaAtiva, arquivos, arquivosCompartilhados, ordensPersonalizadas, toast, recentesAtivos, pesquisaGlobal, setPreferencias])

  const arquivoSelecionado =
    arquivosFiltrados.find(a => a.id === arquivoSelecionadoId) ??
    todosArquivos.find(a => a.id === arquivoSelecionadoId) ??
    arquivos.find(a => a.id === arquivoSelecionadoId) ??
    arquivosCompartilhados.find(a => a.id === arquivoSelecionadoId)

  useEffect(() => {
    setArquivoSelecionadoId(null)
  }, [pastaAtiva, busca, filtro])

useEffect(() => {
  if (visualizacao !== 'grid') return

  const grid = gridArquivosRef.current
  if (!grid) return

  const atualizarColunas = () => {
    const estilos = window.getComputedStyle(grid)
    const colunas = estilos.gridTemplateColumns.split(' ').filter(Boolean).length

    setColunasGrid(Math.max(1, colunas))
  }

  atualizarColunas()

  const observer = new ResizeObserver(atualizarColunas)
  observer.observe(grid)

  return () => observer.disconnect()
}, [visualizacao, carregando, erro, arquivosFiltrados.length])

const itensPorPaginaResponsivo =
  visualizacao === 'grid'
    ? colunasGrid * fileirasPorPagina
    : 8

const paginacao = usePaginacao(
  arquivosFiltrados,
  itensPorPaginaResponsivo
)

function mudarFileiras(novasFileiras: number) {
  setPreferencias(atual => ({ ...atual, fileiras: novasFileiras }))
  paginacao.resetar()
}

  useEffect(() => {
    paginacao.resetar()
  }, [busca, filtro, visualizacao, pastaAtiva])

  const contagensPorTipo = useMemo(() => {
    let lista: Arquivo[]

    if (pesquisaGlobal || recentesAtivos) {
      const unicos = new Map<number, Arquivo>()

      for (const arquivo of [...todosArquivos, ...arquivos, ...arquivosCompartilhados]) {
        if (Number(arquivo.usuario_id) === Number(usuario?.id)) {
          unicos.set(arquivo.id, arquivo)
        }
      }

      lista = recentesAtivos
        ? recentes.map(r => unicos.get(r.arquivo_id)).filter((a): a is Arquivo => !!a)
        : [...unicos.values()]
    } else {
      lista = pastaAtiva === null
        ? arquivos
        : arquivosCompartilhados.filter(a => a.pasta_id === pastaAtiva)
    }

    const contagens: Partial<Record<TipoFiltro, number>> = { todos: lista.length }

    for (const a of lista) {
      contagens[a.tipo_arquivo] = (contagens[a.tipo_arquivo] ?? 0) + 1
    }

    return contagens
  }, [arquivos, arquivosCompartilhados, todosArquivos, pastaAtiva, pesquisaGlobal, recentesAtivos, recentes, usuario?.id])

  const contagensArquivosPorPasta = useMemo(() => {
    const contagens: Record<number, number> = {}

    const todosArquivosConhecidos = [...todosArquivos, ...arquivosCompartilhados]
    const idsUnicos = new Set<number>()
    const listaUnica = todosArquivosConhecidos.filter((a) => {
      if (idsUnicos.has(a.id)) return false
      idsUnicos.add(a.id)
      return true
    })

    function contarRecursivo(pastaId: number): number {
      if (contagens[pastaId] !== undefined) return contagens[pastaId]

      const diretos = listaUnica.filter((a) => a.pasta_id === pastaId).length
      const filhas = pastas.filter((p) => p.pasta_pai_id === pastaId)
      const totalFilhas = filhas.reduce((acc, f) => acc + contarRecursivo(f.id), 0)

      contagens[pastaId] = diretos + totalFilhas
      return contagens[pastaId]
    }

    pastas.forEach((p) => contarRecursivo(p.id))
    return contagens
  }, [todosArquivos, arquivosCompartilhados, pastas])

  const subpastasDaAtiva = useMemo(() => {
    if (pastaAtiva === null || recentesAtivos || pesquisaGlobal) return []

    const dePastas = pastas.filter((p) => p.pasta_pai_id === pastaAtiva)
    const deCompartilhadas = subpastasCompartilhadas.filter(
      (p) => p.pasta_pai_id === pastaAtiva
    )

    const ids = new Set<number>()
    const unificadas = [...dePastas, ...deCompartilhadas].filter((p) => {
      if (ids.has(p.id)) return false
      ids.add(p.id)
      return true
    })

    return unificadas.sort((a, b) => a.nome.localeCompare(b.nome))
  }, [pastas, subpastasCompartilhadas, pastaAtiva, recentesAtivos, pesquisaGlobal])

  function contarItensDaPasta(pastaId: number): number {
    const arquivosDiretos = new Set(
      [...todosArquivos, ...arquivosCompartilhados]
        .filter(a => a.pasta_id === pastaId)
        .map(a => a.id)
    ).size
    const subpastasDiretas = pastas.filter((p) => p.pasta_pai_id === pastaId).length
    return arquivosDiretos + subpastasDiretas
  }

  const raizCompartilhada = useMemo<Pasta | null>(() => {
    if (!pastaCompartilhadaAtiva) return null

    return {
      id: pastaCompartilhadaAtiva.id,
      usuario_id: pastaCompartilhadaAtiva.usuario_id,
      nome: pastaCompartilhadaAtiva.nome,
      pasta_pai_id: null,
      favorito: pastaCompartilhadaAtiva.favorito,
      data_criacao: pastaCompartilhadaAtiva.data_criacao
    }
  }, [pastaCompartilhadaAtiva])

  const pastasConhecidas = useMemo(
    () => [...subpastasCompartilhadas, ...pastas],
    [pastas, subpastasCompartilhadas]
  )

  function obterCompartilhamentoDaPasta(id: number | null) {
    const visitadas = new Set<number>()
    let atual = id

    while (atual !== null && !visitadas.has(atual)) {
      visitadas.add(atual)

      const compartilhamento = compartilhadosComigo.find(c => c.id === atual)
      if (compartilhamento) return compartilhamento

      const pasta = subpastasCompartilhadas.find(p => p.id === atual)
      atual = pasta?.pasta_pai_id ?? null
    }

    return null
  }

  const pastasParaCriacao = [
    ...pastas.map(p => ({ id: p.id, nome: p.nome, compartilhada: false })),
    ...compartilhadosComigo
      .filter(c => c.permissao === 'editar')
      .map(c => ({ id: c.id, nome: c.nome, compartilhada: true })),
    ...subpastasCompartilhadas
      .filter(p => obterCompartilhamentoDaPasta(p.id)?.permissao === 'editar')
      .map(p => ({ id: p.id, nome: p.nome, compartilhada: true }))
  ].filter((p, indice, lista) => lista.findIndex(item => item.id === p.id) === indice)

  const caminhoPastas = useMemo(
    () => obterCaminhoPastas(pastaAtiva, pastasConhecidas, raizCompartilhada),
    [pastaAtiva, pastasConhecidas, raizCompartilhada]
  )

  function abrirRaiz() {
    setRecentesAtivos(false)
    setPesquisaGlobal(false)
    setArquivoSelecionadoId(null)
    setPastaAtiva(null)
    setPastaCompartilhadaAtiva(null)
  }

  function navegarPeloCaminho(id: number) {
    setRecentesAtivos(false)
    setPesquisaGlobal(false)
    setArquivoSelecionadoId(null)
    setPastaAtiva(id)
  }

  function abrirRenomear(arquivo: Arquivo) {
    setArquivoRenomeando(arquivo)
    setNovoNome(arquivo.nome_original)
    setMostrarErrosRenomearPasta(false)
  }

  async function confirmarRenomear() {
    if (!arquivoRenomeando) return
    setMostrarErrosRenomearPasta(true)
    if (!validacaoRenomearArquivo.valido) return
    const nome = novoNome.trim()
    if (nome === arquivoRenomeando.nome_original) {
      setArquivoRenomeando(null)
      return
    }

    try {
      await renomearArquivo(arquivoRenomeando.id, nome)
      setArquivos((atual) =>
        atual.map((a) => (a.id === arquivoRenomeando.id ? { ...a, nome_original: nome } : a))
      )
      setArquivosCompartilhados(atual => atual.map(a => a.id === arquivoRenomeando.id ? { ...a, nome_original: nome } : a))
      toast.sucesso('Arquivo renomeado')
    } catch {
      toast.erro('Não foi possível renomear o arquivo')
    } finally {
      setArquivoRenomeando(null)
      setNovoNome('')
    }
  }

  async function confirmarDeletar() {
    if (!arquivoDeletando) return

    try {
      await deletarArquivo(arquivoDeletando.id)
      setArquivos((atual) => atual.filter((a) => a.id !== arquivoDeletando.id))
      setArquivosCompartilhados(atual => atual.filter(a => a.id !== arquivoDeletando.id))
      setArquivoSelecionadoId(null)
      toast.sucesso('Arquivo excluído')
      await recarregarPastaAtiva()
    } catch {
      toast.erro('Não foi possível excluir o arquivo')
    } finally {
      setArquivoDeletando(null)
    }
  }

  async function handleFavoritar(arquivo: Arquivo) {
    const novoValor = arquivo.favorito === 1 || arquivo.favorito === true ? false : true

    try {
      await favoritarArquivo(arquivo.id, novoValor)
      setArquivos((atual) =>
        atual.map((a) =>
          a.id === arquivo.id ? { ...a, favorito: novoValor ? 1 : 0 } : a
        )
      )
      setArquivosCompartilhados(atual => atual.map(a => a.id === arquivo.id ? { ...a, favorito: novoValor ? 1 : 0 } : a))
      setTodosArquivos(atual => atual.map(a => a.id === arquivo.id ? { ...a, favorito: novoValor ? 1 : 0 } : a))
      toast.sucesso(novoValor ? 'Adicionado aos favoritos' : 'Removido dos favoritos')
    } catch {
      toast.erro('Não foi possível atualizar o favorito')
    }
  }

  function abrirEnvioPasta(pasta: Pasta) {
    const seletor = document.createElement('input')
    seletor.type = 'file'
    seletor.multiple = true

    seletor.onchange = () => {
      if (seletor.files?.length) {
        void handleUpload(seletor.files, pasta.id, pasta)
      }
    }

    seletor.click()
  }

  async function handleUpload(lista: FileList, destino: number | null = pastaAtiva, pasta?: Pasta) {
    if (!usuario) return

    const arquivosArray = Array.from(lista)
    const lote = arquivosArray.map(arq => ({
      id: crypto.randomUUID(),
      nome: arq.name,
      progresso: 0,
      estado: 'aguardando' as const
    }))

    setEnvios(atual => [...atual, ...lote])
    let sucessos = 0
    let falhas = 0

    for (const [indice, arq] of arquivosArray.entries()) {
      const id = lote[indice].id
      atualizarEnvio(id, { estado: 'enviando' })

      try {
        await uploadArquivo(arq, usuario.id, destino, progresso => {
          atualizarEnvio(id, {
            progresso,
            estado: progresso === 100 ? 'processando' : 'enviando'
          })
        })

        atualizarEnvio(id, { progresso: 100, estado: 'concluido' })
        sucessos++
      } catch {
        atualizarEnvio(id, { estado: 'erro' })
        falhas++
      }
    }

    if (sucessos > 0) {
      toast.sucesso(
        `${sucessos} arquivo${sucessos > 1 ? 's' : ''} enviado${sucessos > 1 ? 's' : ''}`
      )
      await carregarTudo(true)

      if (pasta && pasta.id !== pastaAtiva) {
        abrirPastaDestino(pasta)
      } else {
        await recarregarPastaAtiva()
      }
    }

    if (falhas > 0) {
      toast.erro(`${falhas} arquivo${falhas > 1 ? 's' : ''} falhou ao enviar`)
    }
  }

  function abrirModalNovaPasta(paiSugerido: number | null = null) {
    setPaiNovaPasta(paiSugerido)
    setNomeNovaPasta('')
    setMostrarErrosNovaPasta(false)
    setModalNovaPasta(true)
  }

  async function confirmarNovaPasta() {
    if (!usuario) return
    setMostrarErrosNovaPasta(true)
    if (!validacaoNovaPasta.valido) return
    const nome = nomeNovaPasta.trim()

    if (paiNovaPasta !== null && !pastasParaCriacao.some(p => p.id === paiNovaPasta)) {
      toast.erro('Você não possui permissão para criar nesta pasta.')
      return
    }

    setCriandoPasta(true)
    try {
      const novaPasta = await criarPasta(usuario.id, nome, paiNovaPasta)
      const compartilhamento = obterCompartilhamentoDaPasta(paiNovaPasta)

      if (compartilhamento) {
        setSubpastasCompartilhadas(atual => [
          ...atual.filter(p => p.id !== novaPasta.id),
          novaPasta
        ])
      } else {
        setPastas(atual => [
          ...atual.filter(p => p.id !== novaPasta.id),
          novaPasta
        ])
      }
      toast.sucesso(`Pasta "${nome}" criada`)
      setModalNovaPasta(false)
      setNomeNovaPasta('')
      setPaiNovaPasta(null)
    } catch {
      toast.erro('Não foi possível criar a pasta')
    } finally {
      setCriandoPasta(false)
    }
  }

  function abrirRenomearPasta(pasta: Pasta) {
    setPastaRenomeando(pasta)
    setNomePastaRenomeando(pasta.nome)
    setMostrarErrosRenomearPasta(false)
  }

  async function confirmarRenomearPasta() {
    if (!pastaRenomeando) return
    setMostrarErrosRenomearPasta(true)
    if (!validacaoRenomearPasta.valido) return
    const nome = nomePastaRenomeando.trim()
    if (nome === pastaRenomeando.nome) {
      setPastaRenomeando(null)
      return
    }

    setRenomeandoPasta(true)
    try {
      await renomearPasta(pastaRenomeando.id, nome)
      setPastas((atual) =>
        atual.map((p) => (p.id === pastaRenomeando.id ? { ...p, nome } : p))
      )
      toast.sucesso('Pasta renomeada')
      setPastaRenomeando(null)
    } catch {
      toast.erro('Não foi possível renomear a pasta')
    } finally {
      setRenomeandoPasta(false)
    }
  }

  function abrirDeletarPasta(pasta: Pasta) {
    setPastaDeletando(pasta)
  }

  async function confirmarDeletarPasta() {
    if (!pastaDeletando) return

    setDeletandoPasta(true)
    try {
      await deletarPasta(pastaDeletando.id)

      const idsRemovidos = new Set<number>()
      const fila = [pastaDeletando.id]
      while (fila.length > 0) {
        const atual = fila.shift()!
        idsRemovidos.add(atual)
        pastas
          .filter((p) => p.pasta_pai_id === atual)
          .forEach((p) => fila.push(p.id))
      }

      setPastas(atual => atual.filter(p => !idsRemovidos.has(p.id)))
      setArquivos(atual => atual.filter(a => a.pasta_id === null || !idsRemovidos.has(a.pasta_id)))
      setTodosArquivos(atual => atual.filter(a => a.pasta_id === null || !idsRemovidos.has(a.pasta_id)))
      setArquivosCompartilhados(atual => atual.filter(a => a.pasta_id === null || !idsRemovidos.has(a.pasta_id)))
      setSubpastasCompartilhadas(atual => atual.filter(p => !idsRemovidos.has(p.id)))

      window.dispatchEvent(new Event('lixeira:atualizar'))

      if (pastaAtiva !== null && idsRemovidos.has(pastaAtiva)) {
        setPastaAtiva(null)
      }

      toast.sucesso('Pasta excluída')
      setPastaDeletando(null)
    } catch {
      toast.erro('Não foi possível excluir a pasta')
    } finally {
      setDeletandoPasta(false)
    }
  }

  function calcularConteudoPasta(pastaId: number) {
    const ids = new Set<number>()
    const fila = [pastaId]

    while (fila.length > 0) {
      const atual = fila.shift()!

      if (ids.has(atual)) continue

      ids.add(atual)

      pastas
        .filter(p => Number(p.pasta_pai_id) === atual)
        .forEach(p => fila.push(Number(p.id)))
    }

    const arquivosCount = new Set(
      todosArquivos
        .filter(a => a.pasta_id !== null && ids.has(Number(a.pasta_id)))
        .map(a => Number(a.id))
    ).size

    return {
      subpastas: ids.size - 1,
      arquivos: arquivosCount
    }
  }

  async function recarregarCompartilhamentos() {
    if (!usuario) return
    const [listaComigo, listaPorMim] = await Promise.all([
      listarCompartilhadosComigo(usuario.id),
      listarCompartilhadosPorMim(usuario.id)
    ])
    setCompartilhadosComigo(listaComigo)
    setCompartilhadosPorMim(listaPorMim)
  }

  function abrirEditarPermissao(item: CompartilhamentoFeito) {
    setEditandoPermissao(item)
    setNovaPermissao(item.permissao)
  }

  async function confirmarEditarPermissao() {
    if (!editandoPermissao) return
    if (novaPermissao === editandoPermissao.permissao) {
      setEditandoPermissao(null)
      return
    }

    setSalvandoPermissao(true)
    try {
      await editarPermissao(
        editandoPermissao.pasta_id,
        editandoPermissao.usuario_id,
        novaPermissao
      )
      toast.sucesso('Permissão atualizada')
      setEditandoPermissao(null)
      await recarregarCompartilhamentos()
    } catch {
      toast.erro('Não foi possível atualizar a permissão')
    } finally {
      setSalvandoPermissao(false)
    }
  }

  function abrirRemoverCompartilhamentoFeito(item: CompartilhamentoFeito) {
    setRemovendoCompartilhamento({ tipo: 'feito', item })
  }

  function abrirRemoverCompartilhamentoRecebido(item: CompartilhamentoRecebido) {
    setRemovendoCompartilhamento({ tipo: 'recebido', item })
  }

  async function confirmarRemocaoCompartilhamento() {
    if (!removendoCompartilhamento) return

    setExecutandoRemocao(true)
    try {
      if (removendoCompartilhamento.tipo === 'feito') {
        const item = removendoCompartilhamento.item as CompartilhamentoFeito
        await removerCompartilhamento(item.pasta_id, item.usuario_id)
      } else {
        const item = removendoCompartilhamento.item as CompartilhamentoRecebido
        await removerCompartilhamento(item.id, usuario!.id)
        if (pastaAtiva === item.id) setPastaAtiva(null)
      }
      toast.sucesso('Compartilhamento removido')
      setRemovendoCompartilhamento(null)
      await recarregarCompartilhamentos()
    } catch {
      toast.erro('Não foi possível remover o compartilhamento')
    } finally {
      setExecutandoRemocao(false)
    }
  }

  function abrirCompartilhar(pasta: Pasta) {
    setAbaCompartilhar('email')
    setPastaCompartilhando(pasta)
    setDestinatariosCompartilhar([
      { id: 1, email: '', permissao: 'visualizar' }
    ])
  }

  async function confirmarCompartilhar() {
    if (!pastaCompartilhando || compartilhando || !validacaoCompartilhar.valido) return

    setCompartilhando(true)

    const falhas: typeof destinatariosCompartilhar = []
    let sucessos = 0

    try {
      for (const destinatario of destinatariosCompartilhar) {
        try {
          await compartilharPasta(
            pastaCompartilhando.id,
            destinatario.email.trim(),
            destinatario.permissao
          )

          sucessos++
        } catch (err) {
          const status = (err as { response?: { status?: number } })?.response?.status

          falhas.push({
            ...destinatario,
            erro: status === 404
              ? 'Nenhum usuário encontrado com este e-mail.'
              : 'Não foi possível compartilhar com este usuário.'
          })
        }
      }

      if (sucessos > 0) {
        toast.sucesso(
          sucessos === 1
            ? 'Pasta compartilhada com 1 pessoa'
            : `Pasta compartilhada com ${sucessos} pessoas`
        )
      }

      if (falhas.length > 0) {
        setDestinatariosCompartilhar(falhas)
        toast.erro(
          falhas.length === 1
            ? 'Não foi possível compartilhar com 1 destinatário'
            : `Não foi possível compartilhar com ${falhas.length} destinatários`
        )
      } else {
        setPastaCompartilhando(null)
      }

      if (sucessos > 0) {
        try {
          await recarregarCompartilhamentos()
        } catch {
          toast.erro('Compartilhamento realizado, mas não foi possível atualizar a listagem')
        }
      }
    } finally {
      setCompartilhando(false)
    }
  }
  function abrirPastaDestino(pasta: Pasta) {
    if (pasta.usuario_id === usuario?.id) {
      setPastaCompartilhadaAtiva(null)
    }

    setBusca('')
    setFiltro('todos')
    navegarPeloCaminho(pasta.id)
  }

  function abrirSeletorArquivos(pasta: Pasta) {
    setPastaSeletor(pasta)
  }

  function arquivosAdicionados(ids: number[]) {
    if (!pastaSeletor) return

    const destino = pastaSeletor.id
    const idsAdicionados = new Set(ids)

    const atualizar = (lista: Arquivo[]) =>
      lista.map(arquivo =>
        idsAdicionados.has(arquivo.id)
          ? { ...arquivo, pasta_id: destino }
          : arquivo
      )

    setArquivos(atual =>
      atual.filter(arquivo => !idsAdicionados.has(arquivo.id))
    )

    setTodosArquivos(atualizar)
    setArquivosCompartilhados(atualizar)

    abrirPastaDestino(pastaSeletor)

    void carregarTudo(true)

    if (destino === pastaAtiva) {
      void recarregarPastaAtiva()
    }
  }

  function abrirComentar(arquivo: Arquivo) {
    setArquivoComentando(arquivo)
  }

  function salvarComentarioLocal(arquivoId: number, comentario: string) {
    const atualizar = (lista: Arquivo[]) =>
      lista.map((a) => (a.id === arquivoId ? { ...a, comentario: comentario || null } : a))

    setArquivos(atualizar)
    setArquivosCompartilhados(atualizar)
  }

  function abrirMover(arquivo: Arquivo) {
    setArquivoMovendo(arquivo)
    setPastaDestino(arquivo.pasta_id)
  }

  useEffect(() => {
    function abrirMovimentacaoPasta(evento: Event) {
      if (!usuario || selecaoOcupada || movendo) return

      const { id, destino } = (evento as CustomEvent<{
        id: number
        destino?: number | null
      }>).detail

      const pasta = pastas.find(p =>
        p.id === id && Number(p.usuario_id) === Number(usuario.id)
      )

      if (!pasta) return

      if (destino !== undefined && destino !== null) {
        const pastaDestino = pastas.find(p => p.id === destino)

        if (!pastaDestino) return

        if (obterCaminhoPastas(destino, pastas).some(p => p.id === id)) {
          toast.erro('Não é possível mover uma pasta para dentro dela mesma.')
          return
        }
      }

      setArquivoMovendo(null)
      setArquivoSelecionadoId(null)
      setSelecionados([`pastas/${id}`])
      setPastaDestino(destino === undefined ? pasta.pasta_pai_id : destino)
      setAcaoMultipla('mover')
    }

    window.addEventListener('organizador:abrir-mover-pasta', abrirMovimentacaoPasta)

    return () => {
      window.removeEventListener('organizador:abrir-mover-pasta', abrirMovimentacaoPasta)
    }
  }, [usuario, pastas, selecaoOcupada, movendo, toast])

  async function confirmarAcaoMultipla() {
    if (!acaoMultipla || selecaoOcupada || !selecionados.length) return
    setSelecaoOcupada(true)
    const falhas: string[] = []
    const itens = [...selecionados]
    for (const chave of itens) {
      try {
        if (acaoMultipla === 'excluir') await api.delete(`/${chave}`)
        else await api.put(`/${chave}/mover`, { pasta_id: pastaDestino })
      } catch { falhas.push(chave) }
    }
    setSelecionados(falhas)
    setAcaoMultipla(null)
    if (itens.length > falhas.length) toast.sucesso(`${itens.length - falhas.length} itens atualizados com sucesso!`)
    if (falhas.length) toast.erro(`${falhas.length} itens não puderam ser atualizados.`)
    await carregarTudo(true)
    await recarregarPastaAtiva()
    setSelecaoOcupada(false)
  }

  const [movimentoArraste, setMovimentoArraste] = useState<{
    arquivo: Arquivo
    destino: number | null
    nomeDestino: string
  } | null>(null)

  const moverPorArraste = useCallback((id: number, origem: number | null, destino: number | null) => {
    if (!usuario || movendo || modoSelecao || origem === destino) return

    const arquivo = [...arquivos, ...todosArquivos, ...arquivosCompartilhados].find(a => a.id === id)

    if (!arquivo || Number(arquivo.usuario_id) !== Number(usuario.id) || arquivo.pasta_id !== origem) return

    const pasta = destino === null ? null : pastas.find(p => p.id === destino && Number(p.usuario_id) === Number(usuario.id))

    if (destino !== null && !pasta) return

    setMovimentoArraste({
      arquivo,
      destino,
      nomeDestino: pasta?.nome ?? 'Raiz principal'
    })
  }, [usuario, movendo, modoSelecao, arquivos, todosArquivos, arquivosCompartilhados, pastas])

  useEffect(() => {
    function receber(evento: Event) {
      const { id, origem, destino } = (evento as CustomEvent<{
        id: number
        origem: number | null
        destino: number | null
      }>).detail

      moverPorArraste(id, origem, destino)
    }

    window.addEventListener('organizador:mover-arquivo', receber)
    return () => window.removeEventListener('organizador:mover-arquivo', receber)
  }, [moverPorArraste])

  async function confirmarMovimentoArraste() {
    if (!movimentoArraste || movendo) return

    setMovendo(true)

    try {
      await moverArquivo(movimentoArraste.arquivo.id, movimentoArraste.destino)

      setArquivoSelecionadoId(null)
      setMovimentoArraste(null)

      await carregarTudo(true)
      await recarregarPastaAtiva()

      toast.sucesso('Arquivo movido com sucesso!')
    } catch {
      toast.erro('Não foi possível mover o arquivo.')
    } finally {
      setMovendo(false)
    }
  }


  async function confirmarMover() {
    if (!arquivoMovendo) return

    if (pastaDestino === arquivoMovendo.pasta_id) {
      setArquivoMovendo(null)
      return
    }

    setMovendo(true)
    try {
      await moverArquivo(arquivoMovendo.id, pastaDestino)
      setArquivos((atual) =>
        atual.map((a) => (a.id === arquivoMovendo.id ? { ...a, pasta_id: pastaDestino } : a))
      )
      setArquivosCompartilhados(atual => atual.map(a => a.id === arquivoMovendo.id ? { ...a, pasta_id: pastaDestino } : a))
      toast.sucesso('Arquivo movido')
      await recarregarPastaAtiva()
      setArquivoMovendo(null)
    } catch {
      toast.erro('Não foi possível mover o arquivo')
    } finally {
      setMovendo(false)
    }
  }

  function handleAbrirArquivo(arquivo: Arquivo) {
    if (podeVisualizar(arquivo)) {
      setArquivoAberto(arquivo)

      if (Number(arquivo.usuario_id) === Number(usuario?.id)) {
        void registrarRecente(arquivo.id).then(() => listarRecentes()).then(setRecentes).catch(() => {
          toast.erro('Não foi possível registrar o acesso ao arquivo.')
        })
      }
      return
    }
    window.open(`/uploads/${encodeURIComponent(arquivo.nome_arquivo)}`, '_blank')
  }

  function handleBaixarArquivo(arquivo: Arquivo) {
    const url = `/uploads/${encodeURIComponent(arquivo.nome_arquivo)}`
    const link = document.createElement('a')
    link.href = url
    link.download = arquivo.nome_original
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  function handleAbrirPasta(pastaId: number) {
    setPastaAtiva(pastaId)
  }

  useEffect(() => {
    const idsUnicos = new Set<number>()
    const todos = [...arquivos, ...arquivosCompartilhados, ...todosArquivos].filter((a) => {
      if (idsUnicos.has(a.id)) return false
      idsUnicos.add(a.id)
      return true
    })
    favoritos.sincronizar(todos)
  }, [arquivos, arquivosCompartilhados, todosArquivos, favoritos.sincronizar])

  useEffect(() => {
    favoritos.registrarHandlers({
      onAbrir: handleAbrirArquivo,
      onBaixar: handleBaixarArquivo,
      onAlternarFavorito: handleFavoritar
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    function selecionarFavorito(evento: Event) {
      const arquivo = (evento as CustomEvent<Arquivo>).detail

      setDetalhesSobreFavoritos(true)
      setModoSelecao(false)
      setSelecionados([])
      setArquivoSelecionadoId(arquivo.id)
    }

    window.addEventListener('organizador:selecionar-favorito', selecionarFavorito)

    return () => {
      window.removeEventListener('organizador:selecionar-favorito', selecionarFavorito)
    }
  }, [])

  const validacaoNovaPasta = useMemo(
    () => validarCampos({ nome: validarObrigatorio(nomeNovaPasta) }),
    [nomeNovaPasta]
  )

  const validacaoRenomearPasta = useMemo(
    () => validarCampos({ nome: validarObrigatorio(nomePastaRenomeando) }),
    [nomePastaRenomeando]
  )

  const validacaoRenomearArquivo = useMemo(
    () => validarCampos({ nome: validarObrigatorio(novoNome) }),
    [novoNome]
  )

  const emailsCompartilhar = destinatariosCompartilhar.map(
    item => item.email.trim().toLowerCase()
  )

  const validacaoCompartilhar = {
    valido:
      emailsCompartilhar.length > 0 &&
      emailsCompartilhar.every(email => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) &&
      new Set(emailsCompartilhar).size === emailsCompartilhar.length
  }

  function adicionarDestinatario() {
    setDestinatariosCompartilhar(atual => [
      ...atual,
      {
        id: Math.max(0, ...atual.map(item => item.id)) + 1,
        email: '',
        permissao: 'visualizar'
      }
    ])
  }

  function atualizarDestinatario(
    id: number,
    dados: Partial<{ email: string; permissao: Permissao }>
  ) {
    setDestinatariosCompartilhar(atual =>
      atual.map(item =>
        item.id === id ? { ...item, ...dados, erro: undefined } : item
      )
    )
  }

  function removerDestinatario(id: number) {
    setDestinatariosCompartilhar(atual =>
      atual.length > 1 ? atual.filter(item => item.id !== id) : atual
    )
  }
  const compartilhamentoAtual = obterCompartilhamentoDaPasta(pastaAtiva)
  const podeEditar = pastaAtiva === null ||
    pastas.some(p => p.id === pastaAtiva && Number(p.usuario_id) === Number(usuario?.id)) ||
    compartilhamentoAtual?.permissao === 'editar'

  useEffect(() => {
    paginacao.resetar()
    setModoSelecao(false)
    setSelecionados([])
    setArquivoSelecionadoId(null)
  }, [recentesAtivos, pesquisaGlobal, filtrosAvancados, ordenacao])

  useAtalhosTeclado({
    selecionar: () => {
      if (selecaoOcupada) return
      setModoSelecao(true)
      setArquivoSelecionadoId(null)
      setSelecionados([
        ...arquivosFiltrados.filter(a => a.usuario_id === usuario?.id).map(a => `arquivos/${a.id}`),
        ...subpastasDaAtiva.filter(p => p.usuario_id === usuario?.id).map(p => `pastas/${p.id}`)
      ])
    },
    excluir: () => {
      if (selecaoOcupada || movendo) return
      if (modoSelecao && selecionados.length) setAcaoMultipla('excluir')
      else if (arquivoSelecionado && podeEditar && !pastaCompartilhadaAtiva) setArquivoDeletando(arquivoSelecionado)
    },
    renomear: () => {
      if (arquivoSelecionado && podeEditar && !modoSelecao) abrirRenomear(arquivoSelecionado)
    },
    cancelar: () => {
      if (selecaoOcupada) return
      setModoSelecao(false)
      setSelecionados([])
      setArquivoSelecionadoId(null)
    },
    enviar: () => {
      if (podeEditar && !recentesAtivos && !pesquisaGlobal) document.getElementById('dashboard-upload-input')?.click()
    }
  })

  const propsComuns = {
    onFavoritar: handleFavoritar,
    onDeletar: (arquivo: Arquivo) => {
      if (pastaCompartilhadaAtiva) return
      setArquivoDeletando(arquivo)
    },
    onAbrir: handleAbrirArquivo,
    onBaixar: handleBaixarArquivo,
    onRenomear: abrirRenomear,
    onAbrirPasta: handleAbrirPasta,
    onMover: abrirMover,
    onComentar: abrirComentar,
    podeEditar
  }

  return (
    <AppLayout fundoDecorativo acoes={<GestaoLixeira onAtualizar={() => { void carregarTudo(true); void recarregarPastaAtiva() }} />}>
      <div className="dashboard-shell">
        <div id="dashboard-pastas" className="dashboard-pastas" hidden={!pastasAbertas}>
        <Sidebar
          recentesAtivos={recentesAtivos}
          onRecentes={() => {
            abrirRaiz()
            setRecentesAtivos(true)
            setPesquisaAberta(false)
            setBusca('')
            setFiltro('todos')
            setFiltrosAvancados(filtrosVazios)
            setModoSelecao(false)
            setSelecionados([])
            void listarRecentes().then(setRecentes).catch(() => toast.erro('Não foi possível carregar os arquivos recentes.'))
          }}
          onSoltarArquivo={moverPorArraste}
          pastas={pastas}
          subpastasCompartilhadas={subpastasCompartilhadas}
          pastaAtiva={pastaAtiva}
          contagensArquivos={contagensArquivosPorPasta}
          contagemRaiz={todosArquivos.filter(a => a.pasta_id === null).length}
          compartilhadosComigo={compartilhadosComigo}
          compartilhadosPorMim={compartilhadosPorMim}
          onSelecionarPasta={(id) => {
            setRecentesAtivos(false)
            setPesquisaGlobal(false)
            setPastaAtiva(id)
            setPastaCompartilhadaAtiva(null)
          }}
          onAbrirCompartilhada={(id) => {
            setRecentesAtivos(false)
            setPesquisaGlobal(false)
            const comp = obterCompartilhamentoDaPasta(id)
            setPastaAtiva(id)
            setPastaCompartilhadaAtiva(comp ?? null)
          }}
          onNovaPasta={() => abrirModalNovaPasta(pastaAtiva)}
          onEnviarArquivos={abrirEnvioPasta}
          onRenomearPasta={abrirRenomearPasta}
          onDeletarPasta={abrirDeletarPasta}
          onCompartilharPasta={abrirCompartilhar}
          onAdicionarExistentes={abrirSeletorArquivos}
          onAdicionarSubpasta={(pasta) => {
            const compartilhamento = obterCompartilhamentoDaPasta(pasta.id)
            if (compartilhamento && compartilhamento.permissao !== 'editar') return
            setRecentesAtivos(false)
            setPesquisaGlobal(false)
            setPastaCompartilhadaAtiva(compartilhamento)
            setPastaAtiva(pasta.id)
            abrirModalNovaPasta(pasta.id)
          }}
          onEditarPermissao={abrirEditarPermissao}
          onRemoverCompartilhamentoFeito={abrirRemoverCompartilhamentoFeito}
          onRemoverCompartilhamentoRecebido={abrirRemoverCompartilhamentoRecebido}
        />
        </div>
        <section className="dashboard-conteudo">
          <CabecalhoArquivos
            onInformacoes={() => setModalFormatos(true)}
            modoSelecao={modoSelecao}
            acoes={<SelecaoMultipla key={pastaAtiva ?? "raiz"} modo={modoSelecao} onModo={v => { setModoSelecao(v); setSelecionados([]); setArquivoSelecionadoId(null) }} selecionados={selecionados} onSelecionados={setSelecionados} onOcupado={setSelecaoOcupada} onExcluir={() => setAcaoMultipla('excluir')} onMover={() => { setPastaDestino(null); setAcaoMultipla('mover') }} arquivos={arquivosFiltrados.filter(a => a.usuario_id === usuario?.id)} pastas={pastaAtiva !== null ? subpastasDaAtiva.filter(p => p.usuario_id === usuario?.id) : []} destinos={pastas} onNavegar={id => { if (id === null) { setBusca(''); setFiltro('todos'); abrirRaiz() } else { const pasta = pastas.find(p => p.id === id); if (pasta) abrirPastaDestino(pasta) } }} onAtualizar={() => { void carregarTudo(true); void recarregarPastaAtiva() }} />}
            caminhoPastas={caminhoPastas}
            compartilhado={!!pastaCompartilhadaAtiva}
            onRaiz={abrirRaiz}
            onPasta={setPastaAtiva}
            onPastas={() => setPastasAbertas(v => !v)}
            pastasAbertas={pastasAbertas}
          />

          <BarraAcoes
            filtros={
              <PesquisaAvancada
              formato={filtro}
              onFormato={setFiltro}
              contagensFormatos={contagensPorTipo}
            filtros={filtrosAvancados}
            onChange={setFiltrosAvancados}
            aberto={pesquisaAberta}
            onAbrir={() => setPesquisaAberta(v => !v)}
            etiquetas={[...new Set(Object.values(etiquetas).flat())].sort()}
            ordenacao={ordenacao}
            onOrdenacao={valor => setPreferencias(atual => ({ ...atual, ordenacao: valor }))}
            global={pesquisaGlobal}
            onGlobal={valor => {
              setPesquisaGlobal(valor)
              if (valor) setRecentesAtivos(false)
            }}
          />
            }
            busca={busca}
            onBuscaChange={setBusca}
            visualizacao={visualizacao}
            onVisualizacaoChange={valor => setPreferencias(atual => ({ ...atual, visualizacao: valor }))}
          />


          

          {recentesAtivos && (
            <div className="produtividade-recentes">
              <h3>Arquivos recentes</h3>
              <Button variant="secondary" size="sm" icon={<FiTrash2 />} onClick={() => setLimpandoRecentes(true)} disabled={!recentes.length}>
                Limpar histórico
              </Button>
            </div>
          )}

          {pesquisaGlobal && <div className="produtividade-recentes"><h3>Resultados em todas as pastas</h3></div>}

          <ProgressoUploads envios={envios} onLimpar={() => setEnvios(atual => atual.filter(e => e.estado !== 'concluido' && e.estado !== 'erro'))} />

          {podeEditar && !recentesAtivos && !pesquisaGlobal && (
            <UploadZone
              onUpload={handleUpload}
              raiz={pastaAtiva === null}
              onNovaPasta={podeEditar ? () => abrirModalNovaPasta(pastaAtiva) : undefined}
            />
          )}

          {carregando ? (
            <Spinner centralizado mensagem="Carregando arquivos..." />
          ) : erro ? (
            <EstadoVazio
              icone={<FiRefreshCw />}
              titulo="Algo deu errado"
              descricao={erro}
              acao={
                <Button onClick={() => void carregarTudo()} icon={<FiRefreshCw />}>
                  Tentar novamente
                </Button>
              }
            />
          ) : arquivosFiltrados.length === 0 && subpastasDaAtiva.length === 0 ? (
            <EstadoVazio
              icone={pastaAtiva !== null ? <FiFolder /> : <FiUploadCloud />}
              titulo={
                pastaAtiva !== null
                  ? 'Pasta vazia'
                  : arquivos.length === 0
                    ? 'Nenhum arquivo ainda'
                    : 'Nada encontrado'
              }
              descricao={
                pastaAtiva !== null
                  ? 'Envie ou mova arquivos para esta pasta'
                  : arquivos.length === 0
                    ? 'Envie seu primeiro arquivo para começar'
                    : 'Tente ajustar a busca ou o filtro'
              }
              acao={
                podeEditar && !recentesAtivos && !pesquisaGlobal && !busca.trim() && filtro === 'todos' ? (
                  <div className="estado-vazio-acoes">
                    <Button
                      variant="success"
                      icon={<FiUploadCloud />}
                      onClick={() =>
                        document.getElementById('dashboard-upload-input')?.click()
                      }
                    >
                      Enviar arquivo
                    </Button>

                    {!pastaCompartilhadaAtiva && (
                      <Button
                        variant="secondary"
                        icon={<FiFolderPlus />}
                        onClick={() => abrirModalNovaPasta(pastaAtiva)}
                      >
                        {pastaAtiva === null ? 'Nova pasta' : 'Adicionar subpasta'}
                      </Button>
                    )}
                  </div>
                ) : undefined
              }
            />
          ) : (
            <>
          {visualizacao === 'grid' ? (
            <div className="grid-arquivos" ref={gridArquivosRef}>


                {pastaAtiva !== null &&
                  subpastasDaAtiva.map(subpasta => (
                    <CardSubpasta
                      key={`pasta-${subpasta.id}`}
                      pasta={subpasta}
                      selecao={modoSelecao && subpasta.usuario_id === usuario?.id ? { marcado: selecionados.includes(`pastas/${subpasta.id}`), ocupado: selecaoOcupada, alternar: () => alternarItem(`pastas/${subpasta.id}`) } : undefined}
                      nomePastaPai={caminhoPastas.find(p => p.id === subpasta.pasta_pai_id)?.nome}
                      contagemArquivos={contarItensDaPasta(subpasta.id)}
                      onAbrir={p => setPastaAtiva(p.id)}
                      onAdicionarExistentes={podeEditar ? abrirSeletorArquivos : undefined}
                      onAdicionarSubpasta={subpasta.usuario_id === usuario?.id ? (pasta) => {
                        setPastaCompartilhadaAtiva(null)
                        setPastaAtiva(pasta.id)
                        abrirModalNovaPasta(pasta.id)
                      } : undefined}
                      onCompartilhar={subpasta.usuario_id === usuario?.id ? abrirCompartilhar : undefined}
                      onEnviarArquivos={podeEditar ? abrirEnvioPasta : undefined}
                      onEditar={podeEditar ? abrirRenomearPasta : undefined}
                      onExcluir={!pastaCompartilhadaAtiva && podeEditar ? abrirDeletarPasta : undefined}
                    />
                  ))}



                  {paginacao.itensPaginados.map((a) => (
                    <CardArquivo
                      key={a.id}
                      arquivo={a}
                      etiquetas={etiquetas[a.id] ?? []}
                      selecao={modoSelecao && a.usuario_id === usuario?.id ? { marcado: selecionados.includes(`arquivos/${a.id}`), ocupado: selecaoOcupada, alternar: () => alternarItem(`arquivos/${a.id}`) } : undefined}
                      selecionado={arquivoSelecionadoId === a.id}
                      onSelecionar={arquivo => setArquivoSelecionadoId(arquivo.id)}
                      onFavoritar={handleFavoritar}
                      onAbrir={handleAbrirArquivo}
                    />
                  ))}
                </div>
              ) : (
                <div className="lista-arquivos">
                  {pastaAtiva !== null &&
                    subpastasDaAtiva.map((subpasta) => (
                      <LinhaSubpasta
                      key={`pasta-${subpasta.id}`}
                      pasta={subpasta}
                      selecao={modoSelecao && subpasta.usuario_id === usuario?.id ? { marcado: selecionados.includes(`pastas/${subpasta.id}`), ocupado: selecaoOcupada, alternar: () => alternarItem(`pastas/${subpasta.id}`) } : undefined}
                      nomePastaPai={caminhoPastas.find(p => p.id === subpasta.pasta_pai_id)?.nome}
                      contagemArquivos={contarItensDaPasta(subpasta.id)}
                      onAbrir={p => setPastaAtiva(p.id)}
                      onAdicionarExistentes={podeEditar ? abrirSeletorArquivos : undefined}
                      onAdicionarSubpasta={subpasta.usuario_id === usuario?.id ? (pasta) => {
                        setPastaCompartilhadaAtiva(null)
                        setPastaAtiva(pasta.id)
                        abrirModalNovaPasta(pasta.id)
                      } : undefined}
                      onCompartilhar={subpasta.usuario_id === usuario?.id ? abrirCompartilhar : undefined}
                      onEnviarArquivos={podeEditar ? abrirEnvioPasta : undefined}
                      onEditar={podeEditar ? abrirRenomearPasta : undefined}
                      onExcluir={!pastaCompartilhadaAtiva && podeEditar ? abrirDeletarPasta : undefined}
                    />
                    ))}

                  {paginacao.itensPaginados.map((a) => (
                    <LinhaArquivo
                      key={a.id}
                      arquivo={a}
                      etiquetas={etiquetas[a.id] ?? []}
                      selecao={modoSelecao && a.usuario_id === usuario?.id ? { marcado: selecionados.includes(`arquivos/${a.id}`), ocupado: selecaoOcupada, alternar: () => alternarItem(`arquivos/${a.id}`) } : undefined}
                      selecionado={arquivoSelecionadoId === a.id}
                      onSelecionar={arquivo => setArquivoSelecionadoId(arquivo.id)}
                      onFavoritar={handleFavoritar}
                      onAbrir={handleAbrirArquivo}
                    />
                  ))}
                </div>
              )}

          <Paginacao
            paginaAtual={paginacao.paginaAtual}
            totalPaginas={paginacao.totalPaginas}
            totalItens={paginacao.totalItens}
            itensPorPagina={paginacao.itensPorPagina}
            onMudarPagina={paginacao.mudarPagina}
            fileiras={fileirasPorPagina}
            onMudarFileiras={visualizacao === 'grid' ? mudarFileiras : undefined}
          />

            </>
          )}
        </section>
        {arquivoSelecionado && (
          detalhesSobreFavoritos ? (
            <Modal
              open={true}
              variant="sidebar"
              title="Detalhes do arquivo"
              onClose={() => {
                setArquivoSelecionadoId(null)
                setDetalhesSobreFavoritos(false)
              }}
            >
              <DetalhesArquivo
              etiquetas={arquivoSelecionado ? etiquetas[arquivoSelecionado.id] ?? [] : []}
              onEtiquetas={arquivoSelecionado && Number(arquivoSelecionado.usuario_id) === Number(usuario?.id) ? valores => {
                setEtiquetas(atual => ({ ...atual, [arquivoSelecionado.id]: valores }))
              } : undefined}
              {...propsComuns}
              arquivo={arquivoSelecionado}
              onAtualizar={() => { void carregarTudo(true); void recarregarPastaAtiva() }}
              caminhoPastas={obterCaminhoPastas(
                arquivoSelecionado.pasta_id,
                pastasConhecidas,
                raizCompartilhada
              )}
              compartilhado={!!pastaCompartilhadaAtiva}
              onAbrirRaiz={abrirRaiz}
              onAbrirPasta={navegarPeloCaminho}
            />
            </Modal>
          ) : (
          <PainelLateral titulo="Detalhes do arquivo" onFechar={() => setArquivoSelecionadoId(null)}>
            <DetalhesArquivo
              etiquetas={arquivoSelecionado ? etiquetas[arquivoSelecionado.id] ?? [] : []}
              onEtiquetas={arquivoSelecionado && Number(arquivoSelecionado.usuario_id) === Number(usuario?.id) ? valores => {
                setEtiquetas(atual => ({ ...atual, [arquivoSelecionado.id]: valores }))
              } : undefined}
              {...propsComuns}
              arquivo={arquivoSelecionado}
              onAtualizar={() => { void carregarTudo(true); void recarregarPastaAtiva() }}
              caminhoPastas={obterCaminhoPastas(
                arquivoSelecionado.pasta_id,
                pastasConhecidas,
                raizCompartilhada
              )}
              compartilhado={!!pastaCompartilhadaAtiva}
              onAbrirRaiz={abrirRaiz}
              onAbrirPasta={navegarPeloCaminho}
            />
          </PainelLateral>
          )
        )}
      </div>

      <Modal
        open={modalNovaPasta}
        onClose={() => setModalNovaPasta(false)}
        title="Nova pasta"
        icon={<FiFolderPlus />}
        size="sm"
footer={
  <>
    <Button
      variant="secondary"
      onClick={() => setModalNovaPasta(false)}
      disabled={criandoPasta}
    >
      Cancelar
    </Button>
    <Button
      onClick={confirmarNovaPasta}
      loading={criandoPasta}
      loadingText="Criando..."
      disabled={!validacaoNovaPasta.valido}
    >
      <FiPlus />
      Criar
    </Button>
  </>
}
      >
        <div className="modal-form">
          <Input
            label="Nome da pasta"
            placeholder="Ex: Documentos"
            value={nomeNovaPasta}
            onChange={(e) => setNomeNovaPasta(e.target.value)}
            error={mostrarErrosNovaPasta ? validacaoNovaPasta.erros.nome : undefined}
            autoFocus
          />

          <div className="modal-form-grupo">
            <label className="modal-form-label">Criar dentro de</label>
            <select
              className="modal-form-select"
              value={paiNovaPasta ?? ''}
              onChange={(e) =>
                setPaiNovaPasta(e.target.value ? Number(e.target.value) : null)
              }
            >
              <option value="">Raiz (sem pasta pai)</option>
              {pastasParaCriacao.filter(p => !p.compartilhada).map(p => (
                <option key={p.id} value={p.id}>{p.nome}</option>
              ))}
              {pastasParaCriacao.some(p => p.compartilhada) && (
                <optgroup label="Compartilhadas comigo">
                  {pastasParaCriacao.filter(p => p.compartilhada).map(p => (
                    <option key={p.id} value={p.id}>{p.nome}</option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>
        </div>
      </Modal>

      <Modal
        open={!!arquivoRenomeando}
        onClose={() => setArquivoRenomeando(null)}
        title="Renomear arquivo"
        icon={<FiEdit2 />}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setArquivoRenomeando(null)}>
              Cancelar
            </Button>
            <Button onClick={confirmarRenomear} disabled={!validacaoRenomearArquivo.valido}>
              <FiSave />
              Salvar
            </Button>
          </>
        }
      >
        <Input
          label="Novo nome"
          value={novoNome}
          onChange={(e) => setNovoNome(e.target.value)}
          error={mostrarErrosRenomearPasta ? validacaoRenomearArquivo.erros.nome : undefined}
          autoFocus
        />
      </Modal>

      <Modal
        open={!!arquivoDeletando || acaoMultipla === 'excluir'}
        onClose={() => { if (!selecaoOcupada) { setArquivoDeletando(null); setAcaoMultipla(null) } }}
        title={acaoMultipla === 'excluir' ? 'Excluir itens' : 'Excluir arquivo'}
        icon={<FiTrash2 />}
        size="sm"
        footer={
          <>
            <Button variant="secondary" disabled={selecaoOcupada} onClick={() => { setArquivoDeletando(null); setAcaoMultipla(null) }}>
              Cancelar
            </Button>
            <Button variant="danger" loading={selecaoOcupada} onClick={acaoMultipla === 'excluir' ? confirmarAcaoMultipla : confirmarDeletar}>
              <FiTrash2 />
              Excluir
            </Button>
          </>
        }
      >
        {acaoMultipla === 'excluir' ? <div className="modal-form">
  <p>Tem certeza que deseja enviar <strong>{selecionados.length} itens</strong> à lixeira?</p>
  <div className="modal-itens-selecionados">
  {selecionados.map(chave => {
    const [tipo, id] = chave.split('/')
    const pasta = tipo === 'pastas' ? pastasConhecidas.find(p => p.id === Number(id)) : undefined
    const arquivo = tipo === 'arquivos' ? arquivosFiltrados.find(a => a.id === Number(id)) : undefined
    const nome = pasta?.nome ?? arquivo?.nome_original
    if (!nome) return null
    return (
      <div className="modal-item-selecionado" key={chave}>
        {pasta ? (
          <span className="modal-item-pasta"><FiFolder /></span>
        ) : (
          <IconeTipoArquivo nome={nome} />
        )}
        <div className="modal-item-identidade">
          <strong>{nome}</strong>
          <small>{pasta ? 'Pasta' : 'Arquivo'}</small>
        </div>
      </div>
    )
  })}
</div>
  <div className="gestao-informativo">
    <FiAlertTriangle />
    <span>Os itens e o conteúdo das pastas selecionadas poderão ser recuperados pela lixeira durante 30 dias.</span>
  </div>
</div> : <p>
          Tem certeza que deseja excluir <strong>{arquivoDeletando?.nome_original}</strong>?
          O arquivo poderá ser restaurado pela lixeira.
        </p>}
      </Modal>


      <Modal
        open={!!pastaRenomeando}
        onClose={() => setPastaRenomeando(null)}
        title="Renomear pasta"
        icon={<FiEdit2 />}
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setPastaRenomeando(null)}
              disabled={renomeandoPasta}
            >
              Cancelar
            </Button>
            <Button
              onClick={confirmarRenomearPasta}
              loading={renomeandoPasta}
              loadingText="Salvando..."
              disabled={!validacaoRenomearPasta.valido}
            >
              <FiSave />
              Salvar
            </Button>
          </>
        }
      >
        <Input
          label="Novo nome"
          value={nomePastaRenomeando}
          onChange={(e) => setNomePastaRenomeando(e.target.value)}
          error={mostrarErrosRenomearPasta ? validacaoRenomearPasta.erros.nome : undefined}
          autoFocus
        />
      </Modal>

      <Modal
        open={!!pastaDeletando}
        onClose={() => setPastaDeletando(null)}
        title="Excluir pasta"
        icon={<FiAlertTriangle />}
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setPastaDeletando(null)}
              disabled={deletandoPasta}
            >
              Cancelar
            </Button>
            <Button
              variant="danger"
              onClick={confirmarDeletarPasta}
              loading={deletandoPasta}
              loadingText="Excluindo..."
            >
              <FiTrash2 />
              Excluir tudo
            </Button>
          </>
        }
      >
        {pastaDeletando && (
          <div className="pasta-deletar-aviso">
            <p>
              Você está prestes a excluir <strong>{pastaDeletando.nome}</strong>.
            </p>
            {(() => {
              const info = calcularConteudoPasta(pastaDeletando.id)
              if (info.subpastas === 0 && info.arquivos === 0) {
                return <p className="pasta-deletar-detalhe">Esta pasta está vazia.</p>
              }
              return (
                <div className="pasta-deletar-detalhe pasta-deletar-perigo">
                  <strong>Os itens serão enviados à lixeira.</strong>
                  <ul>
                    {info.arquivos > 0 && (
                      <li>
                        <strong>{info.arquivos}</strong>{' '}
                        {info.arquivos === 1 ? 'arquivo será excluído' : 'arquivos serão excluídos'}
                      </li>
                    )}
                    {info.subpastas > 0 && (
                      <li>
                        <strong>{info.subpastas}</strong>{' '}
                        {info.subpastas === 1 ? 'subpasta será excluída' : 'subpastas serão excluídas'}
                      </li>
                    )}
                  </ul>
                </div>
              )
            })()}
          </div>
        )}
      </Modal>


      <Modal
        open={!!arquivoMovendo || acaoMultipla === 'mover'}
        onClose={() => { if (!movendo && !selecaoOcupada) { setArquivoMovendo(null); setAcaoMultipla(null) } }}
        title={acaoMultipla === 'mover' ? 'Mover itens' : 'Mover arquivo'}
        icon={<FiMove />}
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => { setArquivoMovendo(null); setAcaoMultipla(null) }}
              disabled={movendo || selecaoOcupada}
            >
              Cancelar
            </Button>
            
            <Button onClick={acaoMultipla === 'mover' ? confirmarAcaoMultipla : confirmarMover} loading={movendo || selecaoOcupada} loadingText="Movendo...">
              <FiMove />
              Mover
            </Button>
          </>
        }
      >
        <div className="modal-form">
          <p className="modal-form-descricao">
            Escolha o destino para <strong>{acaoMultipla === 'mover' ? `${selecionados.length} itens` : arquivoMovendo?.nome_original}</strong>:
          </p>
{acaoMultipla === 'mover' && (<div className="modal-itens-selecionados">
  {selecionados.map(chave => {
    const [tipo, id] = chave.split('/')
    const pasta = tipo === 'pastas' ? pastasConhecidas.find(p => p.id === Number(id)) : undefined
    const arquivo = tipo === 'arquivos' ? arquivosFiltrados.find(a => a.id === Number(id)) : undefined
    const nome = pasta?.nome ?? arquivo?.nome_original
    if (!nome) return null
    return (
      <div className="modal-item-selecionado" key={chave}>
        {pasta ? (
          <span className="modal-item-pasta"><FiFolder /></span>
        ) : (
          <IconeTipoArquivo nome={nome} />
        )}
        <div className="modal-item-identidade">
          <strong>{nome}</strong>
          <small>{pasta ? 'Pasta' : 'Arquivo'}</small>
        </div>
      </div>
    )
  })}
</div>)}

          <div className="modal-form-grupo">
            <label className="modal-form-label">Pasta destino</label>
            <select
              className="modal-form-select"
              disabled={movendo || selecaoOcupada}
              value={pastaDestino ?? ''}
              onChange={(e) =>
                setPastaDestino(e.target.value ? Number(e.target.value) : null)
              }
            >
              <option value="">Raiz (sem pasta)</option>
              {pastas.filter(p => acaoMultipla !== 'mover' || !obterCaminhoPastas(p.id, pastas).some(ancestral => selecionados.includes(`pastas/${ancestral.id}`))).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                </option>
              ))}
            </select>
          </div>
        </div>
      </Modal>


      <Modal
        open={!!pastaCompartilhando}
        onClose={() => { if (!compartilhando) setPastaCompartilhando(null) }}
        title="Compartilhar pasta"
        icon={<FiShare2 />}
        size="md"
        footer={abaCompartilhar === "link" ? undefined : 
          <>
            <Button
              variant="secondary"
              onClick={() => setPastaCompartilhando(null)}
              disabled={compartilhando}
            >
              Cancelar
            </Button>
            <Button
              onClick={confirmarCompartilhar}
              loading={compartilhando}
              loadingText="Compartilhando..."
              disabled={!validacaoCompartilhar.valido}
            >
            <FiShare2 className="sidebar-secao-icon" />
              Compartilhar
            </Button>
          </>
        }
      >
        <div className="pasta-compartilhar-abas" role="group" aria-label="Forma de compartilhamento">
  <button
    type="button"
    className={abaCompartilhar === 'email' ? 'ativo' : ''}
    aria-pressed={abaCompartilhar === 'email'}
    disabled={compartilhando} onClick={() => setAbaCompartilhar('email')}
  >
    <FiMail aria-hidden style={{ flexShrink: 0, fontSize: '1rem' }} />
    Por e-mail
  </button>
  <button
    type="button"
    className={abaCompartilhar === 'link' ? 'ativo' : ''}
    aria-pressed={abaCompartilhar === 'link'}
    disabled={compartilhando} onClick={() => setAbaCompartilhar('link')}
  >
    <FiLink2 aria-hidden style={{ flexShrink: 0, fontSize: '1rem' }} />
    Por link
  </button>
</div>
        {abaCompartilhar === 'link' && pastaCompartilhando ? (
          <LinksPasta
            key={pastaCompartilhando.id}
            pastaId={pastaCompartilhando.id}
            nome={pastas.find(p => p.id === pastaCompartilhando.id)?.nome ?? pastaCompartilhando.nome}
            caminho={(() => {
              const atual = pastas.find(p => p.id === pastaCompartilhando.id) ?? pastaCompartilhando
              const nomes: string[] = [atual.nome]
              const visitadas = new Set<number>([atual.id])
              let pai = atual.pasta_pai_id

              while (pai !== null && pai !== undefined && !visitadas.has(pai)) {
                const ancestral = pastas.find(p => p.id === pai)
                if (!ancestral) return undefined

                visitadas.add(ancestral.id)
                nomes.unshift(ancestral.nome)
                pai = ancestral.pasta_pai_id
              }

              return ['Raiz principal', ...nomes].join(' / ')
            })()}
          />
        ) : (
          <div className="compartilhar-email-form">
  <div className="compartilhar-email-pasta">
    <div className="compartilhar-email-pasta-icone">
      <FiFolder />
    </div>
    <div className="compartilhar-email-pasta-info">
      <small>Pasta selecionada</small>
      <strong>{pastaCompartilhando?.nome}</strong>
      <span>
        {pastaCompartilhando
          ? ['Raiz principal', ...obterCaminhoPastas(pastaCompartilhando.id, pastas).map(p => p.nome)].join(' / ')
          : 'Raiz principal'}
      </span>
    </div>
  </div>

  <div className="compartilhar-email-cabecalho">
    <strong>Destinatários</strong>
    <span>
      {destinatariosCompartilhar.length}{' '}
      {destinatariosCompartilhar.length === 1 ? 'pessoa' : 'pessoas'}
    </span>
  </div>

  <div className="compartilhar-email-lista">
    {destinatariosCompartilhar.map((destinatario, indice) => {
      const email = destinatario.email.trim().toLowerCase()
      const duplicado = email !== '' &&
        emailsCompartilhar.filter(item => item === email).length > 1

      const erroEmail = duplicado
        ? 'Este e-mail já foi adicionado.'
        : destinatario.erro ||
          (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
            ? 'Informe um e-mail válido.'
            : undefined)

      return (
        <div className="compartilhar-email-destinatario" key={destinatario.id}>
          <div className="compartilhar-email-destinatario-topo">
            <FiUser />
            <strong>Destinatário {indice + 1}</strong>

            {destinatariosCompartilhar.length > 1 && (
              <button
                type="button"
                className="compartilhar-email-remover"
                title="Remover destinatário"
                aria-label={`Remover destinatário ${indice + 1}`}
                disabled={compartilhando}
                onClick={() => removerDestinatario(destinatario.id)}
              >
                <FiTrash2 />
              </button>
            )}
          </div>

          <Input
            label="E-mail do usuário"
            type="email"
            placeholder="usuario@email.com"
            value={destinatario.email}
            disabled={compartilhando}
            error={erroEmail || undefined}
            onChange={e => atualizarDestinatario(destinatario.id, {
              email: e.target.value
            })}
          />

          <div className="modal-form-grupo">
            <label
              className="modal-form-label"
              htmlFor={`permissao-destinatario-${destinatario.id}`}
            >
              Permissão
            </label>
            <select
              id={`permissao-destinatario-${destinatario.id}`}
              className="modal-form-select"
              value={destinatario.permissao}
              disabled={compartilhando}
              onChange={e => atualizarDestinatario(destinatario.id, {
                permissao: e.target.value as Permissao
              })}
            >
              <option value="visualizar">Visualizar (apenas ver)</option>
              <option value="editar">Editar conteúdo</option>
            </select>
          </div>
        </div>
      )
    })}
  </div>

  <button
    type="button"
    className="compartilhar-email-adicionar"
    disabled={compartilhando}
    onClick={adicionarDestinatario}
  >
    <FiUserPlus />
    Adicionar destinatário
  </button>
</div>
      )}</Modal>



<Modal
  open={!!editandoPermissao}
  onClose={() => setEditandoPermissao(null)}
  title="Editar permissão"
  icon={<FiEdit2 />}
  size="sm"
  footer={
    <>
      <Button
        variant="secondary"
        onClick={() => setEditandoPermissao(null)}
        disabled={salvandoPermissao}
      >
        Cancelar
      </Button>
      <Button
        onClick={confirmarEditarPermissao}
        loading={salvandoPermissao}
        loadingText="Salvando..."
      >
        <FiSave />
        Salvar
      </Button>
    </>
  }
>

        {editandoPermissao && (
          <div className="modal-form">
            <p className="modal-form-descricao">
              Pasta <strong>{editandoPermissao.pasta_nome}</strong> compartilhada com{' '}
              <strong>{editandoPermissao.usuario_email}</strong>
            </p>
            <div className="modal-form-grupo">
              <label className="modal-form-label">Permissão</label>
              <select
                className="modal-form-select"
                value={novaPermissao}
                onChange={(e) => setNovaPermissao(e.target.value as Permissao)}
              >
                <option value="visualizar">Visualizar (apenas ver)</option>
                <option value="editar">Editar (ver, mover, renomear)</option>
              </select>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={!!removendoCompartilhamento}
        onClose={() => setRemovendoCompartilhamento(null)}
        title={
          removendoCompartilhamento?.tipo === 'feito'
            ? 'Remover compartilhamento'
            : 'Remover da minha lista'
        }
        icon={<FiAlertTriangle />}
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setRemovendoCompartilhamento(null)}
              disabled={executandoRemocao}
            >
              Cancelar
            </Button>
            <Button
              variant="danger"
              onClick={confirmarRemocaoCompartilhamento}
              loading={executandoRemocao}
              loadingText="Removendo..."
            >
              <FiTrash2 />
              Remover
            </Button>
          </>
        }
      >
        {removendoCompartilhamento?.tipo === 'feito' && (
          <p>
            Remover o acesso de{' '}
            <strong>
              {(removendoCompartilhamento.item as CompartilhamentoFeito).usuario_email}
            </strong>{' '}
            à pasta{' '}
            <strong>
              {(removendoCompartilhamento.item as CompartilhamentoFeito).pasta_nome}
            </strong>
            ? A pasta continua existindo pra você.
          </p>
        )}
        {removendoCompartilhamento?.tipo === 'recebido' && (
          <p>
            Remover{' '}
            <strong>
              {(removendoCompartilhamento.item as CompartilhamentoRecebido).nome}
            </strong>{' '}
            da sua lista? Você perderá acesso até ser compartilhada novamente.
          </p>
        )}
      </Modal>

      <ModalFormatos aberto={modalFormatos} onFechar={() => setModalFormatos(false)} />


      <ModalSeletorArquivos
        aberto={pastaSeletor !== null}
        onFechar={() => setPastaSeletor(null)}
        pastaDestinoId={pastaSeletor?.id ?? null}
        arquivosDisponiveis={todosArquivos}
        pastas={[
          ...pastas,
          ...compartilhadosComigo.map(c => ({
            id: c.id,
            usuario_id: c.usuario_id,
            nome: c.nome,
            pasta_pai_id: null,
            favorito: c.favorito,
            data_criacao: c.data_criacao
          })),
          ...subpastasCompartilhadas,
          ...(pastaSeletor ? [pastaSeletor] : [])
        ].filter((p, indice, lista) =>
          lista.findIndex(item => item.id === p.id) === indice
        )}
        onAdicionados={arquivosAdicionados}
      />

      <ModalComentario
        arquivo={arquivoComentando}
        onFechar={() => setArquivoComentando(null)}
        onSalvo={salvarComentarioLocal}
      />

      <VisualizadorArquivo
        arquivo={arquivoAberto}
        onClose={() => setArquivoAberto(null)}
        onBaixar={handleBaixarArquivo}
      />
          <Modal
        open={movimentoArraste !== null}
        title="Mover arquivo"
        icon={<FiMove />}
        size="sm"
        onClose={() => {
          if (!movendo) setMovimentoArraste(null)
        }}
        footer={
          <>
            <Button
              variant="secondary"
              disabled={movendo}
              onClick={() => setMovimentoArraste(null)}
            >
              Cancelar
            </Button>
            <Button
              icon={<FiMove />}
              loading={movendo}
              disabled={movendo}
              onClick={() => void confirmarMovimentoArraste()}
            >
              Confirmar movimentação
            </Button>
          </>
        }
      >
        {movimentoArraste && (
          <p className="modal-form-descricao">
            Deseja mover o arquivo <strong>{movimentoArraste.arquivo.nome_original}</strong> para a pasta <strong>{movimentoArraste.nomeDestino}</strong>?
          </p>
        )}
      </Modal>

          <Modal
        open={limpandoRecentes}
        title="Limpar histórico"
        icon={<FiTrash2 />}
        size="sm"
        onClose={() => setLimpandoRecentes(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setLimpandoRecentes(false)}>Cancelar</Button>
            <Button variant="danger" onClick={async () => {
              try {
                await limparRecentes()
                setRecentes([])
                setLimpandoRecentes(false)
                toast.sucesso('Histórico de arquivos recentes limpo.')
              } catch {
                toast.erro('Não foi possível limpar o histórico.')
              }
            }}>Limpar histórico</Button>
          </>
        }
      >
        <p className="modal-form-descricao">Deseja limpar o histórico de arquivos recentes? Seus arquivos não serão excluídos.</p>
      </Modal>
    </AppLayout>
  )
}
