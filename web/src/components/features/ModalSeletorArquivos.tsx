
import { useEffect, useMemo, useState } from 'react'
import {
  FiAlertTriangle,
  FiArrowRight,
  FiCheck,
  FiCheckSquare,
  FiCopy,
  FiFolder,
  FiMove,
  FiSearch,
  FiSquare
} from 'react-icons/fi'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/hooks/useToast'
import { moverArquivo } from '@/services/arquivos'
import { ImagemCarregando } from '@/components/ui/ImagemCarregando'
import type { Arquivo, Pasta } from '@/types/arquivo'
import { formatarTamanho, obterUrlArquivo } from '@/utils/formatadores'
import { obterEstiloTipo } from '@/utils/tiposArquivo'
import './ModalSeletorArquivos.css'

interface ModalSeletorArquivosProps {
  aberto: boolean
  onFechar: () => void
  pastaDestinoId: number | null
  arquivosDisponiveis: Arquivo[]
  pastas: Pasta[]
  onAdicionados: (idsAdicionados: number[]) => void
}

export function ModalSeletorArquivos({
  aberto,
  onFechar,
  pastaDestinoId,
  arquivosDisponiveis,
  pastas,
  onAdicionados
}: ModalSeletorArquivosProps) {
  const toast = useToast()
  const [busca, setBusca] = useState('')
  const [selecionados, setSelecionados] = useState<Set<number>>(new Set())
  const [adicionando, setAdicionando] = useState(false)
  const [confirmando, setConfirmando] = useState(false)

  useEffect(() => {
    if (!aberto) return
    setBusca('')
    setSelecionados(new Set())
    setConfirmando(false)
  }, [aberto, pastaDestinoId])

  const pastasPorId = useMemo(
    () => new Map(pastas.map(pasta => [pasta.id, pasta])),
    [pastas]
  )

  function caminhoPasta(id: number | null): string {
    if (id === null) return 'Raiz'

    const nomes: string[] = []
    const visitadas = new Set<number>()
    let atual: number | null = id

    while (atual !== null && !visitadas.has(atual)) {
      visitadas.add(atual)
      const pasta = pastasPorId.get(atual)

      if (!pasta) {
        nomes.unshift('Pasta desconhecida')
        break
      }

      nomes.unshift(pasta.nome)
      atual = pasta.pasta_pai_id
    }

    return nomes.join(' / ')
  }

  const destino = caminhoPasta(pastaDestinoId)

  const candidatos = useMemo(() => {
    const ids = new Set<number>()

    return arquivosDisponiveis.filter(arquivo => {
      if (ids.has(arquivo.id)) return false
      ids.add(arquivo.id)
      return arquivo.pasta_id !== pastaDestinoId
    })
  }, [arquivosDisponiveis, pastaDestinoId])

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase()

    if (!termo) return candidatos

    return candidatos.filter(arquivo =>
      `${arquivo.nome_original} ${caminhoPasta(arquivo.pasta_id)}`
        .toLowerCase()
        .includes(termo)
    )
  }, [candidatos, busca, pastasPorId])

  const arquivosSelecionados = useMemo(
    () => candidatos.filter(arquivo => selecionados.has(arquivo.id)),
    [candidatos, selecionados]
  )

  const arquivosDeOutrasPastas = arquivosSelecionados.filter(
    arquivo => arquivo.pasta_id !== null
  )

  const todosSelecionados =
    filtrados.length > 0 &&
    filtrados.every(arquivo => selecionados.has(arquivo.id))

  function alternar(id: number) {
    setSelecionados(atual => {
      const novos = new Set(atual)

      if (novos.has(id)) novos.delete(id)
      else novos.add(id)

      return novos
    })
  }

  function alternarTodos() {
    setSelecionados(atual => {
      const novos = new Set(atual)

      if (filtrados.every(arquivo => novos.has(arquivo.id))) {
        filtrados.forEach(arquivo => novos.delete(arquivo.id))
      } else {
        filtrados.forEach(arquivo => novos.add(arquivo.id))
      }

      return novos
    })
  }

  function solicitarAdicao() {
    if (arquivosSelecionados.length === 0 || adicionando) return

    if (arquivosDeOutrasPastas.length > 0) {
      setConfirmando(true)
      return
    }

    void adicionarSelecionados()
  }

  async function adicionarSelecionados() {
    if (arquivosSelecionados.length === 0 || adicionando) return

    setAdicionando(true)

    const idsOk: number[] = []
    let falhas = 0

    for (const arquivo of arquivosSelecionados) {
      try {
        await moverArquivo(arquivo.id, pastaDestinoId)
        idsOk.push(arquivo.id)
      } catch {
        falhas++
      }
    }

    setAdicionando(false)
    setConfirmando(false)

    if (idsOk.length > 0) {
      onAdicionados(idsOk)

      toast.sucesso(
        `${idsOk.length} arquivo${idsOk.length > 1 ? 's' : ''} movido${idsOk.length > 1 ? 's' : ''} com sucesso`
      )

      setSelecionados(new Set())
      onFechar()
    }

    if (falhas > 0) {
      toast.erro(
        `${falhas} arquivo${falhas > 1 ? 's' : ''} não ${falhas > 1 ? 'puderam' : 'pôde'} ser movido${falhas > 1 ? 's' : ''}`
      )
    }
  }

  function fechar() {
    if (adicionando) return
    setConfirmando(false)
    onFechar()
  }

  return (
    <>
      <Modal
        open={aberto}
        onClose={fechar}
        title="Adicionar arquivos existentes"
        icon={<FiCopy />}
        size="lg"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={fechar}
              disabled={adicionando}
            >
              Cancelar
            </Button>

            <Button
              onClick={solicitarAdicao}
              loading={adicionando}
              loadingText="Movendo..."
              disabled={arquivosSelecionados.length === 0}
              icon={<FiMove />}
            >
              Mover para esta pasta
              {arquivosSelecionados.length > 0
                ? ` (${arquivosSelecionados.length})`
                : ''}
            </Button>
          </>
        }
      >
        <div className="seletor-conteudo">
          <div className="seletor-destino">
            <span className="seletor-destino-label">
              Pasta de destino
            </span>

            <span className="seletor-destino-caminho">
              <FiFolder />
              {destino}
            </span>
          </div>

          <div className="seletor-busca">
            <FiSearch className="seletor-busca-icon" />

            <input
              type="text"
              className="seletor-busca-input"
              placeholder="Buscar por nome ou pasta..."
              value={busca}
              onChange={e => setBusca(e.target.value)}
              disabled={adicionando}
            />
          </div>

          {filtrados.length > 0 && (
            <button
              type="button"
              className="seletor-todos"
              onClick={alternarTodos}
              disabled={adicionando}
            >
              {todosSelecionados ? <FiCheckSquare /> : <FiSquare />}
              {todosSelecionados ? 'Desmarcar visíveis' : 'Selecionar visíveis'}
            </button>
          )}

          <div className="seletor-lista">
            {filtrados.length === 0 ? (
              <div className="seletor-vazio">
                <FiFolder />
                <p>Nenhum arquivo disponível</p>
                <small>
                  {busca
                    ? 'Tente buscar por outro nome ou pasta'
                    : 'Não há arquivos em outros locais para transferir'}
                </small>
              </div>
            ) : (
              filtrados.map(arquivo => {
                const estilo = obterEstiloTipo(arquivo.tipo_arquivo)
                const marcado = selecionados.has(arquivo.id)

                return (
                  <button
                    key={arquivo.id}
                    type="button"
                    className={`seletor-item ${marcado ? 'seletor-item-marcado' : ''}`}
                    onClick={() => alternar(arquivo.id)}
                    disabled={adicionando}
                    aria-pressed={marcado}
                  >
                    <span className="seletor-checkbox">
                      {marcado ? <FiCheckSquare /> : <FiSquare />}
                    </span>

                    <span className="seletor-preview">
                      {arquivo.tipo_arquivo === 'imagem' ? (
                        <ImagemCarregando
                          src={obterUrlArquivo(arquivo.nome_arquivo)}
                          alt=""
                        />
                      ) : (
                        <span style={{ color: estilo.cor }}>
                          {estilo.icone}
                        </span>
                      )}
                    </span>

                    <span className="seletor-info">
                      <span className="seletor-nome">
                        {arquivo.nome_original}
                      </span>

                      <span className="seletor-meta">
                        <span style={{ color: estilo.cor }}>
                          {estilo.label}
                        </span>
                        <span>·</span>
                        <span>{formatarTamanho(arquivo.tamanho)}</span>
                      </span>

                      <span className="seletor-origem">
                        <FiFolder />
                        {caminhoPasta(arquivo.pasta_id)}
                      </span>
                    </span>
                  </button>
                )
              })
            )}
          </div>

          {arquivosSelecionados.length > 0 && (
            <div className="seletor-resumo">
              <FiCheckSquare />
              <span>
                {arquivosSelecionados.length}{' '}
                {arquivosSelecionados.length === 1
                  ? 'arquivo selecionado'
                  : 'arquivos selecionados'}
              </span>
            </div>
          )}
        </div>
      </Modal>

      <Modal
        open={aberto && confirmando}
        onClose={() => {
          if (!adicionando) setConfirmando(false)
        }}
        title="Confirmar transferência"
        icon={<FiAlertTriangle />}
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setConfirmando(false)}
              disabled={adicionando}
            >
              Voltar
            </Button>

            <Button
              onClick={() => void adicionarSelecionados()}
              loading={adicionando}
              loadingText="Transferindo..."
              icon={<FiCheck />}
            >
              Confirmar transferência
            </Button>
          </>
        }
      >
        <div className="seletor-confirmacao">
          <p className="seletor-confirmacao-descricao">
            {arquivosDeOutrasPastas.length === 1
              ? 'Este arquivo já está em outra pasta. Deseja transferi-lo para o destino selecionado?'
              : `${arquivosDeOutrasPastas.length} arquivos já estão em outras pastas. Deseja transferi-los para o destino selecionado?`}
          </p>

          <div className="seletor-confirmacao-destino">
            <span>Nova pasta</span>
            <strong>
              <FiFolder />
              {destino}
            </strong>
          </div>

          <div className="seletor-confirmacao-lista">
            {arquivosSelecionados.map(arquivo => (
              <div
                key={arquivo.id}
                className="seletor-confirmacao-item"
              >
                <strong>{arquivo.nome_original}</strong>

                <div className="seletor-confirmacao-trajeto">
                  <span>{caminhoPasta(arquivo.pasta_id)}</span>
                  <FiArrowRight />
                  <span>{destino}</span>
                </div>
              </div>
            ))}
          </div>

          <p className="seletor-confirmacao-aviso">
            <FiAlertTriangle />
            Os arquivos serão movidos, não duplicados.
          </p>
        </div>
      </Modal>
    </>
  )
}
