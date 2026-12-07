import { PesquisaConteudo, TextoDestacado } from './PesquisaConteudo'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FiCheck, FiCopy, FiFileText } from 'react-icons/fi'
import hljs from 'highlight.js'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { ErroVisualizador } from '@/components/ui/ErroVisualizador'
import { extensaoArquivo } from '@/utils/formatosVisualizacao'
import type { Arquivo } from '@/types/arquivo'

interface Props {
  arquivo: Arquivo
  url: string
  formato: string
  onBaixar?: () => void
}

function Arvore({ nome, valor, nivel = 0 }: { nome: string; valor: unknown; nivel?: number }) {
  if (nivel > 30) return <span>Limite de profundidade atingido</span>

  if (valor !== null && typeof valor === 'object') {
    const itens = Object.entries(valor)
    return (
      <details open={nivel < 2} className="ve-arvore">
        <summary><strong>{nome}</strong> <small>{itens.length} itens</small></summary>
        <div className="ve-arvore-filhos">
          {itens.slice(0, 1000).map(([chave, item]) => (
            <Arvore key={chave} nome={chave} valor={item} nivel={nivel + 1} />
          ))}
          {itens.length > 1000 && <small>Exibindo os primeiros 1.000 itens</small>}
        </div>
      </details>
    )
  }

  return <div className="ve-arvore-valor"><strong>{nome}: </strong><span>{JSON.stringify(valor)}</span></div>
}

function ArvoreXML({ elemento, nivel = 0 }: { elemento: Element; nivel?: number }) {
  if (nivel > 30) return <span>Limite de profundidade atingido</span>

  return (
    <details open={nivel < 2} className="ve-arvore">
      <summary><strong>{elemento.tagName}</strong></summary>
      <div className="ve-arvore-filhos">
        {Array.from(elemento.attributes).map(atributo => (
          <div className="ve-arvore-valor" key={atributo.name}>@{atributo.name}: {atributo.value}</div>
        ))}
        {Array.from(elemento.childNodes).slice(0, 1000).map((no, i) =>
          no.nodeType === 1
            ? <ArvoreXML key={i} elemento={no as Element} nivel={nivel + 1} />
            : no.nodeType === 3 && no.textContent?.trim()
              ? <div key={i}>{no.textContent}</div>
              : null
        )}
      </div>
    </details>
  )
}

const linguagens: Record<string, string> = {
  js: 'javascript', jsx: 'javascript', ts: 'typescript', tsx: 'typescript',
  py: 'python', html: 'xml', htm: 'xml', cs: 'csharp', rb: 'ruby',
  rs: 'rust', kt: 'kotlin', kts: 'kotlin', ps1: 'powershell',
  h: 'cpp', hpp: 'cpp', yml: 'yaml', md: 'markdown',
  vue: 'xml', svelte: 'xml'
}

export default function Texto({ arquivo, url, formato, onBaixar }: Props) {
  const [conteudo, setConteudo] = useState('')
  const [estado, setEstado] = useState('carregando')
  const [original, setOriginal] = useState(false)
  const [copiado, setCopiado] = useState(false)
  const [termo, setTermo] = useState('')
  const [linhaAtiva, setLinhaAtiva] = useState(-1)
  const codigoRef = useRef<HTMLDivElement>(null)

  const navegarPesquisa = useCallback((linha: number) => {
    setOriginal(true)
    setLinhaAtiva(linha)
  }, [])

  useEffect(() => {
    if (linhaAtiva < 0) return

    codigoRef.current?.querySelector(`[data-linha="${linhaAtiva}"]`)?.scrollIntoView({
      block: 'center',
      behavior: 'smooth'
    })
  }, [linhaAtiva, original, termo])
  const ext = extensaoArquivo(arquivo)

  useEffect(() => {
    const controller = new AbortController()

    async function carregar() {
      try {
        if (arquivo.tamanho > 2 * 1024 * 1024) throw new Error()
        const resposta = await fetch(url, { signal: controller.signal })
        if (!resposta.ok) throw new Error()
        const texto = await resposta.text()
        if (texto.length > 2 * 1024 * 1024) throw new Error()

        if (!controller.signal.aborted) {
          setConteudo(texto)
          setEstado('ok')
        }
      } catch {
        if (!controller.signal.aborted) setEstado('erro')
      }
    }

    void carregar()
    return () => controller.abort()
  }, [url, arquivo.tamanho])

  const dados = useMemo(() => {
    if (estado !== 'ok' || formato !== 'estruturado') return null

    try {
      if (ext === 'json') return { tipo: 'json' as const, valor: JSON.parse(conteudo) as unknown }
      if (/<!DOCTYPE|<!ENTITY/i.test(conteudo)) return null
      const documento = new DOMParser().parseFromString(conteudo, 'application/xml')
      if (documento.querySelector('parsererror')) return null
      return { tipo: 'xml' as const, valor: documento.documentElement }
    } catch {
      return null
    }
  }, [conteudo, estado, formato, ext])

  const linhas = useMemo(() => conteudo.split('\n'), [conteudo])

  async function copiar() {
    try {
      await navigator.clipboard.writeText(conteudo)
      setCopiado(true)
    } catch {
      setCopiado(false)
    }
  }

  if (estado === 'carregando') {
    return <div className="ve-estado"><span className="ve-spinner" />Carregando arquivo...</div>
  }

  if (estado === 'erro') {
    return <ErroVisualizador
      icone={<FiFileText />}
      titulo="Não foi possível visualizar"
      descricao="O arquivo está indisponível ou excede o limite de 2 MB para visualização de texto."
      onBaixar={onBaixar}
    />
  }

  return (
    <>
      <div className="ve-barra">
        <span>{ext.toUpperCase()} · {linhas.length} linhas</span>
        <div className="ve-acoes">
          {formato !== 'codigo' && (
            <button type="button" onClick={() => setOriginal(!original)}>
              {original ? 'Visualização' : 'Código original'}
            </button>
          )}
          <button type="button" onClick={() => void copiar()}>
            {copiado ? <FiCheck /> : <FiCopy />}
            {copiado ? 'Copiado' : 'Copiar'}
          </button>
        </div>
      </div>

      <PesquisaConteudo
        conteudo={conteudo}
        onNavegar={navegarPesquisa}
        onTermo={setTermo}
      />

      {formato === 'markdown' && !original ? (
        <article className="ve-markdown">
          <Markdown
            remarkPlugins={[remarkGfm]}
            skipHtml
            components={{
              img: ({ alt }) => <span>{alt || 'Imagem externa'}</span>,
              a: ({ children }) => <span className="ve-link">{children}</span>
            }}
          >{conteudo}</Markdown>
        </article>
      ) : formato === 'estruturado' && !original && dados ? (
        <div className="ve-estrutura">
          {dados.tipo === 'json'
            ? <Arvore nome="Raiz" valor={dados.valor} />
            : <ArvoreXML elemento={dados.valor} />}
        </div>
      ) : (
        <div className="ve-codigo" ref={codigoRef}>
          {formato === 'estruturado' && !dados && !original && (
            <p className="ve-aviso">Estrutura inválida ou incompatível. Exibindo o conteúdo original.</p>
          )}
          {linhas.slice(0, 20000).map((linha, i) => {
            const linguagem = linguagens[ext] ?? ext
            const html = hljs.getLanguage(linguagem) && linha.length < 10000
              ? hljs.highlight(linha, { language: linguagem, ignoreIllegals: true }).value
              : null

            return (
              <div className={`ve-linha ${termo && linhaAtiva === i ? "ve-linha-ativa" : ""}`} key={i} data-linha={i}>
                <span className="ve-numero">{i + 1}</span>
                {termo.trim()
                  ? <code><TextoDestacado texto={linha} termo={termo} /></code>
                  : html === null
                  ? <code>{linha || ' '}</code>
                  : <code dangerouslySetInnerHTML={{ __html: html || ' ' }} />}
              </div>
            )
          })}
          {linhas.length > 20000 && <p className="ve-aviso">Exibindo as primeiras 20.000 linhas.</p>}
        </div>
      )}
    </>
  )
}