import { VisualizadorEspecial } from './VisualizadorEspecial'
import { formatoVisualizacao, extensaoArquivo } from '@/utils/formatosVisualizacao'
import { VisualizadorOpenDocument } from './VisualizadorOpenDocument'
import { VisualizadorPowerBI } from './VisualizadorPowerBI'
import type { Arquivo } from '@/types/arquivo'
import { VisualizadorImagem } from './VisualizadorImagem'
import { VisualizadorTexto } from './VisualizadorTexto'
import { VisualizadorPDF } from './VisualizadorPDF'
import { VisualizadorWord } from './VisualizadorWord'
import { VisualizadorExcel } from './VisualizadorExcel'
import { VisualizadorPowerPoint } from './VisualizadorPowerPoint'

interface VisualizadorArquivoProps {
  arquivo: Arquivo | null
  onClose: () => void
  onBaixar?: (arquivo: Arquivo) => void
}

export function VisualizadorArquivo({ arquivo, onClose, onBaixar }: VisualizadorArquivoProps) {
  if (!arquivo) return null

  const ext = extensaoArquivo(arquivo)

  if (['pbix', 'pbit'].includes(ext)) {
    return <VisualizadorPowerBI key={arquivo.nome_arquivo} arquivo={arquivo} onClose={onClose} onBaixar={onBaixar} />
  }

  if (['ods', 'ots'].includes(ext)) {
    return <VisualizadorExcel key={arquivo.nome_arquivo} arquivo={arquivo} onClose={onClose} onBaixar={onBaixar} />
  }

  if (['odt', 'ott', 'odp', 'otp', 'odg', 'otg', 'odf'].includes(ext)) {
    return <VisualizadorOpenDocument key={arquivo.nome_arquivo} arquivo={arquivo} onClose={onClose} onBaixar={onBaixar} />
  }

  if (formatoVisualizacao(arquivo)) {
    return <VisualizadorEspecial key={arquivo.id} arquivo={arquivo} onClose={onClose} onBaixar={onBaixar} />
  }

  if (arquivo.tipo_arquivo === 'imagem') {
    return <VisualizadorImagem arquivo={arquivo} onClose={onClose} onBaixar={onBaixar} />
  }

  if (arquivo.tipo_arquivo === 'texto') {
    return <VisualizadorTexto arquivo={arquivo} onClose={onClose} onBaixar={onBaixar} />
  }

  if (arquivo.tipo_arquivo === 'pdf') {
    return <VisualizadorPDF arquivo={arquivo} onClose={onClose} onBaixar={onBaixar} />
  }

  if (arquivo.tipo_arquivo === 'word') {
    return <VisualizadorWord arquivo={arquivo} onClose={onClose} onBaixar={onBaixar} />
  }

  if (arquivo.tipo_arquivo === 'excel') {
    return <VisualizadorExcel arquivo={arquivo} onClose={onClose} onBaixar={onBaixar} />
  }

  if (arquivo.tipo_arquivo === 'powerpoint') {
    return <VisualizadorPowerPoint arquivo={arquivo} onClose={onClose} onBaixar={onBaixar} />
  }

  return null
}
