import { useEffect, useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { api } from '@/services/api'

export interface PersonalizacaoPasta {
  cor: string | null
  icone: string
  fixada: boolean
}

interface Personalizacao {
  pastas: Record<number, PersonalizacaoPasta>
  etiquetas: Record<string, string>
}

export const pastaPadrao: PersonalizacaoPasta = {
  cor: null,
  icone: 'pasta',
  fixada: false
}

const vazio: Personalizacao = { pastas: {}, etiquetas: {} }

interface Registro {
  dados: Personalizacao
  carregado: boolean
  requisicao?: Promise<void>
  ouvintes: Set<() => void>
}

const registros = new Map<number, Registro>()

function obterRegistro(id: number): Registro {
  let registro = registros.get(id)

  if (!registro) {
    registro = {
      dados: vazio,
      carregado: false,
      ouvintes: new Set()
    }

    registros.set(id, registro)
  }

  return registro
}

function notificar(registro: Registro) {
  registro.ouvintes.forEach(fn => fn())
}

function carregar(registro: Registro) {
  if (registro.carregado || registro.requisicao) return

  registro.requisicao = api.get<Personalizacao>('/produtividade/personalizacao')
    .then(({ data }) => {
      registro.dados = data
      registro.carregado = true
      notificar(registro)
    })
    .catch(() => undefined)
    .finally(() => {
      registro.requisicao = undefined
    })
}

export function usePersonalizacao() {
  const { usuario } = useAuth()
  const id = Number(usuario?.id ?? 0)
  const [, atualizar] = useState(0)
  const registro = id ? obterRegistro(id) : undefined

  useEffect(() => {
    if (!registro) return

    const ouvir = () => atualizar(valor => valor + 1)

    registro.ouvintes.add(ouvir)
    carregar(registro)

    return () => {
      registro.ouvintes.delete(ouvir)
    }
  }, [registro])

  async function salvarPasta(pastaId: number, valor: PersonalizacaoPasta) {
    if (!registro) throw new Error('Sessão indisponível')

    const { data } = await api.put<PersonalizacaoPasta>(
      `/produtividade/personalizacao/pastas/${pastaId}`,
      valor
    )

    registro.dados = {
      ...registro.dados,
      pastas: { ...registro.dados.pastas, [pastaId]: data }
    }

    notificar(registro)
  }

  async function salvarCorEtiqueta(etiqueta: string, cor: string | null) {
    if (!registro) throw new Error('Sessão indisponível')

    await api.put('/produtividade/personalizacao/etiquetas', { etiqueta, cor })

    const etiquetas = { ...registro.dados.etiquetas }

    if (cor) etiquetas[etiqueta] = cor
    else delete etiquetas[etiqueta]

    registro.dados = { ...registro.dados, etiquetas }
    notificar(registro)
  }

  return {
    dados: registro?.dados ?? vazio,
    pronto: registro?.carregado ?? false,
    salvarPasta,
    salvarCorEtiqueta
  }
}