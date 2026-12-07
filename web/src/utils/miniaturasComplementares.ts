import type { Miniatura } from './miniaturasArquivo'

export const formatosComplementares = /^(zip|rar|7z|epub|psd|doc)$/

function tela() {
  const canvas = document.createElement('canvas')
  canvas.width = 720
  canvas.height = 540

  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, 720, 540)

  return { canvas, ctx }
}

function resultado(canvas: HTMLCanvasElement): Miniatura {
  return { tipo: 'imagem', src: canvas.toDataURL('image/png') }
}

async function renderizarImagem(dados: Uint8Array, mime: string): Promise<Miniatura> {
  const bytes = new Uint8Array(dados.length)
  bytes.set(dados)

  const url = URL.createObjectURL(new Blob([bytes.buffer], { type: mime }))

  try {
    const imagem = new Image()
    imagem.src = url
    await imagem.decode()

    const { canvas, ctx } = tela()
    const escala = Math.min(720 / imagem.width, 540 / imagem.height)
    const largura = imagem.width * escala
    const altura = imagem.height * escala

    ctx.drawImage(imagem, (720 - largura) / 2, (540 - altura) / 2, largura, altura)

    return resultado(canvas)
  } finally {
    URL.revokeObjectURL(url)
  }
}

function listarArquivos(nomes: string[], ext: string): Miniatura {
  const { canvas, ctx } = tela()

  ctx.fillStyle = '#b68b49'
  ctx.fillRect(0, 0, 720, 52)

  ctx.fillStyle = '#ffffff'
  ctx.font = 'bold 19px Arial'
  ctx.fillText(ext.toUpperCase(), 24, 33)

  ctx.fillStyle = '#85725a'
  ctx.font = '15px Arial'
  ctx.fillText(`${nomes.length} entradas`, 24, 82)

  nomes.slice(0, 11).forEach((nome, i) => {
    const y = 100 + i * 38

    ctx.fillStyle = i % 2 === 0 ? '#f5f2ed' : '#ffffff'
    ctx.fillRect(16, y, 688, 36)

    ctx.fillStyle = '#b68b49'
    ctx.fillRect(29, y + 10, 15, 17)

    ctx.fillStyle = '#454545'
    ctx.font = '15px Arial'
    ctx.fillText(nome.slice(0, 100), 58, y + 23, 625)
  })

  return resultado(canvas)
}

async function gerarCompactado(dados: ArrayBuffer, ext: string): Promise<Miniatura> {
  const bytes = new Uint8Array(dados)

  if (ext === 'zip') {
    const { unzipSync } = await import('fflate')
    const nomes: string[] = []

    unzipSync(bytes, {
      filter: entrada => {
        nomes.push(entrada.name)
        return false
      }
    })

    return listarArquivos(nomes, ext)
  }

  const { Archive } = await import('libarchive.js')

  Archive.init({ workerUrl: '/libarchive/worker-bundle.js' })

  const arquivo = await Archive.open(
    new File([dados], `arquivo.${ext}`)
  )

  try {
    const entradas = await arquivo.getFilesArray()
    const nomes = entradas.map(entrada => entrada.file.name)

    return listarArquivos(nomes, ext)
  } finally {
    await arquivo.close()
  }
}

async function gerarEpub(dados: ArrayBuffer): Promise<Miniatura> {
  const { default: ePub } = await import('epubjs')
  const livro = ePub(dados)

  try {
    await livro.ready

    const capa = await livro.coverUrl()

    if (!capa) throw new Error('Livro sem capa')

    const resposta = await fetch(capa)

    if (!resposta.ok) throw new Error('Capa indisponivel')

    const bytes = new Uint8Array(await resposta.arrayBuffer())
    const mime = resposta.headers.get('content-type') || 'image/jpeg'

    return renderizarImagem(bytes, mime)
  } finally {
    livro.destroy()
  }
}

async function gerarPhotoshop(dados: ArrayBuffer): Promise<Miniatura> {
  const { readPsd } = await import('ag-psd')

  const psd = readPsd(dados, {
    skipLayerImageData: true,
    skipThumbnail: true
  })

  if (!psd.canvas) throw new Error('Imagem composta indisponivel')

  const { canvas, ctx } = tela()
  const escala = Math.min(720 / psd.canvas.width, 540 / psd.canvas.height)
  const largura = psd.canvas.width * escala
  const altura = psd.canvas.height * escala

  ctx.drawImage(psd.canvas, (720 - largura) / 2, (540 - altura) / 2, largura, altura)

  return resultado(canvas)
}

async function gerarWordAntigo(dados: ArrayBuffer): Promise<Miniatura> {
  const { default: CFB } = await import('cfb')
  const documento = CFB.read(new Uint8Array(dados), { type: 'array' })

  const resumo = CFB.find(documento, '/\u0005SummaryInformation')

  if (!resumo?.content) throw new Error('Documento sem resumo incorporado')

  const bytes = new Uint8Array(resumo.content)

  for (let i = 0; i < bytes.length - 8; i++) {
    if (
      bytes[i] === 137 &&
      bytes[i + 1] === 80 &&
      bytes[i + 2] === 78 &&
      bytes[i + 3] === 71 &&
      bytes[i + 4] === 13 &&
      bytes[i + 5] === 10 &&
      bytes[i + 6] === 26 &&
      bytes[i + 7] === 10
    ) {
      return renderizarImagem(bytes.slice(i), 'image/png')
    }
  }

  throw new Error('Miniatura Word indisponivel')
}

export async function gerarMiniaturaComplementar(
  dados: ArrayBuffer,
  ext: string
): Promise<Miniatura> {
  if (['zip', 'rar', '7z'].includes(ext)) {
    return gerarCompactado(dados, ext)
  }

  if (ext === 'epub') return gerarEpub(dados)
  if (ext === 'psd') return gerarPhotoshop(dados)
  if (ext === 'doc') return gerarWordAntigo(dados)

  throw new Error('Formato indisponivel')
}