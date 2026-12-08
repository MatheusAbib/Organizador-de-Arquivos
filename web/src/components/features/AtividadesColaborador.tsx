import { useEffect, useState } from 'react'
import {
  FiActivity,
  FiUser,
  FiEye,
  FiFolder,
  FiClock,
  FiUploadCloud,
  FiFolderPlus,
  FiEdit2,
  FiTrash2,
  FiSliders,
  FiMessageSquare,
  FiMove,
  FiStar,
  FiAlertCircle
} from 'react-icons/fi'
import { Modal } from '@/components/ui/Modal'
import { api } from '@/services/api'
import type { CompartilhamentoFeito } from '@/types/compartilhamento'
import './AtividadesColaborador.css'

interface Atividade {
  id: number
  tipo: string
  item_id: number
  nome_item: string
  acao: string
  localizacao_item: string | null
  data: string
}

interface DadosAtividades {
  colaborador: {
    pasta_nome: string
    usuario_nome: string
    usuario_email: string
    permissao: 'visualizar' | 'editar'
  }
  atividades: Atividade[]
}

interface Props {
  item: CompartilhamentoFeito | null
  onClose: () => void
}

function apresentarAtividade(atividade: Atividade) {
  switch (atividade.acao) {
    case 'Arquivo enviado':
      return { titulo: 'Adicionou um arquivo', Icone: FiUploadCloud }
    case 'Pasta criada':
      return { titulo: 'Criou uma subpasta', Icone: FiFolderPlus }
    case 'Renomeado':
      return {
        titulo: atividade.tipo === 'pastas' ? 'Renomeou uma pasta' : 'Renomeou um arquivo',
        Icone: FiEdit2
      }
    case 'Personalização atualizada':
      return { titulo: 'Personalizou uma pasta', Icone: FiSliders }
    case 'Enviado à lixeira':
      return { titulo: 'Enviou um item à lixeira', Icone: FiTrash2 }
    case 'comentario':
      return { titulo: 'Atualizou um comentário', Icone: FiMessageSquare }
    case 'mover':
      return { titulo: 'Moveu um item', Icone: FiMove }
    case 'favoritar':
      return { titulo: 'Alterou um favorito', Icone: FiStar }
    default:
      return { titulo: atividade.acao, Icone: FiActivity }
  }
}

export function AtividadesColaborador({ item, onClose }: Props) {
  const [dados, setDados] = useState<DadosAtividades | null>(null)
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState(false)

  useEffect(() => {
    if (!item) return

    let ativo = true
    let consultando = false
    const controller = new AbortController()

    setDados(null)
    setErro(false)
    setCarregando(true)

    async function carregar() {
      if (!item || consultando) return

      consultando = true

      try {
        const resposta = await api.get<DadosAtividades>(
          `/compartilhamentos/${item.pasta_id}/${item.usuario_id}/atividades`,
          { signal: controller.signal }
        )

        if (ativo) {
          setDados(resposta.data)
          setErro(false)
        }
      } catch {
        if (ativo) setErro(true)
      } finally {
        consultando = false
        if (ativo) setCarregando(false)
      }
    }

    void carregar()

    const intervalo = window.setInterval(() => {
      if (document.visibilityState === 'visible') void carregar()
    }, 5000)

    return () => {
      ativo = false
      controller.abort()
      window.clearInterval(intervalo)
    }
  }, [item])

  const permissao = dados?.colaborador.permissao ?? item?.permissao

  return (
    <Modal
      open={Boolean(item)}
      onClose={onClose}
      title="Atividades do colaborador"
      icon={<FiActivity />}
      size="lg"
    >
      <div className="atividades-colaborador">
        <div className="atividades-colaborador-perfil">
          <div className="atividades-colaborador-avatar">
            <FiUser />
          </div>

          <div className="atividades-colaborador-identificacao">
            <strong>{dados?.colaborador.usuario_nome || item?.usuario_email}</strong>
            <span>{item?.usuario_email}</span>

            <div className="atividades-colaborador-pasta">
              <FiFolder />
              {dados?.colaborador.pasta_nome || item?.pasta_nome}
            </div>
          </div>

          <span className={`atividades-colaborador-permissao ${permissao === 'editar' ? 'pode-editar' : ''}`}>
            {permissao === 'editar' ? <FiEdit2 /> : <FiEye />}
            {permissao === 'editar' ? 'Editar' : 'Visualizar'}
          </span>
        </div>

        <div className="atividades-colaborador-cabecalho">
          <strong>Histórico de atividades</strong>
          {dados && <span>{dados.atividades.length} registros</span>}
        </div>

        {carregando ? (
          <div className="atividades-colaborador-vazio">
            <span className="atividades-colaborador-loader" />
            <span>Carregando atividades...</span>
          </div>
        ) : erro ? (
          <div className="atividades-colaborador-vazio">
            <FiAlertCircle />
            <strong>Não foi possível carregar as atividades</strong>
            <span>A consulta será repetida automaticamente.</span>
          </div>
        ) : !dados?.atividades.length ? (
          <div className="atividades-colaborador-vazio">
            {permissao === 'visualizar' ? <FiEye /> : <FiActivity />}
            <strong>Nenhuma atividade registrada</strong>
            <span>
              {permissao === 'visualizar'
                ? 'Este colaborador possui permissão apenas de visualização e não pode realizar alterações nesta pasta.'
                : 'Ainda não existem alterações registradas para este colaborador.'}
            </span>
          </div>
        ) : (
          <div className="atividades-colaborador-lista">
            {dados.atividades.map(atividade => {
              const { titulo, Icone } = apresentarAtividade(atividade)

              return (
                <div className="atividades-colaborador-item" key={atividade.id}>
                  <div className="atividades-colaborador-icone">
                    <Icone />
                  </div>

                  <div className="atividades-colaborador-conteudo">
                    <strong>{titulo}</strong>
                    <span>{atividade.nome_item}</span>

                    {atividade.localizacao_item && (
                      <small>
                        <FiFolder />
                        {atividade.localizacao_item}
                      </small>
                    )}

                    <small>
                      <FiClock />
                      {new Date(atividade.data).toLocaleString('pt-BR')}
                    </small>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </Modal>
  )
}