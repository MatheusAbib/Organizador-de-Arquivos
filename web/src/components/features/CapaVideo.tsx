import { useRef, useState } from 'react'
import { FiImage, FiRefreshCw, FiSave } from 'react-icons/fi'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import { useCapasVideos } from '@/hooks/useCapasVideos'
import { obterUrlArquivo } from '@/utils/formatadores'
import type { Arquivo } from '@/types/arquivo'
import './CapaVideo.css'

export function CapaVideo({ arquivo }: { arquivo: Arquivo }) {
  const { usuario } = useAuth()
  const { capas, salvar, restaurar } = useCapasVideos(
    arquivo.tipo_arquivo === 'video' &&
    Number(usuario?.id) === Number(arquivo.usuario_id)
  )
  const toast = useToast()
  const video = useRef<HTMLVideoElement>(null)
  const [aberto, setAberto] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [pronto, setPronto] = useState(false)
  const [segundo, setSegundo] = useState(0)
  const [erro, setErro] = useState(false)

  const capa = capas.find(c =>
    c.arquivo_id === arquivo.id &&
    c.nome_arquivo === arquivo.nome_arquivo
  )

  if (arquivo.tipo_arquivo !== 'video' || Number(usuario?.id) !== Number(arquivo.usuario_id)) {
    return null
  }

  function abrir() {
    setSegundo(capa?.segundo ?? 0)
    setPronto(false)
    setErro(false)
    setAberto(true)
  }

  async function confirmar() {
    const elemento = video.current
    if (!elemento || !pronto || ocupado || elemento.seeking) return

    elemento.pause()
    setOcupado(true)

    try {
      await salvar(arquivo.id, arquivo.nome_arquivo, elemento.currentTime)
      toast.sucesso('Capa do vídeo atualizada!')
      setAberto(false)
    } catch {
      toast.erro('Não foi possível salvar a capa.')
    } finally {
      setOcupado(false)
    }
  }

  async function remover() {
    setOcupado(true)

    try {
      await restaurar(arquivo.id)
      toast.sucesso('Capa automática restaurada!')
    } catch {
      toast.erro('Não foi possível restaurar a capa.')
    } finally {
      setOcupado(false)
    }
  }

  return (
    <div className="capa-video-acoes">
      <Button variant="secondary" fullWidth icon={<FiImage />} onClick={abrir}>
        Alterar capa
      </Button>

      {capa && (
        <Button variant="ghost" fullWidth icon={<FiRefreshCw />} disabled={ocupado} onClick={() => void remover()}>
          Restaurar capa automática
        </Button>
      )}

      {aberto && (
        <Modal
          open
          title="Alterar capa do vídeo"
          icon={<FiImage />}
          size="lg"
          onClose={() => { if (!ocupado) setAberto(false) }}
          footer={
            <>
              <Button variant="secondary" disabled={ocupado} onClick={() => setAberto(false)}>Cancelar</Button>
              <Button icon={<FiSave />} loading={ocupado} disabled={!pronto || erro} onClick={() => void confirmar()}>
                Salvar capa
              </Button>
            </>
          }
        >
          <div className="capa-video-editor">
            <p>Escolha o momento do vídeo que deseja utilizar como capa.</p>

            <video
              ref={video}
              src={arquivo.url_visualizacao ?? obterUrlArquivo(arquivo.nome_arquivo)}
              controls
              playsInline
              preload="metadata"
              onLoadedMetadata={e => {
                const elemento = e.currentTarget
                elemento.currentTime = Math.min(capa?.segundo ?? 0, Math.max(0, elemento.duration - .05))
              }}
              onLoadedData={() => setPronto(true)}
              onSeeking={() => setPronto(false)}
              onSeeked={() => setPronto(true)}
              onTimeUpdate={e => setSegundo(e.currentTarget.currentTime)}
              onError={() => { setErro(true); setPronto(false) }}
            />

            {erro ? (
              <p role="alert">Não foi possível carregar o vídeo.</p>
            ) : (
              <div className="capa-video-posicao">
                <span>Quadro selecionado</span>
                <strong>{Math.floor(segundo / 60)}:{String(Math.floor(segundo % 60)).padStart(2, '0')}</strong>
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  )
}