import { obterToken, obterUsuarioSalvo } from '@/services/api'
import { lerMiniatura, salvarMiniatura } from './cacheMiniaturas'
import { obterUrlArquivo } from './formatadores'

export type Miniatura = { tipo: 'imagem'; src: string } | { tipo: 'slide'; html: string }
const cache = new Map<string, Promise<Miniatura | null>>()
const fila: (() => void)[] = []
let ativos = 0

function agendar<T>(tarefa: () => Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const executar = () => {
      ativos++
      void tarefa().then(resolve, reject).finally(() => {
        ativos--
        fila.shift()?.()
      })
    }
    if (ativos < 2) executar()
    else fila.push(executar)
  })
}

export function suportaMiniatura(nome: string, tamanho: number) {
  return tamanho <= 25 * 1024 * 1024 && /\.(pdf|docx|xlsx|xls|pptx)$/i.test(nome)
}

async function baixar(url: string) {
  const resposta = await fetch(url, { signal: AbortSignal.timeout(30000) })
  if (!resposta.ok) throw new Error('Arquivo indisponível')
  return resposta.arrayBuffer()
}

function tela(largura: number, altura: number) {
  const canvas = document.createElement('canvas')
  canvas.width = largura
  canvas.height = altura
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, largura, altura)
  return { canvas, ctx }
}

async function gerar(nome: string): Promise<Miniatura> {
  const url = obterUrlArquivo(nome)
  const ext = nome.split('.').pop()?.toLowerCase()
  if (ext === 'pdf') {
    const pdf = await import('pdfjs-dist')
    const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
    pdf.GlobalWorkerOptions.workerSrc = worker.default
    const tarefa = pdf.getDocument({ url, disableAutoFetch: true, disableStream: true, useWasm: false, maxImageSize: 16000000 })
    tarefa.onPassword = () => { void tarefa.destroy() }
    try {
      const doc = await tarefa.promise
      const pagina = await doc.getPage(1)
      const base = pagina.getViewport({ scale: 1 })
      const viewport = pagina.getViewport({ scale: Math.min(640 / base.width, 800 / base.height) })
      const { canvas } = tela(Math.ceil(viewport.width), Math.ceil(viewport.height))
      await pagina.render({ canvas, viewport, annotationMode: pdf.AnnotationMode.DISABLE }).promise
      return { tipo: 'imagem', src: canvas.toDataURL('image/png') }
    } finally { await tarefa.destroy() }
  }
  const dados = await baixar(url)
  if (ext === 'docx') {
    const { default: mammoth } = await import('mammoth')
    const resultado = await mammoth.extractRawText({ arrayBuffer: dados })
    const { canvas, ctx } = tela(480, 640)
    ctx.fillStyle = '#242424'
    ctx.font = '15px Georgia'
    let y = 40
    for (const paragrafo of resultado.value.slice(0, 12000).split('\n')) {
      let linha = ''
      for (const palavra of paragrafo.split(/\s+/)) {
        const trecho = linha ? `${linha} ${palavra}` : palavra
        if (ctx.measureText(trecho).width > 400 && linha) {
          ctx.fillText(linha, 40, y, 400)
          y += 22
          linha = palavra
        } else linha = trecho
        if (y > 600) break
      }
      if (y > 600) break
      if (linha) ctx.fillText(linha, 40, y, 400)
      y += 24
    }
    return { tipo: 'imagem', src: canvas.toDataURL('image/png') }
  }
  if (ext === 'xlsx' || ext === 'xls') {
    const xlsx = await import('xlsx')
    const livro = xlsx.read(dados, { type: 'array', sheetRows: 12, sheets: 0 })
    const folha = livro.Sheets[livro.SheetNames[0]]
    if (!folha) throw new Error('Planilha vazia')
    const { canvas, ctx } = tela(640, 480)
    ctx.font = '12px Arial'
    for (let r = 0; r < 12; r++) {
      for (let c = 0; c < 6; c++) {
        const x = 20 + c * 100, y = 24 + r * 36
        ctx.fillStyle = r === 0 ? '#e2eee5' : '#ffffff'
        ctx.fillRect(x, y, 100, 36)
        ctx.strokeStyle = '#d1d5db'
        ctx.strokeRect(x, y, 100, 36)
        ctx.fillStyle = '#26332b'
        const celula = folha[xlsx.utils.encode_cell({ r, c })]
        ctx.fillText(String(celula?.w ?? celula?.v ?? '').slice(0, 22), x + 5, y + 22, 90)
      }
    }
    return { tipo: 'imagem', src: canvas.toDataURL('image/png') }
  }
  const { init } = await import('pptx-preview')
  const host = document.createElement('div')
  const previewer = init(host, { width: 480, height: 270, mode: 'slide' })
  try {
    await (previewer.load as (arquivo: ArrayBuffer) => Promise<unknown>)(dados);
    (previewer.renderSingleSlide as (indice: number) => void)(0)
    for (const canvas of host.querySelectorAll('canvas')) {
      const img = document.createElement('img')
      img.src = canvas.toDataURL()
      img.style.cssText = canvas.style.cssText
      canvas.replaceWith(img)
    }
    if (!host.innerHTML.trim()) throw new Error('Slide vazio')
    return { tipo: 'slide', html: host.innerHTML }
  } finally { (previewer.destroy as () => void)() }
}

export function obterMiniatura(nome: string): Promise<Miniatura | null> {
  const token = obterToken()
  const usuario = obterUsuarioSalvo<{ id: number }>()
  if (!token || !usuario) return Promise.resolve(null)
  const chave = `${usuario.id}:${nome}`
  const existente = cache.get(`${token}:${chave}`)
  if (existente) return existente
  const tarefa = agendar(async () => {
    const resposta = await fetch(obterUrlArquivo(nome), { method: 'HEAD', cache: 'no-store', headers: { Authorization: `Bearer ${token}` } })
    if (!resposta.ok || obterToken() !== token) return null
    const etag = resposta.headers.get('etag')
    const persistente = etag ? `${chave}:${etag}` : null
    const salvo = persistente ? await lerMiniatura(persistente) : null
    if (obterToken() !== token) return null
    if (salvo) return salvo
    const resultado = await gerar(nome)
    if (obterToken() !== token) return null
    if (persistente && resultado.tipo === 'imagem') await salvarMiniatura(persistente, resultado)
    return resultado
  }).catch(() => null)
  cache.set(`${token}:${chave}`, tarefa)
  void tarefa.then(() => cache.delete(`${token}:${chave}`))
  if (cache.size > 80) {
    const primeiro = cache.keys().next().value
    if (primeiro !== undefined) cache.delete(primeiro)
  }
  return tarefa
}