import { LinksCompartilhamento } from './LinksCompartilhamento'

export function LinksPasta({ pastaId }: { pastaId: number }) {
  return <LinksCompartilhamento key={pastaId} id={pastaId} tipo="pasta" />
}