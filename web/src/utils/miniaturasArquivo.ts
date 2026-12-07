import { formatosComplementares, gerarMiniaturaComplementar } from './miniaturasComplementares'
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
  return tamanho <= 25 * 1024 * 1024 && /\.(pdf|docx|xlsx|xls|xlsm|xlsb|csv|ods|pptx|pbix|pbit|zip|rar|7z|epub|psd|doc|txt|log|js|jsx|ts|tsx|java|py|css|scss|sql|json|xml|yaml|yml|html|htm|md|markdown|ini|cfg|toml|odt|ott|odp|otp|odg|otg|odf|ots)$/i.test(nome)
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

const formatosTexto = /^(txt|log|js|jsx|ts|tsx|java|py|css|scss|sql|json|xml|yaml|yml|html|htm|md|markdown|ini|cfg|toml)$/
const formatosOpenDocument = /^(odt|ott|odp|otp|odg|otg|odf|ots)$/

async function gerarMiniaturaTexto(dados: ArrayBuffer, ext: string): Promise<Miniatura> {
  let texto = new TextDecoder('utf-8').decode(dados).slice(0, 24000)

  if (ext === 'json') {
    try {
      texto = JSON.stringify(JSON.parse(texto), null, 2)
    } catch {
      texto = texto.trim()
    }
  }

  const documento = ['txt', 'log', 'md', 'markdown', 'html', 'htm'].includes(ext)
  const { canvas, ctx } = tela(720, 540)

  ctx.fillStyle = documento ? '#ffffff' : '#202832'
  ctx.fillRect(0, 0, 720, 540)

  ctx.fillStyle = documento ? '#e9edf0' : '#303b48'
  ctx.fillRect(0, 0, 720, 42)

  ctx.font = 'bold 16px Arial'
  ctx.fillStyle = documento ? '#46515d' : '#cbd5e1'
  ctx.fillText(ext.toUpperCase(), 18, 27)

  if (ext === 'html' || ext === 'htm') {
    const html = new DOMParser().parseFromString(texto, 'text/html')
    html.querySelectorAll('script, style, iframe, object, embed, link, noscript').forEach(elemento => elemento.remove())

    html.querySelectorAll('h1,h2,h3,h4,p,div,li,section,article,br').forEach(elemento => {
      elemento.append('\n')
    })

    texto = html.body.textContent ?? ''
  }

  const linhas = texto.replace(/\r\n/g, '\n').split('\n').slice(0, 22)
  let y = 70

  for (let i = 0; i < linhas.length; i++) {
    if (y > 516) break

    const linha = linhas[i].replace(/\t/g, '    ').slice(0, 180)

    if (documento) {
      const titulo = /^(#{1,6}\s)/.test(linha)
      const conteudo = linha.replace(/^#{1,6}\s+/, '').replace(/\*\*/g, '').replace(/`/g, '')

      ctx.font = titulo ? 'bold 23px Arial' : '16px Arial'
      ctx.fillStyle = titulo ? '#263b50' : '#343b43'

      const palavras = conteudo.split(/\s+/)
      let trecho = ''

      for (const palavra of palavras) {
        const candidato = trecho ? `${trecho} ${palavra}` : palavra

        if (ctx.measureText(candidato).width > 660 && trecho) {
          ctx.fillText(trecho, 28, y, 660)
          y += 23
          trecho = palavra
        } else {
          trecho = candidato
        }

        if (y > 516) break
      }

      if (y <= 516) ctx.fillText(trecho, 28, y, 660)
      y += titulo ? 34 : 24
      continue
    }

    ctx.font = '14px monospace'
    ctx.fillStyle = '#718096'
    ctx.fillText(String(i + 1).padStart(2, ' '), 15, y)

    const partes = linha.match(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\/.*|#[^\n]*|\b(?:const|let|var|function|return|class|import|export|from|if|else|public|private|static|void|new|async|await|def|true|false|null|SELECT|FROM|WHERE|INSERT|UPDATE)\b|\b\d+(?:\.\d+)?\b|./g) ?? []

    let x = 52

    ctx.save()
    ctx.beginPath()
    ctx.rect(52, y - 16, 650, 22)
    ctx.clip()

    for (const parte of partes) {
      ctx.fillStyle = /^["']/.test(parte)
        ? '#a8d5a2'
        : /^(\/\/|#)/.test(parte)
          ? '#8295a8'
          : /^\d/.test(parte)
            ? '#e7bd85'
            : /^(const|let|var|function|return|class|import|export|from|if|else|public|private|static|void|new|async|await|def|true|false|null|SELECT|FROM|WHERE|INSERT|UPDATE)$/.test(parte)
              ? '#c7a5e8'
              : '#dce5ef'

      ctx.fillText(parte, x, y)
      x += ctx.measureText(parte).width

      if (x > 710) break
    }

    ctx.restore()
    y += 22
  }

  return { tipo: 'imagem', src: canvas.toDataURL('image/png') }
}

async function gerarMiniaturaOpenDocument(dados: ArrayBuffer, ext: string): Promise<Miniatura> {
  const { unzipSync } = await import('fflate')

  const entradas = unzipSync(new Uint8Array(dados), {
    filter: entrada =>
      /^(Thumbnails\/thumbnail\.png|content\.xml)$/i.test(entrada.name) &&
      entrada.originalSize <= 5 * 1024 * 1024
  })

  const miniatura = Object.entries(entradas).find(([nome]) =>
    /^Thumbnails\/thumbnail\.png$/i.test(nome)
  )?.[1]

  if (miniatura) {
    const bytes = new Uint8Array(miniatura.length)
    bytes.set(miniatura)

    const url = URL.createObjectURL(new Blob([bytes.buffer], { type: 'image/png' }))

    try {
      const imagem = new Image()
      imagem.src = url
      await imagem.decode()

      const { canvas, ctx } = tela(720, 540)
      const escala = Math.min(720 / imagem.width, 540 / imagem.height)
      const largura = imagem.width * escala
      const altura = imagem.height * escala

      ctx.drawImage(imagem, (720 - largura) / 2, (540 - altura) / 2, largura, altura)

      return { tipo: 'imagem', src: canvas.toDataURL('image/png') }
    } finally {
      URL.revokeObjectURL(url)
    }
  }

  if (ext === 'ots') {
    const xlsx = await import('xlsx')
    const livro = xlsx.read(dados, { type: 'array', sheetRows: 20 })
    const folha = livro.Sheets[livro.SheetNames[0]]

    if (folha) {
      const texto = xlsx.utils.sheet_to_csv(folha)
      return gerarMiniaturaTexto(new TextEncoder().encode(texto).buffer, 'txt')
    }
  }

  const conteudo = entradas['content.xml']

  if (conteudo && ['odt', 'ott', 'odp', 'otp'].includes(ext)) {
    const xml = new DOMParser().parseFromString(
      new TextDecoder().decode(conteudo),
      'application/xml'
    )

    const paragrafos = Array.from(xml.getElementsByTagNameNS(
      'urn:oasis:names:tc:opendocument:xmlns:text:1.0',
      'p'
    ))

    const texto = paragrafos.map(p => p.textContent ?? '').join('\n').trim()

    if (texto) {
      return gerarMiniaturaTexto(new TextEncoder().encode(texto).buffer, 'txt')
    }
  }

  throw new Error('Miniatura OpenDocument indisponivel')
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

  if (ext && formatosComplementares.test(ext)) {
    return gerarMiniaturaComplementar(dados, ext)
  }

  if (ext && formatosTexto.test(ext)) {
    return gerarMiniaturaTexto(dados, ext)
  }

  if (ext && formatosOpenDocument.test(ext)) {
    return gerarMiniaturaOpenDocument(dados, ext)
  }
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
  if (ext && ['xlsx', 'xls', 'xlsm', 'xlsb', 'csv', 'ods'].includes(ext)) {
    const xlsx = await import('xlsx')
    const livro = xlsx.read(dados, {
      type: 'array',
      sheetRows: 24,
      sheets: 0,
      cellStyles: true
    })

    const nomeFolha = livro.SheetNames[0]
    const folha = livro.Sheets[nomeFolha]

    if (!folha?.['!ref']) throw new Error('Planilha vazia')

    const intervalo = xlsx.utils.decode_range(folha['!ref'])
    const totalColunas = Math.min(7, intervalo.e.c - intervalo.s.c + 1)
    const totalLinhas = Math.min(15, intervalo.e.r - intervalo.s.r + 1)
    const { canvas, ctx } = tela(720, 540)

    ctx.fillStyle = '#217346'
    ctx.fillRect(0, 0, 720, 44)

    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 17px Arial'
    ctx.fillText(nomeFolha, 18, 28, 680)

    const larguras = Array.from({ length: totalColunas }, (_, c) => {
      const coluna = intervalo.s.c + c
      const configuracao = folha['!cols']?.[coluna]
      let largura = configuracao?.wpx ?? 80

      for (let r = 0; r < totalLinhas; r++) {
        const celula = folha[xlsx.utils.encode_cell({
          r: intervalo.s.r + r,
          c: coluna
        })]

        largura = Math.max(
          largura,
          String(celula?.w ?? celula?.v ?? '').length * 7 + 16
        )
      }

      return Math.max(65, Math.min(190, largura))
    })

    const larguraTotal = larguras.reduce((a, b) => a + b, 0)
    const escala = Math.min(1.5, 674 / larguraTotal)
    const alturaLinha = 29
    const inicioY = 72
    const inicioX = 38

    ctx.font = '12px Arial'
    ctx.textBaseline = 'middle'

    let xCabecalho = inicioX

    for (let c = 0; c < totalColunas; c++) {
      const largura = larguras[c] * escala

      ctx.fillStyle = '#edf1ee'
      ctx.fillRect(xCabecalho, 44, largura, 28)
      ctx.strokeStyle = '#d3dcd5'
      ctx.strokeRect(xCabecalho, 44, largura, 28)
      ctx.fillStyle = '#526158'
      ctx.textAlign = 'center'
      ctx.fillText(
        xlsx.utils.encode_col(intervalo.s.c + c),
        xCabecalho + largura / 2,
        58
      )

      xCabecalho += largura
    }

    for (let r = 0; r < totalLinhas; r++) {
      const y = inicioY + r * alturaLinha

      ctx.fillStyle = '#edf1ee'
      ctx.fillRect(0, y, inicioX, alturaLinha)
      ctx.strokeStyle = '#d3dcd5'
      ctx.strokeRect(0, y, inicioX, alturaLinha)
      ctx.fillStyle = '#526158'
      ctx.textAlign = 'center'
      ctx.fillText(String(intervalo.s.r + r + 1), 19, y + alturaLinha / 2)

      let x = inicioX

      for (let c = 0; c < totalColunas; c++) {
        const largura = larguras[c] * escala
        const celula = folha[xlsx.utils.encode_cell({
          r: intervalo.s.r + r,
          c: intervalo.s.c + c
        })]

        const valor = String(celula?.w ?? celula?.v ?? '')
        const estilo = celula?.s
        const cor = estilo?.fgColor?.rgb
        const corValida = typeof cor === 'string' && /^[0-9a-f]{6,8}$/i.test(cor)

        ctx.fillStyle = corValida
          ? `#${cor.slice(-6)}`
          : r === 0
            ? '#dcece2'
            : r % 2 === 0
              ? '#f7faf8'
              : '#ffffff'

        ctx.fillRect(x, y, largura, alturaLinha)
        ctx.strokeStyle = '#d3dcd5'
        ctx.strokeRect(x, y, largura, alturaLinha)

        ctx.save()
        ctx.beginPath()
        ctx.rect(x + 4, y, largura - 8, alturaLinha)
        ctx.clip()

        ctx.font = r === 0 ? 'bold 12px Arial' : '12px Arial'
        ctx.fillStyle = '#24382b'
        ctx.textAlign = celula?.t === 'n' ? 'right' : 'left'
        ctx.fillText(
          valor,
          celula?.t === 'n' ? x + largura - 7 : x + 7,
          y + alturaLinha / 2
        )

        ctx.restore()
        x += largura
      }
    }

    return { tipo: 'imagem', src: canvas.toDataURL('image/png') }
  }

  if (ext === 'pbix' || ext === 'pbit') {
    const { gerarPreviaPowerBI } = await import('./leitorPowerBI')
    const src = await gerarPreviaPowerBI(dados)

    if (!src) throw new Error('Prévia do Power BI indisponível')

    return { tipo: 'imagem', src }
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
  const chave = `v6:${usuario.id}:${nome}`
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