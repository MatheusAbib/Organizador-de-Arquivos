import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'

const TOKEN_KEY = 'auth_token'
const USUARIO_KEY = 'auth_usuario'

export const EVENTO_SESSAO_ENCERRADA = 'auth:sessao-encerrada'

export type MotivoSessao = 'expirado' | 'invalido'

export const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json'
  }
})

export function obterExpiracaoToken(token: string): number | null {
  try {
    const partes = token.split('.')

    if (partes.length !== 3) return null

    const base64 = partes[1].replace(/-/g, '+').replace(/_/g, '/')
    const payload = JSON.parse(atob(base64))

    if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp)) {
      return null
    }

    return payload.exp * 1000
  } catch {
    return null
  }
}

export function obterToken() {
  return localStorage.getItem(TOKEN_KEY)
}

export function tokenExpirado(token: string): boolean {
  const expiracao = obterExpiracaoToken(token)
  return expiracao !== null && Date.now() >= expiracao
}

export function salvarSessao(token: string, usuario: unknown) {
  localStorage.setItem(USUARIO_KEY, JSON.stringify(usuario))
  localStorage.setItem(TOKEN_KEY, token)
}

export function limparSessao() {
  try { indexedDB.deleteDatabase('organizador-miniaturas-v1') } catch { }
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USUARIO_KEY)
  void fetch('/api/sessao/encerrar', { method: 'POST', credentials: 'same-origin' }).catch(() => {})
}

export function encerrarSessao(motivo: MotivoSessao, token: string) {
  if (obterToken() !== token) return

  limparSessao()

  window.dispatchEvent(
    new CustomEvent<MotivoSessao>(EVENTO_SESSAO_ENCERRADA, {
      detail: motivo
    })
  )
}

export function obterUsuarioSalvo<T>(): T | null {
  const raw = localStorage.getItem(USUARIO_KEY)

  if (!raw) return null

  try {
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

function rotaPublica(url?: string): boolean {
  const rota = url?.split('?')[0]
  return rota === '/login' || rota === '/cadastro' || rota?.startsWith('/auth/') === true
}

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {

  if (rotaPublica(config.url)) return config

  const token = obterToken()

  if (token) {
    const expiracao = obterExpiracaoToken(token)

    if (expiracao === null || tokenExpirado(token)) {
      encerrarSessao(expiracao === null ? 'invalido' : 'expirado', token)
      return Promise.reject(new Error('Sessão encerrada'))
    }

    config.headers.Authorization = `Bearer ${token}`
  }

  return config
})

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ error?: string; expirado?: boolean }>) => {
    if (
      error.response?.status === 401 &&
      !rotaPublica(error.config?.url)
    ) {
      const token = obterToken()
      const authorization = error.config?.headers.Authorization

      if (token && authorization === `Bearer ${token}`) {
        encerrarSessao(
          error.response.data?.expirado || tokenExpirado(token)
            ? 'expirado'
            : 'invalido',
          token
        )
      }
    }

    return Promise.reject(error)
  }
)
api.interceptors.response.use(resposta => {
  const metodo = resposta.config.method?.toLowerCase()
  const caminho = (resposta.config.url ?? '').split('?')[0].replace(/\/$/, '')

  const alterouLixeira =
    (metodo === 'delete' && (
      /\/(?:arquivos|pastas)\/\d+$/.test(caminho) ||
      /\/versoes\/\d+\/\d+$/.test(caminho) ||
      /\/lixeira\/(?:arquivos|pastas|versoes)\/\d+$/.test(caminho)
    )) ||
    (metodo === 'post' &&
      /\/lixeira\/(?:arquivos|pastas|versoes)\/\d+\/restaurar$/.test(caminho))

  if (alterouLixeira) {
    window.dispatchEvent(new Event('lixeira:atualizar'))
  }

  return resposta
})
