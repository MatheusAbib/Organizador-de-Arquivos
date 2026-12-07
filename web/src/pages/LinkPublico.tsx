import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { FiDownload, FiLock, FiFile, FiFolder, FiUser, FiClock, FiShield, FiAlertCircle, FiEye, FiEyeOff } from 'react-icons/fi'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { useToast } from '@/hooks/useToast'
import '@/components/layout/AppLayout.css'
import './LinkPublico.css'

type Info = { nome_original: string; protegido: number; responsavel: string; tamanho: number; expira_em: string }

export function LinkPublico() {
  const { token } = useParams()
  const toast = useToast()
  const [senha, setSenha] = useState('')
  const [mostrarSenha, setMostrarSenha] = useState(false)
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [info, setInfo] = useState<Info | null>(null)
  const [carregando, setCarregando] = useState(true)
  const endereco = `/api/link-publico/${encodeURIComponent(token ?? '')}`
  useEffect(() => {
    const controller = new AbortController()
    setInfo(null); setSenha(''); setErro(''); setCarregando(true)
    fetch(endereco, { signal: controller.signal, cache: 'no-store' }).then(async r => {
      if (!r.ok) throw new Error('Link indisponível ou expirado.')
      const dados = await r.json()
      if (!controller.signal.aborted) setInfo(dados)
    }).catch(() => { if (!controller.signal.aborted) setErro('Link indisponível ou expirado.') }).finally(() => { if (!controller.signal.aborted) setCarregando(false) })
    return () => controller.abort()
  }, [endereco])
  async function baixar() {
    if (!info || ocupado) return
    setOcupado(true); setErro('')
    try {
      const r = await fetch(endereco, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ senha: info.protegido ? senha : '' }) })
      if (!r.ok) throw new Error(r.status === 403 ? 'Senha incorreta.' : 'Link indisponível ou expirado.')
      const blob = await r.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a'); a.href = url; a.download = info.nome_original; a.click()
      setTimeout(() => URL.revokeObjectURL(url), 60000)
      toast.sucesso('Download iniciado')
    } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível baixar') } finally { setOcupado(false) }
  }
  return <main className="link-publico app-layout-decorado">
    <div className="app-layout-desenhos" aria-hidden="true" />
    <div className="link-publico-marca"><FiFolder /> Organizador de Arquivos</div>
    <section className="link-publico-card">
      <div className="link-publico-icone"><FiFile /></div>
      <h1>Arquivo compartilhado</h1>
      {carregando ? <p role="status">Carregando arquivo...</p> : info ? <>
        <div className="link-publico-responsavel"><FiUser /><span>Compartilhado por <strong>{info.responsavel}</strong></span></div>
        <div className="link-publico-arquivo"><FiFile /><div><strong>{info.nome_original}</strong><small>{new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(info.tamanho / (info.tamanho >= 1048576 ? 1048576 : 1024))} {info.tamanho >= 1048576 ? 'MB' : 'KB'}</small></div></div>
        <div className="link-publico-meta"><span><FiClock /> Válido até {new Date(info.expira_em).toLocaleString('pt-BR')}</span><span><FiShield /> {info.protegido ? 'Protegido por senha' : 'Sem senha'}</span></div>
        <form onSubmit={e => { e.preventDefault(); void baixar() }}>
          {!!info.protegido && (
  <div className="link-publico-senha">
    <Input
      label="Senha de acesso"
      type={mostrarSenha ? 'text' : 'password'}
      placeholder="Digite a senha"
      icon={<FiLock />}
      value={senha}
      disabled={ocupado}
      onChange={e => setSenha(e.target.value)}
    />
    <button
      type="button"
      className="link-publico-senha-toggle"
      aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
      aria-pressed={mostrarSenha}
      onClick={() => setMostrarSenha(v => !v)}
    >
      {mostrarSenha ? <FiEyeOff /> : <FiEye />}
    </button>
  </div>
)}
          {erro && <div className="link-publico-erro" role="alert"><FiAlertCircle />{erro}</div>}
          <Button type="submit" icon={<FiDownload />} disabled={ocupado || (!!info.protegido && !senha)} loading={ocupado} loadingText="Baixando...">Baixar arquivo</Button>
        </form>
      </> : <div className="link-publico-erro" role="alert"><FiAlertCircle />{erro}</div>}
    </section>
  </main>
}
