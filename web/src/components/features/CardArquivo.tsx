import { ArquivoItem, type ArquivoItemProps } from './ArquivoItem'

export function CardArquivo(props: ArquivoItemProps) {
  return <ArquivoItem {...props} lista={false} />
}
