import { useState } from 'react'
import { FiMusic, FiVideo } from 'react-icons/fi'
import { ErroVisualizador } from '@/components/ui/ErroVisualizador'

interface Props {
  url: string
  video: boolean
  nome: string
  onBaixar?: () => void
}

export default function Midia({ url, video, nome, onBaixar }: Props) {
  const [erro, setErro] = useState(false)

  if (erro) {
    return <ErroVisualizador
      icone={video ? <FiVideo /> : <FiMusic />}
      titulo="Não foi possível reproduzir"
      descricao="O formato ou codec deste arquivo pode não ser compatível com seu navegador."
      onBaixar={onBaixar}
    />
  }

  return video ? (
    <div className="ve-video">
      <video src={url} controls playsInline preload="metadata" onError={() => setErro(true)} />
    </div>
  ) : (
    <div className="ve-audio">
      <span className="ve-audio-icone"><FiMusic /></span>
      <strong>{nome}</strong>
      <audio src={url} controls preload="metadata" onError={() => setErro(true)} />
    </div>
  )
}