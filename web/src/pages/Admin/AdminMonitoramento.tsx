import { useEffect, useState } from 'react'
import { FiHardDrive, FiRefreshCw, FiUsers, FiTrendingUp } from 'react-icons/fi'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { api } from '@/services/api'
import { formatarTamanho } from '@/utils/formatadores'

interface Medicao {
  dia: string
  usuarios: number
  armazenamento: number
}

interface Monitoramento {
  disco: {
    total: number
    usado: number
    disponivel: number
  }
  organizador: number
  arquivosCadastrados: number
  ambiente: 'producao' | 'local'
  historico: Medicao[]
}

function Grafico({ titulo, dados, campo }: {
  titulo: string
  dados: Medicao[]
  campo: 'usuarios' | 'armazenamento'
}) {
  const maximo = Math.max(1, ...dados.map(item => item[campo]))
  const pontos = dados.map((item, indice) => ({
    x: dados.length === 1 ? 50 : 8 + indice / (dados.length - 1) * 84,
    y: 88 - item[campo] / maximo * 76,
    item
  }))
  const formatar = (valor: number) => campo === 'usuarios'
    ? String(valor)
    : formatarTamanho(valor)

  return (
    <section className="admin-metrica-card">
      <h3>{campo === 'usuarios' ? <FiUsers /> : <FiTrendingUp />}{titulo}</h3>
      <strong className="admin-metrica-valor">
        {formatar(dados.at(-1)?.[campo] ?? 0)}
      </strong>

      {dados.length > 0 ? (
        <>
          <div className="admin-grafico">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={titulo}>
              {[12, 31, 50, 69, 88].map(y => (
                <line key={y} x1="0" y1={y} x2="100" y2={y}
                  stroke="var(--border-base)" strokeWidth=".4" />
              ))}
              {pontos.length > 1 && (
                <>
                  <polygon
                    points={`${pontos[0].x},88 ${pontos.map(p => `${p.x},${p.y}`).join(' ')} ${pontos[pontos.length - 1].x},88`}
                    fill="currentColor"
                    opacity=".09"
                  />
                  <polyline
                    points={pontos.map(p => `${p.x},${p.y}`).join(' ')}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    vectorEffect="non-scaling-stroke"
                    strokeLinejoin="round"
                  />
                </>
              )}
              {pontos.map(p => (
                <circle key={p.item.dia} cx={p.x} cy={p.y} r="1.2" fill="currentColor">
                  <title>{p.item.dia}: {formatar(p.item[campo])}</title>
                </circle>
              ))}
            </svg>
          </div>
          <div className="admin-grafico-datas">
            <span>{dados[0].dia.split('-').reverse().join('/')}</span>
            <span>{dados[dados.length - 1].dia.split('-').reverse().join('/')}</span>
          </div>
          {dados.length === 1 && (
            <small>Primeira medição registrada. O histórico será preenchido automaticamente.</small>
          )}
        </>
      ) : <p>Nenhuma medição disponível.</p>}
    </section>
  )
}

export function AdminMonitoramento() {
  const [dias, setDias] = useState(30)
  const [dados, setDados] = useState<Monitoramento | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState(false)
  const [versao, setVersao] = useState(0)

  useEffect(() => {
    let ativo = true
    setCarregando(true)
    setErro(false)

    api.get<Monitoramento>('/admin/monitoramento', { params: { dias } })
      .then(({ data }) => { if (ativo) setDados(data) })
      .catch(() => { if (ativo) setErro(true) })
      .finally(() => { if (ativo) setCarregando(false) })

    return () => { ativo = false }
  }, [dias, versao])

  if (carregando) return <Spinner />
  if (erro || !dados) return (
    <div className="admin-metrica-card">
      <p>Não foi possível carregar o monitoramento.</p>
      <Button onClick={() => setVersao(v => v + 1)}>Tentar novamente</Button>
    </div>
  )

  const { disco } = dados
  const ambienteLocal = dados.ambiente === 'local'
  const percentualOrganizador = disco.total > 0
    ? dados.organizador / disco.total * 100
    : 0
  const percentual = disco.total > 0 ? disco.usado / disco.total * 100 : 0

  return (
    <div className="admin-monitoramento">
      <div className="admin-metrica-cabecalho admin-armazenamento-cabecalho">
        <h2>Armazenamento</h2>
        <Button variant="secondary" size="sm" icon={<FiRefreshCw />}
          onClick={() => setVersao(v => v + 1)}>
          Atualizar
        </Button>
      </div>

      <div className="admin-armazenamento-grid">
      <section className="admin-metrica-card">
        <div className="admin-metrica-cabecalho">
          <h3><FiHardDrive /> Armazenamento do Organizador</h3>
          <span className="admin-ambiente">
            {ambienteLocal ? 'Ambiente local' : 'Produção'}
          </span>
        </div>

        <strong className="admin-metrica-valor">
          {formatarTamanho(dados.organizador)}
        </strong>

        <div className="admin-disco-barra">
          <div style={{ width: `${Math.min(100, percentualOrganizador)}%` }} />
        </div>

        <div className="admin-grafico-datas">
          <span>{percentualOrganizador.toFixed(2)}% da capacidade total do disco</span>
        </div>

        <div className="admin-disco-detalhes">
          <div>
            <small>Arquivos registrados no banco</small>
            <strong>{formatarTamanho(dados.arquivosCadastrados)}</strong>
          </div>
          <div>
            <small>Diferença entre disco e banco</small>
            <strong>
              {dados.organizador < dados.arquivosCadastrados ? '-' : ''}
              {formatarTamanho(Math.abs(dados.organizador - dados.arquivosCadastrados))}
            </strong>
          </div>
        </div>

        <small className="admin-armazenamento-nota">
          Inclui todos os arquivos físicos do diretório de armazenamento do Organizador.
        </small>
      </section>
      <section className="admin-metrica-card">
        <div className="admin-metrica-cabecalho">
          <h3>
            <FiHardDrive />
            {ambienteLocal ? 'Armazenamento geral do computador' : 'Armazenamento geral do servidor'}
          </h3>
          <span className="admin-ambiente">
            {ambienteLocal ? 'Ambiente local' : 'Produção'}
          </span>
        </div>
        <strong className="admin-metrica-valor">
          {formatarTamanho(disco.usado)} <small>de {formatarTamanho(disco.total)}</small>
        </strong>
        <div className="admin-disco-barra" role="progressbar"
          aria-label="Disco ocupado" aria-valuenow={Math.round(percentual)}
          aria-valuemin={0} aria-valuemax={100}>
          <div style={{ width: `${Math.min(100, percentual)}%`, background: percentual >= 90 ? 'var(--admin-disco-critico)' : percentual >= 70 ? 'var(--admin-disco-atencao)' : 'var(--admin-disco-normal)' }} />
        </div>
        <div className="admin-grafico-datas">
          <span>{percentual.toFixed(1)}% ocupado</span>
          <span>{formatarTamanho(disco.disponivel)} disponível</span>
        </div>
        <div className="admin-disco-detalhes">
          <div>
            <small>Capacidade total</small>
            <strong>{formatarTamanho(disco.total)}</strong>
          </div>
          <div><small>Espaço disponível no disco</small><strong>{formatarTamanho(disco.disponivel)}</strong></div>
        </div>
        <small className="admin-armazenamento-nota">
          {ambienteLocal
            ? 'Capacidade compartilhada com os demais arquivos do computador.'
            : 'Capacidade compartilhada com os demais sistemas do servidor.'}
        </small>
      </section>

      </div>

      <div className="admin-metrica-cabecalho">
        <h2>Histórico de crescimento</h2>
        <div className="admin-periodos">
          {[7, 30, 180, 365].map(periodo => (
            <Button key={periodo} size="sm"
              variant={dias === periodo ? 'primary' : 'secondary'}
              onClick={() => setDias(periodo)}>
              {periodo === 180 ? '6 meses' : periodo === 365 ? '12 meses' : `${periodo} dias`}
            </Button>
          ))}
        </div>
      </div>

      <div className="admin-graficos-grid">
        <Grafico titulo="Crescimento de usuários" dados={dados.historico} campo="usuarios" />
        <Grafico titulo="Crescimento do armazenamento do Organizador" dados={dados.historico} campo="armazenamento" />
      </div>
    </div>
  )
}