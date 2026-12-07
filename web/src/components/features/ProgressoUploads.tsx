import { useEffect } from 'react'
import { FiCheckCircle, FiAlertCircle, FiUploadCloud, FiX } from 'react-icons/fi'
import './Produtividade.css'

export interface Envio {
  id: string
  nome: string
  progresso: number
  estado: 'aguardando' | 'enviando' | 'processando' | 'concluido' | 'erro'
}

const estados = {
  aguardando: 'Aguardando envio',
  enviando: 'Enviando',
  processando: 'Processando arquivo',
  concluido: 'Concluído',
  erro: 'Falha no envio'
}

export function ProgressoUploads({ envios, onLimpar }: { envios: Envio[]; onLimpar: () => void }) {
  const ativos = envios.some(e => e.estado === 'aguardando' || e.estado === 'enviando' || e.estado === 'processando')
  const falhas = envios.some(e => e.estado === 'erro')
  const finalizados = envios.filter(e => e.estado === 'concluido' || e.estado === 'erro').length

  useEffect(() => {
    if (!envios.length || ativos || falhas) return

    const timer = window.setTimeout(onLimpar, 700)

    return () => window.clearTimeout(timer)
  }, [envios, ativos, falhas, onLimpar])

  if (!envios.length) return null

  return (
    <aside className="produtividade-envio-flutuante" aria-label="Progresso dos envios" aria-live="polite">
      <header className="produtividade-envio-cabecalho">
        <div className="produtividade-envio-titulo">
          <FiUploadCloud />
          <div>
            <strong>{ativos ? 'Enviando arquivos' : falhas ? 'Envio finalizado com falhas' : 'Envio concluído'}</strong>
            <small>{finalizados} de {envios.length} arquivos</small>
          </div>
        </div>

        {!ativos && (
          <button type="button" onClick={onLimpar} aria-label="Fechar progresso">
            <FiX />
          </button>
        )}
      </header>

      <div className="produtividade-upload-lista">
        {envios.map(envio => (
          <div key={envio.id} className={`produtividade-upload ${envio.estado}`}>
            <div className="produtividade-upload-info">
              <strong title={envio.nome}>{envio.nome}</strong>
              {envio.estado === 'concluido'
                ? <FiCheckCircle />
                : envio.estado === 'erro'
                  ? <FiAlertCircle />
                  : <span>{envio.progresso}%</span>}
            </div>

            <progress max={100} value={envio.progresso} aria-label={envio.nome} />
            <small>{estados[envio.estado]}</small>
          </div>
        ))}
      </div>
    </aside>
  )
}