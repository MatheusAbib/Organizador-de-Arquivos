import type { Miniatura } from './miniaturasArquivo'

type Registro = { chave: string; miniatura: Miniatura; data: number }
function abrir(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const pedido = indexedDB.open('organizador-miniaturas-v1', 1)
    pedido.onupgradeneeded = () => pedido.result.createObjectStore('miniaturas', { keyPath: 'chave' })
    pedido.onsuccess = () => resolve(pedido.result)
    pedido.onerror = () => reject(pedido.error)
  })
}
export async function lerMiniatura(chave: string): Promise<Miniatura | null> {
  try {
    const db = await abrir()
    try {
      return await new Promise((resolve, reject) => {
        const pedido = db.transaction('miniaturas').objectStore('miniaturas').get(chave)
        pedido.onsuccess = () => {
          const registro = pedido.result as Registro | undefined
          resolve(registro && Date.now() - registro.data < 7 * 86400000 ? registro.miniatura : null)
        }
        pedido.onerror = () => reject(pedido.error)
      })
    } finally { db.close() }
  } catch { return null }
}
export async function salvarMiniatura(chave: string, miniatura: Miniatura): Promise<void> {
  if (miniatura.tipo !== 'imagem' || miniatura.src.length > 500000) return
  try {
    const db = await abrir()
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction('miniaturas', 'readwrite')
        const store = tx.objectStore('miniaturas')
        store.put({ chave, miniatura, data: Date.now() })
        const pedido = store.getAll()
        pedido.onsuccess = () => {
          const registros = (pedido.result as Registro[]).sort((a, b) => b.data - a.data)
          registros.forEach((r, i) => { if (i >= 100 || Date.now() - r.data >= 7 * 86400000) store.delete(r.chave) })
        }
        tx.oncomplete = () => resolve()
        tx.onerror = () => reject(tx.error)
        tx.onabort = () => reject(tx.error)
      })
    } finally { db.close() }
  } catch { return }
}