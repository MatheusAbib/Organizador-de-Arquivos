import { FiFile } from 'react-icons/fi'
import { Modal } from '@/components/ui/Modal'
import { catalogoFormatos, totalFormatos } from '@/utils/tiposArquivo'
import './ModalFormatos.css'

interface ModalFormatosProps {
  aberto: boolean
  onFechar: () => void
}

const categorias = catalogoFormatos.map(formato => ({
  nome: formato.label,
  cor: formato.cor,
  formatos: formato.extensoes.map(ext => ext.toUpperCase())
}))

export function ModalFormatos({ aberto, onFechar }: ModalFormatosProps) {
  return (
    <Modal
      open={aberto}
      onClose={onFechar}
      title="Informações e atalhos"
      icon={<FiFile />}
      size="lg"
    >
      <section className="informacoes-atalhos">
        <h3>Atalhos de teclado</h3>

        <div className="informacoes-atalhos-grid">
          {[
            { teclas: ['Ctrl', 'K'], descricao: 'Pesquisar arquivos' },
            { teclas: ['Ctrl', 'A'], descricao: 'Selecionar todos' },
            { teclas: ['Ctrl', 'U'], descricao: 'Enviar arquivos' },
            { teclas: ['Delete'], descricao: 'Excluir arquivos selecionados' },
            { teclas: ['F2'], descricao: 'Renomear arquivo selecionado' },
            { teclas: ['Esc'], descricao: 'Cancelar seleção' }
          ].map(atalho => (
            <div className="informacoes-atalho" key={atalho.teclas.join('+')}>
              <span>{atalho.descricao}</span>

              <div className="informacoes-atalho-teclas">
                {atalho.teclas.map((tecla, indice) => (
                  <span key={tecla}>
                    {indice > 0 && <small>+</small>}
                    <kbd>{tecla}</kbd>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>

        <p className="informacoes-atalhos-observacao">
          Os atalhos ficam desativados durante a digitação em campos de texto e enquanto houver um modal aberto.
        </p>
      </section>

      <h3 className="informacoes-formatos-titulo">Formatos suportados</h3>

      <div className="formatos-intro">
        <span className="formatos-badge formatos-badge-azul">{totalFormatos} formatos</span>
        <span className="formatos-badge formatos-badge-verde">Máx 1GB por arquivo</span>
        <span className="formatos-badge formatos-badge-roxo">Upload ilimitado</span>
      </div>

      <div className="formatos-grid">
        {categorias.map((cat) => (
          <div key={cat.nome} className="formatos-categoria">
            <div
              className="formatos-categoria-cabecalho"
              style={{ borderBottomColor: `${cat.cor}40` }}
            >
              <span className="formatos-bolinha" style={{ background: cat.cor }} />
              <h3>{cat.nome}</h3>
              <span
                className="formatos-categoria-contagem"
                style={{ background: `${cat.cor}20`, color: cat.cor }}
              >
                {cat.formatos.length}
              </span>
            </div>
            <div className="formatos-chips">
              {cat.formatos.map((f) => (
                <span key={f} className="formatos-chip" style={{ color: cat.cor }}>
                  {f}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Modal>
  )
}
