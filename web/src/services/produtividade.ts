import { api } from './api'

export type Ordenacao = 'manual' | 'nome-asc' | 'nome-desc' | 'data-desc' | 'data-asc' | 'tamanho-desc' | 'tamanho-asc'

export interface Preferencias {
  visualizacao: 'grid' | 'lista'
  ordenacao: Ordenacao
  fileiras: number
}

export interface Recente {
  arquivo_id: number
  ultimo_acesso: string
}

export type Etiquetas = Record<number, string[]>

export async function obterPreferencias() {
  const { data } = await api.get<Preferencias>('/produtividade/preferencias')
  return data
}

export async function salvarPreferencias(preferencias: Preferencias) {
  await api.put('/produtividade/preferencias', preferencias)
}

export async function listarRecentes() {
  const { data } = await api.get<Recente[]>('/produtividade/recentes')
  return data
}

export async function registrarRecente(id: number) {
  await api.post(`/produtividade/recentes/${id}`)
}

export async function limparRecentes() {
  await api.delete('/produtividade/recentes')
}

export async function listarEtiquetas() {
  const { data } = await api.get<Etiquetas>('/produtividade/etiquetas')
  return data
}

export async function salvarEtiquetas(id: number, etiquetas: string[]) {
  const { data } = await api.put<string[]>(`/produtividade/etiquetas/${id}`, { etiquetas })
  return data
}