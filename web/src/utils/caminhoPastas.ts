import type { Pasta } from '@/types/arquivo'

export function obterCaminhoPastas(
  pastaId: number | null,
  pastas: Pasta[],
  raizCompartilhada?: Pasta | null
): Pasta[] {
  const caminho: Pasta[] = []
  const visitadas = new Set<number>()
  const mapa = new Map(pastas.map(pasta => [pasta.id, pasta]))

  if (raizCompartilhada) {
    mapa.set(raizCompartilhada.id, raizCompartilhada)
  }

  let id = pastaId

  while (id !== null && !visitadas.has(id)) {
    const pasta = mapa.get(id)

    if (!pasta) break

    visitadas.add(id)
    caminho.unshift(pasta)

    if (id === raizCompartilhada?.id) break

    id = pasta.pasta_pai_id
  }

  return caminho
}