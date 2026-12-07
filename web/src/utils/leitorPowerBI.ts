import { unzipSync } from 'fflate'

export interface PaginaPowerBI {
  nome: string
  visuais: number
}

export interface RelatorioPowerBI {
  paginas: PaginaPowerBI[]
  previa: string | null
}

export function lerPowerBI(dados: ArrayBuffer): RelatorioPowerBI {
  const entradas = unzipSync(new Uint8Array(dados), {
    filter: entrada =>
      entrada.originalSize <= 15 * 1024 * 1024 &&
      (
        /^Report\/Layout$/i.test(entrada.name) ||
        /(?:^|\/)(?:thumbnail|preview|reportthumbnail|reportpreview)\.(png|jpe?g|webp)$/i.test(entrada.name)
      )
  })

  const paginas: PaginaPowerBI[] = []
  let previa: string | null = null

  const layout = Object.entries(entradas).find(
    ([nome]) => /^Report\/Layout$/i.test(nome)
  )?.[1]

  if (layout) {
    for (const encoding of ['utf-16le', 'utf-8']) {
      try {
        const texto = new TextDecoder(encoding)
          .decode(layout)
          .replace(/^\uFEFF/, '')
          .replace(/\u0000+$/, '')

        const relatorio = JSON.parse(texto)

        if (Array.isArray(relatorio.sections)) {
          relatorio.sections.forEach((secao: {
            displayName?: string
            name?: string
            visualContainers?: unknown[]
          }, indice: number) => {
            paginas.push({
              nome: secao.displayName || secao.name || `Página ${indice + 1}`,
              visuais: Array.isArray(secao.visualContainers)
                ? secao.visualContainers.length
                : 0
            })
          })
        }

        break
      } catch {
        continue
      }
    }
  }

  for (const [nome, conteudo] of Object.entries(entradas)) {
    if (!/\.(png|jpe?g|webp)$/i.test(nome)) continue

    const ext = nome.split('.').pop()?.toLowerCase()
    const mime = ext === 'png'
      ? 'image/png'
      : ext === 'webp'
        ? 'image/webp'
        : 'image/jpeg'

    let binario = ''

    for (let i = 0; i < conteudo.length; i += 8192) {
      binario += String.fromCharCode(...conteudo.subarray(i, i + 8192))
    }

    previa = `data:${mime};base64,${btoa(binario)}`
    break
  }

  return { paginas, previa }
}

export async function gerarPreviaPowerBI(dados: ArrayBuffer) {
  const relatorio = lerPowerBI(dados)

  if (relatorio.previa) {
    const imagem = new Image()
    imagem.src = relatorio.previa

    try {
      await imagem.decode()
      return relatorio.previa
    } catch {
      relatorio.previa = null
    }
  }

  if (!relatorio.paginas.length) return null

  const canvas = document.createElement('canvas')
  canvas.width = 720
  canvas.height = 540

  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, 720, 540)

  ctx.fillStyle = '#F2C811'
  ctx.fillRect(0, 0, 720, 12)

  ctx.fillStyle = '#292929'
  ctx.font = 'bold 30px Arial'
  ctx.fillText('Power BI', 36, 65)

  ctx.font = '18px Arial'
  ctx.fillStyle = '#737373'
  ctx.fillText(`${relatorio.paginas.length} páginas do relatório`, 36, 100)

  relatorio.paginas.slice(0, 5).forEach((pagina, indice) => {
    const y = 130 + indice * 72

    ctx.fillStyle = '#faf8ed'
    ctx.fillRect(36, y, 648, 60)

    ctx.fillStyle = '#E5B800'
    ctx.fillRect(36, y, 5, 60)

    ctx.fillStyle = '#333333'
    ctx.font = 'bold 18px Arial'
    ctx.fillText(pagina.nome.slice(0, 48), 54, y + 24)

    ctx.fillStyle = '#737373'
    ctx.font = '15px Arial'
    ctx.fillText(`${pagina.visuais} elementos visuais`, 54, y + 46)
  })

  return canvas.toDataURL('image/png')
}