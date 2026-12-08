import { obterEstiloTipo } from '@/utils/tiposArquivo'
import { LinksCompartilhamento } from './LinksCompartilhamento'
import { podeVisualizar } from '@/utils/formatosVisualizacao'
import { useEffect, useState } from 'react'
import { useToast } from '@/hooks/useToast'
import { FiLink, FiClock, FiUpload, FiDownload, FiRefreshCw, FiFile, FiEye, FiAlertCircle, FiTrash2, FiEdit2 } from 'react-icons/fi'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { api, obterUsuarioSalvo } from '@/services/api'
import type { Arquivo } from '@/types/arquivo'
import './VersoesLinks.css'
import { VisualizadorArquivo } from './VisualizadorArquivo'

const separarNome = (nome:string) => {
  const i=nome.lastIndexOf('.')
  return i>0 ? {base:nome.slice(0,i),ext:nome.slice(i)} : {base:nome,ext:''}
}
const nomeValido = (nome:string,ext:string) => !!nome.trim() && !/[<>:"/\\|?*\x00-\x1f]/.test(nome.trim()) && !/[. ]$/.test(nome.trim()) && !/^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i.test(nome.trim()) && Array.from(nome.trim()+ext).length<=255

type Versao = {id:number; nome_original:string; tamanho:number; data:string}
export function baixarBlob(blob:Blob, nome:string) {
  const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download=nome; a.click(); setTimeout(()=>URL.revokeObjectURL(url),60000)
}
export function VersoesLinks({arquivo,onAtualizar}:{arquivo:Arquivo;onAtualizar?:()=>void}) {
  const toast = useToast()
  const [aba,setAba]=useState<'versoes'|'links-arquivos'|null>(null)
  const [versoes,setVersoes]=useState<Versao[]>([])
  const [erro,setErro]=useState('')
  const [ocupado,setOcupado]=useState(false)
  const [ficheiro,setFicheiro]=useState<File|null>(null)
  const [previa,setPrevia]=useState<Arquivo|null>(null)
  const [versaoExcluir,setVersaoExcluir]=useState<Versao|null>(null)

  const [nomeNova,setNomeNova]=useState('')
  const [versaoRenomear,setVersaoRenomear]=useState<Versao|null>(null)
  const [nomeEdicao,setNomeEdicao]=useState('')
  async function renomearVersao() {
    if(!versaoRenomear || ocupado || !nomeValido(nomeEdicao,separarNome(versaoRenomear.nome_original).ext)) return
    setOcupado(true)
    try {
      await api.put(`/versoes/${arquivo.id}/${versaoRenomear.id}`,{nome:nomeEdicao.trim()})
      setVersoes(lista=>lista.map(v=>v.id===versaoRenomear.id?{...v,nome_original:nomeEdicao.trim()+separarNome(v.nome_original).ext}:v))
      setVersaoRenomear(null)
      toast.sucesso('Versão renomeada com sucesso!')
    } catch {
      toast.erro('Não foi possível renomear a versão.')
    } finally {setOcupado(false)}
  }
  async function excluirVersao() {
    if (!versaoExcluir || ocupado) return
    setOcupado(true)
    try {
      await api.delete(`/versoes/${arquivo.id}/${versaoExcluir.id}`)
      setVersoes(anteriores => anteriores.filter(v => v.id !== versaoExcluir.id))
      setVersaoExcluir(null)
      toast.sucesso('Versão movida para a lixeira!')
    } catch {
      toast.erro('Não foi possível mover a versão para a lixeira.')
    } finally {
      setOcupado(false)
    }
  }
  const extensao = arquivo.nome_original.split('.').pop()?.toLowerCase() ?? ''
  const formatoInvalido = !!ficheiro && ficheiro.name.split('.').pop()?.toLowerCase() !== extensao
  const visualizavel = podeVisualizar(arquivo)
  useEffect(() => () => { if(previa?.url_visualizacao) URL.revokeObjectURL(previa.url_visualizacao) }, [previa])
  async function visualizar(v:Versao) {
    const {data} = await api.get<Blob>(`/versoes/${arquivo.id}/${v.id}/baixar`,{responseType:'blob'})
    const mime = arquivo.tipo_arquivo === 'pdf' ? 'application/pdf' : arquivo.tipo_arquivo === 'imagem' ? ({jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',gif:'image/gif',webp:'image/webp',bmp:'image/bmp',avif:'image/avif',ico:'image/x-icon'} as Record<string,string>)[extensao] || 'application/octet-stream' : 'application/octet-stream'
    const url = URL.createObjectURL(new Blob([data],{type:mime}))
    setPrevia({...arquivo,nome_original:v.nome_original,tamanho:v.tamanho,data_upload:v.data,url_visualizacao:url})
  }
  const dono=obterUsuarioSalvo<{id:number}>()?.id===arquivo.usuario_id
  async function carregar(tipo:'versoes'|'links-arquivos') {
    if(tipo==='versoes') setVersoes((await api.get<Versao[]>(`/versoes/${arquivo.id}`)).data)
  }
  async function executar(fn:()=>Promise<void>) {if(ocupado)return;setOcupado(true);setErro('');try{await fn()}catch{setErro('Não foi possível concluir. Verifique os dados e tente novamente.')}finally{setOcupado(false)}}
  function abrir(tipo:'versoes'|'links-arquivos'){setAba(tipo);setErro('');setFicheiro(null);if(tipo==='versoes')void executar(()=>carregar(tipo))}
  if(!dono)return null
  return <><div className="versoes-links-acoes"><Button variant="secondary" icon={<FiClock />} onClick={()=>abrir('versoes')}>Versionamento</Button><Button variant="secondary" icon={<FiLink />} onClick={()=>abrir('links-arquivos')}>Compartilhar link</Button></div><Modal open={aba!==null&&!previa} onClose={()=>{if(!ocupado)setAba(null)}} icon={aba==='versoes'?<FiClock />:<FiLink />} size="md" title={aba==='versoes'?'Versões do arquivo':'Compartilhar por link'}><div className="versoes-links"><div className="versoes-links-arquivo">
  <span
  aria-hidden="true"
  style={{
    color: obterEstiloTipo(arquivo.tipo_arquivo).cor,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    fontSize: '1.4rem'
  }}
>
  {obterEstiloTipo(arquivo.tipo_arquivo).icone}
</span>
  <div className="versoes-arquivo-identificacao">
    {aba === 'versoes' && <small>Arquivo atual</small>}
    <strong>{arquivo.nome_original}</strong>
  </div>
</div>{erro&&<p role="alert">{erro}</p>}{aba==='versoes'?<><div className="versoes-envio">
  <span className="versoes-envio-titulo">Nova versão</span>
  <label className={`versoes-envio-area ${ocupado ? 'desabilitado' : ''} ${formatoInvalido ? 'invalido' : ''}`}>
    <input type="file" disabled={ocupado} onChange={e=>{const f=e.target.files?.[0]??null;setFicheiro(f);setNomeNova(f?separarNome(f.name).base:'')}}/>
    <span className="versoes-envio-icone">
      {ficheiro ? <FiFile /> : <FiUpload />}
    </span>
    <span className="versoes-envio-texto">
      <strong>{ficheiro ? ficheiro.name : 'Selecionar arquivo'}</strong>
      <small>{ficheiro ? 'Clique para substituir o arquivo' : `Escolha um arquivo no formato .${extensao}`}</small>
    </span>
  </label>
</div>{ficheiro&&!formatoInvalido&&<div className="versoes-nome-campo"><Input label="Nome da nova versão" value={nomeNova} disabled={ocupado} onChange={e=>setNomeNova(e.target.value)} icon={<FiEdit2 />} error={!nomeValido(nomeNova,separarNome(arquivo.nome_original).ext)?'Informe um nome válido.':undefined}/><span className="versoes-extensao">{separarNome(arquivo.nome_original).ext}</span></div>}{formatoInvalido&&<div className="versoes-formato-erro" role="alert"><FiAlertCircle /><span>Selecione um arquivo no formato .{extensao}. A nova versão deve ter a mesma extensão do arquivo original.</span></div>}<Button icon={<FiUpload />} disabled={!ficheiro||ocupado||ficheiro.size===0||formatoInvalido||!nomeValido(nomeNova,separarNome(arquivo.nome_original).ext)} onClick={()=>void executar(async()=>{if(!ficheiro)return;const dados=new FormData();dados.append('arquivo',ficheiro);dados.append('nome',nomeNova.trim());await api.post(`/versoes/${arquivo.id}`,dados,{headers:{'Content-Type':'multipart/form-data'}});setFicheiro(null);await carregar('versoes');onAtualizar?.()})}>Enviar versão</Button><h3>Versões anteriores</h3>{versoes.length===0&&!ocupado&&!erro&&<div className="links-vazio"><span><FiClock /></span><strong>Nenhuma versão anterior</strong><small>As versões anteriores aparecerão aqui após o envio de uma nova versão.</small></div>}{versoes.map(v=><div
  className={`versoes-links-item versoes-item-acoes ${!ocupado && visualizavel ? 'versoes-item-clicavel' : ''}`}
  key={v.id}
  onClick={evento => {
    if (ocupado || !visualizavel || (evento.target as Element).closest('button, a, input')) return
    void executar(() => visualizar(v))
  }}
><div className="versoes-item-cabecalho"><span><strong>{v.nome_original}</strong><small>{new Date(v.data).toLocaleString('pt-BR')}</small></span><button type="button" className="versoes-renomear" title="Renomear versão" aria-label={`Renomear ${v.nome_original}`} disabled={ocupado} onClick={()=>{setNomeEdicao(separarNome(v.nome_original).base);setVersaoRenomear(v)}}><FiEdit2 /></button>
  <button
    type="button"
    className="versoes-renomear versoes-excluir"
    title="Excluir versão"
    aria-label={`Excluir ${v.nome_original}`}
    disabled={ocupado}
    onClick={() => setVersaoExcluir(v)}
  >
    <FiTrash2 />
  </button>
</div><Button variant="secondary" icon={<FiEye />} disabled={ocupado||!visualizavel} onClick={()=>void executar(()=>visualizar(v))}>Visualizar</Button><Button variant="secondary" icon={<FiDownload />} disabled={ocupado} onClick={()=>void executar(async()=>baixarBlob((await api.get(`/versoes/${arquivo.id}/${v.id}/baixar`,{responseType:'blob'})).data,v.nome_original))}>Baixar</Button><Button variant="secondary" icon={<FiRefreshCw />} disabled={ocupado} onClick={()=>void executar(async()=>{await api.post(`/versoes/${arquivo.id}/${v.id}/restaurar`);await carregar('versoes');onAtualizar?.()})}>Restaurar</Button></div>)}</>:<LinksCompartilhamento key={arquivo.id} id={arquivo.id} tipo="arquivo" nome={arquivo.nome_original} />}{ocupado&&<p>Processando...</p>}</div></Modal><Modal
  open={versaoExcluir!==null}
  onClose={()=>{if(!ocupado)setVersaoExcluir(null)}}
  closeOnOverlay={!ocupado}
  closeOnEsc={!ocupado}
  title="Mover versão para a lixeira"
  icon={<FiTrash2 />}
  size="sm"
  footer={
    <>
      <Button variant="secondary" disabled={ocupado} fullWidth onClick={()=>setVersaoExcluir(null)}>Cancelar</Button>
      <Button variant="danger" icon={<FiTrash2 />} disabled={ocupado} loading={ocupado} loadingText="Movendo..." fullWidth onClick={()=>void excluirVersao()}>Mover para a lixeira</Button>
    </>
  }
>
  <div className="versoes-excluir-confirmacao">
    <div className="versoes-excluir-icone"><FiTrash2 /></div>
    <strong>Mover esta versão para a lixeira?</strong>
    <div className="versoes-excluir-arquivo">
      <FiFile />
      <span>
        <strong>{versaoExcluir?.nome_original}</strong>
        <small>{versaoExcluir && new Date(versaoExcluir.data).toLocaleString('pt-BR')}</small>
      </span>
    </div>
    <p>O arquivo atual e as demais versões serão preservados. Você poderá recuperar esta versão pela lixeira durante 30 dias.</p>
  </div>
</Modal><Modal open={versaoRenomear!==null} onClose={()=>{if(!ocupado)setVersaoRenomear(null)}} closeOnEsc={!ocupado} closeOnOverlay={!ocupado} title="Renomear versão" icon={<FiEdit2 />} size="sm" footer={<><Button variant="secondary" fullWidth disabled={ocupado} onClick={()=>setVersaoRenomear(null)}>Cancelar</Button><Button fullWidth disabled={ocupado||!versaoRenomear||!nomeValido(nomeEdicao,separarNome(versaoRenomear.nome_original).ext)} loading={ocupado} onClick={()=>void renomearVersao()}>Salvar</Button></>}><div className="versoes-nome-campo"><Input label="Nome da versão" icon={<FiEdit2 />} value={nomeEdicao} disabled={ocupado} onChange={e=>setNomeEdicao(e.target.value)} error={versaoRenomear&&!nomeValido(nomeEdicao,separarNome(versaoRenomear.nome_original).ext)?'Informe um nome válido.':undefined}/><span className="versoes-extensao">{versaoRenomear&&separarNome(versaoRenomear.nome_original).ext}</span></div></Modal><VisualizadorArquivo arquivo={previa} onClose={()=>setPrevia(null)} onBaixar={a=>{if(a.url_visualizacao) {const link=document.createElement('a');link.href=a.url_visualizacao;link.download=a.nome_original;link.click()}}}/></>
}