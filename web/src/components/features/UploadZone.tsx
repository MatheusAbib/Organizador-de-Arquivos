import { useRef, useState, type ChangeEvent, type DragEvent, type MouseEvent } from 'react'
import { FiFolderPlus, FiUploadCloud } from 'react-icons/fi'
import { totalFormatos } from '@/utils/tiposArquivo'
import './UploadZone.css'

interface UploadZoneProps {
  onUpload: (arquivos: FileList) => void
  onNovaPasta?: () => void
  raiz?: boolean
}

export function UploadZone({ onUpload, onNovaPasta, raiz = false }: UploadZoneProps) {
  const [arrastando, setArrastando] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  function abrirSeletor() {
    inputRef.current?.click()
  }

  function handleClick(e: MouseEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest('button, input')) return
    abrirSeletor()
  }

  function handleArquivos(e: ChangeEvent<HTMLInputElement>) {
    if (e.target.files && e.target.files.length > 0) {
      onUpload(e.target.files)
      e.target.value = ''
    }
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault()
    setArrastando(false)

    if (e.dataTransfer.files.length > 0) {
      onUpload(e.dataTransfer.files)
    }
  }

  return (
    <div
      className={`upload-zone ${arrastando ? 'upload-zone-ativo' : ''}`}
      onClick={handleClick}
      onDragOver={e => {
        e.preventDefault()
        setArrastando(true)
      }}
      onDragLeave={e => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setArrastando(false)
        }
      }}
      onDrop={handleDrop}
    >
      <div className="upload-zone-simbolo">
        <FiUploadCloud className="upload-zone-icon" />
      </div>

      <div className="upload-zone-texto">
        <p className="upload-zone-titulo">
          Arraste seus arquivos aqui
        </p>

        <small className="upload-zone-info">
          {totalFormatos} formatos suportados · até 1 GB por arquivo
        </small>
      </div>

      <div className="upload-zone-acoes">
        <button
          type="button"
          className="upload-zone-enviar"
          onClick={abrirSeletor}
        >
          <FiUploadCloud />
          Enviar arquivos
        </button>

        {onNovaPasta && (
          <button
            type="button"
            className="upload-zone-formatos"
            onClick={onNovaPasta}
          >
            <FiFolderPlus />
            {raiz ? 'Nova pasta' : 'Adicionar subpasta'}
          </button>
        )}
      </div>

      <input
        id="dashboard-upload-input"
        ref={inputRef}
        type="file"
        multiple
        hidden
        onChange={handleArquivos}
      />
    </div>
  )
}