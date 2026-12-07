import type { ReactNode } from 'react'
import { FiInfo, FiSidebar } from 'react-icons/fi'
import { CaminhoPastas } from './CaminhoPastas'
import type { Pasta } from '@/types/arquivo'
import './CabecalhoArquivos.css'

interface CabecalhoArquivosProps {
  onInformacoes?: () => void
  acoes?: ReactNode
  modoSelecao?: boolean
  caminhoPastas: Pasta[]
  compartilhado?: boolean
  onRaiz: () => void
  onPasta: (id: number) => void
  onPastas: () => void

  pastasAbertas: boolean
}

export function CabecalhoArquivos({
  onInformacoes,
  acoes,
  modoSelecao = false,
  caminhoPastas,
  compartilhado = false,
  onRaiz,
  onPasta,
  onPastas,

  pastasAbertas
}: CabecalhoArquivosProps) {
  return (
    <header className={`cabecalho-arquivos ${modoSelecao ? 'cabecalho-modo-selecao' : 'cabecalho-modo-normal'}`}>
      <div className="cabecalho-localizacao">
        <CaminhoPastas
          pastas={caminhoPastas}
          onRaiz={onRaiz}
          onPasta={onPasta}
          compartilhado={compartilhado}
        />
      </div>

      <div className="cabecalho-arquivos-controles">
        {acoes}
      </div>

      <div className="dashboard-caminho-acoes">
        {onInformacoes && (
          <button
            type="button"
            className="cabecalho-arquivos-acao cabecalho-informacoes"
            onClick={onInformacoes}
            title="Formatos suportados e atalhos de teclado"
            aria-label="Formatos suportados e atalhos de teclado"
          >
            <FiInfo />
          </button>
        )}
        <div id="cabecalho-duplicados" />


        <button
          type="button"
          className="cabecalho-arquivos-acao"
          onClick={onPastas}
          aria-expanded={pastasAbertas}
          aria-controls="dashboard-pastas"
        >
          <FiSidebar />
          <span>{pastasAbertas ? 'Ocultar pastas' : 'Mostrar pastas'}</span>
        </button>
      </div>
    </header>
  )
}