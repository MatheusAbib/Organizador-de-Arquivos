import type { ReactNode } from 'react'
import './EstadoVazioGestao.css'

export function EstadoVazioGestao({ icon, titulo, descricao }: { icon: ReactNode; titulo: string; descricao: string }) {
  return <section className="estado-vazio-gestao" role="status">
    <span className="estado-vazio-gestao-icone" aria-hidden="true">{icon}</span>
    <h3>{titulo}</h3>
    <p>{descricao}</p>
  </section>
}
