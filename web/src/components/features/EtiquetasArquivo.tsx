import { FiEdit2 } from 'react-icons/fi'
import { usePersonalizacao } from '@/hooks/usePersonalizacao'
import { SeletorCor, estiloPersonalizado } from './Personalizacao'
import { useState } from 'react'
import { FiPlus, FiX } from 'react-icons/fi'
import { salvarEtiquetas } from '@/services/produtividade'
import { useToast } from '@/hooks/useToast'
import './Produtividade.css'

interface Props {
  arquivoId: number
  etiquetas: string[]
  onChange: (etiquetas: string[]) => void
}

export function EtiquetasArquivo({ arquivoId, etiquetas, onChange }: Props) {
  const [nova, setNova] = useState('')
  const [salvando, setSalvando] = useState(false)
  const toast = useToast()
  const { dados, salvarCorEtiqueta } = usePersonalizacao()
  const [editandoCor, setEditandoCor] = useState<string | null>(null)
  const [corNova, setCorNova] = useState<string | null>(null)

  async function aplicarCor(etiqueta: string, cor: string | null) {
    try {
      await salvarCorEtiqueta(etiqueta, cor)
      setEditandoCor(null)
    } catch {
      toast.erro('Não foi possível salvar a cor.')
    }
  }

  async function salvar(valores: string[]) {
    if (salvando) return
    setSalvando(true)

    try {
      onChange(await salvarEtiquetas(arquivoId, valores))

      const adicionada = valores.find(valor => !etiquetas.includes(valor))

      if (adicionada && corNova) {
        await aplicarCor(adicionada, corNova)
      }

      setCorNova(null)
      setNova('')
    } catch {
      toast.erro('Não foi possível atualizar as etiquetas.')
    } finally {
      setSalvando(false)
    }
  }

  function adicionar() {
    const valor = nova.trim().toLowerCase()
    if (!valor || etiquetas.includes(valor) || etiquetas.length >= 20) return
    void salvar([...etiquetas, valor])
  }

  return (
    <section>
      <h4>Etiquetas</h4>

      <div className="produtividade-etiquetas">
        {etiquetas.map(etiqueta => (
                    <span
            key={etiqueta}
            className="produtividade-etiqueta etiqueta-personalizada"
            style={estiloPersonalizado(dados.etiquetas[etiqueta])}
          >
            {etiqueta}
            <button
              type="button"
              aria-label={`Alterar cor de ${etiqueta}`}
              aria-expanded={editandoCor === etiqueta}
              onClick={() => setEditandoCor(atual => atual === etiqueta ? null : etiqueta)}
            >
              <FiEdit2 />
            </button>
            <button type="button" disabled={salvando} aria-label={`Remover ${etiqueta}`} onClick={() => void salvar(etiquetas.filter(e => e !== etiqueta))}>
              <FiX />
            </button>
          </span>
        ))}
      </div>

      {editandoCor && etiquetas.includes(editandoCor) && (
        <div className="personalizacao-etiqueta-editor">
          <strong>Cor de {editandoCor}</strong>
          <SeletorCor
            valor={dados.etiquetas[editandoCor] ?? null}
            onChange={cor => void aplicarCor(editandoCor, cor)}
          />
        </div>
      )}

      <div className="produtividade-nova-etiqueta">
        <input value={nova} maxLength={50} placeholder="Nova etiqueta" onChange={e => setNova(e.target.value)} onKeyDown={e => {
          if (e.key === 'Enter') {
            e.preventDefault()
            adicionar()
          }
        }} />

        <button type="button" className="cabecalho-arquivos-acao" disabled={salvando || !nova.trim() || etiquetas.length >= 20} onClick={adicionar} aria-label="Adicionar etiqueta">
          <FiPlus />
        </button>
      </div>
      {nova.trim() && (
        <div className="personalizacao-etiqueta-editor">
          <strong>Cor da nova etiqueta</strong>
          <SeletorCor valor={corNova} onChange={setCorNova} />
        </div>
      )}
    </section>
  )
}