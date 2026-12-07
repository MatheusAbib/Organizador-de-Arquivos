export interface Usuario {
  id: number
  nome: string
  email: string
  tipo: 'user' | 'admin'
}

export interface RespostaLogin {
  message: string
  token: string
  usuario: Usuario
}

export interface AuthContextValue {
  usuario: Usuario | null
  autenticado: boolean
  ehAdmin: boolean
  login: (email: string, senha: string) => Promise<void>
  cadastrar: (nome: string, email: string, senha: string) => Promise<void>
  loginGoogle: (credential: string) => Promise<boolean>
  logout: () => void
  atualizarUsuario: (usuario: Usuario) => void
}
