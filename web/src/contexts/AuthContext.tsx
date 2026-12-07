import {
  createContext,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode
} from 'react'
import { useNavigate } from 'react-router-dom'
import { useToast } from '@/hooks/useToast'
import {
  api,
  salvarSessao,
  limparSessao,
  obterUsuarioSalvo,
  obterToken,
  obterExpiracaoToken,
  tokenExpirado,
  encerrarSessao,
  EVENTO_SESSAO_ENCERRADA,
  type MotivoSessao
} from '@/services/api'
import type { AuthContextValue, RespostaLogin, Usuario } from '@/types/auth'

const AuthContext = createContext<AuthContextValue | null>(null)
const NOTIFICACAO_KEY = 'auth_notificacao_pendente'

function obterUsuarioInicial(): Usuario | null {
  const token = obterToken()

  if (!token || obterExpiracaoToken(token) === null || tokenExpirado(token)) {
    return null
  }

  return obterUsuarioSalvo<Usuario>()
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(obterUsuarioInicial)
  const [token, setToken] = useState<string | null>(obterToken)
  const navigate = useNavigate()
  const toast = useToast()
  const toastRef = useRef(toast)

  useEffect(() => {
    toastRef.current = toast
  }, [toast])

  const exibirNotificacaoPendente = useCallback(() => {
    if (document.visibilityState !== 'visible') return

    const motivo = sessionStorage.getItem(NOTIFICACAO_KEY)

    if (!motivo) return

    sessionStorage.removeItem(NOTIFICACAO_KEY)

    toastRef.current.erro(
      motivo === 'expirado'
        ? 'Sua sessão expirou. Faça login novamente para continuar.'
        : 'Sua sessão não é mais válida. Faça login novamente.'
    )
  }, [])

  const finalizarSessao = useCallback(
    (motivo: MotivoSessao) => {
      setUsuario(null)
      setToken(null)

      sessionStorage.setItem(NOTIFICACAO_KEY, motivo)

      navigate('/login', { replace: true })
      exibirNotificacaoPendente()
    },
    [navigate, exibirNotificacaoPendente]
  )

  const login = useCallback(async (email: string, senha: string) => {
    const { data } = await api.post<RespostaLogin>('/login', { email, senha })

    if (
      obterExpiracaoToken(data.token) === null ||
      tokenExpirado(data.token)
    ) {
      throw new Error('Token de autenticação inválido ou expirado')
    }

    sessionStorage.removeItem(NOTIFICACAO_KEY)
    salvarSessao(data.token, data.usuario)
    setToken(data.token)
    setUsuario(data.usuario)
  }, [])

  const cadastrar = useCallback(async (
    nome: string,
    email: string,
    senha: string
  ) => {
    const { data } = await api.post<RespostaLogin>('/cadastro', {
      nome,
      email,
      senha
    })

    if (
      !data.token ||
      obterExpiracaoToken(data.token) === null ||
      tokenExpirado(data.token)
    ) {
      throw new Error('Token de autenticação inválido ou expirado')
    }

    sessionStorage.removeItem(NOTIFICACAO_KEY)
    salvarSessao(data.token, data.usuario)
    setToken(data.token)
    setUsuario(data.usuario)
  }, [])

  const loginGoogle = useCallback(async (credential: string) => {
    const { data } = await api.post<RespostaLogin & { novoCadastro: boolean }>(
      '/auth/google',
      { credential }
    )

    if (
      obterExpiracaoToken(data.token) === null ||
      tokenExpirado(data.token)
    ) {
      throw new Error('Token de autenticação inválido ou expirado')
    }

    sessionStorage.removeItem(NOTIFICACAO_KEY)
    salvarSessao(data.token, data.usuario)
    setToken(data.token)
    setUsuario(data.usuario)

    return data.novoCadastro
  }, [])

  const logout = useCallback(() => {
    limparSessao()
    sessionStorage.removeItem(NOTIFICACAO_KEY)
    setToken(null)
    setUsuario(null)
  }, [])

  const atualizarUsuario = useCallback((novo: Usuario) => {
    const tokenAtual = obterToken()

    if (!tokenAtual) return

    const expiracao = obterExpiracaoToken(tokenAtual)

    if (expiracao === null || tokenExpirado(tokenAtual)) {
      encerrarSessao(
        expiracao === null ? 'invalido' : 'expirado',
        tokenAtual
      )
      return
    }

    salvarSessao(tokenAtual, novo)
    setUsuario(novo)
  }, [])

  useEffect(() => {
    let temporizador: number | undefined

    function cancelarTemporizador() {
      if (temporizador !== undefined) {
        window.clearTimeout(temporizador)
        temporizador = undefined
      }
    }

    function verificarSessao() {
      cancelarTemporizador()

      const tokenAtual = obterToken()

      if (!tokenAtual) {
        setToken(null)
        setUsuario(null)
        exibirNotificacaoPendente()
        return
      }

      const expiracao = obterExpiracaoToken(tokenAtual)

      if (expiracao === null) {
        encerrarSessao('invalido', tokenAtual)
        return
      }

      const restante = expiracao - Date.now()

      if (restante <= 0) {
        encerrarSessao('expirado', tokenAtual)
        return
      }

      if (tokenAtual !== token) {
        setToken(tokenAtual)
        setUsuario(obterUsuarioSalvo<Usuario>())
      }

      temporizador = window.setTimeout(
        verificarSessao,
        Math.min(restante, 2147483647)
      )

      exibirNotificacaoPendente()
    }

    function handleSessaoEncerrada(event: Event) {
      cancelarTemporizador()

      const { detail } = event as CustomEvent<MotivoSessao>

      finalizarSessao(detail)
    }

    function handleStorage(event: StorageEvent) {
      if (event.storageArea !== localStorage) return

      if (event.key === 'auth_token' || event.key === null) {
        if (!obterToken() && event.oldValue && tokenExpirado(event.oldValue)) {
          cancelarTemporizador()
          finalizarSessao('expirado')
          return
        }

        verificarSessao()
      }

      if (event.key === 'auth_usuario' && obterToken()) {
        setUsuario(obterUsuarioSalvo<Usuario>())
      }
    }

    window.addEventListener(EVENTO_SESSAO_ENCERRADA, handleSessaoEncerrada)
    window.addEventListener('storage', handleStorage)
    window.addEventListener('focus', verificarSessao)
    window.addEventListener('pageshow', verificarSessao)
    document.addEventListener('visibilitychange', verificarSessao)

    verificarSessao()

    return () => {
      cancelarTemporizador()

      window.removeEventListener(EVENTO_SESSAO_ENCERRADA, handleSessaoEncerrada)
      window.removeEventListener('storage', handleStorage)
      window.removeEventListener('focus', verificarSessao)
      window.removeEventListener('pageshow', verificarSessao)
      document.removeEventListener('visibilitychange', verificarSessao)
    }
  }, [token, finalizarSessao, exibirNotificacaoPendente])

  return (
    <AuthContext.Provider
      value={{
        usuario,
        autenticado: !!usuario,
        ehAdmin: usuario?.tipo === 'admin',
        login,
        cadastrar,
        loginGoogle,
        logout,
        atualizarUsuario
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export { AuthContext }
