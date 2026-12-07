import { obterEstiloTipo } from '@/utils/tiposArquivo'
import formatos from '@/utils/formatos.json'

export function IconeTipoArquivo({ nome, className = '' }: { nome: string; className?: string }) {
  const extensao = nome.includes('.') ? nome.split('.').pop()?.toLowerCase() ?? '' : ''
  const tipo = formatos.find(f => f.extensoes.includes(extensao))?.id ?? 'outros'
  const estilo = obterEstiloTipo(tipo as Parameters<typeof obterEstiloTipo>[0])

  return (
    <span
      className={`gestao-icone-tipo ${className}`}
      style={{ color: estilo.cor, background: `${estilo.cor}19` }}
      aria-hidden="true"
    >
      {estilo.icone}
    </span>
  )
}