import { FiBarChart2, FiArchive, FiBookOpen, FiBox, FiCode, FiDatabase, FiDisc, FiFile, FiFileText, FiImage, FiList, FiMusic, FiPackage, FiPenTool, FiShield, FiType, FiVideo } from 'react-icons/fi'
import { FaFileExcel, FaFilePdf, FaFilePowerpoint, FaFileWord } from 'react-icons/fa'
import type { TipoArquivo } from '@/types/arquivo'
import formatos from './formatos.json'

const icones = { FiBarChart2, FaFilePdf, FaFileWord, FaFileExcel, FaFilePowerpoint, FiImage, FiVideo, FiMusic, FiArchive, FiCode, FiList, FiDatabase, FiPenTool, FiBox, FiType, FiBookOpen, FiPackage, FiDisc, FiShield, FiFile, FiFileText }

export const catalogoFormatos = formatos.map(formato => ({
  ...formato,
  id: formato.id as TipoArquivo,
  icone: icones[formato.icone as keyof typeof icones]
}))

export const totalFormatos = catalogoFormatos.reduce((total, formato) => total + formato.extensoes.length, 0)

interface EstiloTipo {
  icone: React.ReactNode
  label: string
  cor: string
}

export const estilosPorTipo = Object.fromEntries(catalogoFormatos.map(formato => {
  const Icone = formato.icone
  return [formato.id, { icone: <Icone />, label: formato.label, cor: formato.cor }]
})) as Record<TipoArquivo, EstiloTipo>

export function obterEstiloTipo(tipo: TipoArquivo): EstiloTipo {
  return estilosPorTipo[tipo] ?? estilosPorTipo.outros
}
