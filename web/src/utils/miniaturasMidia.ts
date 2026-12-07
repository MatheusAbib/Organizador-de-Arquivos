import { obterUrlArquivo } from '@/utils/formatadores'

const cache = new Map<string, Promise<string | null>>()
let fila = Promise.resolve()

export function suportaMiniaturaMidia(nome: string) {
  return /\.(mp4|webm|mov|m4v|ogv|ttf|otf|woff|woff2)$/i.test(nome)
}

async function gerarFonte(url: string) {
  const resposta = await fetch(url, { signal: AbortSignal.timeout(15000) })
  if (!resposta.ok) return null

  const dados = await resposta.arrayBuffer()
  if (dados.byteLength > 10 * 1024 * 1024) return null

  const familia = `Miniatura${crypto.randomUUID().replace(/-/g, '')}`
  const fonte = new FontFace(familia, dados)

  await fonte.load()
  document.fonts.add(fonte)

  try {
    const canvas = document.createElement('canvas')
    canvas.width = 400
    canvas.height = 320

    const ctx = canvas.getContext('2d')
    if (!ctx) return null

    ctx.fillStyle = '#8b73ad'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `145px ${familia}`
    ctx.fillText('Aa', 200, 125, 350)
    ctx.font = `27px ${familia}`
    ctx.fillText('ABCDEFGHIJKLM', 200, 225, 350)
    ctx.fillText('abcdefghijklm', 200, 265, 350)

    return canvas.toDataURL('image/png')
  } finally {
    document.fonts.delete(fonte)
  }
}

function gerarVideo(url: string, segundo?: number): Promise<string | null> {
  return new Promise(resolve => {
    const video = document.createElement('video')
    let finalizado = false

    function finalizar(resultado: string | null) {
      if (finalizado) return
      finalizado = true
      clearTimeout(timer)
      video.onloadedmetadata = null
      video.onloadeddata = null
      video.onseeked = null
      video.onerror = null
      video.pause()
      video.removeAttribute('src')
      video.load()
      resolve(resultado)
    }

    function capturar() {
      if (video.readyState < 2 || !video.videoWidth) return

      try {
        const canvas = document.createElement('canvas')
        canvas.width = 400
        canvas.height = 320

        const ctx = canvas.getContext('2d')
        if (!ctx) return finalizar(null)

        const escala = Math.max(400 / video.videoWidth, 320 / video.videoHeight)
        const largura = video.videoWidth * escala
        const altura = video.videoHeight * escala

        ctx.drawImage(video, (400 - largura) / 2, (320 - altura) / 2, largura, altura)
        finalizar(canvas.toDataURL('image/jpeg', .8))
      } catch {
        finalizar(null)
      }
    }

    const timer = window.setTimeout(() => finalizar(null), 15000)

    video.crossOrigin = 'anonymous'
    video.muted = true
    video.playsInline = true
    video.preload = 'metadata'
    video.onerror = () => finalizar(null)

    video.onloadedmetadata = () => {
      video.currentTime = Number.isFinite(video.duration)
        ? Math.min(segundo ?? Math.min(2, video.duration * .2), Math.max(0, video.duration - .05))
        : 0
    }

    video.onloadeddata = () => {
      if (!video.seeking) capturar()
    }

    video.onseeked = capturar
    video.src = url
  })
}

export function obterMiniaturaMidia(nome: string, url = obterUrlArquivo(nome), segundo?: number) {
  const chave = url + '#' + (segundo ?? 'auto')
  if (!cache.has(chave)) {
    const tarefa = fila.then(async () => {
      try {
        return /\.(ttf|otf|woff|woff2)$/i.test(nome)
          ? await gerarFonte(url)
          : await gerarVideo(url, segundo)
      } catch {
        return null
      }
    })

    fila = tarefa.then(() => undefined)
    cache.set(chave, tarefa)

    if (cache.size > 100) {
      const primeiro = cache.keys().next().value
      if (primeiro !== undefined) cache.delete(primeiro)
    }
  }

  return cache.get(chave)!
}