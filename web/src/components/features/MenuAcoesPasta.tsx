import { FiLink2 } from 'react-icons/fi'
import { createPortal } from 'react-dom'
import { FiMove } from 'react-icons/fi'
import { FiBookmark, FiSliders } from 'react-icons/fi'
import { usePersonalizacao, pastaPadrao } from '@/hooks/usePersonalizacao'
import { ModalPersonalizarPasta } from './Personalizacao'
import { useEffect, useRef, useState } from 'react'
import {
  FiCopy,
  FiDownload,
  FiEdit2,
  FiFolderPlus,
  FiMoreVertical,
  FiShare2,
  FiUploadCloud,
  FiTrash2
} from 'react-icons/fi'
import { baixarZip } from '@/services/download'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import type { Pasta } from '@/types/arquivo'
import './MenuAcoesPasta.css'

interface MenuAcoesPastaProps {
  podePersonalizar?: boolean
  compartilhada?: boolean
  onDesvincular?: () => void
  pasta: Pasta
  onEnviarArquivos?: (pasta: Pasta) => void
  onEditar?: (pasta: Pasta) => void
  onExcluir?: (pasta: Pasta) => void
  onAdicionarExistentes?: (pasta: Pasta) => void
  onAdicionarSubpasta?: (pasta: Pasta) => void
  onCompartilhar?: (pasta: Pasta) => void
  compacto?: boolean
}

export function MenuAcoesPasta({
  podePersonalizar = false,
  compartilhada = false,
  onDesvincular,
  pasta,
  onEnviarArquivos,
  onEditar,
  onExcluir,
  onAdicionarExistentes,
  onAdicionarSubpasta,
  onCompartilhar,
  compacto = false
}: MenuAcoesPastaProps) {
  const [aberto, setAberto] = useState(false)
  const [baixando, setBaixando] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const botaoRef = useRef<HTMLButtonElement>(null)
  const opcoesRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!aberto) return

    function posicionar() {
      const botao = botaoRef.current
      const opcoes = opcoesRef.current

      if (!botao || !opcoes) return

      const ancora = botao.getBoundingClientRect()
      const margem = 12
      const largura = Math.min(230, window.innerWidth - margem * 2)
      const abaixo = window.innerHeight - ancora.bottom - margem - 6
      const acima = ancora.top - margem - 6

      opcoes.style.width = `${largura}px`

      const abrirAcima = opcoes.scrollHeight > abaixo && acima > abaixo
      const disponivel = Math.max(0, abrirAcima ? acima : abaixo)

      opcoes.style.maxHeight = `${disponivel}px`
      opcoes.style.left = `${Math.max(margem, Math.min(ancora.right - largura, window.innerWidth - largura - margem))}px`
      opcoes.style.top = `${abrirAcima ? Math.max(margem, ancora.top - opcoes.offsetHeight - 6) : ancora.bottom + 6}px`
      opcoes.style.visibility = 'visible'
    }

    posicionar()

    function fecharAoRolar(evento: Event) {
      if (evento.target instanceof Node && opcoesRef.current?.contains(evento.target)) return
      setAberto(false)
    }

    window.addEventListener('resize', posicionar)
    window.addEventListener('scroll', fecharAoRolar, true)

    return () => {
      window.removeEventListener('resize', posicionar)
      window.removeEventListener('scroll', fecharAoRolar, true)
    }
  }, [aberto])
  const toast = useToast()
  const { usuario } = useAuth()
  const { dados, pronto, salvarPasta } = usePersonalizacao()
  const [personalizando, setPersonalizando] = useState(false)
  const [fixando, setFixando] = useState(false)
  const config = dados.pastas[pasta.id] ?? pastaPadrao
  const propria = pronto && Number(usuario?.id) === Number(pasta.usuario_id)

  async function alternarFixacao() {
    if (fixando) return
    setFixando(true)

    try {
      await salvarPasta(pasta.id, { ...config, fixada: !config.fixada })
      toast.sucesso(config.fixada ? 'Pasta desafixada.' : 'Pasta fixada.')
    } catch {
      toast.erro('Não foi possível alterar a fixação.')
    } finally {
      setFixando(false)
    }
  }

  useEffect(() => {
    if (!aberto) return

    function fecharFora(e: PointerEvent) {
      if (!ref.current?.contains(e.target as Node) && !opcoesRef.current?.contains(e.target as Node)) {
        setAberto(false)
      }
    }

    function fecharEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setAberto(false)
        botaoRef.current?.focus()
      }
    }

    document.addEventListener('pointerdown', fecharFora)
    document.addEventListener('keydown', fecharEscape)

    return () => {
      document.removeEventListener('pointerdown', fecharFora)
      document.removeEventListener('keydown', fecharEscape)
    }
  }, [aberto])

  async function baixarPasta(pasta: Pasta) {
    if (baixando) return

    setBaixando(true)

    try {
      await baixarZip([{ id: pasta.id, tipo: 'pastas' }])

      toast.sucesso(`Download da pasta "${pasta.nome}" iniciado!`)
    } catch {
      toast.erro('Não foi possível baixar a pasta.')
    } finally {
      setBaixando(false)
    }
  }

  const acoes = [
    {
      nome: 'Mover pasta',
      icone: FiMove,
      executar: Number(usuario?.id) === Number(pasta.usuario_id)
        ? (item: Pasta) => window.dispatchEvent(new CustomEvent('organizador:abrir-mover-pasta', {
            detail: { id: item.id }
          }))
        : undefined
    },
    { nome: 'Enviar arquivos', icone: FiUploadCloud, executar: onEnviarArquivos },
    { nome: 'Adicionar subpasta', icone: FiFolderPlus, executar: onAdicionarSubpasta },
    { nome: 'Adicionar existentes', icone: FiCopy, executar: onAdicionarExistentes },
    {
      nome: baixando ? 'Preparando ZIP...' : 'Baixar ZIP',
      icone: FiDownload,
      executar: usuario && (compartilhada || Number(usuario.id) === Number(pasta.usuario_id))
        ? baixarPasta
        : undefined,
      desabilitado: baixando
    },
    { nome: 'Compartilhar', icone: FiShare2, executar: onCompartilhar },
    { nome: 'Personalizar pasta', icone: FiSliders, executar: (propria || podePersonalizar) ? () => setPersonalizando(true) : undefined },
    { nome: config.fixada ? 'Desafixar pasta' : 'Fixar pasta', icone: FiBookmark, executar: propria ? alternarFixacao : undefined, desabilitado: fixando },
    { nome: 'Renomear', icone: FiEdit2, executar: onEditar },
    { nome: 'Excluir', icone: FiTrash2, executar: !compartilhada && Number(usuario?.id) === Number(pasta.usuario_id) ? onExcluir : undefined, perigo: true }
    , {
      nome: 'Desvincular compartilhamento',
      icone: FiLink2,
      executar: onDesvincular,
      perigo: true
    }
  ].filter(acao => !!acao.executar)

  if (!acoes.length) return null

  return (
    <div
      ref={ref}
      className={`menu-acoes-pasta ${compacto ? 'menu-acoes-pasta-compacto' : ''}`}
      onClick={e => e.stopPropagation()}
    >
      <button
        ref={botaoRef}
        type="button"
        className="menu-acoes-pasta-botao"
        aria-label={`Ações de ${pasta.nome}`}
        aria-expanded={aberto}
        onClick={() => setAberto(valor => !valor)}
      >
        <FiMoreVertical />
      </button>

      {personalizando && (
        <ModalPersonalizarPasta pasta={pasta} onClose={() => setPersonalizando(false)} />
      )}

      {aberto && createPortal(
        <div
          ref={opcoesRef}
          className="menu-acoes-pasta-opcoes menu-acoes-pasta-flutuante"
          onClick={e => e.stopPropagation()}
        >
          {acoes.map(({ nome, icone: Icone, executar, perigo, desabilitado }) => (
            <button
              key={nome}
              type="button"
              disabled={desabilitado}
              className={`menu-acoes-pasta-opcao ${perigo ? 'menu-acoes-pasta-perigo' : ''}`}
              onClick={() => {
                setAberto(false)
                executar?.(pasta)
              }}
            >
              <Icone />
              {nome}
            </button>
          ))}
        </div>,
        document.body
      )}
    </div>
  )
}