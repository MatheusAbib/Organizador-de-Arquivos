import { TemaContext } from '@/contexts/TemaContext'
import { useState, useEffect, useRef, useContext, type FormEvent } from 'react'
import { BotaoGoogle } from '@/components/ui/BotaoGoogle'
import { FiMail, FiLock, FiArrowLeft, FiCheck, FiClock, FiSend, FiCheckCircle, FiEye, FiEyeOff, FiCircle } from 'react-icons/fi'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import { Modal } from '@/components/ui/Modal'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { api } from '@/services/api'
import './AuthComplementar.css'

function mensagemErro(error: unknown, fallback: string) {
  const resposta = error as {
    response?: { data?: { error?: string } }
  }

  return resposta.response?.data?.error || fallback
}

export function LoginGoogle({ disabled = false }: { disabled?: boolean }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [largura, setLargura] = useState(0)
  const tema = useContext(TemaContext)?.tema

  useEffect(() => {
    const elemento = containerRef.current

    if (!elemento) return

    const atualizar = () => {
      setLargura(Math.min(400, Math.floor(elemento.clientWidth)))
    }

    atualizar()

    const observer = new ResizeObserver(atualizar)
    observer.observe(elemento)

    return () => observer.disconnect()
  }, [])
  const { loginGoogle } = useAuth()
  const toast = useToast()
  const [carregando, setCarregando] = useState(false)

  async function autenticar(credential?: string) {
    if (!credential || carregando || disabled) return

    setCarregando(true)

    try {
      const novoCadastro = await loginGoogle(credential)

      toast.sucesso(
        novoCadastro
          ? 'Conta criada com sucesso pelo Google.'
          : 'Login realizado com sucesso.'
      )
    } catch (error) {
      toast.erro(
        mensagemErro(error, 'Não foi possível entrar com Google.')
      )
    } finally {
      setCarregando(false)
    }
  }

  return (
    <div className="auth-google">
      <div className="auth-google-divisor">
        <span />
        <small>ou</small>
        <span />
      </div>

      <div
        className={`auth-google-botao ${
          carregando || disabled ? 'auth-google-desabilitado' : ''
        }`}
        ref={containerRef}
        inert={carregando || disabled}
      >
        {largura > 0 && <BotaoGoogle
          onSuccess={(resposta) => autenticar(resposta.credential)}
          onError={() => toast.erro('Não foi possível entrar com Google.')}
          text="continue_with"
          theme={tema === 'escuro' ? 'filled_black' : 'outline'}
          shape="pill"
          size="large"
          logo_alignment="center"
          width={largura}
        />}
      </div>

      {carregando && (
        <small className="auth-google-status">
          Autenticando com Google...
        </small>
      )}
    </div>
  )
}

export function ModalRecuperarSenha({
  open,
  onClose,
  emailInicial = ''
}: {
  open: boolean
  onClose: () => void
  emailInicial?: string
}) {
  const [email, setEmail] = useState(emailInicial)
  const [carregando, setCarregando] = useState(false)
  const [enviado, setEnviado] = useState(false)
  const toast = useToast()

  const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())

  async function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!emailValido || carregando) return

    setCarregando(true)

    try {
      await api.post('/auth/recuperar-senha', {
        email: email.trim()
      })

      setEnviado(true)
      toast.sucesso('Solicitação de recuperação enviada.')
    } catch (error) {
      toast.erro(
        mensagemErro(error, 'Não foi possível enviar a solicitação.')
      )
    } finally {
      setCarregando(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!carregando) onClose()
      }}
      title="Recuperar senha"
      icon={<FiLock />}
      size="md"
      closeOnOverlay={!carregando}
      closeOnEsc={!carregando}
    >
      {enviado ? (
        <div className="auth-recuperacao-form auth-recuperacao-confirmacao">
          <div className="auth-recuperacao-icone">
            <FiMail />
            <span className="auth-recuperacao-selo">
              <FiCheck />
            </span>
          </div>

          <div className="auth-recuperacao-textos">
            <h3>Verifique seu e-mail</h3>
            <p>
              Se o endereço informado estiver cadastrado, você receberá
              um link para redefinir sua senha.
            </p>
          </div>

          <div className="auth-recuperacao-aviso">
            <FiClock />
            <div>
              <strong>Validade do link</strong>
              <span>Você terá 15 minutos para redefinir sua senha.</span>
            </div>
          </div>

          <Button
            type="button"
            variant="primary"
            fullWidth
            icon={<FiCheck />}
            onClick={onClose}
          >
            Entendi
          </Button>
        </div>
      ) : (
        <form className="auth-recuperacao-form" onSubmit={enviar}>
          <p>
            Informe o e-mail da sua conta para receber um link
            de redefinição de senha.
          </p>

          <Input
            label="E-mail"
            type="email"
            placeholder="seu@email.com"
            icon={<FiMail />}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            disabled={carregando}
          />

          <Button
            type="submit"
            variant="primary"
            fullWidth
            loading={carregando}
            icon={<FiSend />}
            loadingText="Enviando..."
            disabled={!emailValido || carregando}
          >
            Enviar link de recuperação
          </Button>
        </form>
      )}
    </Modal>
  )
}

export function RedefinirSenhaPage() {
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const navigate = useNavigate()
  const toast = useToast()
  const { logout } = useAuth()

  const [validando, setValidando] = useState(true)
  const [valido, setValido] = useState(false)
  const [senha, setSenha] = useState('')
  const [confirmacao, setConfirmacao] = useState('')
  const [carregando, setCarregando] = useState(false)
  const [mostrarSenha, setMostrarSenha] = useState(false)
  const [mostrarConfirmacao, setMostrarConfirmacao] = useState(false)

  useEffect(() => {
    let ativo = true

    setValidando(true)
    setValido(false)

    api.post('/auth/validar-recuperacao', { token })
      .then(() => {
        if (ativo) setValido(true)
      })
      .catch(() => {
        if (ativo) setValido(false)
      })
      .finally(() => {
        if (ativo) setValidando(false)
      })

    return () => {
      ativo = false
    }
  }, [token])

  const tamanhoValido = senha.length >= 6
  const limiteValido = new TextEncoder().encode(senha).length <= 72
  const senhasIguais = senha.length > 0 && senha === confirmacao
  const senhaValida = tamanhoValido && limiteValido && senhasIguais

  const requisitos = [
    { texto: 'Mínimo de 6 caracteres', valido: tamanhoValido },
    { texto: 'Dentro do limite de tamanho', valido: senha.length > 0 && limiteValido },
    { texto: 'As senhas coincidem', valido: senhasIguais }
  ]

  async function redefinir(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!senhaValida || carregando || !valido) return

    setCarregando(true)

    try {
      await api.post('/auth/redefinir-senha', { token, senha })

      logout()
      toast.sucesso('Senha redefinida com sucesso.')
      navigate('/login', { replace: true })
    } catch (error) {
      toast.erro(
        mensagemErro(error, 'Não foi possível redefinir a senha.')
      )
    } finally {
      setCarregando(false)
    }
  }

  return (
    <AuthLayout fundoDecorativo painelPublico>
      <section className="auth-redefinir">
        <div className="auth-redefinir-card">
          <header className="auth-redefinir-cabecalho">
            <div className="auth-recuperacao-icone">
              <FiLock />
            </div>

            <span className="auth-redefinir-legenda">
              RECUPERAÇÃO DE ACESSO
            </span>

            <h1>Redefinir senha</h1>

            {!validando && valido && (
              <p>Cadastre uma nova senha para acessar sua conta.</p>
            )}
          </header>

          {validando ? (
            <div className="auth-redefinir-estado">
              <span className="auth-redefinir-loader" />
              <p>Validando link de recuperação...</p>
            </div>
          ) : !valido ? (
            <>
              <div className="auth-recuperacao-aviso">
                <FiClock />
                <div>
                  <strong>Link inválido ou expirado</strong>
                  <span>Solicite um novo link na tela de login.</span>
                </div>
              </div>

              <Button
                type="button"
                variant="primary"
                fullWidth
                icon={<FiArrowLeft />}
                onClick={() => navigate('/login', { replace: true })}
              >
                Voltar para o login
              </Button>
            </>
          ) : (
            <form
              className="auth-recuperacao-form"
              onSubmit={redefinir}
            >
              <div className="auth-redefinir-campo">
                <Input
                  label="Nova senha"
                  type={mostrarSenha ? 'text' : 'password'}
                  icon={<FiLock />}
                  placeholder="Digite sua nova senha"
                  value={senha}
                  onChange={(event) => setSenha(event.target.value)}
                  autoComplete="new-password"
                  disabled={carregando}
                />

                <button
                  type="button"
                  className="auth-redefinir-visibilidade"
                  aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                  aria-pressed={mostrarSenha}
                  onClick={() => setMostrarSenha(!mostrarSenha)}
                >
                  {mostrarSenha ? <FiEyeOff /> : <FiEye />}
                </button>
              </div>

              <div className="auth-redefinir-campo">
                <Input
                  label="Confirmar nova senha"
                  type={mostrarConfirmacao ? 'text' : 'password'}
                  icon={<FiLock />}
                  placeholder="Digite novamente sua senha"
                  value={confirmacao}
                  onChange={(event) => setConfirmacao(event.target.value)}
                  autoComplete="new-password"
                  disabled={carregando}
                />

                <button
                  type="button"
                  className="auth-redefinir-visibilidade"
                  aria-label={mostrarConfirmacao ? 'Ocultar confirmação' : 'Mostrar confirmação'}
                  aria-pressed={mostrarConfirmacao}
                  onClick={() => setMostrarConfirmacao(!mostrarConfirmacao)}
                >
                  {mostrarConfirmacao ? <FiEyeOff /> : <FiEye />}
                </button>
              </div>

              <div className="auth-redefinir-requisitos" aria-live="polite">
                <strong>Requisitos da senha</strong>

                {requisitos.map(requisito => (
                  <div
                    key={requisito.texto}
                    className={`auth-redefinir-requisito${requisito.valido ? ' requisito-valido' : ''}`}
                  >
                    {requisito.valido ? <FiCheckCircle /> : <FiCircle />}
                    <span>{requisito.texto}</span>
                  </div>
                ))}
              </div>

              <Button
                type="submit"
                variant="primary"
                fullWidth
                loading={carregando}
                icon={<FiCheckCircle />}
                loadingText="Salvando..."
                disabled={!senhaValida || carregando}
              >
                Redefinir senha
              </Button>

              <button
                type="button"
                className="auth-redefinir-voltar"
                onClick={() => navigate('/login', { replace: true })}
                disabled={carregando}
              >
                <FiArrowLeft />
                Voltar para o login
              </button>
            </form>
          )}
        </div>
      </section>
    </AuthLayout>
  )
}