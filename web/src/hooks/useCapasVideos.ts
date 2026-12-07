import { useEffect, useState } from 'react'
import { api } from '@/services/api'
import { useAuth } from '@/hooks/useAuth'

type Capa = {
  arquivo_id: number
  nome_arquivo: string
  segundo: number
}

type Registro = {
  capas: Capa[]
  carregado: boolean
  ultimaFalha?: number
  requisicao?: Promise<void>
  ouvintes: Set<() => void>
}

const registros = new Map<number, Registro>()

function obterRegistro(id: number) {
  if (!registros.has(id)) {
    registros.set(id, {
      capas: [],
      carregado: false,
      ouvintes: new Set()
    })
  }

  return registros.get(id)!
}

function notificar(registro: Registro) {
  registro.ouvintes.forEach(fn => fn())
}

export function useCapasVideos(habilitado = true) {
  const { usuario } = useAuth()
  const id = Number(usuario?.id)
  const registro = id && habilitado ? obterRegistro(id) : undefined
  const [, atualizar] = useState(0)

  useEffect(() => {
    if (!registro) return

    const ouvinte = () => atualizar(v => v + 1)
    registro.ouvintes.add(ouvinte)

    if (
      !registro.carregado &&
      !registro.requisicao &&
      (!registro.ultimaFalha || Date.now() - registro.ultimaFalha >= 60000)
    ) {
      registro.requisicao = api.get<Capa[]>('/capas-videos')
        .then(r => {
          registro.capas = r.data
          registro.carregado = true
          registro.ultimaFalha = undefined
          notificar(registro)
        })
        .catch(() => {
          registro.ultimaFalha = Date.now()
        })
        .finally(() => {
          registro.requisicao = undefined
        })
    }

    return () => {
      registro.ouvintes.delete(ouvinte)
    }
  }, [registro])

  async function salvar(arquivoId: number, nome: string, segundo: number) {
    if (!registro) return

    const { data } = await api.put<Capa>(`/capas-videos/${arquivoId}`, {
      nome_arquivo: nome,
      segundo
    })

    registro.capas = [
      ...registro.capas.filter(c => c.arquivo_id !== arquivoId),
      data
    ]

    notificar(registro)
  }

  async function restaurar(arquivoId: number) {
    if (!registro) return

    await api.delete(`/capas-videos/${arquivoId}`)
    registro.capas = registro.capas.filter(c => c.arquivo_id !== arquivoId)
    notificar(registro)
  }

  return {
    capas: registro?.capas ?? [],
    salvar,
    restaurar
  }
}