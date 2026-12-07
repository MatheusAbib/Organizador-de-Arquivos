import { useContext, useState } from 'react'
import { useLocation } from 'react-router-dom'
import {
  FiArrowDown,
  FiCheck,
  FiCode,
  FiFileText,
  FiFolder,
  FiHeart,
  FiLayers,
  FiLock,
  FiSearch,
  FiShare2,
  FiUploadCloud,
  FiEye,
  FiShield,
  FiGrid,
  FiMessageSquare,
  FiImage,
  FiMusic,
  FiVideo,
  FiArchive,
  FiMoon,
  FiKey,
  FiArrowUp,
  FiBookOpen,
  FiBriefcase,
  FiUsers,
  FiHome,
  FiCheckCircle
} from 'react-icons/fi'
import { AuthContext } from '@/contexts/AuthContext'
import { Modal } from '@/components/ui/Modal'
import { totalFormatos } from '@/utils/tiposArquivo'
import './Footer.css'

interface FooterProps {
  compacto?: boolean
  painelPublico?: boolean
}

const funcionalidades = [
  {
    nome: 'Encontre tudo com facilidade',
    descricao: 'Organize seus documentos em pastas e subpastas por assunto, projeto ou atividade. Evite perder tempo procurando arquivos espalhados.',
    icone: FiFolder
  },
  {
    nome: 'Compartilhe sem complicações',
    descricao: 'Compartilhe pastas com outros usuários e escolha quem pode visualizar ou editar seu conteúdo.',
    icone: FiShare2
  },
  {
    nome: 'Tenha o importante sempre à mão',
    descricao: 'Favorite documentos que você utiliza frequentemente e encontre-os rapidamente quando precisar.',
    icone: FiHeart
  },
  {
    nome: 'Mantenha suas informações contextualizadas',
    descricao: 'Adicione comentários aos arquivos para registrar observações, lembretes e informações relevantes.',
    icone: FiMessageSquare
  },
  {
    nome: 'Economize tempo nas buscas',
    descricao: 'Localize documentos pelo nome ou tipo de arquivo, sem precisar abrir cada pasta individualmente.',
    icone: FiSearch
  },
  {
    nome: 'Consulte sem precisar baixar',
    descricao: 'Visualize documentos, planilhas, apresentações e imagens diretamente na plataforma.',
    icone: FiEye
  }
]

const aplicacoes = [
  {
    nome: 'Para seus estudos',
    descricao: 'Organize materiais de aula, trabalhos acadêmicos e apostilas por disciplina ou semestre.',
    exemplos: ['Trabalhos acadêmicos', 'Materiais de estudo', 'Apresentações'],
    icone: FiBookOpen
  },
  {
    nome: 'Para sua vida profissional',
    descricao: 'Centralize os documentos que fazem parte da sua rotina de trabalho e encontre informações com mais agilidade.',
    exemplos: ['Relatórios', 'Planilhas', 'Documentos de projetos'],
    icone: FiBriefcase
  },
  {
    nome: 'Para trabalhar em equipe',
    descricao: 'Reúna os arquivos de um projeto em pastas compartilhadas, com permissões adequadas para cada participante.',
    exemplos: ['Projetos coletivos', 'Documentos compartilhados', 'Comentários'],
    icone: FiUsers
  },
  {
    nome: 'Para sua organização pessoal',
    descricao: 'Separe seus arquivos pessoais por categoria e mantenha documentos importantes acessíveis quando precisar.',
    exemplos: ['Comprovantes', 'Documentos pessoais', 'Fotografias'],
    icone: FiHome
  }
]

const formatos = [
  { nome: 'Documentos', icone: FiFileText },
  { nome: 'Imagens', icone: FiImage },
  { nome: 'Áudio', icone: FiMusic },
  { nome: 'Vídeos', icone: FiVideo },
  { nome: 'Compactados', icone: FiArchive },
  { nome: 'Código', icone: FiLayers },
  { nome: 'Design', icone: FiLayers }
]

const visualizadores = [
  'PDF',
  'Word',
  'Excel',
  'PowerPoint',
  'Imagens',
  'Texto'
]

const recursos = [
  {
    nome: 'Upload múltiplo',
    descricao: 'Envie vários arquivos de uma só vez.',
    icone: FiUploadCloud
  },
  {
    nome: 'Navegação organizada',
    descricao: 'Árvore de pastas e caminho de navegação.',
    icone: FiFolder
  },
  {
    nome: 'Visualização flexível',
    descricao: 'Alterne entre grade e lista.',
    icone: FiGrid
  },
  {
    nome: 'Tema personalizável',
    descricao: 'Escolha entre os modos claro e escuro.',
    icone: FiMoon
  }
]

const seguranca = [
  {
    nome: 'Autenticação protegida',
    descricao: 'Acesso autenticado às informações da conta.',
    icone: FiLock
  },
  {
    nome: 'Proteção de senhas',
    descricao: 'Senhas protegidas por hash criptográfico.',
    icone: FiKey
  },
  {
    nome: 'Controle de permissões',
    descricao: 'Defina quem pode visualizar ou editar.',
    icone: FiShield
  }
]

function FooterCorpo({ autenticado }: { autenticado: boolean }) {
  return (
    <div className="footer-corpo">
          <div className="footer-apresentacao">
            <div className="footer-apresentacao-principal">
              <span className="footer-eyebrow">
                <span className="footer-eyebrow-linha" />
                SOBRE A PLATAFORMA
              </span>

              <h2>
                Seus documentos organizados.
                <span> Sua rotina mais simples.</span>
              </h2>

              <p>
                Chega de procurar documentos em diferentes pastas, dispositivos e conversas. Reúna seus arquivos pessoais, acadêmicos e profissionais em um ambiente onde você pode organizar, encontrar, visualizar e compartilhar tudo com mais praticidade.
              </p>
            </div>

            <div className="footer-apresentacao-lateral">
              <div className="footer-destaque-icone">
                <FiLayers />
              </div>

              <span>MAIS TEMPO PARA O QUE IMPORTA</span>

              <p>
                Quando seus documentos estão organizados, você perde menos tempo procurando informações e pode se dedicar às suas atividades.
              </p>
            </div>
          </div>

          <div className="footer-estatisticas">
            <div className="footer-estatistica">
              <span className="footer-estatistica-numero">
                {totalFormatos}
              </span>
              <div className="footer-estatistica-info">
                <strong>Formatos suportados</strong>
                <span>Arquivos de diferentes categorias</span>
              </div>
            </div>

            <div className="footer-estatistica">
              <span className="footer-estatistica-numero">
                1<span> GB</span>
              </span>
              <div className="footer-estatistica-info">
                <strong>Por arquivo</strong>
                <span>Capacidade máxima de upload</span>
              </div>
            </div>

            <div className="footer-estatistica">
              <span className="footer-estatistica-numero">02</span>
              <div className="footer-estatistica-info">
                <strong>Níveis de permissão</strong>
                <span>Visualizar ou editar</span>
              </div>
            </div>
          </div>

          <>
                    <section className="footer-aplicacoes">
            <div className="footer-bloco-cabecalho">
              <div>
                <span className="footer-eyebrow">
                  <span className="footer-eyebrow-linha" />
                  FEITO PARA SUA ROTINA
                </span>

                <h3>Como você pode utilizar a plataforma?</h3>
              </div>

              <p>
                Cada pessoa possui uma maneira diferente de organizar
                suas informações. Encontre a que funciona para você.
              </p>
            </div>

            <div className="footer-aplicacoes-grid">
              {aplicacoes.map(({ nome, descricao, exemplos, icone: Icone }) => (
                <article className="footer-aplicacao" key={nome}>
                  <div className="footer-aplicacao-icone">
                    <Icone />
                  </div>

                  <h4>{nome}</h4>
                  <p>{descricao}</p>

                  <div className="footer-aplicacao-exemplos">
                    {exemplos.map((exemplo) => (
                      <span key={exemplo}>
                        <FiCheck />
                        {exemplo}
                      </span>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </section>
<div className="footer-funcionalidades">
            <div className="footer-bloco-cabecalho">
              <div>
                <span className="footer-eyebrow">
                  <span className="footer-eyebrow-linha" />
                  O QUE VOCÊ PODE FAZER
                </span>
                <h3>Menos esforço para gerenciar seus arquivos.</h3>
              </div>

              <p>
                Conheça os recursos que ajudam você a resolver situações comuns da sua rotina, dos estudos ao trabalho.
              </p>
            </div>

            <div className="footer-funcionalidades-grid">
              {funcionalidades.map(({ nome, descricao, icone: Icone }, index) => (
                <div className="footer-funcionalidade" key={nome}>
                  <div className="footer-funcionalidade-topo">
                    <div className="footer-funcionalidade-icone">
                      <Icone />
                    </div>
                    <span>{String(index + 1).padStart(2, '0')}</span>
                  </div>

                  <h4>{nome}</h4>
                  <p>{descricao}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="footer-formatos-secao">
            <div className="footer-formatos-intro">
              <span className="footer-eyebrow">
                <span className="footer-eyebrow-linha" />
                COMPATIBILIDADE
              </span>

              <h3>Diferentes arquivos. Um só lugar.</h3>

              <p>
                Trabalhe com mais de 50 formatos, desde documentos
                e imagens até arquivos de áudio, vídeo, código e design.
              </p>
            </div>

            <div className="footer-formatos-conteudo">
              <div className="footer-formatos-categorias">
                {formatos.map(({ nome, icone: Icone }) => (
                  <div className="footer-formato-categoria" key={nome}>
                    <Icone />
                    <span>{nome}</span>
                  </div>
                ))}
              </div>

              <div className="footer-visualizadores">
                <div className="footer-visualizadores-titulo">
                  <FiEye />
                  <span>VISUALIZADORES INTEGRADOS</span>
                </div>

                <p>
                  Abra e consulte documentos diretamente na plataforma,
                  sem precisar baixar cada arquivo.
                </p>

                <div className="footer-visualizadores-lista">
                  {visualizadores.map((formato) => (
                    <span key={formato}>
                      <FiCheck />
                      {formato}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {(
            <div className="footer-recursos-secao">
              <div className="footer-bloco-cabecalho">
                <div>
                  <span className="footer-eyebrow">
                    <span className="footer-eyebrow-linha" />
                    EXPERIÊNCIA DE USO
                  </span>
                  <h3>Mais praticidade na sua rotina.</h3>
                </div>

                <p>
                  Ferramentas que facilitam a navegação,
                  a personalização e o gerenciamento dos seus arquivos.
                </p>
              </div>

              <div className="footer-recursos-grid">
                {recursos.map(({ nome, descricao, icone: Icone }) => (
                  <div className="footer-recurso" key={nome}>
                    <div className="footer-recurso-icone">
                      <Icone />
                    </div>

                    <div>
                      <h4>{nome}</h4>
                      <p>{descricao}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {(
            <div className="footer-seguranca">
              <div className="footer-seguranca-intro">
                <div className="footer-seguranca-simbolo">
                  <FiShield />
                </div>

                <span className="footer-eyebrow">
                  <span className="footer-eyebrow-linha" />
                  SEGURANÇA E CONTROLE
                </span>

                <h3>Seus arquivos sob seu controle.</h3>

                <p>
                  Recursos de autenticação e permissões ajudam
                  a proteger o acesso aos seus documentos
                  e às informações da sua conta.
                </p>
              </div>

              <div className="footer-seguranca-lista">
                {seguranca.map(({ nome, descricao, icone: Icone }) => (
                  <div className="footer-seguranca-item" key={nome}>
                    <div className="footer-seguranca-item-icone">
                      <Icone />
                    </div>

                    <div className="footer-seguranca-item-texto">
                      <strong>{nome}</strong>
                      <span>{descricao}</span>
                    </div>

                    <FiCheck className="footer-seguranca-check" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {!autenticado && (
            <div className="footer-cta">
              <div className="footer-cta-conteudo">
                <span className="footer-cta-legenda">
                  <FiCheckCircle />
                  COMECE GRATUITAMENTE
                </span>

                <h3>Comece a transformar sua organização digital.</h3>

                <p>
                  Crie sua conta gratuitamente, organize seus primeiros documentos e descubra como uma rotina digital mais organizada pode facilitar o seu dia.
                </p>

                <button
                  type="button"
                  className="footer-cta-botao"
                  onClick={() => {
                    const destino = document.querySelector('.login-card')

                    destino?.scrollIntoView({
                      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
                        ? 'auto'
                        : 'smooth',
                      block: 'center'
                    })
                  }}
                >
                  Começar a organizar
                  <FiArrowUp />
                </button>

                <span className="footer-cta-observacao">
                  Sem custo para criar sua conta
                </span>
              </div>
            </div>
          )}
          </>
        </div>
  )
}

function FooterBottom() {
  return (
      <div className="footer-bottom">
        <div className="footer-bottom-conteudo">
          <span>
            © {new Date().getFullYear()} Organizador de Arquivos.
          </span>

          <div className="footer-bottom-direita">
            <span>Desenvolvido por</span>

            <a
              href="https://matheus-abib-portfolio.netlify.app/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Matheus Abib
              <FiCode />
            </a>
          </div>
        </div>
      </div>
  )
}

export function Footer({ compacto = false, painelPublico = false }: FooterProps) {
  const auth = useContext(AuthContext)
  const location = useLocation()

  const contexto = compacto || !auth?.autenticado
    ? 'publico'
    : location.pathname.startsWith('/admin')
      ? 'admin'
      : 'usuario'

  const autenticado = contexto !== 'publico'
  const mostrarPainel = autenticado || painelPublico
  const [sobreAberto, setSobreAberto] = useState(false)


  function explorarFooter() {
    const corpo = document.querySelector('.footer-corpo')

    corpo?.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'auto'
        : 'smooth',
      block: 'start'
    })
  }

  return (
    <footer className={`footer ${autenticado ? 'footer-autenticado' : ''} ${compacto ? 'footer-compacto' : 'footer-completo'} footer-${contexto}`}>
      <div className="footer-conteudo">
        <div className="footer-abertura">
          <div className="footer-abertura-marca">
            <div className="footer-marca-icone">
              <FiFolder />
            </div>

            <div className="footer-marca-textos">
              <strong>Organizador de Arquivos</strong>
            </div>
          </div>

          {mostrarPainel ? (
            <button
              type="button"
              className="footer-sobre-botao"
              onClick={() => setSobreAberto(true)}
              aria-haspopup="dialog"
            >
              Sobre o sistema <FiArrowUp />
            </button>
          ) : (
            <div className="footer-abertura-direita">
              <button
                type="button"
                className="footer-scroll-indicador"
                onClick={explorarFooter}
                aria-label="Explorar mais informações sobre a plataforma"
              >
                <span>Descubra como a plataforma pode ajudar você</span>
                <FiArrowDown />
              </button>
            </div>
          )}
        </div>

        {!mostrarPainel && <FooterCorpo autenticado={false} />}
      </div>
      {!mostrarPainel && <FooterBottom />}
      {mostrarPainel && (
        <Modal open={sobreAberto} onClose={() => setSobreAberto(false)} title="Sobre o sistema" variant="sheet">
          <div className="footer footer-sobre-painel">
            <div className="footer-conteudo"><FooterCorpo autenticado /></div>
            <FooterBottom />
          </div>
        </Modal>
      )}
    </footer>
  )
}

import './FundoDecorativo.css'
