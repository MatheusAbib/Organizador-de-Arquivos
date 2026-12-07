import { api } from './api'

export interface ItemDownload {
  id: number
  tipo: 'arquivos' | 'pastas'
}

interface DownloadPreparado {
  url: string
  nome: string
  tamanho: number
  validade: number
}

export async function baixarZip(itens: ItemDownload[]): Promise<void> {
  const { data } = await api.post<DownloadPreparado>(
    '/downloads/lote',
    { itens }
  )

  if (!/^\/api\/downloads\/temporario\/[a-f0-9]{64}$/.test(data.url)) {
    throw new Error('Endereço de download inválido')
  }

  const link = document.createElement('a')

  link.href = data.url
  link.download = data.nome
  link.referrerPolicy = 'no-referrer'
  link.style.display = 'none'

  document.body.appendChild(link)
  link.click()
  link.remove()
}