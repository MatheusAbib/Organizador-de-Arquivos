import { useContext, useEffect, useRef, useState } from 'react'
import { BotaoGoogle } from '@/components/ui/BotaoGoogle'
import { FiCheckCircle, FiLink, FiLock, FiX } from 'react-icons/fi'
import { TemaContext } from '@/contexts/TemaContext'
import { useToast } from '@/hooks/useToast'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { api } from '@/services/api'
import './PerfilContasVinculadas.css'

interface RespostaVinculacao {
  vinculado: boolean
  message?: string
}

export function PerfilContasVinculadas() {
  const toast = useToast()
  const tema = useContext(TemaContext)?.tema
  const containerRef = useRef<HTMLDivElement>(null)

  const [vinculado, setVinculado] = useState<boolean | null>(null)
  const [carregando, setCarregando] = useState(false)
  const [confirmando, setConfirmando] = useState(false)
  const [senha, setSenha] = useState('')
  const [largura, setLargura] = useState(0)
  const [falha, setFalha] = useState(false)
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    let ativo = true

    setFalha(false)

    api.get<RespostaVinculacao>('/perfil/google')
      .then(({ data }) => {
        if (ativo) setVinculado(data.vinculado)
      })
      .catch(() => {
        if (ativo) setFalha(true)
      })

    return () => {
      ativo = false
    }
  }, [tentativa])

  useEffect(() => {
    const elemento = containerRef.current

    if (!elemento) return

    const atualizar = () => {
      setLargura(Math.min(400, Math.floor(elemento.clientWidth)))
    }

    atualizar()

    const observer = new ResizeObserver(atualizar)
    observer.observe(elemento)

    return () => observer.disconnect()
  }, [confirmando, vinculado])

  function cancelar() {
    if (carregando) return
    setConfirmando(false)
    setSenha('')
  }

  async function alterar(credential?: string) {
    if (!senha || carregando || vinculado === null) return
    if (!vinculado && !credential) return

    setCarregando(true)

    try {
      const { data } = vinculado
        ? await api.delete<RespostaVinculacao>('/perfil/google', {
            data: { senha }
          })
        : await api.post<RespostaVinculacao>('/perfil/google', {
            credential,
            senha
          })

      setVinculado(data.vinculado)
      setConfirmando(false)
      setSenha('')

      toast.sucesso(
        data.message || 'Vinculação atualizada com sucesso.'
      )
    } catch (error) {
      const resposta = error as {
        response?: { data?: { error?: string } }
      }

      toast.erro(
        resposta.response?.data?.error ||
        'Não foi possível atualizar a vinculação.'
      )
    } finally {
      setCarregando(false)
    }
  }

  return (
    <section className="perfil-contas">
      <div className="perfil-contas-titulo">
        <FiLink />
        <h4>Contas vinculadas</h4>
      </div>

      <div className="perfil-conta-google">
        <div className="perfil-conta-google-cabecalho">
          <div className="perfil-google-icone">
            <svg viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.2 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" />
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.24 5.48-4.76 7.18l7.73 6C44.42 38.04 46.98 31.88 46.98 24.55Z" />
              <path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 0 1 9.5 24c0-1.59.27-3.13.77-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.87.93 7.53 2.56 10.78Z" />
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6C30.03 37.65 27.25 38.5 24 38.5c-6.26 0-11.57-4.22-13.46-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" />
            </svg>
          </div>

          <div className="perfil-conta-google-textos">
            <strong>Google</strong>

            <span>
              {falha
                ? 'Não foi possível consultar'
                : vinculado === null
                  ? 'Verificando vinculação...'
                  : vinculado
                    ? 'Conta vinculada'
                    : 'Conta não vinculada'}
            </span>
          </div>

          {vinculado && (
            <FiCheckCircle className="perfil-conta-conectada" />
          )}
        </div>

        {falha ? (
          <Button
            variant="secondary"
            fullWidth
            onClick={() => setTentativa((valor) => valor + 1)}
          >
            Tentar novamente
          </Button>
        ) : vinculado !== null && !confirmando ? (
          <Button
            variant="secondary"
            fullWidth
            icon={vinculado ? <FiX /> : <FiLink />}
            onClick={() => setConfirmando(true)}
          >
            {vinculado ? 'Desvincular conta' : 'Vincular conta'}
          </Button>
        ) : null}

        {confirmando && (
          <div className="perfil-conta-confirmacao">
            <Input
              type="password"
              icon={<FiLock />}
              value={senha}
              placeholder='Confirme sua senha'
              autoComplete="current-password"
              onChange={(event) => setSenha(event.target.value)}
              disabled={carregando}
            />

            {!vinculado && (
              <div
                ref={containerRef}
                className="perfil-google-botao"
                inert={!senha || carregando}
              >
                {largura > 0 && (
                  <BotaoGoogle
                    onSuccess={(resposta) => alterar(resposta.credential)}
                    onError={() => toast.erro('Não foi possível validar sua conta Google.')}
                    theme={tema === 'escuro' ? 'filled_black' : 'outline'}
                    shape="pill"
                    size="large"
                    text="continue_with"
                    width={largura}
                  />
                )}
              </div>
            )}

            {vinculado && (
              <Button
                fullWidth
                loading={carregando}
                disabled={!senha || carregando}
                onClick={() => alterar()}
              >
                Confirmar desvinculação
              </Button>
            )}

            {carregando && !vinculado && (
              <small>Vinculando conta...</small>
            )}

            <Button
              variant="secondary"
              fullWidth
              disabled={carregando}
              onClick={cancelar}
            >
              Cancelar
            </Button>
          </div>
        )}
      </div>
    </section>
  )
}