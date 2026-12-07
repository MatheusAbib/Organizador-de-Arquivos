import { useEffect, useState } from 'react'
import { FiStar } from 'react-icons/fi'
import { Modal } from '@/components/ui/Modal'
import { EstadoVazio } from '@/components/ui/EstadoVazio'
import { CardArquivo } from '@/components/features/CardArquivo'
import { Spinner } from '@/components/ui/Spinner'
import { useFavoritos } from '@/hooks/useFavoritos'
import { useAuth } from '@/hooks/useAuth'
import { listarArquivos, listarArquivosEmPastas } from '@/services/arquivos'
import type { Arquivo } from '@/types/arquivo'
import './ModalFavoritos.css'

export function ModalFavoritos() {
  const {
    modalAberto,
    fecharModal,
    abrirArquivo,
    alternarFavorito
  } = useFavoritos()

  const { usuario } = useAuth()
  const [favoritos, setFavoritos] = useState<Arquivo[]>([])
  const [carregando, setCarregando] = useState(false)

  useEffect(() => {
    if (!modalAberto || !usuario) return

    let cancelado = false
    setCarregando(true)

    Promise.all([
      listarArquivos(usuario.id),
      listarArquivosEmPastas(usuario.id)
    ])
      .then(([raiz, arquivosPastas]) => {
        if (cancelado) return

        const unicos = new Map<number, Arquivo>()

        for (const arquivo of [...raiz, ...arquivosPastas]) {
          unicos.set(arquivo.id, arquivo)
        }

        setFavoritos(
          [...unicos.values()].filter(
            arquivo => arquivo.favorito === 1 || arquivo.favorito === true
          )
        )
      })
      .catch(() => {
        if (!cancelado) setFavoritos([])
      })
      .finally(() => {
        if (!cancelado) setCarregando(false)
      })

    return () => {
      cancelado = true
    }
  }, [modalAberto, usuario])

  function removerLocalmente(arquivo: Arquivo) {
    setFavoritos(atual => atual.filter(a => a.id !== arquivo.id))
    alternarFavorito(arquivo)
  }

  function selecionarArquivo(arquivo: Arquivo) {

    window.dispatchEvent(
      new CustomEvent('organizador:selecionar-favorito', {
        detail: arquivo
      })
    )
  }

  function visualizarArquivo(arquivo: Arquivo) {
    fecharModal()
    abrirArquivo(arquivo)
  }

  return (
    <Modal
      open={modalAberto}
      onClose={fecharModal}
      title="Meus Favoritos"
      icon={<FiStar />}
      size="lg"
    >
      {carregando ? (
        <Spinner centralizado mensagem="Carregando favoritos..." />
      ) : favoritos.length === 0 ? (
        <EstadoVazio
          icone={<FiStar />}
          titulo="Nenhum favorito ainda"
          descricao="Marque arquivos com a estrela para acessá-los rapidamente aqui"
        />
      ) : (
        <div className="modal-favoritos-grid">
          {favoritos.map(arquivo => (
            <CardArquivo
              key={arquivo.id}
              arquivo={arquivo}
              onFavoritar={removerLocalmente}
              onAbrir={visualizarArquivo}
              onSelecionar={selecionarArquivo}
            />
          ))}
        </div>
      )}
    </Modal>
  )
}