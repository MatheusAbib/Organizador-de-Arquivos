import { LoginGoogle, ModalRecuperarSenha } from './AuthComplementar'

import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import {
  FiCheck,
  FiEye,
  FiEyeOff,
  FiFileText,
  FiFolder,
  FiLock,
  FiLogIn,
  FiMail,
  FiSearch,
  FiShare2,
  FiShield,
  FiUser,
  FiUserPlus
} from 'react-icons/fi'
import { useNavigate } from 'react-router-dom'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { useAuth } from '@/hooks/useAuth'
import { useOverlayCarregando } from '@/hooks/useOverlayCarregando'
import { useToast } from '@/hooks/useToast'
import {
  validarCampos,
  validarEmail,
  validarObrigatorio,
  validarSenha
} from '@/utils/validacao'
import './LoginPage.css'
import './LoginAnimacao.css'


type Aba = 'login' | 'cadastro'


const beneficios = [
  {
    icone: FiFolder,
    titulo: 'Tudo organizado',
    descricao: 'Seus arquivos e pastas em um único lugar.'
  },
  {
    icone: FiShare2,
    titulo: 'Compartilhe com controle',
    descricao: 'Defina permissões de visualização e edição.'
  },
  {
    icone: FiSearch,
    titulo: 'Encontre com facilidade',
    descricao: 'Localize seus documentos quando precisar.'
  }
]

export function LoginPage() {
  const [centralizado, setCentralizado] = useState(false)
  const [recolhendo, setRecolhendo] = useState(false)
  const retornoRef = useRef<number | null>(null)
  const paginaRef = useRef<HTMLDivElement>(null)
  const areaRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const pagina = paginaRef.current
    const area = areaRef.current

    if (!pagina || !area) return

    const atualizar = () => {
      const distancia =
        pagina.clientWidth / 2 -
        area.offsetLeft -
        area.offsetWidth / 2

      pagina.style.setProperty(
        '--login-deslocamento',
        `${distancia}px`
      )
    }

    atualizar()

    const observer = new ResizeObserver(atualizar)

    observer.observe(pagina)
    observer.observe(area)

    return () => observer.disconnect()
  }, [])



  const [recuperarSenha, setRecuperarSenha] = useState(false)
  const { login, cadastrar } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const overlay = useOverlayCarregando()

  const [aba, setAba] = useState<Aba>('login')
  const [loginEmail, setLoginEmail] = useState('')
  const [loginSenha, setLoginSenha] = useState('')
  const [cadastroNome, setCadastroNome] = useState('')
  const [cadastroEmail, setCadastroEmail] = useState('')
  const [cadastroSenha, setCadastroSenha] = useState('')
  const [erro, setErro] = useState('')
  const [carregandoLogin, setCarregandoLogin] = useState(false)
  const [carregandoCadastro, setCarregandoCadastro] = useState(false)
  const [mostrarErrosLogin, setMostrarErrosLogin] = useState(false)
  const [mostrarErrosCadastro, setMostrarErrosCadastro] = useState(false)
  const [mostrarSenhaLogin, setMostrarSenhaLogin] = useState(false)
  const [mostrarSenhaCadastro, setMostrarSenhaCadastro] = useState(false)

  const carregando = carregandoLogin || carregandoCadastro

  function iniciarCentralizacao() {
    if (retornoRef.current !== null) {
      window.clearTimeout(retornoRef.current)
      retornoRef.current = null
    }

    setRecolhendo(false)
    setCentralizado(true)
  }

  useEffect(() => {
    if (!centralizado || recolhendo || recuperarSenha || carregando) return

    function clicarFora(event: PointerEvent) {
      if (!window.matchMedia('(min-width: 901px)').matches) return

      const alvo = event.target

      if (!(alvo instanceof Node)) return
      if (areaRef.current?.contains(alvo)) return

      setRecolhendo(true)

      const duracao = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches ? 0 : 650

      retornoRef.current = window.setTimeout(() => {
        setCentralizado(false)
        setRecolhendo(false)
        retornoRef.current = null
      }, duracao)
    }

    document.addEventListener('pointerdown', clicarFora)

    return () => {
      document.removeEventListener('pointerdown', clicarFora)
    }
  }, [centralizado, recolhendo, recuperarSenha, carregando])

  useEffect(() => {
    return () => {
      if (retornoRef.current !== null) {
        window.clearTimeout(retornoRef.current)
      }
    }
  }, [])

  useEffect(() => {
    if (!erro) return

    const id = window.setTimeout(() => {
      setErro('')

    }, 5000)

    return () => window.clearTimeout(id)
  }, [erro])

  function trocarAba(nova: Aba) {
    if (carregando) return

    setAba(nova)
    setErro('')

    setMostrarErrosLogin(false)
    setMostrarErrosCadastro(false)
  }

  const validacaoLogin = useMemo(
    () =>
      validarCampos({
        loginEmail: validarEmail(loginEmail),
        loginSenha: validarObrigatorio(loginSenha)
      }),
    [loginEmail, loginSenha]
  )

  const validacaoCadastro = useMemo(
    () =>
      validarCampos({
        cadastroNome: validarObrigatorio(cadastroNome),
        cadastroEmail: validarEmail(cadastroEmail),
        cadastroSenha: validarSenha(cadastroSenha)
      }),
    [cadastroNome, cadastroEmail, cadastroSenha]
  )

  async function handleLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()

    if (carregando) return

    setErro('')

    setMostrarErrosLogin(true)

    if (!validacaoLogin.valido) return

    setCarregandoLogin(true)
    overlay.mostrar('Entrando...')

    try {
      await login(loginEmail.trim(), loginSenha)
      navigate('/dashboard', { replace: true })
    } catch (err) {
      const mensagem =
        (err as { response?: { data?: { error?: string } } })
          ?.response?.data?.error ?? 'Não foi possível entrar. Tente novamente.'

      setErro(mensagem)
    } finally {
      setCarregandoLogin(false)
      overlay.esconder()
    }
  }

  async function handleCadastro(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()

    if (carregando) return

    setErro('')

    setMostrarErrosCadastro(true)

    if (!validacaoCadastro.valido) return

    setCarregandoCadastro(true)
    overlay.mostrar('Criando conta...')

    try {
      await cadastrar(
        cadastroNome.trim(),
        cadastroEmail.trim(),
        cadastroSenha
      )

      setCadastroNome('')
      setCadastroEmail('')
      setCadastroSenha('')
      setMostrarErrosCadastro(false)
      setMostrarSenhaCadastro(false)

      toast.sucesso('Cadastro realizado com sucesso. Você já está conectado!')
      navigate('/dashboard', { replace: true })
    } catch (err) {
      const mensagem =
        (err as { response?: { data?: { error?: string } } })
          ?.response?.data?.error ?? 'Não foi possível criar sua conta.'

      setErro(mensagem)
    } finally {
      setCarregandoCadastro(false)
      overlay.esconder()
    }
  }

  return (
    <AuthLayout mostrarNavbar={false}>
      <div
        ref={paginaRef}
        className={`login-pagina ${centralizado ? 'login-centralizado' : ''} ${recolhendo ? 'login-recolhendo' : ''}`}
      >
        <div className="login-cenario" aria-hidden="true">
          <div className="login-cenario-superficie" />
          <div className="login-cenario-secundaria" />
          <div className="login-cenario-expansao" />
            <div className="login-cenario-extra login-cenario-extra-1" />
            <div className="login-cenario-extra login-cenario-extra-2" />
            <div className="login-cenario-extra login-cenario-extra-3" />
            <div className="login-cenario-extra login-cenario-extra-4" />
            <div className="login-cenario-extra login-cenario-extra-5" />
            <div className="login-cenario-extra login-cenario-extra-6" />
        </div>
        <section
          className="login-apresentacao"
          aria-hidden={centralizado}
          inert={centralizado}
          aria-labelledby="login-apresentacao-titulo"
        >
          <div className="login-apresentacao-conteudo">
            <div className="login-apresentacao-legenda">
              <span className="login-apresentacao-linha" />
              PLATAFORMA DE ARQUIVOS
            </div>

            <h2 id="login-apresentacao-titulo">
              Seus arquivos,
              <span> do seu jeito.</span>
            </h2>

            <p className="login-apresentacao-descricao">
              Organize documentos, compartilhe pastas e encontre
              o que precisa em um ambiente pensado para facilitar
              sua rotina.
            </p>

            <div className="login-beneficios">
              {beneficios.map(({ icone: Icone, titulo, descricao }) => (
                <div className="login-beneficio" key={titulo}>
                  <div className="login-beneficio-icone">
                    <Icone />
                  </div>

                  <div className="login-beneficio-textos">
                    <strong>{titulo}</strong>
                    <span>{descricao}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="login-apresentacao-rodape">
            <div className="login-apresentacao-destaque">
              <FiFileText />
              <span>Mais de 50 formatos suportados</span>
            </div>

            <div className="login-apresentacao-destaque">
              <FiCheck />
              <span>Cadastro gratuito</span>
            </div>
          </div>
        </section>

        <section
          ref={areaRef}
          className="login-area"
          aria-label="Acesso à plataforma"
          onFocusCapture={iniciarCentralizacao}
          onClickCapture={iniciarCentralizacao}
        >
          <div className="login-card">
            <header className="login-header">
              <div className="login-header-icon">
                {aba === 'login' ? <FiLogIn /> : <FiUserPlus />}
              </div>

              <span className="login-header-legenda">
                {aba === 'login' ? 'ÁREA DE ACESSO' : 'NOVA CONTA'}
              </span>

              <h1 className="login-header-title">
                {aba === 'login' ? 'Bem-vindo de volta' : 'Crie sua conta'}
              </h1>

              <p className="login-header-subtitle">
                {aba === 'login'
                  ? 'Entre para acessar seus arquivos e pastas.'
                  : 'Comece a organizar seus arquivos gratuitamente.'}
              </p>
            </header>

            <div className="login-tabs" aria-label="Tipo de acesso">
              <button
                type="button"
                className={`login-tab ${aba === 'login' ? 'login-tab-active' : ''}`}
                onClick={() => trocarAba('login')}
                aria-pressed={aba === 'login'}
                disabled={carregando}
              >
                <FiLogIn />
                Entrar
              </button>

              <button
                type="button"
                className={`login-tab ${aba === 'cadastro' ? 'login-tab-active' : ''}`}
                onClick={() => trocarAba('cadastro')}
                aria-pressed={aba === 'cadastro'}
                disabled={carregando}
              >
                <FiUserPlus />
                Criar conta
              </button>
            </div>

            {erro && (
              <div
                className="login-message login-message-error"
                role="alert"
              >
                <FiShield />
                <span>{erro}</span>
              </div>
            )}

            {aba === 'login' && (
              <form
                className="login-form"
                onSubmit={handleLogin}
                onKeyDown={(event) => {
                  if (
                    event.key !== 'Enter' ||
                    event.nativeEvent.isComposing ||
                    !(event.target instanceof HTMLInputElement)
                  ) return

                  event.preventDefault()

                  if (event.repeat || carregando || !validacaoLogin.valido) return

                  event.currentTarget.requestSubmit()
                }}
                noValidate
              >
                <Input
                  label="E-mail"
                  type="email"
                  placeholder="seu@email.com"
                  icon={<FiMail />}
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  autoComplete="email"
                  error={
                    mostrarErrosLogin
                      ? validacaoLogin.erros.loginEmail
                      : undefined
                  }
                />

                <div className="login-campo-senha">
                  <Input
                    label="Senha"
                    type={mostrarSenhaLogin ? 'text' : 'password'}
                    placeholder="Digite sua senha"
                    icon={<FiLock />}
                    value={loginSenha}
                    onChange={(e) => setLoginSenha(e.target.value)}
                    autoComplete="current-password"
                    error={
                      mostrarErrosLogin
                        ? validacaoLogin.erros.loginSenha
                        : undefined
                    }
                  />

                  <button
                    type="button"
                    className="login-senha-toggle"
                    onClick={() => setMostrarSenhaLogin((v) => !v)}
                    aria-label={
                      mostrarSenhaLogin ? 'Ocultar senha' : 'Mostrar senha'
                    }
                    aria-pressed={mostrarSenhaLogin}
                  >
                    {mostrarSenhaLogin ? <FiEyeOff /> : <FiEye />}
                  </button>
                </div>

<button
  type="button"
  className="auth-esqueci-senha"
  onClick={() => setRecuperarSenha(true)}
  disabled={carregando}
>
  Esqueci minha senha
</button>
<Button
  type="submit"
  variant="primary"
  size="lg"
  fullWidth
  loading={carregandoLogin}
  loadingText="Entrando..."
  icon={<FiLogIn />}
  disabled={carregando || !validacaoLogin.valido}
>
  Entrar
</Button>
              </form>
            )}

            {aba === 'cadastro' && (
              <form
                className="login-form"
                onSubmit={handleCadastro}
                onKeyDown={(event) => {
                  if (
                    event.key !== 'Enter' ||
                    event.nativeEvent.isComposing ||
                    !(event.target instanceof HTMLInputElement)
                  ) return

                  event.preventDefault()

                  if (event.repeat || carregando || !validacaoCadastro.valido) return

                  event.currentTarget.requestSubmit()
                }}
                noValidate
              >
                <Input
                  label="Nome"
                  type="text"
                  placeholder="Seu nome completo"
                  icon={<FiUser />}
                  value={cadastroNome}
                  onChange={(e) => setCadastroNome(e.target.value)}
                  autoComplete="name"
                  error={
                    mostrarErrosCadastro
                      ? validacaoCadastro.erros.cadastroNome
                      : undefined
                  }
                />

                <Input
                  label="E-mail"
                  type="email"
                  placeholder="seu@email.com"
                  icon={<FiMail />}
                  value={cadastroEmail}
                  onChange={(e) => setCadastroEmail(e.target.value)}
                  autoComplete="email"
                  error={
                    mostrarErrosCadastro
                      ? validacaoCadastro.erros.cadastroEmail
                      : undefined
                  }
                />

                <div className="login-campo-senha">
                  <Input
                    label="Senha"
                    type={mostrarSenhaCadastro ? 'text' : 'password'}
                    placeholder="Crie uma senha"
                    icon={<FiLock />}
                    value={cadastroSenha}
                    onChange={(e) => setCadastroSenha(e.target.value)}
                    autoComplete="new-password"
                    error={
                      mostrarErrosCadastro
                        ? validacaoCadastro.erros.cadastroSenha
                        : undefined
                    }
                    hint="Mínimo de 6 caracteres"
                  />

                  <button
                    type="button"
                    className="login-senha-toggle"
                    onClick={() => setMostrarSenhaCadastro((v) => !v)}
                    aria-label={
                      mostrarSenhaCadastro ? 'Ocultar senha' : 'Mostrar senha'
                    }
                    aria-pressed={mostrarSenhaCadastro}
                  >
                    {mostrarSenhaCadastro ? <FiEyeOff /> : <FiEye />}
                  </button>
                </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              loading={carregandoCadastro}
              loadingText="Criando conta..."
              icon={<FiUserPlus />}
              disabled={carregando || !validacaoCadastro.valido}
            >
              Criar conta
            </Button>
              </form>
            )}

            <LoginGoogle disabled={carregando} />

            {recuperarSenha && (
              <ModalRecuperarSenha
                open={recuperarSenha}
                onClose={() => setRecuperarSenha(false)}
                emailInicial={loginEmail}
              />
            )}
          </div>
        </section>
      </div>
    </AuthLayout>
  )
}

import '../../components/layout/FundoDecorativo.css'

