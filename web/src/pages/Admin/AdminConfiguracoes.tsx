import { useEffect, useState } from 'react'
import { FiImage, FiSave, FiSettings, FiUpload } from 'react-icons/fi'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Spinner } from '@/components/ui/Spinner'
import { useToast } from '@/hooks/useToast'
import { api } from '@/services/api'

export function AdminConfiguracoes() {
  const toast = useToast()
  const [nome, setNome] = useState('Organizador de Arquivos')
  const [nomeOriginal, setNomeOriginal] = useState('Organizador de Arquivos')
  const [favicon, setFavicon] = useState<string | null>(null)
  const [preview, setPreview] = useState(`/favicon.ico?v=${Date.now()}`)
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState(false)
  const [versao, setVersao] = useState(0)

  useEffect(() => {
    let ativo = true
    setCarregando(true)
    setErro(false)
    api.get('/admin/configuracoes')
      .then(({ data }) => {
        if (!ativo) return
        const atual = data.site_nome || 'Organizador de Arquivos'
        setNome(atual)
        setNomeOriginal(atual)
      })
      .catch(() => { if (ativo) setErro(true) })
      .finally(() => { if (ativo) setCarregando(false) })
    return () => { ativo = false }
  }, [versao])

  function selecionar(arquivo?: File) {
    if (!arquivo) return

    if (!/\.(png|ico)$/i.test(arquivo.name) || arquivo.size > 524288) {
      toast.erro('Selecione um PNG ou ICO de até 512 KB')
      return
    }

    const leitor = new FileReader()
    leitor.onload = () => {
      const resultado = String(leitor.result)
      const conteudo = resultado.split(',')[1]
      if (!conteudo) return
      setFavicon(conteudo)
      setPreview(`data:${arquivo.name.toLowerCase().endsWith('.png') ? 'image/png' : 'image/x-icon'};base64,${conteudo}`)
    }
    leitor.onerror = () => toast.erro('Não foi possível ler a imagem')
    leitor.readAsDataURL(arquivo)
  }

  function cancelar() {
    setNome(nomeOriginal)
    setFavicon(null)
    setPreview(`/favicon.ico?v=${Date.now()}`)
  }

  async function salvar() {
    if (!nome.trim() || salvando) return
    setSalvando(true)

    try {
      await api.put('/admin/configuracoes', {
        site_nome: nome.trim(),
        ...(favicon ? { favicon } : {})
      })

      setNomeOriginal(nome.trim())
      setFavicon(null)

      const url = `/favicon.ico?v=${Date.now()}`
      setPreview(url)
      document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]').forEach(link => {
        link.href = url
        link.removeAttribute('type')
      })

      document.title = nome.trim()
      toast.sucesso('Configurações atualizadas')
    } catch {
      toast.erro('Não foi possível salvar as configurações')
    } finally {
      setSalvando(false)
    }
  }

  if (carregando) return <Spinner />
  if (erro) return (
    <section className="admin-metrica-card">
      <p>Não foi possível carregar as configurações.</p>
      <Button onClick={() => setVersao(v => v + 1)}>Tentar novamente</Button>
    </section>
  )

  return (
    <section className="admin-metrica-card admin-configuracoes">
      <h3><FiSettings /> Configurações do sistema</h3>

      <Input label="Nome do sistema" value={nome}
        onChange={e => setNome(e.target.value)} maxLength={100} disabled={salvando} />

      <div className="admin-config-favicon">
        <div className="admin-config-preview">
          <img src={preview} alt="Favicon do sistema" />
        </div>
        <div className="admin-config-favicon-info">
          <strong><FiImage /> Ícone do navegador</strong>
          <small>PNG ou ICO, até 512 KB. Recomendado: 32 × 32 pixels.</small>
          <label className="admin-config-upload">
            <FiUpload /> Alterar ícone
            <input type="file" accept=".png,.ico" disabled={salvando}
              onChange={e => {
                selecionar(e.target.files?.[0])
                e.target.value = ''
              }} />
          </label>
        </div>
      </div>

      <div className="admin-config-acoes">
        <Button variant="secondary" onClick={cancelar} disabled={salvando}>Cancelar</Button>
        <Button icon={<FiSave />} onClick={salvar} loading={salvando}
          disabled={!nome.trim() || (nome === nomeOriginal && !favicon)}>
          Salvar alterações
        </Button>
      </div>
    </section>
  )
}