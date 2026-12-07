import { useEffect, useRef } from 'react'
import { useGoogleOAuth } from '@react-oauth/google'

type RespostaGoogle = {
  credential?: string
}

type Props = {
  onSuccess: (resposta: RespostaGoogle) => void
  onError?: () => void
  theme?: 'outline' | 'filled_blue' | 'filled_black'
  shape?: 'rectangular' | 'pill' | 'circle' | 'square'
  size?: 'large' | 'medium' | 'small'
  text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin'
  logo_alignment?: 'left' | 'center'
  width?: number
}

type GoogleIdentity = {
  initialize: (config: {
    client_id: string
    callback: (resposta: RespostaGoogle) => void
  }) => void
  renderButton: (
    elemento: HTMLElement,
    config: Omit<Props, 'onSuccess' | 'onError'>
  ) => void
}

let clienteInicializado: string | null = null
let callbackAtivo: ((resposta: RespostaGoogle) => void) | null = null

function obterGoogle() {
  return (window as unknown as {
    google?: {
      accounts?: {
        id?: GoogleIdentity
      }
    }
  }).google?.accounts?.id
}

export function BotaoGoogle({
  onSuccess,
  onError,
  theme = 'outline',
  shape = 'pill',
  size = 'large',
  text = 'continue_with',
  logo_alignment = 'left',
  width
}: Props) {
  const { clientId, scriptLoadedSuccessfully } = useGoogleOAuth()
  const container = useRef<HTMLDivElement>(null)
  const callbacks = useRef({ onSuccess, onError })

  useEffect(() => {
    callbacks.current = { onSuccess, onError }
  }, [onSuccess, onError])

  useEffect(() => {
    const google = obterGoogle()
    const elemento = container.current

    if (!scriptLoadedSuccessfully || !google || !elemento) return

    function receber(resposta: RespostaGoogle) {
      if (resposta.credential) {
        callbacks.current.onSuccess(resposta)
      } else {
        callbacks.current.onError?.()
      }
    }

    if (clienteInicializado !== clientId) {
      google.initialize({
        client_id: clientId,
        callback: resposta => callbackAtivo?.(resposta)
      })

      clienteInicializado = clientId
    }

    callbackAtivo = receber

    let ultimaLargura = 0
    let frame = 0

    const renderizar = () => {
      const disponivel = Math.floor(elemento.clientWidth)

      if (disponivel <= 0) return

      const largura = Math.min(disponivel, width ?? 400, 400)

      if (largura === ultimaLargura) return

      ultimaLargura = largura

      elemento.replaceChildren()

      google.renderButton(elemento, {
        theme,
        shape,
        size,
        text,
        logo_alignment,
        width: largura
      })
    }

    const atualizar = () => {
      window.cancelAnimationFrame(frame)
      frame = window.requestAnimationFrame(renderizar)
    }

    const observer = new ResizeObserver(atualizar)

    observer.observe(elemento)

    atualizar()

    return () => {
      observer.disconnect()
      window.cancelAnimationFrame(frame)
      elemento.replaceChildren()

      if (callbackAtivo === receber) {
        callbackAtivo = null
      }
    }
  }, [
    clientId,
    scriptLoadedSuccessfully,
    theme,
    shape,
    size,
    text,
    logo_alignment,
    width
  ])

  return (
    <div
      ref={container}
      style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        width: '100%',
        minWidth: 0,
        maxWidth: '100%',
        boxSizing: 'border-box'
      }}
    />
  )
}