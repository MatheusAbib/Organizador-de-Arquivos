import type { Arquivo } from '@/types/arquivo'

export function extensaoArquivo(arquivo: Arquivo) {
  return arquivo.nome_original.split('.').pop()?.toLowerCase() ?? ''
}

export function formatoVisualizacao(arquivo: Arquivo) {
  const ext = extensaoArquivo(arquivo)

  if (['md', 'markdown'].includes(ext)) return 'markdown'
  if (['json', 'xml'].includes(ext)) return 'estruturado'
  if (['ttf', 'otf', 'woff', 'woff2'].includes(ext)) return 'fonte'
  if (arquivo.tipo_arquivo === 'video') return 'video'
  if (arquivo.tipo_arquivo === 'audio') return 'audio'
  if (arquivo.tipo_arquivo === 'codigo' && ext !== 'class') return 'codigo'
  if (['txt', 'log', 'sql', 'yaml', 'yml', 'toml', 'ini', 'cfg', 'conf', 'config'].includes(ext)) return 'codigo'

  return null
}

export function podeVisualizar(arquivo: Arquivo) {
  return ['pbix', 'pbit', 'odt', 'ott', 'ods', 'ots', 'odp', 'otp', 'odg', 'otg', 'odf'].includes(extensaoArquivo(arquivo)) ||
    Boolean(formatoVisualizacao(arquivo)) ||
    ['imagem', 'texto', 'pdf', 'word', 'excel', 'powerpoint'].includes(arquivo.tipo_arquivo)
}