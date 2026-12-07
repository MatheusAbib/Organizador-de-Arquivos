import { useCapasVideos } from '@/hooks/useCapasVideos'
import { useState } from 'react'
import { FiPlay } from 'react-icons/fi'
import { ImagemCarregando } from '@/components/ui/ImagemCarregando'
import { obterEstiloTipo } from '@/utils/tiposArquivo'
import { obterUrlArquivo } from '@/utils/formatadores'
import { useMiniaturaArquivo } from '@/hooks/useMiniaturaArquivo'
import { useMiniaturaMidia } from '@/hooks/useMiniaturaMidia'
import type { Arquivo } from '@/types/arquivo'
import './MiniaturaArquivo.css'

export function MiniaturaArquivo({ arquivo, onClick }: { arquivo: Arquivo; onClick?: () => void }) {
  const [erro, setErro] = useState(false)
  const estilo = obterEstiloTipo(arquivo.tipo_arquivo)
  const { ref, miniatura, carregando } = useMiniaturaArquivo(arquivo.nome_arquivo, arquivo.tamanho)
  const { capas } = useCapasVideos(arquivo.tipo_arquivo === 'video')
  const capa = capas.find(c =>
    c.arquivo_id === arquivo.id &&
    c.nome_arquivo === arquivo.nome_arquivo
  )
  const midia = useMiniaturaMidia(arquivo.nome_arquivo, arquivo.url_visualizacao, capa?.segundo)

  return (
    <div
      ref={elemento => {
        ref.current = elemento
        midia.ref.current = elemento
      }}
      className="miniatura-arquivo"
      style={{ background: `${estilo.cor}19`, color: estilo.cor }}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') onClick() } : undefined}
    >
      {arquivo.tipo_arquivo === 'imagem' && !erro ? (
        <ImagemCarregando
          src={arquivo.url_visualizacao ?? obterUrlArquivo(arquivo.nome_arquivo)}
          alt={arquivo.nome_original}
          onError={() => setErro(true)}
        />
      ) : midia.src ? (
        <>
          <img src={midia.src} alt="" />
          {arquivo.tipo_arquivo === 'video' && (
            <span className="miniatura-video-play"><FiPlay /></span>
          )}
        </>
      ) : miniatura?.tipo === 'imagem' ? (
        <img className="miniatura-documento" src={miniatura.src} alt="" />
      ) : miniatura?.tipo === 'slide' ? (
        <div className="miniatura-slide">
          <iframe
            title="Primeiro slide"
            tabIndex={-1}
            sandbox=""
            srcDoc={`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: blob:; style-src 'unsafe-inline'; font-src data:;"><style>html,body{margin:0;overflow:hidden;width:480px;height:270px}button{display:none!important}</style>${miniatura.html}`}
          />
        </div>
      ) : carregando || midia.carregando ? (
        <span className="miniatura-documento-loader" aria-label="Carregando miniatura" />
      ) : (
        <span className="miniatura-arquivo-icone">{estilo.icone}</span>
      )}
    </div>
  )
}