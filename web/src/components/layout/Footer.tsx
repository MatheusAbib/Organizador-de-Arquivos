
import { useContext } from 'react'
import {
  FiArrowDown,
  FiArrowUpRight,
  FiCheck,
  FiCode,
  FiFileText,
  FiFolder,
  FiHeart,
  FiLayers,
  FiLock,
  FiMail,
  FiPhone,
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
  FiCheckCircle
} from 'react-icons/fi'
import { FaLinkedin } from 'react-icons/fa'
import { AuthContext } from '@/contexts/AuthContext'
import './Footer.css'

interface FooterProps {
  compacto?: boolean
}

const funcionalidades = [
  {
    nome: 'Organização de arquivos',
    descricao: 'Pastas e subpastas sem limite de níveis.',
    icone: FiFolder
  },
  {
    nome: 'Compartilhamento',
    descricao: 'Compartilhe pastas com outros usuários.',
    icone: FiShare2
  },
  {
    nome: 'Favoritos',
    descricao: 'Acesse rapidamente seus arquivos importantes.',
    icone: FiHeart
  },
  {
    nome: 'Comentários',
    descricao: 'Adicione, edite e remova anotações.',
    icone: FiMessageSquare
  },
  {
    nome: 'Busca avançada',
    descricao: 'Encontre arquivos por nome e tipo.',
    icone: FiSearch
  },
  {
    nome: 'Visualização integrada',
    descricao: 'Consulte documentos sem precisar baixá-los.',
    icone: FiEye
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

export function Footer({ compacto = false }: FooterProps) {
const auth = useContext(AuthContext)
const autenticado = auth?.autenticado ?? false
const ehAdmin = auth?.ehAdmin ?? false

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
    <footer className={`footer ${compacto ? 'footer-compacto' : 'footer-completo'}`}>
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

          {!ehAdmin && (
            <div className="footer-abertura-direita">
              <button
                type="button"
                className="footer-scroll-indicador"
                onClick={explorarFooter}
                aria-label="Explorar mais informações sobre a plataforma"
              >
                <span>Explore mais</span>
                <FiArrowDown />
              </button>
            </div>
          )}
        </div>

{!ehAdmin && (
        <div className="footer-corpo">
          <div className="footer-apresentacao">
            <div className="footer-apresentacao-principal">
              <span className="footer-eyebrow">
                <span className="footer-eyebrow-linha" />
                SOBRE A PLATAFORMA
              </span>

              <h2>
                Seus arquivos.
                <span> Tudo em seu lugar.</span>
              </h2>

              <p>
                Organize, armazene, visualize e compartilhe seus arquivos
                em um único ambiente. Uma plataforma criada para tornar
                o gerenciamento de documentos mais simples, acessível
                e eficiente no dia a dia.
              </p>
            </div>

            <div className="footer-apresentacao-lateral">
              <div className="footer-destaque-icone">
                <FiLayers />
              </div>

              <span>ORGANIZAÇÃO EM PRIMEIRO LUGAR</span>

              <p>
                De documentos pessoais a arquivos compartilhados,
                tudo organizado em pastas e subpastas.
              </p>
            </div>
          </div>

          <div className="footer-estatisticas">
            <div className="footer-estatistica">
              <span className="footer-estatistica-numero">
                50<span>+</span>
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

          <div className="footer-funcionalidades">
            <div className="footer-bloco-cabecalho">
              <div>
                <span className="footer-eyebrow">
                  <span className="footer-eyebrow-linha" />
                  O QUE VOCÊ PODE FAZER
                </span>
                <h3>Uma plataforma, várias possibilidades.</h3>
              </div>

              <p>
                Recursos para organizar seus documentos,
                encontrar informações e colaborar com outras pessoas.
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

          {!autenticado && (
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

          {!autenticado && (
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

          <div className="footer-desenvolvedor">
            <div className="footer-desenvolvedor-intro">
              <span className="footer-eyebrow">
                <span className="footer-eyebrow-linha" />
                DESENVOLVIMENTO
              </span>

              <h3>Por trás do projeto.</h3>

              <p>
                Desenvolvido por Matheus Bilitardo Abib.
                Conheça mais sobre o desenvolvedor e seus projetos.
              </p>

              <a
                className="footer-portfolio-link"
                href="https://matheus-abib-portfolio.netlify.app/"
                target="_blank"
                rel="noopener noreferrer"
              >
                Conhecer portfólio
                <FiArrowUpRight />
              </a>
            </div>

            <div className="footer-contatos">
              <a
                className="footer-contato"
                href="mailto:matheus.abib.ma@gmail.com"
              >
                <div className="footer-contato-icone">
                  <FiMail />
                </div>

                <div className="footer-contato-texto">
                  <span>E-MAIL</span>
                  <strong>matheus.abib.ma@gmail.com</strong>
                </div>

                <FiArrowUpRight className="footer-contato-seta" />
              </a>

              <a
                className="footer-contato"
                href="tel:+5511975072008"
              >
                <div className="footer-contato-icone">
                  <FiPhone />
                </div>

                <div className="footer-contato-texto">
                  <span>TELEFONE</span>
                  <strong>(11) 97507-2008</strong>
                </div>

                <FiArrowUpRight className="footer-contato-seta" />
              </a>

              <a
                className="footer-contato"
                href="https://www.linkedin.com/in/matheusabib/"
                target="_blank"
                rel="noopener noreferrer"
              >
                <div className="footer-contato-icone">
                  <FaLinkedin />
                </div>

                <div className="footer-contato-texto">
                  <span>LINKEDIN</span>
                  <strong>matheusabib</strong>
                </div>

                <FiArrowUpRight className="footer-contato-seta" />
              </a>
            </div>
          </div>

          {!autenticado && (
            <div className="footer-cta">
              <div className="footer-cta-conteudo">
                <span className="footer-cta-legenda">
                  <FiCheckCircle />
                  COMECE GRATUITAMENTE
                </span>

                <h3>Pronto para organizar seus arquivos?</h3>

                <p>
                  Crie sua conta gratuitamente e tenha seus documentos,
                  pastas e compartilhamentos em um só lugar.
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
                  Começar agora
                  <FiArrowUp />
                </button>

                <span className="footer-cta-observacao">
                  Sem custo para criar sua conta
                </span>
              </div>
            </div>
          )}
        </div>
        )}
      </div>

{!ehAdmin && (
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
      )}
    </footer>
  )
}
