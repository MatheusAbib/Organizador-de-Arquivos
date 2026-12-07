import { unzipSync, strFromU8 } from 'fflate'

const ns = {
  office: 'urn:oasis:names:tc:opendocument:xmlns:office:1.0',
  text: 'urn:oasis:names:tc:opendocument:xmlns:text:1.0',
  style: 'urn:oasis:names:tc:opendocument:xmlns:style:1.0',
  fo: 'urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0',
  draw: 'urn:oasis:names:tc:opendocument:xmlns:drawing:1.0',
  table: 'urn:oasis:names:tc:opendocument:xmlns:table:1.0',
  svg: 'urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0',
  xlink: 'http://www.w3.org/1999/xlink'
}

type Namespace = keyof typeof ns

export interface PaginaOpenDocument {
  titulo: string
  html: string
}

function atributo(el: Element, prefixo: Namespace, nome: string) {
  return el.getAttributeNS(ns[prefixo], nome) ?? ''
}

function elementos(el: Document | Element, prefixo: Namespace, nome: string) {
  return Array.from(el.getElementsByTagNameNS(ns[prefixo], nome))
}

function xml(dados: Uint8Array) {
  const documento = new DOMParser().parseFromString(strFromU8(dados), 'application/xml')
  if (documento.getElementsByTagName('parsererror').length) {
    throw new Error('Documento inválido.')
  }
  return documento
}

const propriedades = [
  'font-family', 'font-size', 'font-weight', 'font-style',
  'color', 'background-color', 'text-align', 'text-indent',
  'line-height', 'letter-spacing', 'margin', 'margin-top',
  'margin-bottom', 'margin-left', 'margin-right',
  'padding', 'padding-top', 'padding-bottom', 'padding-left',
  'padding-right', 'border', 'border-top', 'border-bottom',
  'border-left', 'border-right', 'width', 'height',
  'min-height', 'vertical-align', 'text-transform'
]

function aplicarPropriedades(destino: HTMLElement, origem: Element, fontes: Map<string, string>) {
  for (const propriedade of propriedades) {
    const valor = atributo(origem, 'fo', propriedade) || atributo(origem, 'style', propriedade)
    if (valor && !/[;{}]|url\s*\(|expression\s*\(/i.test(valor)) {
      destino.style.setProperty(propriedade, valor)
    }
  }

  const fonte = atributo(origem, 'style', 'font-name')
  if (fonte) destino.style.fontFamily = fontes.get(fonte) || fonte

  const sublinhado = atributo(origem, 'style', 'text-underline-style')
  const riscado = atributo(origem, 'style', 'text-line-through-style')
  const decoracoes: string[] = []

  if (sublinhado && sublinhado !== 'none') decoracoes.push('underline')
  if (riscado && riscado !== 'none') decoracoes.push('line-through')
  if (decoracoes.length) destino.style.textDecorationLine = decoracoes.join(' ')

  const posicao = atributo(origem, 'style', 'text-position')
  if (posicao.startsWith('super')) destino.style.verticalAlign = 'super'
  if (posicao.startsWith('sub')) destino.style.verticalAlign = 'sub'

  const quebra = atributo(origem, 'fo', 'break-before')
  if (quebra === 'page') destino.dataset.quebraPagina = 'true'

  const largura = atributo(origem, 'style', 'column-width')
  if (largura) destino.style.width = largura
}

export function lerOpenDocument(dados: ArrayBuffer): PaginaOpenDocument[] {
  let total = 0

  const entradas = unzipSync(new Uint8Array(dados), {
    filter: entrada => {
      const permitido = /^(content\.xml|styles\.xml|Pictures\/.+\.(png|jpe?g|gif|webp|bmp))$/i.test(entrada.name)
      if (!permitido || entrada.originalSize > 20 * 1024 * 1024) return false
      total += entrada.originalSize
      if (total > 80 * 1024 * 1024) throw new Error('Documento muito complexo.')
      return true
    }
  })

  if (!entradas['content.xml']) throw new Error('Conteúdo indisponível.')

  const conteudo = xml(entradas['content.xml'])
  const estilosXml = entradas['styles.xml'] ? xml(entradas['styles.xml']) : null
  const documentos = estilosXml ? [estilosXml, conteudo] : [conteudo]

  const estilos = new Map<string, Element>()
  const padroes = new Map<string, Element>()
  const fontes = new Map<string, string>()
  const listas = new Map<string, Element>()

  for (const documento of documentos) {
    for (const fonte of elementos(documento, 'style', 'font-face')) {
      fontes.set(
        atributo(fonte, 'style', 'name'),
        atributo(fonte, 'svg', 'font-family')
      )
    }

    for (const estilo of elementos(documento, 'style', 'style')) {
      estilos.set(
        `${atributo(estilo, 'style', 'family')}:${atributo(estilo, 'style', 'name')}`,
        estilo
      )
    }

    for (const estilo of elementos(documento, 'style', 'default-style')) {
      padroes.set(atributo(estilo, 'style', 'family'), estilo)
    }

    for (const lista of elementos(documento, 'text', 'list-style')) {
      listas.set(atributo(lista, 'style', 'name'), lista)
    }
  }

  function aplicarEstilo(destino: HTMLElement, familia: string, nome: string) {
    const cadeia: Element[] = []
    const visitados = new Set<string>()

    while (nome && !visitados.has(nome) && cadeia.length < 40) {
      visitados.add(nome)
      const estilo = estilos.get(`${familia}:${nome}`)
      if (!estilo) break
      cadeia.unshift(estilo)
      nome = atributo(estilo, 'style', 'parent-style-name')
    }

    const padrao = padroes.get(familia)
    if (padrao) cadeia.unshift(padrao)

    for (const estilo of cadeia) {
      for (const propriedade of Array.from(estilo.children)) {
        aplicarPropriedades(destino, propriedade, fontes)
      }
    }
  }

  function imagemInterna(origem: Element) {
    const caminho = atributo(origem, 'xlink', 'href').replace(/^\.\//, '')
    if (!/^Pictures\/.+\.(png|jpe?g|gif|webp|bmp)$/i.test(caminho)) return null

    const bytes = entradas[caminho]
    if (!bytes) return null

    const extensao = caminho.split('.').pop()?.toLowerCase()
    const tipo = extensao === 'jpg' ? 'jpeg' : extensao
    let binario = ''

    for (let i = 0; i < bytes.length; i += 8192) {
      binario += String.fromCharCode(...bytes.subarray(i, i + 8192))
    }

    const imagem = document.createElement('img')
    imagem.src = `data:image/${tipo};base64,${btoa(binario)}`
    imagem.alt = ''
    imagem.style.maxWidth = '100%'
    return imagem
  }

  let processados = 0

  function renderizar(origem: Node, destino: HTMLElement, profundidade = 0) {
    if (++processados > 60000 || profundidade > 100) {
      throw new Error('Documento muito complexo.')
    }

    if (origem.nodeType === Node.TEXT_NODE) {
      destino.append(document.createTextNode(origem.nodeValue ?? ''))
      return
    }

    if (!(origem instanceof Element)) return

    const nome = origem.localName
    const namespace = origem.namespaceURI

    const filhos = (elemento: HTMLElement) => {
      for (const filho of Array.from(origem.childNodes)) {
        renderizar(filho, elemento, profundidade + 1)
      }
    }

    let elemento: HTMLElement | null = null

    if (namespace === ns.text) {
      if (nome === 'p' || nome === 'h') {
        const nivel = Math.max(1, Math.min(6, Number(atributo(origem, 'text', 'outline-level')) || 1))
        elemento = document.createElement(nome === 'h' ? `h${nivel}` : 'p')
        aplicarEstilo(elemento, 'paragraph', atributo(origem, 'text', 'style-name'))
      } else if (nome === 'span' || nome === 'a') {
        elemento = document.createElement('span')
        aplicarEstilo(elemento, 'text', atributo(origem, 'text', 'style-name'))
      } else if (nome === 's') {
        const quantidade = Math.max(1, Math.min(1000, Number(atributo(origem, 'text', 'c')) || 1))
        destino.append(document.createTextNode(' '.repeat(quantidade)))
        return
      } else if (nome === 'tab') {
        destino.append(document.createTextNode('\t'))
        return
      } else if (nome === 'line-break') {
        destino.append(document.createElement('br'))
        return
      } else if (nome === 'list') {
        const estilo = listas.get(atributo(origem, 'text', 'style-name'))
        const numerada = estilo && elementos(estilo, 'text', 'list-level-style-number').length > 0
        elemento = document.createElement(numerada ? 'ol' : 'ul')
      } else if (nome === 'list-item' || nome === 'list-header') {
        elemento = document.createElement('li')
      } else if (nome === 'soft-page-break') {
        return
      } else if (['bookmark', 'bookmark-start', 'bookmark-end', 'change-start', 'change-end'].includes(nome)) {
        return
      }
    }

    if (namespace === ns.table) {
      if (nome === 'table') {
        elemento = document.createElement('table')
        aplicarEstilo(elemento, 'table', atributo(origem, 'table', 'style-name'))
      } else if (nome === 'table-row') {
        elemento = document.createElement('tr')
        aplicarEstilo(elemento, 'table-row', atributo(origem, 'table', 'style-name'))
      } else if (nome === 'table-cell') {
        const celula = document.createElement('td')
        celula.colSpan = Math.max(1, Math.min(100, Number(atributo(origem, 'table', 'number-columns-spanned')) || 1))
        celula.rowSpan = Math.max(1, Math.min(100, Number(atributo(origem, 'table', 'number-rows-spanned')) || 1))
        aplicarEstilo(celula, 'table-cell', atributo(origem, 'table', 'style-name'))
        elemento = celula
      } else if (nome === 'table-column' || nome === 'covered-table-cell') {
        return
      } else if (nome === 'table-header-rows') {
        elemento = document.createElement('thead')
      }
    }

    if (namespace === ns.draw) {
      if (nome === 'image') {
        const imagem = imagemInterna(origem)
        if (imagem) destino.append(imagem)
        return
      }

      if (nome === 'frame') {
        elemento = document.createElement('span')
        elemento.style.display = 'inline-block'
        elemento.style.maxWidth = '100%'

        const largura = atributo(origem, 'svg', 'width')
        const altura = atributo(origem, 'svg', 'height')

        if (largura) elemento.style.width = largura
        if (altura) elemento.style.minHeight = altura

        aplicarEstilo(elemento, 'graphic', atributo(origem, 'draw', 'style-name'))
      } else if (nome === 'text-box') {
        elemento = document.createElement('div')
      }
    }

    if (namespace === ns.office && ['annotation', 'scripts', 'forms'].includes(nome)) return

    if (elemento) {
      filhos(elemento)

      if (elemento.matches('p,h1,h2,h3,h4,h5,h6') && !elemento.childNodes.length) {
        elemento.append(document.createElement('br'))
      }

      destino.append(elemento)
    } else {
      filhos(destino)
    }
  }

  function criarPagina(origem: Element, titulo: string): PaginaOpenDocument {
    const pagina = document.createElement('article')
    pagina.className = 'odf-folha'

    const primeiroParagrafo = elementos(origem, 'text', 'p')[0]
    const estiloParagrafo = primeiroParagrafo
      ? estilos.get(`paragraph:${atributo(primeiroParagrafo, 'text', 'style-name')}`)
      : undefined

    const nomeMestre = estiloParagrafo
      ? atributo(estiloParagrafo, 'style', 'master-page-name')
      : ''

    const mestres = estilosXml ? elementos(estilosXml, 'style', 'master-page') : []
    const mestre = mestres.find(item => atributo(item, 'style', 'name') === nomeMestre) ?? mestres[0]

    const nomeLayout = mestre ? atributo(mestre, 'style', 'page-layout-name') : ''

    const layouts = documentos.flatMap(documento => elementos(documento, 'style', 'page-layout'))
    const layout = layouts.find(item => atributo(item, 'style', 'name') === nomeLayout) ?? layouts[0]
    const propriedadesPagina = layout ? elementos(layout, 'style', 'page-layout-properties')[0] : undefined

    if (propriedadesPagina) {
      const largura = atributo(propriedadesPagina, 'fo', 'page-width')
      const altura = atributo(propriedadesPagina, 'fo', 'page-height')

      if (largura) pagina.style.width = largura
      if (altura) pagina.style.minHeight = altura

      for (const lado of ['top', 'right', 'bottom', 'left']) {
        const margem = atributo(propriedadesPagina, 'fo', `margin-${lado}`) || atributo(propriedadesPagina, 'fo', 'margin')
        if (margem) pagina.style.setProperty(`padding-${lado}`, margem)
      }
    }

    aplicarEstilo(pagina, 'paragraph', '')

    for (const filho of Array.from(origem.childNodes)) {
      renderizar(filho, pagina)
    }

    return { titulo, html: pagina.outerHTML }
  }

  const desenhos = elementos(conteudo, 'draw', 'page')

  if (desenhos.length) {
    return desenhos.map((desenho, indice) =>
      criarPagina(desenho, atributo(desenho, 'draw', 'name') || `Página ${indice + 1}`)
    )
  }

  const corpo = elementos(conteudo, 'office', 'text')[0] ?? elementos(conteudo, 'office', 'body')[0]

  if (!corpo) throw new Error('Documento sem conteúdo visualizável.')

  return [criarPagina(corpo, 'Documento')]
}