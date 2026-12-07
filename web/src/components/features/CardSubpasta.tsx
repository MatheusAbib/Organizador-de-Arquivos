import { PastaItem, type PastaItemProps } from './PastaItem'

export function CardSubpasta(props: PastaItemProps) {
  return <PastaItem {...props} lista={false} />
}