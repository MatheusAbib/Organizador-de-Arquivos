import { ArquivoItem, type ArquivoItemProps } from './ArquivoItem'

export function LinhaArquivo(props: ArquivoItemProps) {
  return <ArquivoItem {...props} lista={true} />
}
