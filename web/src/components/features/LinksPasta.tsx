import { LinksCompartilhamento } from './LinksCompartilhamento'

interface LinksPastaProps {
  pastaId: number
  nome?: string
  caminho?: string
}

export function LinksPasta({ pastaId, nome, caminho }: LinksPastaProps) {
  return (
    <LinksCompartilhamento
      key={pastaId}
      id={pastaId}
      tipo="pasta"
      nome={nome}
      caminho={caminho}
    />
  )
}