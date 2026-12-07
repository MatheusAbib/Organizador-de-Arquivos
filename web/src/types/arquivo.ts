export type TipoArquivo =
  | 'pdf'
  | 'word'
  | 'excel'
  | 'powerpoint'
  | 'powerbi'
  | 'imagem'
  | 'texto'
  | 'video'
  | 'audio'
  | 'compactado'
  | 'codigo'
  | 'dados'
  | 'banco_dados'
  | 'design'
  | 'cad'
  | 'fonte'
  | 'libreoffice'
  | 'ebook'
  | 'executavel'
  | 'disco'
  | 'certificado'
  | 'outros'

export interface Arquivo {
  id: number
  usuario_id: number
  nome_original: string
  nome_arquivo: string
  url_visualizacao?: string
  tipo_arquivo: TipoArquivo
  tamanho: number
  data_upload: string
  pasta_id: number | null
  comentario: string | null
  favorito: 0 | 1 | boolean
}

export interface Pasta {
  id: number
  usuario_id: number
  nome: string
  pasta_pai_id: number | null
  favorito: 0 | 1 | boolean
  data_criacao: string
}