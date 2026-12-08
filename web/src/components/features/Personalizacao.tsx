import { FaFolderOpen } from 'react-icons/fa'
import { useState } from 'react'
import type { CSSProperties } from 'react'
import {
  FiArchive, FiBookOpen, FiBriefcase, FiCalendar,
  FiCode, FiDollarSign, FiFileText, FiImage,
  FiLock, FiMap, FiMusic, FiPackage,
  FiStar, FiUser, FiVideo, FiFolder, FiSave
} from 'react-icons/fi'
import { FaFolder } from 'react-icons/fa'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/hooks/useToast'
import { usePersonalizacao, pastaPadrao } from '@/hooks/usePersonalizacao'
import type { Pasta } from '@/types/arquivo'
import './Personalizacao.css'

export const coresPersonalizacao = [
  { nome: 'Vermelho', valor: '#C44536' },
  { nome: 'Terracota', valor: '#C97B63' },
  { nome: 'Laranja', valor: '#D97706' },
  { nome: 'Amarelo', valor: '#B69A35' },
  { nome: 'Verde', valor: '#438A65' },
  { nome: 'Turquesa', valor: '#269C96' },
  { nome: 'Azul', valor: '#427AC2' },
  { nome: 'Índigo', valor: '#6366B8' },
  { nome: 'Roxo', valor: '#9063B5' },
  { nome: 'Rosa', valor: '#C56892' },
  { nome: 'Cinza', valor: '#78828E' },
  { nome: 'Marrom', valor: '#94745C' }
]

export const icones = {
  pasta: { componente: FaFolder, nome: 'Pasta' },
  documentos: { componente: FiFileText, nome: 'Documentos' },
  trabalho: { componente: FiBriefcase, nome: 'Trabalho' },
  estudos: { componente: FiBookOpen, nome: 'Estudos' },
  imagens: { componente: FiImage, nome: 'Imagens' },
  musica: { componente: FiMusic, nome: 'Música' },
  videos: { componente: FiVideo, nome: 'Vídeos' },
  codigo: { componente: FiCode, nome: 'Código' },
  arquivo: { componente: FiArchive, nome: 'Arquivo' },
  favorito: { componente: FiStar, nome: 'Estrela' },
  pessoal: { componente: FiUser, nome: 'Pessoal' },
  viagem: { componente: FiMap, nome: 'Viagem' },
  projetos: { componente: FiPackage, nome: 'Projetos' },
  seguranca: { componente: FiLock, nome: 'Segurança' },
  financas: { componente: FiDollarSign, nome: 'Finanças' },
  calendario: { componente: FiCalendar, nome: 'Calendário' }
}

export function estiloPersonalizado(cor?: string | null): CSSProperties | undefined {
  return cor ? { '--cor-personalizada': cor } as CSSProperties : undefined
}

export function IconePasta({ pastaId, className, expandida = false }: { pastaId: number; className?: string; expandida?: boolean }) {
  const { dados } = usePersonalizacao()
  const config = dados.pastas[pastaId] ?? pastaPadrao
  const Icone = className === 'sidebar-item-icon'
    ? (expandida ? FaFolderOpen : FaFolder)
    : (icones[config.icone as keyof typeof icones] ?? icones.pasta).componente

  return <Icone className={className} style={config.cor ? { color: config.cor } : undefined} />
}

export function SeletorCor({ valor, onChange }: {
  valor: string | null
  onChange: (cor: string | null) => void
}) {
  return (
    <div className="personalizacao-cores">
      <button
        type="button"
        className="personalizacao-cor-padrao"
        aria-pressed={valor === null}
        onClick={() => onChange(null)}
      >
        Padrão
      </button>

      {coresPersonalizacao.map(cor => (
        <button
          key={cor.valor}
          type="button"
          className="personalizacao-cor"
          style={{ background: cor.valor }}
          title={cor.nome}
          aria-label={cor.nome}
          aria-pressed={valor === cor.valor}
          onClick={() => onChange(cor.valor)}
        />
      ))}

      <label className="personalizacao-cor-livre">
        <input
          type="color"
          value={valor ?? '#78828E'}
          aria-label="Escolher cor personalizada"
          onChange={e => onChange(e.target.value)}
        />
        Personalizada
      </label>
    </div>
  )
}

export function ModalPersonalizarPasta({ pasta, onClose }: {
  pasta: Pasta
  onClose: () => void
}) {
  const { dados, salvarPasta } = usePersonalizacao()
  const [config, setConfig] = useState(dados.pastas[pasta.id] ?? pastaPadrao)
  const [salvando, setSalvando] = useState(false)
  const toast = useToast()
  const Icone = (icones[config.icone as keyof typeof icones] ?? icones.pasta).componente

  async function salvar() {
    if (salvando) return
    setSalvando(true)

    try {
      await salvarPasta(pasta.id, config)
      toast.sucesso('Personalização da pasta salva.')
      onClose()
    } catch {
      toast.erro('Não foi possível personalizar a pasta.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Modal
      open
      title="Personalizar pasta"
      icon={<FiFolder />}
      size="md"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={salvando}>Cancelar</Button>
          <Button icon={<FiSave />} onClick={() => void salvar()} loading={salvando}>Salvar alterações</Button>
        </>
      }
    >
      <div className="personalizacao-pasta">
        <div className="personalizacao-previa" style={estiloPersonalizado(config.cor)}>
          <Icone />
          <strong>{pasta.nome}</strong>
        </div>

        <section>
          <h4>Cor da pasta</h4>
          <SeletorCor valor={config.cor} onChange={cor => setConfig(atual => ({ ...atual, cor }))} />
        </section>

        <section>
          <h4>Ícone da pasta</h4>
          <div className="personalizacao-icones">
            {Object.entries(icones).map(([id, item]) => (
              <button
                key={id}
                type="button"
                title={item.nome}
                aria-label={item.nome}
                aria-pressed={config.icone === id}
                onClick={() => setConfig(atual => ({ ...atual, icone: id }))}
              >
                <item.componente />
                <span>{item.nome}</span>
              </button>
            ))}
          </div>
        </section>

        <button
          type="button"
          className="personalizacao-restaurar"
          onClick={() => setConfig(atual => ({ ...atual, cor: null, icone: 'pasta' }))}
        >
          Restaurar aparência padrão
        </button>
      </div>
    </Modal>
  )
}